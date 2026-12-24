/* Snake on Surfaces · Copyright 2026 Xingying Li · Apache-2.0 */
'use strict';

// A whirl of light on each local side of the intact surface. No surface
// geometry or material is cut: teleportation only changes the snake's side.
// inView: whether the overhead camera should show it (see world-chart.js).
function createSurfacePortals({ THREE, parent, atlas, frameAt, getState, inView = () => true }) {
  const group = new THREE.Group();
  group.name = 'surface-portals';
  parent.add(group);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SEGMENTS = 64, RINGS = 6, entries = new Map();

  // Disc, rim and curtain are one mesh. at = (x, y) on the unit disc, kind.
  function build(portal) {
    const chart = atlas.createChart(portal), position = [], normal = [], at = [], index = [];
    const spot = (x, y) => frameAt(x || y ? chart.unproject(x * portal.radius, y * portal.radius) : portal);
    const disc = [{ x: 0, y: 0, frame: spot(0, 0) }];
    for (let ring = 1; ring <= RINGS; ring++) for (let i = 0; i < SEGMENTS; i++) {
      const angle = i / SEGMENTS * Math.PI * 2, x = Math.cos(angle) * ring / RINGS, y = Math.sin(angle) * ring / RINGS;
      disc.push({ x, y, frame: spot(x, y) });
    }
    const edge = disc.slice(-SEGMENTS);
    const place = (p, { normal: n }, x, y, kind) => { position.push(p.x, p.y, p.z); normal.push(n.x, n.y, n.z); at.push(x, y, kind); };
    const put = (frame, height, x, y, kind) => place(frame.position.clone().addScaledVector(frame.normal, height), frame, x, y, kind);
    for (const side of [1, -1]) {
      let base = position.length / 3;
      for (const { x, y, frame } of disc) put(frame, .010 * side, x, y, 0);
      for (let i = 0; i < SEGMENTS; i++) {
        const next = (i + 1) % SEGMENTS;
        index.push(base, base + 1 + i, base + 1 + next);
        for (let ring = 1; ring < RINGS; ring++) {
          const a = base + 1 + (ring - 1) * SEGMENTS + i, b = base + 1 + (ring - 1) * SEGMENTS + next;
          index.push(a, a + SEGMENTS, b, b, a + SEGMENTS, b + SEGMENTS);
        }
      }
      // A raised rim keeps the portal legible at grazing angles.
      base = position.length / 3;
      const SIDES = 8;
      edge.forEach(({ x, y, frame }) => {
        const out = frame.position.clone().sub(disc[0].frame.position); out.addScaledVector(frame.normal, -out.dot(frame.normal)).normalize();
        for (let j = 0; j <= SIDES; j++) {
          const a = j / SIDES * Math.PI * 2, p = frame.position.clone().addScaledVector(frame.normal, (.010 + .0075 * Math.sin(a)) * side).addScaledVector(out, .0075 * Math.cos(a));
          place(p, frame, x, y, 1);
        }
      });
      for (let i = 0; i < SEGMENTS; i++) for (let j = 0; j < SIDES; j++) {
        const a = base + i * (SIDES + 1) + j, b = base + (i + 1) % SEGMENTS * (SIDES + 1) + j;
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
      base = position.length / 3;
      for (const [height, kind] of [[.008, 2], [.150, 3]]) for (const { x, y, frame } of edge) put(frame, height * side, x, y, kind);
      for (let i = 0; i < SEGMENTS; i++) { const a = base + i, b = base + (i + 1) % SEGMENTS; index.push(a, b, a + SEGMENTS, b, b + SEGMENTS, a + SEGMENTS); }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    geometry.setAttribute('at', new THREE.Float32BufferAttribute(at, 3));
    geometry.setIndex(index); geometry.computeBoundingSphere();
    return geometry;
  }
  function create(portal) {
    const material = new THREE.ShaderMaterial({ name: 'portal', transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -10,
      uniforms: { uTime: { value: 0 }, uOpen: { value: 1 }, uHeld: { value: 0 }, uEnding: { value: 0 } },
      vertexShader: 'attribute vec3 at; varying vec3 vAt; varying float vFacing; void main() { vAt = at; vec4 p = modelViewMatrix * vec4(position, 1.); vFacing = dot(normalize(normalMatrix * normal), normalize(p.xyz)); gl_Position = projectionMatrix * p; }',
      fragmentShader: `varying vec3 vAt; varying float vFacing; uniform float uTime, uOpen, uHeld, uEnding;
        void main() {
          float r = length(vAt.xy), a = atan(vAt.y, vAt.x);
          vec3 light = mix(vec3(.10, .74, 1.), vec3(1., .40, .08), uEnding), pink = mix(vec3(1., .20, .66), vec3(1., .13, .06), uEnding);
          vec4 c;
          if (vAt.z < .5) {
            // Two arms winding inwards over a deep well.
            float twist = 2. * a + 5.2 * log(r + .10) + uTime * 2.6, arm = pow(.5 + .5 * sin(twist), 2.2), thin = pow(.5 + .5 * sin(twist * 2. + 1.2 - uTime * 1.1), 9.);
            vec3 well = mix(vec3(.10, .03, .30), vec3(.02, .01, .10), smoothstep(.0, .75, r));
            c.rgb = well + mix(pink, light, smoothstep(.1, .85, r)) * (arm * 1.05 + thin * .55) * smoothstep(.02, .35, r);
            c.rgb += mix(light, vec3(1.), .5) * (exp(-r * r * 46.) * (1. + .6 * uHeld) + .32 * smoothstep(.78, 1., r));
            // Seen edge-on the disc would flicker against the ground.
            c.a = smoothstep(1., .97, r) * smoothstep(uOpen, uOpen - .08, r) * smoothstep(.05, .20, abs(vFacing));
          } else if (vAt.z < 1.5) {
            float run = pow(.5 + .5 * cos(a * 3. - uTime * 3.2), 6.);
            c = vec4(mix(light, vec3(1.), .30 + .70 * run), uOpen);
          } else {
            float h = vAt.z - 2., streak = pow(.5 + .5 * sin(a * 13. + 2.1 * sin(a * 5.)), 3.), rise = .5 + .5 * sin(h * 9. - uTime * 5. + a * 4.);
            c = vec4(mix(light, vec3(1.), .25), uOpen * pow(1. - h, 2.2) * (.16 + .34 * streak * rise + .22 * uHeld));
          }
          gl_FragColor = c;
          #include <colorspace_fragment>
        }` });
    const marker = new THREE.Mesh(build(portal), material);
    marker.name = 'portal-marker'; marker.renderOrder = 3;
    group.add(marker);
    return { marker, material, portal };
  }

  function update() {
    const state = getState(), alive = new Map(state.portals.map(portal => [portal.id, portal]));
    for (const [id, entry] of entries) if (alive.get(id) !== entry.portal) {
      group.remove(entry.marker); entry.marker.geometry.dispose(); entry.material.dispose(); entries.delete(id);
    }
    for (const portal of state.portals) {
      if (!entries.has(portal.id)) entries.set(portal.id, create(portal));
      entries.get(portal.id).marker.layers.set(inView(portal) ? 0 : 2);
      const { uTime, uOpen, uHeld, uEnding } = entries.get(portal.id).material.uniforms, left = portal.lifetime - portal.age;
      uTime.value = reducedMotion ? .6 : portal.age;
      uOpen.value = reducedMotion ? 1.1 : Math.min(1.1, Math.min(portal.age * 2.2, portal.heldActive ? 9 : left * 1.6) + .02);
      uHeld.value += ((portal.heldActive ? 1 : 0) - uHeld.value) * .15;
      uEnding.value = left < 4 ? (reducedMotion ? 1 : .55 + .45 * Math.sin(portal.age * 9)) : 0;
    }
  }
  return { group, update };
}

if (typeof module !== 'undefined') module.exports = { createSurfacePortals };
