import { type Finish, Solid, unit, type Vec3 } from "./solid";
import type { Shape } from "./index";

/*
  Air Gesture Controller: an open left hand, palm to the visitor, in
  centimetres. The hand is a skeleton of tapered bars that melt into each other,
  which gives it one skin with real webs, mounds and hollows. The skin is found
  on a grid and handed to the Solid as patches. The fingertips are the accent:
  they are what the camera follows.
*/

/** A bone: x, y, z and radius at both ends */
type Bone = [number, number, number, number, number, number, number, number];
type Joint = [x: number, y: number, z: number, r: number];

const rad = Math.PI / 180;

/**
 * A finger from its knuckle: `lean` is sideways, `lengths` its three bones.
 * Each bone bends a little further towards the visitor than the last.
 */
const finger = (
  [x, y, z]: Vec3,
  lean: number,
  lengths: Vec3,
  size: number,
  curl: number,
): Joint[] => {
  const joints: Joint[] = [[x, y, z, 0.98 * size]];
  const radii = [
    [0.96, 0.86],
    [0.92, 0.8],
    [0.86, 0.66],
  ];
  lengths.forEach((length, i) => {
    const bend = curl * [0.4, 1, 1.9][i] * rad;
    // The flesh of each bone swells between the joints.
    [0.5, 0.5].forEach((part, half) => {
      const [px, py, pz] = joints[joints.length - 1];
      const l = length * part;
      joints.push([
        px + Math.sin(lean * rad) * Math.cos(bend) * l,
        py + Math.cos(lean * rad) * Math.cos(bend) * l,
        pz + Math.sin(bend) * l,
        radii[i][half] * size,
      ]);
    });
  });
  return joints;
};

const DIGITS: Joint[][] = [
  finger([-2.75, 8.6, 0.1], -15, [4.1, 2.5, 2], 1, 8),
  finger([-0.85, 9.1, 0.1], -3, [4.5, 2.9, 2.1], 1.02, 6),
  finger([1.05, 8.8, 0.1], 9, [4.2, 2.7, 2.1], 0.98, 8),
  finger([2.85, 7.7, 0.1], 24, [3.4, 2, 1.8], 0.86, 11),
  [
    [-2.1, 2, 0.5, 1.6],
    [-3.7, 3.7, 0.9, 1.5],
    [-5, 5.2, 1.1, 1.12],
    [-6, 6.4, 1.2, 1.12],
    [-6.8, 7.5, 1.25, 0.98],
    [-7.45, 8.5, 1.35, 1.02],
    [-7.95, 9.4, 1.45, 0.74],
  ],
];

const bones = (joints: Joint[]) => joints.slice(1).map((j, i): Bone => [...joints[i], ...j]);

/** Bones of the palm and the wrist */
const PALM: Bone[] = [
  [-1.1, 1.2, -0.1, 1.35, -2.75, 8.4, -0.15, 1.05],
  [-0.4, 1.2, -0.1, 1.35, -0.85, 8.8, -0.15, 1.08],
  [0.4, 1.2, -0.1, 1.35, 1.05, 8.5, -0.15, 1.05],
  [1.1, 1.2, -0.1, 1.35, 2.75, 7.4, -0.1, 1],
  // The pads under the fingers, the ball of the thumb and the heel of the hand
  [-2.5, 8.1, 0.45, 0.85, 2.5, 7.3, 0.45, 0.8],
  [-1.9, 2.1, 0.7, 1.35, -3, 4.4, 0.8, 1.2],
  [2.1, 1.9, 0.45, 1.25, 2.6, 5, 0.4, 1.15],
  [-1.15, 1.4, 0, 1.4, -1.35, -5, -0.1, 1.55],
  [1.15, 1.4, 0, 1.4, 1.35, -5, -0.1, 1.55],
];
/** The fingers, each with a ball that holds it, so far ones are skipped quickly */
const FINGERS = DIGITS.map((joints) => {
  const [a, b] = [joints[0], joints[joints.length - 1]];
  const mid = [0, 1, 2].map((k) => (a[k] + b[k]) / 2);
  const reach = joints.map(([x, y, z, r]) => Math.hypot(x - mid[0], y - mid[1], z - mid[2]) + r);
  return { bones: bones(joints), mid, reach: Math.max(...reach) };
});
/** The forearm is cut here */
const CUT = -2.6;

const toBone = (b: Bone, x: number, y: number, z: number) => {
  const dx = b[4] - b[0];
  const dy = b[5] - b[1];
  const dz = b[6] - b[2];
  const px = x - b[0];
  const py = y - b[1];
  const pz = z - b[2];
  const t = (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz);
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = px - dx * k;
  const ey = py - dy * k;
  const ez = pz - dz * k;
  return Math.sqrt(ex * ex + ey * ey + ez * ez) - b[3] - (b[7] - b[3]) * k;
};
/** The nearer of two distances, blended where they are within k of each other */
const melt = (a: number, b: number, k: number) => {
  const h = k - Math.abs(a - b);
  return Math.min(a, b) - (h > 0 ? (h * h) / (4 * k) : 0);
};

/** Distance to the skin, negative inside */
const skin = (x: number, y: number, z: number) => {
  let d = Infinity;
  for (const b of PALM) d = melt(d, toBone(b, x, y, z), 1);
  for (const { bones, mid, reach } of FINGERS) {
    const off = Math.sqrt((x - mid[0]) ** 2 + (y - mid[1]) ** 2 + (z - mid[2]) ** 2) - reach;
    if (off > d + 0.7) continue;
    let f = Infinity;
    for (const b of bones) f = melt(f, toBone(b, x, y, z), 0.12);
    d = melt(d, f, 0.7);
  }
  return Math.max(d, CUT - y);
};

/** Where the skin folds: across each finger joint, and the lines of the palm */
type Crease = [number, number, number, number];
const CREASES: Crease[] = [
  ...DIGITS.flatMap((joints, digit) =>
    (digit === 4 ? [3, 5] : [1.35, 2.5, 4]).map((at): Crease => {
      const i = Math.floor(at);
      const [a, b] = [joints[i], joints[Math.min(i + 1, 6)]];
      const [x, y] = [a[0] + (b[0] - a[0]) * (at - i), a[1] + (b[1] - a[1]) * (at - i)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [nx, ny] = [(-(b[1] - a[1]) / l) * 0.75, ((b[0] - a[0]) / l) * 0.75];
      return [x - nx, y - ny, x + nx, y + ny];
    }),
  ),
  // Life line, head line, heart line
  ...[
    [-3.3, 6.5, -1.7, 6, -0.7, 4.6, -0.4, 2.9, -0.6, 1.3],
    [-3.3, 6.6, -1.4, 6.3, 0.6, 5.5, 2.3, 4.2],
    [3.4, 6.1, 1.7, 6.2, 0, 6.8, -1.5, 7.9],
  ].flatMap((line) =>
    Array.from({ length: line.length / 2 - 1 }, (_, i): Crease => [
      line[i * 2],
      line[i * 2 + 1],
      line[i * 2 + 2],
      line[i * 2 + 3],
    ]),
  ),
];
const toCrease = ([ax, ay, bx, by]: Crease, x: number, y: number) => {
  const dx = bx - ax;
  const dy = by - ay;
  const t = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy);
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.sqrt((x - ax - dx * k) ** 2 + (y - ay - dy * k) ** 2);
};

/** Beyond the last joint of a finger */
const onTip = (x: number, y: number, z: number) =>
  DIGITS.some((joints) => {
    const [a, b] = [joints[4], joints[6]];
    const along =
      (x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1]) + (z - a[2]) * (b[2] - a[2]);
    return along > 0.35 && Math.hypot(x - b[0], y - b[1], z - b[2]) < 2.6;
  });

/** Grid step, and the box the hand fits in */
const STEP = 0.45;
const FROM: Vec3 = [-9.4, -3.2, -2.4];
const SIZE = [38, 53, 15];

type Patch = [Vec3, Vec3, Vec3, Vec3];

/** The skin in four-sided pieces, their corners anticlockwise seen from outside. */
function skinPatches() {
  const patches: Patch[] = [];
  const [nx, ny, nz] = SIZE;
  const at = (i: number, j: number, k: number) => (i * ny + j) * nz + k;
  const d = new Float32Array(nx * ny * nz);
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++)
      for (let k = 0; k < nz;) {
        const v = skin(FROM[0] + i * STEP, FROM[1] + j * STEP, FROM[2] + k * STEP);
        // Far from the skin the next few steps cannot reach it either.
        const run = Math.max(1, Math.floor(Math.abs(v) / STEP) - 1);
        for (const end = Math.min(nz, k + run); k < end; k++) d[at(i, j, k)] = v;
      }

  // One corner per grid cell that the skin passes through (surface nets).
  const corners = new Map<number, Vec3>();
  const corner = (i: number, j: number, k: number) => {
    const id = at(i, j, k);
    let p = corners.get(id);
    if (p) return p;
    const sum = [0, 0, 0];
    let n = 0;
    for (let e = 0; e < 12; e++) {
      const axis = e >> 2;
      const c = [0, 0, 0];
      c[(axis + 1) % 3] = e & 1;
      c[(axis + 2) % 3] = (e >> 1) & 1;
      const a = d[at(i + c[0], j + c[1], k + c[2])];
      const step = [0, 0, 0];
      step[axis] = 1;
      const b = d[at(i + c[0] + step[0], j + c[1] + step[1], k + c[2] + step[2])];
      if (a < 0 === b < 0) continue;
      c[axis] = a / (a - b);
      for (let m = 0; m < 3; m++) sum[m] += c[m];
      n++;
    }
    p = [i, j, k].map((v, m) => FROM[m] + (v + sum[m] / n) * STEP) as Vec3;
    corners.set(id, p);
    return p;
  };
  for (let i = 1; i < nx - 1; i++)
    for (let j = 1; j < ny - 1; j++)
      for (let k = 1; k < nz - 1; k++) {
        const inside = d[at(i, j, k)] < 0;
        for (let axis = 0; axis < 3; axis++) {
          const step = [0, 0, 0];
          step[axis] = 1;
          if (d[at(i + step[0], j + step[1], k + step[2])] < 0 === inside) continue;
          const u = (axis + 1) % 3;
          const v = (axis + 2) % 3;
          const cell = (du: number, dv: number) => {
            const c = [i, j, k];
            c[u] -= du;
            c[v] -= dv;
            return corner(c[0], c[1], c[2]);
          };
          const round: Patch = [cell(1, 1), cell(0, 1), cell(0, 0), cell(1, 0)];
          patches.push(inside ? round : [round[3], round[2], round[1], round[0]]);
        }
      }
  return patches;
}

/** The hand takes longest to build of all shapes, so it leaves room for the page in between. */
const pause = () => new Promise((resolve) => setTimeout(resolve));

export const openHand: Shape = async (count) => {
  const patches = skinPatches();
  await pause();
  const hand = new Solid();
  const normals = new Map<Vec3, Vec3>();
  const normal = (p: Vec3) => {
    let n = normals.get(p);
    if (!n) {
      const [x, y, z] = p;
      const e = 0.05;
      const d = skin(x, y, z);
      n = unit([skin(x + e, y, z) - d, skin(x, y + e, z) - d, skin(x, y, z + e) - d]);
      // The grid leaves corners a hair off the skin.
      for (let k = 0; k < 3; k++) p[k] -= n[k] * d;
      normals.set(p, n);
    }
    return n;
  };
  for (const corners of patches) {
    const n = corners.map(normal);
    const [x, y, z] = [0, 1, 2].map((k) => corners.reduce((sum, p) => sum + p[k], 0) / 4);
    const out = unit([0, 1, 2].map((k) => n.reduce((sum, p) => sum + p[k], 0)) as Vec3);
    // Little light gets in between the fingers and into the hollow of the palm.
    const open = (r: number) =>
      Math.min(1, skin(x + out[0] * r, y + out[1] * r, z + out[2] * r) / r);
    const light = 0.15 + 1.1 * Math.max(0, open(0.6) * open(1.8));
    const tips = corners.filter((p) => onTip(...p)).length;
    const finish: Finish = { accent: tips === 4 || (tips > 0 && onTip), tone: light };
    if (tips) finish.breath = 0.07;
    const folds = tips || out[2] < 0.2 ? [] : CREASES.filter((c) => toCrease(c, x, y) < 0.6);
    if (folds.length)
      finish.tone = (px, py) => {
        const near = Math.min(...folds.map((c) => toCrease(c, px, py)));
        return light * (0.2 + 0.8 * Math.min(1, near / 0.28) ** 2);
      };
    hand.quad(...corners, finish, n);
  }
  await pause();
  return hand.turn(0.24, 0, 0.03).cloud(count);
};
