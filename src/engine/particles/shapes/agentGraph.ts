import type { Shape } from "./index";
import { Solid, type Vec3 } from "./solid";

/* ShopCrew. Placeholder: five agents joined by tubes. The node waiting for approval is the accent. */
export const agentGraph: Shape = (count) => {
  const graph = new Solid();
  const nodes: Vec3[] = [
    [0, 1, 0],
    [-0.95, 0, 0.25],
    [0, 0, -0.35],
    [0.95, 0, 0.25],
    [0, -1, 0],
  ];
  const links = [
    [0, 1],
    [0, 2],
    [0, 3],
    [1, 4],
    [2, 4],
    [3, 4],
  ];
  links.forEach(([a, b]) => graph.tube(nodes[a], nodes[b], 0.045));
  nodes.slice(0, 4).forEach((node) => graph.sphere(node, 0.28));
  graph.sphere(nodes[4], 0.32, { accent: true, breath: 0.03 });
  return graph.turn(0.2).cloud(count);
};
