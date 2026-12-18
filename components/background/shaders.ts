/* GLSL for the 3D particle scene. three.js adds the version/precision header
   and the position / modelViewMatrix / projectionMatrix declarations.

   Drop-in replacement: same uniforms/attributes as before. Everything that
   makes the effects bigger is a tunable constant at the top of each shader. */

// ---------------------------------------------------------------------------
// Dust + bokeh points (same program; BOKEH is defined for the large discs)
// ---------------------------------------------------------------------------
export const POINTS_VERT = /* glsl */ `
uniform float uTime;
uniform float uIntro;
uniform float uHold;
uniform float uRelease;
uniform float uWarp;
uniform float uExposure;
uniform float uFlare;
uniform float uPixelRatio;
uniform float uPixelScale;
uniform float uFocus;
uniform float uFocusRange;
uniform vec2 uHalf;
uniform vec2 uPointer;
uniform vec2 uRelOrigin;
#ifdef BOKEH
uniform float uBokehSize;
#endif

attribute vec4 aRand;
attribute vec3 aColor;

varying vec3 vColor;
varying float vCoc;

const float PI = 3.14159265;

// ---- tunables: raise these to make everything bigger ----------------------
const float WARP_REACH   = 1.1;   // warp radius as a multiple of the half-diagonal (was ~0.42 of half-height)
const float WARP_SWIRL   = 2.4;   // radians of twist at the pointer (was 1.25)
const float WARP_BULGE   = 1.0;   // radial stretch (was 0.6)
const float WARP_LIFT    = 3.0;   // push toward camera (was 1.0)
const float WARP_LEAN    = 0.10;  // whole page leans toward the pointer
const float HOLD_SPIN    = 3.2;   // spiral strength while holding (was 1.8)
const float RELEASE_PUSH = 0.55;  // shockwave scale vs half-diagonal (was a fixed ~1-4 world units)
const float DRIFT_AMT    = 1.6;   // ambient drift multiplier

mat2 rot(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

void main() {
  vec4 r = aRand;
  float diag = length(uHalf);

  // 'position' holds the resting spot: x,y in half-viewport units, z in world units
  vec3 home = vec3(position.x * uHalf.x, position.y * uHalf.y, position.z);

  // ambient drift (bigger, so the whole field visibly breathes)
  vec3 drift = vec3(
    sin(uTime * 0.31 + r.x * 6.2831 + home.y * 0.9),
    cos(uTime * 0.27 + r.y * 6.2831 + home.x * 0.7),
    sin(uTime * 0.23 + r.z * 6.2831)
  ) * (0.05 + 0.10 * r.w) * DRIFT_AMT;
  vec3 p = home + drift;

  // intro: everything starts as a hot ball at the centre and blooms outward
  float u = clamp(uIntro, 0.0, 1.0);
  float e = 1.0 - pow(1.0 - u, 4.0);
  vec3 dir = normalize(home + (r.xyz - 0.5) * 2.0 + vec3(0.0, 0.0, 0.001));
  vec3 start = dir * (0.05 + r.w * 0.4);
  float over = sin(e * PI) * (0.6 + 1.6 * r.w) * (1.0 - u) * (1.0 + diag * 0.15);
  p = mix(start, p, e) + dir * over;

  // hold: breathe in. The whole page spirals into the pointer
  vec2 rel = p.xy - uPointer;
  float len = length(rel);
  rel = rot(uHold * (HOLD_SPIN / (1.0 + len * 0.18))) * rel;
  rel *= mix(1.0, 0.06 + 0.40 * r.x, uHold);
  p.xy = uPointer + rel;
  p.z *= mix(1.0, 0.2, uHold);

  // release: breathe out. A viewport-scaled shock from where you let go
  vec2 rd = p.xy - uRelOrigin;
  float rl = length(rd) + 0.001;
  float rr = uRelease * uRelease;
  p.xy += (rd / rl) * (rr * (1.2 + 3.2 * r.w) * diag * RELEASE_PUSH);
  // far particles get a swirl kick too, so it reads across the full page
  p.xy = uRelOrigin + rot(uRelease * 0.9 * (r.y - 0.5)) * (p.xy - uRelOrigin);
  p.z += (r.z - 0.5) * uRelease * (3.0 + diag * 0.5);

  // hover warp: wide-reach swirl + bulge + lift around the pointer.
  // Gaussian core + long 1/(1+q) tail so the effect never fully dies at the edges.
  float R = diag * WARP_REACH;
  vec2 d = p.xy - uPointer;
  float q = dot(d, d) / (R * R);
  float f = (0.7 * exp(-q * 1.4) + 0.3 / (1.0 + q * 3.0)) * uWarp;
  d = rot(f * WARP_SWIRL) * d;
  d *= 1.0 + f * WARP_BULGE;
  p.xy = uPointer + d;
  p.z += f * (1.0 + WARP_LIFT * r.w);
  // depth-dependent lean: near particles follow the pointer more (parallax)
  p.xy += (uPointer - p.xy) * WARP_LEAN * uWarp * (0.25 + r.w);

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float depth = max(-mv.z, 0.1);
  gl_Position = projectionMatrix * mv;

  // depth of field
  float coc = abs(depth - uFocus) / uFocusRange;
  vCoc = coc;

#ifdef BOKEH
  float world = mix(0.08, 0.26, r.y) * uBokehSize;
  float size = world * (1.0 + coc * 1.6) * uPixelScale / depth;
  gl_PointSize = clamp(size, 2.0, 140.0 * uPixelRatio);
  float tw = 0.65 + 0.35 * sin(uTime * (0.7 + r.z * 1.6) + r.x * 6.2831);
  // bokeh is faint at rest and swells with the burst / hold / warp energy
  vColor = aColor * tw * uExposure * (0.8 + 1.4 * r.y) * (0.16 + uFlare * 1.1 + f * 0.5);
#else
  float px = (0.9 + 1.3 * r.y) * uPixelRatio * clamp(10.0 / depth, 0.6, 1.7) * (1.0 + min(coc, 2.0) * 0.3);
  gl_PointSize = px * (1.0 + f * 0.6);
  float sp = 0.78 + 0.22 * sin(uTime * (2.0 + r.z * 4.0) + r.x * 60.0);
  vColor = aColor * sp * uExposure * (0.16 + 0.85 * r.w * r.w * r.w) * (1.0 + uFlare * 1.5 + f * 0.8);
#endif
}
`;

export const POINTS_FRAG = /* glsl */ `
varying vec3 vColor;
varying float vCoc;

void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(c, c);
  if (r2 > 1.0) discard;
  float r = sqrt(r2);
#ifdef BOKEH
  float k = clamp(vCoc * 0.55, 0.0, 1.0);
  float core = exp(-r2 * 9.0);
  float halo = exp(-r2 * 2.2) * 0.28;
  float disc = (1.0 - smoothstep(0.82, 1.0, r)) * 0.5
             + smoothstep(0.62, 0.95, r) * (1.0 - smoothstep(0.94, 1.0, r)) * 0.35;
  float shape = mix(core + halo, disc, k) / (1.0 + k * k * 1.5);
  gl_FragColor = vec4(vColor * shape, 1.0);
#else
  float a = (1.0 - smoothstep(0.2, 1.0, r)) / (1.0 + vCoc * vCoc * 0.5);
  gl_FragColor = vec4(vColor * a, 1.0);
#endif
}
`;

// ---------------------------------------------------------------------------
// Chromatic light streaks sweeping around the cloud (now page-wide)
// ---------------------------------------------------------------------------
export const STREAK_VERT = /* glsl */ `
uniform float uTime;
uniform float uStreak;
uniform vec2 uHalf;
uniform vec2 uCenter;

attribute vec4 aS;      // radius, base angle, speed, phase/depth seed
attribute vec3 aColor;

varying vec3 vColor;

const float STREAK_SCALE = 1.9;  // orbit size vs before (reaches the page edges)
const float STREAK_FLAT  = 0.95; // vertical squash (was 0.62)
const float STREAK_SWEEP = 0.9;  // how far each streak swings (was 0.55)

void main() {
  float tail = position.x;                  // 0 = head, 1 = tail
  float tt = uTime - tail * 0.22;
  float a = aS.y + STREAK_SWEEP * sin(tt * aS.z + aS.w * 6.2831);
  vec2 q = vec2(cos(a) * uHalf.x, sin(a) * uHalf.y * STREAK_FLAT) * aS.x * STREAK_SCALE;
  vec3 p = vec3(uCenter + q, (aS.w - 0.5) * 7.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  float flick = 0.55 + 0.45 * sin(tt * 7.0 + aS.w * 30.0);
  vColor = aColor * uStreak * (1.0 - tail * 0.85) * flick;
}
`;

export const STREAK_FRAG = /* glsl */ `
varying vec3 vColor;
void main() {
  gl_FragColor = vec4(vColor, 1.0);
}
`;

// ---------------------------------------------------------------------------
// Screen-space core bloom + light shafts (vertical + anamorphic horizontal)
// ---------------------------------------------------------------------------
export const FLARE_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const FLARE_FRAG = /* glsl */ `
uniform float uFlare;
uniform float uAspect;
uniform vec2 uCenter;   // NDC
varying vec2 vUv;

void main() {
  vec2 q = (vUv - uCenter) * vec2(uAspect, 1.0);
  float core  = exp(-dot(q, q) * 7.0);
  // vertical shaft, now reaching almost to the top/bottom edges
  float shaft = exp(-q.x * q.x * 500.0) * exp(-abs(q.y) * 0.7);
  // anamorphic horizontal streak: sweeps the full width of the page
  float streak = exp(-q.y * q.y * 900.0) * exp(-abs(q.x) * 0.45);
  // wide haze that tints the whole viewport during bursts
  float haze  = exp(-dot(q, q) * 0.55);
  float I = uFlare * (core * 1.2 + shaft * 0.9 + streak * 0.7 + haze * 0.14);
  gl_FragColor = vec4(vec3(0.82, 0.93, 1.0) * I, 1.0);
}
`;