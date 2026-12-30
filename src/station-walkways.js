import {recordRail} from './rail-footprints.js';
import {BoxGeometry, Color, Group, InstancedMesh, MeshStandardMaterial, Object3D} from 'three';
import {materialFor} from './materials.js';
import {nightBatch} from './night-lighting.js';
import {stations} from './rail-data.js';
import {stationAccess, stationFeeder, stationFeederHalf, stationWalkwayClearance, stationWalkwayWidth} from './rail-geometry.js';

const width = stationWalkwayWidth, edge = (width + stationWalkwayClearance) / 4;
const steel = '#315961', enamel = '#4f8685', cap = '#e2ae66', stone = '#8b948c';
const wood = ['#d6a975', '#c79666', '#dfb683', '#d1a170', '#d6ac7c'];
const unit = new BoxGeometry(), frame = new MeshStandardMaterial({metalness:.14, roughness:.64});
// One timber board per instance. Use a single strip of the five-board
// timber texture, scaled by the shared material's minimum V repeat of .4.
const board = new BoxGeometry();
const uv = board.getAttribute('uv');
for (let i=0; i<uv.count; i++) uv.setY(i, uv.getY(i)*.50);

function batch(group, name, geometry, material, items) {
  const mesh = new InstancedMesh(geometry, material, items.length);
  const color = new Color();
  items.forEach(([matrix,paint], i) => {
    mesh.setMatrixAt(i,matrix);
    mesh.setColorAt(i,color.set(paint));
  });
  mesh.name = name;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  group.add(mesh);
}

// Local +Z runs from the shore out to the train. Only the longitudinal
// members follow the gradient. Piles, railing stanchions and lamps stay plumb.
function walkway(station) {
  const group = new Group(), {shore, landing} = stationAccess(station);
  const direction = landing.clone().sub(shore);
  const run = Math.hypot(direction.x,direction.z), grade = direction.y/run;
  const slope = -Math.atan(grade), stretch = Math.hypot(grade,1);
  group.name = 'station-walkway-' + station.island;
  group.position.copy(shore);
  group.rotation.y = Math.atan2(direction.x,direction.z);
  const planks = [], structure = [], lamps = [], part = new Object3D();
  function box(x,y,z,w,h,d,paint,sloped=false,items=structure) {
    part.position.set(x,grade*z+y,z);
    part.rotation.x = sloped ? slope : 0;
    part.scale.set(w,h,sloped ? d*stretch : d);
    part.updateMatrix();
    items.push([part.matrix.clone(), paint]);
  }

  // Lap each outer tip by 0.0001. Independently rounded Float32 world
  // vertices would otherwise leave a hairline crack at the feeder seam.
  const count = Math.ceil(run/.247), step = run/count;
  for (let i=0; i<count; i++) {
    box(0,-.039,step*(i+.5),width+.0002,.08,step,wood[i%wood.length],true,planks);
  }
  // A recessed sill catches the outside corner of skewed platforms.
  // It ends beneath the apron and has no coplanar surfaces with it.
  box(0,-.064-grade*.106,run+.106,width,.12,.228,steel);
  box(0,-.138,run/2,width-.14,.122,run,steel,true);
  const bays = Math.ceil(run/4.2);
  for (let i=1; i<bays; i++) {
    const z = run*i/bays, height = shore.y+grade*z-.11;
    box(0,-.303,z,width-.06,.205,.30,stone);
    for (const side of [-1,1]) {
      box(side*(edge-.285),-.39-height/2,z,.24,height,.255,stone);
      box(side*(edge-.285),-.438,z,.33,.085,.315,steel);
    }
  }

  function guard(side,start,end) {
    const x = edge*side, length = end-start, mid = (start+end)/2;
    if (length<.12) return;
    recordRail(group,[x,start*grade+.576,start],[x,end*grade+.576,end],.09);
    box(x,.044,mid,.121,.118,length,steel,true);
    for (const height of [.24,.40]) box(x,height,mid,.034,.033,length,enamel,true);
    box(x,.576,mid,.089,.065,length+.06,cap,true);
    const spans = Math.ceil(length/1.45);
    for (let j=0; j<=spans; j++) {
      const z = start+length*j/spans;
      box(x,.31,z,.072,.56,.071,steel);
      if (j%2===0 || j===spans) {
        box(x,.489,z,.097,.079,.103,'#f2d2a3');
        lamps.push({x,y:grade*z+.489,z,w:.10,h:.08,d:.106,paint:'#ffe0a0'});
      }
    }
  }
  for (const side of [-1,1]) {
    box(side*edge,-.172,run/2,.143,.217,run,steel,true);
    box(side*edge,-.25,run/2,.15,.049,run,enamel,true);
    // Both platform ends are splayed. Keep the last half metre open
    // to passengers turning towards the doors and the exhibition.
    const start = 1.20, end = run-.52;
    if (station.island==='children' && side<0) {
      // The north side accepts the West Bay feeder. Its two endpoints
      // are oblique to this deck, so leave an opening for both corners.
      const joint = offset => group.worldToLocal(stationFeeder(shore,landing,offset)).z;
      guard(side,start,joint(stationFeederHalf)-.12);
      guard(side,joint(-stationFeederHalf)+.12,end);
    } else guard(side,start,end);
  }
  batch(group,'station-timber',board,materialFor('timber'),planks);
  batch(group,'station-supports',unit,frame,structure);
  group.add(nightBatch(lamps));
  return group;
}

export function stationWalkways() {
  const group = new Group();
  group.name = 'station-walkways';
  for (const station of stations) {
    // Anju station is served exclusively by the Guandu Bridge approach.
    if (station.island!=='housing') group.add(walkway(station));
  }
  return group;
}
