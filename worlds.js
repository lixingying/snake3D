/* Snake on Surfaces · Copyright 2026 Xingying Li · Apache-2.0 */
'use strict';

// Six surfaces, six small worlds. Everything that gives a world its look is
// here: sky, light, ground and the things that grow on it (see world-props.js).
// view: how it is first seen. Its attitude (degrees about x, y, z), the distance
// that frames it, and the width it needs for its height.
// lens: how much ground the overhead camera frames around the snake's head, and
// how high above it the camera hangs. gem: the stones in the frame of its picture.
const WORLDS = {
  sphere: {
    name: { en: 'The Meadow', zh: '草甸' },
    view: { turn: [-6, 24, 0], distance: 3.45, width: 1 },
    lens: { reach: .69, height: 1.7 },
    gem: '#17b862',
    accent: '#ffd36b',
    sky: { top: '#10194a', middle: '#3b64a8', bottom: '#f5ad8d', glow: '#ffe0b0', stars: .8 },
    light: { key: '#fff0d2', keyPower: 3.1, sky: '#a9c8ff', ground: '#6a7a4a', fill: 1.15, rim: '#ffb58a', rimPower: 1.5, reflect: .55 },
    air: { color: '#ffd9b0', power: .34 },
    relief: { frequency: 1.18, offset: [4.7, 1.3, 8.1], level: .405 },
    colors: { deep: '#4c9f6c', grass: '#6cb56b', sun: '#93c96c', sand: '#efd9a6', shallow: '#6fcfd6', sea: '#3d8fc0', foam: '#f3fffa', soil: '#a07c54' },
    ground: `
      vec4 broad = wFbm(p * 2.2 + 4., 3), fine = wNoise(p * 34.);
      float tone = broad.x + (fine.x - .5) * .05;
      vec3 grass = mix(DEEP, GRASS, smoothstep(.40, .47, tone));
      grass = mix(grass, SUN, smoothstep(.54, .62, tone));
      float bank = shore + (fine.x - .5) * .018;
      g.color = mix(SAND, grass * (.96 + .08 * fine.x), smoothstep(.034, .042, bank));
      g.color = mix(g.color, SOIL, .35 * smoothstep(.012, .0, shore));
      g.slope = fine.yzw * .06 + broad.yzw * .11;
      g.rough = .92;
      wWater(g, p, shore, height);`,
    props: [
      ['roundTree', 30, { near: 'grove' }], ['pine', 10, { near: 'grove' }], ['flower', 64], ['tuft', 90], ['rock', 16], ['bush', 16], ['reed', 14, { on: 'shore' }],
      ['windmill', 1], ['cottage', 2],
    ],
    dust: 'pollen',
  },
  torus: {
    name: { en: 'The Lagoon', zh: '环礁' },
    view: { turn: [-22, 14, -106], distance: 4.2, width: 1.05 },
    lens: { reach: .74, height: 1.8 },
    gem: '#ffeadd',
    accent: '#7df0e0',
    sky: { top: '#0b2350', middle: '#1f7fa6', bottom: '#ffc9a0', glow: '#fff0c4', stars: .55 },
    light: { key: '#fff1d6', keyPower: 3.2, sky: '#a6e4ff', ground: '#3f8f8a', fill: 1.2, rim: '#ffc2a1', rimPower: 1.4, reflect: .7 },
    air: { color: '#d8fff6', power: .34 },
    relief: { frequency: 1.32, offset: [2.3, 7.9, 3.4], level: .545 },
    colors: { deep: '#5aa869', grass: '#7cbf70', sun: '#a3d079', sand: '#fae6b8', shallow: '#74e2d4', sea: '#2795bd', foam: '#ffffff', soil: '#e2bd84' },
    ground: `
      vec4 broad = wFbm(p * 2.6 + 11., 3), fine = wNoise(p * 34.);
      float tone = broad.x + (fine.x - .5) * .05;
      vec3 grass = mix(DEEP, GRASS, smoothstep(.40, .47, tone));
      grass = mix(grass, SUN, smoothstep(.54, .62, tone));
      float bank = shore + (fine.x - .5) * .014 + (broad.x - .5) * .05;
      g.color = mix(SAND * (.95 + .1 * fine.x), grass, smoothstep(.074, .084, bank));
      g.color = mix(g.color, SOIL, .4 * smoothstep(.016, .0, shore));
      g.slope = fine.yzw * .07 + broad.yzw * .06;
      g.rough = .9;
      wWater(g, p, shore, height);
      // Reefs under the water.
      float reef = smoothstep(.55, .72, broad.x) * smoothstep(-.03, -.08, shore) * (1. - land);
      g.color = mix(g.color, SHALLOW * vec3(.80, 1., .96), reef * .5);`,
    props: [
      ['palm', 26], ['tuft', 40], ['rock', 12], ['shell', 16, { on: 'shore' }], ['bush', 14], ['flower', 20],
      ['seaRock', 14, { on: 'water' }], ['boat', 5, { on: 'water' }], ['lighthouse', 1], ['hut', 2],
    ],
    dust: 'pollen',
  },
  genus2: {
    name: { en: 'The Snowfield', zh: '雪原' },
    view: { turn: [-32, 60, -4], distance: 3.3, width: 1.2 },
    lens: { reach: .6, height: 1.5 },
    gem: '#7fd0ff',
    accent: '#a9e6ff',
    sky: { top: '#0a1236', middle: '#24508a', bottom: '#9fdbe6', glow: '#c6fff0', stars: 1, aurora: '#6df5c1' },
    light: { key: '#fff2df', keyPower: 2.7, sky: '#b8d8ff', ground: '#7a8fc0', fill: 1.1, rim: '#8ff0ff', rimPower: 1.6, reflect: .6 },
    air: { color: '#cdefff', power: .30 },
    relief: { frequency: 1.55, offset: [6.1, 2.2, 5.5], level: .40 },
    colors: { snow: '#f7fbff', shade: '#c3d9f2', dusk: '#a3bfe6', ice: '#9fe0ef', abyss: '#4d9fcb', crack: '#f1fdff', rock: '#7485a8' },
    ground: `
      vec4 broad = wFbm(p * 2.4 + 2., 3), fine = wNoise(p * 40.);
      float drift = p.x * 9. + p.y * 17. + p.z * 13. + broad.x * 15.;
      g.color = mix(SHADE, SNOW, smoothstep(.36, .52, broad.x + (fine.x - .5) * .05));
      g.color = mix(DUSK, g.color, smoothstep(.26, .36, broad.x));
      g.slope = fine.yzw * .045 + broad.yzw * .16 + vec3(9., 17., 13.) * cos(drift) * .0045;
      g.rough = .8;
      float sparkle = wCell(ivec3(floor(p * 150.)));
      g.glow = vec3(.75, .9, 1.) * step(.9965, sparkle) * (.35 + .65 * sin(uTime * 2. + sparkle * 9000.)) * .55 * land;
      // Frozen lakes.
      vec2 plates = vec2(1., 0.);
      if (shore < .05) plates = wPlates(p * 5.2 + fine.yzw * .015);
      vec3 ice = mix(ICE, ABYSS, smoothstep(.0, .17, -shore) * .75);
      ice = mix(ice, CRACK, wLine(plates.x, .0, .03, grain * 5.2) * .65 + .12 * plates.y);
      g.color = mix(ice, g.color, land);
      g.color = mix(g.color, DUSK * .92, .75 * smoothstep(.014, .0, abs(shore)));
      g.rough = mix(.13, g.rough, land);
      g.slope = mix(broad.yzw * .02, g.slope, land);`,
    props: [
      ['snowPine', 46, { near: 'grove' }], ['snowRock', 18], ['iceShard', 12, { on: 'shore' }], ['snowTuft', 26], ['snowman', 2], ['cabin', 3], ['lantern', 7],
    ],
    dust: 'snow',
  },
  mobius: {
    name: { en: 'The Dunes', zh: '沙丘' },
    view: { turn: [38, 14, 0], distance: 4, width: 1.15 },
    lens: { reach: 1.12, height: 2.6 },
    gem: '#2f6bff',
    accent: '#ffc27d',
    sky: { top: '#17123f', middle: '#5b3a8c', bottom: '#ee8a86', glow: '#ffd2b0', stars: .8 },
    light: { key: '#fff0d6', keyPower: 3.0, sky: '#cfc4ff', ground: '#b98a86', fill: 1.25, rim: '#ff9f9a', rimPower: 1.5, reflect: .32 },
    air: { color: '#ffd0a0', power: .30 },
    relief: { frequency: 1.45, offset: [1.9, 5.2, 7.7], level: .36 },
    colors: { sand: '#f3dfb4', light: '#fbeecb', shade: '#e6c595', clay: '#d8a884', crack: '#b57a62', band1: '#c9785a', band2: '#e8b083', band3: '#8f5560', band4: '#f4d6a6', track: '#c79a72' },
    ground: `
      vec4 broad = wFbm(p * 2.1 + 6., 3), fine = wNoise(p * 38.);
      float wind = p.x * 26. + p.y * 40. - p.z * 21. + broad.x * 34.;
      float ripple = sin(wind);
      float tone = broad.x + (fine.x - .5) * .05;
      g.color = mix(SHADE, SAND, smoothstep(.38, .46, tone));
      g.color = mix(g.color, LIGHT, smoothstep(.55, .61, tone));
      g.color *= .965 + .035 * ripple;
      g.slope = vec3(26., 40., -21.) * cos(wind) * .0052 + fine.yzw * .035 + broad.yzw * .15;
      g.rough = .95;
      // Dry lake beds, cracked into plates.
      vec2 plates = wPlates(p * 7.5);
      vec3 clay = mix(CLAY, SHADE, .25 + .5 * plates.y);
      clay = mix(clay, CRACK, wLine(plates.x, .02, .055, grain * 7.5));
      g.color = mix(clay, g.color, smoothstep(-.012, .012, shore + (fine.x - .5) * .02));
      // One caravan trail down the middle. After a lap it is on the other side.
      float along = fract(uv.x * 92.), across = uv.y - .5;
      float left = step(.5, fract(uv.x * 46.)) * 2. - 1.;
      vec2 print = vec2((along - .5) * .083, (across - left * .016) * .96);
      g.color = mix(TRACK, g.color, smoothstep(.0105, .0135, length(print * vec2(.72, 1.))));
      // The rim shows the layers of rock underneath.
      float rim = step(1.0001, uv.y);
      float layer = (uv.y - 1.) * 5.2 + (broad.x - .5) * 1.5 + (fine.x - .5) * .16;
      vec3 strata = mix(BAND1, BAND2, wStep(1., layer)); strata = mix(strata, BAND3, wStep(1.75, layer));
      strata = mix(strata, BAND4, wStep(2.3, layer)); strata = mix(strata, BAND1, wStep(3.1, layer)); strata = mix(strata, BAND2, wStep(4., layer));
      g.color = mix(g.color, strata, rim * smoothstep(.02, .05, uv.y - 1.) * smoothstep(.02, .05, 2. - uv.y));`,
    props: [
      ['cactus', 22], ['pricklyPear', 16], ['redRock', 16], ['dryTuft', 34], ['tent', 2], ['arch', 2], ['palm', 5, { on: 'shore' }],
    ],
    dust: 'pollen',
  },
  projective: {
    name: { en: 'The Crystal Grotto', zh: '晶洞' },
    view: { turn: [17, 14, 63], distance: 3.75, width: 1.1 },
    lens: { reach: .98, height: 2.35 },
    gem: '#9a5cff',
    accent: '#a6f3ff',
    sky: { top: '#0c0726', middle: '#3a1c70', bottom: '#c05fae', glow: '#8cf0ff', stars: 1.1 },
    light: { key: '#f3e2ff', keyPower: 2.5, sky: '#9c86ff', ground: '#c05fae', fill: 1.35, rim: '#74f0ff', rimPower: 2.0, reflect: .75 },
    air: { color: '#a6c8ff', power: .42 },
    relief: { frequency: 1.4, offset: [3.3, 3.9, 1.1], level: .43 },
    colors: { deep: '#3b2c7c', violet: '#5a45a6', lilac: '#7f68c6', moss: '#3f7fa6', vein: '#7df0ff', hot: '#ff9be8', pool: '#38d6e8' },
    ground: `
      vec4 broad = wFbm(p * 2. + 5., 3), fine = wNoise(p * 30.);
      vec2 plates = wPlates(p * 2.7 + broad.yzw * .10);
      float tone = broad.x + (plates.y - .5) * .12;
      g.color = mix(DEEP, VIOLET, smoothstep(.36, .50, tone));
      g.color = mix(g.color, LILAC, smoothstep(.56, .66, tone));
      g.color = mix(g.color, MOSS, .6 * smoothstep(.03, -.05, shore + (fine.x - .5) * .03));
      g.slope = fine.yzw * .05 + broad.yzw * .12;
      g.rough = .55;
      float line = wLine(plates.x, .004, .020, grain * 2.7), halo = exp(-plates.x * 12.);
      float pulse = .72 + .28 * sin(uTime * .8 + broad.x * 22.);
      vec3 tint = mix(VEIN, HOT, smoothstep(.44, .60, broad.x));
      g.color *= .8 + .2 * smoothstep(.0, .09, plates.x);
      g.glow = tint * (line * .42 + halo * .085) * pulse;`,
    props: [
      ['crystal', 30], ['smallCrystal', 34], ['lanternPlant', 30], ['fern', 30], ['geode', 8],
    ],
    dust: 'fireflies',
  },
  klein: {
    name: { en: 'The Bottled Sea', zh: '瓶中海' },
    view: { turn: [0, 0, -14], distance: 4, width: 1 },
    lens: { reach: .84, height: 2 },
    gem: '#22d8c6',
    accent: '#8ff5ea',
    sky: { top: '#04152f', middle: '#0e5a7d', bottom: '#7fe0cf', glow: '#c8fff2', stars: .5 },
    light: { key: '#f2fff8', keyPower: 2.8, sky: '#9fe9ff', ground: '#2f7f8c', fill: 1.3, rim: '#a8fff0', rimPower: 1.8, reflect: 1 },
    air: { color: '#c8fff4', power: .15 },
    relief: { frequency: 1.5, offset: [8.2, 4.4, 2.6], level: .42 },
    colors: { deep: '#0c5f80', glass: '#3fb0bd', light: '#c9fff6' },
    glass: true,
    ground: `
      vec4 broad = wFbm(p * 2.4 + 3., 3);
      g.color = mix(DEEP, GLASS, smoothstep(.34, .66, broad.x) * .8);
      vec2 etched = wEtched(p, uv);
      g.color = mix(g.color, LIGHT, etched.x * .55 + etched.y * .10);
      g.slope = broad.yzw * .06; g.rough = .5;`,
    props: [
      ['branchCoral', 20], ['tubeCoral', 14], ['brainCoral', 12], ['kelp', 26], ['starfish', 14], ['anemone', 12], ['shell', 12], ['seaRock', 10],
    ],
    dust: 'bubbles',
  },
};

// Ground shared by the surface itself and by the local chart, so the chart is
// always a true map of the terrain around the snake.
function worldGroundGLSL(THREE, mapType) {
  const world = WORLDS[mapType], { frequency, offset, level } = world.relief;
  const float = x => Number.isInteger(x) ? x + '.' : String(x);
  const constants = Object.entries(world.colors).map(([name, hex]) => {
    const c = new THREE.Color(hex);
    return `const vec3 ${name.toUpperCase()} = vec3(${[c.r, c.g, c.b].map(x => x.toFixed(5)).join(', ')});`;
  }).join('\n');
  const water = world.colors.sea ? `
void wWater(inout Ground g, vec3 p, float shore, float height) {
  float depth = -shore, land = wStep(0., shore);
  vec4 swell = wNoise(p * 6. + vec3(0., uTime * .16, uTime * .09)), chop = wNoise(p * 21. - vec3(uTime * .3, 0., uTime * .22));
  vec3 color = mix(SHALLOW, SEA, smoothstep(.0, .13, -height + (swell.x - .5) * .025));
  color += .03 * (chop.x - .5);
  float lap = .036 + .012 * sin(uTime * .9 + swell.x * 8.);
  float ring = wLine(abs(depth - lap), .0035, .0065, length(fwidth(p))) * smoothstep(.30, .52, chop.x);
  float edge = 1. - smoothstep(.0, .004, depth - .008 - .008 * chop.x);
  float foam = max(edge, ring * .75);
  g.color = mix(mix(color, FOAM, foam), g.color, land);
  g.rough = mix(mix(.12, .7, foam), g.rough, land);
  g.slope = mix(swell.yzw * .045 + chop.yzw * .05, g.slope, land);
}` : '';
  // Lines cut into the glass: the current along the bottle, and faint ribs.
  const etched = world.glass ? `
vec2 wEtched(vec3 p, vec2 uv) {
  float current = fract(uv.x * 18. + (wNoise(p * 1.7 + 2.).x - .5) * 1.6), w = fwidth(uv.x * 18.); if (w > .5) w = .02;
  return vec2(1. - smoothstep(.006 + w * .6, .006 + w * 1.7, abs(current - .5)), 1. - smoothstep(.02, .06, abs(fract(uv.y * 12.) - .5)));
}` : '';
  return `
${WORLD_NOISE_GLSL}
${constants}
${etched}
struct Ground { vec3 color; float rough; vec3 slope; vec3 glow; };
${water}
Ground wGround(vec3 p, vec3 up, vec2 uv) {
  Ground g = Ground(vec3(1.), 1., vec3(0.), vec3(0.));
  vec4 relief = wRelief(p, ${float(frequency)}, vec3(${offset.map(float).join(', ')}));
  vec3 fall = relief.yzw - dot(relief.yzw, up) * up;
  // Distance to the coast, positive on land.
  float height = relief.x - ${float(level)}, shore = height / max(length(fall), .28), land = wStep(0., shore), grain = length(fwidth(p));
  ${world.ground}
  return g;
}`;
}

// The same coast for the script: above zero is land.
function worldLand(mapType, p) {
  const { frequency, offset, level } = WORLDS[mapType].relief;
  return worldNoise.relief(p, frequency, offset) - level;
}

if (typeof module !== 'undefined') module.exports = { WORLDS, worldGroundGLSL, worldLand };
