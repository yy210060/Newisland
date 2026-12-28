import { fitLift, headroom, thresholdMaterial } from './bridge-lift.js';
import { bridgeSurface } from './bridge-surfaces.js';
import * as THREE from 'three';
import { dailyLinks, districtLinks, groundById, links } from './islands.js';
import { stations } from './rail-data.js';
import { railPoint, stationAccess } from './rail-geometry.js';
import { nightBatch } from './night-lighting.js';
import { makeBridgeDesign } from './bridge-designs.js';
import { shore, shorePoint } from './terrain.js';
import { reflectMaterial } from './art-light.js';
import { bridgeRibbon } from './bridge-deck.js';
import { groundHeight } from './okinawa.js';

const stone = new THREE.MeshStandardMaterial({ color: '#898c84', roughness: .91 });
const road = new THREE.MeshStandardMaterial({ color: '#c9ad83', roughness: .98 });
const glass = reflectMaterial(new THREE.MeshStandardMaterial({
  color: '#91a9a2', roughness: .34, metalness: .27, transparent: true, opacity: .35, depthWrite: false
}), .70);
const box = new THREE.BoxGeometry(1, 1, 1);
const cylinder = new THREE.CylinderGeometry(.24, .39, 1, 6);
const elevation = 4.60;
const platformDepth = 1.48;
const liftWidth = 2.05;
export const lobbyApproach = 1.54;
const isPlazaChannel = (from, to) => from === 'migration' && to === 'gender';
const districtDestinations = new Set(districtLinks.map(([, to]) => to));
const spans = [...links, ...dailyLinks];
const bridgeWidth = to => to === 'red-tile-village' ? 2.6 : districtDestinations.has(to) ? liftWidth : 1.35;
const centerline = Array.from({ length: 720 }, (_, i) => railPoint(i / 720));
// Angular offset from the span axis and fractional shoreline radius.
// Keep the tower clear of the adjacent station ramp and align with the loop.
const liftSites = {
  migration:[-.28,.90], 'airport-island':[0,.84],
  disability:[-.30,.90], 'care-island':[-.04,.91],
  children:[-.28,.90], 'learning-island':[.12,.91],
  labor:[.22,.91], 'leisure-island':[-.13,.90],
  justice:[-.19,.86], 'civic-services-island':[-.13,.86],
  expression:[.17,.91], 'mall-island':[.14,.86],
  housing:[-.11,.90], 'housing-services-island':[-.02,.91],
  environment:[-.50,.86], 'beach-island':[.26,.86]
};
export const bridgeLobbies = new Map(districtLinks.flatMap(([from, to]) => {
  const points = bridgePath(from, to);
  const axis = points[2].clone().sub(points[1]).normalize();
  return [[from,{ base:points[0], axis }],[to,{ base:points[3], axis:axis.clone().negate() }]];
}));
const liftLandings = [...bridgeLobbies.values()].map(lobby=>lobby.base);

function slab(group, point, width, height, depth, material, angle = 0) {
  const mesh = new THREE.Mesh(box, material);
  mesh.position.copy(point);
  mesh.scale.set(width, height, depth);
  mesh.rotation.y = angle;
  group.add(mesh);
  return mesh;
}

export function bridgePath(fromId, toId) {
  const from = groundById.get(fromId), to = groundById.get(toId);
  const approaches = (a, b) => {
    if (districtDestinations.has(fromId) || districtDestinations.has(toId)) {
      const [offset,scale] = liftSites[a.id];
      const angle = Math.atan2((b.z-a.z)/a.along,b.x-a.x) + offset;
      const r = shore(angle,a.radius,a.seed)*scale;
      return new THREE.Vector3(a.x+r*Math.cos(angle),1.65,a.z+r*Math.sin(angle)*a.along);
    }
    const point = shorePoint(a,b,.84);
    if (a.biome === 'okinawa') point.y = groundHeight(point.x - a.x, point.z - a.z);
    return point;
  };
  const start = approaches(from, to), end = approaches(to, from);
  if (districtDestinations.has(fromId) || districtDestinations.has(toId)) {
    return [start, start.clone().setY(elevation), end.clone().setY(elevation), end];
  }
  if (toId === 'red-tile-village') return [start, start.clone().lerp(end, 1/3), start.clone().lerp(end, 2/3), end];
  const length = start.distanceTo(end);
  const perpendicular = new THREE.Vector3(end.z - start.z, 0, start.x - end.x).normalize();
  const middle = start.clone().lerp(end, .5).addScaledVector(perpendicular, Math.min(2, length * .10));
  if (isPlazaChannel(fromId, toId)) {
    const height = 3.05;
    const near = start.clone().lerp(middle, .67).setY(height);
    const far = middle.clone().lerp(end, .30).setY(height);
    const landing = (a, b) => a.clone().addScaledVector(b.clone().sub(a).setY(0).normalize(), 1.40);
    return [start, landing(start, near), near, middle.setY(height), far, landing(end, far), end];
  }
  return [start, middle, end];
}

export function bridgeLiftAt(point) {
  return liftLandings.some(dock => (point.x-dock.x)**2 + (point.z-dock.z)**2 < 1.55**2);
}

export function bridgeStreetEnds(island) {
  return spans.filter(span => span.includes(island.id)).map(([from, to]) => {
    const path = bridgePath(from, to);
    if (to === island.id) path.reverse();
    const lifted = districtDestinations.has(to);
    const first = path[0];
    if (lifted) {
      // Follow the same axis as pedestrians. Reach full width at the
      // platform threshold, without leaving a round patch at the door.
      const { axis } = bridgeLobbies.get(island.id);
      const at = d => [first.x - island.x + axis.x*d, first.z - island.z + axis.z*d];
      return {line:[at(-lobbyApproach), at(platformDepth/2)], width: liftWidth,
        taper: lobbyApproach - platformDepth/2};
    }
    const line = [first];
    let remaining = 3.6;
    for (const b of path.slice(1)) {
      const a = line.at(-1);
      const distance = Math.hypot(b.x - a.x, b.z - a.z);
      if (distance <= 0) continue;
      line.push(a.clone().lerp(b, Math.min(1, remaining / distance)));
      remaining -= distance;
      if (remaining <= 0) break;
    }
    return { line: line.map(({ x, z }) => [x - island.x, z - island.z]), width: bridgeWidth(to) };
  });
}

function post(group, point, top) {
  const mesh = new THREE.Mesh(cylinder, stone);
  mesh.scale.y = top + .12;
  mesh.position.copy(point).setY((top - .12) / 2);
  group.add(mesh);
}

function lift(group, base, direction, island, destination, lamps) {
  const angle = Math.atan2(direction.x, direction.z);
  const up = elevation - base.y;
  const transverse = new THREE.Vector3(direction.z, 0, -direction.x);
  for (const side of [-1, 1]) {
    const wall = base.clone().addScaledVector(transverse, side * 1.103).setY(base.y + (up + headroom)/2);
    slab(group, wall, .035, up + headroom - .18, 1.474, glass, angle).name = 'lift-glazing';
  }
  const { move } = fitLift(group, base, angle, up, platformDepth, liftWidth, destination, lamps);
  slab(group, base.clone().setY(base.y - .29), 2.13, .27, 1.87, stone, angle);
  const landing = [-1, 1].map(sign => base.clone().addScaledVector(direction, sign * platformDepth / 2));
  addRibbon(group, landing, liftWidth, road, [island], { thickness: .14 }).name = 'bridge-lift-landing';
  const floor = slab(group, base.clone().setY(base.y - .05), liftWidth, .10, platformDepth, road, angle);
  floor.name = 'bridge-lift-platform';
  floor.visible = false;
  floor.receiveShadow = true;
  return { base, floor, direction, move, height: 0 };
}

function addRibbon(group, path, width, material, land, profile) {
  const mesh = new THREE.Mesh(bridgeRibbon(path, width, land, profile), material);
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function extendToLand(path) {
  function inland(a, b) {
    const direction = new THREE.Vector3(a.x - b.x, 0, a.z - b.z).normalize();
    return a.clone().addScaledVector(direction, 2);
  }
  return [inland(path[0], path[1]), ...path, inland(path.at(-1), path.at(-2))];
}

// A station-only pedestrian transfer. The bevel at the top ends flush
// with the south kerb of the residential bridge, between its steel arches.
function transferWalk(){
  const [,a,b]=bridgePath('housing','housing-services-island');
  const axis=b.clone().sub(a).normalize();
  const cross=new THREE.Vector3(axis.z,0,-axis.x);
  const joint=a.clone().lerp(b,.65).addScaledVector(axis,-.30*platformDepth/2);
  const edge=joint.clone().addScaledVector(cross,-liftWidth/2);
  const {platform,landing}=stationAccess(stations.find(s=>s.island==='housing'));
  const bend=edge.clone().addScaledVector(cross,-4.6);
  bend.y-=.49;
  return {axis,joint,path:[platform,landing,bend,edge,joint]};
}
export const housingTransfer=transferWalk();

function addTransfer(group,deck,surface,lamps){
  const {path,joint,axis}=housingTransfer;
  const ramp=path.slice(1,-1);
  addRibbon(group,ramp,1.55,surface.deck,[]).name='housing-station-ramp';
  for(const side of [-1,1]){
    addRibbon(group,ramp,.08,surface.rail,[],{offset:side*.72,rise:.39,thickness:.39});
  }
  for(const [a,b] of [[deck[0],joint.clone().addScaledVector(axis,-.82)],[joint.clone().addScaledVector(axis,.82),deck[1]]]){
    addRibbon(group,[a,b],.12,surface.rail,[],{offset:-liftWidth/2+.07,rise:.24,thickness:.24});
  }
  for(const t of [.28,.63,1]){
    const pos=ramp[0].clone().lerp(ramp[1],t);
    post(group,pos,pos.y-.23);
    lamps.push({x:pos.x-.72,y:pos.y+.42,z:pos.z,w:.09,h:.07,d:.35,paint:'#ffdc93'});
  }
}

export function makeBridges() {
  const group = new THREE.Group();
  const lifts = [];
  const lamps = [], railLights = [];
  for (const [from, to] of spans) {
    const points = bridgePath(from, to);
    const surface = bridgeSurface(from, to);
    const raised = districtDestinations.has(to);
    const channel = isPlazaChannel(from, to);
    const village = to === 'red-tile-village';
    const width = bridgeWidth(to);
    const land = [groundById.get(from), groundById.get(to)];
    const deck = raised ? points.slice(1, -1) : points;
    if (raised) {
      const direction = deck[1].clone().sub(deck[0]).normalize();
      deck[0] = deck[0].clone().addScaledVector(direction, platformDepth / 2);
      deck[1] = deck[1].clone().addScaledVector(direction, -platformDepth / 2);
      lifts.push(lift(group, points[0], direction, land[0], to, lamps),
        lift(group, points.at(-1), direction.clone().negate(), land[1], to, lamps));
    }
    const design = makeBridgeDesign(to, deck, width);
    if (design) group.add(design);
    const ribbon = raised ? deck : extendToLand(deck);
    const coastlines = raised ? [] : land;
    const finish = raised ? thresholdMaterial(surface.deck, deck[0].distanceTo(deck[1])) : surface.deck;
    const floor = addRibbon(group, ribbon, width, finish, coastlines);
    floor.name = 'bridge-deck:' + from + ':' + to;
    if (design) floor.userData.bridge = to;
    for (const side of [-1, 1]) {
      if(to==='housing-services-island' && side===-1){
        addTransfer(group,deck,surface,lamps);
        continue;
      }
      addRibbon(group, ribbon, .12, surface.rail, coastlines,
        { offset: side * (width / 2 - .07), rise: .24, thickness: .24 });
    }
    if (raised) {
      const length = deck[0].distanceTo(deck[1]);
      const sections = Math.ceil(length / 7);
      for (let index = 1; index < sections; index++) {
        const point = deck[0].clone().lerp(deck[1], index / sections);
        if (centerline.every(railPoint => Math.hypot(railPoint.x - point.x, railPoint.z - point.z) > 3.4)) post(group, point, elevation - .26);
      }
    }
    if (channel) for (const support of [deck[2], deck.at(-3)]) post(group, support, support.y - .3);
    for (let index = 1; index < deck.length; index++) {
      const a = deck[index - 1], b = deck[index];
      const offset = new THREE.Vector3(b.z - a.z, 0, a.x - b.x).normalize();
      if (!channel && !raised && (!village || index < deck.length - 1)) post(group, village ? b : a.clone().lerp(b, .68), 1.48);
      const count = Math.max(1, Math.round(a.distanceTo(b) / 3.15));
      const angle = Math.atan2(b.x - a.x, b.z - a.z);
      for (let slot = 0; slot < count; slot++) {
        const pos = a.clone().lerp(b, (slot + .5) / count).addScaledVector(offset, width / 2 - .07);
        const light = { x: pos.x, y: pos.y + .285, z: pos.z, w: .14, h: .10, d: .24, paint: '#ffebc5', angle };
        lamps.push(light);
        railLights.push(light);
      }
    }
  }
  group.add(nightBatch(lamps));
  return {
    group, railLights,
    syncLifts(people, elapsed = Infinity, viewer) {
      for (const lift of lifts) {
        const { base, floor, direction, move } = lift;
        const rise = elevation - base.y;
        let rider, upper = false, lower = false;
        // A camera seek may put the viewer right at either door in one
        // frame. Reserve this car first, even if someone calls it from
        // the opposite landing. Other lifts keep their normal timing.
        if(viewer){
          const dx=viewer.x-base.x,dz=viewer.z-base.z;
          const along=dx*direction.x+dz*direction.z;
          const across=Math.abs(dx*direction.z-dz*direction.x);
          const h=viewer.y-base.y;
          if(across<.08 && Math.abs(along)<.08 && h>=0 && h<=rise)rider=h;
          else if(across<=.86){
            if(along>=0 && along<3.9 && Math.abs(h-rise)<.08)rider=rise;
            if(along<=0 && along>=-lobbyApproach && Math.abs(h)<.09)rider=0;
          }
        }
        if(rider===undefined)for (const point of people) {
          const dx = point.x-base.x, dz = point.z-base.z;
          if (Math.abs(dx) > 4 || Math.abs(dz) > 4) continue;
          const along = dx*direction.x + dz*direction.z;
          const across = Math.abs(dx*direction.z - dz*direction.x);
          if (across > .86) continue;
          const h = point.y-base.y;
          if (across < .08 && Math.abs(along)<.08 && h>=0 && h<=rise) {
            rider = h;
            break;
          }
          // Call from the deck before entry and hold until the last foot clears.
          if (along>=0 && along<3.9 && Math.abs(h-rise)<.08) upper = true;
          if (along<=0 && along>-1.5 && Math.abs(h)<.09) lower = true;
        }
        const goal = upper && !lower ? rise : 0;
        const step = elapsed*3.55;
        const height = rider ?? THREE.MathUtils.clamp(goal,lift.height-step,lift.height+step);
        if (height === lift.height) continue;
        lift.height = height;
        move(height);
        floor.position.y = base.y + height - .05;
        floor.visible = height > .025;
      }
    }
  };
}
