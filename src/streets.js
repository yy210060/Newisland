import { addSignReflections } from './sign-light.js';
import { runoffDelay } from './district-weather.js';
import { crossingSites, roadPaint } from './street-markings.js';
import { busStops, roadPosition } from './okinawa.js';
import {streetCastings, castingShader} from './street-castings.js';
import { memorialId } from './memorial.js';
import { streetSun, windowHorizon, windowZenith, windowSun } from './atmosphere.js';
import { districtLamp } from './district-light.js';
import { streetCoverage, coverageSize, coverageExtent } from './street-coverage.js';
import { takeCoverage } from './street-cache.js';
import { groundContacts } from './ground-contact.js';
import { mineral } from './land-materials.js';
import { cloudDrift, cloudShade } from './weather-light.js';
import * as THREE from 'three';
import { places } from './places.js';
import { waterEntry } from './beach.js';
import { districtDesigns } from './district-designs.js';
import { pavingParameters, pavingShader } from './paving.js';
import { districtPlots } from './district-layout.js';
import { forecourts } from './streetscape-plan.js';
import { streetLayout } from './street-layout.js';
import { promenade, kerbBlocks, buildKerbs } from './promenade.js';
import { outdoorFootprints } from './outdoor-paths.js';
import { buildStreetEdges } from './street-edges.js';
import { liftGuidance } from './street-details.js';

const layers = ['asphalt', 'concrete', 'stone', 'brick'];
const textures = new Map();
const pavementDetails = { value: 1 };

const rainFilm = { value: 0 };
// Wall time drains the basins. Only the simulation clock moves raindrops.
export const pavementRain = { value: new THREE.Vector3() };
const rainSky = { value: new THREE.Color() };
const contactStrength = { value: 1 };
let drainageStarts = -Infinity;
export function showPavementDetails(amount, cutaway, air, now = Date.now(), preview=false, seconds=0, still=false) {
  if (!preview && air?.wet) drainageStarts = Math.max(drainageStarts,now+runoffDelay(air.rainRate));
  const elapsed = preview ? (air?.wet ? 0 : Infinity) : Math.max(0,now-drainageStarts);
  rainFilm.value = cutaway ? 0 : 1 - THREE.MathUtils.smoothstep(elapsed, 0, 120000);
  const impacts = !cutaway && !still && amount>0 && air?.wet;
  const pools = cutaway ? 0 : 1 - THREE.MathUtils.smoothstep(elapsed, 0, 102000);
  pavementRain.value.set(impacts ? seconds : 0, impacts ? amount : 0, pools);
  if (air) rainSky.value.copy(air.horizon).lerp(air.zenith, .48);
  contactStrength.value = cutaway ? 0 : 1;
  pavementDetails.value = amount;
  return rainFilm.value;
}

export function loadMaterialTiles(invalidate) {
  if (textures.size) return;
  const loader = new THREE.TextureLoader();
  for (const name of layers) for (const channel of ['color', 'normal']) {
    const id=name+'-'+channel;
    const version=typeof __ATLAS_TILE_VERSIONS__==='undefined'?null:__ATLAS_TILE_VERSIONS__[id];
    const tile = loader.load(import.meta.env.BASE_URL + 'terrain/'+id+'.webp'+(version?'?v='+version:''), invalidate);
    tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
    tile.anisotropy = 4;
    if (channel === 'color') tile.colorSpace = THREE.SRGBColorSpace;
    textures.set(name + channel, tile);
  }
}

function paintMask(island, extent, plan) {
  const side = coverageSize(island);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const coverage = takeCoverage(island.id, side) ?? streetCoverage(island, plan);
  const plots = new Map(['path', 'edging', 'asphalt', 'stripe', 'tracks', 'shoulder', 'court', 'court-mark', 'court-key'].map(layer => [layer, []]));
  let courtRegion;
  function rectangle([x, z, w, d], layer) {
    plots.get(layer).push(() => ctx.fillRect(x - w / 2, z - d / 2, w, d));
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
  if (island.biome !== 'beach' && island.biome !== 'village') {
    const layout = streetLayout(island);
    const { vehicle } = layout;
    for (const place of places) {
      if (place.island !== island.id) continue;
      const [px, pz] = place.local, [width, depth] = place.size;
      if (place.model !== 'court') continue;
      // Use the existing texture budget on the actual playing area.
      // Leave a blank texel border on all sides for clamp-to-edge sampling.
      courtRegion = new THREE.Vector3(px, pz, Math.max(width, depth) + 1);
      rectangle([px, pz, width, depth], 'court');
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
        rectangle([(end + foul) / 2, pz, 1.15, .84], 'court-key');
        stroke([[[end, pz - .42], [foul, pz - .42], [foul, pz + .42], [end, pz + .42]],
          arc(foul, .42, .42, angle - Math.PI / 2, angle + Math.PI / 2),
          arc(end, 1.82, 1.25, angle - Math.PI / 2, angle + Math.PI / 2)], .052, 'court-mark');
      }
    }
    if (['gender', 'migration'].includes(island.id)) {
      const [x, z, w, d] = districtPlots[island.id];
      const lineZ = z - d * .33;
      stroke([[[x - w * .45, lineZ], [x + w * .45, lineZ]]], .20, 'path');
    }
    if (island.id === 'plaza') {
      const [cx, cz, width, depth] = forecourts[island.id];
      const arc = Array.from({ length: 31 }, (_, i) => {
        const angle = (i / 30 - .5) * Math.PI;
        return [cx + Math.sin(angle) * width * .37, cz + Math.cos(angle) * depth * .33];
      });
      stroke([arc], .20, 'path');
    }
    if (island.biome === 'okinawa') {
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
      const paintRoad = roadPaint(vehicle,crossingSites(layout),busStops.map(([turn]) => roadPosition(turn)));
      for (const key of ['tracks','stripe']) plots.get(key).push(() => paintRoad(ctx));
    }
    if (vehicle) {
      stroke([vehicle.line], vehicle.width + .25, 'edging');
      stroke([vehicle.line], vehicle.width, 'asphalt');
      stroke([vehicle.line], vehicle.width - .32, 'shoulder');
      if (island.biome !== 'okinawa') stroke([vehicle.line], .055, 'stripe');
    }
  }

  function paint(target, channels, first = 0, region = null) {
    for (const [index, layer] of channels.entries()) {
      if (!plots.get(layer).length) continue;
      ctx.resetTransform();
      ctx.clearRect(0, 0, side, side);
      const scale = side / (region?.z ?? extent * 2);
      ctx.setTransform(scale, 0, 0, scale, side / 2, side / 2);
      if (region) ctx.translate(-region.x, -region.y);
      ctx.lineJoin = ctx.lineCap = 'round';
      for (const draw of plots.get(layer)) draw();
      const pixels = ctx.getImageData(0, 0, side, side).data;
      for (let i = 0; i < target.length; i += 4) {
        const channel = i + index + first;
        target[channel] = Math.max(target[channel], pixels[i + 3]);
      }
    }
    const mask = new THREE.DataTexture(target, side, side);
    mask.generateMipmaps = true;
    mask.magFilter = THREE.LinearFilter;
    mask.minFilter = THREE.LinearMipmapLinearFilter;
    mask.anisotropy = 4;
    mask.needsUpdate = true;
    return mask;
  }
  const ground = paint(coverage, ['path', 'edging'], 2);
  const traffic = plots.get('asphalt').length ? paint(new Uint8Array(coverage.length), ['asphalt', 'stripe', 'tracks', 'shoulder']) : null;
  const recreation = courtRegion ? paint(new Uint8Array(coverage.length), ['court', 'court-mark', 'court-key'], 0, courtRegion) : null;
  // The GPU masks reference typed arrays, never these scratch canvases.
  // Release the backing store before building the next district on iOS.
  canvas.width=0;
  return { ground, traffic, recreation, courtRegion };
}

// A single low-resolution contact map per district, shared by the whole
// surface. No transparent planes intersect the pavement or the interior cut.
const side = 192;
function paintContact(island, extent, blocks, plantShade) {
  const scale = side/(2*extent);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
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
  // Build one union per pass, so adjacent slats and shelf supports
  // cannot accumulate dozens of overlaid shadows.
  ctx.beginPath();
  groundContacts(island, (x, z, w, d, angle, round) => {
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(-angle);
    ctx.roundRect(-w/2, -d/2, w, d, round ? Math.min(w,d)/2 : .038);
    ctx.restore();
  });
  ctx.globalAlpha = .19;
  ctx.fill();
  for (const [width, alpha] of [[.62,.075],[.34,.13],[.14,.23]]) {
    ctx.lineWidth = width;
    ctx.globalAlpha = alpha;
    ctx.stroke();
  }
  // Soft contact under stems, rocks and shrubs, baked once. The same
  // texture follows the slope, fades indoors and needs no transparent disk.
  ctx.globalAlpha = 1;
  for (const [x,z,r] of plantShade) {
    const falloff = ctx.createRadialGradient(x,z,0,x,z,r);
    falloff.addColorStop(0,'rgba(0,0,0,.58)');
    falloff.addColorStop(.29,'rgba(0,0,0,.34)');
    falloff.addColorStop(.69,'rgba(0,0,0,.10)');
    falloff.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle = falloff;
    ctx.fillRect(x-r,z-r,2*r,2*r);
  }
  // R is the original contact field. G is a separate roof/canopy field,
  // so the projected shade does not follow the outlines of road kerbs.
  const occlusion = ctx.getImageData(0, 0, side, side).data;
  ctx.clearRect(-extent,-extent,extent*2,extent*2);
  for (const b of outdoorFootprints(island)) {
    ctx.beginPath();
    ctx.roundRect(b.minX-island.x+.41, b.minZ-island.z+.41, b.maxX-b.minX-.82, b.maxZ-b.minZ-.82, .22);
    ctx.fill();
  }
  ctx.globalAlpha = .65;
  for (const [x,z,r] of plantShade) {
    ctx.beginPath();
    // Lobes survive the low-resolution fallback without another texture.
    for (let i=0;i<24;i++) {
      const a=i*Math.PI/12, radius=r*(.68+.074*Math.sin(a*6+x)+.055*Math.cos(a*3-z));
      const u=x+Math.cos(a)*radius, v=z+Math.sin(a)*radius;
      if(i===0) ctx.moveTo(u,v); else ctx.lineTo(u,v);
    }
    ctx.closePath();
    ctx.fill();
  }
  const canopy = ctx.getImageData(0, 0, side, side).data;
  canvas.width=0;
  const data = new Uint8Array(side*side*2);
  for (let i=0; i<side*side; i++) {
    data[2*i] = occlusion[4*i+3];
    data[2*i+1] = canopy[4*i+3];
  }
  return data;
}

function contactMap(island,extent,blocks,plantShade,cache){
  const paint=()=>paintContact(island,extent,blocks,plantShade);
  // The production chunk URL fingerprints the painter and its imports.
  // Include actual tree positions in case a district changes at runtime.
  const data=cache ? cache.field(island.id,JSON.stringify([import.meta.url,
    island.x,island.z,extent,plantShade]),side*side*2,paint) : paint();
  const texture = new THREE.DataTexture(data, side, side, THREE.RGFormat);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = texture.needsUpdate = true;
  return texture;
}

const fragment = `
  varying vec2 groundXZ, grade;
  uniform sampler2D streetMask, streetContact, mineral;
  uniform sampler2D vehicleMask, recreationMask;
  uniform bool hasLanes;
  uniform vec3 courtRegion;
  uniform float streetExtent;
  uniform vec3 groundColor, squareColor, pathColor;
  uniform int pavingPattern;
  uniform float pavementDetails, contactStrength, rainFilm;
  uniform vec3 rainSky, pavementRain, districtLamp, windowHorizon, windowZenith;
  uniform bool quietGround;
  uniform vec4 cloudDrift, streetSun, windowSun;
  uniform vec2 districtOrigin;
  ${layers.map(name => `uniform sampler2D ${name}Color, ${name}Normal;`).join('\n')}
  vec3 groundPaint, groundNormal;
  float streetRoughness;
  float grain(vec3 tile) { return dot(tile, vec3(.24,.64,.12)); }
  ${pavingShader}
  ${castingShader}
`;

export function applyStreetSurface(island, ground, invalidate, plantShade = [], deferEdges = false, cache) {
  const design = island.biome === 'village'
    ? [island.name, '#c09d70', '#e3ca94', '#fff0c7', ['earth', 'sand', '#f7dec0', 1, 0]] : districtDesigns[island.id];
  if (!design) return;
  loadMaterialTiles(invalidate);
  const extent = coverageExtent(island);
  const plan = promenade(island);
  const blocks = kerbBlocks(island,plan);
  const contact = contactMap(island,extent,blocks,plantShade,cache);
  const mask = paintMask(island, extent, plan);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .93, side: THREE.DoubleSide });
  const [, groundTone, squareTone, pathTone] = design;
  const { field, walk, accent, axis } = pavingParameters(design[4]);
  material.onBeforeCompile = shader => {
    shader.uniforms.rainFilm = rainFilm;
    shader.uniforms.pavementRain = pavementRain;
    shader.uniforms.quietGround = {value:island.id===memorialId};
    shader.uniforms.mineral = mineral;
    shader.uniforms.rainSky = rainSky;
    shader.uniforms.windowHorizon = windowHorizon;
    shader.uniforms.windowZenith = windowZenith;
    shader.uniforms.districtLamp = { value: districtLamp(island.id) };
    shader.uniforms.cloudDrift = cloudDrift;
    shader.uniforms.districtOrigin = {value:new THREE.Vector2(island.x,island.z)};
    shader.uniforms.contactStrength = contactStrength;
    shader.uniforms.streetSun = streetSun;
    shader.uniforms.windowSun = windowSun;
    shader.uniforms.streetContact = { value: contact };
    shader.uniforms.streetMask = { value: mask.ground };
    // Share the pavement program across all plots. A uniform branch keeps
    // extra samplers idle on pedestrian-only islands without compiling copies.
    shader.uniforms.hasLanes = { value: !!mask.traffic };
    shader.uniforms.vehicleMask = { value: mask.traffic };
    shader.uniforms.recreationMask = { value: mask.recreation };
    shader.uniforms.courtRegion = { value: mask.courtRegion ?? new THREE.Vector3() };
    shader.uniforms.pavementDetails = pavementDetails;
    shader.uniforms.streetLids = {value:streetCastings(island)};
    shader.uniforms.streetExtent = { value: extent };
    shader.uniforms.groundColor = { value: new THREE.Color(groundTone) };
    shader.uniforms.squareColor = { value: new THREE.Color(squareTone) };
    const path = new THREE.Color(pathTone);
    if (island.biome !== 'village') path.lerp(new THREE.Color('#d8c9b1'), .23);
    shader.uniforms.pathColor = { value: path };
    shader.uniforms.pavingPattern = { value: field };
    shader.uniforms.walkFinish = { value: walk };
    shader.uniforms.inlay = { value: new THREE.Color(accent) };
    shader.uniforms.pavingAxis = { value: new THREE.Vector2(...axis) };
    for (const name of layers) {
      shader.uniforms[name + 'Color'] = { value: textures.get(name + 'color') };
      shader.uniforms[name + 'Normal'] = { value: textures.get(name + 'normal') };
    }
    shader.vertexShader = 'varying vec2 groundXZ, grade;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      groundXZ = position.xz;
      grade = vec2(position.y - 1.65, 1. - normal.y);
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + fragment);
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 maskUV = groundXZ / (2.0 * streetExtent) + .5;
      vec4 coverage = texture2D(streetMask, maskUV);
      vec2 uv = vec2(groundXZ.x, -groundXZ.y);
      vec3 neutralNormal = vec3(.5,.5,1.);
      vec3 mineralGrain = texture2D(mineral,uv*.115).rgb - .5;
      float planted = 0., marking = 0.;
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
        // Let whole stones and planks take the second colour. No facility
        // footprint is stamped onto the continuous island-local paving.
        vec3 fieldTone = mix(groundColor, squareColor, .067 + mineralGrain.r*.065);
        if (walkFinish != 11) {
          fieldTone = mix(fieldTone, vec3(.29,.245,.19), .112);
          fieldTone *= 1. + mineralGrain.r*.12;
        }
        vec2 p = mat2(pavingAxis.x,-pavingAxis.y,pavingAxis.y,pavingAxis.x)*uv;
        float grit = grain(tile)-.49;
        float polished = pavingPattern == 2 || pavingPattern == 10 || pavingPattern == 1 ? .64 : .89;
        streetRoughness = mix(polished,.79,coverage.b) + .16*grit;
        float px = footprint*length(pavingAxis);
        vec2 fieldSlope, walkSlope;
        vec3 field = finishTile(p, pavingPattern, fieldTone, mix(fieldTone, squareColor, .084), px, grit, fieldSlope);
        vec3 walk = finishTile(uv.yx, walkFinish, pathColor, mix(pathColor, inlay, .12), footprint, grit, walkSlope);
        float rim = coverage.a;
        vec3 trim = mix(groundColor*.48, pathColor*.53, .33) * (1. + .24*grit);
        // The flush border follows both sides, including the bridge landings.
        float course = max(0., coverage.b - coverage.g);
        if (walkFinish != 11) {
          vec3 band = mix(pathColor, mix(fieldTone, inlay, .25), .5);
          walk = mix(walk, band * (1. + .21*grit), course);
        }
        if (walkFinish == 11) {
          float sandDrift = sin(uv.x*1.13 + sin(uv.y*2.1)) * cos(uv.y*1.65);
          field = mix(field,vec3(.38,.44,.17),smoothstep(.1,1.,sandDrift + grit)*.55);
          trim = mix(field,walk,.44);
        }
        groundPaint = mix(field,trim,rim);
        groundPaint = mix(groundPaint,walk,coverage.b);
        // Grass takes over gradually at the foot of each hill. Perturb the
        // transition only within the planting area, never the walk or its trim.
        float cover = coverage.r;
        float margin = 4. * cover * (1.-cover);
        float irregular = mineralGrain.r*.63 + mineralGrain.g*.45 + mineralGrain.b*.18;
        planted = clamp(cover + irregular * margin, 0., 1.) * (1.-max(coverage.b, rim));
        float crest = smoothstep(.04, .67, grade.x + irregular*.23);
        float bank = smoothstep(.095,.32,grade.y + irregular*.29);
        vec3 meadow = diffuseColor.rgb * mix(vec3(.36,.59,.54),vec3(.75,.89,.59),crest);
        meadow = mix(meadow, vec3(.26,.23,.157), bank*.68);
        meadow *= 1. + mineralGrain.r*.48 + mineralGrain.g*.42 + mineralGrain.b*.27;
        groundPaint = mix(groundPaint, meadow, planted);
        vec2 axis = normalize(pavingAxis);
        fieldSlope = mat2(axis.x,axis.y,-axis.y,axis.x)*fieldSlope;
        bevel = mix(fieldSlope*(1.-rim)*(1.-planted),walkSlope.yx,coverage.b);
        // A shallow recessed bed along both edges of the flush stone course.
        // Derive its normal in ground coordinates, independent of camera yaw.
        if (walkFinish != 11) {
          float lip = .014*coverage.b - .009*rim + .005*coverage.g;
          vec2 dx = dFdx(uv), dy = dFdy(uv);
          float det = dx.x*dy.y - dx.y*dy.x;
          vec2 gradient = (dy.yx*dFdx(lip) - dx.yx*dFdy(lip)) * vec2(1.,-1.);
          bevel -= gradient * sign(det) / max(abs(det),.000001) * (1.-smoothstep(.05,.22,footprint));
        }
        if (pavementDetails > 0.) {
          vec3 n = bricks ? texture2D(brickNormal, uv / 2.35).xyz :
            rock ? texture2D(stoneNormal, slateUV).xyz : texture2D(concreteNormal, slateUV).xyz;
          groundNormal = mix(neutralNormal, n, pavementDetails*(.75-.39*coverage.b)*(1.-smoothstep(.07,.2,footprint)));
          groundNormal = mix(groundNormal, neutralNormal + vec3(mineralGrain.gb*.32,0.), planted);
          if(walkFinish!=11 && coverage.b>.72){
            // The frequently used centre is smoother and subtly less saturated.
            float worn = coverage.g * (.55 + mineralGrain.r*.56 + mineralGrain.b*.24) * pavementDetails;
            streetRoughness -= .135*worn;
            groundPaint=mix(groundPaint,vec3(grain(groundPaint))*.86,.15*worn);
            if(footprint<.094)inlaidIron(groundXZ,footprint,grit,bevel);
          }
        }
        if (courtRegion.z > 0.) {
          vec2 courtUV = (groundXZ - courtRegion.xy) / courtRegion.z + .5;
          vec3 court = texture2D(recreationMask, courtUV).rgb;
          marking = court.g;
          vec3 courtPaint = mix(vec3(.032,.251,.244), vec3(.69,.19,.078), court.b);
          vec3 playingSurface = mix(courtPaint, vec3(.96,.90,.68), court.g);
          groundPaint = mix(groundPaint,playingSurface*(1.+.08*grit),court.r);
          groundNormal = mix(groundNormal,neutralNormal,court.r);
          bevel *= 1.-court.r;
          planted *= 1.-court.r;
        }
        if (hasLanes) {
          vec4 lanes = texture2D(vehicleMask, maskUV);
          if (lanes.r > .003) {
            bevel *= 1.-lanes.r;
            planted *= 1.-lanes.r;
            marking = max(marking,lanes.g);
            // White pedestrian bars and corner studs occupy both paint
            // channels. This keeps all lane paint flush with the road mesh.
            float crossing = min(lanes.g,lanes.b);
            lanes.b -= crossing;
            // Restore crisp paint when magnified without sharpening mipmaps.
            float closePaint=1.-smoothstep(.024,.077,footprint);
            lanes.g=mix(lanes.g,smoothstep(.16,.80,lanes.g),
              closePaint*smoothstep(.015,.16,crossing));
            float asphaltGrain = grain(texture2D(asphaltColor, uv / 2.55).rgb);
            vec3 asphalt = vec3(.059,.069,.075) * (.68 + asphaltGrain * .91 - lanes.b * .28);
            asphalt *= .68 + .32*lanes.a;
            // Scuff the wheel tracks and break up the painted centre line
            // within its existing mask. Crossings retain their contrast.
            streetRoughness = mix(streetRoughness, .87-.145*lanes.b, lanes.r);
            lanes.g *= 1. - .25*pavementDetails*smoothstep(.47,.77,asphaltGrain+mineralGrain.g*.16);
            vec3 paintColor = mix(vec3(.94,.72,.32),vec3(.96,.92,.82),smoothstep(.02,.4,crossing));
            asphalt = mix(asphalt, paintColor, lanes.g * .94);
            groundPaint = mix(groundPaint, asphalt, lanes.r);
            groundNormal = mix(groundNormal, texture2D(asphaltNormal, uv / 2.55).xyz, lanes.r);
          }
        }
      }
      groundPaint *= 1. + mineralGrain.r*.14 + mineralGrain.g*.095 + mineralGrain.b*.10;
      ${cloudShade}
      groundNormal.xy += mineralGrain.gb*.065;
      float contact = texture2D(streetContact, maskUV).r;
      float broad = textureLod(streetContact, maskUV, 2.3).r;
      float projection = 0.;
      vec2 sunRay = streetSun.xy / (2. * streetExtent);
      float leaves = pavementDetails * (1.-smoothstep(.036,.103,footprint)) * (1.-streetSun.w);
      float canopy = 0.;
      #ifndef USE_SHADOWMAP
        canopy = textureLod(streetContact, maskUV+sunRay*1.24, 1.4).g;
        projection = streetSun.z * (
          .115 * textureLod(streetContact, maskUV+sunRay*.57, .7).g +
          .098 * canopy +
          .081 * textureLod(streetContact, maskUV+sunRay*2.12, 2.).g);
      #else
        if (!quietGround && leaves>.01)
          canopy = textureLod(streetContact, maskUV+sunRay*1.24, .55).g;
      #endif
      if (!quietGround && leaves>.01) {
        // Trees occupy 65% of G, solid roofs 100%. Use existing filtered
        // mineral grain for mottled skylight between branches at street level.
        float crown = smoothstep(.10,.57,canopy)*(1.-smoothstep(.68,.94,canopy));
        float gaps = smoothstep(-.16,.19,mineralGrain.g+.32*mineralGrain.r);
        projection += streetSun.z*leaves*crown*(.181-.262*gaps);
      }
      float puddle = 0., impact = 0.;
      float exposed = (1.-contact)*(1.-planted)*(1.-.82*marking);
      if (rainFilm > .001 && pavingPattern != 11) {
        // Let water collect on level, uncovered ground first. The thinnest
        // edges disappear early, leaving a damp film after the last pool.
        float level = 1.-smoothstep(.002,.016,grade.y);
        if (pavementRain.z*pavementDetails*exposed*level > .001) {
          vec2 poolUV = uv + districtOrigin*.183 + .38*sin(uv.yx*vec2(1.04,.87)) + mineralGrain.gb*.055;
          float basin = sin(poolUV.x*1.63 + sin(poolUV.y*2.1))*cos(poolUV.y*2.94 + .65*sin(poolUV.x*3.8));
          basin += .22*sin(dot(poolUV,vec2(5.8,7.4))) + mineralGrain.r*.46;
          float rim = mix(1.36,.58,pavementRain.z);
          float feather = min(.39,.218 + footprint*1.9);
          puddle = smoothstep(rim-feather,rim+feather,basin)*pavementDetails*exposed*level;
          puddle *= smoothstep(.0,.32,pavementRain.z)*(.68+.32*smoothstep(rim-.1,rim+.45,basin));
        }
        groundPaint *= 1. - rainFilm*(.18 - .12*marking + .14*puddle);
        groundNormal = mix(groundNormal,neutralNormal,rainFilm*(.28 + .68*puddle));
        bevel *= 1. - .93*rainFilm*puddle;
        streetRoughness = mix(streetRoughness,.51 - .20*puddle,rainFilm*exposed);

        // One short-lived impact per patch, clipped to the standing water.
        // The next centre changes only while the ring is fully invisible.
        if (!quietGround && pavementRain.y*puddle > .03 && footprint<.065) {
          vec2 cell = (uv+districtOrigin)*.97;
          float phase = pavementRain.x*1.16 + tileSeed(floor(cell));
          float age = fract(phase);
          vec2 seed = floor(cell)+floor(phase);
          vec2 centre = .28+.44*vec2(tileSeed(seed+7.14),tileSeed(seed.yx-3.81));
          vec2 delta = fract(cell)-centre;
          float r = length(delta);
          float ripple = r-(.018+.205*age);
          float width = .008+.8*footprint;
          float fade = smoothstep(0.,.13,age)*(1.-smoothstep(.36,.94,age));
          fade *= pavementRain.y*puddle*(1.-smoothstep(.025,.065,footprint));
          impact = fade*(1.-smoothstep(.0,width,abs(ripple)));
          bevel += .112*impact*delta/max(r,.008);
        }
      }
      float shade = clamp(contact*.86 + broad*.38 + projection, 0., .80) * contactStrength;
      // Let cool sky fill the shade while the last light grazes open paving.
      float lateSun = windowSun.z * windowSun.w;
      vec3 falloff = mix(vec3(1.,.94,.83),vec3(1.07,.93,.69),lateSun);
      diffuseColor.rgb = groundPaint * (1. - shade * falloff);
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>',
      '#include <roughnessmap_fragment>\nroughnessFactor = clamp(streetRoughness, .53 - rainFilm*.37, 1.);');
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      if (rainFilm > .001 && pavingPattern != 11) {
        vec3 wetEye = isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition);
        float grazing = 1. - clamp(abs(dot(normal,wetEye)), 0., 1.);
        float sheen = .067 + .49*grazing*grazing;
        vec3 reflectedSky = rainSky * (.86 + .30 * smoothstep(-.24,.24,mineralGrain.r));
        if (puddle>.01) {
          // Follow the reflected view ray to the tree or building facing
          // this pool. Reuse the sun's G field, including in portrait shots.
          vec3 wetRay = inverseTransformDirection(reflect(-wetEye,normal),viewMatrix);
          vec2 reach = wetRay.xz * (1.47 / max(.32,wetRay.y)) + .095*mineralGrain.gb;
          float occluder = textureLod(streetContact,maskUV+reach/(2.*streetExtent),.98).g;
          vec3 skyBand = mix(windowHorizon,windowZenith,smoothstep(.03,.86,wetRay.y));
          reflectedSky = mix(reflectedSky,skyBand,.79)*(1.-.62*occluder);
          // A low sun paints a broken copper path across the remaining
          // water. Fade it under trees, behind buildings and at high noon.
          if (!quietGround && lateSun > .01) {
            float facing = dot(wetRay.xz,windowSun.xy);
            float gleam = smoothstep(.68,.973,facing+.052*mineralGrain.g);
            float ray = gleam * (.31+.69*gleam) * (1.-occluder);
            reflectedSky += vec3(1.,.55,.24) * ray * lateSun * (1.+impact);
          }
          if (!quietGround && streetSun.w*occluder>.37) {
            // Warm light is broken up across solid façades only. Tree
            // silhouettes remain dark, even once the night lights switch on.
            float facade = smoothstep(.77,.97,occluder);
            vec2 wall = groundXZ + reach;
            // Align broken streaks with the horizontally reflected ray.
            // A low eye sees a longer highlight than the overhead map.
            float axis = smoothstep(.31,.79,abs(wetRay.x));
            vec2 glimmer = wall + .031*impact + .087*mineralGrain.gb;
            vec2 stripes = cos(glimmer*7.2+mineralGrain.g*1.42);
            float streak = smoothstep(.12,.88,mix(stripes.x,stripes.y,axis));
            float reflection = (.085+.39*streak)*(.86+.59*grazing);
            reflectedSky += districtLamp * streetSun.w * facade * reflection;
          }
          reflectedSky += impact*(.32*rainSky + vec3(.052,.061,.082));
        }
        outgoingLight = mix(outgoingLight,reflectedSky,rainFilm*(sheen+mix(.256,.33,streetSun.w)*puddle)*exposed);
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
    addSignReflections(shader);
  };
  material.customProgramCacheKey = () => 'street-pavement-v3';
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
        float jointWidth = length(fwidth(joints));
        joints.x += mod(floor(joints.y), 2.) * .5;
        vec2 edge = min(fract(joints), 1. - fract(joints));
        float line = 1. - smoothstep(.025, .025 + min(.22, jointWidth), min(edge.x, edge.y));
        float block = fract(sin(dot(floor(joints), vec2(17.25, 5.26))) * 1563.6);
        float relief = 1. - smoothstep(.16,.82,jointWidth);
        vec3 speck = texture2D(mineral,retainingUV*vec2(1.4,.89)).rgb - .5;
        float tide = smoothstep(.06,.79,quayY + speck.r*.55 + speck.g*.13);
        // Bevel the top and bottom of each wall course. The projecting
        // cap has its own physical bevel and does not need a second one.
        float bevel = 1. - smoothstep(.018, .115 + jointWidth, edge.y);
        if (joints.y < 8.) diffuseColor.rgb *= 1. + .17 * relief * bevel * (2.*fract(joints.y)-1.);
        diffuseColor.rgb *= mix(vec3(.55,.79,.69),vec3(1.),tide);
        diffuseColor.rgb *= .96 + speck.r*.25 + speck.g*.17 + relief*((block-.5)*.26 - line*.36);
      `);
    };
  }

  const kerbs = buildKerbs(island,blocks,pathTone,liftGuidance);
  if (kerbs) {
    ground.add(kerbs);
    kerbs.userData.area = island.id;
  }
  if (deferEdges) return () => buildStreetEdges(island, ground);
  return buildStreetEdges(island, ground);
}
