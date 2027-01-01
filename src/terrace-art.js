import {attachRails, recordRail} from './rail-footprints.js';
import * as THREE from 'three';
import { terraceBase as base, turnWidth } from './terraces.js';

const box = new THREE.BoxGeometry();
const tube = new THREE.CylinderGeometry(.5,.5,1,8);
const bead = new THREE.SphereGeometry(.5,6,3);
const shrub = new THREE.SphereGeometry(.5,8,5);
const finish = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.80});
const up = new THREE.Vector3(0,1,0);

// One static batch per terrace. Shearing the deck keeps both end faces
// vertical: no overhang, gap or floating filler at the level landings.
function assembly() {
  const positions=[], colors=[], indices=[], rails={};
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
    mesh.userData.staticTerrace=true;
    mesh.receiveShadow=mesh.castShadow=true;
    return attachRails(mesh,rails);
  }
  return {block,rod,part,apron,finishMesh,rails};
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
    part(bead,x,y+.53,z,.064,.064,.064,rail);
    if(!i) continue;
    recordRail(batch.rails,line[i-1],p,.057,.53);
    for(const [dy,d] of [[.32,.032],[.53,.057]]) {
      rod(vertex(line[i-1],dy),vertex(p,dy),d,rail);
    }
  }
}

// Course depth and bond are deliberately different at each entrance.
// The last two finishes have inset planters rather than projecting beds.
const finishes = {
  school: {bond:'brick', course:.11, bay:.29, colors:['#a34e35','#c66748','#b45339'], edge:'#b65436'},
  hospital: {bond:'cast', course:.35, bay:.78, colors:['#add0c7','#b6d3ca'], edge:'#3c938e'},
  reading: {bond:'crib', course:.16, bay:.66, colors:['#996640','#ba8255'], edge:'#734c34'},
  soochow: {bond:'header', course:.13, bay:.40, colors:['#9d4938','#b96549','#cb8764'], edge:'#9c4833'},
  justice: {bond:'ashlar', course:.19, bay:.52, colors:['#a7a2a1','#b6ada4','#928b89'], edge:'#536580'},
  'housing-services-island': {bond:'garden', course:.17, bay:.42, colors:['#647261','#848e72','#9ea287'], edge:'#586c4b'}
};

// Run along +X for a front face, or +Z for an end wall. Keep cladding
// inside the plinth's edge allowance and stop below the coping.
function facing({block,part},finish,x,z,length,height,side=0) {
  if(length<.12 || height<.045) return;
  const {bond,course,bay,colors}=finish;
  const rows=Math.max(1,Math.round(height/course));
  const cols=Math.max(1,Math.round(length/bay));
  const along=length/cols, rise=height/rows;
  const relief=bond==='ashlar' ? .011 : (bond==='brick'||bond==='header') ? .007 : .003;
  for(let row=0;row<rows;row++) {
    const shift=row%2 && bond!=='cast' ? .5 : 0;
    const y=base+(row+.5)*rise;
    for(let col=0;col<cols+shift;col++) {
      const a=Math.max(0,col-shift), b=Math.min(cols,col+1-shift);
      const u=(a+b)*along/2, w=(b-a)*along-.012;
      const v=side ? z+u : x+u, offset=side ? x : z;
      const depth=.015+relief*((col+row*2)%3);
      const color=colors[(col+2*row)%colors.length];
      const face=offset+(side||1)*(depth/2-.002);
      if(side) block(face,y,v,depth,rise-.011,w,color);
      else block(v,y,face,w,rise-.011,depth,color);
      if(bond==='cast' && rise>.13) {
        for(const sign of [-1,1]) {
          const stud=offset+(side||1)*depth;
          part(bead,side?stud:v+sign*w*.32,y,side?v+sign*w*.32:stud,.031,.031,.031,'#658486');
        }
      }
      if((bond==='crib' || bond==='garden') && (row+col)%2===0 && rise>.088) {
        const lip=offset+(side||1)*.024;
        const spread=w*.87;
        part(bead,side?lip:v,y,side?v:lip,side?.060:spread,rise*.91,side?spread:.060,
          col%3?'#688a52':'#8fa95c');
      }
    }
  }
}

// The patterned pieces and the joint bed occupy the same thickness as the
// original tread. The strips and route height are independent of the finish.
function stepFinish(block,f,x,z,y,w,d,depth,stone,index) {
  const {bond,edge}=f;
  const h=y-depth/2;
  const n=bond==='header'?5:bond==='brick'?4:bond==='ashlar'?3:2;
  if(bond==='crib') {
    for(let j=0;j<3;j++) block(x,h,z+(j-1)*d/3,w,depth,d/3-.012,
      ['#be8658','#dcaa72','#cc945d'][(j+index)%3]);
    return;
  }
  const band=bond==='cast'?.19:bond==='header'?.25:.127;
  for(const sign of [-1,1]){
    block(x+sign*(w-band)/2,h,z,band-.006,depth,d,edge);
  }
  const span=(w-2*band)/n;
  for(let i=0;i<n;i++) {
    const tone=(i+index)%2 && (bond==='brick'||bond==='garden') ? f.colors[2] : stone;
    block(x+(i-(n-1)/2)*span,h,z,span-.012,depth,d,tone);
  }
}

// The flat switchback doubles as a small lookout. Set pavers into the
// existing joint bed, so their top surfaces stay at the same wheelchair datum.
function landing(block,finish,x,z,w,d,y,depth,stone) {
  const {bond,colors,edge}=finish;
  const tile=(u,v,a,b,color)=>block(x+u,y-depth/2,z+v,a-.009,depth,b-.009,color);
  if(bond==='cast') {
    // Mint terrazzo, with a cross laid in flush white stone.
    const arm=.15, q=(w-arm)/2, span=(d-arm*3)/2;
    for(const sign of [-1,1]){
      tile(0,sign*(span+3*arm)/2,w,span,colors[0]);
      tile(0,sign*arm,arm,arm,stone);
      tile(sign*(w+3*arm)/4,0,(w-3*arm)/2,arm,edge);
      for(const side of [-1,1]) tile(side*(q+arm)/2,sign*arm,q,arm,edge);
    }
    tile(0,0,arm*3,arm,stone);
    return;
  }
  const [cols,rows]={
    brick:[3,7],header:[2,8],crib:[1,11],ashlar:[3,4],garden:[4,8]
  }[bond];
  const stagger=bond==='brick'||bond==='header';
  const dx=w/cols,dz=d/rows;
  for(let j=0;j<rows;j++){
    const shift=stagger && j%2 ? .5 : 0;
    for(let i=0;i<cols+shift;i++){
      const a=Math.max(0,i-shift), b=Math.min(cols,i+1-shift);
      const paint=bond==='ashlar' ? (i===1?stone:colors[j%2]) :
        bond==='garden' ? ((i+j)%2?stone:colors[2]) :
        bond==='crib' ? ['#b47c50','#daa56d','#c99665'][j%3] :
        (i+j)%3 ? stone : colors[(j+i*2)%colors.length];
      tile(((a+b)-cols)*dx/2,(j-(rows-1)/2)*dz,(b-a)*dx,dz,paint);
    }
  }
}

// Exposed end screens stay beneath the lower grip and behind its inner
// face. The turn remains open, even where the street borders the clinic.
function endScreen(block,finish,x,y,runZ,gap,rear,front,rail){
  const {bond,colors,edge}=finish;
  const split=runZ+gap/2;
  for(const [a,b] of [[runZ-rear,split],[split,runZ+gap+front]]){
    const span=b-a-.034, z=(a+b)/2;
    block(x,y+.06,z,.042,.036,span,edge);
    if(bond==='cast'||bond==='crib'){
      const n=bond==='cast'?2:3;
      for(let i=0;i<n;i++)block(x,y+.082+(i+.5)*.22/n,z,.029,.22/n-.017,span,colors[i%2]);
      continue;
    }
    const count=bond==='ashlar'?4:bond==='garden'?6:5;
    for(let i=0;i<count;i++){
      const pz=a+.017+span*(i+.5)/count;
      const h=bond==='brick'?.127+.042*((i+1)%3):.23;
      const paint=bond==='brick'?['#d57743','#63a190','#e5b246'][i%3]:
        bond==='header'?rail:colors[i%colors.length];
      block(x,y+.074+h/2,pz,.041,h,span/count*(bond==='garden' ? .74 : .39),paint);
      if(bond==='ashlar'||bond==='header')block(x,y+.259,pz,.058,.043,span/count*.62,edge);
    }
  }
}

export function terraceArt(t) {
  const batch=assembly(), {block,part}=batch;
  const {x,top,bottom,width,rise,steps,first,last,runZ,gap,wall,cap,rail}=t;
  const [lx,lz,w,d]=t.lot;
  const finish=finishes[t.style??t.island];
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
  function slab(x0,x1,z0,z1,left,right=left,stone=cap,paved=false,tread=-1) {
    const x=(x0+x1)/2, z=(z0+z1)/2, w=x1-x0, d=z1-z0;
    const h=(left+right)/2, slope=(right-left)/w;
    const bottom=base-.12;
    block(x,(h-.064+bottom)/2,z,w,h-.064-bottom,d,wall,slope,true);
    block(x,h-.055,z,w,.018,d,shade,slope);
    if (!paved && !(finish && tread>=0)) {
      block(x,h-.023,z,w,.046,d,stone,slope);
      return;
    }
    // Cut the joints into the cap, with solid bedding directly underneath.
    const depthOfJoint=Math.min(.008,Math.min(left,right)-base-.003);
    block(x,h-(.046+depthOfJoint)/2,z,w,.046-depthOfJoint,d,inlay,slope);
    if (paved==='landing' && finish) return landing(block,finish,x,z,w,d,h,depthOfJoint,stone);
    if (tread>=0) return stepFinish(block,finish,x,z,h,w,d,depthOfJoint,stone,tread);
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
  const bays=finish ? 0 : Math.ceil(w/.69);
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
  if(finish) {
    const height=foundation-base-.068;
    facing(batch,finish,lx-w/2,back,left-(lx-w/2),height);
    if(runZ-rearHalf>back+.058) facing(batch,finish,first,back,lx+w/2-first,height);
    for(const sign of [-1,1]) facing(batch,finish,lx+sign*w/2,back-d,d,height,sign);
    facing(batch,finish,left,back,top-back,rise-.068,-1);
    facing(batch,finish,stairR,upperEnd,first-stairR,rise-.068);
    facing(batch,finish,last+turnWidth,runZ-rearHalf,run+half-runZ+rearHalf,rise/2-.068,1);
  }
  slab(left,first,back,top,high,high,cap,true);
  if(upperEnd>top) slab(stairR,first,top,upperEnd,high);
  slab(last,last+turnWidth,runZ-rearHalf,run+half,mid,mid,cap,'landing');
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
    slab(stairL,stairR,z-step,z,h,h,i%2?cap:tile,false,i);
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
      if(lane && sign===1) {
        // A grated drain follows the outer edge of the downhill run.
        // Stop upstream of the street turn, leaving its warning bars intact.
        const drain=pz-.084, length=last-first-.24, n=Math.ceil(length/.126);
        block(first+.12,a+.12*slope+.001,drain,.24,.006,.057,accent,slope);
        block(last-length/2,b-length*slope/2+.001,drain,length,.006,.074,'#374744',slope);
        for(let i=0;i<n;i++){
          const u=(i+.5)*length/n;
          block(last-u,b-u*slope+.005,drain,length/n*.52,.005,.077,i%5?inlay:accent,slope);
        }
      } else block((first+last)/2,(a+b)/2+.001,pz-sign*.076,last-first,.006,.057,accent,slope);
      runs.push(Array.from({length:count+1},(_,i)=>
        [start+i*(last-start)/count,y0+i*(b-y0)/count,pz]));
    }
    for(const dx of [.083,.151]) {
      const px=first+dx;
      block(px,a+dx*slope+.002,z,.037,.005,gap-.32,rail,slope);
    }
  }
  const far=last+turnWidth-.04;
  const [rear,innerA,innerB,front]=runs;
  if(finish)endScreen(block,finish,far,mid,runZ,gap,rearEdge,edge,rail);
  handrail(batch,stairRails[0],rail,accent);
  handrail(batch,[...rear,[far,mid,runZ-rearEdge],[far,mid,runZ+gap/2],
    [far,mid,run+edge],...front.reverse()],rail,accent);
  handrail(batch,[...stairRails[1].reverse(),...innerA,...innerB.reverse()],rail,accent);
  // A contrasting continuous inset traces the outer edge of the flat turn.
  const turnA=runZ-rearEdge+.076, turnB=run+edge-.076;
  for(const z of [turnA,turnB]) block(last+(turnWidth-.13)/2,mid+.001,z,turnWidth-.13,.006,.057,accent);
  block(last+turnWidth-.102,mid+.001,(turnA+turnB)/2,.056,.006,turnB-turnA+.057,accent);
  return batch.finishMesh();
}
