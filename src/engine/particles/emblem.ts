import type { Emblem } from "@/content/projects";
import { sampleGenerator } from "./generators";
import { type Cloud, sampleSvg, sampleText } from "./sample";
import { shapes } from "./shapes";

export type EmblemSource = {
  emblem: Emblem;
  /** The project name, used by text emblems */
  name: string;
  accentRegion?: string;
};

/** Each emblem is sampled in a task of its own, so the page stays responsive however many there are. */
const ownTask = () => new Promise((resolve) => setTimeout(resolve));

/** Half the thickness given to a flat drawing, against half its longer side */
const DEPTH = 0.12;
/** Thinner for a name: its letters are small against its width */
const TEXT_DEPTH = 0.07;

/**
 * Samples any emblem kind from projects.ts into a cloud of `count` points. Every
 * kind comes out solid, with depth and normals, so a project needs no shape of
 * its own to get a 3D chapter. `plain` keeps text flat and unlit, for the openings.
 */
export async function loadEmblem(
  { emblem, name, accentRegion }: EmblemSource,
  count: number,
  {
    fontFamily,
    fontStretch,
    align,
    plain = false,
  }: {
    fontFamily?: string;
    fontStretch?: CanvasFontStretch;
    align?: "center" | "left";
    plain?: boolean;
  } = {},
): Promise<Cloud> {
  switch (emblem.kind) {
    case "shape":
      await ownTask();
      return shapes[emblem.id](count);
    case "svg":
      return sampleSvg(emblem.src, count, {
        accentId: accentRegion,
        solid: true,
        depth: emblem.depth ?? DEPTH,
      });
    case "generator":
      await ownTask();
      return sampleGenerator(emblem.id, count, { solid: true, depth: DEPTH });
    case "text":
      // The canvas falls back to another face silently if the font is not loaded yet.
      // Only the first family is awaited: next/font's fallback face is
      // local("Arial"), which phones without Arial fail to load, rejecting the call.
      if (fontFamily) await document.fonts.load(`900 160px ${fontFamily.split(",")[0]}`);
      await ownTask();
      // A chapter sets one word per line, so a long name still fills its place.
      return plain
        ? sampleText(name, count, { fontFamily, fontStretch, align })
        : sampleText(name.replaceAll(" ", "\n"), count, {
            fontFamily,
            fontStretch,
            align,
            solid: true,
            depth: TEXT_DEPTH,
          });
    case "glb":
      throw new Error("GLB emblems are not supported yet");
  }
}
