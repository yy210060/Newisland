import {topView} from './map-undersides.js';
import {attachRails} from './rail-footprints.js';
import { campusApproach, campusBed } from './campus-approach.js';
import { waishuanghsiGate } from './waishuanghsi-gate.js';
import {buildRightsScene} from './rights-scenes.js';
import { treeMeshes } from './land-trees.js';
import {trailShelter} from './trail-lookout.js';
import {northHillBuilding,addHillLift} from './north-hill.js';
import {northHillGrove} from './north-hill-grove.js';
import {residentialBalconies,residentialWindow} from './residential-fronts.js';
import { makeCivicSkywalk, civicSkywalkPlot, makeCivicLift, civicLiftPlot } from './skywalk.js';
import { forumPlot } from './forum-terrace.js';
import { makeBoardwalk } from './waterfront.js';
import { campusFootprint, gatePiers, schoolShell } from './entrances.js';
import {terraces,levelFor} from './terraces.js';
import {terraceArt} from './terrace-art.js';
import { scooterClearings } from './scooter-bridge.js';
import { suiteSize, roomDirection } from './resident-home.js';
import { streetPosts } from './night-streets.js';
import { buildPocketDetails } from './pocket-details.js';
import { roomShade } from './room-shade.js';
import { roofscape } from './roofscape.js';
import { roofSculpture } from './roof-sculptures.js';
import { memorialId } from './memorial.js';
import { recreationFurniture, vaultedRoof, basketballNet } from './recreation-art.js';
import { buildInterior, buildVillageShopFurniture, interiorWall, interiorShell } from './interior-art.js';
import { satelliteBuilding } from './satellite-buildings.js';
import { buildVillagePlace, buildVillageScenery } from './village-art.js';
import { walkwayOpen } from './routes.js';
import { airportSeatPlot, harborLots, plazaScreenPlot, roofPad } from './streetscape-plan.js';
import { overlapsCorridor, streetLayout } from './street-layout.js';
import { usesNaturalSurface } from './city-surfaces.js';
import { plantRidges, addRidgeStones, ridgeStone } from './ridge-planting.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { elevation, random, shore } from './terrain.js';
import { buildingAccess, places } from './places.js';
import { airportIslandId, civicIslandId, dailyIslands, districtLinks, inset, islands, okinawa, overseasIslands, ranges } from './islands.js';
import { buildLandmark, civicBuilding, landmarkLots, mall } from './architecture.js';
import { bridgePath } from './bridges.js';
import { airportRunway } from './flight.js';
import { groundHeight, okinawaRoadClearings, okinawaRunway, roadFacing } from './okinawa.js';
import { duckStops } from './plaza-ferry.js';
import { materialFor } from './materials.js';
import { streetArch, treeWell } from './street-frontages.js';
import { addDistrictSigns, buildDistrictFeature } from './district-features.js';
import { markNightLight, nightBatch } from './night-lighting.js';
import { alpineGrowth } from './alpine-landscape.js';
import { buildMountainScenery } from './mountain-scenery.js';
import { addAtelier } from './district-ateliers.js';
import { buildCityBeautification } from './city-beautification.js';
import { makeTowerClimber } from './tower-climber.js';
import { towerCenter, towerShaftBottom, towerTop } from './tower-layout.js';

const roofProfile = new THREE.Shape().moveTo(-.49, -.47).lineTo(.49, -.47)
  .lineTo(.46, -.34).lineTo(.035, .47).lineTo(-.035, .47).lineTo(-.46, -.34);
const roof = new THREE.ExtrudeGeometry(roofProfile, { depth: .968, bevelEnabled: true, bevelThickness: .016,
  bevelSize: .012, bevelSegments: 1, steps: 1 }).translate(0, 0, -.484);
const geometry = {
  ridgeStone, streetArch,
  vault: vaultedRoof(), basketNet: basketballNet(),
  box: new THREE.BoxGeometry(1, 1, 1),
  cushion: new RoundedBoxGeometry(1, 1, 1, 2, .19),
  masonry: new RoundedBoxGeometry(1, 1, 1, 1, .013),
  cylinder: new THREE.CylinderGeometry(.5, .5, 1, 24),
  column: new THREE.CylinderGeometry(.5, .54, 1, 9),
  cone: new THREE.ConeGeometry(.5, 1, 10),
  ...treeMeshes,
  canopy: new THREE.SphereGeometry(.5, 10, 6),
  roof,
  triangle: new THREE.CylinderGeometry(.6, .6, 1, 3),
  sphere: new THREE.SphereGeometry(.5, 12, 8),
  hoop: new THREE.TorusGeometry(.5,.08,6,12)
};
// Keep the same instances, colours and anchors in the overview. Only
// procedural profiles narrower than a few pixels use fewer radial cuts.
// Never swap imported meshes, tree shaders or the invisible picking boxes.
const distantProfiles = new Map([
  [geometry.cylinder,new THREE.CylinderGeometry(.5,.5,1,12)],
  [geometry.canopy,new THREE.SphereGeometry(.5,8,4)],
  [geometry.sphere,new THREE.SphereGeometry(.5,8,6)],
  [geometry.masonry,geometry.box]
]);
export function districtDetail(landmarks){
  const batches=[];
  landmarks.traverse(batch=>{
    if(!batch.isInstancedMesh)return;
    let distant=distantProfiles.get(batch.geometry);
    const shape=distant??batch.geometry;
    if(shape===geometry.box||shape===geometry.column||shape===distantProfiles.get(geometry.cylinder)){
      const exposed=topView(batch,shape);
      if(exposed!==shape)distant=exposed;
    }
    if(distant)batches.push({batch,full:batch.geometry,distant});
  });
  let detail=true;
  return (scale,force=false)=>{
    // A dead band keeps pinch/wheel gestures from oscillating between cuts.
    const next=force||scale>=(detail?1.30:1.52);
    if(next===detail)return;
    detail=next;
    for(const {batch,full,distant} of batches)batch.geometry=detail?full:distant;
  };
}

// Mesh.raycast still reads the triangles when only the material is hidden.
// Keep the objects visible for ancestry checks in hitsAt, skip GPU draws.
const hitMat = new THREE.MeshBasicMaterial({ visible: false, colorWrite: false, depthWrite: false, transparent: true, opacity: 0 });

function kit(shadows = false, contact = null, foliage = null, fabric = null) {
  const items = new Map();
  const glow = [];
  const transform = new THREE.Object3D();
  const color = new THREE.Color();
  return {
    lamp(x, y, z, w, h, d, paint, angle = 0, unit) {
      glow.push({ x, y, z, w, h, d, paint, angle, unit });
    },
    part(shape, x, y, z, w, h, d, paint, angle = 0, tilt = 0, surface = 'paint', slide = 0) {
      if (contact && h > .045) {
        const bottom = y - h/2 - contact.floor;
        if (bottom >= -.001 && bottom < .70) contact.fixtures.push([x,z,w,d,Math.max(0,bottom)]);
      }
      const key = shape + ':' + surface;
      const parts = items.get(key) ?? [];
      parts.push({ x, y, z, w, h, d, paint, angle, tilt, slide });
      items.set(key, parts);
    },
    build() {
      const group = new THREE.Group();
      if (this.workshopTrack) group.userData.workshopTrack=this.workshopTrack;
      for (const [key, parts] of items) {
        const [shape, surface] = key.split(':');
        const finish = surface === 'foliage' ? foliage ?? materialFor('paint')
          : surface === 'fabric' ? fabric ?? materialFor('linen') : materialFor(surface);
        const batch = new THREE.InstancedMesh(geometry[shape], finish, parts.length);
        if (this.doorSensor) group.userData.doorSensor=this.doorSensor;
        batch.castShadow = shadows;
        batch.receiveShadow = true;
        for (const [index, part] of parts.entries()) {
          const { x, y, z, w, h, d, paint, angle, tilt } = part;
          transform.position.set(x, y, z);
          transform.rotation.set(tilt, angle, 0);
          transform.scale.set(w, h, d);
          transform.updateMatrix();
          if (part.slide) (batch.userData.sliding ??= []).push({index,x,slide:part.slide});
          batch.setMatrixAt(index, transform.matrix);
          batch.setColorAt(index, color.set(paint));
        }
        // Only local, stationary batches are eligible for tighter handset culling.
        if (!batch.userData.sliding) batch.userData.districtBatch = (surface === 'foliage' || surface === 'fabric') ? .55 : .025;
        batch.computeBoundingSphere();
        group.add(batch);
      }
      if (glow.length) {
        const batch = nightBatch(glow);
        if (glow.some(light => light.unit)) batch.userData.units = glow.map(light => light.unit);
        batch.userData.windowPanes = glow.flatMap(({ w, h, d }, i) =>
          h >= .27 && h < 1.3 && Math.min(w, d) < .05 && Math.max(w, d) > .2 ? [i] : []);
        group.add(batch);
      }
      return attachRails(group,this);
    }
  };
}

export function makeSatelliteBuilding(id, index) {
  const k = kit(true);
  satelliteBuilding(k, id, index);
  return k.build();
}

function building(k, x, y, z, w, d, stories, wall, roof, opts = {}) {
  const height = stories * 1.15;
  const housing = opts.district === 'villa' || opts.district === 'villa-east';
  const dressed = (opts.district && opts.district !== memorialId) || opts.helipad;
  k.part('box', x, y + .05, z, w, .26, d, opts.stone ?? '#b4ac83', 0, 0, 'stone');
  const surface = opts.surface ?? (['#ad6d53', '#ae7465', '#bb8a70'].includes(wall) ? 'brick' : 'concrete');
  const shellY = y + .18 + height / 2;
  if (opts.openEntry) {
    k.part('box', x, shellY, z - d / 2 + .07, w, height, .14, wall, 0, 0, surface);
    for (const sign of [-1, 1]) k.part('box', x + sign * (w / 2 - .07), shellY, z, .14, height, d, wall, 0, 0, surface);
    for (const [center, width] of [[-.46, .08], [.17, .66]]) k.part('box', x + w * center, shellY, z + d / 2 - .07, w * width, height, .14, wall, 0, 0, surface);
  } else if (opts.recessed) {
    const bays = Math.max(2, Math.floor(w / 1.13));
    const bay = w / bays;
    const casing = .24;
    for (const side of [-1, 1]) {
      const face = z + side * (d / 2 - casing / 2);
      k.part('box', x + side * (w / 2 - casing / 2), shellY, z, casing, height, d - casing * 2, wall, 0, 0, surface);
      for (let f = 0; f < stories; f++) {
        const floor = y + .18 + f * 1.15;
        const stage = (at, up, width, rise) => k.part('box', at, floor + up, face, width, rise, casing, wall, 0, 0, surface);
        const hasEntry = side === 1 && opts.centerEntrance && f === 0;
        stage(x, .986, w, .328);
        const wing = Math.max(0, Math.ceil((w / 2 - 1.58) / bay - .5)) * bay;
        const opening = w / 2 - wing;
        if (hasEntry) {
          if (wing > 0) for (const end of [-1, 1]) stage(x + end * (w - wing) / 2, .122, wing, .244);
        } else stage(x, .122, w, .244);
        const first = x - w / 2;
        const pier = bay - .56;
        for (let i = 0; i <= bays; i++) {
          const at = first + i * bay;
          if (hasEntry && Math.abs(at - x) < opening - .01) continue;
          const edge = i === 0 ? 1 : i === bays ? -1 : 0;
          stage(at + edge * pier / 4, .543, edge ? pier / 2 : pier, .598);
        }
      }
    }
  } else k.part(opts.detail ? 'masonry' : 'box', x, shellY, z, w, height, d, wall, 0, 0, surface);
  const overhang = opts.flat ? .28 : .42;
  if (opts.flat) {
    k.part('box', x, y + height + .3, z, w + overhang, .28, d + overhang, roof, 0, 0, 'roof');
    if (opts.helipad) hospitalRoof(k, x, y + height + .44, z);
    else if (opts.district) roofscape(k, opts.district, x, y + height + .44, z, w, d);
    else k.part('box', x, y + height + .47, z - d * .13, w * .58, .14, d * .46, '#d6d4b3');
    for (const side of [-1, 1]) {
      k.part('box', x + side * (w / 2 + .09), y + height + .52, z, .09, .18, d + .28, wall, 0, 0, surface);
      k.part('box', x, y + height + .52, z + side * (d / 2 + .10), w + .17, .18, .08, wall, 0, 0, surface);
    }
  } else {
    k.part('roof', x, y + height + .65, z, w + overhang, .92, d + overhang, roof, 0, 0, 'roof');
  }
  if (opts.recessed) {
    const coping = y + height + .64;
    for (const side of [-1, 1]) {
      k.part('box', x, coping, z + side * (d / 2 + .101), w + .23, .065, .145, opts.trim ?? '#ccc0aa', 0, 0, 'stone');
      k.part('box', x + side * (w / 2 + .085), coping, z, .15, .065, d + .23, opts.trim ?? '#ccc0aa', 0, 0, 'stone');
    }
  }
  for (let f = 0; f < stories; f++) {
    const wy = y + .71 + f * 1.15;
    const count = housing ? 5 : Math.max(2, Math.floor(w / 1.13));
    for (let i = 0; i < count; i++) {
      const wx = x - w / 2 + w * (i + .5) / count;
      for (const side of [-1, 1]) {
        if (side === 1 && (f === 0 && opts.doorOffset !== undefined && Math.abs(wx - x - opts.doorOffset) < .83 ||
            opts.openEntry && Math.abs(wx - (x - w * .30)) < w * .18 ||
            opts.centerEntrance && f === 0 && Math.abs(wx - x) < 1.58)) continue;
        const facade = z + side * (d / 2);
        const wz = facade + side * (opts.recessed ? -.134 : .015);
        const rim = opts.recessed ? facade + side * .017 : wz + side * .032;
        const frame = opts.surface === 'brick' ? '#ecd5ac' : '#dcd8c4';
        if (opts.district && side === 1) {
          k.part('box', wx, wy + .38, rim + .025, .67, .058, .19, opts.trim ?? '#eee2c8', 0, 0, 'stone');
          k.part('box', wx, wy + .15, wz + .037, .433, .026, .031, '#c4b38e', 0, 0, 'metal');
        }
        if (housing) residentialWindow(k,opts.district,f*5+i+1,wx,wy,wz,side);
        if (opts.detail) k.part('box', wx, wy + .014, wz - side * (opts.recessed ? .035 : .005), .561, .62, .05, '#4a4741');
        k.part('box', wx, wy + .02, wz, .45, .53, .035, opts.glass ?? '#466c74', 0, 0, 'glass');
        for (const edge of [-1, 1]) {
          k.part('box', wx + edge * .238, wy + .02, rim, .061, .62, opts.recessed ? .15 : .10, frame, 0, 0, 'stone');
          k.part('box', wx, wy + .02 + edge * .275, rim, .44, .065, opts.recessed ? .15 : .10, frame, 0, 0, 'stone');
        }
        k.part('box', wx, wy + .02, wz + side * .04, .025, .50, .04, frame, 0, 0, 'metal');
        if (!housing && (i + f * 2 + (side + 1)) % 5 !== 4) {
          k.lamp(wx, wy + .02, wz + side * .051, .39, .43, .018, i % 3 ? '#ffd49a' : '#ffe9ba');
        }
        k.part('box', wx, wy - .31, rim + side * .038, .59, .066, .182, '#b7b39c', 0, 0, 'stone');
      }
    }
    k.part('box', x, y + .21 + (f + 1) * 1.15, z, w + .06, .075, d + .05, opts.trim ?? '#d8bc9d', 0, 0, 'stone');
    for (const side of [-1, 1]) {
      for (let i = 0; i < Math.max(1, Math.floor(d / 1.2)); i++) {
        const wz = z - d / 2 + d * ((i + .5) / Math.max(1, Math.floor(d / 1.2)));
        k.part('box', x + side * (w / 2 + .022), wy, wz, .065, .46, .36, opts.glass ?? '#557b74', 0, 0, 'glass');
        // A projecting stone lintel and a shallower drip sill catch different
        // sunlight on the east and west returns. Stay clear of the lamp face.
        if (dressed) {
          const edge = x + side * w/2;
          k.part('box', edge + side*.082, wy+.256, wz, .181, .059, .51, opts.trim ?? '#e0d2b3', 0, 0, 'stone');
          k.part('box', edge + side*.055, wy-.251, wz, .127, .053, .453, '#ae9e83', 0, 0, 'stone');
          k.part('box', edge + side*.042, wy, wz+side*.195, .091, .454, .044, '#475b59', 0, 0, 'metal');
        }
        if (housing || (f + i) % 3 !== 2) k.lamp(x + side * (w / 2 + .059), wy, wz, .018, .39, .29, '#ffd69c', 0, housing ? f * 5 + (side < 0 ? 1 : 5) : undefined);
      }
    }
  }
  const doorX = x + (opts.doorOffset ?? 0);
  if (opts.district && !opts.centerEntrance && w > 3.1) {
    const front = z + d / 2;
    for (const s of [-1,1]) {
      k.part('box', x + s * (w/2 - .11), shellY, front + .05, .155, height, .14, opts.trim ?? '#d5bc9e', 0, 0, 'stone');
      if(opts.doorOffset===undefined) k.part('box', doorX + s*.056, y+.62, front+.128, .027,.24,.064,'#e3b764',0,0,'metal');
    }
    if (!housing && opts.doorOffset !== undefined && !opts.helipad && opts.district !== 'airport') {
      k.part('box',doorX,y+1.56,front+.29,1.48,.10,.73,'#426560',0,0,'metal');
      k.part('box',doorX,y+1.60,front+.30,1.52,.048,.76,'#dcb172',0,0,'metal');
      k.lamp(doorX,y+1.498,front+.49,1.22,.022,.054,'#ffdba0');
    }
  }
  if (!opts.openEntry && !opts.centerEntrance && opts.doorOffset !== undefined) {
    const front=z+d/2;
    k.doorSensor=[doorX,y,front];
    k.part('box',doorX,y+.63,front+.035,1.02,1.26,.068,'#223132');
    k.part('box',doorX,y+1.29,front+.105,1.17,.10,.20,'#a69d89',0,0,'metal');
    // The sensor, bronze fascia and runner hang above both moving panels.
    // End stops lie behind the door track, with no raised threshold.
    k.part('box',doorX,y+1.303,front+.219,1.21,.047,.045,'#dcb471',0,0,'metal');
    k.part('box',doorX,y+1.321,front+.257,.23,.077,.065,'#213f43',0,0,'metal');
    k.part('box',doorX,y+1.316,front+.294,.113,.035,.017,'#7ba5ae',0,0,'glass');
    for (const side of [-1,1]) {
      k.part('box',doorX+side*.528,y+.64,front+.039,.041,1.22,.076,'#ad8653',0,0,'metal');
      k.part('box',doorX+side*.459,y+1.221,front+.074,.049,.02,.033,'#efcf91',0,0,'metal');
    }
    for(const side of [-1,1]){
      const dx=side*.506, px=doorX+side*.255;
      k.part('box',px,y+.63,front+.126,.509,1.25,.066,'#426065',0,0,'metal',dx);
      k.part('box',px,y+.737,front+.171,.434,.92,.028,'#739fa5',0,0,'glass',dx);
      k.part('box',px,y+.756,front+.19,.431,.052,.021,'#e7dca4',0,0,'metal',dx);
      k.part('box',doorX+side*.072,y+.607,front+.208,.032,.245,.048,'#e3b764',0,0,'metal',dx);
    }
  } else if (!opts.openEntry && !opts.centerEntrance) {
    k.part('box', doorX, y + .65, z + d / 2 + .04, .79, 1.16, .08, '#5d6461', 0, 0, 'timber');
    if (dressed) {
      const front = z+d/2;
      k.part('box',doorX,y+1.247,front+.089,1.086,.084,.192,opts.trim ?? '#d5c2a0',0,0,'stone');
      k.part('box',doorX,y+1.277,front+.19,1.105,.039,.031,'#b78754',0,0,'metal');
      // Brass kick plates and a recessed lower panel on each oak leaf.
      for(const s of [-1,1]) {
        k.part('box',doorX+s*.197,y+.324,front+.087,.308,.282,.029,'#7e5840',0,0,'timber');
        k.part('box',doorX+s*.197,y+.151,front+.098,.374,.065,.036,'#bf975d',0,0,'metal');
      }
    }
    for (const side of [-1, 1]) {
      k.part('box', doorX + side * .47, y + .68, z + d / 2 + .094, .105, 1.18, .14, '#a39d8e', 0, 0, 'stone');
      k.part('box', doorX + side * .15, y + .84, z + d / 2 + .094, .243, .61, .025, '#42616c', 0, 0, 'glass');
    }
  }
  if (!opts.centerEntrance) {
    k.part('box', doorX, y + 1.43, z + d / 2 + .065, .63, .13, .12, '#b8a286');
    k.lamp(doorX, y + 1.43, z + d / 2 + .133, .54, .075, .032, '#ffe0a8');
  }
}

function hospitalRoof(k, x, roofHeight, z) {
  const [w, d] = roofPad.size;
  const [dx, dz] = roofPad.offset;
  const px = x + dx, pz = z + dz;
  const deck = roofHeight + .17;
  const mark = deck + .092;
  k.part('box', px, deck, pz, w, .18, d, '#4d6268', 0, 0, 'concrete');
  for (const side of [-1, 1]) {
    k.part('box', px + side * (w / 2 - .11), mark, pz, .086, .025, d - .17, '#f2dd9e');
    k.part('box', px, mark, pz + side * (d / 2 - .1), w - .18, .025, .086, '#f2dd9e');
    k.part('box', px + side * .31, mark, pz, .14, .025, 1.12, '#f7edce');
    for (const end of [-1, 1]) {
      k.part('cylinder', px + side * (w / 2 - .21), mark + .04, pz + end * (d / 2 - .21), .14, .09, .14, '#606c66');
      k.lamp(px + side * (w / 2 - .21), mark + .10, pz + end * (d / 2 - .21), .13, .055, .13, '#bce6cf');
    }
  }
  k.part('box', px, mark, pz, .66, .025, .14, '#f7edce');
  k.part('box', x - 1.47, roofHeight + .39, z - .68, 1.10, .78, .93, '#c2c9ba', 0, 0, 'concrete');
  k.part('box', x - 1.47, roofHeight + .81, z - .68, 1.24, .10, 1.03, '#7f9592', 0, 0, 'metal');
  k.part('box', x - 1.47, roofHeight + .36, z - .201, .52, .72, .06, '#617a7d', 0, 0, 'metal');
  k.lamp(x - 1.47, roofHeight + .77, z - .15, .26, .054, .065, '#ffdea5');
}

function tree(k, x, y, z, size, color, rng, tall = false) {
  // Preserve the planting sequence (tree wells, shade masks and street
  // clearances) while replacing each pair of balls with a branched crown.
  const turn = rng() * 6, height = tall ? size * 1.34 : size;
  k.part('trunk', x, y, z, size*.91, height, size*.91, '#73523c', turn);
  if (tall) {
    k.part('pine', x, y+size*.817, z, size*.69, size*1.12, size*.69, color, rng()*6, 0, 'foliage');
  } else {
    const dx=(rng()-.5)*.095*size, dz=(rng()-.5)*.095*size;
    const width=size*(.91+.083*rng()), depth=size*(.89+.108*rng());
    k.part('crown',x+dx,y+size*.755,z+dz,width,size*.816,depth,color,rng()*6,0,'foliage');
  }
}

function slab(k, x, z, w, d, paint = '#d3c098', y = 1.64) {
  k.part('box', x, y, z, w, .10, d, paint);
}

function fountain(k, x, z, color = '#8cb2b6') {
  k.part('cylinder', x, 1.72, z, 3.0, .25, 3.0, '#dac9a4');
  k.part('cylinder', x, 1.86, z, 2.50, .09, 2.5, color);
  k.part('column', x, 2.20, z, .28, .66, .28, '#ead6ae');
  k.part('cylinder', x, 2.53, z, .90, .09, .90, '#ead6ae');
  k.part('sphere', x, 2.67, z, .32, .32, .32, '#cce1d2');
}

function runway(k, { x, z, length, width, surface }) {
  slab(k, x, z, length, width, '#758684', surface - .05);
  for (let i = -Math.floor(length * .38); i <= Math.floor(length * .38); i++) {
    slab(k, x + i, z, .54, .075, '#e8d9ae', surface);
  }
  for (const side of [-1, 1]) {
    for (let lane = -2; lane <= 2; lane++) {
      slab(k, x + side * (length / 2 - .6), z + lane * width * .12, .40, .077, '#efdfba', surface);
    }
    for (let step = 0; step <= Math.ceil(length / 1.4); step++) {
      const cx = x - length / 2 + .30 + (length - .60) * step / Math.ceil(length / 1.4);
      const cz = z + side * (width / 2 - .13);
      k.part('box', cx, surface + .024, cz, .14, .052, .135, '#bdad8b');
      k.lamp(cx, surface + .072, cz, .141, .033, .137, step < 2 ? '#b6e0ba' : '#e9d7a8');
    }
  }
}

function thematic(k, island) {
  if (island.id === airportIslandId) runway(k, airportRunway);
  if (island.id === okinawa.id) {
    runway(k, okinawaRunway);
    for (let i = 0; i < 13; i++) {
      k.part('box', -7 + i * .33, 1.73, 11.87, .09, .035, 1.32, '#dbd0ac');
    }
  }
  if (island.id === 'soochow' || island.id === inset.id) {
    const dock = island.id === 'soochow' ? duckStops.campus : duckStops.plaza;
    const [bx, bz] = dock.board, [sx, sz] = dock.shore;
    const dx = bx - sx, dz = bz - sz;
    const length = Math.hypot(dx, dz) - .53, angle = Math.atan2(dx, dz);
    for (let i = 0; i <= Math.ceil(length / .29); i++) {
      const t = i / Math.ceil(length / .29);
      const x = sx + dx * t * .90 - island.x, z = sz + dz * t * .90 - island.z;
      const y = 1.57 - t * .51;
      k.part('box', x, y, z, 1.06, .16, .31, '#ae8d65', angle, 0, 'timber');
      if (i % 5 !== 0) continue;
      for (const sign of [-1, 1]) {
        k.part('column', x + sign * .47, y * .49, z, .12, y + .3, .12, '#8f745b', 0, 0, 'timber');
        k.lamp(x + sign * .47, y + .25, z, .12, .12, .12, '#ffcc82');
      }
    }
  }
  if (island.id === 'soochow' && walkwayOpen(island, 5.25, 5.92, 1.3)) fountain(k, 5.25, 5.92);
}

function pathLamp(k, x, z) {
  k.part('column', x, 2.11, z, .11, 1.04, .11, '#777761');
  k.part('box', x, 2.68, z, .25, .18, .25, '#b5a27c');
  k.lamp(x, 2.67, z, .260, .105, .260, '#ffe3a4');
}

function facilityModel(k, place) {
  const [x, z] = place.local, [w, d] = place.size;
  const doorOffset = buildingAccess(place).door[0] - x;
  switch (place.model) {
    case 'campus':
    case 'plaza':
    case 'wheel': return;
    case 'school': {
      const [cx,cz,span,depth] = schoolShell(place);
      const edge = cz + depth/2;
      building(k, cx, 1.63, cz, span, depth, 3, '#bb8a70', '#a38870', { flat: true, district: place.id,
        doorOffset:x + doorOffset - cx, glass: '#65838a' });
      // Suspend the canopy from the wall so the whole ramp turn stays open.
      k.part('box',cx,3.85,edge+.53,span+.30,.18,1.30,'#be945d',0,0,'timber');
      k.part('box',cx,3.968,edge+.53,span+.35,.055,1.34,'#477174',0,0,'metal');
      for (let i=-3;i<=3;i++) {
        const px=cx+i*.97;
        k.part('box',px,3.735,edge+.48,.085,.095,1.11,'#754d3d',0,0,'timber');
        if (Math.abs(px - x - doorOffset) > .68) {
          k.part('masonry',px,2.68,edge+.042,.13,2.10,.128,'#ab7257');
          k.part('box',px,3.45,edge+.34,.074,.088,.85,'#73624e',0,-.72,'metal');
        }
      }
      break;
    }
    case 'hospital':
      building(k, x, 1.63, z, w, d * .75, 3, '#d9ddc0', '#9baf94', { flat: true, glass: '#659284', helipad: true, doorOffset: -w * .30 });
      for (const f of [0, 1]) {
        k.part('box', x, 3.25 + f * 1.15, z + d * .383, w * .83, .41, .12, '#719193');
        for (let panel = -3; panel <= 3; panel++) {
          k.lamp(x + panel * w * .109, 3.25 + f * 1.15, z + d * .383 + .068, w * .091, .30, .028, '#ffe4ae');
        }
      }
      k.part('box',x-.45,3.32,z+d*.47,w*.71,.16,1.30,'#43787b',0,0,'metal');
      k.part('box',x-.45,3.42,z+d*.47,w*.72,.065,1.32,'#efe5c6',0,0,'stone');
      k.lamp(x-.45,3.226,z+d*.57,w*.67,.032,.052,'#ffedbc');
      // The raised apron and hospital floor meet at one flush threshold.
      k.part('box',x+doorOffset,1.595,z+d*.375+.10,1.48,.079,.26,'#b2c4bb',0,0,'stone');
      k.part('box', x+2.86, 4.21, z+d*.386, 1.05, 1.05, .17, '#fcf4df');
      k.part('box', x+2.86, 4.21, z+d*.386+.10, .235,.78,.047,'#c15042');
      k.part('box', x+2.86, 4.21, z+d*.386+.11, .78,.235,.047,'#c15042');
      for(let i=-3;i<=3;i++) if(Math.abs(i*.76-doorOffset)>.8) k.part('box',x+i*.76,2.43,z+d*.378,.64,1.26,.048,'#46858c',0,0,'glass');
      break;
    case 'market':
      for (let j = 0; j < 3; j++) for (const side of [-1, 1]) {
        const sx = x + (j - 1) * w / 3, sz = z + side * d * .27;
        for (const sign of [-1, 1]) k.part('box', sx + sign * .82, 2.61, sz, .14, 1.88, .16, '#a78b67');
        const cloth = ['#b65236','#347671','#d58832'][j], top = 3.66 - Math.abs(j-1)*.16;
        k.part('box',sx,top-.16,sz,w/3-.02,.18,d*.53,'#755443',0,side*.13,'timber');
        for(let i=-4;i<=4;i++) {
          const px = sx+i*w/27;
          const color = i%2 ? '#f6dea1' : cloth;
          k.part('box',px,top-.036,sz,w/27-.005,.078,d*.53,color,0,side*.13,'linen');
          k.part('box',px,top-.33,sz+side*d*.261,w/27-.005,.25,.055,color,0,0,'fabric');
        }
        for (const t of [-1,1]) {
          k.part('cylinder',sx+t*.82,2.89,sz+side*1.15,.16,.63,.16,'#693d30');
          k.part('sphere',sx+t*.82,2.77,sz+side*1.15,.34,.44,.34,'#d45334');
          k.lamp(sx+t*.82,2.77,sz+side*1.31,.13,.17,.032,'#ffb55e');
        }
        k.part('box', sx, 2.0, sz + .10, 1.6, .74, .55, '#724332',0,0,'timber');
        const face = sz+.10+side*.29;
        for (let slat=-5;slat<=5;slat++) {
          k.part('box',sx+slat*.144,2.0,face,.135,.62,.034,slat%2?'#a8603d':'#b97348',0,0,'timber');
        }
        k.part('box',sx,2.333,sz+.1,1.68,.074,.65,'#e6b977',0,0,'timber');
        k.part('box',sx,1.70,face,1.62,.095,.07,'#56392c',0,0,'timber');
        k.part('box',sx,2.032,face+side*.039,.72,.39,.044,'#f5d692',0,0,'timber');
        k.part('box',sx,2.032,face+side*.065,.66,.33,.017,cloth);
        for (let i=-1;i<=1;i++) {
          k.part('sphere',sx+i*.145,2.03,face+side*.083,.137,.14,.033,'#ffe8ae');
          k.part('box',sx+i*.145,2.112,face+side*.084,.049,.046,.022,'#f8da89');
        }
        if (j !== 0 || side !== 1) for (let i=-3;i<=3;i++) {
          for (let row=0;row<2;row++) k.part('sphere',sx+i*.18,2.445+row*.024,sz+.01+row*.184,
            .176,.16,.17,['#cc503b','#82a147','#e6a338'][(row+j)%3]);
        }
        k.part('box', sx, 2.88, sz + .12, 1.48, .115, .18, '#b69b70');
        k.lamp(sx, 2.86, sz + .19, 1.30, .080, .14, '#ffce82');
      }
      break;
    case 'fire':
    case 'police':
      civicBuilding(k, x, z, w, d, place.id === 'fire');
      break;
    case 'park':
    case 'court':
      recreationFurniture(k,place);
      break;
    case 'lookout':
      trailShelter(k,place);
      break;
    case 'airport':
      building(k, x, 1.64, z, w, d, 1, '#bec2b2', '#8fa49e', { flat: true, district: place.id, doorOffset });
      k.part('box', x + .55, 2.43, z + d / 2 + .075, w * .61, .70, .13, '#638d90');
      for (let panel = -2; panel <= 2; panel++) {
        k.lamp(x + .55 + panel * w * .116, 2.44, z + d / 2 + .147, w * .098, .53, .026, '#ffe2af');
      }
      for (let i=-2;i<=2;i++) k.part('box',x+.55+i*w*.116,2.43,z+d/2+.15,.04,.70,.07,'#ccd5cb',0,0,'metal');
      pathLamp(k, x + w * .58, z + d * .38);
      k.part('box', x, 2.86, z + d / 2 + .23, w * 1.01, .16, .66, '#b9c6b6');
      break;
    case 'housing':
      building(k, x, 1.63, z, w, d, 3, place.color, '#8e8270', { flat: true, district: place.id, doorOffset });
      residentialBalconies(k,place,1.63);
      break;
    case 'office':
      building(k, x, 1.64, z, w, d, 2, '#b58069', '#858c7b', { flat: true, district: place.id, doorOffset, glass: '#58767a' });
      for (const side of [-1, 1]) k.part('box', x, 2.89, z + side * d * .55, w + .56, .23, .64, '#c4a181');
      break;
    case 'beach':
      for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
        k.part('sphere', x + side * 2.5, -.31, z + 4.5 + i * .69, .27, .26, .27, '#ddb16f');
      }
      break;
    case 'tower':
      mall(k, x, z, w, d);
      break;
    case 'harbor':
      for (const q of [-1, 1]) k.part('box', x + q * w * .48, 1.0, z + .55, .35, 1.35, .38, '#977959');
      for (const [i, paint] of ['#d4a664', '#82aca2', '#c98373'].entries()) {
        building(k, x + (i - 1) * 1.08, 1.63, z - .65, 1.02, 1.36, 1 + (i % 2), paint, '#878d78', { flat: true });
      }
      break;
  }
}

function overseasBuilding(k, place) {
  const [x, z] = place.local, [w, d] = place.size;
  const y = Math.max(1.63, groundHeight(x, z) + .05);
  if (place.model === 'shureimon') {
    for (const side of [-1, 1]) for (const end of [-1, 1]) k.part('column', x + side * 1.4, y + 1.17, z + end * .65, .22, 2.34, .23, '#ad584d', 0, 0, 'timber');
    for (const [height, width, depth] of [[2.65, w, d], [3.62, w * .76, d * .77]]) {
      k.part('roof', x, y + height, z, width, .95, depth, '#9e604e', 0, 0, 'roof');
      k.part('box', x, y + height - .43, z, width * .85, .13, depth * .87, '#d1a47a', 0, 0, 'timber');
    }
    k.part('box', x, y + 2.37, z + 1.08, 1.13, .35, .08, '#caad75', 0, 0, 'timber');
    k.lamp(x, y + 2.37, z + 1.13, .77, .16, .022, '#ffcb85');
  } else if (place.model === 'kokusai') {
    for (let slot = 0; slot < 4; slot++) {
      const bx = x + (slot - 1.5) * 1.87;
      building(k, bx, y, z, 1.72, d, 1 + slot % 2, ['#cfac8a', '#b68165', '#a0afa2', '#be9a7f'][slot], '#ad8d74', { flat: true });
      k.part('box', bx, y + 1.13, z + d * .62, 1.60, .18, .79, ['#7d9995', '#be8265', '#d0ad72', '#86a077'][slot], 0, .11, 'roof');
    }
  } else {
    const shop = place.model === 'souvenir-shop';
    const market = place.model === 'makishi';
    building(k, x, y, z, w, d, market ? 2 : 1, market ? '#cfb996' : shop ? '#b69877' : '#b7c4b5',
      market ? '#a49377' : shop ? '#a86350' : '#919e8d', { flat: !shop, surface: shop ? 'timber' : 'concrete', openEntry: shop });
    k.part('box', x, y + 1.26, z + d * .61, w, .16, .61, '#a9b5a5', 0, 0, 'metal');
    for (let i = -2; i <= 2; i++) {
      if (shop && i === -2) continue;
      k.part('box', x + i * w * .16, y + .72, z + d * .506, w * .13, .66, .075, '#648687', 0, 0, 'glass');
      k.lamp(x + i * w * .16, y + .72, z + d * .522, w * .10, .57, .025, '#ffdb9e');
    }
    if (shop) {
      // The ceramics shop has a narrow left return. Both screens telescope
      // into the long wall on the right, never swinging over the pavement.
      const span=w*.26, door=x-w*.29, front=z+d/2;
      k.workshopTrack=[door,y,front];
      k.part('box',door+span*.5,y+1.163,front-.199,span*2.07,.049,.129,'#563c32',0,0,'timber');
      for(const side of [-1,1]){
        const px=door+side*span*.25, pz=front-(side===1?.175:.238);
        const slide=span*(side===1?.51:1.01);
        const panel=(dx,up,width,height,color,depth=.042,material='timber')=>
          k.part('box',px+dx,y+up,pz,width,height,depth,color,0,0,material,slide);
        panel(0,.74,span*.405,.68,'#79a09f',.018,'glass');
        panel(0,.302,span*.401,.215,'#a36142',.03);
        for(const s of [-1,1])panel(s*span*.224,.659,span*.049,.947,'#613e2f');
        for(const up of [.198,.423,.839,1.096])panel(0,up,span*.403,.047,'#814530',.046);
        panel(0,.945,.024,.17,'#dbaf74');
        k.part('box',px-side*.155,y+.561,pz+.025,.027,.235,.027,'#ebbf76',0,0,'timber',slide);
      }
      for (const [index, item] of ['wind-lion', 'pottery', 'bingata'].entries()) {
        const px = x + (index - 1) * .65;
        k.part('box', px, y + .36, z - d * .26, .58, .60, .32, '#af916b', 0, 0, 'timber');
        keepsake(k, item, px, y + .68, z - d * .26);
        const ledge = x + (index - 1) * w * .16;
        k.part('box',ledge,y+.433,z+d*.5+.188,w*.15,.063,.319,'#85573f',0,0,'timber');
        keepsake(k,item,ledge,y+.465,z+d*.5+.213,1.28);
      }
    }
  }
}

function hasLotClearance(lots, x, z, w, d, setback) {
  return lots.every(place => Math.abs(x - place.local[0]) >= (w + place.size[0]) / 2 + setback ||
    Math.abs(z - place.local[1]) >= (d + place.size[1]) / 2 + setback);
}

function insideShore(island, x, z) {
  return Math.hypot(x, z / island.along) < shore(Math.atan2(z / island.along, x), island.radius, island.seed) * .88;
}

function planter(k, x, y, z, w = .74) {
  k.part('box', x, y + .18, z, w, .38, .50, '#ad9f8b', 0, 0, 'stone');
  k.part('box', x, y + .375, z, w - .11, .04, .38, '#605e45');
  for (const side of [-1, 1]) {
    k.part('canopy', x + side * w * .22, y + .49, z, .39, .40, .35, side > 0 ? '#60815a' : '#7c935b');
  }
}

function streetSpaceOpen(island, x, z, w, d) {
  const area = [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];
  return streetLayout(island).protectedRoutes.every(route => !overlapsCorridor(area, route));
}

function overseasStreetscape(k, island, landmarks, roadLots) {
  const lots = [];
  for (const [i, [x, z, w, d]] of harborLots.entries()) {
    if (!insideShore(island, x, z) || !hasLotClearance(landmarks, x, z, w, d + .56, .28) ||
      !hasLotClearance(lots, x, z, w, d + .56, .16) ||
      !streetSpaceOpen(island, x, z, w + .32, d + .51)) continue;
    const corners = [-1, 1].flatMap(a => [-1, 1].map(b => groundHeight(x + a * w / 2, z + b * d / 2)));
    if (Math.max(...corners) - Math.min(...corners) > .54) continue;
    const y = Math.max(...corners) - .035, stories = i % 3 === 0 ? 2 : 1;
    const wall = ['#d3bfa4', '#a6b5a8', '#bb8871', '#b7bbb0'][i % 4];
    building(k, x, y, z, w, d, stories, wall, i % 3 === 1 ? '#879588' : '#9f6555', { flat: i % 3 === 1 });
    const face = z + d / 2;
    k.part('box', x, y + 1.06, face + .18, w * .90, .13, .47,
      ['#647f7f', '#a76551', '#9c8a58'][i % 3], 0, -.12, 'roof');
    k.part('box', x + w * .24, y + 1.40, face + .086, w * .38, .23, .06, '#fff0ce', 0, 0, 'timber');
    k.lamp(x + w * .24, y + 1.40, face + .123, w * .34, .13, .025, '#ffd486');
    k.part('box', x + w * .29, y + .31, face + .145, .27, .40, .28, '#a78458', 0, 0, 'timber');
    lots.push({ local: [x, z], size: [w, d + .56] });
  }
  for (const [i, [x, z]] of [[-13.4, 2.95], [-10.6, 3.11], [-7.8, 3.03], [2.4, 3.4], [5.5, 2.9],
    [11.9, 4.6], [16.8, 5.7], [19.5, 6], [9, -6.6], [7, -8], [-9.8, 9.6], [-3, 9.16],
    [-11.8, 8.2], [14.5, 4.5], [-10.1, -11.35], [22.2, 5.9], [24.1, 4.7], [19.6, 3.44],
    [-13.73, 6.72], [-16.0, 7.32], [-15.3, 5.6], [17.9, 8.3], [22.5, 9.0], [25.9, 8.63]].entries()) {
    if (!insideShore(island, x, z) || !hasLotClearance([...landmarks, ...roadLots, ...lots], x, z, .68, .57, .19) ||
      !streetSpaceOpen(island, x, z, .68, .65)) continue;
    const y = groundHeight(x, z);
    planter(k, x, y, z, .67);
    if (i % 2 === 0) {
      k.part('column', x - .27, y + .84, z - .06, .065, 1.66, .065, '#536866', 0, 0, 'metal');
      k.part('box', x - .27, y + 1.62, z - .06, .18, .21, .18, '#a57456');
      k.lamp(x - .27, y + 1.61, z - .06, .19, .11, .19, '#ffc483');
    }
    lots.push({ local: [x, z], size: [.69, .56] });
  }
  return lots;
}

const mageCourt = { local: [18, -10], size: [2.7, 2.7] };
function harborSculptureCourt(k) {
  const [x, z] = mageCourt.local;
  const y = Math.min(...[-1, 1].flatMap(dx => [-1, 1].map(dz => groundHeight(x + dx, z + dz))));
  k.part('box', x, y + .16, z, 2.50, .38, 2.48, '#a19d8d', 0, 0, 'stone');
  k.part('cylinder', x, y + .47, z, 1.38, .29, 1.38, '#626c69', 0, 0, 'stone');
  k.part('cylinder', x, y + .645, z, 1.54, .09, 1.54, '#b6ada0', 0, 0, 'stone');
  for (const offset of [-.93, .93]) k.lamp(x + offset, y + .36, z + .97, .10, .035, .13, '#dfbf87');
  k.part('hoop', x, y + .721, z, 1.13, 1.13, .08, '#807395', 0, Math.PI / 2, 'metal');
}

function landscape(k, island, facilities, shade) {
  const planting = plantRidges(k, island, facilities);
  if (planting) {
    addRidgeStones(k, island, planting);
    for (const {x,z,scale} of planting.sites) shade?.push([x,z,scale*.96]);
  }
  const rng = random(island.seed + 1209);
  const palette = island.biome === 'gender'
    ? ['#9d7996', '#75965e', '#b58ca7', '#8caa70']
    : ['#6c9c67', '#507a58', '#87ab6c', '#a2ac65', '#719457'];
  const count = island.id === okinawa.id ? 62 : island.biome === 'campus' ? 25 : 14;
  for (let i = 0; i < count; i++) {
    const angle = rng() * Math.PI * 2;
    const radius = shore(angle, island.radius, island.seed) * (island.id === okinawa.id ? .19 + rng() * .69 : .57 + rng() * .31);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius * island.along;
    if (island.biome === 'beach' && z > .45 || island.id === okinawa.id && z > 10 && Math.abs(x) < 17) continue;
    if (facilities.some(place => Math.abs(x - place.local[0]) < place.size[0] / 2 + .55 && Math.abs(z - place.local[1]) < place.size[1] / 2 + .55)) continue;
    if (!usesNaturalSurface(island, x, z) && rng() < .45) continue;
    if (!streetSpaceOpen(island, x, z, 1.16, 1.16)) continue;
    const y = island.id === okinawa.id ? groundHeight(x, z) : elevation(x, z, island);
    if (!usesNaturalSurface(island, x, z)) treeWell(k, island, x, y, z);
    const size = 1.22 + rng() * 1.36;
    const color = palette[Math.floor(rng() * palette.length)];
    shade?.push([x,z,size*.60]);
    tree(k, x, y - .06, z, size, color, rng, rng() > .54);
  }
}

export function makeLandmarks(invalidate, streetPostsOut = [], foliage = null, fabric = null, plantShade = null) {
  const scene = new THREE.Group();
  const interactive = new THREE.Group();
  scene.add(interactive);
  for (const island of [...islands, ...dailyIslands, ...ranges, inset, ...overseasIslands]) {
    // The towns bake tree wells into their paving. Mountain trees need
    // real shadows on their irregular slopes when close shadows are enabled.
    const k = kit(island.biome === 'mountain', null, foliage);
    const deck = makeBoardwalk(island, k);
    const localPlaces = places.filter(place => place.island === island.id);
    const streetscape = kit(true, null, foliage);
    const details = buildPocketDetails(streetscape, island);
    if (island.biome !== 'village') thematic(k, island);
    const lot = landmarkLots[island.id];
    const clearings = [...localPlaces];
    const terrace=Object.values(terraces).find(t=>t.island===island.id);
    if(terrace){
      const {x,door,bottom,width,last}=terrace;
      const left=x-width/2-.8,right=last+1.1;
      clearings.push({local:[(left+right)/2,(door+bottom)/2],size:[right-left,bottom-door+1]});
    }
    const reserve = island.id && streetLayout(island).reserve;
    if (reserve) clearings.push(reserve);
    clearings.push(...scooterClearings(island.id));
    if (island.id === inset.id) clearings.push(plazaScreenPlot,forumPlot);
    if (lot) clearings.push({ local: lot.slice(0, 2), size: lot.slice(2) });
    const feature = buildDistrictFeature(streetscape, island);
    const civic = buildCityBeautification(streetscape, island);
    const atelier = addAtelier(streetscape, island.id);
    if (atelier) clearings.push(atelier);
    const observation=buildRightsScene(streetscape,island);
    if (observation) clearings.push(observation);
    if (island.id === terraces.campus.island) {
      // Leave the north walk to students and the south approach clear of
      // lamps at eye level, including the longer portrait camera path.
      feature.labels.push(...campusApproach(streetscape));
      clearings.push(campusBed, ...gatePiers, { local: [-1.17,-6.56], size: [13.1,1.74] },
        { local: [0,12.6], size: [4.6,4.6] });
    }
    if (civic) clearings.push(...civic.plots);
    const mountain = island.biome === 'mountain' ? buildMountainScenery(streetscape, island, building, invalidate) : null;
    if (mountain) clearings.push(...mountain.clearings);
    if (feature) clearings.push(feature);
    if (island.id === okinawa.id) {
      northHillGrove(streetscape);
      clearings.push({local:[-10.1,-13.7],size:[10.7,6.6]},...okinawaRoadClearings());
      clearings.push(mageCourt, airportSeatPlot);
      clearings.push(...overseasStreetscape(streetscape, island, feature ? [...localPlaces, feature] : localPlaces, clearings));
    }
    const strip = island.id === airportIslandId ? airportRunway : island.id === okinawa.id ? okinawaRunway : null;
    if (strip) clearings.push({ local: [strip.x, strip.z], size: [strip.length + 2.5, strip.width + 2] });
    if (island.id === 'soochow' || island.id === inset.id) {
      const dock = island.id === 'soochow' ? duckStops.campus : duckStops.plaza;
      clearings.push({ local: [dock.shore[0] - island.x, dock.shore[1] - island.z], size: [2.1, 3.1] });
    }
    if (island.id === civicIslandId) {
      clearings.push(civicSkywalkPlot,civicLiftPlot,{ local: [.20, 6.4], size: [8.9, 3.6] }, { local: [-5.25, 4.55], size: [3.5, 1.2] });
    }
    for (const [from, to] of districtLinks) {
      if (island.id !== from && island.id !== to) continue;
      const path = bridgePath(from, to);
      const landing = island.id === from ? path[0] : path.at(-1);
      clearings.push({ local: [landing.x - island.x, landing.z - island.z], size: [3.5, 3.6] });
    }
    clearings.push(...details);
    const posts = mountain ? [] : streetPosts(island, clearings);
    streetPostsOut.push(...posts);
    if (island.biome === 'village') buildVillageScenery(k, island, [...details, ...posts]);
    else if (mountain) alpineGrowth(k, island, clearings, mountain.ground);
    else {
      const shade = plantShade ? [] : null;
      landscape(k, island, [...clearings, ...posts], shade);
      if (shade?.length) plantShade.set(island.id, shade);
    }
    const group = k.build();
    group.position.set(island.x, 0, island.z);
    group.userData.area = island.id ?? 'range';
    scene.add(group);
    if (island.id === civicIslandId) group.add(makeCivicSkywalk(),makeCivicLift());
    if (deck) group.add(deck);
    if(terrace) group.add(terraceArt(terrace));
    if (island.id === terraces.campus.island) group.add(waishuanghsiGate());
    const publicSpace = streetscape.build();
    if (island.id === okinawa.id) {
      const statue = kit(true);
      harborSculptureCourt(statue);
      const sculpture = statue.build();
      sculpture.name = 'harbor-sculpture-court';
      const [x, z] = mageCourt.local;
      const y = Math.min(...[-1, 1].flatMap(dx => [-1, 1].map(dz => groundHeight(x + dx, z + dz))));
      const mount = new THREE.Group();
      mount.name = 'dark-magician-mount';
      mount.position.set(x, y + .72, z);
      mount.rotation.y = roadFacing(x, z);
      sculpture.add(mount);
      publicSpace.add(sculpture);
      const [seatX, seatZ] = airportSeatPlot.local;
      const seat = new THREE.Group();
      seat.name = 'airport-friren-seat';
      const baseHeight = Math.max(...[-1.5, 0, 1.5].flatMap(dx =>
        [-1.5, 0, 1.5].map(dz => groundHeight(seatX + dx, seatZ + dz))));
      const pedestal = kit(true);
      pedestal.part('cylinder', seatX, baseHeight + .007, seatZ, 3.75, .16, 3.75, '#b5a895', 0, 0, 'stone');
      pedestal.part('cylinder', seatX, baseHeight + .087, seatZ, 3.58, .075, 3.58, '#d4c8ae', 0, 0, 'stone');
      publicSpace.add(pedestal.build());
      seat.position.set(seatX, baseHeight + .125, seatZ);
      seat.rotation.y = airportSeatPlot.facing;
      publicSpace.add(seat);
    }
    if (mountain) {
      publicSpace.name = 'mountain-' + island.profile;
      group.userData.place = island.profile;
      publicSpace.add(mountain.group);
    }
    if (feature) addDistrictSigns(publicSpace, feature.labels);
    if (atelier) addDistrictSigns(publicSpace, atelier.labels);
    if (observation) addDistrictSigns(publicSpace, observation.labels);
    if (civic) {
      publicSpace.name = 'urban-' + island.id;
      addDistrictSigns(publicSpace, civic.labels);
    }
    group.add(publicSpace);
    if (lot) {
      const mesh = kit(true, null, foliage, fabric);
      buildLandmark(mesh, island.id, building);
      const landmark = mesh.build();
      const sculpture = roofSculpture(island.id, lot);
      if (sculpture) landmark.add(sculpture);
      if (mesh.streetSigns) addDistrictSigns(landmark, mesh.streetSigns);
      if(terrace) landmark.position.y=terrace.rise+.02;
      if (island.id === 'soochow') landmark.userData.exterior = 'campus';
      group.add(landmark);
    }
    const villageKit = island.biome === 'village' ? kit(true) : null;
    for (const place of localPlaces) {
      if (['campus', 'plaza', 'wheel'].includes(place.id)) continue;
      if (villageKit && !place.interior) {
        buildVillagePlace(villageKit, place);
        continue;
      }
      const mesh = kit(true, null, foliage, fabric);
      let joinery;
      if (place.id === 'yanbaru') joinery=northHillBuilding(mesh);
      else if (villageKit) buildVillagePlace(mesh, place);
      else if (island.id === okinawa.id) overseasBuilding(mesh, place);
      else facilityModel(mesh, place);
      const building = mesh.build();
      if(joinery){
        building.add(joinery);
        addHillLift(building,kit(true));
      }
      if (mesh.streetSigns) addDistrictSigns(building, mesh.streetSigns);
      if (levelFor(place.id)) building.position.y = levelFor(place.id) + (place.id === 'garden' ? 0 : .02);
      building.userData.place = place.id;
      building.userData.exterior = place.id;
      if (place.model === 'village-store') {
        const furnishings = kit(true);
        const floor = buildingAccess(place).room[1];
        buildVillageShopFurniture(furnishings, floor);
        const shop = furnishings.build();
        shop.position.set(place.local[0], 0, place.local[1]);
        const light = markNightLight(new THREE.PointLight('#ffce94', 8, 4.4, 2));
        light.position.set(0, floor + 1.65, -.30);
        shop.add(light);
        building.add(shop);
      }
      if (place.id === 'tower') building.add(makeTowerClimber(place));
      group.add(building);
    }
    if (villageKit) group.add(villageKit.build());
    for (const place of localPlaces) {
      const hit = new THREE.Mesh(geometry.box, hitMat);
      const h = place.id === 'yanbaru' ? 3.81 : place.id === 'tower' ? 3.15 : place.floors ? place.floors * 1.3 : place.id === 'campus' ? 5.0 : 2.65;
      // Do not let a building's old hit box cover residents on the steps.
      const [cx,cz,width,depth] = place.id === 'campus' ? campusFootprint : place.id === 'school' ? schoolShell(place)
        : [...place.local, place.size[0], place.size[1] * (place.id === 'hospital' ? .75 : 1)];
      hit.scale.set(width, h, depth);
      hit.position.set(island.x + cx, (island.id === okinawa.id ? groundHeight(...place.local) : 1.6+levelFor(place.id)) + h / 2, island.z + cz);
      if (place.id === 'campus') hit.userData.island = island.id;
      else hit.userData.place = place.id;
      hit.userData.area = island.id;
      hit.userData.exterior = place.id;
      interactive.add(hit);
      if (place.id === 'tower') {
        const shaft = new THREE.Mesh(geometry.box, hitMat);
        const [x, z] = towerCenter(...place.local, place.size[1]);
        shaft.scale.set(3.90, towerTop - towerShaftBottom, 3.88);
        shaft.position.set(island.x + x, (towerTop + towerShaftBottom) / 2, island.z + z);
        shaft.userData.place = place.id;
        shaft.userData.area = island.id;
        shaft.userData.exterior = place.id;
        interactive.add(shaft);
      }
    }
  }
  return scene;
}

function keepsake(k, item, x, y, z, scale = 1) {
  const part = (shape, dx, dy, dz, w, h, d, color, surface = 'paint') =>
    k.part(shape, x + dx * scale, y + dy * scale, z + dz * scale, w * scale, h * scale, d * scale, color, 0, 0, surface);
  if (item === 'wind-lion') {
    part('canopy', 0, .12, 0, .17, .22, .18, '#b87b5e');
    part('canopy', 0, .29, .022, .22, .18, .18, '#be825e');
    for (const side of [-1, 1]) part('cone', side * .077, .39, .034, .07, .092, .07, '#b97959');
    part('box', 0, .27, .115, .10, .034, .044, '#664d3d');
  } else if (item === 'pottery') {
    part('cylinder', 0, .06, 0, .24, .09, .24, '#7b9c90', 'stone');
    part('cylinder', 0, .105, 0, .16, .011, .16, '#d2ae74');
  } else if (item === 'bingata') {
    part('box', 0, .115, -.017, .24, .22, .047, '#d2b177', 'timber');
    for (const side of [-1, 1]) part('box', side * .054, .12, .011, .044, .115, .018, side < 0 ? '#818e9d' : '#bb7865');
  }
}

// The walk-in hall replaces the first two miniature storeys with a single
// full-height room. The upper windows and clock stay at their map heights.
export function campusStoreys() {
  const [x,z,w,d]=campusFootprint;
  const k=kit(true);
  building(k,x,1.63+2*1.15,z,w,d,2,'#a66e58','#a98973',
    {flat:true,district:'soochow',trim:'#ac836d',detail:true,recessed:true,surface:'brick',centerEntrance:true});
  const upper=k.build();
  upper.position.y=terraces.campus.rise+.02;
  return upper;
}

export {kit as buildingKit};

export function makeInterior(place, island, floor, collection = [], occupant = null, obstacles = null) {
  if (occupant) place = { ...place, occupant, size: suiteSize };
  const y = island.id === okinawa.id ? Math.max(1.63, groundHeight(...place.local) + .05) : buildingAccess(place, floor).room[1];
  const fixtures = [];
  const k = kit(true, { floor: y, fixtures });
  if(obstacles)k.visitorSeats=[];
  const shell = interiorShell(place);
  buildInterior(k, place, y, floor, collection, keepsake, shell);
  const group = k.build();
  group.position.set(island.x + shell.local[0], 0, island.z + shell.local[1]);
  if (obstacles) {
    obstacles.push(...fixtures);
    group.userData.visitorSeats=k.visitorSeats;
  }
  const shade = roomShade(...shell.size, fixtures);
  shade.position.y = y + .036;
  group.add(shade);
  if (occupant) group.scale.x = roomDirection(occupant);
  group.userData.size = shell.size;
  group.userData.floorHeight = y;
  group.userData.cutWalls = [
    ['back', 0, -1], ['front', 0, 1], ['left', -1, 0], ['right', 1, 0]
  ].map(([side, x, z]) => {
    const wall = kit();
    interiorWall(wall, shell, y, side);
    const wallGroup = wall.build();
    wallGroup.name = 'cutaway-' + side;
    group.add(wallGroup);
    return { group: wallGroup, x: x * group.scale.x, z };
  });
  const light = markNightLight(new THREE.PointLight('#ffce94', 12, 8, 2));
  light.position.set(0, y + 2.3, .35);
  group.add(light);
  return group;
}
