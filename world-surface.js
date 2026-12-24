/* Snake on Surfaces · Copyright 2026 Xingying Li · Apache-2.0 */
'use strict';

// Draws one surface as a world: painted ground, or blown glass for the Klein
// bottle. The same shader marks the part that the overhead camera sees (see
// world-chart.js), so the line hugs the surface and costs nothing to keep up to date.
// lens: 1 while that camera takes its picture, else 0.
function createWorldSurface({ THREE, parent, mapType, geometry = createSurfaceGeometry(THREE, mapType), backdrop = true, lens = { value: 0 } }) {
  const world = WORLDS[mapType], accent = new THREE.Color(world.accent);
  const twoSided = ['mobius', 'projective', 'klein'].includes(mapType);
  const uniforms = {
    uTime: { value: 0 }, uAir: { value: new THREE.Color(world.air.color) }, uAirPower: { value: world.air.power },
    uMark: { value: accent.clone().lerp(new THREE.Color('#ffffff'), .45) }, uChartRadius: { value: 0 },
    uChartOrigin: { value: new THREE.Vector3() }, uChartUp: { value: new THREE.Vector3(0, 0, 1) },
    uChartRight: { value: new THREE.Vector3(1, 0, 0) }, uChartAhead: { value: new THREE.Vector3(0, 1, 0) },
    uChartU: { value: new THREE.Vector2() }, uChartV: { value: new THREE.Vector2() }, uChartParam: { value: new THREE.Vector2() }, uChartSide: { value: 1 },
    uLens: lens, uEye: { value: new THREE.Matrix4() }, uEyeAt: { value: new THREE.Vector3(0, 0, 9) },
    uHead: { value: new THREE.Vector3() }, uHeadUp: { value: new THREE.Vector3(0, 0, 1) },
  };

  // How far a point is from the snake's head in the chart, in chart radii.
  // wFlip tells whether the head's own side is the back of the mesh here.
  const angular = { sphere: ['normalize(vSpot)', 1.2], projective: ['normalize(vLift)', 1.35] }[mapType];
  const glue = {
    torus: 'd = fract(d + .5) - .5;',
    mobius: 'if (abs(d.x) > .5) { d.x -= sign(d.x); d.y = 1. - vParam.y - uChartParam.y; } if (vParam.y > 1.) return distance(vSpot, uChartOrigin) / uChartRadius;',
    klein: 'if (abs(d.x) > .5) { d.x -= sign(d.x); d.y = .5 - vParam.y - uChartParam.y; wFlip = -1.; } d.y = fract(d.y + .5) - .5;',
  }[mapType];
  const chartDistance = angular ? `
    float c = dot(${angular[0]}, normalize(uChartOrigin));
    ${mapType === 'projective' ? 'wFlip = c < 0. ? -1. : 1.;' : ''}
    return acos(clamp(${mapType === 'projective' ? 'abs(c)' : 'c'}, -1., 1.)) * ${angular[1].toFixed(3)} / uChartRadius;` : glue ? `
    vec2 d = vParam - uChartParam;
    ${glue}
    return length(uChartU * d.x + uChartV * d.y) / uChartRadius;` : `
    vec3 r = vSpot - uChartOrigin;
    float c = clamp(dot(up, uChartUp), -1., 1.), turn = acos(c);
    if (c < -.6 || length(r) > uChartRadius * 1.5) return 9.;
    return length(vec2(dot(r, uChartRight), dot(r, uChartAhead))) * (turn < 1e-3 ? 1. : turn / sin(turn)) / uChartRadius;`;

  // Soft shade where a closed shape folds towards itself.
  const solid = {
    torus: 'return length(vec2(length(p.xy) - 1.2, p.z)) - .5;',
    genus2: `
      float a = length(vec2(length(p.xy + vec2(.58, 0.)) - .58, p.z)) - .27, b = length(vec2(length(p.xy - vec2(.58, 0.)) - .58, p.z)) - .27;
      float h = clamp(.5 + .5 * (b - a) / .18, 0., 1.);
      return mix(b, a, h) - .18 * h * (1. - h);`,
  }[mapType];

  const vertexHead = `varying vec3 vSpot, vUp; varying vec2 vParam;
    ${angular && mapType === 'projective' ? 'attribute vec3 lift; varying vec3 vLift;' : ''}`;
  const vertexBody = `vSpot = position; vUp = normal; vParam = uv; ${mapType === 'projective' ? 'vLift = lift;' : ''}`;
  const chartHead = `
    varying vec3 vSpot, vUp; varying vec2 vParam;
    ${mapType === 'projective' ? 'varying vec3 vLift;' : ''}
    uniform float uChartRadius, uChartSide, uLens;
    uniform vec3 uChartOrigin, uChartUp, uChartRight, uChartAhead, uEyeAt, uHead, uHeadUp;
    uniform vec2 uChartU, uChartV, uChartParam;
    uniform mat4 uEye;
    float wFlip = 1.;
    float wChart(vec3 up) { if (uChartRadius <= 0.) return 9.; ${chartDistance} }
    // The ground as the overhead camera finds it. x: 1 on the rim of the round
    // picture, less inside. y: how squarely it is seen, 0 on the horizon. z: 1 where
    // it is left out, because it is a roof over the head or another sheet that passes
    // through this place (see shows in world-chart.js). w: 1 around the head, else 0.
    vec4 wView(vec3 up) {
      float far = wChart(up), facing = dot(up * uChartSide * wFlip, normalize(uEyeAt - vSpot));
      vec4 q = uEye * vec4(vSpot, 1.);
      float rise = dot(vSpot - uHead, uHeadUp), apart = q.w > 0. ? length(q.xy) / q.w : 9.;
      // What is close to the head in the picture has to be close on the surface too.
      float limit = mix(1.3, 1.9, smoothstep(.55, .95, apart));
      return vec4(apart, facing,
        far < limit ? step(facing, 0.)${world.glass ? ' * step(-.12, rise)' : ''} : step(-.25, rise), smoothstep(limit, limit - .2, far)${world.glass ? ' * step(0., facing)' : ''});
    }`;
  const fragmentHead = `
    ${chartHead}
    uniform mat3 normalMatrix;
    uniform float uTime, uAirPower;
    uniform vec3 uAir, uMark;
    ${worldGroundGLSL(THREE, mapType)}
    ${solid ? `float wSolid(vec3 p) { ${solid} }
    float wOpen(vec3 p, vec3 up) {
      float shade = 0., weight = 1.;
      for (int i = 1; i <= 4; i++) { float d = .05 * float(i * i); shade += weight * max(0., d - wSolid(p + up * d)); weight *= .62; }
      return exp(-shade * 2.1);
    }` : 'float wOpen(vec3 p, vec3 up) { return 1.; }'}`;
  // A fine line around what the overhead camera sees, with a breath of light
  // inside it. Both fade towards its horizon.
  const mark = `
      float reach = uLens > .5 ? 9. : view.x, width = clamp(fwidth(reach), 1e-4, .04), clear = smoothstep(.02, .3, view.y) * view.w;
      float line = clear * (1. - smoothstep(width * .8, width * 1.9, abs(reach - 1.)));
      float inner = smoothstep(1., .82, reach), edge = clear * inner * (1. - inner) * 4. * step(reach, 1.);
      inner *= clear;`;

  function patch(material, { body, light = '' }) {
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${vertexHead}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertexBody}`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${fragmentHead}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 up = normalize(vUp);\nvec4 view = wView(up);\nif (uLens * view.z > .5) discard;\nGround ground = wGround(vSpot, up, vParam);\n${mark}`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * ground.rough;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          normal = normalize(normal - normalMatrix * (ground.slope - dot(ground.slope, up) * up));`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${body}`)
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${light}`)
        .replace('#include <opaque_fragment>', `
          float graze = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.);
          outgoingLight += uAir * uAirPower * graze * (.35 + .65 * saturate(normal.y * .6 + .5));
          #include <opaque_fragment>`);
    };
    // Shaders differ per world; three.js must not share compiled programs.
    material.customProgramCacheKey = () => `${mapType}-${material.name}`;
    return material;
  }

  const meshes = [];
  function add(material, { shadow = true, order = 0 } = {}) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = shadow; mesh.renderOrder = order; mesh.name = 'world-' + material.name;
    parent.add(mesh); meshes.push(mesh);
    return mesh;
  }

  if (world.glass) {
    // Thin glass only dims what is behind it and adds reflections. Multiplying
    // and adding give the same result in any order, so walls never need sorting.
    // A page behind the picture cannot be multiplied; there the glass is a thin veil.
    const tint = new THREE.ShaderMaterial({
      name: 'glass-tint', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: backdrop ? THREE.MultiplyBlending : THREE.NormalBlending, premultipliedAlpha: true,
      uniforms,
      vertexShader: `${vertexHead} varying vec3 vN, vV; void main() { ${vertexBody}
        vec4 m = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -m.xyz; gl_Position = projectionMatrix * m; }`,
      fragmentShader: `${chartHead} varying vec3 vN, vV; void main() {
        vec4 view = wView(normalize(vUp));
        if (uLens * view.z > .5) discard;
        float edge = 1. - abs(dot(normalize(vN), normalize(vV)));
        ${backdrop ? `gl_FragColor = vec4(mix(vec3(.86, .97, .97), vec3(.34, .62, .68), pow(edge, 2.2)), 1.);
        // From above, the wall underfoot dims what lies behind it.
        gl_FragColor.rgb *= mix(vec3(1.), vec3(.42, .62, .66), uLens * view.w);` : 'gl_FragColor = vec4(.02, .20, .28, 1.) * mix(.07, .42, pow(edge, 2.2));'} }`,
    });
    add(tint, { shadow: false, order: 6 });
    const shine = patch(new THREE.MeshStandardMaterial({
      name: 'glass-shine', color: 0x000000, roughness: .16, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, premultipliedAlpha: true, envMapIntensity: 1, fog: false,
    }), {
      body: `
        // Etched current lines keep the glass readable while the snake moves. From
        // above, the wall underfoot also glows like shallow water.
        float underfoot = uLens * view.w;
        vec2 etched = wEtched(vSpot, vParam);
        totalEmissiveRadiance += vec3(.62, .90, .92) * (etched.x * (.10 + .08 * underfoot) + etched.y * .008) + ground.color * underfoot * .24;
        totalEmissiveRadiance += uMark * (line * .6 + edge * .05);`,
    });
    const compile = shine.onBeforeCompile;
    shine.onBeforeCompile = shader => {
      compile(shader);
      // Blending adds up display values, where faint light counts too much:
      // four walls of a faint reflection would glow like neon.
      shader.fragmentShader = shader.fragmentShader.replace('float roughnessFactor = roughness * ground.rough;', 'float roughnessFactor = roughness;')
        .replace('#include <colorspace_fragment>', '#include <colorspace_fragment>\ngl_FragColor.rgb = pow(gl_FragColor.rgb, vec3(1.75));')
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
          float light = min(1., max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)));
          // Without a backdrop the light covers the page's evening sky, whose blue it has to bring along.
          ${backdrop ? '' : 'gl_FragColor.rgb += light * vec3(.24, .23, .48);'}
          gl_FragColor.a = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b));`);
    };
    add(shine, { shadow: false, order: 7 });
  } else {
    const ground = patch(new THREE.MeshStandardMaterial({
      name: 'ground', color: 0xffffff, roughness: 1, metalness: 0, side: twoSided ? THREE.DoubleSide : THREE.FrontSide,
      shadowSide: twoSided ? THREE.DoubleSide : THREE.BackSide,
    }), {
      body: `
        diffuseColor.rgb *= ground.color;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.10 + uMark * .012, inner);
        totalEmissiveRadiance += ground.glow + uMark * (line * .55 + edge * .035);`,
      light: `
        float open = wOpen(vSpot, up);
        reflectedLight.indirectDiffuse *= open; reflectedLight.indirectSpecular *= open;
        reflectedLight.directDiffuse *= mix(1., open, .4);`,
    });
    add(ground);
  }

  function setChart(chart) {
    const f = chart.frame, right = uniforms.uChartRight.value.crossVectors(f.forward, f.normal).normalize();
    uniforms.uChartRadius.value = chart.radius;
    uniforms.uChartOrigin.value.copy(f.position); uniforms.uChartUp.value.copy(f.normal); uniforms.uChartAhead.value.copy(f.forward);
    uniforms.uChartU.value.set(f.du.dot(right), f.du.dot(f.forward)); uniforms.uChartV.value.set(f.dv.dot(right), f.dv.dot(f.forward));
    uniforms.uChartParam.value.set(chart.origin.u, chart.origin.v); uniforms.uChartSide.value = mapType === 'klein' ? chart.origin.side : 1;
  }
  return { world, geometry, meshes, uniforms, setChart, update(time) { uniforms.uTime.value = time; } };
}

if (typeof module !== 'undefined') module.exports = { createWorldSurface };
