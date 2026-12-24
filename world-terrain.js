/* Snake on Surfaces · Copyright 2026 Xingying Li · Apache-2.0 */
'use strict';

// The ground of every world is a function of the 3D position on the surface, so
// it has no texture seams, however strangely the surface is glued. The noise
// exists twice, in GLSL for drawing and in JS for planting, and both share one
// integer hash: a tree the script puts on land stands on land on screen.
const WORLD_NOISE_GLSL = /* glsl */`
uint wHash(ivec3 c) {
  uvec3 q = uvec3(c) * uvec3(1597334673u, 3812015801u, 2798796415u);
  uint n = (q.x ^ q.y ^ q.z) * 1597334673u;
  return n ^ (n >> 15u);
}
float wCell(ivec3 c) { return float(wHash(c) >> 8u) * (1. / 16777215.); }
// Value noise: x is the value in 0..1, yzw its gradient.
vec4 wNoise(vec3 x) {
  vec3 i = floor(x), f = x - i;
  ivec3 c = ivec3(i);
  vec3 u = f * f * f * (f * (f * 6. - 15.) + 10.), du = 30. * f * f * (f * (f - 2.) + 1.);
  float a = wCell(c), b = wCell(c + ivec3(1, 0, 0)), d = wCell(c + ivec3(0, 1, 0)), e = wCell(c + ivec3(1, 1, 0));
  float g = wCell(c + ivec3(0, 0, 1)), h = wCell(c + ivec3(1, 0, 1)), k = wCell(c + ivec3(0, 1, 1)), l = wCell(c + ivec3(1));
  float k1 = b - a, k2 = d - a, k3 = g - a, k4 = a - b - d + e, k5 = a - d - g + k, k6 = a - b - g + h;
  float k7 = -a + b + d - e + g - h - k + l;
  return vec4(a + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z,
    du * vec3(k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y));
}
const mat3 W_TURN = mat3(0., .8, .6, -.8, .36, -.48, -.6, -.48, .64);
vec4 wFbm(vec3 x, int octaves) {
  float weight = .5, total = 0., value = 0.;
  vec3 slope = vec3(0.);
  mat3 turn = mat3(1.);
  for (int i = 0; i < octaves; i++) {
    vec4 n = wNoise(x);
    value += weight * n.x; slope += weight * (n.yzw * turn); total += weight;
    weight *= .5; x = W_TURN * x * 2.03; turn = W_TURN * turn * 2.03;
  }
  return vec4(value, slope) / total;
}
// Cellular plates: x the distance to the nearest border, y an id per plate.
vec2 wPlates(vec3 x) {
  vec3 i = floor(x), f = x - i;
  float first = 99., second = 99., id = 0.; // Squares of distances.
  for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) for (int c = -1; c <= 1; c++) {
    ivec3 cell = ivec3(i) + ivec3(a, b, c);
    uint n = wHash(cell);
    vec3 seed = vec3(uvec3(n, n * 16807u, n * 48271u) >> 8u) * (1. / 16777215.), way = vec3(a, b, c) + .1 + seed * .8 - f;
    float d = dot(way, way);
    if (d < first) { second = first; first = d; id = seed.x; } else if (d < second) second = d;
  }
  return vec2(sqrt(second) - sqrt(first), id);
}
// Relief shared by the renderer and the planter: warped, four octaves.
vec4 wRelief(vec3 p, float frequency, vec3 offset) {
  vec3 q = p * frequency + offset;
  q += .16 * wNoise(q * 1.9 + 9.).yzw;
  vec4 n = wFbm(q, 4);
  return vec4(n.x, n.yzw * frequency);
}
float wStep(float edge, float x) { float w = max(fwidth(x), 1e-5); return clamp((x - edge) / w + .5, 0., 1.); }
// A drawn line: far is the distance from its middle, grain the size of a pixel.
// Where the ground turns away a line gets thinner than a pixel. There it fades,
// instead of breaking into dots.
float wLine(float far, float inner, float outer, float grain) {
  return (1. - smoothstep(inner, outer + grain * .5, far)) * min(1., (inner + outer) * 1.25 / grain);
}
`;

const worldNoise = (() => {
  const hash = (x, y, z) => {
    const n = Math.imul(Math.imul(x, 1597334673) ^ Math.imul(y, 3812015801) ^ Math.imul(z, 2798796415), 1597334673);
    return n ^ (n >>> 15);
  };
  const cell = (x, y, z) => (hash(x, y, z) >>> 8) / 16777215;
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  const rate = t => 30 * t * t * (t * (t - 2) + 1);
  function noise(px, py, pz) {
    const x = Math.floor(px), y = Math.floor(py), z = Math.floor(pz);
    const fx = px - x, fy = py - y, fz = pz - z, u = fade(fx), v = fade(fy), w = fade(fz);
    const a = cell(x, y, z), b = cell(x + 1, y, z), d = cell(x, y + 1, z), e = cell(x + 1, y + 1, z);
    const g = cell(x, y, z + 1), h = cell(x + 1, y, z + 1), k = cell(x, y + 1, z + 1), l = cell(x + 1, y + 1, z + 1);
    const k1 = b - a, k2 = d - a, k3 = g - a, k4 = a - b - d + e, k5 = a - d - g + k, k6 = a - b - g + h, k7 = -a + b + d - e + g - h - k + l;
    return [a + k1 * u + k2 * v + k3 * w + k4 * u * v + k5 * v * w + k6 * w * u + k7 * u * v * w,
      rate(fx) * (k1 + k4 * v + k6 * w + k7 * v * w), rate(fy) * (k2 + k5 * w + k4 * u + k7 * w * u), rate(fz) * (k3 + k6 * u + k5 * v + k7 * u * v)];
  }
  function fbm(x, y, z, octaves) {
    let weight = .5, total = 0, value = 0;
    for (let i = 0; i < octaves; i++) {
      value += weight * noise(x, y, z)[0]; total += weight; weight *= .5;
      [x, y, z] = [(-.8 * y - .6 * z) * 2.03, (.8 * x + .36 * y - .48 * z) * 2.03, (.6 * x - .48 * y + .64 * z) * 2.03];
    }
    return value / total;
  }
  function relief(p, frequency, offset) {
    const x = p.x * frequency + offset[0], y = p.y * frequency + offset[1], z = p.z * frequency + offset[2];
    const warp = noise(x * 1.9 + 9, y * 1.9 + 9, z * 1.9 + 9);
    return fbm(x + .16 * warp[1], y + .16 * warp[2], z + .16 * warp[3], 4);
  }
  return { hash, noise, fbm, relief };
})();

if (typeof module !== 'undefined') module.exports = { worldNoise, WORLD_NOISE_GLSL };
