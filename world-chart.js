/* Snake on Surfaces · Copyright 2026 Xingying Li · Apache-2.0 */
'use strict';

// The radius of the round picture within its square, in half widths.
const CHART_RIM = .93;

// The local chart, filmed: a second camera hangs above the snake's head, heading
// up, and shows the same world as the big picture. It only leaves out what would
// hide the head's own neighbourhood: the far side of a hole, the roof of a tube,
// or another sheet that passes through this place without touching it.
// Layer 1 is for this camera only, layer 2 for the big picture only.
function createWorldChart({ THREE, renderer, scene, parent, mapType, stage, surface, projector, lens, reducedMotion = false }) {
  const { reach, height } = WORLDS[mapType].lens, { uniforms } = surface, peep = { klein: -.12, projective: -Infinity }[mapType] ?? .06;
  // The camera leans back a little, which shows trees and fruit from the side.
  // HEADROOM: what is higher is cut off.
  const TILT = .16, HEADROOM = Math.max(.8, .47 * height);
  const eye = new THREE.PerspectiveCamera(2 * THREE.MathUtils.RAD2DEG * Math.atan(reach / height / CHART_RIM), 1, height * Math.cos(TILT) - HEADROOM, 24);
  eye.name = 'overhead-camera'; eye.layers.enable(1);
  parent.add(eye);

  // Everything outside the round picture is closed off with the nearest depth.
  const mask = new THREE.Scene();
  const shutter = new THREE.Mesh(new THREE.RingGeometry(CHART_RIM + .003, 1.5, 160, 1), new THREE.ShaderMaterial({ colorWrite: false, depthFunc: THREE.AlwaysDepth, side: THREE.DoubleSide,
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
    uniforms.uEye.value.makeScale(1 / CHART_RIM, 1 / CHART_RIM, 1).multiply(eye.projectionMatrix).multiply(basis.copy(eye.matrix).invert());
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
    place.grain = size * CHART_RIM * height / (2 * reach) / scale; place.part.set(left / whole.z, y / whole.w, size / whole.z, size / whole.w);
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

// The frame of the round picture: a golden snake that bites its own tail, set with
// the gems of its world. It is drawn once, so it costs nothing while playing.
function createChartFrame({ THREE, renderer, mapType, size = 2000 }) {
  // Lengths in half widths of the chart. SPAN: with room for the shadow, as .chart-frame
  // in style.css. GIRTH: half the body's width; HEAD: the unit of the head's measures.
  const R = CHART_RIM, SPAN = 1.12, GIRTH = .030, HEAD = .034, START = .70, LENGTH = Math.PI * 2 * R;
  const color = value => new THREE.Color(value), smooth = x => THREE.MathUtils.smoothstep(x, 0, 1);
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-SPAN, SPAN, SPAN, -SPAN, .1, 10);
  camera.position.set(0, 4, 0); camera.up.set(0, 0, -1); camera.lookAt(0, 0, 0);

  // Polished gold lives from what it reflects: a dim room with four lamps.
  const room = new THREE.Scene(), generator = new THREE.PMREMGenerator(renderer);
  room.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec3 vWay; void main() { float h = normalize(vWay).y; gl_FragColor = vec4(mix(mix(vec3(.04, .03, .05), vec3(.24, .19, .19), smoothstep(-.3, .25, h)), vec3(.62, .56, .52), smoothstep(.15, 1., h)), 1.); }' })));
  for (const [power, x, y, z, width, height] of [[9, -4.8, 5.4, -4.8, 7.5, 3.4], [3.6, 5.2, 4.2, 5.2, 7, 1.6], [4.4, 5.4, 5.2, -5.4, 5, 2], [3.6, -5.4, 4.6, 5.4, 6, 1.8]]) {
    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ color: color('#fff3df').multiplyScalar(power), side: THREE.DoubleSide }));
    lamp.position.set(x, y, z); lamp.lookAt(0, 0, 0); room.add(lamp);
  }
  const reflections = generator.fromScene(room, .02), sun = new THREE.DirectionalLight(0xfff1d8, 1.6);
  scene.environment = reflections.texture; sun.position.set(-2.4, 3.2, -2.4); scene.add(sun);

  // s: distance behind the snout, clockwise around the picture; side: outwards.
  const spot = (s, side, up) => { const a = START + s / R, r = R + side; return [Math.sin(a) * r, up, -Math.cos(a) * r]; };
  // A skin over rows of rings. place(t, angle) gives a point and what is engraved there.
  function sheet(rows, sides, place) {
    const position = [], skin = [], index = [], geometry = new THREE.BufferGeometry();
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j, [point, mark] = place(i / rows, (j / sides * 2 - 1) * Math.PI);
      position.push(...point); skin.push(...mark);
      if (i < rows && j < sides) index.push(k, k + 1, k + sides + 1, k + 1, k + sides + 2, k + sides + 1);
    }
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); geometry.setAttribute('skin', new THREE.Float32BufferAttribute(skin, 3));
    geometry.setIndex(index); geometry.computeVertexNormals();
    return geometry;
  }
  // The body: thickest at the bottom, thin where the tail slips under the snout.
  // along: how far a row lies from the neck, counted in girths, for the engraving.
  const ROWS = 720, neck = HEAD * 3.35, end = LENGTH + HEAD * 1.9, along = [0];
  const at = t => neck + (end - neck) * t, girth = s => { const x = (s - neck) / (LENGTH - neck); return GIRTH * (.80 + .20 * smooth(x / .16)) * (1 - .72 * smooth((x - .42) / .60)); };
  for (let i = 1; i <= ROWS; i++) along.push(along[i - 1] + (end - neck) / ROWS / girth(at((i - .5) / ROWS)));
  const body = sheet(ROWS, 28, (t, a) => { const s = at(t), w = girth(s); return [spot(s, Math.sin(a) * w, Math.cos(a) * w * .86 - .012 * smooth((s - LENGTH) / HEAD)), [along[Math.round(t * ROWS)], a / Math.PI * 2, 0]]; });
  // The head: distance behind the snout, half width, height.
  const shape = new THREE.CatmullRomCurve3([[0, 0, .10], [.10, .42, .34], [.42, .72, .58], [1.05, .92, .80], [1.75, 1.20, 1.02], [2.45, 1.46, 1.12], [3.05, 1.42, 1.06], [3.65, 1.08, .92], [4.3, .82, .74]].map(([z, w, up]) => new THREE.Vector3(z, w, up)), false, 'catmullrom', .5);
  const head = sheet(90, 48, (t, a) => {
    const { x: z, y: width, z: height } = shape.getPoint(t), c = Math.cos(a), n = Math.sin(a), off = Math.sign(n) * Math.abs(n) ** .86 * Math.max(0, width);
    // Brows over the eyes, and a shallow furrow between them.
    const brow = .20 * Math.exp(-(((z - 1.95) / .62) ** 2) - ((Math.abs(off) - .74) / .20) ** 2) - .10 * Math.exp(-((off / .26) ** 2) - ((z - 1.5) / .9) ** 2);
    return [spot(z * HEAD, off * HEAD, (c > 0 ? c ** .92 * height + brow * c : c * height * .8) * HEAD + .002), [z, off, 1]];
  });

  const gem = color(WORLDS[mapType].gem), gold = new THREE.MeshStandardMaterial({ metalness: 1, side: THREE.DoubleSide });
  gold.onBeforeCompile = shader => {
    shader.uniforms.uGem = { value: gem };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 skin; varying vec3 vSkin;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkin = skin;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSkin; uniform vec3 uGem; float relief, groove, stone, dome;')
      .replace('#include <color_fragment>', `relief = groove = stone = dome = 0.;
        if (vSkin.z < .5) {
          // Rows of scales, each lying on the next one behind it.
          vec2 q = vec2(-vSkin.x * .95, vSkin.y * 1.9); bool found = false;
          for (int i = 0; i < 3; i++) {
            float column = floor(q.x) + 1. - float(i), shift = mod(column, 2.) * .5; vec2 d = q - vec2(column, floor(q.y - shift + .5) + shift);
            float r = length(vec2(d.x * .66, d.y * 1.22));
            if (r < .74 && !found) { found = true; relief = .34 - d.x * .20 - .34 * r * r; groove = smoothstep(.62, .74, r) * .8; }
          }
          // Now and then a gem in a raised setting.
          float n = (fract(vSkin.x / 9.5) - .5) * 9.5, oval = pow(abs(n) / 2.1, 1.9) + pow(abs(vSkin.y) / .66, 1.9), w = max(fwidth(oval), .002) * .7, setting = 1. - smoothstep(1.02 - w, 1.02 + w, oval);
          stone = 1. - smoothstep(.56 - w, .56 + w, oval); dome = clamp(1. - oval / .56, 0., 1.);
          relief = mix(mix(relief, .25 + .45 * smoothstep(.54, .68, oval) * (1. - smoothstep(.86, 1.02, oval)), setting), .2 + .85 * sqrt(dome), stone);
          groove = max(mix(groove, smoothstep(.50, .56, oval) * (1. - smoothstep(.56, .64, oval)), setting), setting * smoothstep(.94, 1.02, oval) * .7);
          float flank = smoothstep(.75, 1.05, abs(vSkin.y)); relief *= 1. - flank; groove *= 1. - flank * .6;
        } else {
          // The head is smooth: a line behind the crown, one across the snout, and nostrils.
          float z = vSkin.x, x = abs(vSkin.y), line = min(abs(z - (3.05 - 1.1 * x * x)) + step(.86, x) * 9., abs(z - (.98 + .5 * x)) + step(.62, x) * 9.);
          groove = (1. - smoothstep(.03, .10, line)) * .7; relief = -groove * .30; groove = max(groove, 1. - smoothstep(.06, .12, length(vec2(z - .40, x - .30))));
        }
        // The stone is deep at its rim and lit up on the side away from the lamp.
        diffuseColor.rgb = mix(mix(vec3(1., .66, .235), vec3(.20, .055, .008), groove * .85), uGem * mix(.10, .62, smoothstep(0., .8, dome)), stone);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float area = dot(px, r1);
          normal = normalize(abs(area) * normal - ${(GIRTH * .34).toFixed(5)} * sign(area) * (dFdx(relief) * r1 + dFdy(relief) * r2)); }`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = 1. - stone;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(.24, .55, groove), .06, stone);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += stone * mix(uGem, vec3(1.), .10) * (.10 + .95 * smoothstep(-.05, .8, dot(normal, normalize((viewMatrix * vec4(.55, 0., .55, 0.)).xyz)))) * (.30 + .70 * dome);`);
  };
  const eyes = new THREE.MeshStandardMaterial({ color: gem, roughness: .06, emissive: gem, emissiveIntensity: .45 }), ball = new THREE.SphereGeometry(.36 * HEAD, 24, 16);
  scene.add(new THREE.Mesh(body, gold), new THREE.Mesh(head, gold));
  for (const side of [-1, 1]) { const eye = new THREE.Mesh(ball, eyes); eye.position.set(...spot(1.72 * HEAD, side * .94 * HEAD, .72 * HEAD)); scene.add(eye); }

  const snake = takePicture({ THREE, renderer, scene, camera, size }), canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
  scene.traverse(object => { object.geometry?.dispose(); }); room.traverse(object => { object.geometry?.dispose(); object.material?.dispose(); });
  gold.dispose(); eyes.dispose(); reflections.dispose(); generator.dispose();

  // Under it a domed glass, dim along the rim, with the light of a window on it.
  const width = canvas.width = canvas.height = size / 2, unit = width / 2 / SPAN;
  ctx.setTransform(unit, 0, 0, unit, width / 2, width / 2);
  const inner = R - GIRTH, dusk = ctx.createRadialGradient(0, 0, inner - .17, 0, 0, R);
  for (const [stop, alpha] of [[0, 0], [.55, .07], [.85, .25], [1, .50]]) dusk.addColorStop(stop, `rgba(10, 16, 48, ${alpha})`);
  ctx.fillStyle = dusk; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fill();
  for (const [r, thick, from, to, alpha] of [[inner - .021, .012, 1.03, 1.47, .85], [inner - .040, .005, 1.08, 1.40, .6], [inner - .022, .008, .10, .40, .55]]) {
    const point = turn => [Math.cos(turn * Math.PI) * r, Math.sin(turn * Math.PI) * r], shine = ctx.createLinearGradient(...point(from), ...point(to));
    shine.addColorStop(0, 'rgba(255, 255, 255, 0)'); shine.addColorStop(.5, `rgba(255, 255, 255, ${alpha})`); shine.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.strokeStyle = shine; ctx.lineWidth = thick; ctx.beginPath(); ctx.arc(0, 0, r, from * Math.PI, to * Math.PI); ctx.stroke();
  }
  ctx.save(); ctx.translate(-.34, -.58); ctx.rotate(-.66); ctx.scale(1, .36);
  const glare = ctx.createRadialGradient(0, 0, 0, 0, 0, .36); glare.addColorStop(0, 'rgba(255, 255, 255, .17)'); glare.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glare; ctx.beginPath(); ctx.arc(0, 0, .36, 0, 7); ctx.fill(); ctx.restore();
  ctx.imageSmoothingQuality = 'high'; ctx.shadowColor = 'rgba(4, 6, 26, .62)'; ctx.shadowBlur = .10 * unit; ctx.shadowOffsetY = .036 * unit;
  ctx.drawImage(snake, -SPAN, -SPAN, 2 * SPAN, 2 * SPAN);
  canvas.className = 'chart-frame';
  return canvas;
}

// Draws a scene once, on a canvas of its own: Safari looks at a source only later,
// so two pictures must not come from the same one.
function takePicture({ THREE, renderer, scene, camera, size }) {
  const target = new THREE.WebGLRenderTarget(size, size, { colorSpace: THREE.SRGBColorSpace }), pixels = new Uint8Array(size * size * 4), image = new ImageData(size, size);
  const clear = renderer.getClearColor(new THREE.Color()).clone(), alpha = renderer.getClearAlpha(), canvas = document.createElement('canvas');
  renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, camera);
  renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels);
  renderer.setRenderTarget(null); renderer.setClearColor(clear, alpha); target.dispose();
  for (let row = 0; row < size; row++) image.data.set(pixels.subarray((size - 1 - row) * size * 4, (size - row) * size * 4), row * size * 4);
  canvas.width = canvas.height = size; canvas.getContext('2d').putImageData(image, 0, 0);
  return canvas;
}

// Pictures of the models for the page.
function createWorldIcons({ THREE, renderer, models, types, size = 256 }) {
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -4, 4), icons = {}, corner = new THREE.Vector3();
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .6 });
  const key = new THREE.DirectionalLight(0xfff4e0, 2.4), mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
  key.position.set(-2, 4, 3); scene.add(new THREE.HemisphereLight(0xffffff, 0x9a8fc0, 2.1), key, mesh);
  camera.position.set(.62, 1.05, 1).normalize(); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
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
    const canvas = icons[type] = document.createElement('canvas'), ctx = canvas.getContext('2d');
    canvas.width = canvas.height = size / 2;
    ctx.imageSmoothingQuality = 'high'; ctx.shadowColor = 'rgba(8, 10, 30, .55)'; ctx.shadowBlur = size * .016; ctx.shadowOffsetY = size * .008;
    ctx.drawImage(takePicture({ THREE, renderer, scene, camera, size }), 0, 0, size / 2, size / 2);
    geometry.dispose();
  }
  material.dispose();
  return icons;
}

if (typeof module !== 'undefined') module.exports = { createWorldChart, createChartFrame, createWorldIcons };
