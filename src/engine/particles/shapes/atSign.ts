import type { Shape } from "./index";
import { Solid, type Vec2, type Vec3 } from "./solid";

/*
  The figure of the Contact section: an @, bent from one round bar, with its
  letter as the accent. Not a project's shape, so it is not registered in
  index.ts.
*/

const TAU = Math.PI * 2;
const BAR = 0.115;
/** Radius of the letter's bowl, and of the ring round it */
const BOWL = 0.36;
const RING = 0.97;
/** Where the letter's stem stands */
const STEM = 0.42;
/** The ring stops here, short of a full turn */
const END = TAU * 0.86;

/** The bar's course: down the stem, round the hook and along the ring, t from 0 to 1 */
function course(t: number): Vec2 {
  if (t < 0.14) return [STEM, 0.4 - (t / 0.14) * 0.52];
  if (t < 0.3) {
    // Half an ellipse from the stem's foot to the ring's start.
    const a = Math.PI + ((t - 0.14) / 0.16) * Math.PI;
    const half = (RING - STEM) / 2;
    return [STEM + half + Math.cos(a) * half, -0.12 + Math.sin(a) * 0.3];
  }
  const a = -0.124 + ((t - 0.3) / 0.7) * (END + 0.124);
  return [Math.cos(a) * RING, Math.sin(a) * RING];
}

/** A round bar along a flat course */
const bar =
  (at: (t: number) => Vec2) =>
  (u: number, v: number): Vec3 => {
    const h = 1e-3;
    const [x, y] = at(u);
    const [ax, ay] = at(Math.max(0, u - h));
    const [bx, by] = at(Math.min(1, u + h));
    const l = Math.hypot(bx - ax, by - ay) || 1;
    const across = Math.cos(v * TAU) * BAR;
    return [
      x + ((by - ay) / l) * across,
      y - ((bx - ax) / l) * across,
      -Math.sin(v * TAU) * BAR * 1.35,
    ];
  };

export const atSign: Shape = (count) => {
  const letter = { accent: true, breath: 0.02, tone: 0.8 };
  const tip = (t: number): Vec3 => [...course(t), 0];
  return new Solid()
    .sheet(bar(course), 160, 12)
    .sheet(
      bar((t) => [Math.cos(t * TAU) * BOWL, Math.sin(t * TAU) * BOWL]),
      64,
      12,
      letter,
    )
    .sphere(tip(0), [BAR, BAR, BAR * 1.35])
    .sphere(tip(1), [BAR, BAR, BAR * 1.35])
    .cloud(count);
};
