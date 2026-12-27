"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

/*
  The portrait, developing out of characters: it first comes on screen printed
  in the site's glyphs, and the photograph follows from left to right. Under
  the pointer it turns back into characters for a moment.

  A canvas over the image holds the characters. They are drawn once; each frame
  only copies the cells that show. Without the script, under reduced motion, or
  until the image has loaded, it is simply the photograph.
*/

const CELL = { width: 5, height: 8 };
const RAMP = " .,:;i1tfLCG08@";
/** Seconds for the photograph to pass over the characters */
const DEVELOP = 1.6;
/** Reach of the pointer, px, and the seconds a cell stays in characters after it */
const REACH = 46;
const LINGER = 0.9;

/** A fixed random number from 0 to 1 for each cell, so their edge is ragged */
const scatter = (i: number) => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;

export function Portrait({ name }: { name: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const image = imageRef.current;
    if (!canvas || !image) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    let cancelled = false;
    let print: HTMLCanvasElement | null = null;
    let cols = 0;
    let rows = 0;
    let dpr = 1;
    /** Per cell: seconds left as a character */
    let left = new Float32Array(0);
    let last = 0;
    const pointer = { x: 0, y: 0, on: false };

    /** Prints the whole portrait in characters, off screen. */
    const prepare = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cols = Math.floor(image.clientWidth / CELL.width);
      rows = Math.floor(image.clientHeight / CELL.height);
      if (cols === 0 || rows === 0) return false;
      const small = document.createElement("canvas");
      small.width = cols;
      small.height = rows;
      const read = small.getContext("2d", { willReadFrequently: true });
      print = document.createElement("canvas");
      print.width = canvas.width = cols * CELL.width * dpr;
      print.height = canvas.height = rows * CELL.height * dpr;
      const ink = print.getContext("2d");
      if (!read || !ink) return false;
      read.imageSmoothingQuality = "high";
      read.drawImage(image, 0, 0, cols, rows);
      const { data } = read.getImageData(0, 0, cols, rows);
      const css = getComputedStyle(canvas);
      ink.scale(dpr, dpr);
      ink.fillStyle = css.getPropertyValue("--bg");
      ink.fillRect(0, 0, cols * CELL.width, rows * CELL.height);
      ink.font = `700 ${CELL.height}px ${css.fontFamily}`;
      ink.textAlign = "center";
      ink.textBaseline = "middle";
      for (let i = 0; i < cols * rows; i++) {
        const [r, g, b, a] = data.subarray(i * 4, i * 4 + 4);
        const light = ((0.3 * r + 0.59 * g + 0.11 * b) / 255) * (a / 255);
        const glyph = RAMP[Math.min(RAMP.length - 1, Math.floor(light ** 0.75 * RAMP.length))];
        // Brighter than the photograph: a glyph covers only part of its cell.
        const k = Math.min(1.7, 255 / Math.max(r, g, b, 1));
        ink.fillStyle = `rgb(${r * k} ${g * k} ${b * k})`;
        ink.fillText(
          glyph,
          ((i % cols) + 0.5) * CELL.width,
          (Math.floor(i / cols) + 0.5) * CELL.height,
        );
      }
      left = new Float32Array(cols * rows);
      return true;
    };

    const draw = (now: number) => {
      frame = 0;
      const ctx = canvas.getContext("2d");
      if (!ctx || !print) return;
      const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
      last = now;
      const w = CELL.width * dpr;
      const h = CELL.height * dpr;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let busy = pointer.on;
      for (let i = 0; i < left.length; i++) {
        const x = i % cols;
        const y = Math.floor(i / cols);
        if (pointer.on) {
          const d = Math.hypot(
            (x + 0.5) * CELL.width - pointer.x,
            (y + 0.5) * CELL.height - pointer.y,
          );
          // A ragged edge, as cells let go at different times.
          if (d < REACH) left[i] = Math.max(left[i], LINGER * (0.4 + 0.6 * scatter(i)));
        }
        if (left[i] <= 0) continue;
        busy = true;
        ctx.drawImage(print, x * w, y * h, w, h, x * w, y * h, w, h);
        left[i] -= dt;
      }
      if (busy) wake();
      else last = 0;
    };
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch" || !print) return;
      const box = canvas.getBoundingClientRect();
      pointer.x = e.clientX - box.left;
      pointer.y = e.clientY - box.top;
      pointer.on = true;
      wake();
    };
    const onLeave = () => {
      pointer.on = false;
    };

    // Printed while it is still below the screen, developed once it is well on it.
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        for (let i = 0; i < left.length; i++)
          left[i] = DEVELOP * (0.15 + 0.6 * ((i % cols) / cols) + 0.25 * scatter(i));
        last = 0;
        wake();
      },
      { threshold: 0.35 },
    );
    const show = () => {
      if (cancelled || !prepare()) return;
      if (image.getBoundingClientRect().top > window.innerHeight * 0.65)
        canvas.getContext("2d")?.drawImage(print!, 0, 0);
      observer.observe(canvas);
    };
    image
      .decode()
      .then(() => document.fonts.ready)
      .then(show, () => {});

    // Another size needs another print.
    const resized = new ResizeObserver(() => {
      if (!print) return;
      if (Math.floor(image.clientWidth / CELL.width) !== cols) prepare();
    });
    resized.observe(image);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      resized.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <div className="relative">
      <Image
        ref={imageRef}
        src="/portrait-duotone.png"
        alt={`Portrait of ${name}`}
        width={800}
        height={800}
        sizes="(min-width: 1280px) 340px, (min-width: 1024px) 260px, 70vw"
        className="h-auto w-full"
      />
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="no-print absolute inset-0 h-full w-full font-mono"
      />
    </div>
  );
}
