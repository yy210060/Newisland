import { littoralMist } from './district-weather.js';
import { waveField, ripples } from './water-surface.js';
import { waterLights } from './water-lights.js';
import { atmosphere } from './atmosphere.js';
import { reefBed, shoals } from './littoral.js';
import { swash } from './weather-light.js';
import * as THREE from 'three';
import { mountSceneModel } from './close-models.js';
import { beachEntry, beachHeight, waterEntry } from './beach.js';
import { groundById, memorialIsland } from './islands.js';

const beach = groundById.get('beach-island');
export const seaLevel = -.5;
const surfZ = waterEntry + (waterEntry - beachEntry) * (.5 + beachHeight(waterEntry)) / (1.65 - beachHeight(waterEntry));

const coastVertex = `
  attribute float rockiness;
  uniform vec3 selectedShore;
  varying float shoreLight;
  uniform vec3 beachSurf;
  varying vec3 seaPoint;
  varying vec3 bedProfile;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.);
    vec2 shore = world.xz-beachSurf.xz;
    if (abs(shore.x)<5.1 && abs(shore.y)<1.6) {
      world.y += (1.-smoothstep(3.18,4.52,abs(shore.x)))*max(0.,-shore.y)*${((1.65-beachHeight(waterEntry))/(waterEntry-beachEntry)).toFixed(6)};
    }
    seaPoint = world.xyz;
    bedProfile = vec3(uv, rockiness);
    // Match the parent terrain's origin once per vertex. Even closely
    // spaced islands sharing this material keep independent coastlines.
    shoreLight = selectedShore.y * (1. - step(.01, distance(modelMatrix[3].xz, selectedShore.xz)));
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const oceanVertex = `
  uniform mat4 oceanToWorld;
  #ifdef MAP_SURFACE
    uniform float waterLevel;
  #endif
  varying vec4 rayNear, rayFar;
  void main() {
    rayNear = oceanToWorld * vec4(position.xy, -1., 1.);
    rayFar = oceanToWorld * vec4(position.xy, 1., 1.);
    gl_Position = vec4(position.xy, 0., 1.);
    #ifdef MAP_SURFACE
      // Parallel rays make depth affine over the quad. Let the depth
      // buffer reject land before evaluating the full water shader.
      gl_Position.z = 2. * (waterLevel-rayNear.y)/(rayFar.y-rayNear.y) - 1.;
    #endif
  }
`;

const oceanFragment = `
  #ifdef COAST
    varying vec3 seaPoint;
    varying vec3 bedProfile;
    uniform sampler2D seabed;
    uniform bool seeBottom;
    uniform vec3 quietCoast;
    varying float shoreLight;
  #else
    uniform float waterLevel;
    varying vec4 rayNear, rayFar;
  #endif
  uniform sampler2D dockLights, waveField;
  uniform bool fineRipples;
  #ifndef COAST
    uniform bool distantWater;
  #else
    const bool distantWater = false;
  #endif
  uniform float moonlight;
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
      float distanceAlongRay = abs(span.y) > .00001 ? below / span.y : 2.;
    #ifndef MAP_SURFACE
      if (below < 0. && span.y >= 0.) discard;
      // A near plane can cut through the water when the view blends toward the horizon.
      // Keep the water in those pixels and use its true projected depth everywhere else.
      float nearHeight = rayNear.y - waterLevel * rayNear.w;
      float farHeight = rayFar.y - waterLevel * rayFar.w;
      if (below >= 0. && span.y <= 0.) gl_FragDepth = 0.;
      else if (distanceAlongRay >= 1.) gl_FragDepth = 1.;
      else gl_FragDepth = nearHeight / (nearHeight - farHeight);
    #endif
      float sampleLimit = 1450. / length(span);
      vec3 seaPoint = start + span * clamp(distanceAlongRay, -sampleLimit, sampleLimit);
      seaPoint.y = waterLevel;
    #endif
    vec2 p = seaPoint.xz;
    // Detail is filtered in world units per pixel, including phone overview scales.
    float footprint = length(fwidth(p));
    float closeWater = 1. - smoothstep(.055, .32, footprint);
    vec2 across = vec2(-wind.y, wind.x);
    vec2 warped = p + vec2(sin(p.y * .111 + p.x * .051), cos(p.x * .088 - p.y * .064)) * 6.1;
    vec3 swell = wave(warped, wind, .27, .57, .057, 0.);
    vec3 waves = swell;
    waves += wave(warped, normalize(wind + across * 1.24), .73, .93, .044, 2.39);
    waves += wave(warped, normalize(wind - across * .89), 1.63, 1.72, .017, 4.2);
    if (highWaves) waves += wave(p, normalize(wind + across * 1.90), 3.74, 2.35, .0075, .8);
    ${ripples}
    float slope = windForce * mix(.25, .69, closeWater);
    vec2 tilt = -waves.xy * slope + windForce * (wind * roughness * .105 + across * (chop-crest) * .033);
    vec3 normal = normalize(vec3(tilt.x, 1., tilt.y));
    vec3 eye = isOrthographic ? normalize(eyeDirection) : normalize(cameraPosition - seaPoint);
    float cosine = clamp(dot(normal, eye),0.,1.);
    float fresnel = .024 + .976 * pow(1. - cosine, 4.25);
    float highlight = max(0., dot(reflect(-lightDirection, normal), eye));
    float gloss = pow(highlight, 108.);
    float sheen = pow(highlight, 22.);
    float waveShade = .98 + (waves.z * .17 + dot(waves.xy, wind) * .12) * (.24 + .76 * closeWater);
    waveShade += .019 * sin(warped.x*.039 + time*.058) * cos(warped.y*.072 - time*.045);
    float sunlight = (1. - cloudCover*.8) * (1. - dark);
    // A cool trough and a shallower blue-green shelf keep the current
    // legible at map scale without whitening the whole sea in overcast light.
    float clarity = (1.-cloudCover*.55) * (1.-rain*.46);
    vec3 color = mix(waterDeep, waterShelf, depthBand * clarity * mix(.30,.12,dark));
    #ifdef COAST
      vec3 offshore = color;
      ${shoals}
      // Follow the actual reef slope, including raised banks. At overview
      // range this broad colour change replaces subpixel foam.
      float sandEdge = smoothstep(.09,.96,mix(bedProfile.x,depth*.33,.41)+.07*roughness);
      vec3 lagoon = mix(waterShelf,offshore,sandEdge);
      float clearness = smoothstep(.12,.60,1.-sandEdge)*clarity;
      lagoon += vec3(.036,.105,.071)*clearness*(1.-dark)*(1.-.76*reef);
      float through = (.12+.14*shatter + .39*closeWater*reef + .12*clearness)*(1.-sandEdge);
      color = mix(lagoon,color,through);
    #endif
    color *= waveShade * (1.+.34*roughness*windForce);
    color = mix(color,skyReflection,min(.84, .04 + fresnel*.81));
    color += skyReflection * .22 * smoothstep(.15,.44,roughness) * clarity;
    color += lightTint * (gloss*.125 + sheen*.018) * (1.-cloudCover*.80) * mix(1.,.38,dark);
    // In daylight all contributions here are zero after filtering. The
    // branch is uniform across the draw, including derivatives and samples.
    if (!distantWater || warmth > 0. || moonlight > 0. || dark > .50) {
      // Orthographic rays are parallel. Shape the glitter path in world space,
      // narrowing the bright flecks toward the direction of the setting sun.
      float along = dot(p, sunBearing);
      float side = dot(p, vec2(sunBearing.y, -sunBearing.x));
      // A wide view resolves the swell but not individual streaks. Filter
      // their warped phase too, or a camera turn leaves horizontal dashes.
      float glitterPhase = 0., detail = 0.;
      if (!distantWater) {
        glitterPhase = along * 2.6 + 18. * waves.z - time * 1.32;
        detail = (1. - smoothstep(.09, .48, footprint)) * (1. - smoothstep(.58, 2.3, fwidth(glitterPhase)));
      }
      vec3 glitterWave = mix(swell, waves, detail);
      float lane = (side + 7.*(eddy-.5) + 43. * glitterWave.z + 9. * glitterWave.x) / (24. + .12 * abs(along));
      float path = exp(-lane * lane) * smoothstep(-110., 58., along);
      // At grazing angles favour the reflected solar direction. Orthographic
      // views keep a narrow path of short-lived glints in world coordinates.
      float glint = 0.;
      if (!distantWater) {
        float spark = smoothstep(.325,.564,.61*(capillary-.5)+.87*(spray-.5)+.25*(crest-.5)+.19*(chop-.5));
        glint = (.035+.57*max(path,sheen)) * spark * surfaceDetail * surfaceDetail;
        color += lightTint * glint * sunlight * clarity;
      }
      float facets = smoothstep(.018, .085, glitterWave.z + dot(glitterWave.xy, sunBearing) * .63);
      float sparkle = .055 + facets * .075;
      if (!distantWater) {
        float streak = .5 + .5 * sin(glitterPhase);
        float broken = mix(.35, .12+1.36*shatter, surfaceDetail);
        sparkle = mix(sparkle, facets * streak * streak * broken, detail);
      }
      color += vec3(1., .48, .14) * warmth * path * (.118 + sparkle * (.14 + .32 * closeWater));
      // Share the filtered swell path with the moon, without leaving bright
      // dashes in the overview. Moon and sun use the same sky bearing.
      color += vec3(.40,.68,1.) * moonlight * (path * (.024 + sparkle * (.031 + .084 * closeWater)) + .24*glint);
      if (dark > .50) {
        // Reverse-project two samples toward the waterfront from this water
        // pixel. Pitch shortens the reflection; swell splits the highlights.
        vec2 reach = eye.xz * clamp(1. / max(.32,eye.y),1.,2.65);
        vec2 scatter = glitterWave.xy * (5. + 3. * windForce) + reach * (glitterWave.z * 10.);
        vec2 uv = (p + scatter + vec2(144.,240.)) / vec2(288.,384.);
        vec2 shift = reach / vec2(288.,384.);
        float lamps = texture2D(dockLights,uv-shift*1.18).r
                   + .72 * texture2D(dockLights,uv-shift*2.88).r;
        float shimmer = .35;
        if (!distantWater) {
          float band = dot(p, eye.xz) * 36. + 76. * waves.z - time * 2.4;
          float crossWave = sin(dot(p,vec2(7.5,9.2)) + time*1.37 + 29. * waves.z);
          float line = smoothstep(.03,1.20,sin(band + crossWave) + .59*sin(.613*band - 2.*crossWave));
          float filterLine = 1. - smoothstep(.035,.095,footprint);
          shimmer = mix(.35,.12 + .79 * shatter * shatter,detail)
                        * mix(1.,.49 + 1.57 * line,filterLine);
        }
        float amber = lamps * shimmer * smoothstep(.50,.82,dark) * (.14 - .052*rain);
        color += vec3(1.,.51,.18) * amber * (.42 + .58*closeWater);
      }
      color += lightTint * (1. - cloudCover) * (.0035 - .0025 * dark) * sparkle * closeWater;
    }
    #ifdef COAST
      ${swash}
      color = mix(color,spindrift,breaker*shatter*(1.-.944*dark));
      float sandFade=1.;
      vec2 bay=p-beachSurf.xz;
      if (abs(bay.x)<5. && abs(bay.y)<2.) {
        float sandy=1.-smoothstep(3.3,4.7,abs(bay.x));
        float scallop=.027*sin(bay.x*9.8+time*.52)+.17*sin(bay.x*1.84+time*.33) + .061*sin(bay.x*4.1-time*.59);
        float channel=1.-smoothstep(2.24,3.55,abs(bay.x));
        float toe=bay.y+.12+channel*(.53+scallop+.19*sin(time*.75+bay.x*1.12)+.14*sin(time*.079));
        float thin=smoothstep(-.037,mix(.145,.58,channel),toe);
        float wet=smoothstep(-.39,-.01,toe);
        float froth=(1.-smoothstep(.012,.110,abs(toe)))*(.45+.28*sin(bay.x*10.+time*.86)+.11*sin(23.*bay.x-time));
        float flecks=(1.-smoothstep(.009,.085,abs(toe-.22+.048*sin(bay.x*7.+time))))*.24;
        float lace=clamp(froth+flecks,0.,1.)*channel;
        float edge=smoothstep(-1.39,-1.10,bay.y);
        sandFade=mix(1.,edge*(.19*wet+.81*thin+.55*lace),sandy);
        color=mix(color,vec3(.095,.103,.089)*(1.-dark*.65),sandy*(1.-thin)*.71);
        color=mix(color,vec3(.92,.98,.90)*(1.-dark*.76),sandy*lace*.96);
      }
    #endif
    if (rain > 0. && closeWater > .01) {
      vec2 cell = floor(p*.77);
      vec2 seed = fract(sin(vec2(dot(cell,vec2(19.2,75.1)),dot(cell,vec2(46.3,9.7))))*1853.5);
      float age = fract(time*.75 + seed.y);
      float radius = length(fract(p*.77) - .28 - seed*.44);
      float width = .030 + .32 * footprint;
      float ring = 1.-smoothstep(.004,width,abs(radius - age*.25));
      float ripple = smoothstep(.04,.19,age) * (1.-smoothstep(.42,1.,age));
      color += skyReflection * ring * rain * closeWater * (.0063/width) * ripple * step(.52,seed.x);
    }
    float depthFromEye = dot(cameraPosition - seaPoint, eyeDirection);
    float veil = smoothstep(hazeDepth.x, hazeDepth.y, depthFromEye);
    float drift = .5 + .5 * sin(p.x * .052 + p.y * .11 + waves.z + time * .048);
    color = mix(color, skyline, min(.92, veil + mist * (.028 + drift * .027)));
    float distant = length(seaPoint.xz - cameraPosition.xz);
    color = mix(color, skyline, smoothstep(328., 760., distant));
    #ifdef COAST
      ${littoralMist}
      if (shoreLight > .0) {
        float line = 1. - smoothstep(.045,.145,abs(bedProfile.x-.23));
        float aura = 1. - smoothstep(.14,.80,bedProfile.x);
        color += shoreLight * (line * vec3(.98,.65,.23) + aura * vec3(.24,.44,.30));
      }
      float shoreFade = 1. - smoothstep(.44, .99, bedProfile.x);
      gl_FragColor = vec4(color, sandFade * shoreFade * (1. - smoothstep(610., 740., distant)));
    #else
      gl_FragColor = vec4(color, 1.);
    #endif
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createOcean() {
  const uniforms = {
    waveField: { value: waveField() }, fineRipples: { value: true },
    moonlight: { value: 0 }, dockLights: { value: null },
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
    uniforms: { ...uniforms, distantWater: {value:false}, oceanToWorld: { value: oceanToWorld }, waterLevel: { value: seaLevel } },
    vertexShader: oceanVertex, fragmentShader: oceanFragment
  });
  const coastMaterial = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, seabed: { value: reefBed() }, seeBottom,
      selectedShore: { value: new THREE.Vector3() },
      quietCoast: { value:new THREE.Vector3(memorialIsland.x, memorialIsland.z, memorialIsland.radius*1.53) }
    },
    vertexShader: coastVertex, fragmentShader: oceanFragment,
    defines: { COAST: 1 }, transparent: true, forceSinglePass: true, depthWrite: false, side: THREE.DoubleSide
  });
  let surface, covered = false;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), oceanMaterial);
  mesh.frustumCulled = false;
  mesh.onBeforeRender = (renderer, scene, camera) => {
    // In a parallel projection every pixel shares the same footprint. Skip
    // both fine texture lookups when even the shortest axis is undersampled.
    const distant = oceanMaterial.uniforms.distantWater;
    distant.value = false;
    if (camera?.isOrthographicCamera) {
      const {height,width} = renderer.getRenderTarget?.() ?? renderer.domElement;
      const pixel = (camera.top-camera.bottom) / (camera.zoom*height);
      const shortest = width ? Math.min(pixel,(camera.right-camera.left)/(camera.zoom*width)) : pixel;
      uniforms.fineRipples.value = shortest < .33 * Math.SQRT1_2;
      // Projecting a pixel onto a plane along parallel sight lines can
      // only enlarge its world footprint. All detail terms vanish by .48.
      // Keep a rounding margin and exclude endpoints clamped at 1450.
      distant.value = covered && camera.far-camera.near < 1449 &&
        shortest * Math.SQRT2 >= .50 && width > 0 && height > 0;
    } else uniforms.fineRipples.value = true;
    if (uniforms.dark.value > .5 && !uniforms.dockLights.value)
      uniforms.dockLights.value = waterLights(scene);
  };
  mesh.renderOrder = -9;
  mesh.raycast = () => {};
  return {
    mesh, coastMaterial,
    selectCoast(site, power) {
      const glow = coastMaterial.uniforms.selectedShore.value;
      if (!site || site.id === memorialIsland.id) glow.y = 0;
      else glow.set(site.x, power, site.z);
    },
    weather(data, wet) {
      const angle = ((data?.windDirection ?? 253) + 180) * Math.PI / 180;
      uniforms.rain.value = wet ? THREE.MathUtils.clamp(.45 + (data?.rain ?? 0)*.14, .45, 1) : 0;
      uniforms.wind.value.set(Math.sin(angle), -Math.cos(angle));
      uniforms.cloudCover.value = THREE.MathUtils.clamp((data?.cloud ?? 25) / 100, 0, 1);
      uniforms.windForce.value = THREE.MathUtils.clamp(.72 + (data?.wind ?? 7) * .034 + (wet ? .27 : 0), .72, 1.65);
    },
    sky(state, direction, horizon, air = atmosphere(state)) {
      uniforms.dark.value = air.dark;
      uniforms.warmth.value = air.warmth;
      uniforms.moonlight.value = state.night ? THREE.MathUtils.smoothstep(air.dark,.5,1)
        * (.36 + .64*state.altitude) * (1 - .95*uniforms.cloudCover.value) * (air.wet ? .24 : 1) : 0;
      uniforms.mist.value = air.mist;
      uniforms.sunBearing.value.set(direction.x, direction.z).normalize();
      // Summer clarity is a palette adjustment, with no extra wave
      // layers. Cloud cover and sunset damp it before night takes over.
      const clear=air.season==='summer'&&!air.wet?(1-uniforms.cloudCover.value)*(1-air.warmth)*(1-air.dark):0;
      uniforms.waterDeep.value.set('#085376').lerp(new THREE.Color('#086c8d'),clear).lerp(new THREE.Color('#0d2946'),air.dark);
      uniforms.waterShelf.value.set('#23a3a2').lerp(new THREE.Color('#37bfb5'),clear).lerp(new THREE.Color('#236075'),air.dark);
      uniforms.skyReflection.value.copy(air.zenith).lerp(horizon, .20 + air.warmth * .26);
      uniforms.skyline.value.copy(horizon);
      uniforms.lightDirection.value.copy(direction);
      uniforms.lightTint.value.copy(air.direct);
    },
    frame(seconds, camera, close = true, fog, mobile = false, overview = mobile) {
      if (fog) uniforms.hazeDepth.value.set(fog.near, fog.far);
      uniforms.time.value = seconds;
      uniforms.highWaves.value = close;
      seeBottom.value = close;
      camera.getWorldDirection(uniforms.eyeDirection.value).negate();
      oceanToWorld.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
      // Test both clipping planes at all four corners. Use the original
      // ray-depth path for any crossing, including street and ride cameras.
      const m = oceanToWorld.elements, margin = Math.abs(m[1]) + Math.abs(m[5]) + .01;
      covered = (mobile || overview) && camera.isOrthographicCamera &&
        m[13]-m[9]-margin > seaLevel && m[13]+m[9]+margin < seaLevel;
      // The desktop MSAA coastline uses per-fragment depth. Switching it
      // to per-sample interpolated depth changes the shoreline coverage.
      const clear = covered && mobile;
      if (clear && !surface) surface = new THREE.ShaderMaterial({
        uniforms: oceanMaterial.uniforms, vertexShader: oceanVertex, fragmentShader: oceanFragment,
        defines: { MAP_SURFACE: 1 }
      });
      mesh.material = clear ? surface : oceanMaterial;
      mesh.renderOrder = clear ? 4 : -9;
      return Boolean(covered && mesh.visible);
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
    group, dome: sky, horizon, direction, ready,
    update(state, weather, air = atmosphere(state, weather)) {
      const overcast = THREE.MathUtils.clamp((weather?.cloud ?? 25) / 100, 0, 1);
      horizon.copy(air.horizon);
      zenith.copy(air.zenith);
      sky.material.uniforms.glow.value = air.warmth;
      const azimuth = state.azimuth ?? (-.226 + (state.phase - .5) * 1.55);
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
