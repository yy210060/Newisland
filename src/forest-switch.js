import { CylinderGeometry, InstancedMesh, MeshBasicMaterial, Object3D, Color } from 'three';
import { forestLapSeconds } from './forest-rail.js';
import { forestRailArt } from './rail-art.js';

const rail='#5d6460', oxide='#874936', iron='#384646', amber='#dfab48', cream='#fff2cc';
const box=(k,x,y,z,w,h,d,paint,heading=0,tilt=0,material='metal')=>
  k.part('box',x,y,z,w,h,d,paint,heading,tilt,material);
const spacing=forestRailArt.gauge/2;

// The siding is a short disused timber-loading spur. Its tongue follows
// the main line at the switch, then eases over to an independent trestle.
// Nothing redirects the operating train or alters the imported track.
function trackPoint(curve,t,offset){
  const v=curve.getTangentAt(t).setY(0).normalize();
  const p=curve.getPointAt(t);
  p.x+=v.z*offset;
  p.z-=v.x*offset;
  return p;
}
export function sidingPath(curve){
  const count=16;
  return Array.from({length:count+1},(_,i)=>{
    const f=i/count;
    const separation=.065+1.93*f*f*(3-2*f);
    const p=trackPoint(curve,.891+.068*f,separation);
    const dir=curve.getTangentAt(.891+.068*f).setY(0).normalize();
    const heading=Math.atan2(dir.x,dir.z)+Math.atan(1.93*6*f*(1-f)/(.068*curve.getLength()));
    const railAt=side=>[p.x+side*Math.cos(heading)*spacing,p.y+.119,p.z-side*Math.sin(heading)*spacing];
    return {x:p.x,y:p.y,z:p.z,heading,separation,left:railAt(-1),right:railAt(1)};
  });
}

function tieBar(k,a,b,w,h,paint) {
  const [x,y,z]=a,dx=b[0]-x,dy=b[1]-y,dz=b[2]-z;
  box(k,x+dx/2,y+dy/2,z+dz/2,w,h,Math.hypot(dx,dy,dz)+.015,paint,
    Math.atan2(dx,Math.hypot(dy,dz)),Math.atan2(-dy,dz));
}

function trestle(k,at,clear,path){
  for(let i=1;i<path.length;i++){
    const {x,y,z,heading,left,right,separation}=path[i];
    const prev=path[i-1];
    tieBar(k,prev.left,left,.062,.068,rail);
    tieBar(k,prev.right,right,.062,.068,rail);
    if(separation<.185)continue;
    // Shorten the first timbers where the two pairs of tracks overlap.
    const width=Math.min(1.26,separation);
    const extra=(1.26-width)*.5;
    const cx=x+extra*Math.cos(heading),cz=z-extra*Math.sin(heading);
    box(k,cx,y+.045,cz,width,.077,.143,'#785744',heading,0,'timber');
    box(k,cx,y-.087,cz,width+.018,.189,.518,'#5c4a3b',heading,0,'timber');
    if(i%3===1 || i===3){
      clear(cx,cz,width+.39,1.12);
      for(const side of [-1,1]){
        const px=cx+side*width*.344*Math.cos(heading),pz=cz-side*width*.344*Math.sin(heading);
        const base=at(px,pz)-.13;
        if(base>=y-.16)continue;
        box(k,px,(base+y-.16)/2,pz,.148,y-.16-base,.154,'#634332',heading,0,'timber');
        box(k,px,y-.27,pz,.163,.075,.169,iron,heading);
      }
    }
  }
  const {x,y,z,heading}=path.at(-1);
  for(const edge of [-1,1]) {
    const dx=edge*Math.cos(heading)*spacing, dz=-edge*Math.sin(heading)*spacing;
    box(k,x+dx,y+.273,z+dz,.13,.428,.129,iron,heading);
    tieBar(k,[x+dx,y+.472,z+dz],[x+dx-.47*Math.sin(heading),y+.136,z+dz-.47*Math.cos(heading)],.076,.081,oxide);
  }
  box(k,x,y+.463,z,1.154,.189,.116,oxide,heading);
  box(k,x,y+.463,z,.327,.18,.143,cream,heading);
  // Manual lever and switch target, set outside the wheel envelope.
  const handle=path[6],hx=handle.x,hz=handle.z+.694,hy=handle.y;
  box(k,hx,hy+.038,hz,.361,.122,.32,iron);
  box(k,hx,hy+.293,hz,.049,.463,.048,amber);
  box(k,hx,hy+.485,hz,.29,.142,.046,oxide);
  box(k,hx,hy+.485,hz+.023,.13,.146,.022,cream);
  tieBar(k,[hx,hy+.121,hz],[hx+.28,hy+.252,hz],.049,.049,iron);
}

// The engine profile is advanced by 55.55 seconds in the existing loop.
// Hold the block at red until the rear coach and its buffer have passed.
export function signalAspect(seconds,post,lapLength) {
  const turn=(seconds+55.55)/forestLapSeconds;
  const delta=((turn-post+.5)%1+1)%1-.5;
  const travelled=delta*lapLength;
  return travelled>=0 && travelled<5.1 ? 0 : travelled>=5.1 && travelled<10.8 ? 1 : 2;
}

export function forestSwitch(k,group,at,clear,curve){
  // Keep the low camera above the southern bank clear of conifer crowns.
  clear(.15,18.95,10.9,3.58);
  trestle(k,at,clear,sidingPath(curve));
  const posts=[.856,.969];
  const lamps=new InstancedMesh(new CylinderGeometry(.5,.5,1,10),new MeshBasicMaterial({toneMapped:false}),6);
  lamps.name='alishan-block-signals';
  const m=new Object3D();
  for(const [index,turn] of posts.entries()){
    const {x,y,z}=trackPoint(curve,turn,1.36);
    clear(x,z,.98,.95);
    const base=at(x,z)-.16;
    box(k,x,(y+.12+base)/2,z,.30,y+.12-base,.314,'#887d72',0,0,'stone');
    box(k,x,y+.894,z,.099,1.62,.112,iron);
    for(let i=0;i<3;i++)box(k,x,y+.264+i*.236,z,.114,.112,.123,amber);
    for(let i=0;i<7;i++)box(k,x,y+.307+i*.194,z-.082,.303,.027,.04,iron);
    box(k,x,y+1.629,z,.36,.913,.187,iron);
    box(k,x,y+2.094,z,.411,.057,.25,cream);
    for(let i=0;i<3;i++){
      const h=y+1.896-i*.267;
      m.position.set(x,h,z+.137);
      m.rotation.set(Math.PI/2,0,0);
      m.scale.set(.192,.091,.192);
      m.updateMatrix();
      lamps.setMatrixAt(3*index+i,m.matrix);
      box(k,x,h+.113,z+.111,.261,.023,.152,'#242a2b');
    }
  }
  lamps.computeBoundingSphere();
  group.add(lamps);
  const bright=['#ff492c','#ffc34b','#54f49f'].map(c=>new Color(c));
  const dark=new Color('#171f21'),state=[null,null],length=curve.getLength();
  function update(seconds) {
    for(let j=0;j<posts.length;j++) {
      const aspect=signalAspect(seconds,posts[j],length);
      if(state[j]===aspect)continue;
      state[j]=aspect;
      for(let i=0;i<3;i++)lamps.setColorAt(j*3+i,i===aspect?bright[i]:dark);
      lamps.instanceColor.needsUpdate=true;
    }
  }
  update(0);
  return update;
}
