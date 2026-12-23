/* Snake on Surfaces · Copyright 2026 Xingying Li · Apache-2.0 */
'use strict';

// The ground of the local chart, painted by the shader that paints the world.
// Each pixel of the lens is mapped back to the surface, so coasts, tracks and
// cracks appear exactly where the snake will meet them.
function createWorldChart({ THREE, renderer, mapType, surface }) {
  const { uniforms: shared } = surface, RIM = 64;
  const uniforms = { ...shared, uReach: { value: new Float32Array(RIM + 1) }, uZoom: { value: 1 }, uPixel: { value: .01 }, uTurn: { value: 1 } };

  // Chart coordinates to a place on the surface, and its own two parameters.
  const round = scale => `
    float d = length(q), a = d / ${scale};
    vec3 s = normalize(uChartOrigin) * cos(a) + (d > 1e-6 ? (uChartRight * q.x + uChartAhead * q.y) / d * sin(a) : vec3(0.));`;
  const across = 'float det = uChartU.x * uChartV.y - uChartU.y * uChartV.x; vec2 way = vec2(uChartV.y * q.x - uChartV.x * q.y, uChartU.x * q.y - uChartU.y * q.x) / det;';
  const linear = `${across} uv = uChartParam + way;`;
  const locate = {
    sphere: `${round('1.2')} return s * 1.2;`,
    projective: `${round('1.35')} return vec3(2. * s.x * s.z, .78 * (s.z * s.z - s.x * s.x), 2. * s.y * s.z) * 1.35;`,
    torus: `${linear} vec2 a = uv * 6.2831853; float r = 1.2 + .5 * cos(a.y); return vec3(r * cos(a.x), r * sin(a.x), .5 * sin(a.y));`,
    mobius: `${linear}
      if (mod(floor(uv.x), 2.) > .5) uv.y = 1. - uv.y;
      uv.x = fract(uv.x);
      float a = uv.x * 6.2831853, t = (uv.y - .5) * .96, r = 1.22 + t * cos(a * .5);
      return vec3(r * cos(a), t * sin(a * .5), r * sin(a));`,
    klein: `${linear}
      if (mod(floor(uv.x), 2.) > .5) uv.y = .5 - uv.y;
      uv = fract(uv);
      vec2 a = uv * 6.2831853; float tube = 2. - cos(a.x), x = 3. * cos(a.x) * (1. + sin(a.x)), z = -8. * sin(a.x);
      if (a.x < 3.14159265) { x += tube * cos(a.x) * cos(a.y); z -= tube * sin(a.x) * cos(a.y); } else x -= tube * cos(a.y);
      return vec3(x, -z * .78, -tube * sin(a.y)) * .185;`,
  }[mapType];

  // How far a point is from where the chart ends before the lens does: at the
  // strip's edge, half a lap around a narrow tube, or the horizon of the double torus.
  const margin = locate && mapType !== 'sphere' && mapType !== 'projective' ? `${across}
      float side = ${mapType === 'mobius' ? 'min(uChartParam.y + way.y, 1. - uChartParam.y - way.y)' : '.49 - abs(way.y)'};
      return min(side / length(uChartU), (.49 - abs(way.x)) / length(uChartV)) * abs(det);`
    : mapType === 'genus2' ? `
      float t = fract(atan(q.y, q.x) / 6.2831853 + 1.) * ${RIM}.; int i = min(int(t), ${RIM - 1});
      float reach = mix(uReach[i], uReach[i + 1], t - float(i));
      return reach * (1. + .03 * smoothstep(.985, 1., reach / uChartRadius)) - length(q);` : 'return 9.;';

  const head = `uniform float uTime, uZoom, uPixel, uChartRadius, uReach[${RIM + 1}];
    uniform vec3 uMark, uChartOrigin, uChartUp, uChartRight, uChartAhead; uniform vec2 uChartU, uChartV, uChartParam;
    ${worldGroundGLSL(THREE, mapType)}
    float margin(vec2 q) { ${margin} }
    vec4 paint(vec2 q, vec3 spot, vec3 up, vec2 uv, vec3 ex, vec3 ey) {
      Ground g = wGround(spot, up, uv);
      // Relief lit from the upper left, as maps are.
      vec3 color = g.color * clamp(1. + 1.1 * dot(g.slope, ex - ey), .62, 1.38) + g.glow;
      float edge = margin(q);
      color *= mix(1., .62, smoothstep(.62, 1., length(q) / uChartRadius));
      color = mix(color, vec3(.98, .90, .70), (1. - smoothstep(uPixel * 3., uPixel * 5., edge)) * .8);
      return vec4(color, smoothstep(0., uPixel * 2.2, edge));
    }`;
  const finish = '\n#include <colorspace_fragment>\n';
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);
  const flat = 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, 0., 1.); }';
  const layer = (geometry, options, order) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, uniforms, ...options }));
    mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh);
    return mesh;
  };
  const quad = new THREE.PlaneGeometry(2, 2);
  // Where the chart ends early, the night outside shows through.
  layer(quad, { name: 'chart-void', vertexShader: flat, fragmentShader: `varying vec2 vAt; ${head} void main() {
    float d = length(vAt) / .87, star = wCell(ivec3(floor(vAt * 34.), 5));
    vec3 c = mix(vec3(.018, .026, .085), vec3(.045, .050, .155), vAt.y * .5 + .5) + step(.985, star) * .5 * smoothstep(.35, .0, length(fract(vAt * 34.) - .5));
    gl_FragColor = vec4(c, smoothstep(1. + uPixel / uChartRadius, 1. - uPixel / uChartRadius, d)); ${finish} }` }, 0);
  if (locate) layer(quad, { name: 'chart-ground', vertexShader: flat, fragmentShader: `varying vec2 vAt; ${head}
    vec3 locate(vec2 q, inout vec2 uv) { ${locate} }
    void main() {
      vec2 q = vAt / .87 * uChartRadius, uv = vec2(0.);
      if (length(q) > uChartRadius) discard;
      // Nearby places give the ground's directions without seams.
      vec2 ignored = vec2(0.); float h = .004;
      vec3 spot = locate(q, uv), ex = locate(q + vec2(h, 0.), ignored) - locate(q - vec2(h, 0.), ignored), ey = locate(q + vec2(0., h), ignored) - locate(q - vec2(0., h), ignored);
      vec3 up = normalize(cross(ex, ey) + vec3(1e-9));
      ${mapType === 'mobius' ? `spot += up * ${MOBIUS_HALF_THICKNESS};` : ''}
      gl_FragColor = paint(q, spot, up, uv, normalize(ex + 1e-9), normalize(ey + 1e-9)); ${finish}
    }` }, 1);
  // The double torus has no such formula; its mesh is unrolled instead.
  else layer(surface.geometry, { name: 'chart-ground', side: THREE.DoubleSide, depthTest: true, depthWrite: true,
    vertexShader: `varying vec3 vSpot, vUp; varying vec2 vQ; uniform vec3 uChartOrigin, uChartUp, uChartRight, uChartAhead; uniform float uChartRadius;
      void main() {
        vec3 r = position - uChartOrigin; float c = clamp(dot(normal, uChartUp), -.96, 1.), turn = acos(c);
        vSpot = position; vUp = normal;
        vQ = vec2(dot(r, uChartRight), dot(r, uChartAhead)) * (turn < 1e-3 ? 1. : turn / sin(turn));
        gl_Position = vec4(vQ / uChartRadius * .87, length(r) * .3, 1.);
      }`,
    fragmentShader: `varying vec3 vSpot, vUp; varying vec2 vQ; ${head} void main() {
      vec3 up = normalize(vUp);
      if (length(vQ) > uChartRadius || dot(up, uChartUp) < -.65 || distance(vSpot, uChartOrigin) > uChartRadius * 1.6) discard;
      vec4 c = paint(vQ, vSpot, up, vec2(0.), normalize(dFdx(vSpot)), normalize(dFdy(vSpot)));
      if (c.a < .02) discard;
      gl_FragColor = c; ${finish} }` }, 1);

  const whole = new THREE.Vector4();
  // rect: the lens in CSS pixels, from the top left of the canvas.
  function draw({ reaches, rect, height }) {
    uniforms.uReach.value.set(reaches); uniforms.uPixel.value = shared.uChartRadius.value / (rect.size * .435) * .5;
    const auto = renderer.autoClear, y = height - rect.top - rect.size;
    renderer.autoClear = false; renderer.getViewport(whole);
    renderer.setViewport(rect.left, y, rect.size, rect.size); renderer.setScissor(rect.left, y, rect.size, rect.size); renderer.setScissorTest(true);
    renderer.clearDepth(); renderer.render(scene, camera);
    renderer.setScissorTest(false); renderer.setViewport(whole); renderer.autoClear = auto;
  }
  return { draw, scene };
}

// Pictures of the models for the chart and the page: { canvas, world, x, y },
// where world is the picture's width on the surface and (x, y) the model's foot.
function createWorldIcons({ THREE, renderer, models, types, size = 256 }) {
  const target = new THREE.WebGLRenderTarget(size, size, { colorSpace: THREE.SRGBColorSpace });
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -4, 4), icons = {};
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .6 });
  const key = new THREE.DirectionalLight(0xfff4e0, 2.4), mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
  key.position.set(-2, 4, 3); scene.add(new THREE.HemisphereLight(0xffffff, 0x9a8fc0, 2.1), key, mesh);
  camera.position.set(.62, 1.05, 1).normalize(); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
  const pixels = new Uint8Array(size * size * 4), clear = renderer.getClearColor(new THREE.Color()).clone(), alpha = renderer.getClearAlpha();
  const flipped = document.createElement('canvas'), painter = flipped.getContext('2d'), image = painter.createImageData(size, size), corner = new THREE.Vector3();
  flipped.width = flipped.height = size;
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
    painter.putImageData(image, 0, 0);
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    canvas.width = canvas.height = size / 2;
    ctx.imageSmoothingQuality = 'high'; ctx.shadowColor = 'rgba(8, 10, 30, .55)'; ctx.shadowBlur = size * .016; ctx.shadowOffsetY = size * .008;
    ctx.drawImage(flipped, 0, 0, size / 2, size / 2);
    icons[type] = { canvas, world, x: .5 - cx / world, y: .5 + cy / world };
    geometry.dispose();
  }
  renderer.setRenderTarget(null); renderer.setClearColor(clear, alpha);
  target.dispose(); material.dispose();
  return icons;
}

if (typeof module !== 'undefined') module.exports = { createWorldChart, createWorldIcons };
