import {recordRail} from './rail-footprints.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {groundById} from './islands.js';
import {nightBatch} from './night-lighting.js';
import {bridgeRibbon} from './bridge-deck.js';
import {roadY,deckY,waitPocket,peakQueue,hallWalkWidth,shelterWalkWidth,legs,approaches,halfWidth as W,bayBounds,bayShift,stops} from './west-bay.js';

const [hospital,hub,school,wheel]=stops;
const top=(line,offset)=>line.map((p,i)=>{
  const dir=line[Math.min(i+1,line.length-1)].clone().sub(line[Math.max(0,i-1)]).normalize();
  return new T.Vector2(p.x+dir.z*offset,p.z-dir.x*offset);
});
const clip=line=>{
  const end=line.findIndex(p=>p.y>=hub.z);
  const a=line[end-1],b=line[end];
  return [...line.slice(0,end),a.clone().lerp(b,(hub.z-a.y)/(b.y-a.y))];
};
// A shared polygon at the Y junction avoids overlapping asphalt or cracks
// when the camera moves. Both branches meet on a tangent at the platform.
export function edges(width){
  const [first,second,tail]=legs;
  const stop=(x,z)=>new T.Vector3(x,roadY,z);
  const a=[stop(hospital.x,hospital.z-2.5),...first];
  const b=[...second,...tail.slice(1),stop(wheel.x,wheel.z+2.5)];
  const left=clip(top(a,-width)),right=clip(top(b,-width).reverse().map(v=>new T.Vector2(v.x,2*hub.z-v.y)));
  const outer=[...left,...right.slice(0,-1).reverse().map(v=>new T.Vector2(v.x,2*hub.z-v.y))];
  return [top(a,width),top(b,width),outer.reverse()];
}
function solid(coords,y,thickness){
  const shape=new T.Shape(coords.map(([x,z])=>new T.Vector2(x,-z)));
  return new T.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false}).rotateX(-Math.PI/2).translate(0,y-thickness,0);
}
export function westBayDeck(){
  const group=new T.Group(), parts=[],lights=[];
  group.name='west-bay-deck';
  group.userData.transport='west-bay';
  function add(g,c){
    if(g.index)g=g.toNonIndexed();
    g.deleteAttribute('uv');
    const color=new T.Color(c),n=g.getAttribute('position').count;
    const attr=new T.BufferAttribute(new Float32Array(n*3),3);
    for(let i=0;i<n;i++) attr.setXYZ(i,color.r,color.g,color.b);
    g.setAttribute('color',attr);
    parts.push(g);
  }
  const block=(x,y,z,w,h,d,c)=>add(new T.BoxGeometry(w,h,d).translate(x,y,z),c);
  const pile=(x,z,r=.18)=>{
    add(new T.CylinderGeometry(r,r*1.32,2.15,10).translate(x,.21,z),'#7d9b9b');
    add(new T.CylinderGeometry(r*1.66,r*1.66,.16,10).translate(x,.28,z),'#335869');
  };
  const road=edges(W);
  add(solid(road.flat().map(q=>q.toArray()),roadY,.24),'#506272');
  const stripe=edges(W-.094);
  for(const path of stripe){
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],x=(a.x+b.x)/2,z=(a.y+b.y)/2;
      const len=a.distanceTo(b),angle=Math.atan2(a.x-b.x,a.y-b.y);
      add(new T.BoxGeometry(.048,.012,len+.004).rotateY(angle).translate(x,roadY+.009,z),'#ffe9be');
    }
  }
  // Continuous low parapets; leave all boarding faces open.
  for(const [idx,path] of road.entries()){
    let step=0;
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],len=a.distanceTo(b),angle=Math.atan2(a.x-b.x,a.y-b.y);
      const count=Math.ceil(len/.9);
      for(let j=0;j<count;j++){
        const {x,y:z}=a.clone().lerp(b,(j+.5)/count);
        if(idx===0&&(z<hospital.z+2.6||x>bayBounds.west)||idx===1&&(Math.abs(z-school.z)<2.5||z>wheel.z-2.45||x>bayBounds.west&&z<bayBounds.south))continue;
        add(new T.BoxGeometry(.096,.21,len/count+.014).rotateY(angle).translate(x,roadY+.046,z),'#b3c8c6');
        step+=len/count;
        if(step>3.5){
          step=0;
          block(x,1.78,z,.085,.45,.085,'#355869');
          lights.push({x,y:2.01,z,w:.12,h:.085,d:.12,paint:'#ffdc94'});
        }
      }
    }
  }
  for(const path of [legs[0],legs[1].slice(1),legs[2]]){
    let last;
    for(const p of path)if(!last||p.distanceTo(last)>5.4){
      if(p.x<bayBounds.west||p.z>school.z-3)pile(p.x,p.z);
      last=p;
    }
  }
  const {west:l,east:r,north:n,south:s}=bayBounds;
  const X=bayShift.x,Z=bayShift.z;
  // Notch around the bus berth. The surrounding deck meets the kerb flush.
  add(solid([[l,n+.65],[l+.65,n],[r-.65,n],[r,n+.65],[r,s-.65],[r-.65,s],[l+.65,s],[l,s-.65],
    [l,hub.z+W],[X-59.65,hub.z+W],[X-59.65,hub.z-W],[l,hub.z-W]],deckY,.35),'#e7d8bf');
  block(X-60.825,roadY-.12,hub.z,2.35,.24,2*W,'#506272');
  // Reserve a second bay as a flush apron. Four inlaid corners, without
  // another approach road or queue, keep its future footprint visible.
  for(const sx of [-1,1])for(const sz of [-1,1]){
    block(X-65.22+sx*4.49,deckY+.009,Z+21.93+sz*.829,.72,.015,.046,'#608889');
    block(X-65.22+sx*4.827,deckY+.009,Z+21.93+sz*.613,.046,.015,.384,'#608889');
  }
  // Amber edge markers at the bumper, and low white studs along the kerb.
  for(const side of [-1,1]){
    block(X-59.54,deckY+.095,hub.z+side*.44,.19,.19,.52,'#24565b');
    lights.push({x:X-59.643,y:deckY+.104,z:hub.z+side*.44,w:.024,h:.052,d:.38,paint:'#ffb345'});
    for(let i=0;i<9;i++)lights.push({x:X-70.45+i*1.23,y:deckY+.012,z:hub.z+side*.88,w:.27,h:.018,d:.042,paint:'#ffe5ac'});
  }
  for(const x of [-69.5,-65.5,-61.5,-56])for(const z of [20.5,25.2,30])pile(X+x,Z+z,.28);
  for(const z of [19.52,30.98])for(const x of [-69,-66,-62,-59,-56]){
    if(z>30 && x===-62||z<20 && x===-56)continue;
    lights.push({x:X+x,y:1.46,z:Z+z,w:1.6,h:.045,d:.1,paint:'#ffca79'});
  }
  // Inlaid corner brackets face the corridor. They outline a dedicated
  // chair-sized waiting bay without placing any new post in the aisle.
  for (const spot of [waitPocket(0),...peakQueue,waitPocket(2),waitPocket(3)]) {
    for (const sx of [-1,1]) for (const sz of [-1,1]) {
      const x=spot.x+sx*.45, z=spot.z+sz*.43;
      block(x,deckY+.006,z-sz*.109,.045,.014,.263,'#226b68');
      block(x-sx*.153,deckY+.006,z,.26,.014,.045,'#226b68');
    }
  }
  for(const [i,{island,path}] of approaches().entries()){
    const land=[groundById.get(island)];
    if(i>=2){
      const [a,b,c]=path;
      const span=b.x-a.x;
      // A short taper avoids laying a wide square slab into the island.
      add(bridgeRibbon([a.clone().setX(a.x-.01),b],4.8,land,{thickness:.29}),'#e2cfaf');
      if(c.x>b.x)add(bridgeRibbon([b,c],shelterWalkWidth,land,{thickness:.29}),'#d8c5a3');
      for(const side of [-1,1]){
        pile(a.x+span*.42,a.z+side*1.55);
        const z=a.z+side*2.34;
        for(const x of [a.x+.48,b.x-.13]){
          block(x,deckY+.236,z,.065,.472,.07,'#215064');
          lights.push({x,y:deckY+.506,z,w:.085,h:.061,d:.094});
        }
        recordRail(group,[a.x+.465,deckY+.432,z],[b.x-.115,deckY+.432,z],.066);
        block(a.x+span*.5+.175,deckY+.432,z,span-.58,.064,.066,'#b78752');
      }
      block(a.x+.18,deckY+.012,a.z,.16,.022,4.65,'#dea337');
    }else{
      // A short square first segment meets the entire edge of the concourse,
      // including the acute corner at the north entrance.
      const first=path[0].clone();
      first.z+=i===0?-1:1;
      add(bridgeRibbon([path[0],first,path[1]],hallWalkWidth,land,{thickness:.26}),'#dcbd91');
      // Mitre the two handrails at the same corner as the deck, so
      // neither end cuts across the clear opening at the hospital ramp.
      const [a,b]=path,dir=first.clone().sub(a).normalize();
      const next=b.clone().sub(first).normalize(), length=i===0?7.4:2.55;
      const left=v=>new T.Vector3(v.z,0,-v.x);
      const miter=left(dir).add(left(next)).multiplyScalar(1/(1+dir.dot(next)));
      for(const side of [-1,1].map(sign=>sign*(hallWalkWidth/2-.055))){
        const rail=[a.clone().addScaledVector(left(dir),side),first.clone().addScaledVector(miter,side),
          first.clone().addScaledVector(next,length).addScaledVector(left(next),side)];
        for(let k=1;k<rail.length;k++){
          const start=rail[k-1],end=rail[k],span=start.distanceTo(end);
          recordRail(group,start,end,.066,.43);
          const yaw=Math.atan2(end.x-start.x,end.z-start.z),mid=start.clone().lerp(end,.5);
          const count=Math.ceil(span/1.3);
          for(let j=k===1?0:1;j<=count;j++){
            const {x,z}=start.clone().lerp(end,j/count);
            block(x,deckY+.22,z,.056,.46,.056,'#286174');
            if(j===0 || j===count || j%3===0)lights.push({x,y:deckY+.487,z,w:.085,h:.058,d:.085});
          }
          add(new T.BoxGeometry(.066,.06,span+.014).rotateY(yaw).translate(mid.x,deckY+.43,mid.z),'#996236');
          lights.push({x:mid.x,y:deckY+.39,z:mid.z,w:.048,h:.02,d:span,angle:yaw,paint:'#f6c88e'});
        }
      }
      if(!i){
        const p=first.clone().addScaledVector(next,3);
        pile(p.x,p.z);
      }
    }
  }
  const surface=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.83}));
  surface.receiveShadow=true;
  group.add(surface,nightBatch(lights));
  return group;
}
