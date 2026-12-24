/* Snake on Surfaces · Copyright 2026 Xingying Li · Apache-2.0 */
'use strict';

// The square maps to a hemisphere; antipodal boundary points are identified.
// Its spherical double cover supplies a smooth metric even at cross-cap pinches.
function projectiveSpherePoint(THREE, u, v) {
  const a = 2 * u - 1, b = 2 * v - 1;
  const dx = a * Math.sqrt(Math.max(0, 1 - b * b / 2));
  const dy = b * Math.sqrt(Math.max(0, 1 - a * a / 2));
  const radius = Math.hypot(dx, dy);
  const angle = radius * Math.PI / 2;
  const factor = radius > 1e-10 ? Math.sin(angle) / radius : Math.PI / 2;
  return new THREE.Vector3(dx * factor, dy * factor, Math.cos(angle));
}

// C(x,y,z) = (2xz, .78(z²-x²), 2yz) is even, so C(s) = C(-s).
// The equator maps to a self-intersection segment with two pinch endpoints.
function crossCapPoint(THREE, s, scale = 1) {
  return new THREE.Vector3(2 * s.x * s.z, .78 * (s.z * s.z - s.x * s.x), 2 * s.y * s.z).multiplyScalar(scale);
}

function crossCapSurfacePoint(THREE, u, v, scale = 1) {
  return crossCapPoint(THREE, projectiveSpherePoint(THREE, u, v), scale);
}

function crossCapFrame(THREE, sphere, forward, scale = 1) {
  const s = sphere.clone().normalize();
  let tangent = forward.clone().addScaledVector(s, -forward.dot(s)).normalize();
  if (tangent.lengthSq() < 1e-12) {
    tangent = new THREE.Vector3(Math.abs(s.x) < .9 ? 1 : 0, Math.abs(s.x) < .9 ? 0 : 1, 0);
    tangent.addScaledVector(s, -tangent.dot(s)).normalize();
  }
  const derivative = (p, t) => new THREE.Vector3(
    2 * (t.x * p.z + p.x * t.z),
    1.56 * (p.z * t.z - p.x * t.x),
    2 * (t.y * p.z + p.y * t.z),
  );
  function directions(p, t) {
    const right = new THREE.Vector3().crossVectors(p.clone().negate(), t);
    const heading = derivative(p, t);
    return { forward: heading, normal: new THREE.Vector3().crossVectors(heading, derivative(p, right)) };
  }
  let axes = directions(s, tangent);
  if (axes.normal.lengthSq() < 1e-12 || axes.forward.lengthSq() < 1e-12) {
    // A pinch has no unique tangent plane. Use the incoming display frame;
    // movement and collisions continue on the nonsingular spherical cover.
    const previous = s.clone().addScaledVector(tangent, -.001).normalize();
    const incoming = tangent.clone().addScaledVector(previous, -tangent.dot(previous)).normalize();
    axes = directions(previous, incoming);
  }
  return { position: crossCapPoint(THREE, s, scale), normal: axes.normal.normalize(), forward: axes.forward.normalize() };
}

// The remaining formulas. The game moves on them and both pages draw them.
function mobiusPoint(THREE, u01, v01) {
  const u = u01 * Math.PI * 2;
  const width = 0.48;
  const R = 1.22;
  const t = (v01 - 0.5) * 2 * width;
  const twist = u / 2;
  const radial = R + t * Math.cos(twist);
  return new THREE.Vector3(radial * Math.cos(u), t * Math.sin(twist), radial * Math.sin(u));
}

function kleinPoint(THREE, u01, v01) {
  const u = u01 * Math.PI * 2;
  const v = v01 * Math.PI * 2;
  const tube = 2 * (1 - Math.cos(u) / 2);
  let x;
  let z;
  if (u < Math.PI) {
    x = 3 * Math.cos(u) * (1 + Math.sin(u)) + tube * Math.cos(u) * Math.cos(v);
    z = -8 * Math.sin(u) - tube * Math.sin(u) * Math.cos(v);
  } else {
    x = 3 * Math.cos(u) * (1 + Math.sin(u)) + tube * Math.cos(v + Math.PI);
    z = -8 * Math.sin(u);
  }
  const y = -tube * Math.sin(v);
  const s = 0.185;
  return new THREE.Vector3(x * s, -z * s * 0.78, y * s);
}

// Two tori joined by a smooth minimum.
const doubleTorus = (() => {
  const OFFSET = 0.58, RING = 0.58, TUBE = 0.27, SMOOTH = 0.18;
  function value(x, y, z) {
    const torus = cx => Math.hypot(Math.hypot(x - cx, y) - RING, z) - TUBE;
    const a = torus(-OFFSET), b = torus(OFFSET);
    const h = Math.max(0, Math.min(1, 0.5 + 0.5 * (b - a) / SMOOTH));
    return b * (1 - h) + a * h - SMOOTH * h * (1 - h);
  }
  function gradient(THREE, x, y, z) {
    function torus(cx) {
      const px = x - cx, radial = Math.max(1e-12, Math.hypot(px, y));
      const q = radial - RING, length = Math.max(1e-12, Math.hypot(q, z));
      return { distance: length - TUBE, gradient: new THREE.Vector3(q * px / (length * radial), q * y / (length * radial), z / length) };
    }
    const a = torus(-OFFSET), b = torus(OFFSET);
    const h = Math.max(0, Math.min(1, 0.5 + 0.5 * (b.distance - a.distance) / SMOOTH));
    return a.gradient.multiplyScalar(h).addScaledVector(b.gradient, 1 - h);
  }
  return { value, gradient, bounds: [1.52, 0.95, 0.39] };
})();

/* ---------- Display meshes ---------- */

const MOBIUS_HALF_THICKNESS = 0.034;

function buildGeometry(THREE, { positions, normals, uvs, indices, lift }) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (lift) geometry.setAttribute('lift', new THREE.Float32BufferAttribute(lift, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

// Appends a grid; sample(i, j) returns { position, normal, uv }.
function appendGrid(target, columns, rows, sample) {
  const base = target.positions.length / 3, row = rows + 1;
  for (let i = 0; i <= columns; i++) for (let j = 0; j <= rows; j++) {
    const { position, normal, uv, lift } = sample(i / columns, j / rows);
    target.positions.push(position.x, position.y, position.z);
    target.normals.push(normal.x, normal.y, normal.z);
    target.uvs.push(uv[0], uv[1]);
    if (lift) (target.lift ||= []).push(lift.x, lift.y, lift.z);
  }
  for (let i = 0; i < columns; i++) for (let j = 0; j < rows; j++) {
    const a = base + i * row + j, b = a + row;
    target.indices.push(a, b, a + 1, b, b + 1, a + 1);
  }
}
const emptyMesh = () => ({ positions: [], normals: [], uvs: [], indices: [], lift: null });

function parametricNormal(THREE, point, u, v) {
  const h = 1e-4;
  const du = point(u + h, v).sub(point(u - h, v)), dv = point(u, v + h).sub(point(u, v - h));
  return new THREE.Vector3().crossVectors(du, dv).normalize();
}

// The game's strip has no thickness, the drawn one has a little. Points move onto
// the band's skin, and close to the boundary that skin is stretched around the
// rim: a snake crossing the boundary climbs over the edge to the other side.
function mobiusSkinFrame(frame, { v, du = 1, dv = 0 }, blend = .12) {
  const half = MOBIUS_HALF_THICKNESS, sign = v < .5 ? -1 : 1, inset = (1 - Math.abs(2 * v - 1)) * .48;
  if (inset >= blend) return { ...frame, position: frame.position.clone().addScaledVector(frame.normal, half) };
  const { normal, position } = frame, out = frame.dv.clone().normalize().multiplyScalar(sign);
  const bend = half + .008, k = Math.PI * bend / (2 * blend), t = (blend - inset) / blend, path = blend * (t + k * t * t);
  const angle = Math.max(0, path - blend) / bend, c = Math.cos(angle), s = Math.sin(angle);
  const skin = normal.clone().multiplyScalar(c).addScaledVector(out, s);
  const place = position.clone().addScaledVector(out, inset - Math.max(0, blend - path)).addScaledVector(skin, half);
  const forward = frame.du.clone().multiplyScalar(du)
    .addScaledVector(out.clone().multiplyScalar(c).addScaledVector(normal, -s), dv * .96 * sign * (1 + 2 * k * t)).normalize();
  return { ...frame, position: place, normal: skin, forward };
}

// A band with real thickness: one side continues into the other after a lap,
// so the two laps share a single rounded rim, like the strip's one boundary.
function createMobiusBand(THREE, half = MOBIUS_HALF_THICKNESS) {
  const mesh = emptyMesh(), point = (u, v) => mobiusPoint(THREE, u, v);
  for (const lap of [0, 1]) {
    const uv = (u, v) => lap ? [u, 1 - v] : [u, v];
    appendGrid(mesh, 160, 18, (i, j) => {
      const u = lap + i, normal = parametricNormal(THREE, point, u, j);
      return { position: point(u, j).addScaledVector(normal, half), normal, uv: uv(i, j) };
    });
    appendGrid(mesh, 160, 8, (i, j) => {
      const u = lap + i, up = parametricNormal(THREE, point, u, 1);
      const out = point(u, 1).sub(point(u, .99)).normalize(), angle = j * Math.PI;
      const normal = up.multiplyScalar(Math.cos(angle)).addScaledVector(out, Math.sin(angle));
      return { position: point(u, 1).addScaledVector(normal, half), normal, uv: [i, 1 + j] };
    });
  }
  return buildGeometry(THREE, mesh);
}

// Rings around the hemisphere's pole keep the triangles even near the pinches.
function createCrossCap(THREE, scale = 1.35) {
  const mesh = emptyMesh();
  appendGrid(mesh, 224, 72, (i, j) => {
    const angle = i * Math.PI * 2, polar = (1 - (1 - j) ** 1.25) * Math.PI / 2;
    const lift = new THREE.Vector3(Math.sin(polar) * Math.cos(angle), Math.sin(polar) * Math.sin(angle), Math.cos(polar));
    const nudged = lift.clone().lerp(new THREE.Vector3(0, 0, 1), j > .999 ? .0008 : 0).normalize();
    const tangent = new THREE.Vector3(Math.cos(polar) * Math.cos(angle), Math.cos(polar) * Math.sin(angle), -Math.sin(polar));
    const frame = crossCapFrame(THREE, nudged, tangent, scale);
    return { position: crossCapPoint(THREE, lift, scale), normal: frame.normal, uv: [i, j], lift };
  });
  return buildGeometry(THREE, mesh);
}

function createKleinBottle(THREE) {
  const mesh = emptyMesh(), point = (u, v) => kleinPoint(THREE, u, v);
  // Slightly off the ends, where the two halves of the formula meet.
  const inside = u => Math.min(1 - 2e-4, Math.max(2e-4, u));
  appendGrid(mesh, 288, 72, (i, j) => ({ position: point(i, j), normal: parametricNormal(THREE, point, inside(i), j), uv: [i, j] }));
  return buildGeometry(THREE, mesh);
}

// Surface nets over the implicit double torus, then projected onto it exactly.
function createDoubleTorus(THREE, cell = 0.036) {
  const { value, gradient, bounds } = doubleTorus;
  const size = bounds.map(b => Math.ceil(2 * b / cell)), [nx, ny, nz] = size;
  // The uneven offset keeps grid planes off the symmetry planes of the shape.
  const at = (i, axis) => (i - size[axis] / 2 + [.137, .211, .173][axis]) * cell;
  const id = (i, j, k) => i + (nx + 1) * (j + (ny + 1) * k);
  const field = new Float32Array((nx + 1) * (ny + 1) * (nz + 1));
  for (let k = 0; k <= nz; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) field[id(i, j, k)] = value(at(i, 0), at(j, 1), at(k, 2));
  const mesh = emptyMesh(), vertex = new Int32Array(field.length).fill(-1);
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map(c => [c & 1, c >> 1 & 1, c >> 2 & 1]);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const sum = [0, 0, 0];
    let crossings = 0;
    for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) {
      if (a & bit) continue;
      const p = corners[a], q = corners[a | bit];
      const fp = field[id(i + p[0], j + p[1], k + p[2])], fq = field[id(i + q[0], j + q[1], k + q[2])];
      if (fp < 0 === fq < 0) continue;
      const t = fp / (fp - fq);
      for (let axis = 0; axis < 3; axis++) sum[axis] += p[axis] + (q[axis] - p[axis]) * t;
      crossings++;
    }
    if (!crossings) continue;
    const p = new THREE.Vector3(at(i + sum[0] / crossings, 0), at(j + sum[1] / crossings, 1), at(k + sum[2] / crossings, 2));
    for (let step = 0; step < 4; step++) {
      const g = gradient(THREE, p.x, p.y, p.z);
      p.addScaledVector(g, -value(p.x, p.y, p.z) / Math.max(1e-9, g.lengthSq()));
    }
    const normal = gradient(THREE, p.x, p.y, p.z).normalize();
    vertex[id(i, j, k)] = mesh.positions.length / 3;
    mesh.positions.push(p.x, p.y, p.z); mesh.normals.push(normal.x, normal.y, normal.z); mesh.uvs.push(0, 0);
  }
  const quad = (a, b, c, d, flip) => flip ? mesh.indices.push(a, c, b, a, d, c) : mesh.indices.push(a, b, c, a, c, d);
  for (let k = 1; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) {
    const inside = field[id(i, j, k)] < 0;
    if (inside !== field[id(i + 1, j, k)] < 0) quad(vertex[id(i, j - 1, k - 1)], vertex[id(i, j, k - 1)], vertex[id(i, j, k)], vertex[id(i, j - 1, k)], !inside);
    if (inside !== field[id(i, j + 1, k)] < 0) quad(vertex[id(i - 1, j, k - 1)], vertex[id(i - 1, j, k)], vertex[id(i, j, k)], vertex[id(i, j, k - 1)], !inside);
    if (inside !== field[id(i, j, k + 1)] < 0) quad(vertex[id(i - 1, j - 1, k)], vertex[id(i, j - 1, k)], vertex[id(i, j, k)], vertex[id(i - 1, j, k)], !inside);
  }
  return buildGeometry(THREE, mesh);
}

function createSurfaceGeometry(THREE, mapType) {
  if (mapType === 'sphere') return new THREE.SphereGeometry(1.2, 160, 100);
  if (mapType === 'genus2') return createDoubleTorus(THREE);
  if (mapType === 'mobius') return createMobiusBand(THREE);
  if (mapType === 'projective') return createCrossCap(THREE);
  if (mapType === 'klein') return createKleinBottle(THREE);
  return new THREE.TorusGeometry(1.2, .5, 72, 200);
}

if (typeof module !== 'undefined') module.exports = { projectiveSpherePoint, crossCapPoint, crossCapSurfacePoint, crossCapFrame,
  mobiusPoint, mobiusSkinFrame, kleinPoint, doubleTorus, createSurfaceGeometry, MOBIUS_HALF_THICKNESS };
