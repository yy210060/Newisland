import * as THREE from 'three';
import { makeMotorcycle } from './motorcycle.js';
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
  const start = mall.x + 2.86 + 1.38 * smoothstep(z, -2.94, -.68);
  const x = THREE.MathUtils.lerp(start, homes.x + 4.3, smoothstep(z, 4, 31));
  const rise = Math.sin(Math.PI * THREE.MathUtils.clamp((z - 3) / 29, 0, 1)) ** 2;
  return new THREE.Vector3(x + offset, streetY + 1.18 * rise + height, z);
}

// The west promenade meets the existing paths between ring nodes 3–4 and 12–13.
export const walkwayStart = 1.98, walkwayEnd = 33.72;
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
  for(let z=2;z<33.5;z+=.5) {
    const strip = (x,h,w,d,color)=>beam(at(z,x,h),at(z+.5,x,h),w,d,color);
    strip(.105,-.143,width+.23,.25,steel);
    strip(.93,-.018,.20,.057,ivory);
    strip(outer,-.066,.11,.18,ivory);
    strip(.65,.008,.09,.014,'#be7530');
    if(z<2.5 || z>=33) continue;
    for (const h of [.23,.43,.63]) strip(outer,h,.067,.051,h===.63?ivory:steel);
    if (Number.isInteger(z)) {
      box(at(z,outer,.313),.084,.648,.084,steel);
      if(z%3===0) {
        const p = at(z,outer,.71);
        box(p,.132,.124,.132,'#edaa56');
        lamps.push({...p,w:.14,h:.13,d:.14,paint:'#ffda91'});
      }
    }
    if (z%2===1) {
      beam(at(z,outer,-.19),deckPoint(z,-.84,-.33),.16,.16,steel);
      beam(at(z,outer,-.23),deckPoint(z,-.88,-.33),.094,.11,ivory);
    }
  }
}

export function scooterClearings(id) {
  const head=bridgeHeads.find(h=>h.island.id===id);
  if(!head)return [];
  const {start,walk,z,island}=head;
  return [island===mall ? {local:[3.22,6.6], size:[4.5,16]} : {local:[3.32,-9.5], size:[4.7,10]},
    {local:[(start+walk)/2,z-island.z],size:[walk-start+.35,2.12]}];
}

// Right-hand traffic. Both semicircles are tangent to the straight approaches.
export const circuit = 2 * span + 2 * Math.PI * lane;
export function scooterPoint(distance) {
  const s = THREE.MathUtils.euclideanModulo(distance, circuit);
  const direction = s < circuit / 2 ? 1 : -1;
  const t = direction === 1 ? s : s - circuit / 2;
  if (t <= span) return deckPoint(direction === 1 ? north + t : south - t, -direction * lane);
  const a = (t - span) / lane;
  return deckPoint((direction === 1 ? south : north) + direction * lane * Math.sin(a), -direction * lane * Math.cos(a));
}

const steel = '#215967', ivory = '#fff0c9', coral = '#ed6646', asphalt = '#465665';
// Local X runs along the frontage. Positive approach distance points
// towards the bridge, so the two mouths share the same corner treatment.
export const bridgeHeads = [
  {island:mall, z:north, sign:1, end:10.05, walk:11.55},
  {island:homes, z:south, sign:-1, end:6.85, walk:8.12}
].map(head=>({...head, start:scooterReserve(head.island.id).line[0][0]+.24}));

const throat=1.5, halfStreet=.87;
function addJunction(group,material,head,beam,box) {
  const {island,z,sign,start,end}=head;
  const cx=deckPoint(z).x-island.x;
  const at=(x,d,h=0)=>new THREE.Vector3(island.x+x,streetY+h,z+sign*d);
  const edge=[];
  const line=(x,d)=>edge.push(new THREE.Vector2(x,d));
  // Fillet only the two inside kerb returns. The throat vertices match
  // the last pair on the bridge deck exactly.
  function corner(side) {
    const r=throat-halfStreet;
    for(let i=0;i<=8;i++) {
      const angle=(side===1?i:8-i)*Math.PI/16;
      line(cx+side*(.99+r*(1-Math.cos(angle))),throat-r*Math.sin(angle));
    }
  }
  corner(1);
  line(end,halfStreet);
  line(end,-halfStreet);
  line(start+.16,-halfStreet);
  line(start,-halfStreet+.16);
  line(start,halfStreet-.16);
  line(start+.16,halfStreet);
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
  // The east end is flush with the footway. Leave the opening free of kerbs.
  for(let i=1;i<edge.length;i++) {
    if(edge[i-1].x===end && edge[i].x===end)continue;
    const a=edge[i-1], b=edge[i];
    beam(at(a.x,a.y,.028),at(b.x,b.y,.028),.082,.062,'#d5cbb3');
  }
  // Recessed scooter bays, a stop line at the incoming lane and a pair
  // of slotted drains at the low edge of the crossing.
  // Angled bays leave a clear aisle on the bridge side. Place the
  // longer row against the tower frontage or the residential garden.
  const [left,right]=island===mall?[cx+1.44,end-.84]:[start+.2,cx-1.3];
  const count=Math.floor((right-left-.45)/.61);
  for(let i=0;i<=count;i++){
    const x=left+i*.61;
    beam(at(x,-.73,.006),at(x+.45,.06,.006),.035,.009,ivory);
    if(i<count) box(at(x+.37,-.61,.022),.31,.04,.071,'#a4aaa2');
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
  for(let i=0;i<=(span-2*throat)*4;i++) {
    const z = north+throat+i/4;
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
  for (const z of [-5,6,28]) for (const side of [-1,1]) {
    const tip = deckPoint(z-side*.31,side*lane,.016);
    beam(deckPoint(z+side*.31,side*lane,.016),tip,.068,.011,ivory);
    for(const wing of [-1,1]) beam(deckPoint(z-side*.08,side*lane+wing*.155,.016),tip,.065,.011,ivory);
  }
  for(let z=north+throat;z<south-throat;z+=.5) {
    const strip = (x,y,w,h,color)=>beam(deckPoint(z-.012,x,y),deckPoint(z+.512,x,y),w,h,color);
    if(z>=2 && z<32) strip(0,-.18,1.98,.34,steel);
    const crossing = (z >= -.25 && z < 2) || (z >= 32.5 && z < 34.5);
    if(crossing) {
      for(let i=-3;i<=3;i++) strip(i*.243,.007,.127,.012,ivory);
    } else if(Number.isInteger(z) && z!==32 && z!==35 && z!==-7) strip(0,.008,.054,.012,'#ffca56');
    for(const side of [-1,1]) {
      if(z>=north+2.5 && z<south-2.5) strip(side*.865,.008,.047,.013,ivory);
      if(z<2.5 || z>=32) continue;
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
  for(const z of [5,9,25,29]) {
    const p = deckPoint(z,0,-.39);
    box({...p,x:p.x-.94},4.49,.24,.63,'#c2bfa9');
    for(const side of [-1,1]) {
      const foot = deckPoint(z,side*.73);
      box({...foot,y:p.y/2-.16},.36,p.y+.32,.51,'#9ea8a0');
      box({...foot,y:.1},.59,.42,.78,steel);
    }
  }
  for(const side of [-1,1]) {
    const arch = z=>deckPoint(z,side*1.118, .03+3.58*(1-((z-17)/8)**2));
    for(let z=9;z<25;z+=.5) {
      beam(arch(z),arch(z+.5),.184,.216,coral);
      if(Number.isInteger(z) && z>9) beam(deckPoint(z,side*1.118),arch(z),.034,.034,ivory);
    }
    for(const z of [9,25]) box(deckPoint(z,side*1.1,-.07),.31,.4,.6,coral);
    for(let z=9;z<25;z++) beam(deckPoint(z,side*1.10,-.08),deckPoint(z+1,side*1.10,-.08),.19,.19,coral);
  }
  group.add(build(),nightBatch(lamps));
  const bikes = [
    makeMotorcycle('scooter','#ffd053'), makeMotorcycle('sport','#dc3928'),
    makeMotorcycle('scooter','#43bfae'), makeMotorcycle('classic','#325396')
  ];
  group.add(...bikes);
  const progress = bikes.map((_,i)=>circuit*[.09,.31,.56,.78][i]);
  const crossings = [deckPoint(1),deckPoint(33.5)];
  let last = 0;
  function update(seconds,reduced,people = []) {
    const dt = reduced ? 0 : THREE.MathUtils.clamp(seconds-last,0,.16);
    last = seconds;
    const occupied = crossings.filter(c=>people.some(p=>
      Math.abs(p.x-c.x)<1.56 && Math.abs(p.z-c.z)<1.34 && Math.abs(p.y-c.y)<.85));
    for(const [i,bike] of bikes.entries()) {
      const s = progress[i], pos = bike.position;
      const direction = s < circuit/2 ? 1 : -1;
      const clearance = THREE.MathUtils.euclideanModulo(progress[(i+1)%bikes.length]-s,circuit);
      const toTurn = Math.min(pos.z-north,south-pos.z);
      let speed = .77+1.78*smoothstep(toTurn,.2,3.2);
      if (pos.z>-4 && pos.z<2.5) speed = Math.min(speed,1.28);
      for(const c of occupied) {
        const ahead = (c.z-pos.z)*direction;
        if(ahead>1.38) speed *= smoothstep(ahead,1.68,3.8);
      }
      const step = Math.min(speed*dt,Math.max(0,clearance-1.08));
      progress[i] = (s+step)%circuit;
      pos.copy(scooterPoint(progress[i]));
      bike.lookAt(scooterPoint(progress[i]+.035));
      bike.userData.roll?.(step);
    }
  }
  update(0,true);
  return {group,update};
}
