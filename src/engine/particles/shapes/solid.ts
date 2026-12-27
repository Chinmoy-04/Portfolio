import { ShapeUtils, Vector2 } from "three";
import { type Cloud, makeRng, pause } from "../sample";

/*
  Builder for 3D shapes (docs/UPGRADE.md, "How to write a shape"). A shape adds
  surfaces to a Solid, then calls cloud(), which spreads the points evenly by
  area. Everything is kept as triangles and four-sided patches with a normal
  per corner.

  Axes: x right, y up, z towards the visitor. Units are free: cloud() centres
  the shape and scales it to fit. Faces must wind anticlockwise seen from
  outside, so their normals point out of the solid.
*/

export type Vec3 = [number, number, number];
export type Vec2 = [number, number];

export type Finish = {
  /** Amber: the whole surface, or the points for which this returns true */
  accent?: boolean | ((x: number, y: number, z: number) => boolean);
  /**
   * Brightness of the surface itself, 0 to 1.9. Below 1 where little light gets
   * in, such as a bore or a groove. Default 1, and 1.7 on edges.
   */
  tone?: number | ((x: number, y: number, z: number) => number);
  /** How far the points move along their normal as the part breathes, in the shape's own units */
  breath?: number;
  /** Points per area against the rest of the shape. Above 1 shows finer detail. Default 1. */
  density?: number;
};

const TAU = Math.PI * 2;
/** An edge takes the points of a strip this wide, as a share of the shape's size */
const EDGE = 0.02;
/** Sampling pauses after this long, in ms, so a slow device can paint in between */
const SLICE_MS = 12;

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const unit = (a: Vec3): Vec3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

export class Solid {
  /** 24 numbers per patch: corners a, b, c, d, then their normals. A triangle repeats a as d. */
  private patches: number[] = [];
  private triangle: boolean[] = [];
  private areas: number[] = [];
  /** Length of an edge (its area is filled in once the size is known), else 0 */
  private edges: number[] = [];
  private finishes: Finish[] = [];
  private pose: Vec3 = [0, 0, 0];

  /** One triangle. Without normals it is flat. */
  tri(a: Vec3, b: Vec3, c: Vec3, finish: Finish = {}, normals?: [Vec3, Vec3, Vec3]) {
    const n = cross(sub(b, a), sub(c, a));
    const area = Math.hypot(...n) / 2;
    if (area === 0) return this;
    const flat = unit(n);
    const [na, nb, nc] = normals ?? [flat, flat, flat];
    this.patches.push(...a, ...b, ...c, ...a, ...na, ...nb, ...nc, ...na);
    this.triangle.push(true);
    this.areas.push(area);
    this.edges.push(0);
    this.finishes.push(finish);
    return this;
  }

  /** Four-sided patch, a, b, c, d in order round it. Without normals it is flat. */
  quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, finish: Finish = {}, normals?: Vec3[]) {
    const n = cross(sub(c, a), sub(d, b));
    const area = Math.hypot(...n) / 2;
    if (area === 0) return this;
    const flat = unit(n);
    this.patches.push(...a, ...b, ...c, ...d, ...(normals ?? [flat, flat, flat, flat]).flat());
    this.triangle.push(false);
    this.areas.push(area);
    this.edges.push(0);
    this.finishes.push(finish);
    return this;
  }

  /** Flat convex polygon. */
  polygon(points: Vec3[], finish?: Finish) {
    if (points.length === 4) return this.quad(points[0], points[1], points[2], points[3], finish);
    for (let i = 2; i < points.length; i++) this.tri(points[0], points[i - 1], points[i], finish);
    return this;
  }

  /**
   * Extra points along a sharp edge, so the silhouette stays crisp. `normal`
   * lies between the normals of the two faces that meet there.
   */
  edge(a: Vec3, b: Vec3, normal: Vec3, finish: Finish = {}) {
    const n = unit(normal);
    this.patches.push(...a, ...b, ...b, ...a, ...n, ...n, ...n, ...n);
    this.triangle.push(false);
    this.areas.push(0);
    this.edges.push(Math.hypot(...sub(b, a)));
    this.finishes.push(finish);
    return this;
  }

  /**
   * Any smooth surface, as a function of u and v from 0 to 1. The normal is
   * du x dv; `flip` turns it round.
   */
  sheet(
    at: (u: number, v: number) => Vec3,
    nu: number,
    nv: number,
    finish?: Finish,
    { flip = false }: { flip?: boolean } = {},
  ) {
    const h = 1e-4;
    const points: Vec3[] = [];
    const normals: Vec3[] = [];
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        // Kept a hair inside, so poles still have a direction.
        const u = Math.min(1 - 2 * h, Math.max(2 * h, i / nu));
        const v = Math.min(1 - 2 * h, Math.max(2 * h, j / nv));
        const n = unit(cross(sub(at(u + h, v), at(u - h, v)), sub(at(u, v + h), at(u, v - h))));
        points.push(at(i / nu, j / nv));
        normals.push(flip ? [-n[0], -n[1], -n[2]] : n);
      }
    }
    const row = nu + 1;
    // Patches run on along the longer side, which spreads the points best.
    const along = nu >= nv;
    for (let k = 0; k < nu * nv; k++) {
      const [i, j] = along ? [k % nu, Math.floor(k / nu)] : [Math.floor(k / nv), k % nv];
      const a = j * row + i;
      const c = a + row + 1;
      const [b, d] = along ? [a + 1, a + row] : [a + row, a + 1];
      this.quad(
        points[a],
        points[b],
        points[c],
        points[d],
        finish,
        [a, b, c, d].map((n) => normals[n]),
      );
    }
    return this;
  }

  /** Ball, or an ellipsoid when `r` is three radii. */
  sphere(c: Vec3, r: number | Vec3, finish?: Finish) {
    const [rx, ry, rz] = typeof r === "number" ? [r, r, r] : r;
    return this.sheet(
      (u, v) => {
        const a = u * TAU;
        const b = (v - 0.5) * Math.PI;
        return [
          c[0] + rx * Math.cos(b) * Math.sin(a),
          c[1] + ry * Math.sin(b),
          c[2] + rz * Math.cos(b) * Math.cos(a),
        ];
      },
      16,
      8,
      finish,
    );
  }

  /** Round bar from a to b, open at the ends. A second radius makes it taper. */
  tube(a: Vec3, b: Vec3, ra: number, rb = ra, finish?: Finish) {
    const w = unit(sub(b, a));
    const u0 = unit(cross(Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], w));
    const v0 = cross(w, u0);
    return this.sheet(
      (u, v) => {
        const r = ra + (rb - ra) * v;
        const c = Math.cos(u * TAU) * r;
        const s = Math.sin(u * TAU) * r;
        return [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * v + u0[k] * c + v0[k] * s) as Vec3;
      },
      12,
      1,
      finish,
    );
  }

  /**
   * Turned body: [radius, height] pairs spun about the vertical axis, from the
   * bottom up. Corners sharper than about 30 degrees stay sharp and get an edge.
   */
  lathe(profile: Vec2[], finish?: Finish, segments = 64) {
    // Outward normal of each straight piece, in the [radius, height] plane.
    const pieces = profile.slice(1).map(([r, y], i): Vec2 => {
      const [dr, dy] = [r - profile[i][0], y - profile[i][1]];
      const l = Math.hypot(dr, dy);
      return [dy / l, -dr / l];
    });
    const corner = (i: number) => {
      const [p, q] = [pieces[i - 1], pieces[i]];
      if (!p || !q) return null;
      return { sharp: p[0] * q[0] + p[1] * q[1] < 0.87, n: [p[0] + q[0], p[1] + q[1]] as Vec2 };
    };
    const at = ([r, y]: Vec2, a: number): Vec3 => [r * Math.sin(a), y, r * Math.cos(a)];
    const dir = ([r, y]: Vec2, a: number) => unit(at([r, y], a));
    for (let i = 0; i < pieces.length; i++) {
      const [c0, c1] = [corner(i), corner(i + 1)];
      const n0 = c0 && !c0.sharp ? c0.n : pieces[i];
      const n1 = c1 && !c1.sharp ? c1.n : pieces[i];
      for (let s = 0; s < segments; s++) {
        const [a, b] = [(s / segments) * TAU, ((s + 1) / segments) * TAU];
        const [p, q] = [profile[i], profile[i + 1]];
        this.quad(at(p, a), at(p, b), at(q, b), at(q, a), finish, [
          dir(n0, a),
          dir(n0, b),
          dir(n1, b),
          dir(n1, a),
        ]);
        if (c1?.sharp) this.edge(at(q, a), at(q, b), dir(c1.n, (a + b) / 2), finish);
      }
    }
    return this;
  }

  /**
   * A 2D outline (anticlockwise, y up) given depth from z0 (back) to z1
   * (front), with optional holes. Its corners and rims get edges.
   */
  extrude(outline: Vec2[], z0: number, z1: number, finish?: Finish, holes: Vec2[][] = []) {
    const wound = (points: Vec2[], ccw: boolean) => {
      const v = points.map(([x, y]) => new Vector2(x, y));
      return ShapeUtils.isClockWise(v) === ccw ? v.reverse() : v;
    };
    const rim = wound(outline, true);
    const inner = holes.map((hole) => wound(hole, false));
    const all = [rim, ...inner].flat();
    for (const [a, b, c] of ShapeUtils.triangulateShape(rim, inner)) {
      const p = (i: number, z: number): Vec3 => [all[i].x, all[i].y, z];
      this.tri(p(a, z1), p(b, z1), p(c, z1), finish);
      this.tri(p(c, z0), p(b, z0), p(a, z0), finish);
    }
    for (const loop of [rim, ...inner]) {
      const out = loop.map((p, i): Vec2 => {
        const q = loop[(i + 1) % loop.length];
        const l = Math.hypot(q.x - p.x, q.y - p.y) || 1;
        return [(q.y - p.y) / l, (p.x - q.x) / l];
      });
      loop.forEach((p, i) => {
        const q = loop[(i + 1) % loop.length];
        const n = out[i];
        const before = out[(i + loop.length - 1) % loop.length];
        const wall: Vec3[] = [
          [p.x, p.y, z0],
          [q.x, q.y, z0],
          [q.x, q.y, z1],
          [p.x, p.y, z1],
        ];
        this.polygon(wall, finish);
        this.edge(wall[3], wall[2], [n[0], n[1], 1], finish);
        this.edge(wall[0], wall[1], [n[0], n[1], -1], finish);
        if (n[0] * before[0] + n[1] * before[1] < 0.87)
          this.edge(wall[0], wall[3], [n[0] + before[0], n[1] + before[1], 0], finish);
      });
    }
    return this;
  }

  /**
   * The pose at the middle of the chapter, in radians. The visitor looks down on
   * it a little already. Turned about the
   * vertical axis (positive shows the left side), then tilted (positive shows
   * the top), then rolled in the picture plane (positive is anticlockwise).
   */
  turn(yaw: number, tilt = 0, roll = 0) {
    this.pose = [yaw, tilt, roll];
    return this;
  }

  /**
   * Samples `count` points. The posed shape is centred and scaled so the
   * longer of its width and height spans -1 to 1. The points follow a
   * low-discrepancy sequence, so any prefix covers the shape evenly. Building
   * the shape was one task; this runs in tasks of its own.
   */
  async cloud(count: number, seed = 1): Promise<Cloud> {
    await pause();
    let began = performance.now();
    const { patches, triangle, areas, edges, finishes } = this;
    const m = poseMatrix(this.pose);
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < patches.length; i += 24) {
      for (let c = 0; c < 12; c += 3) {
        for (let k = 0; k < 3; k++) {
          const v =
            m[k * 3] * patches[i + c] +
            m[k * 3 + 1] * patches[i + c + 1] +
            m[k * 3 + 2] * patches[i + c + 2];
          if (v < min[k]) min[k] = v;
          if (v > max[k]) max[k] = v;
        }
      }
    }
    const half = Math.max(max[0] - min[0], max[1] - min[1]) / 2;
    const mid = [0, 1, 2].map((k) => (min[k] + max[k]) / 2);

    const n = areas.length;
    const ends = new Float64Array(n);
    let total = 0;
    for (let i = 0; i < n; i++) {
      total += (areas[i] + edges[i] * EDGE * half) * (finishes[i].density ?? 1);
      ends[i] = total;
    }
    // The normal's length tells the shader how much surface a point stands for,
    // so every shape prints closed, however large its surface.
    const spread = Math.sqrt(total) / half;

    const rng = makeRng(seed);
    const s1 = rng();
    const s2 = rng();
    const points = new Float32Array(count * 4);
    const normals = new Float32Array(count * 4);
    // Plain numbers from here on: this runs once per particle.
    for (let i = 0; i < count; i++) {
      if (i % 2000 === 0 && performance.now() - began > SLICE_MS) {
        await pause();
        began = performance.now();
      }
      // R2 sequence (Martin Roberts): the plane's version of golden-ratio steps.
      const u = ((s1 + i * 0.7548776662466927) % 1) * total;
      const v = (s2 + i * 0.5698402909980532) % 1;
      let lo = 0;
      let hi = n - 1;
      while (lo < hi) {
        const at = (lo + hi) >> 1;
        if (ends[at] > u) hi = at;
        else lo = at + 1;
      }
      const from = lo ? ends[lo - 1] : 0;
      // What is left of u is the position from a to b, so neighbouring patches
      // carry on where the last one stopped.
      let q = Math.min(1, Math.max(0, (u - from) / (ends[lo] - from)));
      if (triangle[lo]) q = Math.sqrt(q);
      const wa = triangle[lo] ? 1 - q : (1 - q) * (1 - v);
      const wb = q * (1 - v);
      const wc = q * v;
      const wd = triangle[lo] ? 0 : (1 - q) * v;
      const t = lo * 24;
      const mix = (k: number) =>
        wa * patches[t + k] +
        wb * patches[t + k + 3] +
        wc * patches[t + k + 6] +
        wd * patches[t + k + 9];
      const x = mix(0);
      const y = mix(1);
      const z = mix(2);
      const nx = mix(12);
      const ny = mix(13);
      const nz = mix(14);

      const { accent, breath = 0, density = 1, tone = edges[lo] ? 1.7 : 1 } = finishes[lo];
      const length = Math.hypot(nx, ny, nz) || 1;
      // Edges are drawn thinner than the faces, and stand a touch proud, so the
      // faces beside them do not cover them.
      const size = ((spread / Math.sqrt(density)) * (edges[lo] ? 0.6 : 1)) / length;
      const lift = edges[lo] ? 0.006 / length : 0;
      const o = i * 4;
      for (let k = 0; k < 3; k++) {
        const a = m[k * 3];
        const b = m[k * 3 + 1];
        const c = m[k * 3 + 2];
        const along = a * nx + b * ny + c * nz;
        points[o + k] = (a * x + b * y + c * z - mid[k]) / half + along * lift;
        normals[o + k] = along * size;
      }
      const amber = (typeof accent === "function" ? accent(x, y, z) : accent) ? 1 : 0;
      points[o + 3] = amber + ((typeof tone === "function" ? tone(x, y, z) : tone) - 1) / 4;
      normals[o + 3] = breath / half;
    }
    return { points, normals };
  }
}

/** Row-major rotation: yaw about y, then tilt about x, then roll about z. */
function poseMatrix([yaw, tilt, roll]: Vec3) {
  const [cy, sy] = [Math.cos(yaw), Math.sin(yaw)];
  const [cx, sx] = [Math.cos(tilt), Math.sin(tilt)];
  const [cz, sz] = [Math.cos(roll), Math.sin(roll)];
  // Rx * Ry, then Rz on the left.
  const a = [cy, 0, sy, sx * sy, cx, -sx * cy, -cx * sy, sx, cx * cy];
  return [
    ...[0, 1, 2].map((k) => cz * a[k] - sz * a[k + 3]),
    ...[0, 1, 2].map((k) => sz * a[k] + cz * a[k + 3]),
    a[6],
    a[7],
    a[8],
  ];
}
