import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  Euler,
  LinearSRGBColorSpace,
  Matrix3,
  Matrix4,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { AsciiPass, type AsciiSettings } from "../ascii/AsciiPass";
import { TurnControl } from "../pointer/TurnControl";
import { FrameMonitor, lowerTier, TIERS, type Tier } from "../quality";
import { makeRng, type Cloud } from "./sample";
import { fragmentShader, vertexShader } from "./shaders";
import { atlasLayout, packTargets } from "./targets";

export type ParticleStats = {
  fps: number;
  tier: Tier;
  particles: number;
  /** Times the automatic quality drop has fired */
  drops: number;
};

export type ParticleFieldOptions = {
  canvas: HTMLCanvasElement;
  tier: Tier;
  /**
   * One cloud per emblem, each with at least the starting tier's particle count.
   * They may still be on their way: the shaders compile in the meantime. The
   * owner handles a failure to load them.
   */
  clouds: Cloud[] | Promise<Cloud[]>;
  /** Colours as hex, read from the design tokens */
  ink: string;
  accent: string;
  /** Called about twice a second */
  onStats?: (stats: ParticleStats) => void;
  /** Print through the ASCII pass. Omit to draw plain points. */
  ascii?: AsciiSettings;
  /**
   * Per emblem, whether it prints through the ASCII pass when the pass is on.
   * Missing entries print. The openings' text should not: it takes the place of
   * its HTML twin, so it stays as plain points, and cannot be turned.
   */
  asciiEmblems?: boolean[];
  /** Font for the ASCII glyphs. It must be loaded before the field is created. */
  asciiFont?: string;
  /** Let the pointer pull the ASCII image. Leave off for touch and reduced motion. */
  pointer?: boolean;
  /**
   * Element on which a drag turns the shape. It also makes shapes lean towards
   * the pointer. Omit for reduced motion.
   */
  stage?: HTMLElement;
  /** Called when a drag starts turning the shape */
  onTurn?: () => void;
  /**
   * Still frames, for reduced motion: time stands still in the field and a
   * frame is drawn only when something the owner sets has changed.
   */
  still?: boolean;
  /** Called once the shaders have compiled and the first frame can draw */
  onReady?: () => void;
  /** Called after the canvas changes size, once viewExtent() reflects it */
  onResize?: () => void;
};

export type EmblemLayout = {
  /** Emblem centre in scene units; the view spans viewExtent() either side of 0 */
  x: number;
  y: number;
  /** Towards the camera, scene units. 0 is where viewExtent() is measured. */
  z: number;
  /** Half the emblem's longer side, in scene units */
  scale: number;
  /** Turn about the vertical axis, radians. Positive shows the shape's left side. */
  rotation: number;
  /** How far the visitor looks down on it, radians */
  tilt: number;
};

/** The landscape loose particles lie on, behind the opening and the hand-off */
export type Ground = {
  /** Height of its ridges: 1 is hills, 0 is flat */
  height: number;
  /** Its brightness */
  light: number;
  /** Height on screen (-1 bottom to 1 top) below which it is kept dark, for text */
  clear: number;
  /** How much of the amber peak shows, 0 to 1, and where it stands from left (-1) to right (1) */
  peak: number;
  peakX: number;
};

const CAMERA_Z = 6;
const BASE_OPACITY = 0.55;
/** Point diameter in CSS px at the high tier, before perspective */
const BASE_POINT_PX = 1.6;
/** Point diameter on a solid, relative to the distance between its points */
const SOLID_COVER = 1.75;
/** The same for the ground, whose points are spread over the whole canvas */
const GROUND_COVER = 1.35;
/** Distance from the camera to the ground's amber peak */
const PEAK_AT = 8;

/** Lets the browser paint and handle input before the next piece of work. */
const pause = () => new Promise((resolve) => setTimeout(resolve));

/*
  One canvas of morphing particles. Plain three.js, no React. The owner calls
  setProgress (0 = chaos, 1 = emblem) and setEmblem; the rest runs itself.
*/
export class ParticleField {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(35, 1, 0.1, 50);
  private geometry = new BufferGeometry();
  private material: ShaderMaterial;
  private points: Points;
  private monitor: FrameMonitor;
  private resizeObserver: ResizeObserver;
  private frame = 0;
  private lastStats = 0;
  private drops = 0;
  private tier: Tier;
  private ascii: AsciiPass | null = null;
  /** ASCII settings as given, before the tier's cell scale */
  private asciiSettings: AsciiSettings | null = null;
  /** Share of the ASCII pass's smoothing over time in use, 0 to 1 */
  private smooth = 1;
  /** Something changed since the last frame (only consulted for still frames) */
  private dirty = true;
  private emblem = 0;
  /** Point size of solids, before the emblem's scale and the canvas's height */
  private solidSize = 1;
  /** Canvas size, CSS px, as of the last resize */
  private width = 1;
  private height = 1;
  private rotation = 0;
  private tilt = 0;
  private turn: TurnControl | null = null;
  /** The canvas's place in the window, measured once per frame while turning is on */
  private rect: DOMRect | null = null;
  private lastFrame = 0;
  private running = true;
  /** False until the particle shader has compiled */
  private ready = false;
  private disposed = false;
  private readonly capacity: number;
  private readonly rowsPerEmblem: number;

  constructor(private options: ParticleFieldOptions) {
    const { canvas, clouds, tier } = options;
    this.tier = tier;
    this.capacity = TIERS[tier].particles;

    this.renderer = new WebGLRenderer({
      canvas,
      alpha: true,
      antialias: false,
      powerPreference: "high-performance",
    });
    this.renderer.setClearColor(0x000000, 0);
    // Every shader here writes finished colours itself. Saying so gives the canvas
    // and the ASCII pass's targets the same programs, so each compiles only once.
    this.renderer.outputColorSpace = LinearSRGBColorSpace;
    this.camera.position.z = CAMERA_Z;

    // Seeds fill a box from -1 to 1; the shader spreads them over the view.
    const rng = makeRng(7);
    const seeds = new Float32Array(this.capacity * 3);
    const rand = new Float32Array(this.capacity);
    for (let i = 0; i < this.capacity; i++) {
      seeds[i * 3] = rng() * 2 - 1;
      seeds[i * 3 + 1] = rng() * 2 - 1;
      seeds[i * 3 + 2] = rng() * 2 - 1;
      rand[i] = rng();
    }
    this.geometry.setAttribute("position", new BufferAttribute(seeds, 3));
    this.geometry.setAttribute("aRand", new BufferAttribute(rand, 1));

    const atlas = atlasLayout(this.capacity);
    this.rowsPerEmblem = atlas.rowsPerEmblem;

    // Token colours are sRGB already and this shader writes them out as is,
    // so they are passed through without colour-space conversion.
    const raw = (hex: string) => new Color().setStyle(hex, LinearSRGBColorSpace);

    this.material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      blending: AdditiveBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
      uniforms: {
        uTargets: { value: null },
        uWidth: { value: atlas.width },
        uRowOffset: { value: 0 },
        uNormalRows: { value: atlas.normalRows },
        uProgress: { value: 0 },
        uTime: { value: 0 },
        uSpread: { value: 0.55 },
        uEmblemScale: { value: 1.35 },
        uFlow: { value: 0.32 },
        uPointSize: { value: 1 },
        uInk: { value: raw(options.ink) },
        uAccent: { value: raw(options.accent) },
        uOpacity: { value: BASE_OPACITY },
        uOffset: { value: new Vector3() },
        uTurn: { value: new Matrix3() },
        uSolidSize: { value: 1 },
        uPush: { value: new Vector3() },
        uSlope: { value: new Vector2(1, 1) },
        uCameraZ: { value: CAMERA_Z },
        uLoose: { value: 0.45 },
        uTravel: { value: 0 },
        uGround: { value: 0 },
        uGroundHeight: { value: 1 },
        uGroundLight: { value: 1 },
        uGroundClear: { value: -2 },
        uGroundSize: { value: 1 },
        uPeak: { value: new Vector3(0, PEAK_AT, 0) },
        uDataMode: { value: 0 },
      },
    });

    this.points = new Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.scene.add(this.points);

    this.monitor = new FrameMonitor(TIERS[tier].minFps, () => this.dropTier());
    if (options.ascii) this.setAscii(options.ascii);
    this.applyTier();
    if (options.pointer) window.addEventListener("pointermove", this.onPointer);
    if (options.stage)
      this.turn = new TurnControl(options.stage, () => this.turnView(), options.onTurn);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.resize();

    // Compile every shader before the first frame: the particles for the canvas
    // and for the ASCII pass's target, and the pass's own steps. Where the
    // browser supports parallel compiling this happens off the main thread;
    // otherwise the first render would block the page for about half a second.
    Promise.all([
      this.renderer.compileAsync(this.scene, this.camera),
      this.ascii?.compile(this.scene, this.camera),
    ])
      .catch(() => undefined)
      // Without its clouds the field never starts; the owner replaces it.
      .then(() => Promise.resolve(clouds).catch(() => new Promise<never>(() => {})))
      .then((loaded) => {
        if (!this.disposed)
          this.material.uniforms.uTargets.value = packTargets(loaded, this.capacity);
      })
      // One frame through both paths, each in a task of its own, so the first
      // chapter's arrival has nothing left to upload or link.
      .then(() => pause())
      .then(() => !this.disposed && this.ascii?.render(this.scene, this.camera, 0))
      .then(() => pause())
      .then(() => {
        if (this.disposed) return;
        this.renderer.render(this.scene, this.camera);
        this.ready = true;
        this.options.onReady?.();
        if (this.running) this.frame = requestAnimationFrame(this.loop);
      });
  }

  setProgress(progress: number) {
    this.material.uniforms.uProgress.value = Math.min(1, Math.max(0, progress));
    this.dirty = true;
  }

  setEmblem(index: number) {
    this.emblem = index;
    this.material.uniforms.uRowOffset.value = index * this.rowsPerEmblem;
    this.applyMode();
    this.applyTier();
    this.dirty = true;
  }

  /** Places the emblem. Missing fields keep their current value. */
  setLayout({ x, y, z, scale, rotation, tilt }: Partial<EmblemLayout>) {
    const u = this.material.uniforms;
    if (x !== undefined) u.uOffset.value.x = x;
    if (y !== undefined) u.uOffset.value.y = y;
    if (z !== undefined) u.uOffset.value.z = z;
    if (scale !== undefined) u.uEmblemScale.value = scale;
    if (rotation !== undefined) this.rotation = rotation;
    if (tilt !== undefined) this.tilt = tilt;
    this.orient();
    this.dirty = true;
  }

  /**
   * Loose particles: how bright they are in the air (0.45 is a faint speck), and
   * how far the camera has travelled through them, in scene units. `flying`, 0
   * to 1, is how much of the picture is particles passing by: smoothed over
   * time like a still shape, they would cross their cells too fast to show.
   */
  setAir(light: number, travel: number, flying: number) {
    this.material.uniforms.uLoose.value = light;
    this.material.uniforms.uTravel.value = travel;
    const smooth = 1 - 0.85 * flying;
    if (smooth !== this.smooth) {
      this.smooth = smooth;
      if (this.ascii && this.asciiSettings)
        this.ascii.setSettings(this.tierAscii(this.asciiSettings));
    }
    this.dirty = true;
  }

  /** Lays loose particles out as a landscape, or with null leaves them in the air. */
  setGround(ground: Ground | null) {
    const u = this.material.uniforms;
    u.uGround.value = ground ? 1 : 0;
    this.dirty = true;
    if (!ground) return;
    u.uGroundHeight.value = ground.height;
    u.uGroundLight.value = ground.light;
    u.uGroundClear.value = ground.clear;
    u.uPeak.value.set(ground.peakX * PEAK_AT * u.uSlope.value.x, PEAK_AT, ground.peak);
  }

  /** Half the visible width and height at the emblem's depth, in scene units. */
  viewExtent() {
    const height = CAMERA_Z * Math.tan((this.camera.fov * Math.PI) / 360);
    return { width: height * this.camera.aspect, height };
  }

  /** Scales particle brightness: 1 is normal, 0 is invisible. */
  setOpacity(amount: number) {
    this.material.uniforms.uOpacity.value = BASE_OPACITY * amount;
    this.dirty = true;
  }

  /** Stops or restarts the render loop, e.g. while the canvas is off screen. */
  setRunning(running: boolean) {
    if (running === this.running) return;
    this.running = running;
    cancelAnimationFrame(this.frame);
    if (running && this.ready) {
      this.lastFrame = 0;
      this.dirty = true;
      this.frame = requestAnimationFrame(this.loop);
    }
  }

  /** Switches the ASCII pass on with these settings, or off with null. */
  setAscii(settings: AsciiSettings | null) {
    this.asciiSettings = settings;
    this.dirty = true;
    if (settings && this.ascii) {
      this.ascii.setSettings(this.tierAscii(settings));
      return;
    }
    if (settings) {
      this.ascii = new AsciiPass(this.renderer, {
        settings: this.tierAscii(settings),
        ink: this.options.ink,
        accent: this.options.accent,
        fontFamily: this.options.asciiFont ?? "monospace",
      });
    } else {
      this.ascii?.dispose();
      this.ascii = null;
    }
    this.applyMode();
    this.applyTier();
    this.resize();
  }

  dispose() {
    this.disposed = true;
    this.running = false;
    cancelAnimationFrame(this.frame);
    this.turn?.dispose();
    window.removeEventListener("pointermove", this.onPointer);
    this.ascii?.dispose();
    this.resizeObserver.disconnect();
    this.geometry.dispose();
    this.material.uniforms.uTargets.value?.dispose();
    this.material.dispose();
    this.renderer.dispose();
  }

  /** True when the current emblem goes through the ASCII pass. */
  private get printing() {
    return this.ascii !== null && this.shaped;
  }

  /** True when the current emblem is a solid, not an opening's text. */
  private get shaped() {
    return this.options.asciiEmblems?.[this.emblem] ?? true;
  }

  /** The shape's own pose, plus what the visitor's hand adds. */
  private orient() {
    const { yaw = 0, pitch = 0 } = this.turn ?? {};
    const u = this.material.uniforms;
    // A shape beside the middle is seen a little from its inner side. Turned
    // back by that much, it shows the same view wherever it stands.
    const aside = this.shaped ? Math.atan(u.uOffset.value.x / (CAMERA_Z - u.uOffset.value.z)) : 0;
    const e = new Euler(this.tilt + pitch, this.rotation + yaw - aside, 0, "XYZ");
    u.uTurn.value.setFromMatrix4(new Matrix4().makeRotationFromEuler(e));
    u.uSolidSize.value = this.solidSize * u.uEmblemScale.value * this.height;
  }

  /** Where the shape is on screen, for the turn control. */
  private turnView() {
    const u = this.material.uniforms;
    const rect = (this.rect ??= this.options.canvas.getBoundingClientRect());
    const near = CAMERA_Z / (CAMERA_Z - u.uOffset.value.z);
    const px = (rect.height / 2 / this.viewExtent().height) * near;
    return {
      x: rect.left + rect.width / 2 + u.uOffset.value.x * px,
      y: rect.top + rect.height / 2 - u.uOffset.value.y * px,
      radius: u.uEmblemScale.value * px,
      live: this.shaped && u.uProgress.value > 0.4,
    };
  }

  /** Moves the turn control on by one frame and hands its state to the shader. */
  private applyTurn(turn: TurnControl, dt: number) {
    this.rect = null;
    turn.update(dt);
    this.orient();
    const rect = this.rect!;
    if (!rect) return;
    const view = this.viewExtent();
    const px = rect.height / 2 / view.height;
    this.material.uniforms.uPush.value.set(
      (turn.push.x - rect.left) / px - view.width,
      view.height - (turn.push.y - rect.top) / px,
      turn.push.amount,
    );
  }

  /** Points feed the ASCII pass as premultiplied data, or draw as plain light. */
  private applyMode() {
    this.material.uniforms.uDataMode.value = this.printing ? 1 : 0;
    this.material.blending = this.printing ? CustomBlending : AdditiveBlending;
  }

  private dropTier() {
    const next = lowerTier(this.tier);
    if (!next) return;
    this.tier = next;
    this.drops++;
    this.applyTier();
    this.resize();
  }

  /** ASCII settings with the cells scaled for the current tier, and the smoothing in use. */
  private tierAscii(settings: AsciiSettings): AsciiSettings {
    const k = TIERS[this.tier].cellScale;
    return {
      ...settings,
      cellWidth: settings.cellWidth * k,
      cellHeight: settings.cellHeight * k,
      smoothMs: settings.smoothMs * this.smooth,
    };
  }

  private applyTier() {
    const settings = TIERS[this.tier];
    if (this.ascii && this.asciiSettings)
      this.ascii.setSettings(this.tierAscii(this.asciiSettings));
    this.dirty = true;
    const count = Math.min(settings.particles, this.capacity);
    this.geometry.setDrawRange(0, count);
    this.monitor.setThreshold(settings.minFps);

    const dpr = Math.min(window.devicePixelRatio || 1, settings.maxDpr);
    this.renderer.setPixelRatio(dpr);
    // Fewer particles get bigger points, so the emblem keeps its weight.
    // The ASCII pass draws the scene at CSS resolution, so no pixel ratio there.
    const density = Math.sqrt(TIERS.high.particles / count);
    const pointDpr = this.printing ? 1 : dpr;
    this.material.uniforms.uPointSize.value = BASE_POINT_PX * pointDpr * CAMERA_Z * density;
    // A solid's points are sized to cover its surface, whatever their number
    // and the shape's size on screen: spacing in shape units, then to px.
    const pxPerUnit = 1 / (2 * CAMERA_Z * Math.tan((this.camera.fov * Math.PI) / 360));
    this.solidSize = (SOLID_COVER / Math.sqrt(count)) * pxPerUnit * CAMERA_Z * pointDpr;
    this.sizeGround();
    this.orient();
  }

  /** The ground's points cover the canvas between them, whatever their number and its size. */
  private sizeGround() {
    const area = (this.width * this.height) / this.geometry.drawRange.count;
    this.material.uniforms.uGroundSize.value = GROUND_COVER * Math.sqrt(area);
  }

  private resize() {
    const canvas = this.options.canvas;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) return;
    this.width = width;
    this.height = height;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    const view = this.viewExtent();
    this.material.uniforms.uSlope.value.set(view.width / CAMERA_Z, view.height / CAMERA_Z);
    this.sizeGround();
    this.ascii?.resize(width, height, this.renderer.getPixelRatio());
    this.orient();
    this.dirty = true;
    this.options.onResize?.();
  }

  private onPointer = (e: PointerEvent) => {
    if (!this.ascii) return;
    // While a shape is turned by hand its image is not smeared as well.
    if (e.pointerType === "touch" || this.turn?.dragging) {
      this.ascii.setPointer(null);
      return;
    }
    const rect = this.options.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const inside = x >= 0 && y >= 0 && x <= rect.width && y <= rect.height;
    this.ascii.setPointer(inside ? { x, y } : null);
  };

  private loop = (now: number) => {
    this.frame = requestAnimationFrame(this.loop);
    if (this.options.still && !this.dirty) return;
    this.dirty = false;
    const dt = this.lastFrame ? Math.min((now - this.lastFrame) / 1000, 0.1) : 0;
    this.lastFrame = now;
    // Counted in frames of at most 0.1 s, so the field carries on after a stall instead of jumping.
    if (!this.options.still) this.material.uniforms.uTime.value += dt;
    if (this.turn) this.applyTurn(this.turn, dt);
    if (this.printing) this.ascii!.render(this.scene, this.camera, dt);
    else this.renderer.render(this.scene, this.camera);
    // Still frames draw only when something changed, so their rate says how
    // often the owner scrolls, not how fast the device is: no quality drop.
    if (!this.options.still) this.monitor.tick(now);

    if (this.options.onStats && now - this.lastStats > 500) {
      this.lastStats = now;
      this.options.onStats({
        fps: Math.round(this.monitor.fps),
        tier: this.tier,
        particles: this.geometry.drawRange.count,
        drops: this.drops,
      });
    }
  };
}
