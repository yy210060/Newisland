import * as THREE from 'three';
import { terraceBase as base } from './terraces.js';

const box = new THREE.BoxGeometry();
const tube = new THREE.CylinderGeometry(.5,.5,1,8);
const shrub = new THREE.SphereGeometry(.5,8,5);
const finish = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.80});
const up = new THREE.Vector3(0,1,0);

// One static batch per terrace. Shearing the deck keeps both end faces
// vertical: no overhang, gap or floating filler at the level landings.
function assembly() {
  const positions=[], colors=[], indices=[];
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), tint = new THREE.Color();
  function part(shape,x,y,z,w,h,d,color,rotation,slope=0,flatBase=false) {
    const start=positions.length/3;
    tint.set(color);
    const points=shape.attributes.position;
    for(let i=0;i<points.count;i++) {
      p.fromBufferAttribute(points,i);
      p.set(p.x*w,p.y*h,p.z*d);
      if(rotation) p.applyQuaternion(rotation);
      if(slope && (!flatBase || p.y>0)) p.y+=p.x*slope;
      positions.push(x+p.x,y+p.y,z+p.z);
      colors.push(tint.r,tint.g,tint.b);
    }
    for(const i of shape.index.array) indices.push(start+i);
  }
  function block(x,y,z,w,h,d,color,slope=0,flatBase=false) {
    part(box,x,y,z,w,h,d,color,null,slope,flatBase);
  }
  function rod(a,b,size,paint) {
    const delta=new THREE.Vector3().subVectors(b,a);
    const length=delta.length();
    q.setFromUnitVectors(up,delta.normalize());
    part(tube,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,size,length,size,paint,q);
  }
  // Radius clears the chair's full swept footprint at the street turn.
  // Sink the last few millimetres into the paving instead of leaving a lip.
  function apron(left,right,z,y,paint) {
    tint.set(paint);
    const radius=.46;
    for(let i=0;i<=12;i++) {
      const angle=i*Math.PI/24, u=Math.sin(angle);
      const trim=radius*(1-Math.cos(angle)), h=y-.011*Math.max(0,(u-.945)/.055);
      const at=positions.length/3;
      const a=left+trim, b=right-trim;
      for(const [x,level] of [[a-.017,h-.012],[a,h],[b,h],[b+.017,h-.012]]) {
        positions.push(x,level,z+radius*u);
        colors.push(tint.r,tint.g,tint.b);
      }
      if(i) for(let j=at;j<at+3;j++) indices.push(j-4,j,j-3,j-3,j,j+1);
    }
  }
  function finishMesh() {
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mesh=new THREE.Mesh(geometry,finish);
    mesh.name='階地花園・樓梯與折返坡道';
    mesh.receiveShadow=mesh.castShadow=true;
    return mesh;
  }
  return {block,rod,part,apron,finishMesh};
}

// The outer pair wrap the full switchback. At the inside of the turn both
// rails return to one another, leaving the whole landing open to the chair.
function handrail(batch, line, rail, accent) {
  const {rod,block,part}=batch;
  const vertex=(p,rise)=>new THREE.Vector3(p[0],p[1]+rise,p[2]);
  for(const [i,p] of line.entries()) {
    const [x,y,z,foot=y]=p;
    block(x,foot+.012,z,.082,.036,.082,rail);
    rod(new THREE.Vector3(x,foot,z),vertex(p,.53),.043,rail);
    rod(vertex(p,.431),vertex(p,.473),.050,accent);
    part(shrub,x,y+.53,z,.058,.058,.058,rail);
    if(!i) continue;
    for(const [dy,d] of [[.32,.032],[.53,.057]]) {
      rod(vertex(line[i-1],dy),vertex(p,dy),d,rail);
    }
  }
}

export function terraceArt(t) {
  const batch=assembly(), {block,part}=batch;
  const {x,top,bottom,width,rise,steps,first,last,runZ,gap,wall,cap,rail}=t;
  const [lx,lz,w,d]=t.lot;
  const high=base+rise, mid=base+rise/2, low=base+.005;
  const back=lz+d/2, toe=bottom-.32;
  const stairL=x-width/2;
  // The exit centreline turns .33 before the end of the second flight.
  // Retain room for the outside of the turning front casters.
  const stairR=Math.min(x+width/2,first-.33-.44);
  const stairW=stairR-stairL, stairX=(stairR+stairL)/2;
  const half=gap/2-.013;
  const rearHalf=Math.min(half,runZ-back);
  const edge=half-.030, rearEdge=rearHalf-.030;
  const accent=({school:'#e47644',hospital:'#259995',office:'#3980ac',
    reading:'#ae6e38',housing:'#b37249'})[t.style] ?? '#c39145';
  const shade=new THREE.Color(wall).multiplyScalar(.58);
  const inlay=new THREE.Color(cap).lerp(new THREE.Color(rail),.25);
  const tile=new THREE.Color(cap).multiplyScalar(.92);
  function slab(x0,x1,z0,z1,left,right=left,stone=cap,paved=false) {
    const x=(x0+x1)/2, z=(z0+z1)/2, w=x1-x0, d=z1-z0;
    const h=(left+right)/2, slope=(right-left)/w;
    const bottom=base-.12;
    block(x,(h-.064+bottom)/2,z,w,h-.064-bottom,d,wall,slope,true);
    block(x,h-.055,z,w,.018,d,shade,slope);
    if (!paved) {
      block(x,h-.023,z,w,.046,d,stone,slope);
      return;
    }
    // Cut the joints into the cap, with solid bedding directly underneath.
    const depthOfJoint=Math.min(.008,Math.min(left,right)-base-.003);
    block(x,h-(.046+depthOfJoint)/2,z,w,.046-depthOfJoint,d,inlay,slope);
    const cols=Math.ceil(w/.84), rows=Math.ceil(d/.70);
    const cw=w/cols, depth=d/rows;
    for(let j=0;j<rows;j++) for(let i=0;i<cols;i++) {
      const px=x0+cw*(i+.5);
      block(px,h+slope*(px-x)-depthOfJoint/2,z0+depth*(j+.5),cw-.012,depthOfJoint,depth-.012,
        (i+j)%3 ? stone : tile,slope);
    }
  }

  // A continuous stone foundation with projecting courses and quoins.
  const foundation=t.garden || t.style==='reading' ? high : high-.018;
  slab(lx-w/2,lx+w/2,lz-d/2,back,foundation);
  for(let j=1;j*.155 < rise-.065;j++) {
    block(lx,base+j*.155,lz,w+.026,.019,d+.026,inlay);
  }
  const bays=Math.ceil(w/.69);
  for(let i=0;i<bays;i++) {
    const px=lx-w/2+(i+.5)*w/bays;
    block(px,base+(rise-.079)/2,back+.009,w/bays-.015,rise-.079,.025,i%2?wall:inlay);
  }
  if(t.garden) {
    // Retain the original garden's half-bond parapet behind the benches.
    for(let j=0;j<3;j++) for(let i=0;i<11;i++) {
      block(lx+(i-5)*.55+(j%2?.12:0),high+.064+.128*j,lz-.83,.542,.128,.21,
        ['#948875','#b7a689','#a59f8c'][(i+j)%3]);
    }
    block(lx+.06,high+.413,lz-.83,6.26,.058,.26,cap);
    for(const side of [-1,1]) {
      block(lx+side*2.9,high+.085,lz,.39,.23,1.52,wall);
      for(let i=-2;i<=2;i++) part(shrub,lx+side*2.9,high+.24,lz+i*.28,.38,.29,.38,i%2?'#517951':'#71985c');
    }
    for(let i=-4;i<=4;i++)block(lx+i*.54,high-.006,lz-.09,.525,.022,1.45,i%2?'#d7c9ad':'#ddceb2');
  }

  const left=stairL-.18, run=runZ+gap;
  const upperEnd=Math.max(top,runZ+half);
  slab(left,first,back,top,high,high,cap,true);
  if(upperEnd>top) slab(stairR,first,top,upperEnd,high);
  slab(last,last+1.06,runZ-rearHalf,run+half,mid,mid,cap,true);
  slab(stairR,first,upperEnd,bottom,low,low,cap,true);
  slab(stairL,stairR,toe,bottom,low,low,cap,true);
  if(bottom>run+half) slab(first,first+.16,run+half,bottom,low);
  batch.apron(stairL,first+.16,bottom,low,cap);

  // Recessed tactile fields and two high-contrast ribs. Keep the highest
  // point below .012 above the path even where ramp and stair users meet.
  function warning(y,z) {
    block(stairX,y+.001,z,stairW-.14,.004,.167,'#534939');
    for(const side of [-1,1]) block(stairX,y+.004,z+side*.036,stairW-.18,.004,.047,'#ffd16a');
  }
  warning(high,top-.144);
  warning(low,bottom-.168);
  const step=(toe-top)/steps;
  for(let i=0;i<steps;i++) {
    const h=i===steps-1 ? low : high-rise*(i+1)/steps+.003;
    const z=top+(i+1)*step;
    slab(stairL,stairR,z-step,z,h,h,i%2?cap:tile);
    block(stairX,h+.001,z-.048,stairW-.11,.005,.074,rail);
    block(stairX,h+.004,z-.035,stairW-.13,.004,.022,'#fff0c8');
    if(i===steps-1) continue;
    // Step the planter down with the stair. Soil and leaves stay outside
    // the rail and below the grip, including at the lower approach.
    const px=left-.20, level=h+.098, pz=z-step/2;
    slab(px-.24,px+.24,z-step,z,level);
    block(px,level+.005,pz,.404,.012,step-.04,'#695337');
    part(shrub,px-.06,level+.067,pz,.31,.26,step-.05,i%2?'#588558':'#71974f');
    part(shrub,px+.10,level+.054,pz+.017,.21,.19,step-.09,'#91ad60');
    part(shrub,px-.02,level+.18,pz-.028,.08,.07,.09,i%2?'#fff1bc':'#eb916c');
  }
  const stairRails=[];
  for(const px of [stairL+.054,stairR-.054]) {
    const line=[];
    for(let i=0;i<=steps;i++) {
      const z=i===0 ? Math.max(top,runZ+.49) : i===steps ? toe-.18 : top+step*i;
      if (line.length && z-line.at(-1)[2]<.10) continue;
      const y=high-rise*(z-top)/(toe-top);
      line.push([px,y,z,high-rise*(Math.floor((z-top)/step+.0001)+1)/steps]);
    }
    stairRails.push(line);
  }

  const runs=[], count=Math.ceil((last-first)/.72);
  for(const lane of [0,1]) {
    const z=lane?run:runZ;
    const a=lane?low:high, b=mid, slope=(b-a)/(last-first);
    slab(first,last,z-(lane?half:rearHalf),z+half,a,b,cap,true);
    // Inlaid edging and threshold stripes follow exactly the deck pitch.
    for(const sign of [-1,1]) {
      const pz=z+sign*(lane===0 && sign<0 ? rearEdge : edge);
      const start=lane && sign===1 ? first+.18 : first;
      const y0=a+(start-first)*slope;
      block((start+last)/2,(y0+b)/2+.018,pz,last-start,.048,.055,rail,slope);
      block((first+last)/2,(a+b)/2+.001,pz-sign*.076,last-first,.006,.057,accent,slope);
      runs.push(Array.from({length:count+1},(_,i)=>
        [start+i*(last-start)/count,y0+i*(b-y0)/count,pz]));
    }
    for(const dx of [.083,.151]) {
      const px=first+dx;
      block(px,a+dx*slope+.002,z,.037,.005,gap-.32,rail,slope);
    }
  }
  const far=last+1.02;
  const [rear,innerA,innerB,front]=runs;
  handrail(batch,stairRails[0],rail,accent);
  handrail(batch,[...rear,[far,mid,runZ-rearEdge],[far,mid,runZ+gap/2],
    [far,mid,run+edge],...front.reverse()],rail,accent);
  handrail(batch,[...stairRails[1].reverse(),...innerA,...innerB.reverse()],rail,accent);
  // A contrasting continuous inset traces the outer edge of the flat turn.
  const turnA=runZ-rearEdge+.076, turnB=run+edge-.076;
  for(const z of [turnA,turnB]) block(last+.465,mid+.001,z,.93,.006,.057,accent);
  block(last+.958,mid+.001,(turnA+turnB)/2,.056,.006,turnB-turnA+.057,accent);
  return batch.finishMesh();
}
