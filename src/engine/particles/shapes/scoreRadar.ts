import type { Shape } from "./index";
import { Solid, type Vec2, type Vec3 } from "./solid";

/*
  RAG Eval Engine: a radar chart standing in relief on a stack of documents.
  The scores are the accent. They are the emblem's own five made-up values, not
  results.
*/

const TAU = Math.PI * 2;
/** Half a page's width and height, its thickness, and the gap between two */
const W = 0.94;
const H = 1.16;
const PAGE = 0.07;
const GAP = 0.06;
/** Size of the folded corner, top right */
const FOLD = 0.24;
/** Centre and radius of the chart */
const CENTRE: Vec2 = [0, 0.22];
const R = 0.86;
const SCORES = [0.9, 0.6, 0.82, 0.48, 0.74];

const at = (i: number, r: number): Vec2 => {
  const a = Math.PI / 2 - (i * TAU) / 5;
  return [CENTRE[0] + Math.cos(a) * r, CENTRE[1] + Math.sin(a) * r];
};
const pentagon = (r: number) => [0, 1, 2, 3, 4].map((i) => at(i, r));

export const scoreRadar: Shape = (count) => {
  const chart = new Solid();
  // A phone's characters are as thick as the lines, so there the page is drawn
  // fainter and the web is only its outer ring: the scores stay the clearest part.
  const phone = count < 10_000;
  const line = phone ? 0.55 : 1.7;

  // The stack, top page first. Only what shows of a lower page is built.
  [
    [0, 0, 0],
    [0.02, -0.02, -0.075],
    [-0.02, -0.02, 0.05],
  ].forEach(([dx, dy, roll], i) => {
    const z = -i * (PAGE + GAP);
    const rolled = ([x, y]: Vec2): Vec2 => [
      x * Math.cos(roll) - y * Math.sin(roll),
      x * Math.sin(roll) + y * Math.cos(roll),
    ];
    const place = (p: Vec2, depth: number): Vec3 => {
      const [x, y] = rolled(p);
      return [dx + x, dy + y, depth];
    };
    const corners: Vec2[] = i
      ? [
          [-W, -H],
          [W, -H],
          [W, H],
          [-W, H],
        ]
      : [
          [-W, -H],
          [W, -H],
          [W, H - FOLD],
          [W - FOLD, H],
          [-W, H],
        ];
    corners.forEach((p, k) => {
      const q = corners[(k + 1) % corners.length];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const n = rolled([(q[1] - p[1]) / l, (p[0] - q[0]) / l]);
      chart.quad(place(p, z - PAGE), place(q, z - PAGE), place(q, z), place(p, z), { tone: 0.6 });
      chart.edge(place(p, z), place(q, z), [n[0], n[1], 1], { tone: line });
      if (i === 2)
        chart.edge(place(p, z - PAGE), place(q, z - PAGE), [n[0], n[1], -1], { tone: line });
      if (i) {
        const inner = ([x, y]: Vec2): Vec2 => [x * 0.84, y * 0.84];
        chart.quad(place(p, z), place(q, z), place(inner(q), z), place(inner(p), z), {
          tone: 0.14,
        });
      }
    });
    if (i === 0)
      chart.polygon(
        corners.map((c) => place(c, z)),
        { tone: 0.14 },
      );
    if (i === 2) chart.polygon(corners.map((c) => place(c, z - PAGE)).reverse(), { tone: 0.5 });
  });

  // Text below the chart.
  for (const [y, end] of [
    [-0.78, 0.7],
    [-0.97, 0.2],
  ]) {
    const [y0, y1, x0] = [y - 0.035, y + 0.035, -0.76];
    chart
      .quad([x0, y0, 0.02], [end, y0, 0.02], [end, y1, 0.02], [x0, y1, 0.02], {
        tone: phone ? 0.6 : 1,
      })
      .edge([x0, y0, 0.02], [end, y0, 0.02], [0, 0, 1], { tone: 1 })
      .edge([x0, y1, 0.02], [end, y1, 0.02], [0, 0, 1], { tone: 1 });
  }
  // The folded corner, lying on the page.
  chart.extrude(
    [
      [W - FOLD, H],
      [W - FOLD, H - FOLD],
      [W, H - FOLD],
    ],
    0.005,
    0.04,
  );

  // The web: two rings and five spokes.
  chart.extrude(pentagon(R), 0, 0.12, { density: 1.3 }, [pentagon(R - 0.075)]);
  if (!phone) chart.extrude(pentagon(R * 0.36), 0, 0.08, {}, [pentagon(R * 0.36 - 0.05)]);
  for (let i = 0; i < 5 && !phone; i++) {
    const [p, q] = [at(i, 0.02), at(i, R - 0.05)];
    chart.tube([...p, 0.04], [...q, 0.04], 0.02, 0.02, { tone: 0.6 });
  }

  // The scores: a taller wall from spoke to spoke, with a stud on each of them.
  const amber = { accent: true, breath: 0.012, density: 1.5 };
  const scores = (inset: number) => SCORES.map((s, i) => at(i, R * s - inset));
  chart.extrude(scores(0), 0, 0.24, { ...amber, tone: (x, y, z) => (z > 0.23 ? 0.5 : 0.28) }, [
    scores(0.105),
  ]);
  scores(0.05).forEach(([x, y]) =>
    chart.sphere([x, y, 0.24], 0.08, { ...amber, tone: (_x, _y, z) => 0.3 + 2 * (z - 0.24) }),
  );
  return chart.turn(0.34, -0.72, 0.08).cloud(count);
};
