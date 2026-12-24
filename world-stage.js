/* Snake on Surfaces · Copyright 2026 Xingying Li · Apache-2.0 */
'use strict';

// Sky, light, air and particles around a world. Nothing here knows the rules.
// Without a backdrop the world floats on whatever the page shows behind it.
function createWorldStage({ THREE, renderer, scene, mapType, parent, reducedMotion = false, shadowSize = 2048, backdrop = true }) {
  const world = WORLDS[mapType], color = hex => new THREE.Color(hex);
  const time = { value: 0 }, pixel = { value: 1 };
  // Light that is added to a picture. On a see-through canvas it has to cover as
  // much as it shines, or Safari shows false colours. So its alpha is its brightness.
  const glow = { transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, premultipliedAlpha: true };
  const cover = 'gl_FragColor.a = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b));';

  /* ---------- Light ---------- */
  const { light } = world;
  const hemisphere = new THREE.HemisphereLight(light.sky, light.ground, light.fill);
  const key = new THREE.DirectionalLight(light.key, light.keyPower);
  key.position.set(-3.2, 5.6, 4.6);
  key.castShadow = true;
  key.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(key.shadow.camera, { left: -2.1, right: 2.1, top: 2.1, bottom: -2.1, near: 2, far: 13 });
  key.shadow.normalBias = .012; key.shadow.bias = -.0004; key.shadow.radius = 3.2;
  const rim = new THREE.DirectionalLight(light.rim, light.rimPower);
  rim.position.set(4.5, .6, -4.2);
  scene.add(hemisphere, key, rim);
  // Haze that only the overhead camera needs: it sets near ground apart from far.
  const haze = new THREE.Fog(color(world.sky.middle), 60, 90);
  if (backdrop) scene.fog = haze;

  /* ---------- Reflections: a small painted room, blurred by three.js ---------- */
  if (THREE.PMREMGenerator) {
    const room = new THREE.Scene(), generator = new THREE.PMREMGenerator(renderer);
    const wall = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide,
      uniforms: { a: { value: color(world.sky.top) }, b: { value: color(world.sky.middle) }, c: { value: color(world.sky.bottom) } },
      vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 vP; uniform vec3 a, b, c; void main() { float h = normalize(vP).y;
        gl_FragColor = vec4(mix(mix(c, b, smoothstep(-.5, .15, h)), a, smoothstep(.1, .9, h)) * 1.15 + .06, 1.); }` }));
    room.add(wall);
    const lamp = (hex, power, position, size) => {
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.MeshBasicMaterial({ color: color(hex).multiplyScalar(power), side: THREE.DoubleSide }));
      panel.position.set(...position); panel.lookAt(0, 0, 0); room.add(panel);
    };
    lamp(light.key, 9, [-4.5, 6, 5], [4.2, 3]);
    lamp(light.rim, 5, [6, 1, -4.5], [2.2, 5]);
    lamp('#ffffff', 3.2, [5, 5, 5], [1.4, 4]);
    scene.environment = generator.fromScene(room, .025).texture;
    scene.environmentIntensity = light.reflect;
    room.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    generator.dispose();
  }

  /* ---------- Sky: painted once per size, then only copied to the screen ---------- */
  const screen = new THREE.BufferGeometry();
  screen.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const flat = 'varying vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }';
  const painter = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, vertexShader: flat,
    uniforms: { uTop: { value: color(world.sky.top) }, uMiddle: { value: color(world.sky.middle) }, uBottom: { value: color(world.sky.bottom) },
      uGlow: { value: color(world.sky.glow) }, uAurora: { value: color(world.sky.aurora || '#000000') }, uAspect: { value: 1.6 }, uCentre: { value: new THREE.Vector2(.5, .5) } },
    fragmentShader: `${WORLD_NOISE_GLSL}
      varying vec2 vUv; uniform vec3 uTop, uMiddle, uBottom, uGlow, uAurora; uniform float uAspect; uniform vec2 uCentre;
      void main() {
        vec2 q = (vUv - .5) * vec2(uAspect, 1.);
        float cloud = wFbm(vec3(q * vec2(1.5, 3.1) + 3., 1.7), 5).x, wisp = wFbm(vec3(q * vec2(3.4, 9.) + cloud * 2., 8.3), 4).x;
        float h = vUv.y + (cloud - .5) * .16 + q.x * .05;
        vec3 sky = mix(mix(uBottom, uMiddle, smoothstep(-.06, .46, h)), uTop, smoothstep(.36, 1.02, h));
        // Thin lit clouds near the horizon, nebula dust higher up.
        sky = mix(sky, mix(uBottom, uGlow, .5), .42 * smoothstep(.50, .74, wisp) * smoothstep(.55, .08, h));
        sky += uMiddle * .22 * smoothstep(.50, .78, cloud) * smoothstep(.42, .8, h);
        vec2 c = (vUv - uCentre) * vec2(uAspect, 1.);
        sky = mix(sky, mix(uMiddle * 1.25, uGlow, .45), .34 * exp(-dot(c, c) * 5.5));
        float curtain = exp(-pow((vUv.y - .74 - .16 * (wNoise(vec3(q.x * 1.7, 0., 3.)).x - .5)) * 6.5, 2.));
        sky += uAurora * curtain * (.10 + .34 * pow(wNoise(vec3(q.x * 15. + cloud * 5., vUv.y * 1.4, 5.)).x, 2.));
        sky *= 1. - .30 * dot(q / vec2(uAspect, 1.), q / vec2(uAspect, 1.)) * 1.6;
        gl_FragColor = vec4(sky, 1.);
      }`,
  });
  const canvas = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, depthBuffer: false });
  const easel = new THREE.Scene(), flatCamera = new THREE.Camera();
  easel.add(Object.assign(new THREE.Mesh(screen, painter), { frustumCulled: false }));
  const sky = new THREE.Mesh(screen, new THREE.ShaderMaterial({
    depthWrite: false, toneMapped: false, vertexShader: flat, uniforms: { uSky: { value: canvas.texture }, uPart: { value: new THREE.Vector4(0, 0, 1, 1) } },
    fragmentShader: `varying vec2 vUv; uniform sampler2D uSky; uniform vec4 uPart; void main() {
      gl_FragColor = vec4(texture2D(uSky, uPart.xy + vUv * uPart.zw).rgb, 1.);
      #include <colorspace_fragment>
      // A little grain removes the bands a smooth gradient would show.
      gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 170.; }`,
  }));
  sky.frustumCulled = false; sky.renderOrder = -100; sky.name = 'sky';
  scene.add(sky);

  /* ---------- Stars, turning a little with the world for depth ---------- */
  let seed = 20260601;
  const random = () => ((seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 | 0) >>> 0) / 4294967296;
  const heavens = new THREE.Group();
  scene.add(heavens);
  sky.visible = heavens.visible = backdrop;
  function points(count, fill, material) {
    const place = new Float32Array(count * 3), look = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) fill(place, look, i);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(place, 3));
    geometry.setAttribute('look', new THREE.BufferAttribute(look, 4));
    const mesh = new THREE.Points(geometry, material);
    mesh.frustumCulled = false;
    return mesh;
  }
  const stars = points(Math.round(620 * world.sky.stars), (place, look, i) => {
    const y = random() * 2 - 1, a = random() * Math.PI * 2, r = Math.sqrt(1 - y * y);
    place.set([12 * r * Math.cos(a), 12 * y, 12 * r * Math.sin(a)], i * 3);
    look.set([.7 + 2.6 * random() ** 7, random() * 6.28, random(), .5 + random() * 1.6], i * 4);
  }, new THREE.ShaderMaterial({
    ...glow, uniforms: { uTime: time, uPixel: pixel, uTint: { value: color(world.sky.glow) } },
    vertexShader: `attribute vec4 look; uniform float uTime, uPixel; varying float vShine, vSize; varying float vTint;
      void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        vShine = (.72 + .28 * sin(uTime * look.w + look.y)) * smoothstep(-.75, .35, gl_Position.y / gl_Position.w);
        vTint = look.z; vSize = look.x; gl_PointSize = (look.x * 3.2 + 1.2) * uPixel; }`,
    fragmentShader: `varying float vShine, vSize, vTint; uniform vec3 uTint; void main() {
        vec2 p = gl_PointCoord - .5; float d = length(p);
        float dot_ = exp(-d * d * 70.), cross_ = (exp(-abs(p.x) * 60.) * exp(-p.y * p.y * 26.) + exp(-abs(p.y) * 60.) * exp(-p.x * p.x * 26.)) * smoothstep(1.7, 3., vSize);
        gl_FragColor = vec4(mix(vec3(1.), uTint, vTint) * (dot_ + cross_ * .55) * vShine, 1.);
        #include <colorspace_fragment>
        ${cover}
      }`,
  }));
  stars.renderOrder = -90; stars.name = 'stars';
  heavens.add(stars);

  // A small moon far behind, lit by the same sun. The page hangs it where the sky is free.
  const moon = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthWrite: false, depthTest: false, toneMapped: false, transparent: true,
    uniforms: { uLit: { value: color(world.sky.glow) }, uDark: { value: color(world.sky.middle) }, uWay: { value: new THREE.Vector3() }, uSize: { value: new THREE.Vector2() } },
    vertexShader: `varying vec2 vAt; uniform vec3 uWay; uniform vec2 uSize; void main() {
      vAt = position.xy * 2.; vec4 c = projectionMatrix * vec4(mat3(modelViewMatrix) * uWay, 1.);
      gl_Position = c.w > 0. ? vec4(c.xy / c.w + vAt * uSize, 0., 1.) : vec4(9., 9., 0., 1.); }`,
    fragmentShader: `${WORLD_NOISE_GLSL} varying vec2 vAt; uniform vec3 uLit, uDark; void main() {
      float d = length(vAt), soft = fwidth(d), disc = 1. - smoothstep(1. - soft, 1. + soft, d);
      vec3 n = vec3(vAt, sqrt(max(0., 1. - d * d)));
      float day = smoothstep(-.12, .55, dot(n, normalize(vec3(-.62, .62, .22)))), sea = wFbm(n * 2.4 + 2., 3).x;
      vec3 face = mix(uDark * .75, uLit * (.80 + .28 * smoothstep(.42, .58, sea)), day);
      gl_FragColor = vec4(mix(uLit, face, disc), max(.94 * disc, .16 * exp(-3.5 * max(0., d - 1.)) * smoothstep(2., 1.3, d)));
      #include <colorspace_fragment>
    }`,
  }));
  moon.frustumCulled = false; moon.visible = false; moon.renderOrder = -80; moon.name = 'moon'; moon.layers.set(2);
  heavens.add(moon);
  // x and y: from -1 to 1 across the page; size: the same units for its radius.
  function hangMoon(camera, x, y, size) {
    moon.visible = Boolean(size);
    if (!size) return;
    camera.updateMatrixWorld();
    moon.material.uniforms.uWay.value.set(x, y, .5).unproject(camera).sub(camera.position).normalize();
    moon.material.uniforms.uSize.value.set(...size);
  }

  /* ---------- Things drifting in the air; moved entirely on the GPU ---------- */
  const DUST = {
    pollen: { count: 44, size: 4.6, tint: '#ffdf8f', path: 'p += vec3(sin(t * .21 + s * 9.), sin(t * .33 + s * 17.) * .7, cos(t * .27 + s * 5.)) * .16;', alpha: '.45 + .35 * sin(t * 1.3 + s * 40.)' },
    snow: { count: 260, size: 3.8, tint: '#ffffff', path: 'p.y = 2.1 - mod(t * (.10 + .10 * fract(s * 7.)) + s * 4.2, 4.2); p.x += sin(t * .6 + s * 30.) * .08;', alpha: '.85' },
    fireflies: { count: 80, size: 5.5, tint: '#9ff8ff', path: 'p += vec3(sin(t * .31 + s * 20.), sin(t * .43 + s * 31.), cos(t * .37 + s * 11.)) * .22;', alpha: 'pow(.5 + .5 * sin(t * 1.1 + s * 50.), 3.)' },
    bubbles: { count: 90, size: 6.5, tint: '#d8fffa', path: 'p.y = -2. + mod(t * (.12 + .16 * fract(s * 13.)) + s * 4., 4.); p.x += sin(t * 1.4 + s * 40.) * .05;', alpha: '.7' },
  }[world.dust];
  const dust = points(reducedMotion ? DUST.count >> 1 : DUST.count, (place, look, i) => {
    const y = random() * 2 - 1, a = random() * Math.PI * 2, r = Math.sqrt(1 - y * y), d = 1.5 + random() * .95;
    place.set([d * r * Math.cos(a), d * y, d * r * Math.sin(a)], i * 3);
    look.set([.5 + random() * .8, random(), 0, 0], i * 4);
  }, new THREE.ShaderMaterial({
    ...glow, uniforms: { uTime: time, uPixel: pixel, uTint: { value: color(DUST.tint) } },
    vertexShader: `attribute vec4 look; uniform float uTime, uPixel; varying float vAlpha;
      void main() { float t = uTime, s = look.y; vec3 p = position; ${DUST.path}
        vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m;
        vAlpha = clamp(${DUST.alpha}, 0., 1.)${backdrop ? '' : ' * smoothstep(.98, .72, length(gl_Position.xy) / gl_Position.w)'}; gl_PointSize = ${DUST.size.toFixed(1)} * look.x * uPixel * 4. / -m.z; }`,
    fragmentShader: `varying float vAlpha; uniform vec3 uTint; void main() { float d = length(gl_PointCoord - .5) * 2.;
        float a = ${world.dust === 'bubbles' ? 'smoothstep(1., .86, d) * (.12 + .88 * smoothstep(.55, .9, d)) + .8 * smoothstep(.22, .0, length(gl_PointCoord - vec2(.34)))' : 'exp(-d * d * 4.5) * smoothstep(1., .7, d)'};
        gl_FragColor = vec4(uTint * a * vAlpha * .8, 1.);
        #include <colorspace_fragment>
        ${cover}
      }`,
  }));
  dust.renderOrder = 9; dust.name = 'dust';
  scene.add(dust);

  /* ---------- Bursts: eating, cutting, winning ---------- */
  const LIMIT = 260, live = [];
  const burstGeometry = new THREE.BufferGeometry();
  const burstPlace = new THREE.BufferAttribute(new Float32Array(LIMIT * 3), 3), burstLook = new THREE.BufferAttribute(new Float32Array(LIMIT * 4), 4);
  burstGeometry.setAttribute('position', burstPlace); burstGeometry.setAttribute('look', burstLook); burstGeometry.setDrawRange(0, 0);
  const sparks = new THREE.Points(burstGeometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, uniforms: { uPixel: pixel },
    vertexShader: `attribute vec4 look; uniform float uPixel; varying vec4 vLook;
      void main() { vec4 m = modelViewMatrix * vec4(position, 1.); vLook = look; gl_Position = projectionMatrix * m; gl_PointSize = fract(look.w) * 60. * uPixel * 4. / -m.z; }`,
    fragmentShader: `varying vec4 vLook; void main() { float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard;
        gl_FragColor = vec4(vLook.rgb * (1.1 - .25 * d), smoothstep(1., .72, d) * min(1., floor(vLook.w) / 100.));
        #include <colorspace_fragment>
      }`,
  }));
  sparks.frustumCulled = false; sparks.renderOrder = 10; sparks.name = 'sparks';
  parent.add(sparks);
  function burst({ position, normal, colors, count = 16, speed = .5, size = .1, spread = 1, life = .7 }) {
    if (reducedMotion) count = Math.ceil(count / 3);
    for (let i = 0; i < count && live.length < LIMIT; i++) {
      const velocity = new THREE.Vector3(random() - .5, random() - .5, random() - .5).normalize().multiplyScalar(spread).add(normal).normalize().multiplyScalar(speed * (.45 + random() * .8));
      live.push({ position: position.clone(), velocity, pull: normal.clone().multiplyScalar(-speed * 1.1), color: color(colors[i % colors.length]), size: size * (.55 + random() * .7), age: 0, life: life * (.7 + random() * .6) });
    }
  }
  function moveSparks(dt) {
    for (let i = live.length - 1; i >= 0; i--) if ((live[i].age += dt) > live[i].life) live.splice(i, 1);
    live.forEach((s, i) => {
      s.velocity.addScaledVector(s.pull, dt).multiplyScalar(Math.exp(-dt * 1.6)); s.position.addScaledVector(s.velocity, dt);
      const left = 1 - s.age / s.life;
      s.position.toArray(burstPlace.array, i * 3);
      // Opacity in the whole part, size in the fraction.
      burstLook.array.set([s.color.r, s.color.g, s.color.b, Math.floor(100 * Math.min(1, left * 2)) + Math.min(.99, s.size * (.4 + .6 * left))], i * 4);
    });
    burstGeometry.setDrawRange(0, live.length); burstPlace.needsUpdate = burstLook.needsUpdate = true;
  }

  /* ---------- Light and air for one of the two cameras ---------- */
  const sun = key.position.clone(), way = new THREE.Vector3(), box = key.shadow.camera;
  let ratioNow = 1;
  // Without a place, the whole world as the big picture shows it. Else the
  // neighbourhood of a place: { spot, up, reach, height, grain, part }, seen from
  // above in one part of the page. There the sun never sets, but keeps its bearing
  // and stands well above the horizon.
  function look(place = null) {
    if (place) {
      way.copy(sun).normalize();
      const rise = way.dot(place.up);
      if (rise < .66) way.addScaledVector(place.up, -rise).normalize().multiplyScalar(.75).addScaledVector(place.up, .66);
      key.position.copy(place.spot).addScaledVector(way, 4); key.target.position.copy(place.spot); hemisphere.position.copy(place.up);
    } else { key.position.copy(sun); key.target.position.set(0, 0, 0); hemisphere.position.set(0, 1, 0); }
    key.target.updateMatrixWorld();
    const half = place ? place.reach * 1.5 : 2.1;
    Object.assign(box, { left: -half, right: half, top: half, bottom: -half, near: place ? 3.35 : 2, far: place ? 6 : 13 }); box.updateProjectionMatrix();
    key.shadow.radius = place ? 5 : 3.2;
    haze.near = place ? place.height + .35 : 60; haze.far = place ? place.height + 2.6 : 90;
    pixel.value = ratioNow * (place ? place.grain : 1);
    if (place) sky.material.uniforms.uPart.value.copy(place.part); else sky.material.uniforms.uPart.value.set(0, 0, 1, 1);
  }

  function resize(width, height, ratio, centre = [.5, .5]) {
    pixel.value = ratioNow = ratio;
    if (!backdrop) return;
    canvas.setSize(Math.max(16, Math.round(width * .6)), Math.max(16, Math.round(height * .6)));
    painter.uniforms.uAspect.value = width / height; painter.uniforms.uCentre.value.set(...centre);
    const mapping = renderer.toneMapping;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setRenderTarget(canvas); renderer.render(easel, flatCamera); renderer.setRenderTarget(null);
    renderer.toneMapping = mapping;
  }
  const step = new THREE.Quaternion();
  // The sky follows the world a little when it is turned by hand.
  function turn(axis, angle) { heavens.quaternion.premultiply(step.setFromAxisAngle(axis, angle * .22)); }
  function update(now, dt) {
    time.value = reducedMotion ? 0 : now;
    if (live.length || burstGeometry.drawRange.count) moveSparks(dt);
  }
  return { update, resize, turn, burst, hangMoon, look, key, sky, heavens, dust };
}

if (typeof module !== 'undefined') module.exports = { createWorldStage };
