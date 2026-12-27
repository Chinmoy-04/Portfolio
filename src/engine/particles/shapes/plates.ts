import type { Shape } from "./index";
import { Solid, type Vec2 } from "./solid";

/*
  The figure beside the Stack section: a literal stack, one plate per group of
  skills. The top one is the accent. Not a project's shape, so it is not
  registered in index.ts.
*/

const SIDE = 1.2;
const THICK = 0.09;
const GAP = 0.42;

export const plates =
  (levels: number): Shape =>
  (count) => {
    const stack = new Solid();
    // Corner first. Built facing the visitor, then laid on its back by the tilt.
    const square: Vec2[] = [
      [0, -SIDE],
      [SIDE, 0],
      [0, SIDE],
      [-SIDE, 0],
    ];
    for (let i = 0; i < levels; i++) {
      const z = i * (THICK + GAP);
      const top = i === levels - 1;
      stack.extrude(square, z, z + THICK, { accent: top, tone: top ? 0.6 : 0.9 });
    }
    return stack.turn(0, -1.36, 0).cloud(count);
  };
