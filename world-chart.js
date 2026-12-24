/* Snake on Surfaces · Copyright 2026 Xingying Li · Apache-2.0 */
'use strict';

// The local chart, filmed: a second camera hangs above the snake's head, heading
// up, and shows the same world as the big picture. It only leaves out what would
// hide the head's own neighbourhood: the far side of a hole, the roof of a tube,
// or another sheet that passes through this place without touching it.
// Layer 1 is for this camera only, layer 2 for the big picture only.
function createWorldChart({ THREE, renderer, scene, parent, mapType, stage, surface, projector, lens, reducedMotion = false }) {
  const { reach, height } = WORLDS[mapType].lens, { uniforms } = surface, peep = { klein: -.12, projective: -Infinity }[mapType] ?? .06;
  // The camera leans back a little, which shows trees and fruit from the side.
  // RIM: the round picture within its square; HEADROOM: what is higher is cut off.
  const TILT = .16, RIM = .87, HEADROOM = Math.max(.8, .47 * height);
  const eye = new THREE.PerspectiveCamera(2 * THREE.MathUtils.RAD2DEG * Math.atan(reach / height / RIM), 1, height * Math.cos(TILT) - HEADROOM, 24);
  eye.name = 'overhead-camera'; eye.layers.enable(1);
  parent.add(eye);

  // Everything outside the round picture is closed off with the nearest depth.
  const mask = new THREE.Scene();
  const shutter = new THREE.Mesh(new THREE.RingGeometry(RIM + .003, 1.5, 160, 1), new THREE.ShaderMaterial({ colorWrite: false, depthFunc: THREE.AlwaysDepth, side: THREE.DoubleSide,
    vertexShader: 'void main() { gl_Position = vec4(position.xy, -1., 1.); }', fragmentShader: 'void main() { gl_FragColor = vec4(0.); }' }));
  shutter.frustumCulled = false; mask.add(shutter);

  const spot = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 1), ahead = new THREE.Vector3(), right = new THREE.Vector3(), back = new THREE.Vector3(), top = new THREE.Vector3();
  const basis = new THREE.Matrix4(), goal = new THREE.Quaternion(), way = new THREE.Vector3();
  let radius = 1, age = null;

  // head: where the snake's head is drawn, in the surface's own coordinates.
  function follow(head, chart, dt) {
    spot.copy(head.position); up.copy(head.normal).normalize();
    ahead.copy(head.forward).addScaledVector(up, -head.forward.dot(up)).normalize(); right.crossVectors(ahead, up);
    back.copy(up).multiplyScalar(Math.cos(TILT)).addScaledVector(ahead, -Math.sin(TILT));
    goal.setFromRotationMatrix(basis.makeBasis(right, top.crossVectors(back, right), back));
    // The camera trails a little behind turns and bends, but cuts over to the
    // other side of a sheet, and descends when a round begins.
    const cut = age === null || reducedMotion || eye.quaternion.angleTo(goal) > 1.2;
    age = (age ?? 0) + dt;
    eye.quaternion.slerp(goal, cut ? 1 : 1 - Math.exp(-dt * 22));
    back.set(0, 0, 1).applyQuaternion(eye.quaternion);
    eye.position.copy(spot).addScaledVector(up, .05).addScaledVector(back, height * (reducedMotion ? 1 : 1 + .7 * Math.exp(-age * 2.8)));
    eye.updateMatrix();

    radius = chart.radius; surface.setChart(chart);
    uniforms.uHead.value.copy(spot); uniforms.uHeadUp.value.copy(up); uniforms.uEyeAt.value.copy(eye.position);
    uniforms.uEye.value.makeScale(1 / RIM, 1 / RIM, 1).multiply(eye.projectionMatrix).multiply(basis.copy(eye.matrix).invert());
  }

  // Whether something standing on the surface belongs in the picture. anchor: its
  // place for the projector. The ground's shader follows the same rule (see wView).
  function shows(anchor, position, normal) {
    if (way.subVectors(eye.position, position).dot(back) < eye.near + .08) return false; // It would be cut open.
    const q = projector.at(anchor), rise = way.copy(position).sub(spot).dot(up);
    if (rise > -.25) {
      const { x, y } = seen(position), limit = 1.3 + .6 * THREE.MathUtils.smoothstep(Math.hypot(x, y), .55, .95);
      if (!q || Math.hypot(q.x, q.y) > radius * limit) return false;
    }
    // Trees on the far slope of solid ground may still peep over the horizon, and
    // through glass the far wall is seen too.
    return rise < peep || way.subVectors(eye.position, position).normalize().dot(normal) > -.1;
  }

  const faces = (position, normal) => way.subVectors(eye.position, position).normalize().dot(normal) > .25;
  // Where a place appears in the round picture: its rim is the unit circle.
  const seen = position => way.copy(position).applyMatrix4(uniforms.uEye.value);

  const whole = new THREE.Vector4(), place = { spot: new THREE.Vector3(), up: new THREE.Vector3(), reach, height, grain: 1, part: new THREE.Vector4() };
  // The square around the round picture in CSS pixels, from the top left of the
  // canvas. scale: pixels per unit at distance 1 in the big picture.
  function draw(square, scale) {
    renderer.getViewport(whole);
    // On whole pixels, because three.js rounds the frame up or down as it goes.
    const auto = renderer.autoClear, ratio = renderer.getPixelRatio(), snap = x => (Math.round(x * ratio) + .01) / ratio;
    const left = snap(square.left), y = snap(whole.w - square.top - square.size), size = snap(square.size);
    parent.updateWorldMatrix(true, false);
    place.spot.copy(spot).applyMatrix4(parent.matrixWorld); place.up.copy(up).transformDirection(parent.matrixWorld);
    place.grain = size * RIM * height / (2 * reach) / scale; place.part.set(left / whole.z, y / whole.w, size / whole.z, size / whole.w);
    renderer.autoClear = false;
    renderer.setViewport(left, y, size, size); renderer.setScissor(left, y, size, size); renderer.setScissorTest(true);
    renderer.clear(false, true, true); renderer.render(mask, eye);
    lens.value = 1; stage.look(place);
    renderer.render(scene, eye);
    lens.value = 0; stage.look();
    renderer.setScissorTest(false); renderer.setViewport(whole); renderer.autoClear = auto;
  }
  return { eye, follow, shows, faces, seen, draw, reset() { age = null; } };
}

// Pictures of the models for the page.
function createWorldIcons({ THREE, renderer, models, types, size = 256 }) {
  const target = new THREE.WebGLRenderTarget(size, size, { colorSpace: THREE.SRGBColorSpace });
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -4, 4), icons = {};
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .6 });
  const key = new THREE.DirectionalLight(0xfff4e0, 2.4), mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
  key.position.set(-2, 4, 3); scene.add(new THREE.HemisphereLight(0xffffff, 0x9a8fc0, 2.1), key, mesh);
  camera.position.set(.62, 1.05, 1).normalize(); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
  const pixels = new Uint8Array(size * size * 4), clear = renderer.getClearColor(new THREE.Color()).clone(), alpha = renderer.getClearAlpha();
  const image = new ImageData(size, size), corner = new THREE.Vector3();
  renderer.setClearColor(0x000000, 0);
  for (const type of types) {
    const geometry = models[type].make ? models[type].make().build() : models[type]().build(), points = geometry.getAttribute('position');
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < points.count; i++) {
      corner.fromBufferAttribute(points, i).applyMatrix4(camera.matrixWorldInverse);
      box[0] = Math.min(box[0], corner.x); box[1] = Math.min(box[1], corner.y); box[2] = Math.max(box[2], corner.x); box[3] = Math.max(box[3], corner.y);
    }
    const world = Math.max(box[2] - box[0], box[3] - box[1]) * 1.14, cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2;
    Object.assign(camera, { left: cx - world / 2, right: cx + world / 2, bottom: cy - world / 2, top: cy + world / 2 }); camera.updateProjectionMatrix();
    mesh.geometry = geometry;
    renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels);
    for (let row = 0; row < size; row++) image.data.set(pixels.subarray((size - 1 - row) * size * 4, (size - row) * size * 4), row * size * 4);
    // Each picture needs a canvas of its own to come from: Safari looks at it only later.
    const flipped = document.createElement('canvas'), canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    flipped.width = flipped.height = size; canvas.width = canvas.height = size / 2;
    flipped.getContext('2d').putImageData(image, 0, 0);
    ctx.imageSmoothingQuality = 'high'; ctx.shadowColor = 'rgba(8, 10, 30, .55)'; ctx.shadowBlur = size * .016; ctx.shadowOffsetY = size * .008;
    ctx.drawImage(flipped, 0, 0, size / 2, size / 2);
    icons[type] = canvas;
    geometry.dispose();
  }
  renderer.setRenderTarget(null); renderer.setClearColor(clear, alpha);
  target.dispose(); material.dispose();
  return icons;
}

if (typeof module !== 'undefined') module.exports = { createWorldChart, createWorldIcons };
