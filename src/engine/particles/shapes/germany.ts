import { sampleSvg } from "../sample";
import type { Shape } from "./index";

/*
  German Air. Placeholder: the flat hex map given depth, all columns the same
  height. The flagged columns are the accent.
*/
export const germany: Shape = (count) =>
  sampleSvg("/emblems/options/german-air-hexbin.svg", count, {
    accentId: "states",
    solid: true,
    depth: 0.1,
  });
