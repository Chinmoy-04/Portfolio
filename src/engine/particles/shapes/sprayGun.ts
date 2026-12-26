import { sampleSvg } from "../sample";
import type { Shape } from "./index";

/* PaintOps. Placeholder: the flat drawing given depth. The blemish in the spray is the accent. */
export const sprayGun: Shape = (count) =>
  sampleSvg("/emblems/options/paintops-spray.svg", count, {
    accentId: "defect",
    solid: true,
    depth: 0.12,
  });
