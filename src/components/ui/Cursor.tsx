"use client";

import { useEffect, useRef } from "react";

/*
  Custom cursor: a small square exactly on the pointer, and a swarm of particles
  that follows it.

  States (data-state on the canvas):
    default  a loose cloud around the pointer
    text     the same, tighter, over words
    link     the particles line up around the link or button. On an outlined
             button they take the place of its border (data-swarm, globals.css);
             a filled one and a text link are framed just outside.
    field    a ring over [data-cursor="field"] (the 3D shapes)
  A press throws the particles outwards, and they pull themselves together again.

  Only on devices with a fine pointer that can hover. Touch and keyboard users
  never see it, and the system cursor comes back over text inputs. Under reduced
  motion the particles keep their places around the pointer instead of trailing.
*/
const COUNT = 96;
/** Size of a particle, and the usual step from one to the next along a border, in px */
const SIZE = 2;
const STEP = 4;
/** Distance between a filled button or a text link and its frame, in px */
const GAP = 4;
/** Where the particles would stand further apart than this, such as around a whole project row, they stay a cloud */
const MAX_STEP = 6;
/** How often the target under a still pointer is looked up again, in milliseconds */
const CHECK_MS = 120;
/** One round of the glint along a border, in seconds */
const GLINT_S = 2.6;

type State = "default" | "text" | "link" | "field";
type Box = { x: number; y: number; w: number; h: number };

/** Even places along the edge of a box, with one in every corner, by angle seen from its middle */
function places({ x, y, w, h }: Box) {
  const step = Math.max(STEP, (2 * (w + h)) / COUNT);
  const across = Math.max(1, Math.round(w / step));
  const down = Math.max(1, Math.round(h / step));
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < across; i++) {
    out.push({ x: x + (w * i) / across, y });
    out.push({ x: x + w - (w * i) / across, y: y + h });
  }
  for (let i = 0; i < down; i++) {
    out.push({ x: x + w, y: y + (h * i) / down });
    out.push({ x, y: y + h - (h * i) / down });
  }
  const angle = (p: { x: number; y: number }) => Math.atan2(p.y - y - h / 2, p.x - x - w / 2);
  return out.slice(0, COUNT).sort((a, b) => angle(a) - angle(b));
}

/** Is the point on words, and not just in the empty part of their box? */
function onWords(el: Element | null, x: number, y: number) {
  const range = document.createRange();
  return [...(el?.childNodes ?? [])].some((node) => {
    if (node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) return false;
    range.selectNodeContents(node);
    return [...range.getClientRects()].some(
      (r) => x > r.left - 4 && x < r.right + 4 && y > r.top && y < r.bottom,
    );
  });
}

export function Cursor() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const root = document.documentElement;
    root.classList.add("has-custom-cursor");
    const css = getComputedStyle(root);
    const [accent, text, ground] = ["--accent", "--text", "--on-accent"].map((name) =>
      css.getPropertyValue(name).trim(),
    );

    const dots = Array.from({ length: COUNT }, (_, i) => ({
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      angle: Math.random() * Math.PI * 2,
      far: 5 + 17 * Math.sqrt(Math.random()),
      pull: 90 + 190 * Math.random(),
      size: 1.4 + 1.3 * Math.random(),
      amber: i % 4 === 0,
      /** Which place along the border is its own */
      place: 0,
    }));

    let x = -100;
    let y = -100;
    let visible = false;
    let pressed = false;
    /** Until when the particles fly freely after a press, in seconds */
    let looseUntil = 0;
    let state: State = "default";
    let target: HTMLElement | null = null;
    /** Does the target have a border for the particles to stand on? */
    let outlined = false;
    /** Is it filled with the accent colour? */
    let filled = false;
    let frame: Box | null = null;

    const release = () => {
      target?.removeAttribute("data-swarm");
      target = null;
      frame = null;
    };

    const measure = (el: HTMLElement): Box => {
      // A link can be wider than what it shows, as in the menu on the left.
      const range = document.createRange();
      range.selectNodeContents(el);
      const r = (outlined || filled ? el : range).getBoundingClientRect();
      // Half a particle inside the border, so its outer edge is the button's own.
      const out = outlined ? -SIZE / 2 : GAP;
      return { x: r.x - out, y: r.y - out, w: r.width + out * 2, h: r.height + out * 2 };
    };

    const lookUp = (el: Element | null) => {
      const link = el?.closest<HTMLElement>("a, button, [role='button'], summary, label") ?? null;
      const field = el?.closest("[data-cursor='field']");
      state = link ? "link" : field ? "field" : onWords(el, x, y) ? "text" : "default";
      canvas.dataset.state = state;
      const input = el?.closest("input, textarea, select, [contenteditable='true']");
      root.classList.toggle("cursor-native", Boolean(input));

      if (link === target) return;
      release();
      target = link;
      if (!link) return;
      filled = link.classList.contains("btn-primary");
      outlined = !filled && parseFloat(getComputedStyle(link).borderTopWidth) > 0;
      const box = measure(link);
      if (2 * (box.w + box.h) > COUNT * MAX_STEP) return;
      if (outlined) link.dataset.swarm = "";
      frame = box;
      // Everyone takes the place on their own side, so nobody crosses the label.
      const { x: fx, y: fy, w, h } = frame;
      const spots = places(frame).length;
      const angle = (d: { x: number; y: number }) => Math.atan2(d.y - fy - h / 2, d.x - fx - w / 2);
      [...dots]
        .sort((a, b) => angle(a) - angle(b))
        .forEach((d, i) => (d.place = Math.floor((i * spots) / COUNT)));
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x = e.clientX;
      y = e.clientY;
      if (!visible)
        for (const d of dots) {
          d.x = x + Math.cos(d.angle) * d.far;
          d.y = y + Math.sin(d.angle) * d.far;
          d.vx = d.vy = 0;
        }
      visible = true;
      lookUp(e.target as Element);
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse") pressed = true;
    };
    const onLeave = () => {
      visible = false;
      release();
    };

    let dpr = 1;
    /** To the nearest whole pixel of the screen, which is not a whole CSS pixel at 125% */
    const snap = (value: number) => Math.round(value * dpr) / dpr;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    /** What the last frame drew on */
    let drawn: Box | null = null;
    const clear = () => {
      if (drawn) ctx.clearRect(drawn.x, drawn.y, drawn.w, drawn.h);
      drawn = null;
    };

    // The page also changes under a still pointer: it scrolls, or a button goes
    // away once it is clicked (Enter). Re-check what is under the pointer on
    // every scroll, and otherwise every CHECK_MS.
    let lastScroll = window.scrollY;
    let lastCheck = 0;
    let last = 0;

    const draw = (now: number) => {
      const time = now / 1000;
      const dt = Math.min(time - last, 0.04);
      last = time;
      clear();
      if (!visible) return;
      if (window.scrollY !== lastScroll || now - lastCheck > CHECK_MS) {
        lastScroll = window.scrollY;
        lastCheck = now;
        lookUp(document.elementFromPoint(x, y));
      }

      // A button can go away under the pointer, as Enter does.
      if (target && !target.getClientRects().length) release();

      let spots: { x: number; y: number }[] = [];
      if (target && frame) {
        // Move along with a button that scrolls or shifts.
        const next = measure(target);
        for (const d of dots) {
          d.x += next.x - frame.x;
          d.y += next.y - frame.y;
        }
        frame = next;
        spots = places(next);
      }
      const locked = spots.length > 0;
      if (pressed) looseUntil = time + 0.2;
      const firm = locked && time > looseUntil;

      let [left, top, right, bottom] = [x - 4, y - 4, x + 4, y + 4];
      dots.forEach((d, i) => {
        const spot = locked ? spots[Math.min(d.place, spots.length - 1)] : null;
        let gx = spot?.x ?? 0;
        let gy = spot?.y ?? 0;
        if (!spot) {
          const a = d.angle + (reduce ? 0 : time * (state === "field" ? 1.6 : 0.7));
          const r = state === "field" ? 34 + (i % 3) * 4 : state === "text" ? d.far * 0.6 : d.far;
          gx = x + Math.cos(a) * r;
          gy = y + Math.sin(a) * r;
        }
        if (reduce) {
          d.x = gx;
          d.y = gy;
        } else {
          if (pressed) {
            const [cx, cy] =
              locked && frame ? [frame.x + frame.w / 2, frame.y + frame.h / 2] : [x, y];
            const a = Math.atan2(d.y - cy, d.x - cx) + (Math.random() - 0.5) * 0.8;
            const kick = 260 + 380 * Math.random();
            d.vx += Math.cos(a) * kick;
            d.vy += Math.sin(a) * kick;
          }
          // Firmer on a button, so the border closes quickly.
          const pull = firm ? 330 + d.pull : d.pull;
          const drag = Math.exp(-(firm ? 26 : 15) * dt);
          d.vx = (d.vx + (gx - d.x) * pull * dt) * drag;
          d.vy = (d.vy + (gy - d.y) * pull * dt) * drag;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
        }

        const home = spot !== null && Math.abs(gx - d.x) + Math.abs(gy - d.y) < 0.8;
        const size = locked ? snap(SIZE) : d.size;
        // On its place a particle sits on whole pixels, so the border is crisp.
        const px = home ? snap(gx - size / 2) : d.x - size / 2;
        const py = home ? snap(gy - size / 2) : d.y - size / 2;
        let glint = 0;
        if (home && !reduce) {
          const lag = (time / GLINT_S - d.place / spots.length) % 1;
          glint = Math.max(0, 1 - lag * 7);
        }
        ctx.globalAlpha = state === "link" ? 0.95 : d.amber ? 0.95 : 0.65;
        ctx.fillStyle = glint > 0.35 ? text : state === "link" || d.amber ? accent : text;
        ctx.fillRect(px, py, size, size);
        left = Math.min(left, px);
        top = Math.min(top, py);
        right = Math.max(right, px + size);
        bottom = Math.max(bottom, py + size);
      });
      pressed = false;

      ctx.globalAlpha = 1;
      ctx.fillStyle = frame && filled ? ground : state === "link" ? text : accent;
      ctx.fillRect(x - 2, y - 2, 4, 4);
      drawn = { x: left - 2, y: top - 2, w: right - left + 4, h: bottom - top + 4 };
    };

    let raf = requestAnimationFrame(function loop(now) {
      raf = requestAnimationFrame(loop);
      draw(now);
    });

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("resize", resize);
    window.addEventListener("blur", onLeave);
    document.addEventListener("pointerleave", onLeave);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("resize", resize);
      window.removeEventListener("blur", onLeave);
      document.removeEventListener("pointerleave", onLeave);
      release();
      root.classList.remove("has-custom-cursor", "cursor-native");
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-state="default"
      className="cursor-layer no-print"
    />
  );
}
