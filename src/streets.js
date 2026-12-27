import { bridgeHeads } from './scooter-bridge.js';
import { mineral } from './land-materials.js';
import * as THREE from 'three';
import { naturalSurfaceTest } from './city-surfaces.js';
import { urbanPlots } from './city-beautification.js';
import { places } from './places.js';
import { waterEntry } from './beach.js';
import { districtDesigns } from './district-designs.js';
import { pavingParameters, pavingShader } from './paving.js';
import { districtPlots } from './district-layout.js';
import { forecourts, harborSquares } from './streetscape-plan.js';
import { streetLayout } from './street-layout.js';
import { promenade, kerbBlocks, buildKerbs } from './promenade.js';
import { outdoorFootprints } from './outdoor-paths.js';
import { buildStreetEdges } from './street-edges.js';

const layers = ['asphalt', 'concrete', 'stone', 'brick'];
const textures = new Map();
const pavementDetails = { value: 1 };

const rainFilm = { value: 0 };
const rainSky = { value: new THREE.Color() };
const contactStrength = { value: 1 };
let lastRain = -Infinity;
export function showPavementDetails(amount, cutaway, air, now = Date.now()) {
  if (air?.wet) lastRain = now;
  rainFilm.value = cutaway ? 0 : 1 - THREE.MathUtils.smoothstep(now - lastRain, 0, 120000);
  if (air) rainSky.value.copy(air.horizon).lerp(air.zenith, .48);
  contactStrength.value = cutaway ? 0 : 1;
  pavementDetails.value = amount;
  return rainFilm.value;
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

function paintMask(island, extent, plan) {
  const side = island.radius > 20 ? 768 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const coverage = new Uint8Array(side * side * 4);
  const plots = new Map(['square', 'path', 'edging', 'asphalt', 'stripe', 'tracks', 'shoulder', 'court', 'court-mark', 'court-key'].map(layer => [layer, []]));
  const natural = island.biome !== 'village' && naturalSurfaceTest(island);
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
  if (island.biome === 'village') {
    for (const { lines, width } of streetLayout(island).walks) {
      stroke(lines, width + .38, 'edging');
      stroke(lines, width, 'path');
    }
  } else if (island.biome !== 'beach') {
    const { vehicle } = streetLayout(island);
    const { walks, landings } = plan;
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
      const arc = (cx, rx, rz, from, to) => Array.from({ length: 33 }, (_, i) => {
        const angle = from + (to - from) * i / 32;
        return [cx + rx * Math.cos(angle), pz + rz * Math.sin(angle)];
      });
      stroke([arc(px, .33, .33, 0, 2 * Math.PI)], .053, 'court-mark');
      for (const sign of [-1, 1]) {
        const end = sign < 0 ? left : right, foul = end - sign * 1.15;
        const angle = sign < 0 ? 0 : Math.PI;
        square([(end + foul) / 2, pz, 1.15, .84], 'court-key');
        stroke([[[end, pz - .42], [foul, pz - .42], [foul, pz + .42], [end, pz + .42]],
          arc(foul, .42, .42, angle - Math.PI / 2, angle + Math.PI / 2),
          arc(end, 1.82, 1.25, angle - Math.PI / 2, angle + Math.PI / 2)], .052, 'court-mark');
      }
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
      stroke(lines, width + .32, 'edging');
      stroke(lines, width, 'path');
    }
    // Flare the actual branch into the ring instead of stamping a disk
    // over each fork. The cut follows the incoming street bearing.
    for (const [x,z] of landings) {
      for (const line of walks[1].lines) {
        const [a,b]=line;
        const p=Math.hypot(a[0]-x,a[1]-z)<.01?b:Math.hypot(b[0]-x,b[1]-z)<.01?a:null;
        if(!p)continue;
        const reach=Math.min(1.16,Math.hypot(p[0]-x,p[1]-z));
        for(const [layer,margin] of [['edging',.16],['path',0]]) plots.get(layer).push(()=>{
          ctx.save();
          ctx.translate(x,z);
          ctx.rotate(Math.atan2(p[1]-z,p[0]-x));
          const half=walks[1].width/2+margin;
          ctx.beginPath();
          ctx.moveTo(0,-half-.39);
          ctx.quadraticCurveTo(reach*.6,-half,reach,-half);
          ctx.lineTo(reach,half);
          ctx.quadraticCurveTo(reach*.6,half,0,half+.39);
          ctx.fill();
          ctx.restore();
        });
      }
    }
    const head=bridgeHeads.find(h=>h.island.id===island.id);
    if(head) {
      const z=head.z-island.z;
      const link=[[[head.end-.05,z],[head.walk,z]]];
      stroke(link,1.89,'edging');
      stroke(link,1.74,'path');
    }
    if (vehicle) {
      stroke([vehicle.line], vehicle.width + .25, 'edging');
      stroke([vehicle.line], vehicle.width, 'asphalt');
      stroke([vehicle.line], vehicle.width - .32, 'shoulder');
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
  const traffic = plots.get('asphalt').length ? paint(new Uint8Array(coverage.length), ['asphalt', 'stripe', 'tracks', 'shoulder']) : null;
  const recreation = plots.get('court').length ? paint(new Uint8Array(coverage.length), ['court', 'court-mark', 'court-key']) : null;
  if (recreation) {
    recreation.generateMipmaps = true;
    recreation.minFilter = THREE.LinearMipmapLinearFilter;
    recreation.anisotropy = 4;
  }
  return { ground, traffic, recreation };
}

// A single low-resolution contact map per district, shared by the whole
// surface. No transparent planes intersect the pavement or the interior cut.
function contactMap(island, extent, blocks) {
  const side = 192, scale = side/(2*extent);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(scale,0,0,scale,side/2,side/2);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const block of blocks) {
    ctx.moveTo(...block[0]);
    for (let i=1; i<4; i++) ctx.lineTo(...block[i]);
    ctx.closePath();
  }
  for (const [width,alpha] of [[.46,.13],[.22,.24],[.08,.32]]) {
    ctx.lineWidth=width;
    ctx.globalAlpha=alpha;
    ctx.stroke();
  }
  ctx.beginPath();
  for (const b of outdoorFootprints(island)) {
    ctx.roundRect(b.minX-island.x+.36,b.minZ-island.z+.36,b.maxX-b.minX-.72,b.maxZ-b.minZ-.72,.26);
  }
  for (const [width,alpha] of [[1.96,.07],[1.42,.12],[.94,.17],[.55,.26],[.24,.38]]) {
    ctx.lineWidth=width;
    ctx.globalAlpha=alpha;
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY=false;
  return texture;
}

const fragment = `
  varying vec2 groundXZ;
  uniform sampler2D streetMask, streetContact, mineral;
  #ifdef VEHICLE_LANES
    uniform sampler2D vehicleMask;
  #endif
  #ifdef RECREATION_COURT
    uniform sampler2D recreationMask;
  #endif
  uniform float streetExtent;
  uniform vec3 groundColor, squareColor, pathColor;
  uniform int pavingPattern;
  uniform float pavementDetails, contactStrength, rainFilm;
  uniform vec3 rainSky;
  ${layers.map(name => `uniform sampler2D ${name}Color, ${name}Normal;`).join('\n')}
  vec3 groundPaint, groundNormal;
  float streetRoughness;
  float grain(vec3 tile) { return dot(tile, vec3(.24,.64,.12)); }
  ${pavingShader}
`;

export function applyStreetSurface(island, ground, invalidate) {
  const design = island.biome === 'village'
    ? [island.name, '#c09d70', '#e3ca94', '#fff0c7', ['earth', 'sand', '#f7dec0', 1, 0]] : districtDesigns[island.id];
  if (!design) return;
  loadMaterialTiles(invalidate);
  const extent = 1.34 * island.radius * Math.max(1, island.along);
  const plan = promenade(island);
  const blocks = kerbBlocks(island,plan);
  const contact = contactMap(island,extent,blocks);
  const mask = paintMask(island, extent, plan);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .93, side: THREE.DoubleSide });
  if (mask.traffic) material.defines = { ...material.defines, VEHICLE_LANES: 1 };
  if (mask.recreation) material.defines = { ...material.defines, RECREATION_COURT: 1 };
  const [, groundTone, squareTone, pathTone] = design;
  const { field, walk, accent, axis } = pavingParameters(design[4]);
  material.onBeforeCompile = shader => {
    shader.uniforms.rainFilm = rainFilm;
    shader.uniforms.mineral = mineral;
    shader.uniforms.rainSky = rainSky;
    shader.uniforms.contactStrength = contactStrength;
    shader.uniforms.streetContact = { value: contact };
    shader.uniforms.streetMask = { value: mask.ground };
    if (mask.traffic) shader.uniforms.vehicleMask = { value: mask.traffic };
    if (mask.recreation) shader.uniforms.recreationMask = { value: mask.recreation };
    shader.uniforms.pavementDetails = pavementDetails;
    shader.uniforms.streetExtent = { value: extent };
    shader.uniforms.groundColor = { value: new THREE.Color(groundTone) };
    shader.uniforms.squareColor = { value: new THREE.Color(squareTone) };
    shader.uniforms.pathColor = { value: new THREE.Color(pathTone) };
    shader.uniforms.pavingPattern = { value: field };
    shader.uniforms.walkFinish = { value: walk };
    shader.uniforms.inlay = { value: new THREE.Color(accent) };
    shader.uniforms.pavingAxis = { value: new THREE.Vector2(...axis) };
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
      vec2 bevel = vec2(0.);
      groundNormal = neutralNormal;
      streetRoughness = .93;
      float footprint = length(fwidth(uv)) * .7071;
      if (pavingPattern == 11) {
        float sand = grain(texture2D(concreteColor, uv / 2.3).rgb);
        float tide = smoothstep(${(waterEntry - 2.45).toFixed(2)}, ${waterEntry.toFixed(2)},
          groundXZ.y + sin(groundXZ.x * 1.1) * .13);
        float dunes = sin(groundXZ.y * 12.0 + sin(groundXZ.x * 1.20) * 1.9);
        float ripple = dunes * (1. - smoothstep(.012, .10, length(fwidth(uv))));
        groundPaint = mix(groundColor, squareColor, tide) * (.92 + sand * .26 + ripple * .066 + .044*sin(uv.x*2. + 2.*sin(uv.y*1.6)));
        groundNormal = mix(neutralNormal, texture2D(concreteNormal, uv / 2.3).xyz, .39);
        groundNormal.y += ripple * .022;
      } else {
        bool bricks = pavingPattern == 6;
        bool rock = pavingPattern == 2 || pavingPattern == 8;
        vec2 slateUV = uv / 3.4;
        vec3 tile = bricks ? texture2D(brickColor, uv / 2.35).rgb :
          rock ? texture2D(stoneColor, slateUV).rgb : texture2D(concreteColor, slateUV).rgb;
        vec3 walls = mix(groundColor, squareColor, coverage.g);
        #ifdef RECREATION_COURT
          vec3 court = texture2D(recreationMask, maskUV).rgb;
          vec3 courtPaint = mix(vec3(.032,.251,.244), vec3(.69,.19,.078), court.b);
          vec3 playingSurface = mix(courtPaint, vec3(.96,.90,.68), court.g);
        #endif
        vec2 p = mat2(pavingAxis.x,-pavingAxis.y,pavingAxis.y,pavingAxis.x)*uv;
        float grit = grain(tile)-.49;
        float polished = pavingPattern == 2 || pavingPattern == 10 || pavingPattern == 1 ? .64 : .89;
        streetRoughness = mix(polished,.79,coverage.b) + .16*grit;
        float px = footprint*length(pavingAxis);
        vec2 fieldSlope, walkSlope;
        vec3 field = finishTile(p, pavingPattern, walls, px, grit, fieldSlope);
        vec3 walk = finishTile(uv.yx, walkFinish, pathColor, footprint, grit, walkSlope);
        float rim = coverage.a * (1. - coverage.g*.82);
        vec3 trim = mix(groundColor*.44, pathColor*.75, .48);
        trim *= 1. + .32*grit;
        if (walkFinish == 11) {
          float sandDrift = sin(uv.x*1.13 + sin(uv.y*2.1)) * cos(uv.y*1.65);
          field = mix(field,vec3(.38,.44,.17),smoothstep(.1,1.,sandDrift + grit)*.55);
          trim = mix(field,walk,.44);
        }
        groundPaint = mix(field,trim,rim);
        groundPaint = mix(groundPaint,walk,coverage.b);
        float planted = coverage.r * (1. - max(coverage.b,max(coverage.g, coverage.a)));
        groundPaint = mix(groundPaint, diffuseColor.rgb * (1. + grit*.48), planted);
        vec2 axis = normalize(pavingAxis);
        fieldSlope = mat2(axis.x,axis.y,-axis.y,axis.x)*fieldSlope;
        bevel = mix(fieldSlope*(1.-rim)*(1.-planted),walkSlope.yx,coverage.b);
        if (pavementDetails > 0.) {
          vec3 n = bricks ? texture2D(brickNormal, uv / 2.35).xyz :
            rock ? texture2D(stoneNormal, slateUV).xyz : texture2D(concreteNormal, slateUV).xyz;
          groundNormal = mix(neutralNormal, n, pavementDetails*(.75-.39*coverage.b)*(1.-smoothstep(.07,.2,footprint)));
        }
        #ifdef RECREATION_COURT
          groundPaint = mix(groundPaint,playingSurface*(1.+.08*grit),court.r);
          groundNormal = mix(groundNormal,neutralNormal,court.r);
          bevel *= 1.-court.r;
        #endif
        #ifdef VEHICLE_LANES
          vec4 lanes = texture2D(vehicleMask, maskUV);
          if (lanes.r > .003) {
            bevel *= 1.-lanes.r;
            float asphaltGrain = grain(texture2D(asphaltColor, uv / 2.55).rgb);
            vec3 asphalt = vec3(.059,.069,.075) * (.68 + asphaltGrain * .91 - lanes.b * .28);
            asphalt *= .68 + .32*lanes.a;
            asphalt = mix(asphalt, vec3(.94,.72,.32), lanes.g * .94);
            groundPaint = mix(groundPaint, asphalt, lanes.r);
            groundNormal = mix(groundNormal, texture2D(asphaltNormal, uv / 2.55).xyz, lanes.r);
          }
        #endif
      }
      vec3 grit = texture2D(mineral,uv*.115).rgb - .5;
      groundPaint *= 1. + grit.r*.14 + grit.g*.095 + grit.b*.10;
      groundNormal.xy += grit.gb*.065;
      float contact = texture2D(streetContact, maskUV).a;
      float puddle = 0.;
      if (rainFilm > .001 && pavingPattern != 11) {
        // Stable depressions in island coordinates, softened when zooming out.
        vec2 poolUV = uv + groundNormal.xy * .12;
        float basin = sin(poolUV.x*1.63 + sin(poolUV.y*2.1)) * cos(poolUV.y*2.94 + .65*sin(poolUV.x*3.8));
        basin += .22 * sin(dot(poolUV, vec2(5.8, 7.4)));
        puddle = smoothstep(.62, .80, basin) * pavementDetails * (1. - contact);
        groundPaint *= 1. - rainFilm*(.18 + .21*puddle);
        groundNormal = mix(groundNormal, neutralNormal, rainFilm*(.28 + .68*puddle));
        streetRoughness = mix(streetRoughness,.49 - .32*puddle,rainFilm);
      }
      diffuseColor.rgb = groundPaint * (1. - contact * .97 * contactStrength);
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>',
      '#include <roughnessmap_fragment>\nroughnessFactor = clamp(streetRoughness, .53 - rainFilm*.37, 1.);');
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      if (rainFilm > .001 && pavingPattern != 11) {
        float grazing = 1. - clamp(abs(normal.z), 0., 1.);
        float sheen = .05 + .5*grazing*grazing;
        outgoingLight = mix(outgoingLight, rainSky, rainFilm*(sheen + .32*puddle) * (1. - contact));
      }
      #include <opaque_fragment>
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      vec3 groundSlope = groundNormal * 2.0 - 1.0;
      vec3 groundTangent = normalize(mat3(viewMatrix) * vec3(1., 0., 0.));
      vec3 groundBitangent = normalize(cross(normal, groundTangent));
      vec2 slope = groundSlope.xy*.29 + bevel;
      normal = normalize(normal + groundTangent*slope.x + groundBitangent*slope.y);
    `);
  };
  material.customProgramCacheKey = () => 'street-pavement';
  const materials = ground.children[0].material;
  materials[1] = material;
  if (island.biome !== 'beach') {
    materials[0] = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .97, side: THREE.DoubleSide });
    materials[0].onBeforeCompile = shader => {
      shader.uniforms.mineral = mineral;
      shader.vertexShader = 'varying vec2 retainingUV; varying float quayY;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nretainingUV = uv; quayY = position.y;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 retainingUV; varying float quayY; uniform sampler2D mineral;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        vec2 joints = retainingUV / vec2(.185, .213);
        joints.x += mod(floor(joints.y), 2.) * .5;
        vec2 edge = min(fract(joints), 1. - fract(joints));
        float line = 1. - smoothstep(.025, .025 + min(.22, length(fwidth(joints))), min(edge.x, edge.y));
        float block = fract(sin(dot(floor(joints), vec2(17.25, 5.26))) * 1563.6);
        float relief = 1. - smoothstep(.16,.82,length(fwidth(joints)));
        vec3 speck = texture2D(mineral,retainingUV*vec2(1.4,.89)).rgb - .5;
        float tide = smoothstep(.06,.79,quayY + speck.r*.55 + speck.g*.13);
        diffuseColor.rgb *= mix(vec3(.55,.79,.69),vec3(1.),tide);
        diffuseColor.rgb *= .96 + speck.r*.25 + speck.g*.17 + relief*((block-.5)*.26 - line*.36);
      `);
    };
  }
  const edges = buildStreetEdges(island, ground);
  const kerbs = buildKerbs(island,blocks,pathTone);
  if (kerbs) {
    ground.add(kerbs);
    kerbs.userData.area = island.id;
  }
  return edges;
}
