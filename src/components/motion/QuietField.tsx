"use client";

import { useEffect, useRef } from "react";
import type { BackgroundHandle } from "asciify-engine/kit";

type Rect = { left: number; top: number; width: number; height: number };

/*
  The quiet ASCII field behind Projects, About and Stack (asciify-engine,
  MIT). It fills the viewport behind this region, never reacts to the
  pointer, and goes quiet right behind each line of text inside elements
  marked data-field-clear, so text always sits on calm ground.

  The library itself pauses off screen, holds a still frame under reduced
  motion, and leaves the page untouched without WebGL2.

  It is mounted with the page, not on approach (`lazy: false`): "View projects"
  arrives in one frame, and on a first visit the browser must compile the
  shaders first. On Windows it compiles the field's shader once more at the first
  paint, which freezes every canvas meanwhile, and puts that off until the field
  is shown. oneScene keeps both short, and warmUp gets the second one done behind
  the opening's counter, or else while the page stands still. With the shaders
  cached, both take no time.
*/

/** How long the page must be still before warmUp, in ms: longer than the counter's dissolve runs on after the headline shows (Hero.tsx). */
const STILL_MS = 2000;

/*
  The library's shader holds all of its 14 scenes and every pointer effect, and
  picks by uniform, so the browser compiles all of them: over 2 s of freeze on a
  first visit, against 0.3 s for the one scene in use. This runs `mount` with
  those two choices written into the shader as constants. The picture is the
  same. If a later version of the library words its shader differently, nothing
  is replaced and only the time is lost (tests/recruiter-path.spec.ts notices).
*/
const CHOICES = [
  ["uniform int uScene;", "const int uScene = 4;"], // drift
  ["uniform int uHoverMode;", "const int uHoverMode = 0;"], // none, as `cursor: false`
];
function oneScene<T>(mount: () => T): T {
  const gl = WebGL2RenderingContext.prototype;
  const original = gl.shaderSource;
  gl.shaderSource = function (shader, source) {
    for (const [from, to] of CHOICES) source = source.replace(from, to);
    original.call(this, shader, source);
  };
  try {
    return mount();
  } finally {
    gl.shaderSource = original;
  }
}

export function QuietField({ regionRef }: { regionRef: React.RefObject<HTMLElement | null> }) {
  const canvasHost = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = canvasHost.current;
    const region = regionRef.current;
    if (!host || !region) return;

    // Clear rects are viewport coordinates, so they change with scroll and
    // layout. Return the same array until one of those moves.
    let cache: Rect[] = [];
    let cacheKey = "";
    let layoutVersion = 0;
    const observer = new ResizeObserver(() => {
      layoutVersion++;
    });
    observer.observe(region);

    // One rect per line of text, so the field keeps flowing between lines
    // and rows instead of going quiet over whole blocks. The library (4.33) reads
    // its map of them upside down, so they are handed over mirrored within the canvas
    // (tests/below-hero.spec.ts notices when a later version no longer does).
    const range = document.createRange();
    const rects = () => {
      const key = `${window.scrollY}|${window.innerWidth}|${window.innerHeight}|${layoutVersion}`;
      if (key === cacheKey) return cache;
      cacheKey = key;
      const next: Rect[] = [];
      const field = host.getBoundingClientRect();
      region.querySelectorAll<HTMLElement>("[data-field-clear]").forEach((el) => {
        // A closed project panel is clipped to nothing; its text is not shown.
        if (el.closest("[data-open='false']")) return;
        const box = el.getBoundingClientRect();
        if (box.bottom < 0 || box.top > window.innerHeight || box.width === 0) return;
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          if (!node.textContent?.trim()) continue;
          range.selectNodeContents(node);
          for (const r of range.getClientRects()) {
            if (r.bottom < 0 || r.top > window.innerHeight) continue;
            const top = field.top + field.bottom - r.bottom;
            next.push({ left: r.left, top, width: r.width, height: r.height });
          }
        }
      });
      cache = next;
      return cache;
    };

    // The library loads after first paint, in its own chunk: the field sits
    // below the fold and the page is complete without it.
    let handle: BackgroundHandle | null = null;
    let cancelled = false;

    let movedAt = performance.now();
    const onScroll = () => {
      movedAt = performance.now();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    let timer: ReturnType<typeof setTimeout>;
    const warmUp = () => {
      if (cancelled) return;
      const { intro, introRevealed } = document.documentElement.dataset;
      const opening = intro === "counter" && introRevealed === undefined;
      const counting = opening && !document.querySelector(".intro-counter.is-done");
      if (opening) movedAt = performance.now();
      if (!counting && performance.now() - movedAt < STILL_MS) {
        timer = setTimeout(warmUp, 250);
        return;
      }
      window.removeEventListener("scroll", onScroll);
      handle?.field?.canvas.getContext("webgl2")?.flush();
    };

    import("asciify-engine/kit")
      .then(({ background, drift }) => {
        if (cancelled) return;
        handle = oneScene(() =>
          background(host, {
            preset: drift,
            ink: "--field-ink",
            accent: "--muted",
            lazy: false,
            cursor: false,
            opacity: 0.55,
            clear: rects,
            clearPadding: 6,
            clearSoftness: 20,
            clearStrength: 0.95,
          }),
        );
        handle.field?.ready.then(warmUp, () => {});
      })
      .catch(() => {
        // No WebGL or the field failed: the page is complete without it.
      });

    return () => {
      cancelled = true;
      clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      observer.disconnect();
      handle?.destroy();
    };
  }, [regionRef]);

  return (
    <div aria-hidden="true" className="no-print pointer-events-none absolute inset-0 z-0">
      <div ref={canvasHost} className="sticky top-0 h-[100dvh] w-full" />
    </div>
  );
}
