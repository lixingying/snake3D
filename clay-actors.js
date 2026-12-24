/* Snake on Surfaces · Copyright 2026 Xingying Li · Apache-2.0 */
'use strict';

/* ==========================================================================
   A small modelling kit. Each model is one geometry with painted vertices:
   color, plus "trait" = (glow, sway in the wind, takes the plant's own tint).
   Models stand on y = 0 and use the same units as the surfaces.
   ========================================================================== */
function createSculptor(THREE) {
  const cache = new Map(), paintOf = c => { if (c.isColor) return c; if (!cache.has(c)) cache.set(c, new THREE.Color(c)); return cache.get(c); };

  // An icosahedron pushed in and out by noise, with matching normals.
  function lump(detail = 2, amount = .18, frequency = 1.6, seed = 1) {
    const geometry = new THREE.IcosahedronGeometry(1, detail), p = geometry.getAttribute('position'), n = geometry.getAttribute('normal');
    const v = new THREE.Vector3(), g = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      const [value, gx, gy, gz] = worldNoise.noise(v.x * frequency + seed * 7.3, v.y * frequency + seed * 3.1, v.z * frequency + seed * 5.7);
      const r = 1 + amount * (value * 2 - 1);
      g.set(gx, gy, gz).multiplyScalar(2 * amount * frequency); g.addScaledVector(v, -g.dot(v));
      p.setXYZ(i, v.x * r, v.y * r, v.z * r);
      g.multiplyScalar(-1).addScaledVector(v, r).normalize(); n.setXYZ(i, g.x, g.y, g.z);
    }
    return geometry;
  }

  // A tube through points, one radius per point; ribs carve grooves along it.
  function stalk(points, radii, sides = 6, ribs = 0) {
    const path = points.map(p => new THREE.Vector3(...p)), position = [], normal = [], index = [];
    const side = new THREE.Vector3(1, 0, 0), up = new THREE.Vector3(), tangent = new THREE.Vector3(), out = new THREE.Vector3();
    path.forEach((p, i) => {
      tangent.subVectors(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)]).normalize();
      if (Math.abs(side.dot(tangent)) > .95) side.set(0, 0, 1);
      side.addScaledVector(tangent, -side.dot(tangent)).normalize(); up.crossVectors(tangent, side);
      for (let j = 0; j <= sides; j++) {
        const a = j / sides * Math.PI * 2, r = radii[i] * (1 + (ribs ? .16 * Math.cos(ribs * a) : 0));
        out.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
        position.push(p.x + out.x * r, p.y + out.y * r, p.z + out.z * r); normal.push(out.x, out.y, out.z);
      }
    });
    const row = sides + 1;
    for (let i = 0; i < path.length - 1; i++) for (let j = 0; j < sides; j++) {
      const a = i * row + j, b = a + row;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); geometry.setIndex(index);
    return geometry;
  }

  // A leaf that leaves the origin along +z, rises and then droops. Both faces
  // are lit from above, so thin leaves never turn black from behind.
  function blade(length, width, { rise = .6, droop = .8, steps = 4, fold = .2, wave = 0 } = {}) {
    const position = [], normal = [], rows = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, w = width * Math.sin(Math.PI * Math.min(1, .16 + .84 * t)) ** .8 * (i === steps ? 0 : 1);
      const x = wave * Math.sin(t * 7), y = length * (rise * t - droop * t * t), z = length * t * (1 - .15 * t);
      rows.push([[x - w / 2, y - fold * w, z], [x, y, z], [x + w / 2, y - fold * w, z]]);
    }
    const face = (a, b, c) => { for (const p of [a, b, c, a, c, b]) { position.push(...p); normal.push(p[0] * 3, 1, -.2); } };
    for (let i = 0; i < steps; i++) for (const k of [0, 1]) {
      const [a, b] = [rows[i][k], rows[i][k + 1]], [c, d] = [rows[i + 1][k], rows[i + 1][k + 1]];
      face(a, b, d); if (i < steps - 1) face(a, d, c);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    return geometry;
  }

  // A gabled roof, or any wedge.
  function wedge(width, height, length) {
    const w = width / 2, l = length / 2;
    const A = [-w, 0, -l], B = [w, 0, -l], C = [0, height, -l], D = [-w, 0, l], E = [w, 0, l], F = [0, height, l];
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([A, C, B, D, E, F, A, D, F, A, F, C, B, C, F, B, F, E, A, B, E, A, E, D].flat(), 3));
    geometry.computeVertexNormals();
    return geometry;
  }

  // Half a scallop: a ribbed fan, humped, opening from its hinge along +z.
  function scallop(radius, height, ribs = 7) {
    const across = ribs * 4, along = 6, position = [], index = [];
    for (let i = 0; i <= along; i++) for (let j = 0; j <= across; j++) {
      const t = i / along, a = (j / across - .5) * 2.35, r = radius * t * (1 - .035 * (1 + Math.cos(j / across * ribs * Math.PI * 2 + Math.PI)));
      position.push(Math.sin(a) * r * .94, height * Math.sin(Math.PI * Math.min(1, .12 + .88 * t)) ** .7 * (1 - .28 * a * a) * (1 + .10 * Math.cos(j / across * ribs * Math.PI * 2 + Math.PI)), Math.cos(a) * r);
      if (i < along && j < across) { const k = i * (across + 1) + j; index.push(k, k + across + 1, k + 1, k + 1, k + across + 1, k + across + 2); }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); geometry.setIndex(index); geometry.computeVertexNormals();
    return geometry;
  }

  const ball = (w = 10, h = 7) => new THREE.SphereGeometry(1, w, h);
  const drum = (top, bottom, height, sides = 10) => new THREE.CylinderGeometry(top, bottom, height, sides).translate(0, height / 2, 0);
  const cone = (radius, height, sides = 9) => new THREE.ConeGeometry(radius, height, sides).translate(0, height / 2, 0);
  const box = (x, y, z) => new THREE.BoxGeometry(x, y, z).translate(0, y / 2, 0);
  const ring = (radius, tube, sides = 14) => new THREE.TorusGeometry(radius, tube, 5, sides).rotateX(Math.PI / 2);
  function shard(radius, height, sides = 6) {
    const body = new THREE.CylinderGeometry(radius * .92, radius * .72, height * .72, sides, 1, true).translate(0, height * .36, 0);
    const tip = new THREE.ConeGeometry(radius * .92, height * .28, sides, 1, true).translate(0, height * .86, 0);
    return [body, tip];
  }

  function sculpt() {
    const position = [], normal = [], tint = [], trait = [];
    const matrix = new THREE.Matrix4(), straight = new THREE.Matrix3(), v = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color();
    const model = {
      add(shapes, { color = '#ffffff', top = null, at = [0, 0, 0], turn = [0, 0, 0], size = 1, glow = 0, glowTop = null, sway = 0, dye = 0, flat = false, paint = null } = {}) {
        const base = position.length, scale = Array.isArray(size) ? new THREE.Vector3(...size) : new THREE.Vector3(size, size, size);
        matrix.compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), scale); straight.getNormalMatrix(matrix);
        let low = Infinity, high = -Infinity;
        for (const shape of [shapes].flat()) {
          const geometry = shape.index ? shape.toNonIndexed() : shape.clone();
          if (flat) { geometry.deleteAttribute('normal'); geometry.computeVertexNormals(); }
          const p = geometry.getAttribute('position'), m = geometry.getAttribute('normal');
          for (let i = 0; i < p.count; i++) {
            v.fromBufferAttribute(p, i).applyMatrix4(matrix); n.fromBufferAttribute(m, i).applyMatrix3(straight).normalize();
            position.push(v.x, v.y, v.z); normal.push(n.x, n.y, n.z); low = Math.min(low, v.y); high = Math.max(high, v.y);
          }
        }
        // One gradient for the whole call. Painted flat faces get one colour each.
        for (let i = base; i < position.length; i += 3) {
          const t = Math.max(0, Math.min(1, (position[i + 1] - low) / Math.max(1e-6, high - low)));
          if (paint) {
            const f = base + Math.floor((i - base) / 9) * 9, at3 = k => flat ? (position[f + k] + position[f + 3 + k] + position[f + 6 + k]) / 3 : position[i + k];
            c.copy(paintOf(paint(at3(0), at3(1), at3(2), normal[i + 1])));
          } else { c.copy(paintOf(color)); if (top) c.lerp(paintOf(top), t); }
          tint.push(c.r, c.g, c.b);
          trait.push(glowTop === null ? glow : glow + (glowTop - glow) * t, sway * Math.max(0, position[i + 1]), dye);
        }
        return model;
      },
      build() {
        const geometry = new THREE.BufferGeometry();
        for (const [name, data] of [['position', position], ['normal', normal], ['color', tint], ['trait', trait]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(data, 3));
        geometry.computeBoundingSphere();
        return geometry;
      },
    };
    return model;
  }
  return { sculpt, lump, stalk, blade, wedge, scallop, ball, drum, cone, box, ring, shard };
}

/* ==========================================================================
   Food. Each kind keeps its colour and has a silhouette of its own.
   Models stand on y = 0, in the units of the surfaces.
   ========================================================================== */
const FOOD_TINT = { grow: '#ffc53a', slow: '#7fd4ff', shrink: '#ff5a78', speedUp: '#a6ee3c' };

function createFoodModels(THREE) {
  const { sculpt, stalk, blade, ball, cone, box } = createSculptor(THREE);
  // A ball pushed into another shape, with its shading rebuilt.
  function shaped(change, w = 26, h = 18) {
    const geometry = new THREE.SphereGeometry(1, w, h), p = geometry.getAttribute('position'), v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { change(v.fromBufferAttribute(p, i)); p.setXYZ(i, v.x, v.y, v.z); }
    geometry.computeVertexNormals();
    return geometry;
  }
  const soften = (x, power) => Math.sign(x) * Math.abs(x) ** power;
  return {
    grow() {
      const apple = shaped(v => {
        const r = Math.hypot(v.x, v.z), y = v.y;
        const wide = 1 + .13 * y; v.x *= wide; v.z *= wide;
        v.y = y * .90 - .40 * Math.exp(-((r / .30) ** 2)) * (y > 0 ? 1 : -.45);
      });
      return sculpt().add(apple, { color: '#ff9d1c', top: '#ffdf5e', at: [0, .048, 0], size: .052, glow: .10 })
        .add(stalk([[0, .068, 0], [.003, .088, 0], [.010, .108, 0]], [.0046, .0040, .0048], 7), { color: '#7a5231', top: '#a9774a' })
        .add(blade(.052, .030, { rise: .75, droop: .72, steps: 5, fold: .28 }), { color: '#49b35e', top: '#9fe37a', at: [.006, .096, 0], turn: [0, 1.15, 0] });
    },
    slow() {
      const ice = shaped(v => {
        const groove = 1 - .20 * Math.exp(-(((Math.abs(v.x) - .36) / .12) ** 2)) * Math.max(0, 1 - Math.abs(v.y) ** 3);
        v.set(soften(v.x, .55), soften(v.y, v.y > 0 ? .72 : .42), soften(v.z, .5) * groove);
      }, 32, 22);
      const icing = shaped(v => {
        const edge = .16 + .15 * Math.sin(Math.atan2(v.z * .5, v.x) * 4 + .6);
        const under = v.y < edge;
        v.set(soften(v.x, .55), soften(v.y, .72), soften(v.z, .5));
        if (under) { v.x *= .93; v.z *= .90; v.y = edge; }
      }, 40, 26);
      return sculpt().add(ice, { color: '#38a3ee', top: '#8fdcff', at: [0, .076, 0], size: [.037, .049, .021], glow: .12 })
        .add(icing, { color: '#dff6ff', top: '#ffffff', at: [0, .077, 0], size: [.0405, .0515, .0245], glow: .10 })
        .add(box(.017, .044, .009), { color: '#d9a566', top: '#f3cf99', at: [0, -.012, 0] });
    },
    shrink() {
      const cap = shaped(v => { const r = Math.hypot(v.x, v.z); v.y = v.y > 0 ? v.y * (.86 + .10 * (1 - r)) : v.y * .16 - .02 * r; });
      const model = sculpt().add(stalk([[0, 0, 0], [0, .012, 0], [0, .036, 0], [0, .062, 0]], [.021, .023, .017, .016], 14), { color: '#ffe3bf', top: '#fff8ea' })
        .add(cap, { paint: (x, y, z, up) => up < -.2 ? '#ffe7cd' : y > .080 ? '#ff6d84' : '#ea3558', at: [0, .056, 0], size: [.059, .054, .059], glow: .08 });
      const dot = (tilt, turn, size) => {
        const n = new THREE.Vector3(Math.sin(tilt) * Math.sin(turn), Math.cos(tilt), Math.sin(tilt) * Math.cos(turn));
        model.add(ball(16, 9), { color: '#fffaf2', at: [n.x * .057, .056 + n.y * .049, n.z * .057], turn: [Math.cos(turn) * tilt, 0, -Math.sin(turn) * tilt], size: [size, size * .32, size], glow: .12 });
      };
      dot(.10, 0, .0135);
      for (let i = 0; i < 5; i++) dot(.86, i * Math.PI * 2 / 5 + .3, .0110);
      for (let i = 0; i < 5; i++) dot(1.32, i * Math.PI * 2 / 5 + .95, .0065);
      return model;
    },
    speedUp() {
      const points = [], radii = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14, a = -.5 + 1.75 * t;
        points.push([-.050 + .104 * t, .082 - .066 * Math.sin(a * .9 + .32) * t ** .8, .012 * Math.sin(t * 5)]);
        radii.push(.0235 * (1 - t ** 2.1) ** .8 * (.80 + .20 * Math.min(1, t * 6)) + .0006);
      }
      return sculpt().add(stalk(points, radii, 14), { color: '#4fae2c', top: '#c9f74e', glow: .16 })
        .add(ball(12, 8), { color: '#2e7a3c', top: '#58a84a', at: [-.052, .082, 0], size: [.012, .021, .021] })
        .add(stalk([[-.056, .083, 0], [-.074, .090, 0], [-.084, .104, .004]], [.0062, .0045, .0052], 7), { color: '#2e7a3c', top: '#74bf57' });
    },
  };
}

/* ==========================================================================
   The snake and what it eats. Presentation only: this reads the game's state
   and never advances or changes it.
   ========================================================================== */
// inView tells whether the overhead camera should show what is at a place, and
// lens is 1 while it takes its picture (see world-chart.js).
function createClayActors({ THREE, parent, getState, frameAt, burst = () => {}, ground = true, slither = 1, lens = { value: 0 }, inView = () => true }) {
  const group = new THREE.Group();
  group.name = 'clay-actors';
  parent.add(group);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const { sculpt, ball, stalk } = createSculptor(THREE);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const shared = { uTime: { value: 0 }, uWin: { value: 0 }, uLength: { value: 4 }, uFlash: { value: new THREE.Vector4(1, 1, 1, 0) }, uLens: lens };

  /* ---------- Materials ---------- */
  // Whatever is drawn here marks the stencil, so the outline of a hidden snake
  // is only added where the snake itself is not already on screen.
  const seen = { stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp };
  const glowing = (shader, colour) => {
    Object.assign(shader.uniforms, shared);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime, uWin, uLength; uniform vec4 uFlash; varying vec3 vSkin;')
      .replace('#include <color_fragment>', colour)
      .replace('#include <emissivemap_fragment>', `
        float rimLight = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.5);
        totalEmissiveRadiance += diffuseColor.rgb * (.05 + .22 * rimLight) + uFlash.rgb * uFlash.a * (.30 + .70 * rimLight);
        float wave = pow(.5 + .5 * sin(vSkin.x * 1.7 - uTime * 7.), 5.);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .62, .10), uWin * .55);
        totalEmissiveRadiance += uWin * vec3(1., .62, .18) * (.16 + .85 * wave + .3 * rimLight);`);
  };
  const skin = new THREE.MeshStandardMaterial({ name: 'snake-skin', color: 0xffffff, roughness: .40, ...seen });
  skin.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 skin; varying vec3 vSkin; uniform float uLens;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkin = skin; transformed -= objectNormal * uLens * (1. - skin.z);');
    // One saddle per segment, so the length can be counted on the snake's back.
    glowing(shader, `
      float along = abs(fract(vSkin.x) - .5), across = abs(vSkin.y);
      vec3 back = mix(vec3(1., .235, .075), vec3(1., .400, .070), smoothstep(0., 1., vSkin.x / uLength));
      float saddle = pow(along / .43, 1.55) + pow(across / .375, 1.55), aa = max(fwidth(saddle), .002) * .75;
      vec3 coat = mix(vec3(1., .745, .400), back, smoothstep(1.42 - aa, 1.42 + aa, saddle));
      coat = mix(vec3(.565, .040, .035), coat, smoothstep(.98 - aa, .98 + aa, saddle));
      coat = mix(vec3(.800, .085, .045), coat, smoothstep(.34 - aa, .34 + aa, saddle));
      // Spots on the flanks where two saddles meet.
      float spot = length(vec2((.5 - along) / .125, (across - .455) / .092)), sa = max(fwidth(spot), .002);
      coat = mix(vec3(.565, .040, .035), coat, smoothstep(1. - sa, 1. + sa, spot));
      float belly = smoothstep(.605, .650, across), plate = abs(fract(vSkin.x * 5.) - .5);
      coat = mix(coat, vec3(1., .815, .560) * (1. - .16 * smoothstep(.40, .48, plate) * belly), belly);
      diffuseColor.rgb = coat;`);
  };
  const headMaterial = new THREE.MeshStandardMaterial({ name: 'snake-head', color: 0xffffff, vertexColors: true, roughness: .38, ...seen });
  headMaterial.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 trait; varying vec3 vSkin; varying vec4 vSkull;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkin = vec3(-position.z * .3, 0., 0.); vSkull = vec4(position, trait.z);');
    // A crown that continues the pattern of the back, on the skull only.
    glowing(shader, `
      #include <color_fragment>
      if (vSkull.w > .5 && vSkull.y > .25) {
        float crown = pow(abs(vSkull.z + .30) / .60, 1.55) + pow(abs(vSkull.x) / .50, 1.55), ca = max(fwidth(crown), .002) * .75;
        diffuseColor.rgb = mix(vec3(1., .745, .400), diffuseColor.rgb, smoothstep(1.42 - ca, 1.42 + ca, crown));
        diffuseColor.rgb = mix(vec3(.565, .040, .035), diffuseColor.rgb, smoothstep(.98 - ca, .98 + ca, crown));
        diffuseColor.rgb = mix(vec3(.800, .085, .045), diffuseColor.rgb, smoothstep(.34 - ca, .34 + ca, crown));
      }`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vSkull;');
  };
  const look = { value: new THREE.Vector3(0, .74, .66) };
  const eyeMaterial = new THREE.MeshStandardMaterial({ name: 'snake-eyes', color: 0xffffff, roughness: .10, ...seen });
  eyeMaterial.onBeforeCompile = shader => {
    shader.uniforms.uLook = look;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 orb; varying vec4 vOrb;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOrb = orb;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vOrb; uniform vec3 uLook;')
      .replace('#include <color_fragment>', `
        vec3 orb = normalize(vOrb.xyz), gaze = normalize(uLook + vec3(vOrb.w * .22, 0., 0.));
        float off = acos(clamp(dot(orb, gaze), -1., 1.)), ea = max(fwidth(off), .004);
        float iris = 1. - smoothstep(.86 - ea, .86 + ea, off), pupil = 1. - smoothstep(.66 - ea, .66 + ea, off);
        diffuseColor.rgb = mix(vec3(1., .985, .95), mix(vec3(.30, .085, .045), vec3(.012, .016, .040), pupil), iris);`)
      .replace('#include <emissivemap_fragment>', `
        vec3 across = normalize(cross(vec3(0., 1., 0.), gaze)), over = cross(gaze, across);
        float glint = 1. - smoothstep(.20 - ea, .20 + ea, distance(orb, normalize(gaze + over * .42 + across * .30)));
        glint = max(glint, .75 * (1. - smoothstep(.095 - ea, .095 + ea, distance(orb, normalize(gaze - over * .34 - across * .30)))));
        diffuseColor.rgb *= 1. - glint; totalEmissiveRadiance += vec3(glint) + diffuseColor.rgb * .10;`);
  };
  const xray = new THREE.ShaderMaterial({ name: 'snake-xray', transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth, toneMapped: false,
    ...seen, stencilFunc: THREE.NotEqualStencilFunc,
    vertexShader: 'varying vec3 vN, vV; void main() { vec4 m = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -m.xyz; gl_Position = projectionMatrix * m; }',
    fragmentShader: `varying vec3 vN, vV; void main() { float edge = 1. - abs(dot(normalize(vN), normalize(vV)));
      gl_FragColor = mix(vec4(1., .58, .27, .60), vec4(.42, .06, .05, .82), smoothstep(.60, .90, edge)); }` });

  /* ---------- Head: skull, jaw, eyes, lids and tongue, in units of the body's radius ---------- */
  // Lofts a closed skin over stations [z, half width, height above, depth below].
  function loft(stations, along = 26, around = 30, roundness = 2.25) {
    const position = [], index = [], row = around + 1;
    const value = (k, t) => {
      const x = t * (stations.length - 1), i = Math.min(stations.length - 2, Math.floor(x)), f = x - i;
      const at = j => stations[clamp(j, 0, stations.length - 1)][k], [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3);
    };
    for (let i = 0; i <= along; i++) for (let j = 0; j <= around; j++) {
      const t = i / along, a = j / around * Math.PI * 2 - Math.PI / 2, c = Math.cos(a), s = Math.sin(a), e = 2 / roundness;
      const end = i === 0 || i === along ? 0 : 1;
      position.push(end * Math.max(0, value(1, t)) * Math.sign(c) * Math.abs(c) ** e,
        end * Math.max(0, value(s > 0 ? 2 : 3, t)) * Math.sign(s) * Math.abs(s) ** e, value(0, t));
      if (i < along && j < around) { const k = i * row + j; index.push(k, k + 1, k + row, k + 1, k + row + 1, k + row); }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); geometry.setIndex(index); geometry.computeVertexNormals();
    return geometry;
  }
  const tone = hex => new THREE.Color(hex), coral = tone('#ff8451'), light = tone('#ffb07a'), dark = tone('#c5352c'), cream = tone('#ffe3b4'), blush = tone('#ff6f73'), gum = tone('#7c1f33');
  const mixed = new THREE.Color();
  const skull = loft([[-1.15, .20, .20, .20], [-1.05, .84, .78, .60], [-.60, 1.20, 1.04, .72], [0, 1.52, 1.16, .60], [.50, 1.52, 1.06, .26], [1.02, 1.32, .84, .15], [1.44, 1.04, .62, .12], [1.74, .64, .40, .10], [1.86, .24, .16, .05]]);
  const skullPaint = (x, y, z, up) => {
    if (up < -.35 && z > .12) return gum;
    mixed.copy(coral).lerp(light, smooth((z - .75) / .8) * .55);
    const cheek = Math.hypot((Math.abs(x) - 1.38) * .9, y - .06, (z - .70) * 1.05);
    return mixed.lerp(blush, .85 * (1 - smooth(cheek / .40)));
  };
  const skullModel = sculpt().add(skull, { paint: skullPaint, dye: 1 });
  for (const side of [-1, 1]) skullModel.add(ball(10, 7), { color: '#7a2320', at: [side * .27, .45, 1.60], turn: [.7, 0, 0], size: [.062, .05, .085] });
  const jawModel = sculpt().add(loft([[-.55, .30, .02, .10], [-.25, .92, .04, .30], [.30, 1.28, .09, .48], [.90, 1.18, .10, .42], [1.34, .90, .09, .30], [1.63, .52, .07, .17], [1.73, .18, .03, .05]]),
    { paint: (x, y, z, up) => up > .55 && Math.abs(x) < 1.14 - .44 * Math.max(0, z - .4) && z < 1.55 ? gum : mixed.copy(cream).lerp(blush, .12) });
  const EYE = { x: .77, y: .80, z: .52, r: .61 };
  function eyeball(side) {
    const geometry = new THREE.SphereGeometry(1, 28, 20), p = geometry.getAttribute('position'), orb = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) orb.set([p.getX(i), p.getY(i), p.getZ(i), side], i * 4);
    geometry.setAttribute('orb', new THREE.BufferAttribute(orb, 4));
    return geometry;
  }
  const eyelids = sculpt();
  for (const side of [-1, 1]) eyelids.add(new THREE.SphereGeometry(1, 22, 9, 0, Math.PI * 2, 0, Math.PI * .5), { paint: (x, y) => mixed.copy(coral).lerp(dark, .30 * (1 - smooth(y / .30))), at: [side * EYE.x, 0, 0], size: EYE.r * 1.075 });
  const tongueModel = sculpt().add(stalk([[0, 0, 0], [0, .02, .5], [0, .05, .8]], [.085, .075, .06], 6), { color: '#d7263d' });
  for (const side of [-1, 1]) tongueModel.add(stalk([[0, .05, .78], [side * .10, .10, 1.00], [side * .22, .18, 1.14]], [.055, .040, .010], 5), { color: '#d7263d' });

  const head = new THREE.Group(), face = new THREE.Group();
  head.name = 'snake-head';
  head.add(face); group.add(head);
  function part(geometry, material, owner = face, shadow = true) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = shadow; mesh.renderOrder = 1; mesh.frustumCulled = false; owner.add(mesh);
    return mesh;
  }
  const hidden = (geometry, owner) => { const mesh = part(geometry, xray, owner, false); mesh.renderOrder = 5; mesh.layers.set(2); return mesh; };
  const skullGeometry = skullModel.build(), jawGeometry = jawModel.build();
  part(skullGeometry, headMaterial); hidden(skullGeometry, face);
  const jaw = new THREE.Group(); jaw.position.set(0, -.10, 0); face.add(jaw);
  part(jawGeometry, headMaterial, jaw); hidden(jawGeometry, jaw);
  for (const side of [-1, 1]) { const eye = part(eyeball(side), eyeMaterial); eye.scale.setScalar(EYE.r); eye.position.set(side * EYE.x, EYE.y, EYE.z); }
  const lids = part(eyelids.build(), headMaterial, face, false); lids.position.set(0, EYE.y, EYE.z);
  const tongue = part(tongueModel.build(), headMaterial, face, false); tongue.position.set(0, -.10, 1.28);

  /* ---------- Body: one skin over the trail ---------- */
  const SIDES = 26, RING = .016, DEPTH = .80, SHADE = [-1, -.62, 0, .62, 1];
  const wheel = Array.from({ length: SIDES + 1 }, (_, j) => {
    const a = j / SIDES * Math.PI * 2 - Math.PI / 2, x = Math.cos(a), y = Math.sin(a);
    return { x, y: y * (y > 0 ? 1.02 : DEPTH), angle: j === 0 ? 1 : j === SIDES ? -1 : Math.atan2(x, y) / Math.PI };
  });
  const body = part(new THREE.BufferGeometry(), skin, group), bodyHidden = hidden(body.geometry, group);
  body.name = 'snake-body'; bodyHidden.name = 'snake-body-hidden';
  const shade = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ name: 'snake-shade', transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -10, uniforms: { uLens: lens },
    vertexShader: 'attribute vec2 shade; uniform float uLens; varying float vShade; void main() { vShade = shade.x * mix(1., shade.y, uLens); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying float vShade; void main() { gl_FragColor = vec4(.02, .03, .10, .42 * vShade * vShade); }' }));
  shade.name = 'snake-shade'; shade.frustumCulled = false; shade.renderOrder = 2; shade.visible = ground; group.add(shade);
  let capacity = 0;
  function strip(geometry, columns, attributes) {
    geometry.dispose();
    for (const [name, size] of attributes) geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(capacity * columns * size), size).setUsage(THREE.DynamicDrawUsage));
    const index = [];
    for (let i = 0; i + 1 < capacity; i++) for (let j = 0; j + 1 < columns; j++) { const k = i * columns + j; index.push(k, k + 1, k + columns, k + 1, k + columns + 1, k + columns); }
    geometry.setIndex(index);
  }
  function ensureCapacity(count) {
    if (count <= capacity) return;
    capacity = Math.max(128, 2 ** Math.ceil(Math.log2(count)));
    strip(body.geometry, SIDES + 1, [['position', 3], ['normal', 3], ['skin', 3]]);
    strip(shade.geometry, SHADE.length, [['position', 3], ['shade', 2]]);
  }

  // Trail points never change once recorded, so each needs its pose only once.
  const poses = new WeakMap();
  function poseOf(point) {
    let pose = poses.get(point);
    if (!pose) {
      const { position, normal, forward } = frameAt(point), up = normal.clone().normalize();
      const ahead = forward.clone().addScaledVector(up, -forward.dot(up)).normalize();
      poses.set(point, pose = { position, up, ahead, right: new THREE.Vector3().crossVectors(up, ahead).normalize() });
    }
    return pose;
  }
  function passageScale(passages, s) {
    for (const passage of passages) {
      const t = Math.abs(s - passage.s) / (passage.length * .5);
      if (t < 1) return .08 + .92 * t * t * (3 - 2 * t);
    }
    return 1;
  }

  let clock = 0, lastTime = null, bulges = [], flash = null, biteAt = -9, blinkAt = 2, tongueAt = 4, open = 0, lid = 0, yaw = 0, wonAt = null, sparkleAt = 0;
  let lastFoods = [], lastHead = null, lastSpine = [], lastTail = null;
  const gaze = new THREE.Vector3(0, .74, .66), towards = new THREE.Vector3(), centre = new THREE.Vector3(), previousAhead = new THREE.Vector3(), basis = new THREE.Matrix4(), inverse = new THREE.Quaternion();

  function drawBody(state) {
    const { trail, passages, radius } = state, front = state.head.s, tail = trail[0].s, total = Math.max(1e-6, front - tail);
    const rings = [];
    let slot = null, next = 0;
    const crossings = passages.filter(p => p.s > tail && p.s < front).sort((a, b) => a.s - b.s);
    for (const point of trail) {
      while (next < crossings.length && crossings[next].s < point.s) {
        // The skin closes to a point on either side of a portal.
        for (const end of [crossings[next].from, crossings[next].to]) rings.push({ s: crossings[next].s, point: end, pose: poseOf(end), r: 0 });
        next++; slot = null;
      }
      const here = Math.floor(point.s / RING);
      if (here === slot && point !== state.head) continue;
      slot = here; rings.push({ s: point.s, point, pose: poseOf(point), r: null });
    }
    ensureCapacity(rings.length);
    const taper = Math.min(.36, total * .55);
    for (const ring of rings) {
      if (ring.r !== null) continue;
      const d = front - ring.s, x = ring.s - tail;
      // Two meals at once do not make the body twice as wide.
      let swell = 0;
      for (const bulge of bulges) swell = Math.max(swell, bulge.size * Math.exp(-(((d - bulge.at) / .055) ** 2)));
      const slim = radius * (1 - (1 - Math.min(1, x / taper)) ** 1.75) ** .92 * (.84 + .16 * smooth(d / .16));
      ring.r = slim * (1 + swell * smooth(x / .12)) * passageScale(passages, ring.s);
    }
    // Where it goes out of the overhead picture, the body closes to a point too.
    for (const ring of rings) ring.shown = inView(ring.point, ring.pose) ? 1 : 0;
    for (const list of [rings, rings.slice().reverse()]) {
      let gone = null;
      for (const ring of list) {
        gone = ring.r === 0 ? null : ring.shown ? gone : ring.s;
        if (gone !== null) ring.shown *= smooth(Math.abs(ring.s - gone) / .16);
      }
    }
    const P = body.geometry.getAttribute('position'), N = body.geometry.getAttribute('normal'), S = body.geometry.getAttribute('skin');
    const Q = shade.geometry.getAttribute('position'), H = shade.geometry.getAttribute('shade');
    lastSpine = [];
    rings.forEach((ring, i) => {
      const { position, up, ahead, right } = ring.pose, { r, s, shown } = ring, d = front - s, x = s - tail;
      // The body follows its own track, as a real snake does; the head stays exact.
      const sway = reducedMotion ? 0 : slither * radius * .20 * smooth((d - .10) / .45) * smooth(x / .30) * Math.sin(s * 13.5) * (r / radius);
      const before = rings[Math.max(0, i - 1)], after = rings[Math.min(rings.length - 1, i + 1)], size = Math.max(r, 1e-4), slope = clamp((after.r - before.r) / Math.max(1e-4, after.s - before.s), -2.5, 2.5);
      centre.copy(position).addScaledVector(up, r * DEPTH).addScaledVector(right, sway);
      for (let j = 0; j <= SIDES; j++) {
        const k = i * (SIDES + 1) + j, { x: a, y: b, angle } = wheel[j];
        P.setXYZ(k, centre.x + (right.x * a + up.x * b) * r, centre.y + (right.y * a + up.y * b) * r, centre.z + (right.z * a + up.z * b) * r);
        // As long as the skin is away from the middle, so that it can be drawn in.
        N.setXYZ(k, (right.x * a + up.x * b - ahead.x * slope) * size, (right.y * a + up.y * b - ahead.y * slope) * size, (right.z * a + up.z * b - ahead.z * slope) * size);
        S.setXYZ(k, d / state.segmentLength, angle, shown);
      }
      SHADE.forEach((side, j) => {
        const k = i * SHADE.length + j, off = side * (r * 1.75 + .010 * Math.min(1, r / radius)) + sway;
        Q.setXYZ(k, position.x + right.x * off + up.x * .003, position.y + right.y * off + up.y * .003, position.z + right.z * off + up.z * .003);
        H.setXY(k, (1 - Math.abs(side)) * Math.min(1, r / radius) * smooth(x / .05) * (.4 + .6 * smooth(d / .05)), shown);
      });
      lastSpine.push({ s, position: position.clone().addScaledVector(up, r), up });
    });
    for (const attribute of [P, N, S, Q, H]) attribute.needsUpdate = true;
    body.geometry.setDrawRange(0, Math.max(0, rings.length - 1) * SIDES * 6);
    shade.geometry.setDrawRange(0, Math.max(0, rings.length - 1) * (SHADE.length - 1) * 6);
    shared.uLength.value = Math.max(4, total / state.segmentLength);
  }

  function drawHead(state, dt) {
    const pose = poseOf(state.head), scale = passageScale(state.passages, state.head.s);
    const bite = reducedMotion ? 0 : Math.max(0, 1 - (clock - biteAt) / .24);
    head.position.copy(pose.position).addScaledVector(pose.up, state.radius * DEPTH * scale);
    head.quaternion.setFromRotationMatrix(basis.makeBasis(pose.right, pose.up, pose.ahead));
    head.scale.setScalar(state.radius * scale);
    face.scale.set(1 + .13 * bite, 1 + .10 * bite, 1 - .06 * bite);
    // Lean a little into turns.
    const turning = dt > 0 ? clamp(previousAhead.dot(pose.right) / dt, -4, 4) : 0;
    previousAhead.copy(pose.ahead);
    yaw += (clamp(-turning * .05, -.20, .20) - yaw) * Math.min(1, dt * 9);
    face.rotation.set(reducedMotion ? 0 : -.04, reducedMotion ? 0 : yaw, 0);

    // Look at the nearest food; open wide when it is right in front.
    let nearest = .62, wanted = state.appetite || 0;
    towards.set(yaw * 1.6, .74, .66); inverse.copy(head.quaternion).invert();
    for (const food of state.foods) {
      const spot = poseOf(food);
      centre.copy(spot.position).addScaledVector(spot.up, .05).sub(head.position);
      const distance = centre.length();
      if (distance > nearest || spot.up.dot(pose.up) < 0) continue;
      nearest = distance; centre.applyQuaternion(inverse).normalize();
      if (centre.z > -.2) towards.set(centre.x * .85, .62, Math.max(.3, centre.z * .8));
      wanted = centre.z > .55 ? smooth((.30 - distance) / .17) : 0;
    }
    const chew = clock - biteAt < .55 ? .5 + .5 * Math.sin((clock - biteAt) * 26) : 0;
    const won = !state.running && state.lastClosure?.nontrivial;
    open += ((won ? .55 : Math.max(wanted, chew * .5)) - open) * Math.min(1, dt * 20);
    jaw.rotation.x = .52 * open;
    gaze.lerp(towards.normalize(), Math.min(1, dt * 8)); look.value.copy(gaze);

    if (clock > blinkAt + .16) blinkAt = clock + 2.2 + 3 * ((clock * 7.13) % 1);
    const blink = reducedMotion ? 0 : Math.max(0, 1 - Math.abs(clock - blinkAt - .08) / .08);
    lid += (Math.max(blink, won ? .92 : 0, clock - biteAt < .5 && clock > .5 ? .62 : 0) - lid) * Math.min(1, dt * 34);
    lids.rotation.x = -1.98 + 2.72 * lid;
    if (clock > tongueAt + .55) tongueAt = clock + 2.6 + 3.5 * ((clock * 3.77) % 1);
    const flick = reducedMotion || won || open > .2 ? 0 : clamp(1 - Math.abs(clock - tongueAt - .27) / .27, 0, 1);
    tongue.visible = flick > .01; tongue.scale.set(1, 1, Math.max(.01, Math.sqrt(flick)));
    tongue.rotation.set(-.10 + .16 * Math.sin(clock * 38), 0, 0);
  }

  /* ---------- Food ---------- */
  const models = createFoodModels(THREE), foodGeometry = {};
  const foodMaterial = new THREE.MeshStandardMaterial({ name: 'food', color: 0xffffff, vertexColors: true, roughness: .26, ...seen });
  foodMaterial.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 trait; varying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = trait.x;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor * (vGlow + .55 * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.5));');
  };
  // A ring of light on the ground and a faint beam, to be found from afar.
  const beaconGeometry = new THREE.BufferGeometry();
  beaconGeometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1, -1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  beaconGeometry.setAttribute('kind', new THREE.Float32BufferAttribute([0, 0, 0, 0, 1, 1, 1, 1], 1));
  beaconGeometry.setIndex([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7]);
  const beaconMaterial = tint => new THREE.ShaderMaterial({ name: 'beacon', transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -12, uniforms: { uTint: { value: tint }, uLife: { value: 1 }, uTime: shared.uTime },
    vertexShader: `attribute float kind; varying vec3 vAt; varying float vKind; void main() {
      vAt = position; vKind = kind; vec4 m;
      if (kind < .5) m = modelViewMatrix * vec4(position * vec3(.118, 1., .118) + vec3(0., .004, 0.), 1.);
      else { vec3 up = normalize((modelViewMatrix * vec4(0., 1., 0., 0.)).xyz), side = normalize(cross(up, vec3(0., 0., 1.)) + vec3(1e-4, 0., 0.));
        m = modelViewMatrix * vec4(0., 0., 0., 1.); m.xyz += side * position.x * .055 + up * position.y * .36; }
      gl_Position = projectionMatrix * m; }`,
    fragmentShader: `varying vec3 vAt; varying float vKind; uniform vec3 uTint; uniform float uLife, uTime; void main() {
      float a;
      if (vKind < .5) { float d = length(vAt.xz), w = fwidth(d) * 1.2, pulse = fract(uTime * .45);
        float spin = fract(atan(vAt.x, -vAt.z) / 6.2831853 + 1.);
        float ring = 1. - smoothstep(.030, .030 + w, abs(d - .72));
        a = ring * (spin < uLife ? .95 : .22) + .34 * exp(-d * d * 4.) * smoothstep(1., .6, d) + .35 * (1. - pulse) * (1. - smoothstep(.02, .06, abs(d - .72 - .26 * pulse)));
      } else a = .46 * smoothstep(0., .16, vAt.y) * pow(1. - vAt.y, 1.7) * exp(-vAt.x * vAt.x * 5.) * smoothstep(1., .7, abs(vAt.x));
      gl_FragColor = vec4(mix(uTint, vec3(1.), vKind < .5 ? .25 : .45), a);
      #include <colorspace_fragment>
    }` });
  const pool = [];
  function makeFruit() {
    const root = new THREE.Group(), model = new THREE.Mesh(new THREE.BufferGeometry(), foodMaterial);
    root.name = 'fruit';
    model.castShadow = model.receiveShadow = true; root.add(model);
    const beacon = new THREE.Mesh(beaconGeometry, beaconMaterial(new THREE.Color()));
    beacon.name = 'food-beacon'; beacon.renderOrder = 4; root.add(beacon); group.add(root);
    return { root, model, beacon, food: null, born: 0 };
  }
  function drawFoods(state) {
    while (pool.length < state.foods.length) pool.push(makeFruit());
    // Keep each food in its own slot, so nothing jumps when another is eaten.
    for (const entry of pool) if (!state.foods.includes(entry.food)) entry.food = null;
    for (const food of state.foods) if (!pool.some(entry => entry.food === food)) {
      const entry = pool.find(item => !item.food);
      entry.food = food; entry.born = food.age < .2 ? clock : -9;
      entry.model.geometry = foodGeometry[food.type] ||= models[food.type]().build();
      entry.beacon.material.uniforms.uTint.value.set(FOOD_TINT[food.type]);
      const pose = poseOf(food);
      entry.root.position.copy(pose.position); entry.root.quaternion.setFromRotationMatrix(basis.makeBasis(pose.right, pose.up, pose.ahead));
    }
    for (const entry of pool) {
      const { root, model, beacon, food } = entry;
      root.visible = !!food;
      if (!food) continue;
      const layer = inView(food, poseOf(food)) ? 0 : 2;
      model.layers.set(layer); beacon.layers.set(layer);
      const left = Math.max(0, 1 - food.age / state.foodLifetime), phase = (food.u ?? 0) * 15 + (food.v ?? 0) * 11, age = clock - entry.born;
      const pop = reducedMotion ? 1 : age < .5 ? 1 - Math.exp(-age * 9) * Math.cos(age * 17) : 1;
      const ending = state.foodLifetime - food.age < 5 && !reducedMotion ? .90 + .10 * Math.sin(food.age * 11) : 1;
      model.scale.setScalar(Math.max(.01, 1.12 * pop * ending * (.82 + .18 * Math.min(1, left * 4))));
      model.position.set(0, reducedMotion ? .012 : .016 + .009 * Math.sin(clock * 2.3 + phase), 0);
      model.rotation.set(0, reducedMotion ? .4 : clock * .75 + phase, food.type === 'slow' ? .30 : food.type === 'shrink' ? .12 : 0);
      beacon.scale.setScalar(clamp(pop, .01, 1.2)); beacon.material.uniforms.uLife.value = left;
    }
  }

  /* ---------- Reactions, read off the change between two states ---------- */
  function react(state, dt) {
    const restarted = !lastHead || state.head.s < lastHead.s - 1e-6;
    if (restarted) { bulges = []; flash = null; wonAt = null; biteAt = -9; }
    else {
      for (const food of lastFoods) {
        if (state.foods.includes(food) || food.age >= state.foodLifetime - .05) continue;
        const pose = poseOf(food), tint = FOOD_TINT[food.type];
        biteAt = clock; flash = { tint: new THREE.Color(tint), at: clock }; bulges.push({ at: .02, size: food.type === 'grow' ? .42 : .30 });
        burst({ position: pose.position.clone().addScaledVector(pose.up, .06), normal: pose.up, colors: [tint, '#ffffff', tint], count: 20, speed: .62, size: .085, spread: 1.1, life: .7 });
      }
      // Whatever was behind the new tail end turns into dust.
      const lost = state.trail[0].s - (lastTail ?? 0);
      if (lost > .06) lastSpine.filter((ring, i) => ring.s < state.trail[0].s && i % 3 === 0)
        .forEach(ring => burst({ position: ring.position, normal: ring.up, colors: ['#ff8451', '#ffe3b4', '#d9402f'], count: 3, speed: .30, size: .10, spread: 1.4, life: .8 }));
    }
    if (!state.running && state.lastClosure?.nontrivial) {
      wonAt ??= clock;
      if (clock - wonAt < 3.2 && clock > sparkleAt && lastSpine.length) {
        sparkleAt = clock + .05;
        const ring = lastSpine[Math.floor((clock * 0.83 % 1) * lastSpine.length)];
        burst({ position: ring.position, normal: ring.up, colors: ['#ffd36b', '#fff4cf', '#ff9d6b', '#8fe9ff'], count: 7, speed: .85, size: .075, spread: .8, life: 1.1 });
      }
    } else wonAt = null;
    for (const bulge of bulges) bulge.at += dt * 1.5;
    bulges = bulges.filter(bulge => bulge.at < state.length + .2);
    shared.uWin.value = wonAt === null ? 0 : smooth((clock - wonAt) / .7);
    const strength = flash ? Math.max(0, 1 - (clock - flash.at) / .55) : 0;
    if (flash) shared.uFlash.value.set(flash.tint.r, flash.tint.g, flash.tint.b, strength * strength * .75);
    else shared.uFlash.value.w = 0;
    lastFoods = [...state.foods]; lastHead = state.head; lastTail = state.trail[0].s;
  }

  // time in milliseconds
  function update(time) {
    const state = getState(), dt = lastTime === null ? 0 : clamp((time - lastTime) / 1000, 0, .05);
    lastTime = time;
    const live = state.paused ? 0 : dt;
    clock += live; shared.uTime.value = reducedMotion ? 0 : clock;
    head.visible = body.visible = state.trail.length > 1;
    if (!head.visible) return;
    react(state, live); drawBody(state); drawHead(state, live); drawFoods(state);
  }
  return { update, group, poseOf, get clock() { return clock; }, get spine() { return lastSpine; } };
}

if (typeof module !== 'undefined') module.exports = { createSculptor, createFoodModels, createClayActors, FOOD_TINT };
