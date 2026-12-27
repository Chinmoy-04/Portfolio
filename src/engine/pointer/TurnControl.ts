/*
  Turning a shape by hand (docs/UPGRADE.md, "How a 3D chapter works"), the same
  in every chapter:
    lean   the shape faces the pointer a little
    drag   dragging turns it; released, it coasts, then eases back to its pose
    push   points near the pointer are pushed aside and spring back

  Plain numbers, no three.js. The owner calls update() once a frame and reads
  yaw, pitch and push. A mouse may drag from anywhere on the stage except its
  links, buttons and text. A finger turns the shape only sideways: the stage
  gets `touch-action: pan-y`, so the browser keeps vertical scrolling.
*/

type Point = { x: number; y: number };

export type TurnView = {
  /** The shape's centre and size, CSS px from the window's top left */
  x: number;
  y: number;
  radius: number;
  /** True while there is a formed shape to turn */
  live: boolean;
};

const LEAN_YAW = 0.3;
const LEAN_PITCH = 0.2;
const MAX_PITCH = 1.1;
/** A finger moves this far sideways before it turns the shape, px */
const TOUCH_SLOP = 8;
/** Seconds after release before the pull back to the pose is at full strength */
const COAST = 1.2;
const KEEP = "a, button, input, select, textarea, label, nav, article, aside";

export class TurnControl {
  yaw = 0;
  pitch = 0;
  /** Where points are pushed away from (CSS px in the window) and how hard, about 0 to 1 */
  push = { x: 0, y: 0, amount: 0 };

  private pointer: Point | null = null;
  private drag: { id: number; at: Point; on: boolean; touch: boolean } | null = null;
  private lean = { yaw: 0, pitch: 0 };
  private turn = { yaw: 0, pitch: 0 };
  private speed = { yaw: 0, pitch: 0 };
  /** Drag distance since the last frame, radians */
  private moved = { yaw: 0, pitch: 0 };
  private sinceRelease = 0;
  private pushSpeed = { x: 0, y: 0, amount: 0 };
  private readonly touchAction: string;

  constructor(
    private stage: HTMLElement,
    private view: () => TurnView,
    /** Called when a drag starts turning the shape */
    private onTurn?: () => void,
  ) {
    this.touchAction = stage.style.touchAction;
    stage.style.touchAction = "pan-y pinch-zoom";
    stage.addEventListener("pointerdown", this.onDown);
    stage.addEventListener("selectstart", this.onSelect);
    window.addEventListener("pointermove", this.onMove);
    window.addEventListener("pointerup", this.onUp);
    window.addEventListener("pointercancel", this.onUp);
    window.addEventListener("blur", this.onAway);
    document.addEventListener("pointerleave", this.onAway);
  }

  dispose() {
    this.stage.style.touchAction = this.touchAction;
    this.stage.removeEventListener("pointerdown", this.onDown);
    this.stage.removeEventListener("selectstart", this.onSelect);
    window.removeEventListener("pointermove", this.onMove);
    window.removeEventListener("pointerup", this.onUp);
    window.removeEventListener("pointercancel", this.onUp);
    window.removeEventListener("blur", this.onAway);
    document.removeEventListener("pointerleave", this.onAway);
  }

  /** True while the shape is being turned by hand */
  get dragging() {
    return this.drag?.on ?? false;
  }

  update(dt: number) {
    if (dt === 0) return;
    const view = this.view();
    if (!view.live) this.drag = null;

    const p = view.live && !this.dragging ? this.pointer : null;
    const ease = 1 - Math.exp(-dt * 5);
    const reach = Math.max(view.radius * 2.5, 1);
    const aim = (d: number) => Math.max(-1, Math.min(1, d / reach));
    this.lean.yaw += ((p ? aim(p.x - view.x) * LEAN_YAW : 0) - this.lean.yaw) * ease;
    this.lean.pitch += ((p ? aim(p.y - view.y) * LEAN_PITCH : 0) - this.lean.pitch) * ease;

    // Held: the shape follows the hand, and its speed is remembered. Released:
    // it coasts on that speed while the pull back to the pose fades in.
    this.sinceRelease = this.dragging ? 0 : this.sinceRelease + dt;
    const pull = 5 * Math.min(1, this.sinceRelease / COAST) ** 2;
    for (const axis of ["yaw", "pitch"] as const) {
      if (this.dragging) {
        this.turn[axis] += this.moved[axis];
        this.speed[axis] += (this.moved[axis] / dt - this.speed[axis]) * (1 - Math.exp(-dt * 20));
        this.moved[axis] = 0;
      } else {
        const drag = 1.6 + pull * 0.6;
        this.speed[axis] += (-pull * this.turn[axis] - drag * this.speed[axis]) * dt;
        this.turn[axis] += this.speed[axis] * dt;
      }
    }
    this.turn.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.turn.pitch));
    this.yaw = this.lean.yaw + this.turn.yaw;
    this.pitch = this.lean.pitch + this.turn.pitch;

    // The push trails the pointer on a spring and overshoots a little as it lets go.
    const { push, pushSpeed: s } = this;
    if (p) {
      if (Math.abs(push.amount) < 0.01) [push.x, push.y, s.x, s.y] = [p.x, p.y, 0, 0];
      s.x += ((p.x - push.x) * 200 - s.x * 20) * dt;
      s.y += ((p.y - push.y) * 200 - s.y * 20) * dt;
      push.x += s.x * dt;
      push.y += s.y * dt;
    }
    s.amount += (((p ? 1 : 0) - push.amount) * 90 - s.amount * 9) * dt;
    push.amount += s.amount * dt;
  }

  private onDown = (e: PointerEvent) => {
    if (this.drag || e.button !== 0 || !this.view().live) return;
    const keep = (e.target as Element).closest(KEEP);
    if (keep && this.stage.contains(keep)) return;
    const touch = e.pointerType === "touch";
    this.drag = { id: e.pointerId, at: { x: e.clientX, y: e.clientY }, on: false, touch };
  };

  private onMove = (e: PointerEvent) => {
    const at = { x: e.clientX, y: e.clientY };
    if (e.pointerType !== "touch") this.pointer = at;
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    const dx = at.x - d.at.x;
    const dy = at.y - d.at.y;
    if (!d.on) {
      if (d.touch ? Math.abs(dx) < TOUCH_SLOP || Math.abs(dx) < Math.abs(dy) : !dx && !dy) return;
      d.on = true;
      this.stage.setPointerCapture(d.id);
      // A whole turn looks like none, so the way back is never more than half of one.
      this.turn.yaw -= Math.round(this.turn.yaw / (Math.PI * 2)) * Math.PI * 2;
      this.speed = { yaw: 0, pitch: 0 };
      this.moved = { yaw: 0, pitch: 0 };
      this.onTurn?.();
    }
    d.at = at;
    const radius = Math.max(this.view().radius, 60);
    this.moved.yaw += dx / radius;
    if (!d.touch) this.moved.pitch += dy / radius;
  };

  private onUp = (e: PointerEvent) => {
    if (e.pointerId !== this.drag?.id) return;
    if (this.drag.on) this.turn.yaw -= Math.round(this.turn.yaw / (Math.PI * 2)) * Math.PI * 2;
    this.drag = null;
  };

  /** A drag that starts beside the text must not select it. */
  private onSelect = (e: Event) => {
    if (this.drag) e.preventDefault();
  };

  private onAway = () => {
    this.pointer = null;
    this.drag = null;
  };
}
