import type { Shape } from "./index";
import { Solid } from "./solid";

/*
  Bottle Inspection. Placeholder: a plain turned bottle; the band in the middle
  is the accent. Its chapter is switched off until this is real (projects.ts).
*/
export const bottle: Shape = (count) =>
  new Solid()
    .lathe(
      [
        [0, 0],
        [0.52, 0],
        [0.56, 0.06],
        [0.56, 1.7],
        [0.5, 1.95],
        [0.24, 2.4],
        [0.2, 2.6],
        [0.2, 3.1],
        [0.25, 3.12],
        [0.25, 3.25],
        [0.18, 3.25],
      ],
      { accent: (_x, y) => y > 0.8 && y < 1.15 },
    )
    .cloud(count);
