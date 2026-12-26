import type { Cloud } from "../sample";
import { agentGraph } from "./agentGraph";
import { bottle } from "./bottle";
import { germany } from "./germany";
import { hexNut } from "./hexNut";
import { knowledgeGraph } from "./knowledgeGraph";
import { openHand } from "./openHand";
import { scoreRadar } from "./scoreRadar";
import { sprayGun } from "./sprayGun";

/** Returns `count` points with normals. See docs/UPGRADE.md, "How to write a shape". */
export type Shape = (count: number) => Cloud | Promise<Cloud>;

/** Shapes a project's `{ kind: "shape" }` emblem may name (src/content/projects.ts). */
export const shapes = {
  "hex-nut": hexNut,
  "agent-graph": agentGraph,
  "spray-gun": sprayGun,
  "score-radar": scoreRadar,
  "open-hand": openHand,
  "knowledge-graph": knowledgeGraph,
  germany,
  bottle,
} satisfies Record<string, Shape>;

export type ShapeId = keyof typeof shapes;
