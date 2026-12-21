import { atmosphere } from './atmosphere.js';
import * as THREE from 'three';
import { mountSceneModel } from './close-models.js';
import { beachEntry, beachHeight, waterEntry } from './beach.js';
import { groundById } from './islands.js';

const beach = groundById.get('beach-island');
export const seaLevel = -.5;
const surfZ = waterEntry + (waterEntry - beachEntry) * (.5 + beachHeight(waterEntry)) / (1.65 - beachHeight(waterEntry));

const coastVertex = `
  attribute float rockiness;
  varying vec3 seaPoint;
  varying vec3 bedProfile;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.);
    seaPoint = world.xyz;
    bedProfile = vec3(uv, rockiness);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const oceanVertex = `
  uniform mat4 oceanToWorld;
  varying vec4 rayNear, rayFar;
  void main() {
    rayNear = oceanToWorld * vec4(position.xy, -1., 1.);
    rayFar = oceanToWorld * vec4(position.xy, 1., 1.);
    gl_Position = vec4(position.xy, 0., 1.);
  }
`;

const oceanFragment = `
  #ifdef COAST
    varying vec3 seaPoint;
    varying vec3 bedProfile;
    uniform sampler2D seabed;
    uniform bool seeBottom;
  #else
    uniform float waterLevel;
    varying vec4 rayNear, rayFar;
  #endif
  uniform float time, dark, cloudCover, windForce, warmth, mist, rain;
  uniform vec2 hazeDepth, sunBearing;
  uniform bool highWaves;
  uniform vec2 wind;
  uniform vec3 eyeDirection, lightDirection, waterDeep, waterShelf, skyReflection, skyline, lightTint, beachSurf;
  vec3 wave(vec2 p, vec2 direction, float frequency, float speed, float amplitude, float offset) {
    float phase = dot(p, direction) * frequency - time * speed + offset;
    float visibility = 1. - smoothstep(.38, 1.65, frequency * length(fwidth(p)));
    return vec3(direction * cos(phase) * frequency, sin(phase)) * amplitude * visibility;
  }
  void main() {
    #ifndef COAST
      vec3 start = rayNear.xyz / rayNear.w;
      vec3 span = rayFar.xyz / rayFar.w - start;
      float below = waterLevel - start.y;
      if (below < 0. && span.y >= 0.) discard;
      float distanceAlongRay = abs(span.y) > .00001 ? below / span.y : 2.;
      // A near plane can cut through the water when the view blends toward the horizon.
      // Keep the water in those pixels and use its true projected depth everywhere else.
      float nearHeight = rayNear.y - waterLevel * rayNear.w;
      float farHeight = rayFar.y - waterLevel * rayFar.w;
      if (below >= 0. && span.y <= 0.) gl_FragDepth = 0.;
      else if (distanceAlongRay >= 1.) gl_FragDepth = 1.;
      else gl_FragDepth = nearHeight / (nearHeight - farHeight);
      float sampleLimit = 1450. / length(span);
      vec3 seaPoint = start + span * clamp(distanceAlongRay, -sampleLimit, sampleLimit);
      seaPoint.y = waterLevel;
    #endif
    vec2 p = seaPoint.xz;
    // Detail is filtered in world units per pixel, including phone overview scales.
    float closeWater = 1. - smoothstep(.055, .32, length(fwidth(p)));
    vec2 across = vec2(-wind.y, wind.x);
    vec2 warped = p + vec2(sin(p.y * .111 + p.x * .051), cos(p.x * .088 - p.y * .064)) * 6.1;
    vec3 waves = wave(warped, wind, .27, .57, .057, 0.);
    waves += wave(warped, normalize(wind + across * 1.24), .73, .93, .044, 2.39);
    waves += wave(warped, normalize(wind - across * .89), 1.63, 1.72, .017, 4.2);
    if (highWaves) waves += wave(p, normalize(wind + across * 1.90), 3.74, 2.35, .0075, .8);
    float slope = windForce * mix(.25, .69, closeWater);
    vec3 normal = normalize(vec3(-waves.x * slope, 1., -waves.y * slope));
    vec3 eye = normalize(eyeDirection);
    float cosine = max(0., dot(normal, eye));
    float fresnel = .024 + .976 * pow(1. - cosine, 4.25);
    float highlight = max(0., dot(reflect(-lightDirection, normal), eye));
    float gloss = pow(highlight, 108.);
    float sheen = pow(highlight, 22.);
    float waveShade = .98 + (waves.z * .17 + dot(waves.xy, wind) * .12) * (.24 + .76 * closeWater);
    waveShade += .019 * sin(warped.x*.039 + time*.058) * cos(warped.y*.072 - time*.045);
    vec3 color = waterDeep * waveShade;
    #ifdef COAST
      float depth = bedProfile.y;
      vec3 scatter = mix(waterDeep, waterShelf, .52);
      if (seeBottom) {
        vec2 bottom = p - (eye.xz * .24 + normal.xz * .46) * depth;
        vec3 sediments = texture2D(seabed, bottom * .19).rgb;
        float reef = smoothstep(.41, .75, sediments.g + (bedProfile.z - .5) * .54);
        vec3 sand = vec3(.46, .36, .23) * mix(.78, 1.20, sediments.r);
        vec3 stone = vec3(.17, .23, .19) * mix(.64, 1.40, sediments.b);
        vec3 bottomLight = mix(sand, stone, reef);
        float caustic = 1. - smoothstep(.018, .17, abs(waves.z * 5.4 + sediments.b - .62));
        bottomLight += .022 * caustic * (1. - cloudCover * .8) * (1. - dark);
        vec3 transmission = exp(-vec3(.88, .39, .24) * depth / max(.56, cosine));
        color = mix(scatter, bottomLight * mix(1., .31, dark), transmission) * waveShade;
      } else {
        vec3 bedTint = mix(vec3(.40,.32,.23), vec3(.21,.25,.21), bedProfile.z) * mix(1., .33, dark);
        color = mix(bedTint, scatter, smoothstep(0., 2.45, depth)) * waveShade;
      }
    #endif
    color = mix(color, skyReflection, min(.81, .13 + fresnel * .65));
    color += lightTint * (gloss * .084 + sheen * .014) * (1. - cloudCover * .80) * mix(1., .38, dark);
    // Orthographic rays are parallel. Shape the glitter path in world space,
    // narrowing the bright flecks toward the direction of the setting sun.
    float along = dot(p, sunBearing);
    float side = dot(p, vec2(sunBearing.y, -sunBearing.x));
    float lane = (side + 43. * waves.z + 9. * waves.x) / (24. + .12 * abs(along));
    float path = exp(-lane * lane) * smoothstep(-110., 58., along);
    float facets = smoothstep(.018, .085, waves.z + dot(waves.xy, sunBearing) * .63);
    float streak = .5 + .5 * sin(along * 2.6 + 18. * waves.z - time * 1.32);
    float detail = 1. - smoothstep(.32, 1.3, fwidth(along));
    float sparkle = facets * mix(.24, streak * streak, detail);
    color += vec3(1., .48, .14) * warmth * path * (.118 + sparkle * (.14 + .32 * closeWater));
    color += lightTint * (1. - cloudCover) * (.0035 - .0025 * dark) * sparkle * closeWater;
    float swell = sin(p.x * .89 + p.y * .34 + time * .94);
    float surf = abs(p.y - beachSurf.z + sin(p.x * 2.2 - time * .8) * .16 + swell * .13);
    float inBeach = 1. - smoothstep(2.65, 3.55, abs(p.x - beachSurf.x));
    float foam = (1. - smoothstep(.071, .245, surf)) * inBeach * smoothstep(-.58, .59, swell);
    color = mix(color, mix(vec3(.58,.78,.74), vec3(.14,.24,.31), dark), foam * .72);
    #ifdef COAST
      // Thin, broken swash at the foot of the rocky shore.
      float tide = dot(p, vec2(1.19,.71)) + time*.82;
      float rim = abs(bedProfile.x - .33 - .046*sin(tide) - .024*sin(p.y*3.2 - time));
      float wash = (1.-smoothstep(.006,.05,rim)) * smoothstep(.04,.86,sin(tide + 2.*waves.z));
      color = mix(color,vec3(.62,.84,.79),.30 * wash * closeWater * (1.-.87*dark));
    #endif
    if (rain > 0. && closeWater > .01) {
      vec2 cell = floor(p*.77);
      vec2 seed = fract(sin(vec2(dot(cell,vec2(19.2,75.1)),dot(cell,vec2(46.3,9.7))))*1853.5);
      float age = fract(time*.75 + seed.y);
      float radius = length(fract(p*.77) - .28 - seed*.44);
      float ring = 1.-smoothstep(.004,.032,abs(radius - age*.25));
      color += skyReflection * ring * rain * closeWater * .21 * (1.-age) * step(.52,seed.x);
    }
    float depthFromEye = dot(cameraPosition - seaPoint, eye);
    float veil = smoothstep(hazeDepth.x, hazeDepth.y, depthFromEye);
    float drift = .5 + .5 * sin(p.x * .052 + p.y * .11 + waves.z + time * .048);
    color = mix(color, skyline, min(.92, veil + mist * (.028 + drift * .027)));
    float distant = length(seaPoint.xz - cameraPosition.xz);
    color = mix(color, skyline, smoothstep(328., 760., distant));
    #ifdef COAST
      float shoreFade = 1. - smoothstep(.44, .99, bedProfile.x);
      gl_FragColor = vec4(color, shoreFade * (1. - smoothstep(610., 740., distant)));
    #else
      gl_FragColor = vec4(color, 1.);
    #endif
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function makeSeabedTexture() {
  const size = 128, data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size * Math.PI * 2, v = y / size * Math.PI * 2;
      const ripples = Math.sin(u * 9 + v * 2 + .85 * Math.sin(v * 3 + u));
      const banks = Math.sin(u * 2 + .75 * Math.sin(v * 3)) * Math.cos(v * 3 + .40 * Math.cos(u * 4));
      const rock = Math.sin(u * 13 - v * 9) * Math.sin(u * 17 + v * 19) + .42 * Math.cos(v * 7 + u * 3);
      data.set([128 + ripples * 36 + rock * 15, 128 + banks * 72, 131 + rock * 68, 255], (y * size + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export function createOcean() {
  const uniforms = {
    rain: { value: 0 }, warmth: { value: 0 }, mist: { value: 0 }, sunBearing: { value: new THREE.Vector2(0, -1) },
    hazeDepth: { value: new THREE.Vector2(150, 600) },
    time: { value: 0 }, dark: { value: 0 }, cloudCover: { value: .25 }, windForce: { value: 1 }, highWaves: { value: true },
    wind: { value: new THREE.Vector2(.92, .38).normalize() },
    eyeDirection: { value: new THREE.Vector3(0, 1, 0) }, lightDirection: { value: new THREE.Vector3(-.42, .75, .37).normalize() },
    waterDeep: { value: new THREE.Color('#20586d') }, waterShelf: { value: new THREE.Color('#43a5a2') },
    skyReflection: { value: new THREE.Color('#749fae') }, skyline: { value: new THREE.Color('#91afaf') },
    lightTint: { value: new THREE.Color('#fff1cc') },
    beachSurf: { value: new THREE.Vector3(beach.x + .4, seaLevel, beach.z + surfZ) }
  };
  const oceanToWorld = new THREE.Matrix4();
  const seeBottom = { value: true };
  const oceanMaterial = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, oceanToWorld: { value: oceanToWorld }, waterLevel: { value: seaLevel } },
    vertexShader: oceanVertex, fragmentShader: oceanFragment
  });
  const coastMaterial = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, seabed: { value: makeSeabedTexture() }, seeBottom },
    vertexShader: coastVertex, fragmentShader: oceanFragment,
    defines: { COAST: 1 }, transparent: true, depthWrite: false, side: THREE.DoubleSide
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), oceanMaterial);
  mesh.frustumCulled = false;
  mesh.renderOrder = -9;
  mesh.raycast = () => {};
  return {
    mesh, coastMaterial,
    weather(data, wet) {
      const angle = ((data?.windDirection ?? 253) + 180) * Math.PI / 180;
      uniforms.rain.value = wet ? THREE.MathUtils.clamp(.45 + (data?.rain ?? 0)*.14, .45, 1) : 0;
      uniforms.wind.value.set(Math.sin(angle), Math.cos(angle));
      uniforms.cloudCover.value = THREE.MathUtils.clamp((data?.cloud ?? 25) / 100, 0, 1);
      uniforms.windForce.value = THREE.MathUtils.clamp(.72 + (data?.wind ?? 7) * .034 + (wet ? .27 : 0), .72, 1.65);
    },
    sky(state, direction, horizon, air = atmosphere(state)) {
      uniforms.dark.value = air.dark;
      uniforms.warmth.value = air.warmth;
      uniforms.mist.value = air.mist;
      uniforms.sunBearing.value.set(direction.x, direction.z).normalize();
      uniforms.waterDeep.value.set('#165e78').lerp(new THREE.Color('#0d2946'), air.dark);
      uniforms.waterShelf.value.set('#4abfb4').lerp(new THREE.Color('#236075'), air.dark);
      uniforms.skyReflection.value.copy(air.zenith).lerp(horizon, .20 + air.warmth * .26);
      uniforms.skyline.value.copy(horizon);
      uniforms.lightDirection.value.copy(direction);
      uniforms.lightTint.value.copy(air.direct);
    },
    frame(seconds, camera, close = true, fog) {
      if (fog) uniforms.hazeDepth.value.set(fog.near, fog.far);
      uniforms.time.value = seconds;
      uniforms.highWaves.value = close;
      seeBottom.value = close;
      camera.getWorldDirection(uniforms.eyeDirection.value).negate();
      oceanToWorld.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    }
  };
}

export function createSky(invalidate) {
  const group = new THREE.Group();
  const horizon = new THREE.Color();
  const zenith = new THREE.Color();
  const direction = new THREE.Vector3();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(690, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { horizon: { value: horizon }, zenith: { value: zenith }, glow: { value: 0 }, bearing: { value: direction } },
    vertexShader: `
      varying vec3 domePoint;
      void main() {
        domePoint = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec3 domePoint;
      uniform vec3 horizon, zenith, bearing;
      uniform float glow;
      void main() {
        vec3 ray = normalize(domePoint);
        float altitude = smoothstep(-.02, .48, ray.y);
        vec3 tint = mix(horizon, zenith, altitude);
        tint = mix(tint, vec3(.93,.32,.36), glow * .52 * exp(-90. * (ray.y-.16)*(ray.y-.16)));
        tint += vec3(1.,.54,.21) * glow * pow(max(0., dot(ray,bearing)), 34.);
        gl_FragColor = vec4(tint, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder = -10;
  const body = new THREE.SphereGeometry(1, 22, 12);
  const sun = new THREE.Group(), moon = new THREE.Group();
  const sunFallback = new THREE.Mesh(body, new THREE.MeshBasicMaterial({ color: '#ffefb8', toneMapped: false }));
  const moonFallback = new THREE.Mesh(body, new THREE.MeshBasicMaterial({ color: '#d7e6f5', toneMapped: false }));
  sun.add(sunFallback);
  moon.add(moonFallback);
  sun.scale.setScalar(9.3);
  moon.scale.setScalar(8.0);
  group.add(sky, sun, moon);
  group.traverse(object => { object.raycast = () => {}; });
  function asSkyBody(model) {
    model.traverse(part => { part.raycast = () => {}; });
  }
  const ready = Promise.all([
    mountSceneModel('atlas-sun', sun, sunFallback, invalidate, asSkyBody),
    mountSceneModel('atlas-moon', moon, moonFallback, invalidate, asSkyBody)
  ]);
  return {
    group, horizon, direction, ready,
    update(state, weather, air = atmosphere(state, weather)) {
      const overcast = THREE.MathUtils.clamp((weather?.cloud ?? 25) / 100, 0, 1);
      horizon.copy(air.horizon);
      zenith.copy(air.zenith);
      sky.material.uniforms.glow.value = air.warmth;
      const orbit = -.226 + (state.phase - .5) * 1.55;
      // Keep dusk in the west after the visible body switches to the moon.
      const azimuth = state.night ? THREE.MathUtils.lerp(orbit, air.morning ? -1.001 : .549, state.twilight) : orbit;
      // A compressed elevation arc keeps the scene-scale sky visible at a low map angle.
      const angle = .069 + state.altitude * .214;
      direction.set(Math.sin(azimuth) * Math.cos(angle), Math.sin(angle), -Math.cos(azimuth) * Math.cos(angle));
      sun.position.copy(direction).multiplyScalar(422);
      moon.position.copy(sun.position);
      sun.visible = !state.night;
      moon.visible = state.night;
      sunFallback.material.color.set('#ffefb8').lerp(new THREE.Color('#d4ccae'), overcast * .65);
      moonFallback.material.color.set('#d7e6f5').lerp(new THREE.Color('#7b8999'), overcast * .53);
    }
  };
}
