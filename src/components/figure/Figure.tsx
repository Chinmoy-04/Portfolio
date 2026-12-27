"use client";

import { useEffect } from "react";
import { heroLive } from "@/components/hero/intro";
import { profile } from "@/content/profile";
import { projects } from "@/content/projects";
import type { ParticleField } from "@/engine/particles/ParticleField";

/*
  The figure: one small particle field that goes with the visitor below the
  hero. It shows, in the same 3D shapes as the chapters,
    beside Projects  the project under the pointer or with focus, else the one
                     being read; the row it belongs to is marked data-current
    beside Stack     a stack of plates, or the project pointed at
    in an open row   that project (narrow screens, which have no column)
    behind Contact   a landscape like the opening's, out of which an @ gathers
                     as the page reaches its end
  Any element with data-figure="<project slug>" picks that project.

  There is one canvas, moved between the slots (FigureSlot.tsx) while its
  particles are apart. The project shapes are the first points of the clouds the
  hero has sampled already, so a new project needs nothing here.

  It starts when the visitor comes near, draws only while its slot is on
  screen, and is left out without WebGL 2. Under reduced motion it holds still
  frames and changes at once.
*/

/** Seconds for a shape to come apart, and to gather */
const APART = 0.28;
const GATHER = 0.8;
/** The pointer rests on a project this long before the figure changes, ms */
const REST_MS = 90;
/** Half the shape's longer side, as a share of its slot's shorter side */
const FILL = 0.42;
const TILT = 0.22;
/** Slow turn to either side, radians, and its speed */
const SWAY = { yaw: 0.35, speed: 0.4 };
/** The row being read is the one at this share of the window's height */
const READING = 0.42;
/** Share of Contact on screen when the @ begins to gather, and when it is whole */
const CLOSING = [0.55, 0.95];

const PLATES = projects.length;
const AT = PLATES + 1;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function Figure() {
  useEffect(() => {
    const near = document.getElementById("projects");
    if (!near || !heroLive()) return;

    let stop: (() => void) | undefined;
    let cancelled = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        // Also when the visitor lands below the list, on a link to Contact.
        if (!entry.isIntersecting && entry.boundingClientRect.top > 0) return;
        observer.disconnect();
        start()
          .then((dispose) => {
            if (cancelled) dispose();
            else stop = dispose;
          })
          // The page is complete without it.
          .catch((e: unknown) => console.warn("Figure unavailable.", e));
      },
      { rootMargin: "0px 0px 60% 0px" },
    );
    observer.observe(near);

    return () => {
      cancelled = true;
      observer.disconnect();
      stop?.();
    };
  }, []);

  return null;
}

async function start(): Promise<() => void> {
  const [quality, { loadKept }, { atSign }, { plates }, { ParticleField }, { DEFAULT_ASCII }] =
    await Promise.all([
      import("@/engine/quality"),
      import("@/engine/particles/emblem"),
      import("@/engine/particles/shapes/atSign"),
      import("@/engine/particles/shapes/plates"),
      import("@/engine/particles/ParticleField"),
      import("@/engine/ascii/AsciiPass"),
    ]);

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(pointer: fine)").matches;
  // A small picture: the middle tier's points cover it.
  const tier = quality.detectTier() === "low" ? "low" : "mid";
  const count = quality.TIERS[tier].particles;
  const css = getComputedStyle(document.documentElement);
  const fontFamily = css.getPropertyValue("--font-archivo").trim();
  const mono = css.getPropertyValue("--font-jetbrains").trim();
  await Promise.all([
    document.fonts.load(`500 12px ${mono.split(",")[0]}`),
    document.fonts.load(`900 160px ${fontFamily.split(",")[0]}`),
  ]);

  const loadClouds = async () => {
    const clouds = await Promise.all(
      projects.map(({ name, hero }) =>
        loadKept(
          {
            emblem: hero?.emblem ?? { kind: "text" },
            name,
            accentRegion: hero?.accentRegion,
          },
          count,
          { fontFamily },
        ),
      ),
    );
    return [...clouds, await plates(profile.stack.length)(count), await atSign(count)];
  };

  const stage = document.createElement("div");
  stage.className = "figure-stage";
  stage.dataset.cursor = "field";
  const canvas = document.createElement("canvas");
  stage.append(canvas);

  const slots = [...document.querySelectorAll<HTMLElement>("[data-figure-slot]")];
  const column = slots.find((s) => s.dataset.figureSlot === "column");
  const contact = slots.find((s) => s.dataset.figureSlot === "contact");
  const spot = document.querySelector<HTMLElement>("[data-figure-spot]");
  const caption = document.querySelector<HTMLElement>("[data-figure-caption]");
  const hint = document.querySelector<HTMLElement>("[data-figure-hint]");
  const rows = [...document.querySelectorAll<HTMLElement>(".project-row")];
  const stack = document.getElementById("stack");
  const about = document.getElementById("about");

  let field: ParticleField | null = null;
  let ready = false;
  let frame = 0;
  let last = 0;
  let time = 0;

  /** Where the figure should be and what it should show; -1 is nothing */
  let slot: HTMLElement | null = null;
  let want = -1;
  /** Where it is, what it shows, and how far that has gathered, 0 to 1 */
  let host: HTMLElement | null = null;
  let shown = -1;
  let gathered = 0;
  /** The project under the pointer or with focus */
  let pointed = -1;
  let pointedAt = 0;
  let restTimer: ReturnType<typeof setTimeout>;
  let held = false;

  /** Its line stays, so the figure keeps its size. */
  const hideHint = () => {
    if (hint) hint.style.visibility = "hidden";
  };
  const indexOf = (el: Element | null | undefined) => {
    const slug = el?.closest<HTMLElement>("[data-figure]")?.dataset.figure;
    return slug ? projects.findIndex((p) => p.slug === slug) : -1;
  };

  /** How much of Contact is on screen, 0 to 1 */
  const closing = () => {
    if (!contact) return 0;
    const { top, height } = contact.getBoundingClientRect();
    return clamp01((window.innerHeight - top) / Math.min(height, window.innerHeight));
  };

  /** Decides `slot` and `want` from the page as it is now. */
  const look = () => {
    if (held) return;
    const line = window.innerHeight * READING;
    const passed = (el: HTMLElement | null) => !!el && el.getBoundingClientRect().top < line;

    slot = null;
    want = -1;
    if (contact && closing() > 0.12) {
      slot = contact;
      want = AT;
    } else if (column && column.clientHeight > 0) {
      const { top, bottom } = column.getBoundingClientRect();
      if (bottom > 0 && top < window.innerHeight && !passed(about)) {
        slot = column;
        const open = rows.filter((row) => row.clientHeight > 0);
        const reading = open.findLast((row) => passed(row)) ?? open[0];
        // A filter may have taken the row that was pointed at.
        const gone = !passed(stack) && !open.some((row) => indexOf(row) === pointed);
        want = pointed >= 0 && !gone ? pointed : passed(stack) ? PLATES : indexOf(reading);
      }
    } else {
      slot =
        slots.find((s) => {
          if (s.dataset.figureSlot !== "row" || !s.closest("[data-open='true']")) return false;
          const { top, bottom, height } = s.getBoundingClientRect();
          return height > 0 && bottom > 0 && top < window.innerHeight;
        }) ?? null;
      want = indexOf(slot);
    }

    rows.forEach((row) => row.toggleAttribute("data-current", indexOf(row) === want));
    if (caption) {
      caption.parentElement!.style.opacity = slot === column ? "1" : "0";
      if (slot === column) caption.textContent = projects[want]?.name ?? "Stack";
    }
    wake();
  };

  const place = () => {
    if (!field || !host) return;
    const box = host.getBoundingClientRect();
    if (box.height === 0) return;
    const on = (host === contact && spot ? spot : host).getBoundingClientRect();
    const view = field.viewExtent();
    const unit = (2 * view.height) / box.height;
    field.setLayout({
      x: (on.left + on.width / 2 - box.left - box.width / 2) * unit,
      y: (box.top + box.height / 2 - on.top - on.height / 2) * unit,
      z: 0,
      scale: Math.min(on.width, on.height) * FILL * unit,
      tilt: TILT,
    });
    if (host !== contact) {
      field.setGround(null);
      return;
    }
    // As behind the opening's headline: the ridges stay above the text.
    const text = contact.parentElement!.querySelector("h2")!.getBoundingClientRect();
    field.setGround({
      height: 1,
      light: 1.6,
      clear: 1 - (2 * (text.top - box.top)) / box.height,
      peak: 1,
      peakX: ((on.left + on.width / 2 - box.left) / box.width) * 2 - 1,
    });
  };

  const draw = (now: number) => {
    frame = 0;
    if (!field || !ready) return;
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
    last = now;
    time += dt;

    const settled = host === slot && shown === want;
    if (!settled) {
      const gone = !host || host.getBoundingClientRect().bottom < 0;
      gathered = reduce || gone ? 0 : Math.max(0, gathered - dt / APART);
      if (gathered === 0) {
        if (host !== slot) {
          host = slot;
          if (host) host.append(stage);
          else stage.remove();
        }
        shown = want;
        if (shown >= 0) field.setEmblem(shown);
        place();
      }
    } else if (host === contact && !reduce) {
      const [from, to] = CLOSING;
      const aim = clamp01((closing() - from) / (to - from));
      gathered += (aim - gathered) * (1 - Math.exp(-dt * 4));
    } else {
      gathered = reduce ? 1 : Math.min(1, gathered + dt / GATHER);
    }

    field.setRunning(host !== null);
    if (!host) return;
    // Loose particles in a small slot would show its edges, so they fade there.
    field.setOpacity(host === contact ? 1 : clamp01(gathered * 2.5));
    field.setProgress(gathered);
    field.setLayout({ rotation: reduce ? 0 : SWAY.yaw * Math.sin(time * SWAY.speed) });
    // Still frames: carry on only until everything is in place.
    if (!reduce || host !== slot || shown !== want || gathered < 1) wake();
  };
  const wake = () => {
    if (!frame) frame = requestAnimationFrame(draw);
  };

  const onPoint = (e: Event) => {
    if (e instanceof PointerEvent && e.pointerType === "touch") return;
    const target = e.target as Element;
    const index = indexOf(target);
    clearTimeout(restTimer);
    // The way to the figure, and the figure itself, keep what it shows.
    if (index < 0 || index === pointed || target.closest("[data-figure-slot]")) return;
    restTimer = setTimeout(() => {
      pointed = index;
      pointedAt = window.scrollY;
      look();
    }, REST_MS);
  };
  const onScroll = () => {
    // Read on, and the figure follows the page again.
    if (Math.abs(window.scrollY - pointedAt) > 80) pointed = -1;
    look();
  };
  const onDown = () => (held = true);
  const onUp = () => {
    held = false;
    look();
  };
  const onLost = (e: Event) => {
    e.preventDefault();
    dispose();
  };

  const events = new AbortController();
  const { signal } = events;
  const resized = new ResizeObserver(look);
  const dispose = () => {
    events.abort();
    resized.disconnect();
    clearTimeout(restTimer);
    cancelAnimationFrame(frame);
    field?.dispose();
    field = null;
    stage.remove();
    if (caption) caption.textContent = "";
    hideHint();
    rows.forEach((row) => row.removeAttribute("data-current"));
  };

  if (reduce) hideHint();
  // Laid out before it is shown, so its first size is a real one.
  look();
  host = slot ?? contact ?? null;
  host?.append(stage);
  const clouds = loadClouds();
  clouds.catch(dispose);
  field = new ParticleField({
    canvas,
    tier,
    clouds,
    ink: css.getPropertyValue("--text").trim(),
    accent: css.getPropertyValue("--accent").trim(),
    ascii: reduce ? { ...DEFAULT_ASCII, smoothMs: 0 } : DEFAULT_ASCII,
    asciiFont: mono,
    pointer: finePointer && !reduce,
    stage: reduce ? undefined : stage,
    onTurn: hideHint,
    still: reduce,
    onResize: () => {
      place();
      wake();
    },
    onReady: () => {
      ready = true;
      wake();
    },
  });
  field.setAir(0.5, 0, 0);

  canvas.addEventListener("webglcontextlost", onLost, { signal });
  stage.addEventListener("pointerdown", onDown, { signal });
  window.addEventListener("pointerup", onUp, { signal });
  window.addEventListener("pointercancel", onUp, { signal });
  window.addEventListener("scroll", onScroll, { signal, passive: true });
  document.addEventListener("pointerover", onPoint, { signal });
  document.addEventListener("focusin", onPoint, { signal });
  resized.observe(document.body);
  look();
  return dispose;
}
