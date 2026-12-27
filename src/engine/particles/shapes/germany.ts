import { type Finish, Solid, type Vec3 } from "./solid";
import type { Shape } from "./index";

/*
  German Air: Germany as hexagonal columns, laid back like a relief map. A
  column is as tall as its state's NO2 level, drawn from zero, so the heights
  are the project's own data. The three states with the highest levels are the
  accent.
*/

/**
 * Mean NO2 per state, 2019 to 2023, in micrograms per cubic metre: the average
 * of the five yearly values in master_clean.csv of the German-air repo.
 */
const NO2: Record<string, number> = {
  W: 27.2, // North Rhine-Westphalia
  E: 25.4, // Berlin
  H: 24.6, // Hamburg
  F: 24.0, // Hesse
  C: 23.3, // Baden-Württemberg
  P: 21.8, // Rhineland-Palatinate
  S: 20.7, // Schleswig-Holstein
  B: 19.5, // Bremen
  N: 19.0, // Lower Saxony
  Y: 18.8, // Bavaria
  L: 16.9, // Saarland
  G: 16.5, // Thuringia
  X: 15.1, // Saxony
  A: 13.4, // Saxony-Anhalt
  D: 13.4, // Brandenburg
  M: 11.9, // Mecklenburg-Western Pomerania
};
const FLAGGED = "WEH";

/** The states on a hexagonal grid, north at the top. Odd rows sit half a column to the right. */
const MAP = [
  "    SS",
  "    SSS MM",
  "    NSSMMMM",
  "  NNNHMMMDM",
  "  NNBNNAADD",
  " NNNNNNADED",
  "  WWWNNAADDD",
  "WWWWWNGAADD",
  " WWWFFGGXXXX",
  "WWPFFGGGXX",
  " PPFFYGYX",
  " PPFYYYY",
  " LLPFCYYY",
  "  PCCCYYY",
  "   CCCYYYY",
  "  CCCYYYY",
  "   CCCYYY",
];

/** Height of a column per microgram, in column widths */
const RISE = 0.16;
/** Centre to corner of a grid cell */
const R = 1 / Math.sqrt(3);

const height = (row: number, col: number) => (NO2[MAP[row]?.[col]] ?? 0) * RISE;

export const germany: Shape = (count) => {
  const map = new Solid();
  // How much of its cell a column fills. A phone's characters are too coarse for wide gaps.
  const fill = count > 20_000 ? 0.8 : 0.92;
  const phone = count < 10_000;
  MAP.forEach((line, row) => {
    [...line].forEach((state, col) => {
      const top = height(row, col);
      if (!top) return;
      const x = col + (row % 2) / 2;
      const y = -row * 1.5 * R;
      const accent = FLAGGED.includes(state);
      // The top gets brighter with its height, so the levels also read from above.
      // In steeper steps on a phone, where the gaps between columns do not show.
      const level = phone ? 0.013 * top ** 3 : 0.05 + 0.16 * top;
      const shade = level * (accent ? 0.7 : 1);
      // Corner k, from the right-hand upper corner round to the left.
      const corner = (k: number, z: number): Vec3 => {
        const a = ((k + 0.5) * Math.PI) / 3;
        return [x + fill * R * Math.cos(a), y + fill * R * Math.sin(a), z];
      };
      const right = row % 2;
      const beside: [number, number][] = [
        [row, col + 1],
        [row - 1, col + right],
        [row - 1, col + right - 1],
        [row, col - 1],
        [row + 1, col + right - 1],
        [row + 1, col + right],
      ];
      // A taller neighbour throws a shadow, longest away from the light at the
      // upper left.
      const face: Finish = {
        accent,
        tone: (px, py) => {
          let tone = shade;
          for (let k = 0; k < 6; k++) {
            const a = (k * Math.PI) / 3;
            const off = (px - x) * Math.cos(a) + (py - y) * Math.sin(a);
            const above = height(...beside[k]) - top;
            const reach = above * (k === 2 || k === 3 ? 0.7 : k === 1 ? 0.45 : 0.2);
            if (above > 0) tone *= Math.min(1, 0.3 + (0.7 * (0.5 - off)) / reach);
          }
          return tone;
        },
      };
      if (accent) face.breath = 0.12;
      const round = [0, 1, 2, 3, 4, 5];
      map.polygon(
        round.map((k) => corner(k, top)),
        face,
      );
      map.polygon(
        round.map((k) => corner(5 - k, 0)),
        { density: 0.25 },
      );

      beside.forEach(([r, c], k) => {
        const [a, b] = [(k + 5) % 6, k];
        const wall = (from: number, to: number, finish: Finish) =>
          map.quad(corner(a, from), corner(b, from), corner(b, to), corner(a, to), finish);
        const foot = height(r, c);
        // What stands above the neighbour, fading towards its foot
        if (foot < top) {
          wall(foot, top, {
            accent,
            tone: (_x, _y, z) => 0.4 + (z - foot) / (top - foot),
          });
          const out = (k * Math.PI) / 3;
          map.edge(corner(a, top), corner(b, top), [Math.cos(out), Math.sin(out), 1], { accent });
        }
        // The gap between two columns: dark, and seen into only a little way
        const rim = Math.min(foot, top);
        if (foot) wall(rim - 0.5, rim, { tone: 0.15, density: 0.25 });
      });
    });
  });
  return map.turn(-0.1, -0.4, 0).cloud(count);
};
