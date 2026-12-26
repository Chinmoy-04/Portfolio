import { sampleSvg } from "../sample";
import type { Shape } from "./index";

/* Air Gesture Controller. Placeholder: the flat drawing given depth. The fingertips are the accent. */
export const openHand: Shape = (count) =>
  sampleSvg("/emblems/options/air-gesture-controller-palm.svg", count, {
    accentId: "fingertips",
    solid: true,
    depth: 0.1,
  });
