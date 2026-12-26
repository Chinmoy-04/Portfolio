import { makeRng } from "../sample";
import type { Shape } from "./index";
import { Solid, type Vec3 } from "./solid";

/*
  LightRAG Local. Placeholder: a hub, six clusters around it and their leaves,
  spread through space. The hub is the accent.
*/
export const knowledgeGraph: Shape = (count) => {
  const graph = new Solid();
  const rng = makeRng(1);
  const hub: Vec3 = [0, 0, 0];
  const out = (from: Vec3, a: number, r: number, z: number): Vec3 => [
    from[0] + Math.cos(a) * r,
    from[1] + Math.sin(a) * r,
    from[2] + z,
  ];
  const clusters = [0, 1, 2, 3, 4, 5].map((i) => {
    const a = (Math.PI / 3) * i + (rng() - 0.5) * 0.4 - Math.PI / 2;
    const at = out(hub, a, 0.56 + rng() * 0.12, i % 2 ? 0.4 : -0.4);
    const n = 3 + (i % 2) + (i === 0 ? 1 : 0);
    const leaves = Array.from({ length: n }, (_, j) =>
      out(at, a + (j - (n - 1) / 2) * 0.7, 0.28 + rng() * 0.1, (rng() - 0.5) * 0.5),
    );
    return { at, leaves };
  });
  clusters.forEach(({ at, leaves }, i) => {
    graph.tube(hub, at, 0.018).sphere(at, 0.085);
    if (i % 2 === 0) graph.tube(at, clusters[(i + 1) % 6].at, 0.012);
    leaves.forEach((leaf) => graph.tube(at, leaf, 0.012).sphere(leaf, 0.05));
  });
  graph.sphere(hub, 0.17, { accent: true, breath: 0.015 });
  return graph.cloud(count);
};
