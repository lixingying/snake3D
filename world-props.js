/* Snake on Surfaces · Copyright 2026 Xingying Li · Apache-2.0 */
'use strict';

/* ==========================================================================
   The models. "room" is the footprint they need, "tall" their height.
   ========================================================================== */
function createPropModels(THREE) {
  const kit = createSculptor(THREE);
  const { sculpt, lump, stalk, blade, wedge, scallop, ball, drum, cone, box, ring, shard } = kit;
  const TAU = Math.PI * 2, arc = (count, each) => { for (let i = 0; i < count; i++) each(i / count * TAU, i); };
  const strata = ['#c9785a', '#e8b083', '#c4826a', '#8f5560', '#f0cfa0', '#d08d6c'];
  const layered = (x, y, z) => strata[Math.abs(Math.floor(y * 62 + Math.sin(x * 60 + z * 40) * .35)) % strata.length];

  function tree(low, high) {
    const m = sculpt().add(stalk([[0, 0, 0], [.004, .05, 0], [0, .11, .003]], [.014, .009, .007]), { color: '#7d573f', top: '#a87b58' });
    const leaf = { color: low, top: high, sway: .5, dye: 1 };
    m.add(lump(2, .16, 2.2, 1), { ...leaf, at: [0, .148, 0], size: [.058, .054, .058] });
    m.add(lump(1, .14, 2, 2), { ...leaf, at: [.037, .122, .016], size: .036 }).add(lump(1, .14, 2, 3), { ...leaf, at: [-.034, .130, -.020], size: .034 });
    return m.add(lump(1, .14, 2, 4), { ...leaf, at: [.008, .190, .006], size: .032 });
  }
  function conifer({ low, high, snow }) {
    const m = sculpt().add(stalk([[0, 0, 0], [0, .05, 0]], [.010, .008]), { color: '#6b4a3a', top: '#8a6248' });
    for (let i = 0; i < 4; i++) {
      const r = .056 - i * .011, y = .032 + i * .036;
      m.add(cone(r, .066, 9), { color: low, top: high, at: [0, y, 0], turn: [0, i * .8, 0], flat: true, sway: .35, dye: .6 });
      if (snow) m.add(cone(r * .83, .058, 9), { color: '#dcebfa', top: '#ffffff', at: [0, y + .012, 0], turn: [.05, i * .8 + .35, 0], flat: true, sway: .35 });
    }
    return m;
  }
  function grass(low, high, { count = 7, length = .046, width = .009, glowTop = null } = {}) {
    const m = sculpt();
    arc(count, (a, i) => m.add(blade(length * (.72 + .5 * ((i * 37 % 10) / 10)), width, { rise: 1.25, droop: .55 + .4 * ((i * 53 % 10) / 10), steps: 3, fold: .15 }),
      { color: low, top: high, turn: [0, a + i * .7, 0], sway: 1.6, dye: .5, glowTop }));
    return m;
  }
  function boulder(low, high, cap) {
    const m = sculpt(), paint = cap ? (x, y, z, up) => up > .42 ? cap : y > .012 ? high : low : null;
    m.add(lump(1, .34, 1.7, 5), { color: low, top: high, at: [0, .014, 0], size: [.030, .023, .026], flat: true, paint });
    return m.add(lump(1, .30, 1.7, 8), { color: low, top: high, at: [.026, .007, .012], size: [.015, .012, .014], flat: true, paint });
  }
  function crystals(count, height, low, high) {
    const m = sculpt();
    for (let i = 0; i < count; i++) {
      const a = i * 2.4, lean = i ? .28 + .10 * (i % 3) : 0, h = height * (i ? .42 + .30 * ((i * 7 % 5) / 5) : 1);
      m.add(shard(h * .115 + .004, h), { color: low, top: high, at: [Math.sin(a) * .010 * (i ? 1 : 0), -.004, Math.cos(a) * .010 * (i ? 1 : 0)], turn: [Math.cos(a) * lean, a, -Math.sin(a) * lean], flat: true, glow: .06, glowTop: .75, dye: .8 });
    }
    return m;
  }

  // A patch of sand on the glass. Its underside, seen through the glass, is dark.
  const foot = (m, r) => m.add(drum(r, r * .86, .007, 11), { color: '#2b7480', top: '#fbe8bd', at: [0, -.004, 0], flat: true });

  return {
    /* --- meadow --- */
    roundTree: { room: .055, tall: .215, vary: [.85, 1.32], dye: ['#ffffff', '#e4f2c0', '#c9ecd2', '#fff0b8'], make: () => tree('#37855a', '#93cf7c') },
    blossomTree: { room: .055, tall: .215, vary: [.85, 1.25], dye: ['#ffffff', '#ffe6d8'], make: () => tree('#e07fa2', '#ffd9e2') },
    pine: { room: .05, tall: .205, vary: [.75, 1.25], dye: ['#ffffff', '#d8f0c8'], make: () => conifer({ low: '#2a6f5b', high: '#69b98a' }) },
    flower: { room: .018, tall: .042, vary: [1, 1.6], dye: ['#ffffff', '#ffb3c7', '#ffe07a', '#cdb8ff', '#ffa98c'], make: () => {
      const m = sculpt().add(stalk([[0, 0, 0], [.002, .018, 0], [0, .036, 0]], [.0016, .0014, .0014], 3), { color: '#4d9b5c', sway: 1.4 });
      arc(5, a => m.add(ball(6, 4), { color: '#ffffff', at: [Math.sin(a) * .0088, .037, Math.cos(a) * .0088], turn: [.35 * Math.cos(a), a, -.35 * Math.sin(a)], size: [.0062, .0026, .0085], sway: 1.4, dye: 1 }));
      m.add(ball(6, 5), { color: '#ffc94a', at: [0, .0385, 0], size: [.0052, .004, .0052], sway: 1.4 });
      return m.add(blade(.022, .007, { rise: .7, droop: .6, steps: 2 }), { color: '#4d9b5c', top: '#86c96e', turn: [0, 1, 0] });
    } },
    tuft: { room: .012, tall: .05, vary: [.75, 1.3], dye: ['#ffffff', '#e8f5b8'], make: () => grass('#3f8f5e', '#a9da80') },
    bush: { room: .04, tall: .05, vary: [.8, 1.25], dye: ['#ffffff', '#e4f2c0'], make: () => {
      const m = sculpt(), leaf = { color: '#3a8a5a', top: '#8ecb74', sway: .5, dye: 1 };
      m.add(lump(1, .2, 2.2, 6), { ...leaf, at: [0, .020, 0], size: [.032, .027, .030] }).add(lump(1, .2, 2.2, 7), { ...leaf, at: [.026, .014, .010], size: .021 }).add(lump(1, .2, 2.2, 9), { ...leaf, at: [-.022, .015, .014], size: .020 });
      arc(6, (a, i) => m.add(ball(5, 4), { color: i % 2 ? '#fff6e0' : '#ffc3d0', at: [Math.sin(a) * .025, .030 - .009 * (i % 3), Math.cos(a) * .023], size: .0048 }));
      return m;
    } },
    rock: { room: .032, tall: .035, vary: [.6, 1.5], make: () => boulder('#8a939a', '#c3cac8', '#a9c98a') },
    reed: { room: .016, tall: .08, vary: [.8, 1.25], make: () => {
      const m = sculpt();
      arc(6, (a, i) => m.add(blade(.075, .006, { rise: 1.1, droop: .35, steps: 3, fold: .1 }), { color: '#5a9a62', top: '#c5dd8a', turn: [-.35, a, 0], sway: 1.2, size: .8 + .1 * (i % 4) }));
      for (const [x, z, h] of [[.006, 0, .072], [-.007, .005, .060]]) m.add(stalk([[x, 0, z], [x, h, z]], [.0014, .0012], 3), { color: '#6fa562', sway: 1.2 }).add(ball(6, 6), { color: '#8a5b3d', top: '#b98256', at: [x, h, z], size: [.004, .011, .004], sway: 1.2 });
      return m;
    } },
    cottage: { room: .085, tall: .13, vary: [1, 1.15], solo: .7, make: () => {
      const m = sculpt().add(box(.090, .050, .064), { color: '#f3e4c8', top: '#fffaf0' }).add(box(.096, .008, .070), { color: '#a9a296' });
      m.add(wedge(.084, .044, .112), { color: '#b9503f', top: '#ef8a63', at: [0, .049, 0], turn: [0, Math.PI / 2, 0] });
      m.add(box(.014, .036, .014), { color: '#b8a48e', top: '#d8c8b2', at: [.026, .062, -.010] }).add(box(.017, .027, .004), { color: '#86563b', at: [-.012, .006, .0325] });
      for (const [x, z] of [[.022, .0325], [-.034, .0325], [.022, -.0325], [-.020, -.0325]]) m.add(box(.013, .013, .003), { color: '#ffd98c', at: [x, .022, z], glow: 1.1 });
      return m.add(lump(1, .2, 2, 3), { color: '#3a8a5a', top: '#8ecb74', at: [.052, .010, .030], size: .015 }).add(lump(1, .2, 2, 5), { color: '#3a8a5a', top: '#8ecb74', at: [-.054, .009, .026], size: .013 });
    } },
    windmill: { room: .10, tall: .30, vary: [1, 1], solo: 1, make: () => {
      const m = sculpt().add(drum(.031, .050, .165, 12), { color: '#eddcc0', top: '#fffaf0' }).add(drum(.056, .060, .012, 12), { color: '#a9a296', top: '#c9c3b6' });
      m.add(cone(.040, .050, 12), { color: '#b9503f', top: '#ef8a63', at: [0, .163, 0] }).add(box(.020, .034, .006), { color: '#86563b', at: [0, .012, .046] });
      m.add(box(.012, .015, .005), { color: '#ffd98c', at: [0, .085, .0385], glow: 1.2 }).add(box(.005, .013, .012), { color: '#ffd98c', at: [.0385, .060, 0], glow: 1.1 });
      return m.add(stalk([[0, .160, .018], [0, .160, .050]], [.006, .005], 6), { color: '#86563b' });
    }, part: { at: [0, .160, .052], spin: [0, 0, 1], speed: .9, make: () => {
      const m = sculpt().add(ball(7, 5), { color: '#86563b', size: .008 });
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + .3, c = Math.cos(a), s = Math.sin(a), put = r => [-s * r, c * r, 0];
        m.add(new THREE.BoxGeometry(.005, .112, .004), { color: '#86563b', at: put(.056), turn: [0, 0, a] });
        m.add(new THREE.BoxGeometry(.026, .080, .002), { color: '#ffe9c8', at: [put(.070)[0] + c * .012, put(.070)[1] + s * .012, .001], turn: [0, 0, a] });
        for (const r of [.045, .070, .095]) m.add(new THREE.BoxGeometry(.028, .003, .004), { color: '#b07a52', at: [put(r)[0] + c * .012, put(r)[1] + s * .012, .001], turn: [0, 0, a] });
      }
      return m;
    } } },

    /* --- lagoon --- */
    palm: { room: .045, tall: .235, vary: [.75, 1.2], dye: ['#ffffff', '#f2f7c4'], make: () => {
      const m = sculpt().add(stalk([[0, 0, 0], [.010, .05, 0], [.026, .10, 0], [.040, .145, 0], [.046, .172, 0]], [.015, .011, .010, .009, .010], 7), { color: '#96704d', top: '#cba77a', sway: .4 });
      arc(8, (a, i) => m.add(blade(.092 + .012 * (i % 2), .026, { rise: .55 + .16 * (i % 2), droop: 1.05, steps: 5, fold: .42 }), { color: '#8fd57e', top: '#3f9f6a', at: [.046, .172, 0], turn: [0, a, 0], sway: .55, dye: 1 }));
      arc(3, a => m.add(ball(7, 5), { color: '#6b4a35', top: '#94694a', at: [.046 + .010 * Math.sin(a), .163, .010 * Math.cos(a)], size: .0085 }));
      return m;
    } },
    shell: { room: .022, tall: .02, vary: [.9, 1.5], dye: ['#ffffff', '#ffd3dc', '#ffe5b8', '#e5d8ff'], make: () => {
      const ribbed = (x, y, z) => Math.cos(Math.atan2(x, z + .016) / 2.35 * 7 * Math.PI * 2 + Math.PI * 7 + Math.PI) > 0 ? '#ffb1a4' : '#fff0e0';
      return sculpt().add(scallop(.034, .013), { paint: ribbed, at: [0, .002, -.016], dye: 1 }).add(box(.017, .006, .005), { color: '#ff9f94', at: [0, .001, -.0155], dye: 1 })
        .add(drum(.021, .025, .004, 9), { color: '#f6dfb0', at: [0, -.002, 0] });
    } },
    seaRock: { room: .045, tall: .04, vary: [.7, 1.4], make: () => {
      const m = sculpt().add(lump(1, .36, 1.8, 3), { color: '#6f7f8c', top: '#b9c4c4', at: [0, .019, 0], size: [.030, .023, .026], flat: true }).add(lump(1, .32, 1.8, 6), { color: '#6f7f8c', top: '#b9c4c4', at: [.030, .008, .010], size: [.016, .012, .014], flat: true });
      m.add(drum(.034, .030, .007, 11), { color: '#e8cd97', top: '#fbe8bd', at: [.006, -.005, .002], flat: true });
      return m.add(ring(.036, .0036, 18), { color: '#ffffff', at: [.006, .001, .002], size: [1.12, .5, .92] });
    } },
    boat: { room: .06, tall: .13, vary: [.85, 1.15], solo: .5, dye: ['#ffffff', '#ffd0a8', '#bfe8ff'], float: true, make: () => {
      const hull = new THREE.BoxGeometry(.040, .020, .098, 2, 1, 10), p = hull.getAttribute('position');
      for (let i = 0; i < p.count; i++) { const t = p.getZ(i) / .049, w = Math.sqrt(Math.max(0, 1 - t * t * (t > 0 ? .98 : .55))); p.setX(i, p.getX(i) * w * (p.getY(i) < 0 ? .55 : 1)); p.setY(i, p.getY(i) + .010 + .010 * t * t); }
      hull.computeVertexNormals();
      const m = sculpt().add(hull, { color: '#a8563a', top: '#e39a66' }).add(new THREE.BoxGeometry(.026, .002, .066), { color: '#f2d6a8', at: [0, .0195, -.003] });
      m.add(stalk([[0, .018, .006], [0, .125, .006]], [.0026, .0016], 5), { color: '#8a6248' });
      const sail = (h, l, z, dir) => { const g = new THREE.BufferGeometry(), a = [0, 0, z], b = [0, h, z], c = [.010, .004, z + l * dir], d = [.013, h * .42, z + l * .48 * dir];
        g.setAttribute('position', new THREE.Float32BufferAttribute([a, d, b, a, c, d, a, b, d, a, d, c].flat(), 3)); g.computeVertexNormals(); return g; };
      return m.add(sail(.092, .044, .003, -1), { color: '#fff6e6', top: '#ffffff', at: [0, .027, 0], dye: 1 }).add(sail(.074, .034, .010, 1), { color: '#ff9b78', top: '#ffc3a0', at: [0, .029, 0] }).add(wedge(.010, .010, .002), { color: '#ff6f61', at: [0, .122, .003], turn: [0, 0, -Math.PI / 2] });
    } },
    lighthouse: { room: .09, tall: .33, vary: [1, 1], solo: 1, make: () => {
      const m = sculpt().add(lump(2, .30, 1.9, 4), { color: '#7f8c96', top: '#c3ccca', at: [0, .002, 0], size: [.070, .026, .064], flat: true });
      for (let i = 0; i < 5; i++) m.add(drum(.0355 - i * .0032, .0387 - i * .0032, .042, 14), { color: i % 2 ? '#e8604e' : '#f4ead8', top: i % 2 ? '#f07d62' : '#ffffff', at: [0, .018 + i * .042, 0] });
      m.add(drum(.031, .028, .006, 14), { color: '#4b4f66', at: [0, .228, 0] }).add(ring(.030, .0014, 16), { color: '#4b4f66', at: [0, .242, 0] });
      arc(8, a => m.add(box(.0016, .010, .0016), { color: '#4b4f66', at: [Math.sin(a) * .030, .232, Math.cos(a) * .030] }));
      m.add(drum(.015, .015, .026, 10), { color: '#fff0ad', at: [0, .234, 0], glow: 1.9 }).add(cone(.023, .026, 12), { color: '#c9473d', top: '#f07d62', at: [0, .259, 0] }).add(ball(6, 5), { color: '#ffd36b', at: [0, .288, 0], size: .0045 });
      return m.add(box(.014, .024, .006), { color: '#86563b', at: [0, .018, .036] }).add(box(.007, .010, .004), { color: '#ffd98c', at: [0, .120, .0315], glow: 1 });
    }, part: { at: [0, .247, 0], spin: [0, 1, 0], speed: .55, light: true, make: () => {
      const m = sculpt();
      for (const s of [1, -1]) m.add(new THREE.ConeGeometry(.075, .42, 18, 1, true).translate(0, -.21, 0).rotateX(-Math.PI / 2 * s), { color: '#fff0b0' });
      return m;
    } } },
    hut: { room: .07, tall: .12, vary: [.95, 1.1], solo: .6, make: () => {
      const m = sculpt();
      for (const [x, z] of [[-.026, -.022], [.026, -.022], [-.026, .022], [.026, .022]]) m.add(stalk([[x, 0, z], [x, .026, z]], [.0034, .0034], 5), { color: '#8a6248' });
      m.add(box(.070, .005, .060), { color: '#a9794f', top: '#c79a68', at: [0, .022, 0] }).add(box(.050, .032, .042), { color: '#cfa269', top: '#ecca92', at: [0, .027, 0] });
      m.add(cone(.052, .050, 9), { color: '#a8763f', top: '#efcf90', at: [0, .056, 0], flat: true }).add(cone(.036, .036, 9), { color: '#c08d50', top: '#f6dca0', at: [0, .078, 0], turn: [0, .3, 0], flat: true });
      return m.add(box(.013, .022, .003), { color: '#6b4230', at: [0, .027, .0215] }).add(box(.010, .010, .003), { color: '#ffd98c', at: [.017, .038, .0215], glow: 1 }).add(box(.010, .010, .003), { color: '#ffd98c', at: [-.017, .038, .0215], glow: 1 });
    } },

    /* --- snowfield --- */
    snowPine: { room: .05, tall: .215, vary: [.68, 1.3], dye: ['#ffffff', '#d6efe6'], make: () => conifer({ low: '#24635f', high: '#4f9a86', snow: true }) },
    snowRock: { room: .034, tall: .035, vary: [.7, 1.6], make: () => boulder('#6b7a9e', '#93a3c4', '#fafdff') },
    snowTuft: { room: .012, tall: .045, vary: [.75, 1.2], make: () => grass('#7ea6cf', '#f4fbff', { count: 6, length: .040 }) },
    iceShard: { room: .034, tall: .09, vary: [.7, 1.4], make: () => {
      const m = sculpt();
      for (let i = 0; i < 5; i++) { const a = i * 2.5, h = .078 * (i ? .40 + .11 * i : 1); m.add(shard(h * .14 + .003, h, 5), { color: '#7ccfe8', top: '#f4ffff', at: [Math.sin(a) * .013 * (i ? 1 : 0), -.004, Math.cos(a) * .013 * (i ? 1 : 0)], turn: [Math.cos(a) * .34 * (i ? 1 : 0), a, -Math.sin(a) * .34 * (i ? 1 : 0)], flat: true, glow: .04, glowTop: .22 }); }
      return m;
    } },
    snowman: { room: .05, tall: .13, vary: [.95, 1.1], solo: .5, make: () => {
      const snow = { color: '#dfeefc', top: '#ffffff' }, coal = { color: '#2f3450', size: .0029 };
      const m = sculpt().add(ball(14, 10), { ...snow, at: [0, .026, 0], size: [.034, .031, .034] }).add(ball(13, 9), { ...snow, at: [0, .066, 0], size: .0245 }).add(ball(12, 9), { ...snow, at: [0, .096, 0], size: .0180 });
      m.add(ball(5, 4), { ...coal, at: [-.0065, .100, .0165] }).add(ball(5, 4), { ...coal, at: [.0065, .100, .0165] }).add(ball(5, 4), { ...coal, at: [0, .072, .0240] }).add(ball(5, 4), { ...coal, at: [0, .060, .0240] });
      m.add(cone(.0036, .019, 6), { color: '#ff9a4d', at: [0, .095, .0165], turn: [Math.PI / 2, 0, 0] }).add(ring(.0175, .0048, 14), { color: '#e0574f', top: '#ff8a70', at: [0, .082, 0] }).add(box(.007, .022, .004), { color: '#e0574f', at: [.011, .060, .0195], turn: [.1, 0, .12] });
      m.add(drum(.0205, .0205, .003, 14), { color: '#3a3f5e', at: [0, .109, 0] }).add(drum(.0135, .0125, .019, 12), { color: '#3a3f5e', top: '#565d84', at: [0, .111, 0] }).add(drum(.0132, .0132, .004, 12), { color: '#e0574f', at: [0, .113, 0] });
      for (const s of [-1, 1]) m.add(stalk([[s * .022, .070, 0], [s * .043, .084, .004], [s * .050, .096, .002]], [.0020, .0016, .0010], 4), { color: '#7a5640' });
      return m;
    } },
    cabin: { room: .085, tall: .13, vary: [1, 1.12], solo: .7, make: () => {
      const m = sculpt();
      for (let i = 0; i < 5; i++) m.add(box(.092 - (i % 2) * .003, .0112, .066 - (i % 2) * .003), { color: i % 2 ? '#7a4f38' : '#96654a', top: i % 2 ? '#8b5c43' : '#a9775a', at: [0, i * .0108, 0] });
      m.add(wedge(.086, .042, .116), { color: '#7a4f38', at: [0, .053, 0], turn: [0, Math.PI / 2, 0] }).add(wedge(.092, .046, .122), { color: '#d5e6f8', top: '#ffffff', at: [0, .0585, 0], turn: [0, Math.PI / 2, 0] });
      m.add(box(.014, .034, .014), { color: '#8b93ad', at: [.026, .076, -.012] }).add(box(.017, .006, .017), { color: '#ffffff', at: [.026, .108, -.012] }).add(box(.017, .029, .004), { color: '#54362a', at: [-.004, .004, .0325] });
      for (const [x, z] of [[.027, .0325], [-.031, .0325], [.022, -.0325], [-.022, -.0325]]) m.add(box(.014, .014, .003), { color: '#ffcf72', at: [x, .022, z], glow: 1.7 });
      for (const s of [-1, 1]) m.add(box(.003, .013, .013), { color: '#ffcf72', at: [s * .0465, .024, .004], glow: 1.7 });
      return m.add(lump(1, .2, 1.6, 2), { color: '#dcebfa', top: '#ffffff', at: [.052, .004, .024], size: [.022, .012, .020] }).add(lump(1, .2, 1.6, 4), { color: '#dcebfa', top: '#ffffff', at: [-.050, .003, -.020], size: [.024, .012, .018] });
    } },
    lantern: { room: .025, tall: .095, vary: [.95, 1.1], make: () => sculpt().add(stalk([[0, 0, 0], [0, .070, 0], [.004, .082, 0], [.014, .087, 0], [.022, .082, 0]], [.0036, .0026, .0022, .0020, .0018], 6), { color: '#3f4664', top: '#6a7299' })
      .add(drum(.0075, .0055, .013, 6), { color: '#ffd27a', at: [.022, .062, 0], glow: 2.1 }).add(cone(.0095, .007, 6), { color: '#ffffff', at: [.022, .0745, 0] }).add(lump(1, .2, 1.6, 7), { color: '#dcebfa', top: '#ffffff', at: [0, .001, 0], size: [.013, .007, .013] }) },

    /* --- dunes --- */
    cactus: { room: .04, tall: .165, vary: [.65, 1.2], dye: ['#ffffff', '#e2f0c4'], make: () => {
      const skin = { color: '#3b8a70', top: '#86c795', dye: 1 };
      const m = sculpt().add(stalk([[0, 0, 0], [0, .02, 0], [0, .08, 0], [0, .135, 0], [0, .152, 0], [0, .160, 0]], [.017, .020, .021, .019, .013, .003], 14, 7), skin);
      m.add(stalk([[.014, .058, 0], [.034, .060, 0], [.045, .070, 0], [.046, .092, 0], [.046, .112, 0], [.046, .120, 0]], [.010, .011, .0115, .011, .008, .002], 10, 5), skin);
      m.add(stalk([[-.014, .080, .002], [-.030, .083, .004], [-.038, .093, .004], [-.039, .112, .004], [-.039, .124, .004], [-.039, .130, .004]], [.009, .0095, .010, .0095, .007, .002], 10, 5), skin);
      arc(5, a => m.add(ball(5, 4), { color: '#ff7fa8', top: '#ffc2d2', at: [Math.sin(a) * .006, .162, Math.cos(a) * .006], size: [.0055, .0045, .0055] }));
      return m.add(ball(5, 4), { color: '#ffe07a', at: [0, .165, 0], size: .0036 }).add(ball(6, 4), { color: '#ff7fa8', at: [.046, .121, 0], size: [.006, .004, .006] });
    } },
    pricklyPear: { room: .04, tall: .08, vary: [.75, 1.25], make: () => {
      const m = sculpt(), pads = [[0, .025, 0, 0, .026], [.021, .052, .003, -.55, .020], [-.018, .054, -.002, .5, .021], [.036, .072, .004, -.85, .014], [-.004, .070, .004, .1, .016]];
      for (const [x, y, z, tilt, r] of pads) {
        m.add(ball(10, 7), { color: '#4b9a76', top: '#a3d79c', at: [x, y, z], turn: [0, x * 14, tilt], size: [r * .82, r, r * .27], dye: 1 });
        for (const s of [-.5, .1, .6]) m.add(ball(5, 4), { color: '#e2557f', top: '#ff9fb0', at: [x - Math.sin(tilt - s) * r * 1.02, y + Math.cos(tilt - s) * r * 1.02, z], size: [.0036, .0050, .0036] });
      }
      return m;
    } },
    dryTuft: { room: .012, tall: .045, vary: [.75, 1.25], make: () => grass('#b1824e', '#f0d796', { count: 7, length: .042, width: .006 }) },
    redRock: { room: .045, tall: .075, vary: [.6, 1.35], make: () => {
      const m = sculpt();
      [[.040, 0], [.034, .018], [.030, .036], [.021, .054]].forEach(([r, y], i) => m.add(lump(1, .22, 1.5, 11 + i), { paint: layered, at: [(i % 2) * .005, y + .010, (i % 3) * .003], turn: [0, i, 0], size: [r, .0145, r * .88], flat: true }));
      return m.add(lump(1, .26, 1.5, 21), { paint: layered, at: [.044, .006, .014], size: [.016, .012, .014], flat: true });
    } },
    arch: { room: .10, tall: .16, vary: [.9, 1.15], solo: .7, make: () => {
      const points = [], radii = [];
      for (let i = 0; i <= 14; i++) { const a = Math.PI * i / 14; points.push([-Math.cos(a) * .064, Math.sin(a) ** .8 * .118 - .004, Math.sin(a * 2.3) * .006]); radii.push(.031 - .012 * Math.sin(a) + .004 * Math.sin(i * 2.7)); }
      return sculpt().add(stalk(points, radii, 8), { paint: layered, flat: true }).add(lump(1, .26, 1.5, 4), { paint: layered, at: [.086, .006, .018], size: [.020, .015, .018], flat: true }).add(lump(1, .26, 1.5, 9), { paint: layered, at: [-.090, .005, -.012], size: [.018, .013, .016], flat: true });
    } },
    tent: { room: .08, tall: .13, vary: [.95, 1.1], solo: .7, make: () => {
      const m = sculpt().add(cone(.062, .088, 16), { paint: (x, y, z) => Math.floor((Math.atan2(x, z) / TAU + 1) * 8 + .5) % 2 ? '#f0705a' : '#fff2da', flat: true });
      m.add(cone(.030, .058, 3), { color: '#5a2f35', at: [0, 0, .030], turn: [-.30, Math.PI / 3, 0], flat: true }).add(stalk([[0, .080, 0], [0, .118, 0]], [.0022, .0016], 5), { color: '#8a6248' }).add(wedge(.014, .024, .002), { color: '#ffc24d', at: [0, .110, 0], turn: [0, 0, -Math.PI / 2], sway: .8 });
      arc(4, (a, i) => m.add(lump(1, .2, 2, i + 2), { color: '#8b5a44', top: '#c08a64', at: [.052 + .008 * Math.sin(a), .003, .052 + .008 * Math.cos(a)], size: .005, flat: true }));
      return m.add(cone(.0075, .018, 6), { color: '#ff7a3d', top: '#ffe48a', at: [.052, .002, .052], glow: 1.8 });
    } },

    /* --- grotto --- */
    crystal: { room: .045, tall: .15, vary: [.85, 1.65], dye: ['#ffffff', '#ffc4f0', '#c6d4ff', '#c8fff4'], make: () => crystals(7, .145, '#5a45c8', '#c9f8ff') },
    smallCrystal: { room: .02, tall: .065, vary: [1, 1.9], dye: ['#ffffff', '#ffc4f0', '#c8fff4'], make: () => crystals(4, .062, '#6a4fd0', '#dcfbff') },
    lanternPlant: { room: .03, tall: .13, vary: [1, 1.6], dye: ['#ffffff', '#ffd1ee', '#fff0c0'], make: () => {
      const m = sculpt().add(stalk([[0, 0, 0], [-.004, .045, 0], [.004, .088, 0], [.022, .112, 0], [.040, .110, 0], [.046, .100, 0]], [.0050, .0040, .0032, .0026, .0020, .0014], 6), { color: '#355f96', top: '#62a7cf', sway: .8 });
      m.add(ball(9, 8), { color: '#a8f7ff', top: '#ffffff', at: [.047, .086, 0], size: [.0115, .0150, .0115], glow: 1.5, sway: .8, dye: 1 }).add(cone(.0085, .008, 6), { color: '#62a7cf', at: [.047, .097, 0], sway: .8 });
      arc(4, a => m.add(blade(.040, .015, { rise: .8, droop: .8, steps: 3 }), { color: '#3a5fae', top: '#6fb8d8', turn: [0, a + .4, 0], sway: .6 }));
      return m;
    } },
    fern: { room: .03, tall: .05, vary: [1, 1.7], dye: ['#ffffff', '#ffd8f4'], make: () => grass('#40489f', '#83e6f0', { count: 9, length: .058, width: .012, glowTop: .30 }) },
    geode: { room: .045, tall: .05, vary: [1.05, 1.6], make: () => {
      const m = sculpt().add(lump(2, .24, 1.7, 13), { color: '#39305f', top: '#6d5fa0', at: [0, .008, 0], size: [.040, .022, .034], flat: true });
      arc(9, (a, i) => m.add(shard(.0062, .026 + .010 * (i % 3), 5), { color: '#ff8fe0', top: '#fff0ff', at: [Math.sin(a) * .016, .020, Math.cos(a) * .013], turn: [Math.cos(a) * .6, a, -Math.sin(a) * .6], flat: true, glow: .25, glowTop: .9 }));
      return m;
    } },

    /* --- bottled sea --- */
    branchCoral: { room: .045, tall: .14, vary: [.65, 1.2], dye: ['#ffffff', '#ffd8a8', '#ffc0e4', '#ffb09c'], make: () => {
      const m = sculpt();
      (function grow(p, lean, turn, length, radius, depth) {
        const q = [p[0] + Math.sin(lean) * Math.cos(turn) * length, p[1] + Math.cos(lean) * length, p[2] + Math.sin(lean) * Math.sin(turn) * length];
        const tip = depth === 0 ? [q[0], q[1] + .003, q[2]] : q;
        m.add(stalk([p, p.map((x, i) => (x + q[i]) / 2 + (i === 1 ? .002 : 0)), q, tip], [radius, radius * .88, radius * .80, depth === 0 ? radius * .15 : radius * .74], 6), { paint: null, color: '#f0625f', top: depth === 0 ? '#ffe0cc' : '#ff8f80', dye: 1 });
        if (depth) for (const s of [-1, 1]) grow(q, lean * .55 + s * (.42 + .10 * depth), turn + s * .7 + depth, length * .78, radius * .74, depth - 1);
      })([0, -.002, 0], 0, .4, .040, .0095, 3);
      return foot(m, .026);
    } },
    tubeCoral: { room: .04, tall: .09, vary: [.7, 1.25], dye: ['#ffffff', '#e0c0ff', '#ffc4b8'], make: () => {
      const m = sculpt();
      [[0, 0, .082, .0125], [.020, .006, .058, .0105], [-.018, .008, .064, .0110], [.006, -.020, .050, .0100], [-.008, .023, .042, .0090], [.026, -.012, .036, .0080]].forEach(([x, z, h, r]) => {
        m.add(stalk([[x * .7, -.004, z * .7], [x, h * .5, z], [x * 1.15, h, z * 1.15], [x * 1.15, h + .003, z * 1.15]], [r * .72, r * .85, r, r * .86], 9), { color: '#e8973f', top: '#ffe39a', dye: 1 });
        m.add(drum(r * .82, r * .82, .001, 9), { color: '#8a4a3a', at: [x * 1.15, h + .0015, z * 1.15] });
      });
      return foot(m, .034);
    } },
    brainCoral: { room: .042, tall: .04, vary: [.7, 1.35], dye: ['#ffffff', '#c8f0b8', '#ffd0e0'], make: () => {
      const dome = lump(7, .07, 2.6, 6), p = dome.getAttribute('position'), maze = (x, y, z) => Math.abs(worldNoise.noise(x * 4.6 + 50, y * 4.6 + 20, z * 4.6 + 35)[0] - .5);
      for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], k = .90 + .10 * Math.min(1, maze(x, y, z) / .11); p.setXYZ(i, x * k, y * k, z * k); }
      return foot(sculpt().add(dome, { at: [0, .004, 0], size: [.040, .034, .038], dye: 1, paint: (x, y, z) => { const v = maze(x / .038, (y - .004) / .032, z / .036); return v < .045 ? '#b9523f' : v < .085 ? '#e9824f' : '#ffb679'; } }), .034);
    } },
    kelp: { room: .025, tall: .22, vary: [.6, 1.15], dye: ['#ffffff', '#e6f2b0', '#b8f0e0'], make: () => {
      const m = sculpt();
      arc(5, (a, i) => m.add(blade(.20 - .022 * (i % 3), .020, { rise: 1, droop: .06, steps: 8, fold: .05, wave: .010 }).rotateX(-1.12 + .1 * (i % 2)), { color: '#26805f', top: '#b6e48a', turn: [0, a, 0], sway: 1.9, dye: 1 }));
      return foot(m, .018);
    } },
    starfish: { room: .028, tall: .012, vary: [.8, 1.4], dye: ['#ffffff', '#ffd0ac', '#ffb8d0'], make: () => {
      const m = sculpt().add(ball(9, 6), { color: '#ff8a66', top: '#ffc39a', at: [0, .003, 0], size: [.0105, .0062, .0105], dye: 1 });
      arc(5, a => { m.add(stalk([[0, .003, 0], [Math.sin(a) * .013, .0034, Math.cos(a) * .013], [Math.sin(a) * .024, .0022, Math.cos(a) * .024], [Math.sin(a) * .027, .0016, Math.cos(a) * .027]], [.0076, .0056, .0032, .0006], 6), { color: '#ff8a66', top: '#ffc39a', dye: 1 });
        for (const r of [.009, .016]) m.add(ball(4, 3), { color: '#fff3dc', at: [Math.sin(a) * r, .0098 - r * .20, Math.cos(a) * r], size: .0019 }); });
      return m;
    } },
    anemone: { room: .032, tall: .05, vary: [.75, 1.3], dye: ['#ffffff', '#ffd0e8', '#c8f4ff'], make: () => {
      const m = sculpt().add(drum(.016, .020, .014, 12), { color: '#7a4fa8', top: '#b58be0' });
      for (let i = 0; i < 19; i++) { const a = i * 2.39996, r = .0035 * Math.sqrt(i), o = .3 + r * 60, x = Math.sin(a), z = Math.cos(a);
        m.add(stalk([[x * r, .012, z * r], [x * (r + .006 * o), .028, z * (r + .006 * o)], [x * (r + .012 * o), .040 - r * .5, z * (r + .012 * o)]], [.0030, .0025, .0017], 5), { color: '#a878e0', top: '#ffd9f2', sway: 1.6, dye: 1 });
        m.add(ball(5, 4), { color: '#fff0fb', at: [x * (r + .012 * o), .0405 - r * .5, z * (r + .012 * o)], size: .0028, glow: .7, sway: 1.6 }); }
      return m;
    } },
  };
}

/* ==========================================================================
   Planting, wind, and making way for the snake.
   ========================================================================== */
function createWorldProps({ THREE, parent, mapType, geometry, density = 1, reducedMotion = false, lens = { value: 0 } }) {
  const models = createPropModels(THREE), world = WORLDS[mapType], group = new THREE.Group();
  group.name = 'world-props';
  parent.add(group);
  let seed = 7919 + mapType.length * 101;
  const random = () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = list => list[Math.floor(random() * list.length)];

  /* ---------- Where things may stand ---------- */
  const P = geometry.getAttribute('position'), N = geometry.getAttribute('normal'), UV = geometry.getAttribute('uv'), L = geometry.getAttribute('lift'), I = geometry.index;
  const areas = new Float64Array(I.count / 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  let total = 0;
  for (let i = 0; i < areas.length; i++) {
    a.fromBufferAttribute(P, I.getX(i * 3)); b.fromBufferAttribute(P, I.getX(i * 3 + 1)).sub(a); c.fromBufferAttribute(P, I.getX(i * 3 + 2)).sub(a);
    areas[i] = total += b.cross(c).length() / 2;
  }
  const bothSides = mapType === 'projective' || mapType === 'klein';
  function randomSpot() {
    const target = random() * total;
    let lo = 0, hi = areas.length - 1;
    while (lo < hi) { const mid = lo + hi >> 1; if (areas[mid] < target) lo = mid + 1; else hi = mid; }
    let u = random(), v = random(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const ids = [0, 1, 2].map(k => I.getX(lo * 3 + k)), w = [1 - u - v, u, v];
    const position = new THREE.Vector3(), normal = new THREE.Vector3(), uv = [0, 0], lift = L && new THREE.Vector3();
    ids.forEach((id, k) => { position.addScaledVector(a.fromBufferAttribute(P, id), w[k]); normal.addScaledVector(a.fromBufferAttribute(N, id), w[k]);
      uv[0] += UV.getX(id) * w[k]; uv[1] += UV.getY(id) * w[k]; lift?.addScaledVector(a.fromBufferAttribute(L, id), w[k]); });
    // Keep clear of the strip's rim.
    if (mapType === 'mobius' && Math.abs(uv[1] - .5) > .40) return null;
    normal.normalize(); if (bothSides && random() < .5) normal.negate();
    return { position, normal, uv, lift, land: worldLand(mapType, position) };
  }
  // Sparse points of the surface, to notice another sheet or a tight bend overhead.
  const sheet = [];
  if (mapType !== 'sphere') for (let i = 0; i < P.count; i += Math.max(1, Math.floor(P.count / 2600))) sheet.push(new THREE.Vector3().fromBufferAttribute(P, i));
  function hasHeadroom(spot, tall, room) {
    for (const q of sheet) {
      a.subVectors(q, spot.position);
      const h = a.dot(spot.normal);
      if (h > tall * .3 + .012 && h < tall * 1.25 + .05 && a.lengthSq() - h * h < (room + .06) ** 2) return false;
    }
    return true;
  }
  const grove = p => worldNoise.noise(p.x * 1.9 + 33, p.y * 1.9 + 12, p.z * 1.9 + 51)[0];
  const suits = (spot, on, near) => (on === 'water' ? spot.land < -.075 : on === 'shore' ? spot.land > .002 && spot.land < .034 : on === 'any' ? true : spot.land > .042) &&
    (near !== 'grove' || grove(spot.position) > .55);

  const placed = [];
  const plan = world.props.flatMap(([type, count, rule = {}]) => type === 'roundTree' ? [[type, count, rule], ['blossomTree', Math.round(count * .22), rule]] : [[type, count, rule]])
    .sort((x, y) => (models[y[0]].solo || 0) - (models[x[0]].solo || 0) || models[y[0]].room - models[x[0]].room);
  for (const [type, count, { on = world.glass || mapType === 'projective' ? 'any' : 'land', near } = {}] of plan) {
    const model = models[type], wanted = model.solo ? count : Math.round(count * density);
    for (let made = 0, tries = 0; made < wanted && tries < wanted * 60 + 200; tries++) {
      const spot = randomSpot();
      if (!spot || !suits(spot, on, near)) continue;
      const scale = model.vary[0] + (model.vary[1] - model.vary[0]) * random(), room = model.room * scale;
      if (placed.some(q => q.normal.dot(spot.normal) > 0 && q.position.distanceTo(spot.position) < (q.room + room) * (model.solo && q.solo ? 6 : 1.05))) continue;
      if (!hasHeadroom(spot, model.tall * scale, room)) continue;
      placed.push({ type, ...spot, scale, room, tall: model.tall * scale, solo: model.solo || 0, yaw: random() * Math.PI * 2, tint: model.dye ? pick(model.dye) : '#ffffff', press: 0, speed: 0, goal: 0, wait: random(), shown: 1 });
      made++;
    }
  }

  /* ---------- Drawing them ---------- */
  const time = { value: 0 }, air = { value: new THREE.Color(world.air.color).multiplyScalar(world.air.power * .5) };
  const material = new THREE.MeshStandardMaterial({ name: 'props', color: 0xffffff, vertexColors: true, roughness: .78, metalness: 0 });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uTime: time, uAir: air, uLens: lens });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 trait; attribute float shown; varying float vGlow; uniform float uTime, uLens;')
      .replace('#include <color_vertex>', `vGlow = trait.x; vColor = color;
        #ifdef USE_INSTANCING_COLOR
          vColor *= mix(vec3(1.), instanceColor, trait.z);
        #endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float phase = dot(instanceMatrix[3].xyz, vec3(3.1, 4.7, 2.3));
          transformed.xz += trait.y * vec2(sin(uTime * 1.5 + phase * 2.) + .4 * sin(uTime * 3.7 + phase * 5. + position.y * 20.), cos(uTime * 1.2 + phase * 2.6)) * .085;
          transformed *= 1. - uLens * (1. - shown);
        #endif`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow; uniform vec3 uAir;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor * vGlow;')
      .replace('#include <opaque_fragment>', `outgoingLight += uAir * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.);\n#include <opaque_fragment>`);
  };
  const beam = new THREE.ShaderMaterial({ name: 'beam', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, premultipliedAlpha: true, toneMapped: false,
    vertexShader: 'varying float vFar; void main() { vFar = length(position) / .42; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying float vFar; void main() { gl_FragColor = vec4(1., .82, .45, 1.) * .20 * pow(max(0., 1. - vFar), 1.6); }' });

  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), yaw = new THREE.Quaternion(), size = new THREE.Vector3(), spin = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0), axis = new THREE.Vector3(), tint = new THREE.Color(), seat = new THREE.Vector3();
  const batches = new Map(), parts = [];
  for (const type of new Set(placed.map(q => q.type))) {
    const items = placed.filter(q => q.type === type), mesh = new THREE.InstancedMesh(models[type].make().build(), material, items.length);
    mesh.name = 'prop-' + type; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
    items.forEach((item, i) => { item.mesh = mesh; item.index = i; mesh.setColorAt(i, tint.set(item.tint)); });
    mesh.geometry.setAttribute('shown', new THREE.InstancedBufferAttribute(new Float32Array(items.length).fill(1), 1));
    batches.set(type, mesh); group.add(mesh);
    const { part } = models[type];
    if (part) for (const item of items) {
      const moving = new THREE.Mesh(part.make().build(), part.light ? beam : material);
      moving.matrixAutoUpdate = false; moving.castShadow = !part.light; moving.frustumCulled = false; moving.name = 'part-' + type;
      moving.renderOrder = part.light ? 8 : 0;
      group.add(moving); parts.push({ moving, part, item });
    }
  }
  // Pressed things flatten like rubber and spring back with a small overshoot.
  function pose(item, now) {
    const press = Math.max(-.25, Math.min(1, item.press)), model = models[item.type];
    turn.setFromUnitVectors(UP, item.normal).multiply(yaw.setFromAxisAngle(UP, item.yaw));
    const squash = item.scale * (1 - .92 * press), spread = item.scale * (1 - .52 * press);
    size.set(spread, squash, spread);
    seat.copy(item.position);
    if (model.float && !reducedMotion) { seat.addScaledVector(item.normal, .003 * Math.sin(now * 1.3 + item.wait * 9)); turn.multiply(yaw.setFromAxisAngle(axis.set(0, 0, 1), .10 * Math.sin(now * 1.1 + item.wait * 9))); }
    else seat.addScaledVector(item.normal, -.002);
    return matrix.compose(seat, turn, size);
  }
  for (const item of placed) item.mesh.setMatrixAt(item.index, pose(item, 0));

  const lifted = new THREE.Vector3(), touched = new Set();
  // near: [{ position, reach }] in the world's own coordinates, on their own side.
  // inView: whether the overhead camera should show something standing there.
  function update({ time: now, dt, near = [], inView = null }) {
    time.value = reducedMotion ? 0 : now;
    touched.clear();
    for (const item of placed) {
      const shown = !inView || inView(item) ? 1 : 0;
      if (shown !== item.shown) {
        const flags = item.mesh.geometry.getAttribute('shown');
        flags.setX(item.index, item.shown = shown); flags.needsUpdate = true;
      }
      lifted.copy(item.position).addScaledVector(item.normal, .045);
      let goal = 0;
      for (const o of near) {
        const reach = o.reach + item.room * (item.solo ? .7 : .8), dx = lifted.x - o.position.x, dy = lifted.y - o.position.y, dz = lifted.z - o.position.z, d = dx * dx + dy * dy + dz * dz;
        if (d < reach * reach) { goal = 1; break; }
      }
      item.goal = goal;
      const moving = Math.abs(goal - item.press) > .001 || Math.abs(item.speed) > .001;
      if (moving) {
        const step = Math.min(dt, .033);
        item.speed += ((goal - item.press) * (goal ? 420 : 150) - item.speed * (goal ? 38 : 11)) * step;
        item.press += item.speed * step;
        if (!Number.isFinite(item.press)) { item.press = goal; item.speed = 0; }
      }
      if (moving || models[item.type].float) { item.mesh.setMatrixAt(item.index, pose(item, now)); touched.add(item.mesh); }
    }
    for (const mesh of touched) mesh.instanceMatrix.needsUpdate = true;
    for (const { moving, part, item } of parts) {
      moving.layers.set(item.shown ? 0 : 2);
      moving.matrix.copy(pose(item, now)).multiply(matrix.compose(seat.set(...part.at), spin.setFromAxisAngle(axis.set(...part.spin), reducedMotion ? .4 : now * part.speed), size.set(1, 1, 1)));
    }
  }
  return { group, placed, models, material, update };
}

if (typeof module !== 'undefined') module.exports = { createPropModels, createWorldProps };
