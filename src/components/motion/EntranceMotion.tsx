"use client";

import { useEffect } from "react";

/*
  Entrance for the blocks below the hero: anything marked data-reveal rises
  into place once, as it first comes on screen, and its section heading prints
  in from the left, cell by cell (globals.css).

  Content is never hidden by the server or by CSS alone. This script marks only
  the blocks that are still below the screen, so without it the page is simply
  complete. Off under reduced motion.
*/
export function EntranceMotion() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const observer = new IntersectionObserver((entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        target.removeAttribute("data-wait");
        observer.unobserve(target);
      }
    });
    const waiting = [...document.querySelectorAll<HTMLElement>("[data-reveal]")].filter(
      (el) => el.getBoundingClientRect().top > window.innerHeight,
    );
    for (const el of waiting) {
      el.dataset.wait = "";
      observer.observe(el);
    }

    return () => {
      observer.disconnect();
      for (const el of waiting) delete el.dataset.wait;
    };
  }, []);

  return null;
}
