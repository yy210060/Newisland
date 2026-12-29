import {recordRail} from './rail-footprints.js';
import { bayCount, bayNumber, bridgeSignals, crossings, laneMarks } from './road-life.js';
import * as THREE from 'three';
import { nightBatch } from './night-lighting.js';
import { groundById } from './islands.js';
import { scooterReserve } from './scooter-reserve.js';

const mall = groundById.get('mall-island'), homes = groundById.get('housing-services-island');
const north = mall.z + scooterReserve(mall.id).local[1];
const south = homes.z + scooterReserve(homes.id).local[1];
const span = south - north, lane = .46;
const streetY=1.654; // 4 mm above the 1.65 paving to prevent depth fighting.
const { smoothstep } = THREE.MathUtils;

// The centreline fans east beyond the office, then bends west over open water.
export function deckPoint(z, offset = 0, height = 0) {
  const start = mall.x + 2.86 + 1.38 * smoothstep(z, north+6.06, north+8.32);
  const x = THREE.MathUtils.lerp(start, homes.x + 4.3, smoothstep(z, walkwayStart+2, walkwayEnd-2));
  const rise = Math.sin(Math.PI * THREE.MathUtils.clamp((z - walkwayStart - 1) / (walkwayEnd - walkwayStart - 2), 0, 1)) ** 2;
  return new THREE.Vector3(x + offset, streetY + 1.18 * rise + height, z);
}

// The west promenade meets the existing paths between ring nodes 3–4 and 12–13.
export const walkwayStart = 2.56709, walkwayEnd = 38.14405;
export function walkwayPoint(z, lateral = 0) {
  const ramp = smoothstep(Math.min(z - walkwayStart, walkwayEnd - z), 0, 2);
  return deckPoint(z, -2.14 + lateral, (1.65-streetY) + .12 * ramp);
}

function addPromenade(group, beam, box, lamps) {
  const edges = [], faces = [];
  const width = 1.76, outer = -width/2;
  const count = Math.ceil((walkwayEnd - walkwayStart) * 4);
  for (let i=0; i<=count; i++) {
    const z = THREE.MathUtils.lerp(walkwayStart,walkwayEnd,i/count);
    for (const edge of [outer,-outer]) edges.push(...walkwayPoint(z,edge).toArray());
    const n = 2*i;
    if (i) faces.push(n-2,n,n-1,n-1,n,n+1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(edges,3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const pavement = new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:'#e6bf88',side:THREE.DoubleSide}));
  pavement.name = '潮弧大橋・海景步道';
  pavement.receiveShadow = true;
  group.add(pavement);
  const at = (z,x,h)=>walkwayPoint(z,x).add(new THREE.Vector3(0,h,0));
  for(let z=walkwayStart,i=0;z<walkwayEnd;z+=.5,i++) {
    const end=Math.min(z+.5,walkwayEnd);
    const strip = (x,h,w,d,color)=>beam(at(z,x,h),at(end,x,h),w,d,color);
    strip(.105,-.143,width+.23,.25,steel);
    strip(.93,-.018,.20,.057,ivory);
    strip(outer,-.066,.11,.18,ivory);
    strip(.65,.008,.09,.014,'#be7530');
    if(!i || z>walkwayEnd-1) continue;
    recordRail(group,at(z,outer,.63),at(end,outer,.63),.067);
    for (const h of [.23,.43,.63]) strip(outer,h,.067,.051,h===.63?ivory:steel);
    if (i%2===0) {
      box(at(z,outer,.313),.084,.648,.084,steel);
      if(i%6===0) {
        const p = at(z,outer,.71);
        box(p,.132,.124,.132,'#edaa56');
        lamps.push({...p,w:.14,h:.13,d:.14,paint:'#ffda91'});
      }
    }
    if (i%4===2) {
      beam(at(z,outer,-.19),deckPoint(z,-.84,-.33),.16,.16,steel);
      beam(at(z,outer,-.23),deckPoint(z,-.88,-.33),.094,.11,ivory);
    }
  }
}

export function scooterClearings(id) {
  const head=bridgeHeads.find(h=>h.island.id===id);
  if(!head)return [];
  const {start,walk,z,island}=head;
  return [island===mall ? {local:[3.22,6.6], size:[4.5,18]} : {local:[3.32,-9.5], size:[4.7,14]},
    {local:[(start+walk)/2,z-island.z],size:[walk-start+.35,2.12]}];
}

const steel = '#215967', ivory = '#fff0c9', coral = '#ed6646', asphalt = '#465665';
// Local X runs along the frontage. Positive approach distance points
// towards the bridge, so the two mouths share the same corner treatment.
export const bridgeHeads = [
  {island:mall, z:north, sign:1, end:10.05, walk:13.55},
  {island:homes, z:south, sign:-1, end:6.85, walk:10.05}
].map(head=>({...head, start:scooterReserve(head.island.id).line[0][0]+.24}));

// The shared aisle reaches the pedestrian ring through a level west gate.
export const westExit = {
  id:'housing-parking-west', island:homes.id, node:homes.id+':10', width:1.30,
  point:new THREE.Vector3(homes.x+bridgeHeads[1].start,streetY,south)
};

const throat=1.5, halfStreet=1.14;
const kerbStone=new THREE.MeshStandardMaterial({color:'#d5cbb3',roughness:.82});
const pitch=.59;
export function parkingBay(home,index) {
  const {island,z,sign}=bridgeHeads[home?1:0];
  const row=index<7?-1:1;
  const x=island.x+(home?-1.49:4.54)+(index%7+.5)*pitch;
  return {point:new THREE.Vector3(x,streetY,z+sign*row*.73),row,heading:sign*row>0?Math.PI:0};
}
function addJunction(group,material,head,beam,box) {
  const {island,z,sign,start,end}=head;
  const cx=deckPoint(z).x-island.x;
  const at=(x,d,h=0)=>new THREE.Vector3(island.x+x,streetY+h,z+sign*d);
  const edge=[], runs=[[]], bevel=.01;
  // Sample asphalt and stone from one outline. The outward normal keeps
  // the bevel outside the riding line, including on the curved returns.
  function line(x,d,nx,nd) {
    edge.push(new THREE.Vector2(x,d));
    const offset=t=>new THREE.Vector2(x+t*nx,-sign*(d+t*nd));
    runs.at(-1).push([offset(-.004),offset(.056)]);
  }
  function corner(side) {
    const w=.55,h=throat-halfStreet;
    for(let i=0;i<=12;i++) {
      const angle=(side===1?i:12-i)*Math.PI/24;
      const c=Math.cos(angle), s=Math.sin(angle), len=Math.hypot(h*c,w*s);
      line(cx+side*(.99+w*(1-c)),throat-h*s,side*h*c/len,w*s/len);
    }
  }
  function outer(side,face) {
    const x=side>0?end:start, r=side>0?halfStreet-.87-bevel:.25;
    for(let i=0;i<=8;i++) {
      const angle=(side===face?i:8-i)*Math.PI/16;
      const nx=side*Math.sin(angle),nd=face*Math.cos(angle);
      line(x+r*(nx-side),face*(halfStreet-r)+r*nd,nx,nd);
    }
  }
  corner(1);
  outer(1,1);
  runs.push([]); // East pedestrian threshold.
  outer(1,-1);
  outer(-1,-1);
  if(island===homes){
    line(start,-westExit.width/2-bevel,-1,0);
    runs.push([]);
    line(start,westExit.width/2+bevel,-1,0);
    box(at(start+.09,0,.005),.18,.009,westExit.width,'#c8bfa9');
  }
  outer(-1,1);
  corner(-1);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(edge.flatMap(p=>at(p.x,p.y).toArray()),3));
  const triangles=THREE.ShapeUtils.triangulateShape(edge,[]);
  geometry.setIndex(triangles.flatMap(face=>sign>0?face.reverse():face));
  geometry.computeVertexNormals();
  const surface=new THREE.Mesh(geometry,material);
  surface.name=island.id+'-bridge-junction';
  surface.receiveShadow=true;
  group.add(surface);
  // Continuous stone strips avoid gaps and overlapping box faces at bends.
  const shapes=runs.map(run=>new THREE.Shape([...run.map(p=>p[0]),...run.map(p=>p[1]).reverse()]));
  const stone=new THREE.ExtrudeGeometry(shapes,{depth:.047,bevelSize:bevel,bevelThickness:.012,bevelSegments:1});
  const kerb=new THREE.Mesh(stone,kerbStone);
  kerb.name=island.id+'-junction-kerb';
  kerb.rotation.x=-Math.PI/2;
  kerb.position.set(island.x,streetY,z);
  kerb.receiveShadow=kerb.castShadow=true;
  group.add(kerb);
  // Recessed scooter bays, a stop line at the incoming lane and a pair
  // of slotted drains at the low edge of the crossing.
  // Two short rows face a common aisle, clear of the bridge throat.
  // The last recess on the second row is a visitor space.
  for(let i=0;i<=bayCount;i++){
    const {point,row}=parkingBay(island===homes,i);
    const x=point.x-island.x;
    if(i<bayCount)bayNumber(box,at,x,row,i,sign);
    else {
      box(at(x,row*.265,.007),.26,.012,.13,'#197c76');
      box(at(x,row*.265,.017),.17,.01,.033,ivory);
    }
    for(const side of i%7===0?[-1,1]:[1]) {
      const u=x+side*pitch/2;
      beam(at(u,row*1.05,.006),at(u,row*.35,.006),.026,.009,ivory);
    }
    box(at(x,row*1.014,.022),.32,.04,.06,'#a4aaa2');
  }
  // A flush stone threshold and two reflective bollards keep the ring
  // sidewalk continuous without suggesting an onward motor route.
  box(at(end-.10,0,.005),.20,.009,1.72,'#c8bfa9');
  for(const side of [-1,1]) {
    const d=side*.69;
    box(at(end-.11,d,.17),.093,.34,.093,steel);
    box(at(end-.11,d,.265),.098,.05,.098,ivory);
    box(at(end-.11,d,.344),.10,.022,.10,'#e5af56');
  }
  for(let j=-2;j<=2;j++)box(at(end-.46,j*.273,.006),.27,.009,.123,ivory);
  box(at(cx+sign*lane,1.69,.008),.77,.012,.094,ivory);
  for(const side of [-1,1]) {
    const x=cx+side*.85;
    box(at(x,1.94,.005),.146,.008,.38,steel);
    for(let i=-2;i<=2;i++) box(at(x,1.94+i*.065,.011),.13,.006,.016,'#acb5ae');
  }
}

function batch() {
  const items = [], up = new THREE.Vector3(0,0,1);
  function beam(a,b,width,height,color) {
    const delta = b.clone().sub(a);
    const scale = new THREE.Vector3(width,height,delta.length());
    const rotation = new THREE.Quaternion().setFromUnitVectors(up,delta.normalize());
    items.push([new THREE.Matrix4().compose(a.clone().lerp(b,.5),rotation,scale), color]);
  }
  function box({x,y,z},w,h,d,color) {
    beam(new THREE.Vector3(x,y,z-d/2),new THREE.Vector3(x,y,z+d/2),w,h,color);
  }
  function build() {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({roughness:.76}),items.length);
    items.forEach(([matrix,paint],i)=>{
      mesh.setMatrixAt(i,matrix);
      mesh.setColorAt(i,new THREE.Color(paint));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
  return {beam,box,build};
}

export function makeScooterBridge() {
  const group = new THREE.Group(), lamps = [];
  group.name = '潮弧大橋・機車道與海景步道';
  const {beam,box,build} = batch();
  addPromenade(group,beam,box,lamps);
  // Shared deck edges keep the pavement continuous through the S bend.
  const vertices = [], faces = [];
  const cuts=Math.ceil((span-2*throat)*4);
  for(let i=0;i<=cuts;i++) {
    const z = THREE.MathUtils.lerp(north+throat,south-throat,i/cuts);
    for(const side of [-1,1]) vertices.push(...deckPoint(z,side*.99).toArray());
    const n = 2*i;
    if(i) faces.push(n-2,n,n-1,n-1,n,n+1);
  }
  const road = new THREE.BufferGeometry();
  road.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  road.setIndex(faces);
  road.computeVertexNormals();
  const surface = new THREE.Mesh(road,new THREE.MeshStandardMaterial({color:asphalt}));
  surface.receiveShadow = true;
  group.add(surface);
  for(const head of bridgeHeads) addJunction(group,surface.material,head,beam,box);
  for (const z of [north+4,7,32]) for (const side of [-1,1]) {
    const tip = deckPoint(z-side*.31,side*lane,.016);
    beam(deckPoint(z+side*.31,side*lane,.016),tip,.068,.011,ivory);
    for(const wing of [-1,1]) beam(deckPoint(z-side*.08,side*lane+wing*.155,.016),tip,.065,.011,ivory);
  }
  // Match the local tangent of each 1.44-wide island promenade. A single
  // beam per stripe avoids coplanar joins and leaves both crossings level.
  for(const {z,slope} of crossings){
    const half=.72*Math.hypot(1,slope);
    for(let i=-3;i<=3;i++){
      const x=i*.243, centre=z+slope*x;
      beam(deckPoint(centre-half,x,.007),deckPoint(centre+half,x,.007),.127,.012,ivory);
    }
  }
  laneMarks(beam,deckPoint);
  const signals=bridgeSignals(box,beam,deckPoint,parkingBay);
  for(const {post:z} of crossings) for(const side of [-1,1]){
    box(deckPoint(z,side*.99,.21),.113,.42,.107,steel);
    box(deckPoint(z,side*.99,.424),.115,.025,.109,'#ffbd62');
  }
  for(let z=Math.floor((north+throat)*2)/2;z<south-throat;z+=.5) {
    const strip = (x,y,w,h,color)=>beam(deckPoint(z-.012,x,y),deckPoint(z+.512,x,y),w,h,color);
    if(z>=3 && z<36.5) strip(0,-.18,1.98,.34,steel);
    const crossing = crossings.some(c=>Math.abs(z+.25-c.z)<1.46);
    if(!crossing && Number.isInteger(z) && z!==36 && z!==39 && z!==-8) strip(0,.008,.054,.012,'#ffca56');
    for(const side of [-1,1]) {
      if(z>=north+2.5 && z<south-2.5) strip(side*.865,.008,.047,.013,ivory);
      if(z<3.5 || z>=36.5) continue;
      strip(side*.99,-.064,.143,.24,ivory);
      strip(side*.99,.37,.077,.078,steel);
      strip(side*.99,.2,.044,.038,steel);
      if(Number.isInteger(z)) {
        box(deckPoint(z,side*.99,.21),.071,.39,.07,steel);
        if(z%3===0) {
          const p = deckPoint(z,side*.99,.448);
          box(p,.109,.096,.14,'#ffbd62');
          lamps.push({...p,w:.114,h:.102,d:.147,paint:'#ffe098'});
        }
      }
    }
  }
  for(const z of [6,10,29,33]) {
    const p = deckPoint(z,0,-.39);
    box({...p,x:p.x-.94},4.49,.24,.63,'#c2bfa9');
    for(const side of [-1,1]) {
      const foot = deckPoint(z,side*.73);
      box({...foot,y:p.y/2-.16},.36,p.y+.32,.51,'#9ea8a0');
      box({...foot,y:.1},.59,.42,.78,steel);
    }
  }
  for(const side of [-1,1]) {
    const arch = z=>deckPoint(z,side*1.118, .03+4*(1-((z-19.5)/9.5)**2));
    for(let z=10;z<29;z+=.5) {
      beam(arch(z),arch(z+.5),.184,.216,coral);
      if(Number.isInteger(z) && z>10) beam(deckPoint(z,side*1.118),arch(z),.034,.034,ivory);
    }
    for(const z of [10,29]) box(deckPoint(z,side*1.1,-.07),.31,.4,.6,coral);
    for(let z=10;z<29;z++) beam(deckPoint(z,side*1.10,-.08),deckPoint(z+1,side*1.10,-.08),.19,.19,coral);
  }
  group.add(build(),nightBatch(lamps),signals.lamps);
  return {group,signals};
}
