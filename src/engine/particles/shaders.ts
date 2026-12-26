/*
  Morph shader (docs/PLAN.md, section 7.1). Everything moves on the GPU; the CPU
  supplies progress and time each frame.

  Each particle has a chaos position (a fixed seed pushed around by a curl
  noise flow field) and an emblem target read from the target atlas. Progress
  blends between them with a per-particle delay, so the shape assembles in a
  wave from left to right with some scatter, not all at once.

  Points of a solid shape carry a surface normal and are lit here: a key light
  from the upper left, a gloss and a rim. As a solid forms, its points grow from
  loose specks that add up into opaque discs that hide what is behind them, all
  in the same draw. Loose particles sit at the far plane, so they hide nothing.
*/

/*
  3D simplex noise by Ian McEwan and Stefan Gustavson (Ashima Arts),
  github.com/ashima/webgl-noise.

  Copyright (C) 2011 Ashima Arts. Copyright (C) 2011-2016 Stefan Gustavson.
  Permission is hereby granted, free of charge, to any person obtaining a copy
  of this software and associated documentation files (the "Software"), to
  deal in the Software without restriction, including without limitation the
  rights to use, copy, modify, merge, publish, distribute, sublicense, and/or
  sell copies of the Software, and to permit persons to whom the Software is
  furnished to do so, subject to the following conditions: The above
  copyright notice and this permission notice shall be included in all copies
  or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS",
  WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED.
*/
const noise = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 10.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
          + i.y + vec4(0.0, i1.y, i2.y, 1.0))
          + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 105.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}

// One part (0, 1, 2 for x, y, z) of a vector field made of three noises.
float noisePart(vec3 p, int part) {
  return snoise(
    part == 0 ? p
    : part == 1 ? vec3(p.y - 19.1, p.z + 33.4, p.x + 47.2)
    : vec3(p.z + 74.2, p.x - 124.4, p.y + 99.4)
  );
}

vec3 snoise3(vec3 p) {
  vec3 n;
  for (int k = 0; k < 3; k++) n[k] = noisePart(p, k);
  return n;
}

// Curl of a noise potential: divergence-free, so the flow swirls instead of
// clumping or thinning out. Each part of the field is sampled only where the
// curl needs it. A loop, not twelve calls written out: compilers copy the noise
// into every call, which more than doubled the time to compile this shader.
vec3 curl(vec3 p) {
  const float e = 0.1;
  vec3 sum = vec3(0.0);
  for (int k = 0; k < 12; k++) {
    int axis = k / 4;
    bool next = (k / 2) % 2 == 0;
    int part = (axis + (next ? 1 : 2)) % 3;
    int into = 3 - axis - part;
    float side = k % 2 == 0 ? 1.0 : -1.0;
    vec3 at = p + e * side * vec3(axis == 0, axis == 1, axis == 2);
    float n = noisePart(at, part) * side * (next ? 1.0 : -1.0);
    sum += n * vec3(into == 0, into == 1, into == 2);
  }
  return sum / (2.0 * e);
}
`;

export const vertexShader = /* glsl */ `
// Brightness of a lit surface, set for the ASCII ramp
#define SOLID_LIGHT 1.35

uniform sampler2D uTargets;
uniform int uWidth;
uniform int uRowOffset;
uniform int uNormalRows;
uniform float uProgress;
uniform float uTime;
uniform float uSpread;
uniform float uEmblemScale;
uniform float uFlow;
uniform float uPointSize;
uniform vec3 uOffset;
uniform mat3 uTurn;
// Point size of a solid's surface, for a point that stands for one unit of it
uniform float uSolidSize;
// Where the pointer pushes points away from (scene units), and how hard
uniform vec3 uPush;

attribute float aRand;

varying float vAccent;
varying float vAlpha;
// 0 adds up like light, 1 is an opaque disc
varying float vCover;

${noise}

float easeInOutCubic(float t) {
  return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;
}

// Steel: how bright a surface is, facing (n) and seen from (v), both in view space.
float shade(vec3 n, vec3 v) {
  const vec3 key = vec3(-0.48, 0.62, 0.62);
  float facing = dot(n, v);
  if (facing <= 0.0) return 0.0;
  // Half the true change of view across the shape, so a flat face stays near one tone.
  float gloss = pow(max(dot(n, normalize(key + normalize(v + vec3(0.0, 0.0, 1.0)))), 0.0), 22.0);
  float rim = pow(1.0 - facing, 3.0);
  // A weak light from below keeps the shadow side from going flat.
  float fill = max(dot(n, vec3(0.62, -0.7, 0.35)), 0.0);
  return 0.05 + 0.75 * max(dot(n, key), 0.0) + 0.22 * fill + 1.4 * gloss + 0.35 * rim;
}

void main() {
  int i = gl_VertexID;
  ivec2 texel = ivec2(i % uWidth, i / uWidth + uRowOffset);
  vec4 target = texelFetch(uTargets, texel, 0);

  // Schedule: left-to-right wave mixed with per-particle scatter.
  float wave = target.x * 0.5 + 0.5;
  float delay = mix(aRand, wave, 0.55);
  // The accent flag and the point's own brightness share a channel (sample.ts).
  float accent = step(0.5, target.w);
  float tone = 1.0 + (target.w - accent) * 4.0;
  float t = clamp((uProgress - delay * uSpread) / (1.0 - uSpread), 0.0, 1.0);
  float e = easeInOutCubic(t);

  // The noise is most of this shader's cost, so each part runs only where it shows.
  vec3 p = position;
  if (e < 1.0) {
    // Chaos: the seed position carried along a slowly evolving flow field.
    p += curl(position * 0.35 + vec3(0.0, 0.0, uTime * 0.035)) * uFlow;
  }
  float size = uPointSize;
  float light = 1.0;
  vCover = 0.0;
  vec3 normal = vec3(0.0);
  if (e > 0.0) {
    vec4 surface = texelFetch(uTargets, texel + ivec2(0, uNormalRows), 0);
    float spread = length(surface.xyz);
    float breath = sin(uTime * 1.6);
    // The emblem is scaled, turned and placed. Chaos is not, so moving the
    // emblem between chapters while in chaos is invisible.
    vec3 local = target.xyz;
    if (spread > 0.0) {
      normal = uTurn * (surface.xyz / spread);
      local += surface.xyz / spread * surface.w * breath;
    }
    vec3 home = uTurn * (local * uEmblemScale) + uOffset;

    if (e < 1.0) {
      // Particles arc in rather than travel in straight lines.
      vec3 swirl = snoise3(home * 0.9 + aRand * 13.0 + uTime * 0.05);
      p = mix(p, home, e) + swirl * 0.45 * sin(3.14159265 * e);
    } else {
      p = home;
    }

    if (spread > 0.0) {
      // Pushed aside by the pointer, a little towards the visitor.
      vec2 away = p.xy - uPush.xy;
      float d = length(away);
      float near = exp(-d * d / 0.05) * uPush.z * e;
      p += vec3(away / max(d, 0.02) * 0.13, 0.08) * near;

      vec3 at = (modelViewMatrix * vec4(p, 1.0)).xyz;
      light = shade(mat3(modelViewMatrix) * normal, normalize(-at));
      // The accent is the signal, so it keeps its strength in shadow.
      light = mix(light, max(light, 0.8 * step(0.001, light)), accent);
      light *= SOLID_LIGHT * tone * (1.0 + 0.2 * breath * step(1e-5, surface.w));
      size = mix(uPointSize, max(spread * uSolidSize, 2.0 * -at.z), e);
      vCover = smoothstep(0.6, 1.0, e);
    }
  }

  vAccent = accent * smoothstep(0.6, 1.0, e);
  // The anomaly is the signal: its particles grow and brighten as it locks in.
  vAlpha = mix(0.45, light, e) * (1.0 + 1.2 * vAccent);

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = size / -mv.z * (1.0 + 0.6 * vAccent * (1.0 - vCover));
  if (vCover < 0.5) gl_Position.z = gl_Position.w * 0.99999;
  // Surfaces that face away are never seen: drop them before they cost anything.
  if (vAlpha <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

export const fragmentShader = /* glsl */ `
uniform vec3 uInk;
uniform vec3 uAccent;
uniform float uOpacity;
// 1 when feeding the ASCII pass: R carries brightness, G accent brightness.
uniform float uDataMode;

varying float vAccent;
varying float vAlpha;
varying float vCover;

void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  float a = mix(smoothstep(0.5, 0.1, d), 1.0, vCover) * vAlpha * uOpacity;
  // Premultiplied for the ASCII pass, where alpha is how much a point hides.
  gl_FragColor = uDataMode > 0.5
    ? vec4(a, vAccent * a, 0.0, vCover)
    : vec4(mix(uInk, uAccent, vAccent), a);
}
`;
