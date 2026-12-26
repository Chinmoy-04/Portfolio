import type { Shape } from "./index";
import { Solid, unit, type Vec3 } from "./solid";

/*
  ShopCrew: a lead agent hands work to three others, and what they decide comes
  together in one step that waits for the owner. That step is the accent, held
  in a ring of its own.
*/

const TAU = Math.PI * 2;
const BAR = 0.05;
const FLARE = 0.08;

const LEAD: Vec3 = [0, 1, 0];
const CREW: Vec3[] = [
  [-1, 0.06, 0.3],
  [0.12, 0.1, -0.7],
  [0.95, -0.02, 0.4],
];
const APPROVAL: Vec3 = [0, -0.98, 0];

const along = (a: Vec3, b: Vec3, t: number) =>
  [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t) as Vec3;

export const agentGraph: Shape = (count) => {
  const graph = new Solid();

  /** A bar from ball to ball, flared where it meets each of them */
  const link = (a: Vec3, ra: number, b: Vec3, rb: number) => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const at = (d: number) => along(a, b, d / length);
    graph
      .tube(at(ra * 0.95), at(ra + 0.07), FLARE, BAR)
      .tube(at(ra + 0.07), at(length - rb - 0.07), BAR)
      .tube(at(length - rb - 0.07), at(length - rb * 0.95), BAR, FLARE);
  };

  CREW.forEach((agent) => {
    link(LEAD, 0.34, agent, 0.27);
    link(agent, 0.27, APPROVAL, 0.31);
    graph.sphere(agent, 0.27);
  });
  graph.sphere(LEAD, 0.34).sphere(APPROVAL, 0.31, {
    accent: true,
    breath: 0.03,
    density: 1.3,
    // Amber stays bright in shadow, so its roundness comes from here.
    tone: (x, y) => 0.32 + 0.5 * (y - APPROVAL[1]),
  });

  // The ring, tipped towards the visitor so it reads as a ring from the front.
  const n = unit([0.18, 1, 0.42]);
  const u0 = unit([n[1], -n[0], 0]);
  const v0: Vec3 = [
    n[1] * u0[2] - n[2] * u0[1],
    n[2] * u0[0] - n[0] * u0[2],
    n[0] * u0[1] - n[1] * u0[0],
  ];
  graph.sheet(
    (u, v) => {
      const [a, b] = [u * TAU, v * TAU];
      const r = 0.54 + 0.035 * Math.cos(b);
      return [0, 1, 2].map(
        (k) =>
          APPROVAL[k] +
          (u0[k] * Math.cos(a) + v0[k] * Math.sin(a)) * r +
          n[k] * 0.035 * Math.sin(b),
      ) as Vec3;
    },
    48,
    8,
    { density: 1.5 },
  );
  return graph.turn(0.25).cloud(count);
};
