import * as THREE from 'three';
import { naturalSurfaceTest } from './city-surfaces.js';
import { urbanPlots } from './city-beautification.js';
import { places } from './places.js';
import { waterEntry } from './beach.js';
import { districtDesigns, patternCodes } from './district-designs.js';
import { districtPlots } from './district-layout.js';
import { forecourts, harborSquares } from './streetscape-plan.js';
import { streetLayout } from './street-layout.js';
import { buildStreetEdges } from './street-edges.js';

const layers = ['asphalt', 'concrete', 'stone', 'brick'];
const textures = new Map();
const pavementDetails = { value: true };

export function showPavementDetails(close) {
  pavementDetails.value = close;
}

function loadMaterialTiles(invalidate) {
  if (textures.size) return;
  const loader = new THREE.TextureLoader();
  for (const name of layers) for (const channel of ['color', 'normal']) {
    const tile = loader.load(import.meta.env.BASE_URL + `terrain/${name}-${channel}.webp`, invalidate);
    tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
    tile.anisotropy = 4;
    if (channel === 'color') tile.colorSpace = THREE.SRGBColorSpace;
    textures.set(name + channel, tile);
  }
}

function paintMask(island, extent) {
  const side = island.radius > 20 ? 768 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const coverage = new Uint8Array(side * side * 4);
  const plots = new Map(['square', 'path', 'edging', 'asphalt', 'stripe', 'tracks', 'court', 'court-mark'].map(layer => [layer, []]));
  const natural = naturalSurfaceTest(island);
  if (natural) for (let row = 0; row < side; row++) for (let col = 0; col < side; col++) {
    const x = ((col + .5) / side * 2 - 1) * extent;
    const z = ((row + .5) / side * 2 - 1) * extent;
    if (natural(x, z)) coverage[(row * side + col) * 4] = 255;
  }

  function square([x, z, w, d], layer) {
    plots.get(layer).push(() => ctx.fillRect(x - w / 2, z - d / 2, w, d));
  }
  function patch([x, z, w, d], radius = .64) {
    plots.get('square').push(() => {
      ctx.beginPath();
      ctx.roundRect(x - w / 2, z - d / 2, w, d, Math.min(radius, w / 2, d / 2));
      ctx.fill();
    });
  }
  function stroke(lines, width, layer) {
    plots.get(layer).push(() => {
      ctx.beginPath();
      for (const line of lines) {
        ctx.moveTo(...line[0]);
        for (const point of line.slice(1)) ctx.lineTo(...point);
      }
      ctx.lineWidth = width;
      ctx.stroke();
    });
  }
  if (island.biome !== 'beach') {
    const { walks, vehicle } = streetLayout(island);
    const court = forecourts[island.id];
    if (court) patch(court, island.id === 'plaza' ? 2.15 : 1.08);
    const [x, z, w, d] = districtPlots[island.id];
    patch([x, z, w, d]);
    for (const { local, size } of urbanPlots[island.id] ?? []) patch([...local, ...size]);
    for (const place of places) {
      if (place.island !== island.id) continue;
      const [px, pz] = place.local, [width, depth] = place.size;
      if (['park', 'harbor', 'lookout'].includes(place.model)) patch([px, pz, width, depth], .90);
      if (place.model !== 'court') continue;
      square([px, pz, width, depth], 'court');
      const left = px - width / 2 + .1, right = px + width / 2 - .1;
      const back = pz - depth / 2 + .12, front = pz + depth / 2 - .12;
      stroke([[[left, back], [right, back], [right, front], [left, front], [left, back]],
        [[px, back], [px, front]]], .067, 'court-mark');
    }
    if (['gender', 'migration', 'disability'].includes(island.id)) {
      const tactile = island.id === 'disability';
      const center = tactile ? court[0] : x;
      const lineZ = tactile ? court[1] + court[3] / 2 - .24 : z - d * .33;
      stroke([[[center - w * .45, lineZ], [center + w * .45, lineZ]]], tactile ? .26 : .20, 'path');
    }
    if (island.id === 'plaza') {
      const [cx, cz, width, depth] = court;
      const arc = Array.from({ length: 31 }, (_, i) => {
        const angle = (i / 30 - .5) * Math.PI;
        return [cx + Math.sin(angle) * width * .37, cz + Math.cos(angle) * depth * .33];
      });
      stroke([arc], .20, 'path');
    }
    if (island.biome === 'okinawa') {
      for (const plot of harborSquares) square(plot, 'square');
      const road = vehicle.line;
      stroke(Array.from({ length: 70 }, (_, i) => road.slice(i * 4, i * 4 + 3)), .065, 'stripe');
      for (const start of [39, 78, 124, 172, 203, 234, 255]) {
        for (const offset of [.31, .61]) {
          const marks = road.slice(start, start + 14).map(([x, z], i) => {
            const [ax, az] = road[start + i - 1], [bx, bz] = road[start + i + 1];
            const span = offset / Math.hypot(bx - ax, bz - az);
            return [x + (bz - az) * span, z - (bx - ax) * span];
          });
          stroke([marks], .078, 'tracks');
        }
      }
    }
    for (const { lines, width } of walks) {
      stroke(lines, width + .18, 'edging');
      stroke(lines, width, 'path');
    }
    if (vehicle) {
      stroke([vehicle.line], vehicle.width + .25, 'edging');
      stroke([vehicle.line], vehicle.width, 'asphalt');
      if (island.biome !== 'okinawa') stroke([vehicle.line], .055, 'stripe');
    }
  }

  function paint(target, channels, first = 0) {
    for (const [index, layer] of channels.entries()) {
      if (!plots.get(layer).length) continue;
      ctx.resetTransform();
      ctx.clearRect(0, 0, side, side);
      const scale = side / (extent * 2);
      ctx.setTransform(scale, 0, 0, scale, side / 2, side / 2);
      ctx.lineJoin = ctx.lineCap = 'round';
      for (const draw of plots.get(layer)) draw();
      const pixels = ctx.getImageData(0, 0, side, side).data;
      for (let i = 0; i < target.length; i += 4) target[i + index + first] = pixels[i + 3];
    }
    const mask = new THREE.DataTexture(target, side, side);
    mask.magFilter = mask.minFilter = THREE.LinearFilter;
    mask.needsUpdate = true;
    return mask;
  }
  const ground = paint(coverage, ['square', 'path', 'edging'], 1);
  const traffic = plots.get('asphalt').length ? paint(new Uint8Array(coverage.length), ['asphalt', 'stripe', 'tracks']) : null;
  const recreation = plots.get('court').length ? paint(new Uint8Array(coverage.length), ['court', 'court-mark']) : null;
  return { ground, traffic, recreation };
}

const fragment = `
  varying vec2 groundXZ;
  uniform sampler2D streetMask;
  #ifdef VEHICLE_LANES
    uniform sampler2D vehicleMask;
  #endif
  #ifdef RECREATION_COURT
    uniform sampler2D recreationMask;
  #endif
  uniform float streetExtent;
  uniform vec3 groundColor, squareColor, pathColor;
  uniform int pavingPattern;
  uniform bool pavementDetails;
  ${layers.map(name => `uniform sampler2D ${name}Color, ${name}Normal;`).join('\n')}
  vec3 groundPaint, groundNormal;
  float grain(vec3 tile) { return dot(tile, vec3(.24,.64,.12)); }
  float joint(vec2 p, vec2 scale, float stagger) {
    vec2 tile = p / scale;
    tile.x += mod(floor(tile.y), 2.) * stagger;
    vec2 edge = min(fract(tile), 1. - fract(tile)) * scale;
    float aa = min(.10, .66 * length(fwidth(p)));
    return (1. - smoothstep(.011, .022 + aa, min(edge.x, edge.y))) * (1. - smoothstep(.040, .20, aa));
  }
  float patternRelief(vec2 p) {
    if (pavingPattern == 0) {
      vec2 r = mat2(.707, -.707, .707, .707) * p;
      float block = mod(floor(r.x / .36) + floor(r.y / .36), 6.);
      float edge = block < 3. ? joint(r, vec2(1.08, .36), .33) : joint(r.yx, vec2(1.08, .36), .33);
      return -edge * .28;
    }
    if (pavingPattern == 1) {
      vec2 cell = floor(p * 25.);
      float fleck = fract(sin(dot(cell, vec2(29.15, 7.33))) * 7403.);
      return (step(.86, fleck) - step(fleck, .075)) * .14 * (1. - smoothstep(.04, .17, length(fwidth(p))));
    }
    if (pavingPattern == 2) return -.26 * joint(p, vec2(1.68, .49), .5);
    if (pavingPattern == 3) return -.18 * joint(p, vec2(1.68, 1.24), 0.);
    if (pavingPattern == 4) return -.20 * joint(p, vec2(.63, .63), 0.);
    if (pavingPattern == 5) return .035 * sin(p.x * 2.3 + cos(p.y * 3.4)) - .14 * joint(p, vec2(2.10, 1.6), .5);
    if (pavingPattern == 6) return -.29 * joint(p, vec2(.62, .33), .5);
    if (pavingPattern == 7) return .055 * sin(p.x * .52 + sin(p.y * .97));
    if (pavingPattern == 8) return -.30 * joint(p, vec2(.58, .35), .5);
    if (pavingPattern == 9) return -.24 * joint(p, vec2(.30, 2.3), .5) + .07 * sin(p.x * 96. + sin(p.y * 1.43));
    return 0.;
  }
`;

export function applyStreetSurface(island, ground, invalidate) {
  const design = districtDesigns[island.id];
  if (!design) return;
  loadMaterialTiles(invalidate);
  const extent = 1.34 * island.radius * Math.max(1, island.along);
  const mask = paintMask(island, extent);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .93, side: THREE.DoubleSide });
  if (mask.traffic) material.defines = { ...material.defines, VEHICLE_LANES: 1 };
  if (mask.recreation) material.defines = { ...material.defines, RECREATION_COURT: 1 };
  const [, groundTone, squareTone, pathTone, pattern] = design;
  material.onBeforeCompile = shader => {
    shader.uniforms.streetMask = { value: mask.ground };
    if (mask.traffic) shader.uniforms.vehicleMask = { value: mask.traffic };
    if (mask.recreation) shader.uniforms.recreationMask = { value: mask.recreation };
    shader.uniforms.pavementDetails = pavementDetails;
    shader.uniforms.streetExtent = { value: extent };
    shader.uniforms.groundColor = { value: new THREE.Color(groundTone) };
    shader.uniforms.squareColor = { value: new THREE.Color(squareTone) };
    shader.uniforms.pathColor = { value: new THREE.Color(pathTone) };
    shader.uniforms.pavingPattern = { value: patternCodes[pattern] };
    for (const name of layers) {
      shader.uniforms[name + 'Color'] = { value: textures.get(name + 'color') };
      shader.uniforms[name + 'Normal'] = { value: textures.get(name + 'normal') };
    }
    shader.vertexShader = 'varying vec2 groundXZ;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      groundXZ = position.xz;
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + fragment);
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 maskUV = groundXZ / (2.0 * streetExtent) + .5;
      vec4 coverage = texture2D(streetMask, maskUV);
      vec2 uv = vec2(groundXZ.x, -groundXZ.y);
      vec3 neutralNormal = vec3(.5,.5,1.);
      groundNormal = neutralNormal;
      if (pavingPattern == 11) {
        float sand = grain(texture2D(concreteColor, uv / 2.3).rgb);
        float tide = smoothstep(${(waterEntry - 2.45).toFixed(2)}, ${waterEntry.toFixed(2)},
          groundXZ.y + sin(groundXZ.x * 1.1) * .13);
        float dunes = sin(groundXZ.y * 12.0 + sin(groundXZ.x * 1.20) * 1.9);
        float ripple = dunes * (1. - smoothstep(.012, .10, length(fwidth(uv))));
        groundPaint = mix(groundColor, squareColor, tide) * (.92 + sand * .26 + ripple * .032);
        groundNormal = mix(neutralNormal, texture2D(concreteNormal, uv / 2.3).xyz, .39);
        groundNormal.y += ripple * .022;
      } else {
        bool campus = pavingPattern == 0;
        bool bricks = pavingPattern == 6 || campus && coverage.b > .4;
        bool rock = pavingPattern == 2 || pavingPattern == 8;
        vec2 slateUV = uv / 3.4;
        vec3 tile = bricks ? texture2D(brickColor, uv / 2.35).rgb :
          rock ? texture2D(stoneColor, slateUV).rgb : texture2D(concreteColor, slateUV).rgb;
        vec3 walls = mix(groundColor, squareColor, coverage.g);
        #ifdef RECREATION_COURT
          vec2 court = texture2D(recreationMask, maskUV).rg;
          vec3 playingSurface = mix(vec3(.065,.206,.329), vec3(.73,.62,.40), court.g);
          walls = mix(walls, playingSurface, court.r);
        #endif
        vec3 base = mix(walls, pathColor, coverage.b);
        float edging = coverage.a * (1. - max(coverage.g, coverage.b));
        float structure = 0.;
        if (pavementDetails) {
          vec3 n = bricks ? texture2D(brickNormal, uv / 2.35).xyz :
            rock ? texture2D(stoneNormal, slateUV).xyz : texture2D(concreteNormal, slateUV).xyz;
          float islandJoints = patternRelief(uv);
          float jointStrength = -.14 * joint(uv, vec2(1.22,.76), .48);
          structure = campus ? mix(jointStrength, islandJoints, coverage.b) :
            mix(islandJoints, jointStrength, coverage.b);
          groundNormal = mix(neutralNormal, n, pavingPattern == 5 ? .32 : .77);
        }
        groundPaint = base * (.94 + grain(tile) * .32 + structure) * (1. - edging * .26);
        float planted = coverage.r * (1. - max(coverage.g, coverage.b));
        groundPaint = mix(groundPaint, diffuseColor.rgb * (.88 + grain(tile) * .25), planted);
        #ifdef VEHICLE_LANES
          vec3 lanes = texture2D(vehicleMask, maskUV).rgb;
          if (lanes.r > .003) {
            float asphaltGrain = grain(texture2D(asphaltColor, uv / 2.55).rgb);
            vec3 asphalt = vec3(.059,.069,.075) * (.82 + asphaltGrain * .54 - lanes.b * .28);
            asphalt = mix(asphalt, vec3(.60,.42,.23), lanes.g * .92);
            groundPaint = mix(groundPaint, asphalt, lanes.r);
            groundNormal = mix(groundNormal, texture2D(asphaltNormal, uv / 2.55).xyz, lanes.r);
          }
        #endif
      }
      diffuseColor.rgb = groundPaint;
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      vec3 groundSlope = groundNormal * 2.0 - 1.0;
      vec3 groundTangent = normalize(mat3(viewMatrix) * vec3(1., 0., 0.));
      vec3 groundBitangent = normalize(cross(normal, groundTangent));
      normal = normalize(normal + .27 * (groundTangent * groundSlope.x + groundBitangent * groundSlope.y));
    `);
  };
  material.customProgramCacheKey = () => 'street-pavement';
  const materials = ground.children[0].material;
  materials[1] = material;
  if (island.biome !== 'beach') {
    materials[0] = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .97, side: THREE.DoubleSide });
    materials[0].onBeforeCompile = shader => {
      shader.vertexShader = 'varying vec2 retainingUV;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nretainingUV = uv;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 retainingUV;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        vec2 joints = retainingUV / vec2(1.04, .40);
        joints.x += mod(floor(joints.y), 2.) * .5;
        vec2 edge = min(fract(joints), 1. - fract(joints));
        float line = 1. - smoothstep(.025, .025 + min(.22, length(fwidth(joints))), min(edge.x, edge.y));
        float block = fract(sin(dot(floor(joints), vec2(17.25, 5.26))) * 1563.6);
        diffuseColor.rgb *= 1.02 + block * .14 - line * .23;
      `);
    };
  }
  return buildStreetEdges(island, ground);
}
