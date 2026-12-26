import { Solid, type Vec3 } from "./solid";
import type { Shape } from "./index";

/*
  SubspaceAD: a steel hex nut, in the proportions of an M10. The bore runs
  along z. Its corners are cut by a cone at both ends, as on a real nut, which
  leaves the curved line between each side and the chamfer. The scratch on the
  front face is the anomaly.
*/

const TAU = Math.PI * 2;
/** Centre to corner, and centre to the middle of a side */
const CORNER = 1;
const FLAT = CORNER * Math.cos(Math.PI / 6);
/** Half the nut's height */
const H = 0.44;
/** Where the flat face ends and the chamfer starts, and how steeply it falls */
const FACE = 0.83;
const FALL = Math.tan(Math.PI / 6);
/** Bore: mouth of the countersink, then the crest and root of the thread */
const MOUTH = 0.6;
const CREST = 0.48;
const ROOT = 0.575;
const TURNS = 4;

/** Distance from the axis to the hexagon's outline, in direction a */
const outline = (a: number) => {
  const sixth = Math.PI / 3;
  return FLAT / Math.cos((((a % sixth) + sixth) % sixth) - sixth / 2);
};
/** Height of the front surface at radius r */
const top = (r: number) => H - Math.max(0, r - FACE) * FALL;

/** Three strokes side by side, running out to points */
const scratched = (x: number, y: number) => {
  const c = Math.cos(0.55);
  const s = Math.sin(0.55);
  const [u, v] = [(x - 0.5) * c + (y - 0.51) * s, (y - 0.51) * c - (x - 0.5) * s];
  return [
    [0, 0, 0.24, 0.024],
    [0.05, 0.1, 0.15, 0.016],
    [-0.05, -0.1, 0.17, 0.018],
  ].some(([cu, cv, length, width]) => {
    const t = (u - cu) / length;
    return Math.abs(t) < 1 && Math.abs(v - cv + 0.012 * Math.sin(u * 40)) < width * (1 - t * t);
  });
};

export const hexNut: Shape = (count) => {
  const nut = new Solid();
  const polar = (r: number, a: number, z: number): Vec3 => [r * Math.cos(a), r * Math.sin(a), z];

  for (const side of [1, -1]) {
    const flip = { flip: side < 0 };
    // Flat face, from the countersink out to the chamfer.
    nut.sheet(
      (u, v) => polar(MOUTH + (FACE - MOUTH) * u, v * TAU, side * H),
      6,
      96,
      side > 0 ? { accent: scratched } : {},
      flip,
    );
    // Chamfer: the cone from the face down to the hexagon's outline.
    nut.sheet(
      (u, v) => {
        const r = FACE + (outline(v * TAU) - FACE) * u;
        return polar(r, v * TAU, side * top(r));
      },
      3,
      96,
      {},
      flip,
    );
    // Countersink, from the face into the thread.
    nut.sheet(
      (u, v) => polar(CREST + (MOUTH - CREST) * u, v * TAU, side * (H - (MOUTH - CREST) * (1 - u))),
      3,
      96,
      { tone: 0.7 },
      flip,
    );
    for (let i = 0; i < 96; i++) {
      const [a, b] = [(i / 96) * TAU, ((i + 1) / 96) * TAU];
      const m = (a + b) / 2;
      nut.edge(polar(MOUTH, a, side * H), polar(MOUTH, b, side * H), [
        -0.4 * Math.cos(m),
        -0.4 * Math.sin(m),
        side,
      ]);
      const [ra, rb] = [outline(a), outline(b)];
      const n = Math.round((m - Math.PI / 6) / (Math.PI / 3)) * (Math.PI / 3) + Math.PI / 6;
      nut.edge(polar(ra, a, side * top(ra)), polar(rb, b, side * top(rb)), [
        Math.cos(n),
        Math.sin(n),
        side * 0.9,
      ]);
    }
  }

  // The six sides, each ending on the chamfer's curve, and the edges between them.
  for (let k = 0; k < 6; k++) {
    const [a, b] = [(k * TAU) / 6, ((k + 1) * TAU) / 6];
    const [p, q] = [polar(CORNER, a, 0), polar(CORNER, b, 0)];
    nut.sheet(
      (u, v) => {
        const x = p[0] + (q[0] - p[0]) * u;
        const y = p[1] + (q[1] - p[1]) * u;
        return [x, y, (v * 2 - 1) * top(Math.hypot(x, y))];
      },
      16,
      1,
    );
    nut.edge([p[0], p[1], -top(CORNER)], [p[0], p[1], top(CORNER)], [p[0], p[1], 0]);
  }

  // The thread: one groove winding along the bore, facing inwards.
  const depth = H - (MOUTH - CREST);
  nut.sheet(
    (u, v) => {
      const turn = v * TURNS - u;
      const wave = Math.abs((turn - Math.floor(turn)) * 2 - 1);
      return polar(CREST + (ROOT - CREST) * wave, u * TAU, (v * 2 - 1) * depth);
    },
    48,
    TURNS * 8,
    // Dark down in the groove, bright along its crest.
    {
      density: 2,
      tone: (x, y) => 0.2 + (1.4 * (ROOT - Math.hypot(x, y))) / (ROOT - CREST),
    },
    { flip: true },
  );

  return nut.turn(-0.5, 0.15, 0.12).cloud(count);
};
