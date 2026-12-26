import { makeRng } from "../sample";
import type { Shape } from "./index";
import { Solid, unit, type Vec3 } from "./solid";

/*
  LightRAG Local: a knowledge graph filling a sphere. The hub holds six topics,
  each with its own entities out on the surface. The hub is the accent.
*/

/** Directions of the topics. None lies straight in front of the hub. */
const TOPICS: Vec3[] = [
  [-0.75, 0.5, 0.6],
  [0.55, 0.8, 0.25],
  [0.85, -0.3, 0.55],
  [-0.3, -0.85, 0.5],
  [-0.8, -0.25, -0.6],
  [0.35, 0.1, -1],
];
const ENTITIES = 24;

export const knowledgeGraph: Shape = (count) => {
  const graph = new Solid();
  const rng = makeRng(4);
  const out = (d: Vec3, r: number) => unit(d).map((v) => v * r) as Vec3;
  const apart = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

  // Links fade towards the far side, so the near ones stand out.
  const link = (a: Vec3, b: Vec3, r: number) =>
    graph.tube(a, b, r, r, { tone: (_x, _y, z) => 0.5 + 0.3 * z });
  const ball = (at: Vec3, r: number) =>
    graph.sphere(at, r, { density: 1.5, tone: (_x, _y, z) => 0.95 + 0.25 * z });

  const topics = TOPICS.map((d) => out(d, 0.56));
  topics.forEach((t, i) => {
    link([0, 0, 0], t, 0.024);
    ball(t, 0.14);
    // Neighbouring topics share some links too.
    if (i % 2 === 0) link(t, topics[(i + 1) % 6], 0.014);
  });
  // Entities, spread evenly over the sphere, each held by the nearest topic
  // and related to the entity closest to it.
  const entities = Array.from({ length: ENTITIES }, (_, i): Vec3 => {
    const y = 1 - (2 * i + 1) / ENTITIES;
    const a = i * 2.399963;
    const flat = Math.sqrt(1 - y * y);
    return out([Math.cos(a) * flat, y, Math.sin(a) * flat], 0.95 + rng() * 0.1);
  }).filter((at) => at[2] < 0.85);
  const nearest = (to: Vec3, all: Vec3[]) =>
    all.reduce((best, p) => (apart(p, to) < apart(best, to) ? p : best));
  entities.forEach((at, i) => {
    link(nearest(at, topics), at, 0.013);
    ball(at, 0.08 + rng() * 0.03);
    if (i) link(nearest(at, entities.slice(0, i)), at, 0.011);
  });
  graph.sphere([0, 0, 0], 0.23, {
    accent: true,
    breath: 0.02,
    tone: (x, y) => 0.35 + 0.8 * y,
  });
  return graph.turn(0).cloud(count);
};
