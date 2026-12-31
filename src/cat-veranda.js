import {
  BoxGeometry,Color,CylinderGeometry,DoubleSide,Float32BufferAttribute,
  Group,Mesh,MeshStandardMaterial,MeshBasicMaterial,SphereGeometry,TorusGeometry,
  MathUtils,PlaneGeometry,Vector3
} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

import {buildCatYard} from './cat-yard.js';
import {createCarer} from './cat-carer.js';
import {carerWalk} from './carer-walk.js';
import {createQuilt} from './cat-quilt.js';
import {buildCatRoom} from './cat-room.js';

// Build only on the first close visit. Bake the individual pieces into
// one vertex-coloured mesh per moving assembly, with no image downloads.
export function createVeranda(){
  const group=new Group();
  group.name='sunflower-veranda';
  const painted=new MeshStandardMaterial({vertexColors:true,roughness:.72,side:DoubleSide});
  const pieces=[];
  const teal='#166260',dark='#194349',oak='#ae6944',honey='#e39748',cream='#fff0c5',
    gold='#f8b83d',clay='#be5642',rose='#e8735d',blue='#359e93';
  function part(geo,col,x,y,z,rx=0,ry=0,rz=0){
    if(geo.index)geo=geo.toNonIndexed();
    geo.deleteAttribute('uv');
    geo.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
    const paint=new Color(col),tint=new Float32Array(geo.attributes.position.count*3);
    for(let i=0;i<tint.length;i+=3)paint.toArray(tint,i);
    geo.setAttribute('color',new Float32BufferAttribute(tint,3));
    pieces.push(geo);
  }
  function chunk(name,mat=painted){
    const mesh=new Mesh(mergeGeometries(pieces),mat);
    pieces.length=0;
    mesh.name=name;
    mesh.castShadow=mesh.receiveShadow=mat===painted;
    mesh.raycast=()=>{};
    group.add(mesh);
    return mesh;
  }
  const block=(c,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>part(new BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz);
  const oval=(c,x,y,z,w,h,d,angle=0,n=10)=>part(
    new SphereGeometry(1,n,n/2).scale(w,h,d),c,x,y,z,0,0,angle);
  const disc=(c,x,y,z,a,b,h,n=18)=>part(new CylinderGeometry(a,b,h,n),c,x,y,z);
  const ring=(c,x,y,z,r,section,depth=1)=>part(
    new TorusGeometry(r,section,6,32).rotateX(Math.PI/2).scale(1,1,depth),c,x,y,z);
  function motif(x,y,z,scale){
    for(let j=0;j<9;j++){
      const a=j*2*Math.PI/9;
      oval(j%2?gold:'#ffcd59',x+Math.sin(a)*scale*.67,y+Math.cos(a)*scale*.67,z,
        .245*scale,.458*scale,.16*scale,-a,8);
    }
    oval('#884536',x,y,z+.06*scale,scale*.49,scale*.49,.26*scale);
  }
  // Shadow line beneath the cedar deck. The rear approach stays flush
  // with the path and the low bed has no cross rail at paw level.
  block(dark,0,-.034,0,2.27,.124,1.73);
  block(oak,0,.019,0,2.35,.053,1.79);
  for(let i=0;i<10;i++)block(['#d7a063','#cb8b54','#dea668'][i%3],0,.048,-.81+.18*i,2.37,.033,.174);
  block(teal,0,-.034,1.44,2.33,.124,1.04);
  block(oak,0,.019,1.44,2.37,.053,1.08);
  for(let i=0;i<6;i++)block(['#d7a063','#cb8b54','#dea668'][i%3],0,.048,.99+.18*i,2.37,.033,.175);
  // A quilted cushion, rolled piping and a sunflower bolster.
  const x=-.305,z=.17;
  oval('#663d39',x,.072,z,.718,.015,.676,0,24);
  oval(clay,x,.131,z,.681,.074,.639,0,24);
  ring('#e89460',x,.137,z,.651,.029,.94);
  oval('#ffe5ad',x,.162,z,.638,.064,.609,0,28);
  ring(rose,x,.177,z,.603,.072,.94);
  ring('#ffba87',x,.207,z,.653,.012,.94);
  for(let i=0;i<20;i++){
    const a=i*.1*Math.PI;
    oval('#ffd498',x+.603*Math.cos(a),.248,z+.566*Math.sin(a),.026,.006,.017,0,6);
  }
  motif(-.88,.24,.64,.133);
  // Ceramic fountain and a separate food saucer, on a little slatted tray.
  block(dark,.749,.088,-.204,.642,.048,1.28);
  block(honey,.749,.119,-.204,.62,.027,1.257);
  for(const [cx,cz,col] of [[.70,-.59,teal],[.758,.112,clay]]){
    disc(col,cx,.198,cz,.239,.166,.136,24);
    ring(cream,cx,.26,cz,.219,.023);
    ring(gold,cx,.164,cz,.18,.01);
  }
  disc('#66392b',.758,.266,.112,.198,.19,.012);
  for(let i=0;i<20;i++){
    const a=i*2.4,r=Math.sqrt(i)*.037;
    oval(i%3?'#b76c38':'#e4a350',.758+r*Math.sin(a),.281+.028*(1-r/.164),.112+r*Math.cos(a),
      .034,.024,.034,0,6);
  }
  block(teal,1.003,.34,-.602,.097,.451,.118);
  block(blue,.938,.54,-.602,.203,.071,.118);
  disc(cream,.864,.498,-.602,.041,.041,.051,10);
  // Cat grass and a small ball of yarn with its loose end tucked in.
  disc('#df7150',.921,.171,.639,.166,.117,.217);
  ring(cream,.921,.269,.639,.158,.014);
  for(let i=0;i<11;i++){
    const a=i*2.4;
    oval(i%2?'#579447':'#93bb58',.921+Math.sin(a)*.1,.371+.026*(i%4),.639+Math.cos(a)*.088,
      .023,.16,.03,-.53*Math.sin(a),6);
  }
  oval(blue,.563,.169,.649,.106,.106,.106,0,16);
  for(let i=-1;i<=1;i++)part(new TorusGeometry(.104,.007,5,18),cream,.563,.169,.649,.32,i*.36-.18);
  // A low serving shelf just outside the water window, clear of the door.
  block(honey,.765,.243,-.914,.488,.038,.211);
  for(const x of [.574,.968])block(teal,x,.191,-.907,.047,.103,.104);
  // A braided pendant on the outer post.

  disc(cream,-.929,1.304,.758,.009,.009,.369,6);
  oval(rose,-.929,1.115,.758,.064,.065,.064);
  disc(gold,-.929,1.024,.758,.029,.066,.113,12);
  chunk('garden-deck');

  function panel(x,y,z,w,h){
    block('#b1dfda',x,y,z,w,h,.031);
    for(const side of [-1,1]){
      block(teal,x+w*.486*side,y,z,.044,h,.064);
      block(teal,x,y+side*h*.485,z,w,.044,.073);
    }
    const panes=Math.ceil(w/.65);
    for(let i=1;i<panes;i++)block(blue,x+w*(i/panes-.5),y,z,.036,h,.057);
    block(cream,x,y+h*.184,z,w,.025,.051);
    for(let i=0;i<panes;i++)block('#d9f5e9',x+w*((i+.4)/panes-.5),y-.036,z,.042,h*.33,.036,0,0,-.47);
  }
  const shade=buildCatYard({block,disc,ring,oval,chunk,motif});
  const room=buildCatRoom({block,disc,ring,oval,chunk,motif,panel});
  const quilt=createQuilt();
  const carer=createCarer(),pose={};
  const handle=carer.getObjectByName('pitcher');
  disc('#258a99',0,0,0,.086,.068,.162,12);
  ring(cream,0,.079,0,.084,.009);
  part(new TorusGeometry(.056,.014,5,22),teal,-.097,.008,0);
  part(new CylinderGeometry(.032,.041,.217,12),'#258a99',.033,.065,.099,1.12,0,-.71);
  oval(cream,0,0,.077,.037,.026,.008);
  const jug=chunk('garden-pitcher');
  const sill=new Vector3(.684,.343,-.963);
  jug.position.copy(sill);
  group.add(quilt,carer);

  // Striped split canvas. Roll towards the back for an overhead view.
  for(let i=0;i<11;i++){
    const c=i%2?cream:blue,x=(i-5)*.216;
    const g=new PlaneGeometry(.216,1.806,1,10).rotateX(-Math.PI/2);
    const v=g.attributes.position;
    for(let j=0;j<v.count;j++)v.setY(j,.203*(1-(v.getZ(j)/.904)**2));
    g.computeVertexNormals();
    part(g,c,x,1.627,0);
    for(const end of [-1,1]){
      block(c,x,1.57,end*.90,.216,.115,.028);
      oval(c,x,1.516,end*.90,.108,.061,.018,0,12);
    }
  }
  const awning=chunk('garden-canopy');
  block(teal,0,1.55,-.034,2.37,.119,.077);
  block(gold,0,1.496,-.032,2.37,.019,.084);
  motif(-.74,1.53,.048,.142);
  const edge=chunk('garden-valance');
  for(let i=0;i<5;i++){
    block(i%2?blue:cream,-1.288-i*.207,1.59,1.17,.207,.092,1.636);
    oval(i%2?blue:cream,-1.288-i*.207,1.523,1.96,.104,.071,.027,0,10);
  }
  const wing=chunk('garden-wing-canopy');
  // Small highlights use unlit colours instead of point lights.
  for(let i=-3;i<=3;i++){
    oval('#ffe1a3',i*.207,1.45,-.72,.035,.038,.035,0,8);
  }
  const glow=chunk('garden-lights',new MeshBasicMaterial({vertexColors:true}));
  disc('#43bbce',.70,0,-.59,.203,.20,.012,24);
  ring('#afefed',.731,.008,-.59,.107,.006,.89);
  ring('#e3ffef',.798,.009,-.60,.044,.006);
  const water=chunk('garden-water');
  disc('#91e9f4',0,-.117,0,.012,.019,.238,8);
  const stream=chunk('garden-stream');
  stream.position.set(.864,.481,-.602);
  stream.visible=false;
  water.position.y=.254;
  const view=new Vector3();
  let refreshed=-Infinity;
  function update(seconds,reduced,night,action,refill,temp,care){
    room.door(action);
    room.play(action);
    quilt.userData.update(action,temp,seconds,reduced);
    carerWalk(seconds,reduced,pose,care);
    carer.visible=!care?.scenic?.onboard;
    carer.position.set(pose.x,pose.y,pose.z);
    carer.rotation.y=pose.angle;
    pose.seconds=seconds;
    pose.still=reduced;
    carer.userData.pose(pose);
    if(pose.pour>0){
      jug.position.copy(handle.position).applyQuaternion(carer.quaternion).add(carer.position);
      jug.quaternion.multiplyQuaternions(carer.quaternion,handle.quaternion);
    }else{
      jug.position.copy(sill);
      jug.quaternion.identity();
    }
    if(refill)refreshed=seconds;
    const pouring=seconds-refreshed<2.1;
    const level=Math.max(action?.drink??0,pouring?1:0,pose.pour);
    glow.visible=night;
    stream.visible=!reduced && (pouring||action?.drink>.1);
    stream.scale.y=.994+.022*Math.sin(seconds*11);
    water.position.y=.251+.009*level+(reduced?0:.003*Math.sin(seconds*7)*level);
  }
  function frame(eye){
    eye.getWorldDirection(view);
    room.show(view);
    // Roll the bench awning towards the back post as the camera rises.
    shade.scale.z=1-.94*MathUtils.smoothstep(-view.y,.26,.60);
    shade.position.z=-2.448*(1-shade.scale.z);
    const reveal=MathUtils.smoothstep(-view.y,.19,.73);
    const front=MathUtils.smoothstep(view.z,-.21,.21);
    const width=2.88-2.72*reveal;
    awning.scale.z=width/1.8;
    awning.position.z=.54+1.36*reveal*(2*front-1);
    edge.position.z=awning.position.z+width*.5;
    edge.visible=view.z<0 && reveal<.94;
    awning.visible=wing.visible=-view.y<.78;
    wing.scale.z=1-.94*MathUtils.smoothstep(-view.y,.12,.48);
    wing.position.z=(1-wing.scale.z)*(.35+1.64*front);
  }
  group.userData={update,frame};

  return group;
}
