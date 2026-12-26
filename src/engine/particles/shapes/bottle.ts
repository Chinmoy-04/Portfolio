import { Solid, type Vec2, type Vec3 } from "./solid";
import type { Shape } from "./index";

/*
  Bottle Inspection: an empty returnable bottle, in centimetres, in the
  proportions of a half-litre longneck. Flutes round the shoulder and the foot
  let a turned body show that it turns. The amber ring is the band under
  inspection.
*/

/** Radius at each height, from the foot to under the mouth. Rounded between the points. */
const BODY: Vec2[] = [
  [2.9, 0],
  [3.4, 0.25],
  [3.6, 0.9],
  [3.6, 3],
  [3.6, 8],
  [3.6, 12.6],
  [3.42, 14.2],
  [2.8, 16],
  [2, 17.9],
  [1.58, 20],
  [1.42, 22.3],
  [1.35, 24.2],
];
/** 1 between two heights, fading out over `soft` */
const between = (y: number, from: number, to: number, soft: number) =>
  Math.max(0, Math.min(1, (y - from) / soft, (to - y) / soft));
const FLUTES = 12;
/** How deep the flutes are at each height */
const cut = (y: number) => 0.5 * between(y, 13, 19.4, 2) + 0.35 * between(y, 0.9, 5, 1.2);
/** Where the band sits */
const BAND: Vec2 = [6.6, 9.2];

/** Smooth curve through the profile (Catmull-Rom), t from 0 to 1 */
const profile = (t: number): Vec2 => {
  const s = t * (BODY.length - 1);
  const i = Math.min(BODY.length - 2, Math.floor(s));
  const f = s - i;
  const p = (k: number) => BODY[Math.min(BODY.length - 1, Math.max(0, i + k))];
  return [0, 1].map((k) => {
    const [a, b, c, d] = [p(-1)[k], p(0)[k], p(1)[k], p(2)[k]];
    return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
  }) as Vec2;
};

export const bottle: Shape = (count) => {
  const glass = new Solid();
  const spin = (r: number, y: number, a: number): Vec3 => [r * Math.sin(a), y, r * Math.cos(a)];

  glass.sheet(
    (u, v) => {
      const [r, y] = profile(v);
      const a = u * Math.PI * 2;
      return spin(r - cut(y) * Math.sin((a * FLUTES) / 2) ** 2, y, a);
    },
    FLUTES * 6,
    44,
    // Ridges catch the light, grooves lose it.
    { tone: (x, y, z) => 1 + 1.3 * cut(y) * Math.cos(Math.atan2(x, z) * FLUTES) },
  );
  // The mouth: a collar, a groove, and the thick lip round the opening.
  glass.lathe([
    [1.35, 24.2],
    [1.72, 24.35],
    [1.72, 24.9],
    [1.45, 25.05],
    [1.45, 25.5],
    [1.78, 25.6],
    [1.78, 26.3],
    [1.6, 26.5],
    [1.05, 26.5],
  ]);
  // Inside of the neck, and the foot with its hollow.
  glass.lathe(
    [
      [1.05, 26.5],
      [1, 22],
    ],
    { tone: 0.3 },
  );
  glass.lathe(
    [
      [0.01, 0.9],
      [1.6, 0.5],
      [2.3, 0],
      [2.9, 0],
    ],
    { density: 0.5, tone: 0.6 },
  );
  // The band stands off the glass, so it stays a ring from every side. The steps
  // above and below it are plain: amber ones at the back glint through the glass.
  const [low, high] = BAND;
  glass.lathe(
    [
      [3.9, low],
      [3.9, high],
    ],
    { accent: true, breath: 0.12 },
  );
  for (const step of [
    [
      [3.6, low],
      [3.9, low],
    ],
    [
      [3.9, high],
      [3.6, high],
    ],
  ] as Vec2[][])
    glass.lathe(step, { tone: 0.5 });

  return glass.turn(0, 0.08, -0.14).cloud(count);
};
