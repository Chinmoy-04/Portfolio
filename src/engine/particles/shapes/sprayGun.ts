import type { Shape } from "./index";
import { Solid, type Finish, type Vec2, type Vec3 } from "./solid";

/*
  PaintOps: a gravity-feed spray gun, as used in a paint shop. The cup stands on
  the vertical axis and the barrel runs along x, pointing left. The pose brings
  the nozzle forward, which keeps gun and spray compact. The one bad drop in the
  spray is the accent.
*/

const TAU = Math.PI * 2;
/** Tip of the nozzle, where the spray starts */
const TIP = -0.86;
/** Length of the spray, its half height per unit of length, and its lines */
const SPRAY = 0.85;
const SPREAD = 0.62;
const RAYS = 7;

export const sprayGun: Shape = (count) => {
  const gun = new Solid();

  /** Turned part lying along x: [x, radius] pairs from left to right, closed at both ends */
  const turned = (profile: Vec2[], finish?: Finish) => {
    const at = (x: number): Vec3 => [x, 0, 0];
    const rim = (x: number, r: number, nx: number) => {
      for (let i = 0; i < 24; i++) {
        const [a, b] = [(i / 24) * TAU, ((i + 1) / 24) * TAU];
        const p = (t: number): Vec3 => [x, r * Math.cos(t), r * Math.sin(t)];
        const m = (a + b) / 2;
        gun.edge(p(a), p(b), [nx, Math.cos(m), Math.sin(m)], finish);
      }
    };
    const [first, last] = [profile[0], profile[profile.length - 1]];
    [[first[0], 0] as Vec2, ...profile, [last[0], 0] as Vec2].forEach(([x1, r1], i, all) => {
      if (i === 0) return;
      const [x0, r0] = all[i - 1];
      // A step is a very flat cone, as a tube needs some length.
      gun.tube(at(x0), at(x1 === x0 ? x1 + 1e-4 : x1), r0, r1, finish);
      if (x1 === x0) rim(x0, Math.max(r0, r1), r1 > r0 ? -1 : 1);
    });
  };

  /** Rounded bar along a path in the picture plane: [x, y, half width, half depth] stations */
  const swept = (path: [number, number, number, number][], finish?: Finish) => {
    const station = (v: number) => {
      const s = Math.min(path.length - 1.0001, v * (path.length - 1));
      const i = Math.floor(s);
      const t = s - i;
      const p = [i - 1, i, i + 1, i + 2].map(
        (k) => path[Math.max(0, Math.min(path.length - 1, k))],
      );
      // Catmull-Rom, so the path runs smoothly through every station.
      return [0, 1, 2, 3].map(
        (k) =>
          0.5 *
          (2 * p[1][k] +
            (p[2][k] - p[0][k]) * t +
            (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * t * t +
            (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * t * t * t),
      );
    };
    gun.sheet(
      (u, v) => {
        const [x, y, w, d] = station(v);
        const [x0, y0] = station(Math.max(0, v - 0.01));
        const [x1, y1] = station(Math.min(1, v + 0.01));
        const l = Math.hypot(x1 - x0, y1 - y0);
        const c = Math.cos(u * TAU) * w;
        return [x + ((y1 - y0) / l) * c, y - ((x1 - x0) / l) * c, Math.sin(u * TAU) * d];
      },
      16,
      12,
      finish,
      { flip: true },
    );
  };

  // Barrel, collar and air cap, then the fluid knob at the back.
  turned([
    [-0.42, 0.21],
    [0.42, 0.23],
    [0.52, 0.17],
  ]);
  turned(
    [
      [-0.56, 0.17],
      [-0.42, 0.17],
    ],
    { tone: 0.55 },
  );
  turned([
    [-0.76, 0.19],
    [-0.7, 0.28],
    [-0.56, 0.28],
  ]);
  turned([
    [TIP, 0.045],
    [-0.76, 0.08],
  ]);
  turned([
    [0.52, 0.08],
    [0.6, 0.08],
    [0.6, 0.14],
    [0.8, 0.14],
  ]);
  // The two horns that flatten the spray.
  for (const side of [1, -1]) {
    gun
      .tube([-0.74, side * 0.2, 0], [-0.9, side * 0.21, 0], 0.065, 0.05)
      .sphere([-0.9, side * 0.21, 0], 0.05);
  }

  // Cup with its lid.
  gun.lathe([
    [0.09, 0.15],
    [0.09, 0.3],
    [0.12, 0.35],
    [0.36, 0.62],
    [0.38, 1.02],
    [0.42, 1.02],
    [0.42, 1.12],
    [0.36, 1.17],
    [0.1, 1.21],
    [0.1, 1.28],
    [0.001, 1.28],
  ]);

  // Handle, air inlet and trigger.
  swept([
    [0.18, 0.02, 0.24, 0.18],
    [0.29, -0.2, 0.2, 0.16],
    [0.36, -0.5, 0.18, 0.15],
    [0.46, -0.85, 0.19, 0.15],
    [0.5, -0.98, 0.18, 0.14],
  ]);
  gun
    .sphere([0.5, -0.98, 0], [0.18, 0.05, 0.14])
    .tube([0.5, -1.0, 0], [0.53, -1.18, 0], 0.065)
    .sphere([0.53, -1.18, 0], 0.065);
  swept([
    [-0.16, -0.12, 0.05, 0.09],
    [-0.13, -0.3, 0.045, 0.09],
    [-0.06, -0.46, 0.045, 0.09],
    [-0.08, -0.64, 0.045, 0.08],
    [-0.14, -0.72, 0.04, 0.07],
  ]);

  // Spray: broken lines fanning out from the nozzle, longer and thicker the
  // further they are. The horns press a real spray flat like this too.
  for (let i = 0; i < RAYS; i++) {
    const rise = ((i / (RAYS - 1)) * 2 - 1) * SPREAD;
    const side = i % 2 ? 0.12 : -0.12;
    const p = (d: number): Vec3 => [TIP - d, rise * d, side * d];
    // One line ends in the bad drop.
    const bad = i === 1;
    for (let d = 0.16; d < (bad ? 0.4 : SPRAY);) {
      const end = d + 0.1 + d * 0.16;
      const r = 0.012 + 0.018 * end;
      gun
        .tube(p(d), p(end), r * 0.6, r, { density: 2 })
        .tube(p(end), p(end + r), r, 0, { density: 2 });
      d = end + 0.08;
    }
    if (bad) {
      const at = p(0.68);
      const tone = (_x: number, y: number) => 0.4 + 1.2 * (y - at[1]);
      gun.sphere(at, 0.12, { accent: true, breath: 0.02, density: 2, tone });
    }
  }

  return gun.turn(0.55, 0, 0.06).cloud(count);
};
