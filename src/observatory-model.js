import * as T from 'three';
import {pavilions,victoriaHarbour} from './observatory-scenes.js';

const circle=Math.PI*2;
const jade='#2f7479',bronze='#be7e40',gold='#f3bd66',stone='#f6e6cc',nightBlue='#193746';
const box=new T.BoxGeometry(),crown=new T.IcosahedronGeometry(.5),leaf=new T.IcosahedronGeometry(.5,1);
const cylinder=new T.CylinderGeometry(.5,.5,1,16);
const colour=new T.Color(),pose=new T.Object3D(),vector=new T.Vector3(),normal=new T.Matrix3();

// Only the mounted exhibit owns buffers. Flatten its painted and luminous
// details separately so a night change does not rebuild a single pane.
function sculpture(name){
  const root=new T.Group();
  root.name=name;
  const batch=()=>({p:[],n:[],c:[],i:[]});
  const walls=batch(),lights=batch();
  function put(geometry,x,y,z,w,h,d,tint,yaw=0,pitch=0,roll=0,lit=false){
    const {p,n,c,i}=lit?lights:walls;
    const base=p.length/3;
    const {position,normal:normals}=geometry.attributes;
    pose.position.set(x,y,z);
    pose.scale.set(w,h,d);
    pose.rotation.set(pitch,yaw,roll,'YXZ');
    pose.updateMatrix();
    normal.getNormalMatrix(pose.matrix);
    colour.set(tint);
    const r=Math.round(255*colour.r),g=Math.round(255*colour.g),b=Math.round(255*colour.b);
    for(let v=0;v<position.count;v++){
      vector.fromBufferAttribute(position,v).applyMatrix4(pose.matrix);
      p.push(vector.x,vector.y,vector.z);
      if(!lit){
        vector.fromBufferAttribute(normals,v).applyNormalMatrix(normal);
        n.push(Math.round(127*vector.x),Math.round(127*vector.y),Math.round(127*vector.z));
      }
      c.push(r,g,b);
    }
    const index=geometry.index;
    for(let j=0;j<(index?.count??position.count);j++)i.push(base+(index?index.getX(j):j));
  }
  const block=(...args)=>put(box,...args);
  const lamp=(x,y,z,w,h,d,tint='#ffd791',yaw=0,pitch=0,roll=0)=>put(box,x,y,z,w,h,d,tint,yaw,pitch,roll,true);
  const bush=(x,y,z,w,h,d,tint,dense=false)=>put(dense?leaf:crown,x,y,z,w,h,d,tint,x+z);
  const post=(...args)=>put(cylinder,...args);
  // Angles start on +Z. The four corners of each curved roof edge share
  // the same radius as the mullions. Each end is cut on a radial line.
  function arc(x,y,z,r,thick,depth,start,span,tint,lit=false,count=32,pitch=0,roll=0){
    const shell=new T.BoxGeometry(1,1,1,count,1,1);
    const p=shell.attributes.position;
    for(let i=0;i<p.count;i++){
      const a=start+span*(p.getX(i)+.5),radius=r+p.getZ(i)*depth;
      p.setXYZ(i,Math.sin(a)*radius,p.getY(i)*thick,Math.cos(a)*radius);
    }
    shell.computeVertexNormals();
    put(shell,x,y,z,1,1,1,tint,0,pitch,roll,lit);
  }
  function bake({p,n,c,i},lit){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geometry.setAttribute('color',new T.Uint8BufferAttribute(c,3,true));
    if(!lit)geometry.setAttribute('normal',new T.Int8BufferAttribute(n,3,true));
    geometry.setIndex(i);
    geometry.computeBoundingSphere();
    p.length=n.length=c.length=i.length=0;
    const material=lit?new T.MeshBasicMaterial({vertexColors:true}):
      new T.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:.07});
    const mesh=new T.Mesh(geometry,material);
    mesh.name=name+(lit?'-lighting':'-architecture');
    mesh.castShadow=mesh.receiveShadow=!lit;
    root.add(mesh);
    return material;
  }
  function finish(){
    const stonework=bake(walls,false),bulbs=bake(lights,true);
    return {
      root,
      night(dark){
        bulbs.color.setScalar(.37+1.42*dark);
        stonework.emissive.setRGB(.008*dark,.015*dark,.024*dark);
      },
      dispose(){
        root.removeFromParent();
        for(const mesh of root.children){
          mesh.geometry.dispose();
          mesh.material.dispose();
        }
      }
    };
  }
  return {put,block,bush,post,lamp,arc,finish};
}

function promenade(){
  const {put,block,post,lamp,bush,arc,finish}=sculpture('observatory');
  function drum(radius,base,top,tint,foot=radius){
    put(new T.CylinderGeometry(radius,foot,top-base,80),0,(base+top)/2,0,1,1,1,tint);
  }
  drum(11.74,-1.45,.64,'#426b70',11.52);
  drum(11.88,.64,.76,'#203e4f');
  drum(11.84,.76,1.38,'#aa9076');
  drum(11.95,1.38,1.56,nightBlue);
  drum(12,1.56,1.7,'#dac5a8');
  arc(0,1.47,0,11.96,.045,.032,0,circle,'#ffca75',true,80);
  for(let i=0;i<64;i++){
    const a=circle*i/64,s=Math.sin(a),c=Math.cos(a);
    block(s*11.84,1.05,c*11.84,.114,.69,.095,bronze,a);
    if(i%2===0){
      block(s*11.82,1.04,c*11.82,.81,.33,.14,nightBlue,a);
      lamp(s*11.897,1.04,c*11.897,.58,.127,.04,'#ffd075',a);
    }
  }
  // Flush stone and brass inlays. The southern approach and the meridian
  // underneath the globe have no step, podium, lamp or invisible obstacle.
  arc(0,1.701,0,11.39,.025,.88,0,circle,'#447377',false,80);
  arc(0,1.702,0,10.79,.025,.116,0,circle,bronze,false,80);
  arc(0,1.704,0,10.47,.025,.064,0,circle,'#fff8d4',false,80);
  // The entrance apron is laid in offset rows. Stop each joint at the
  // brass borders of the dial and the seawall, without cutting across them.
  for(let row=0;row<=11;row++){
    const z=1.02+.811*row;
    const outer=Math.sqrt(10.389**2-z*z);
    const inner=Math.sqrt(Math.max(0,4.02**2-(z-2.8)**2));
    for(const s of [-1,1]){
      block(s*(inner+outer)*.5,1.703,z,outer-inner,.008,.021,'#baa68c');
      for(let x=.87+(row%2)*.88;x<outer;x+=1.76){
        const last=Math.min(z+.812,Math.sqrt(10.389**2-x*x));
        const first=x<4.01?Math.max(z,2.8+Math.sqrt(4.01**2-x*x)):z;
        if(last>first)block(s*x,1.703,(first+last)*.5,.018,.008,last-first,'#bba98d');
      }
    }
  }
  for(const s of [-1,1]){
    block(s*1.398,1.712,8.469,.11,.015,3.363,bronze);
    block(s*1.515,1.712,8.469,.038,.015,3.363,jade);
    for(let i=0;i<6;i++)lamp(s*1.396,1.723,6.98+.536*i,.093,.015,.184,'#ffcf64');
  }
  for(let i=0;i<80;i++){
    const a=circle*i/80;
    block(11.39*Math.sin(a),1.722,11.39*Math.cos(a),.06,.018,.87,'#a5bdb3',a);
    if(i%4===0)lamp(11.39*Math.sin(a),1.737,11.39*Math.cos(a),.28,.016,.28,'#ffdd80',a+.785);
  }
  // A shallow semicircular stage carries every regional maquette.
  put(new T.CylinderGeometry(11.31,11.46,.44,48,1,false,Math.PI,Math.PI),0,1.92,0,1,1,1,jade,-Math.PI*.5);
  block(0,1.91,.065,22.59,.41,.14,nightBlue);
  block(0,2.12,.085,22.6,.065,.16,gold);
  lamp(0,2.015,.144,22.56,.039,.019);
  put(new T.CylinderGeometry(11.28,11.31,.07,48,1,false,Math.PI,Math.PI),0,2.175,0,1,1,1,'#c5b797',-Math.PI*.5);
  block(0,2.177,.012,22.56,.067,.049,stone);

  for(const sign of [-1,1]){
    // Two glass reading rooms, each with a brass brow and planted clerestory.
    const x=7.93*sign,z=2.68;
    post(x,1.716,z,5.64,.018,5.64,'#a5937d');
    for(const [r,h,y,col] of [[2.57,.15,1.785,'#714d3b'],[2.46,.23,1.94,stone],[2.28,1.98,3.02,'#256070'],
      [2.46,.11,4.03,nightBlue],[2.65,.17,4.17,stone],[2.62,.085,4.29,gold],[2.43,.075,4.37,'#aab6a8'],
      [1.47,.33,4.54,nightBlue],[1.6,.114,4.76,stone],[1.46,.06,4.846,'#4e94a5']]){
      put(new T.CylinderGeometry(r,r,h,40),x,y,z,1,1,1,col);
    }
    for(let i=0;i<30;i++){
      const a=i*circle/30,s=Math.sin(a),c=Math.cos(a);
      const part=(r,y,w,h,d,tint)=>block(x+r*s,y,z+r*c,w,h,d,tint,a);
      part(2.31,3.015,.072,1.96,.23,i%3?bronze:stone);
      const k=a+circle/60;
      if(i%5<3)lamp(x+2.29*Math.sin(k),3.01,z+2.29*Math.cos(k),.355,1.61,.095,i%3?'#91e1ea':'#ffe1a3',k);
      else block(x+2.29*Math.sin(k),3.01,z+2.29*Math.cos(k),.355,1.61,.095,'#509aa6',k);
      part(1.47,4.54,.05,.33,.056,stone);
      if(i%3!==0)bush(x+2*s,4.485,z+2*c,.61,.45,.53,i%2?'#46815b':'#79aa65');
      if(i%10===0)block(x+2*s,4.507,z+2*c,.36,.22,.36,stone,a);
    }
    arc(x,3.64,z,2.39,.075,.08,0,circle,nightBlue);
    arc(x,2.34,z,2.39,.069,.08,0,circle,gold);
    arc(x,4.074,z,2.54,.057,.05,0,circle,'#ffcc74',true);
    arc(x,3.53,z,2.56,.1,.5,-.61,1.22,stone,false,12);
    put(new T.SphereGeometry(1.3,24,6,0,circle,0,Math.PI*.5),x,4.879,z,1,.34,1,'#4a8f9d');
    for(let i=0;i<4;i++){
      const a=i*Math.PI/4;
      block(x,5.18,z,.038,.079,1.92,stone,a);
    }
    post(x,5.354,z,.386,.125,.386,gold);
    lamp(x,5.479,z,.164,.175,.164,'#ffe8bf');
    for(const dx of [-.44,.44]){
      block(x+dx,2.65,z+2.279,.78,1.76,.15,nightBlue);
      block(x+dx,2.63,z+2.38,.68,1.46,.097,'#5ca3ab');
      post(x+.39*dx,2.66,z+2.452,.053,.49,.053,gold);
    }
  }

  const z=2.8;
  // Golden compass points, with four long cardinal marks. Its face follows
  // the ground rather than spinning with the earth, just like a real dial.
  put(new T.CylinderGeometry(3.95,3.95,.03,72),0,1.724,z,1,1,1,'#87a7a0');
  for(const [radius,depth,tint] of [[3.79,.147,nightBlue],[3.47,.066,stone],[3.16,.36,jade],[2.92,.07,gold],[1.31,.12,stone],[.44,.26,bronze]])
    arc(0,1.751,z,radius,.021,depth,0,circle,tint,false,72);
  for(let i=0;i<48;i++){
    const a=circle*i/48,s=Math.sin(a),c=Math.cos(a);
    lamp(s*3.19,1.774,z+c*3.19,i%6?.045:.113,.018,i%6?.19:.4,i%6?'#ffe9aa':'#ffe093',a);
    if(i%6===0){
      const length=i%12?1.87:2.65;
      put(new T.ConeGeometry(.198,length,4),s*length/2,1.789,z+c*length/2,1,1,.15,i===24?'#b74632':nightBlue,a,Math.PI*.5);
    }
  }
  // Orbital hoops at different inclinations frame the rotating sphere.
  arc(0,7.15,z,3.04,.067,.082,0,circle,gold,false,80,.23,-.31);
  arc(0,7.15,z,3.08,.025,.016,0,circle,'#ffd265',true,80,.23,-.31);
  arc(0,7.15,z,3.115,.053,.078,0,circle,'#58bdb7',true,80,1.34,.81);
  return finish();
}

export function createObservatory({id='hk',texture=null}={}){
  const group=new T.Group();
  group.name='world-observatory';
  const base=promenade();
  const globe=new T.Mesh(new T.SphereGeometry(2.65,48,32),new T.MeshStandardMaterial({
    color:0xffffff,map:texture,roughness:.53,metalness:.04,
    emissive:'#557ea2',emissiveMap:texture,emissiveIntensity:.38
  }));
  globe.name='observatory-globe';
  globe.position.set(0,7.15,2.8);
  const pin=new T.Mesh(new T.SphereGeometry(.137,14,8),new T.MeshBasicMaterial({color:'#ff8e3b',toneMapped:false}));
  pin.name='observatory-location';
  globe.add(pin);
  const light=new T.Mesh(new T.CylinderGeometry(.08,1.37,1,18,1,true),new T.MeshBasicMaterial({
    transparent:true,color:'#91fff1',depthWrite:false,blending:T.AdditiveBlending
  }));
  light.name='exhibition-projector';
  light.raycast=()=>{};
  const end=new T.Vector3(0,2.32,-4.6);
  light.position.lerpVectors(globe.position,end,.5);
  light.scale.y=globe.position.distanceTo(end);
  light.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),globe.position.clone().sub(end).normalize());
  group.add(base.root,globe,light);
  let active,mounted,boats,started,clock=0,turn=0,dark=0,fromYaw,fromPitch,toYaw,toPitch;
  function reveal(phase){
    const scale=.015+.985*T.MathUtils.smootherstep(phase,.08,1);
    // Grow a true 3D miniature from its centre. The fixed island, walking
    // surface and landmarks outside the display do not move during a change.
    mounted.root.scale.setScalar(scale);
    mounted.root.position.z=end.z*(1-scale);
    const angle=T.MathUtils.smootherstep(phase,0,.72);
    globe.rotation.set(T.MathUtils.lerp(fromPitch,toPitch,angle),T.MathUtils.lerp(fromYaw,toYaw,angle),0);
    light.visible=phase<1;
    light.material.opacity=.63*Math.sin(phase*Math.PI);
    if(phase===1)started=undefined;
  }
  function change(next,immediate=false){
    const item=Object.hasOwn(pavilions,next)?pavilions[next]:pavilions.hk;
    if(active===item){
      if(immediate)reveal(1);
      return;
    }
    const kit=sculpture('exhibit-'+item.id);
    item.build(kit);
    const nextModel=kit.finish();
    boats?.dispose();
    mounted?.dispose();
    boats=undefined;
    if(item.id==='hk'){
      const harbour=sculpture('victoria-harbour');
      victoriaHarbour(harbour);
      boats=harbour.finish();
      nextModel.root.add(boats.root);
      boats.night(dark);
    }
    mounted=nextModel;
    mounted.night(dark);
    group.add(mounted.root);
    active=item;
    mounted.root.position.y=2.21;
    started=immediate?undefined:clock;
    turn=clock;
    toPitch=(active.lat-22)*Math.PI/180;
    toYaw=-(90+active.lon)*Math.PI/180;
    fromPitch=globe.rotation.x;
    fromYaw=toYaw+T.MathUtils.euclideanModulo(globe.rotation.y-toYaw+Math.PI,circle)-Math.PI;
    pin.position.setFromSphericalCoords(2.69,(90-active.lat)*Math.PI/180,(90+active.lon)*Math.PI/180);
    reveal(immediate?1:0);
  }
  function update(seconds,night=0,still=false){
    clock=seconds;
    dark=night;
    if(started!==undefined)reveal(still||seconds<started?1:Math.min((seconds-started)/1.68,1));
    else globe.rotation.y=toYaw+(still?0:Math.max(0,seconds-turn-2)*.066);
    globe.material.emissiveIntensity=.27+.85*night;
    if(boats){
      boats.root.position.x=still?0:Math.sin((seconds-turn)*.21)*1.93;
      boats.root.position.y=still?0:Math.sin((seconds-turn)*1.21)*.028;
      boats.night(night);
    }
    base.night(night);
    mounted.night(night);
  }
  function dispose(){
    boats?.dispose();
    mounted?.dispose();
    base.dispose();
    group.remove(globe,light);
    globe.geometry.dispose();
    globe.material.dispose();
    pin.geometry.dispose();
    pin.material.dispose();
    light.geometry.dispose();
    light.material.dispose();
  }
  change(id,true);
  update(0);
  return {group,globe,change,update,dispose};
}
