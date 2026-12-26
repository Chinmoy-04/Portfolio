import { sampleGenerator } from "../generators";
import type { Shape } from "./index";

/* RAG Eval Engine. Placeholder: the flat radar and pages given depth. The score polygon is the accent. */
export const scoreRadar: Shape = (count) =>
  sampleGenerator("score-radar", count, { solid: true, depth: 0.08 });
