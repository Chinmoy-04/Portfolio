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

  Loose particles have two states:
    air     chaos in a deep box around the camera's path. uTravel moves the box
            past the camera; what leaves at the front comes back at the far end.
    ground  a slow, lit landscape under the camera, for the opening and the
            hand-off to the project list. Its points stay spread over the whole
            screen while the landscape passes under them, so it is equally dense
            everywhere, on any screen and at any speed.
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
// 1 when feeding the ASCII pass
uniform float uDataMode;
// Half the view's width and height, per unit of distance from the camera
uniform vec2 uSlope;
uniform float uCameraZ;
// Brightness of particles in the air
uniform float uLoose;
// How far the camera has travelled
uniform float uTravel;
// 1 when loose particles lie on the ground, 0 when they are in the air
uniform float uGround;
uniform float uGroundHeight;
uniform float uGroundLight;
// Height on screen (-1 to 1) below which the ground is kept dark, for text
uniform float uGroundClear;
// Size of a ground point, px
uniform float uGroundSize;
// Where the one amber peak stands (x, distance), and how much of it shows
uniform vec3 uPeak;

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

// Depth of the box of loose particles, and how much of it is behind the shapes
#define AIR_DEPTH 9.0
#define AIR_BACK 5.5

// The ground: camera height, how far the camera looks down, nearest and farthest point
#define EYE 1.25
#define PITCH 0.15
#define GROUND_NEAR 2.3
#define GROUND_FAR 20.0

// The amber peak: how high it stands above the ground around it, and how wide it is
#define PEAK_RISE 1.6
#define PEAK_SIZE 0.5

// Height of the ground at a place (x, distance): long ridges with finer ones on
// them, only as fine as the particles can still show there, and higher far away.
float ground(vec2 at) {
  vec2 q = at + vec2(0.0, uTravel * 1.4 + uTime * 0.09);
  float sum = 0.0;
  float freq = 0.24;
  float amp = 1.0;
  float fine = 1.0 / (1.0 + at.y * at.y * 0.06);
  // The finest ridges are not worth their noise where they hardly show.
  for (int k = 0; k < 3 && amp > 0.04; k++) {
    float n = snoise(vec3(q * freq * vec2(1.0, 1.5) + float(k) * 17.0, uTime * 0.035));
    sum += amp * (k == 0 ? n : 0.5 - abs(n));
    freq *= 2.1;
    amp *= 0.42 * (k == 0 ? mix(fine, 1.0, 0.4) : fine);
  }
  vec2 d = at - uPeak.xy;
  return sum * uGroundHeight * (0.8 + at.y * 0.07) + PEAK_RISE * uPeak.z * exp(-sqrt(dot(d, d) + 0.02) / PEAK_SIZE);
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
  float size = uPointSize;
  float loose = uLoose;
  float amber = 0.0;
  float lying = 0.0;
  if (e < 1.0 && uGround > 0.5) {
    // Even steps up the screen are even steps in one over the distance. The far
    // ridges stand up and take more of the screen, so more points go there.
    float near = 0.5 - position.y * 0.5;
    float dist = 1.0 / mix(1.0 / GROUND_FAR, 1.0 / GROUND_NEAR, near * near);
    vec2 at = vec2(position.x * 1.12 * uSlope.x * dist, dist);
    // The height here, a step to the right and a step further away.
    float reach = 0.03 * dist;
    vec3 h;
    for (int k = 0; k < 3; k++) h[k] = ground(at + reach * vec2(k == 1, k == 2));
    vec3 n = normalize(vec3(h.x - h.y, reach, h.z - h.x));
    // The camera looks down a little, so the horizon is above the middle.
    vec2 c = vec2(cos(PITCH), sin(PITCH));
    float y = h.x - EYE;
    float away = dist * c.x - y * c.y;
    p = vec3(at.x, y * c.x + dist * c.y, uCameraZ - away);

    // Lit from beyond the ridges, so their crests glow and their near sides stay dark.
    float crest = pow(max(dot(n, normalize(vec3(-0.6, 0.6, -0.55))), 0.0), 2.5);
    float haze = exp(-max(dist - 7.0, 0.0) * 0.11);
    float screen = p.y / (away * uSlope.y);
    float clear = mix(0.05, 1.0, smoothstep(uGroundClear - 0.45, uGroundClear + 0.12, screen));
    vec2 d = at - uPeak.xy;
    amber = uPeak.z * smoothstep(0.3, 0.45, exp(-length(d) / PEAK_SIZE));
    loose = uGroundLight * clear * (0.02 + 1.6 * crest * haze + 0.15 * amber);
    lying = uDataMode;
    // A slope that faces the camera pulls its points apart, so they grow to stay closed.
    float slope = 1.0 + (h.z - h.x) / reach * dist / max(-y, 0.3);
    float grow = max(sqrt(2.0 * near), 0.85) * sqrt(clamp(slope, 1.0, 6.0)) * (1.0 + 0.5 * amber);
    // One that faces well away is behind its own ridge: not drawn.
    if (slope < -2.0 && amber == 0.0) loose = 0.0;
    size = mix(uPointSize, uGroundSize * away * grow, lying);
  } else if (e < 1.0) {
    // Chaos: the seed position carried along a slowly evolving flow field.
    float along = fract(position.z * 0.5 + 0.5 + uTravel / AIR_DEPTH);
    float far = uCameraZ + AIR_BACK;
    p = vec3(position.xy * uSlope * far * 1.05, along * AIR_DEPTH - AIR_BACK);
    p += curl(p * 0.35 + vec3(0.0, 0.0, uTime * 0.035)) * uFlow;
    // One that passes close to the camera stays a speck.
    size *= min(1.0, 2.0 * (uCameraZ - p.z) / uCameraZ);
    // Most are dust, a few are bright, so the flight has something to pass.
    float bright = pow(aRand, 6.0);
    loose *= mix(0.25, 7.0, bright);
    size *= 1.0 + bright;
    // Dark at both ends, so no particle is seen jumping from one to the other.
    loose *= smoothstep(0.0, 0.25, along) * (1.0 - smoothstep(0.85, 1.0, along));
  }
  float light = 1.0;
  // On the ground a point hides what is behind it until it takes off.
  vCover = lying * (1.0 - smoothstep(0.0, 0.15, e));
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
      size = mix(size, max(spread * uSolidSize, 2.0 * -at.z), e);
      vCover = max(vCover, smoothstep(0.6, 1.0, e));
    }
  }

  vAccent = max(accent * smoothstep(0.6, 1.0, e), amber * (1.0 - e));
  // The anomaly is the signal: its particles grow and brighten as it locks in.
  vAlpha = mix(loose, light, e) * (1.0 + 1.2 * vAccent);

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
