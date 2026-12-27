import type { Emblem } from "@/content/projects";
import { sampleGenerator } from "./generators";
import { type Cloud, pause, sampleSvg, sampleText } from "./sample";
import { shapes } from "./shapes";

export type EmblemSource = {
  emblem: Emblem;
  /** The project name, used by text emblems */
  name: string;
  accentRegion?: string;
};

/** Half the thickness given to a flat drawing, against half its longer side */
const DEPTH = 0.12;
/** Thinner for a name: its letters are small against its width */
const TEXT_DEPTH = 0.07;

type Options = {
  fontFamily?: string;
  fontStretch?: CanvasFontStretch;
  align?: "center" | "left";
  plain?: boolean;
};

/** Points of each emblem that stay in memory for the figure below the hero (figure/Figure.tsx) */
const KEEP = 12_000;
const kept = new Map<string, Promise<Cloud | null>>();
const keyOf = ({ emblem, name, accentRegion }: EmblemSource) =>
  JSON.stringify([emblem, name, accentRegion]);

/** loadEmblem, but the hero's own cloud where it has one: any first part of it is the whole shape. */
export async function loadKept(source: EmblemSource, count: number, options: Options) {
  const cloud = await kept.get(keyOf(source));
  return cloud && cloud.points.length >= count * 4 ? cloud : loadEmblem(source, count, options);
}

export function loadEmblem(source: EmblemSource, count: number, options: Options = {}) {
  const cloud = sampleEmblem(source, count, options);
  const key = keyOf(source);
  if (!options.plain && !kept.has(key))
    kept.set(
      key,
      cloud.then(
        ({ points, normals }) => ({
          points: points.slice(0, KEEP * 4),
          normals: normals?.slice(0, KEEP * 4),
        }),
        () => null,
      ),
    );
  return cloud;
}

/**
 * Samples any emblem kind from projects.ts into a cloud of `count` points. Every
 * kind comes out solid, with depth and normals, so a project needs no shape of
 * its own to get a 3D chapter. `plain` keeps text flat and unlit, for the openings.
 * Each emblem is sampled in a task of its own (pause), so the page stays
 * responsive however many there are.
 */
async function sampleEmblem(
  { emblem, name, accentRegion }: EmblemSource,
  count: number,
  { fontFamily, fontStretch, align, plain = false }: Options,
): Promise<Cloud> {
  switch (emblem.kind) {
    case "shape":
      await pause();
      return shapes[emblem.id](count);
    case "svg":
      return sampleSvg(emblem.src, count, {
        accentId: accentRegion,
        solid: true,
        depth: emblem.depth ?? DEPTH,
      });
    case "generator":
      await pause();
      return sampleGenerator(emblem.id, count, { solid: true, depth: DEPTH });
    case "text":
      // The canvas falls back to another face silently if the font is not loaded yet.
      // Only the first family is awaited: next/font's fallback face is
      // local("Arial"), which phones without Arial fail to load, rejecting the call.
      if (fontFamily) await document.fonts.load(`900 160px ${fontFamily.split(",")[0]}`);
      await pause();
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
