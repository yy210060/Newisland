import {recordRail} from './rail-footprints.js';
import * as T from 'three';
import {stationAccess, stationFeeder, stationFeederHalf} from './rail-geometry.js';
import {stations} from './rail-data.js';
import {nightBatch} from './night-lighting.js';
import {bridgeRibbon} from './bridge-deck.js';
import {bayShift, shelterWalkWidth} from './west-bay.js';
import {westLiftY} from './west-bay-passengers.js';

const navy='#214759',teal='#358a83',ivory='#f3ead4',amber='#dfa451';
const metal=new T.MeshStandardMaterial({roughness:.5,metalness:.18});
const clear=new T.MeshStandardMaterial({color:'#a5e6ea',transparent:true,opacity:.27,depthWrite:false,side:T.DoubleSide});
const unit=new T.BoxGeometry(),disc=new T.CylinderGeometry(1,1,1,32);
const point=(x,z,y=4.6)=>new T.Vector3(x,y,z);
const {landing,shore}=stationAccess(stations.find(s=>s.island==='children'));
// Build the concourse in the hall's original local design frame, ending
// the gangway on the new station ramp at the same offset as its passengers.
shore.sub(bayShift);
landing.sub(bayShift);
const eastX=landing.x+2.1;
const angle=Math.atan2(2.8,2.5);
const liftsLocal=[
  {x:-55.8,z:29.5,bottom:1.65,lowDoor:Math.PI,highDoor:angle},
  {x:eastX,z:32,bottom:landing.y,lowDoor:0,highDoor:-Math.PI/2}
];

export const bayLifts=liftsLocal.map(l=>({...l,x:l.x+bayShift.x,z:l.z+bayShift.z}));

function fixtures(parent){
  const parts=new Map(), temp=new T.Object3D();
  function piece(x,y,z,w,h,d,paint,angle=0,key='metal'){
    if(!parts.has(key))parts.set(key,[]);
    temp.position.set(x,y,z);
    temp.scale.set(w,h,d);
    temp.rotation.y=angle;
    temp.updateMatrix();
    parts.get(key).push([temp.matrix.clone(),paint]);
  }
  function finish(){
    for(const [key,shapes] of parts){
      const mesh=new T.InstancedMesh(key==='disc'?disc:unit,key==='glass'?clear:metal,shapes.length);
      shapes.forEach(([m,c],i)=>{
        mesh.setMatrixAt(i,m);
        mesh.setColorAt(i,new T.Color(c));
      });
      mesh.receiveShadow=key!=='glass';
      mesh.castShadow=key==='disc';
      parent.add(mesh);
    }
  }
  return {piece,finish};
}

function tower(group,{x,z,bottom,lowDoor,highDoor},index,frame,lights){
  const y=4.6,top=y+1.84;
  const at=(height,r,h,c)=>frame(x,height,z,r,h,r,c,0,'disc');
  if(index) at(bottom/2-.22,1.02,bottom+.42,navy);
  at(bottom-.12,1.12,.21,teal);
  at(top,1.23,.15,navy);
  at(top+.1,1.13,.065,amber);
  at(top+.16,.94,.09,ivory);
  at(top+.24,.65,.085,teal);
  // Open at the lower and upper landing. The remaining facets are glazed.
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8;
    const front=door=>Math.cos(a-door)>.63;
    const wx=x+1.04*Math.sin(a),wz=z+1.04*Math.cos(a);
    if(!front(lowDoor)&&!front(highDoor)){
      frame(wx,(top+bottom)/2,wz,.063,top-bottom,.082,navy,a);
      frame(wx,(top+bottom)/2,wz,.385,top-bottom,.025,ivory,a,'glass');
    }
    if(i%4===0&&!front(lowDoor)&&!front(highDoor)){
      lights.push({x:x+1.09*Math.sin(a),y:(top+bottom)/2,z:z+1.09*Math.cos(a),w:.038,h:top-bottom-.21,d:.032,angle:a,paint:'#ffd987'});
    }
    if(i%2===0)lights.push({x:wx,y:top-.105,z:wz,w:.28,h:.05,d:.084,angle:a});
  }
  const cabin=new T.Group(), car=fixtures(cabin);
  cabin.name='west-bay-lift-'+index; cabin.position.set(x,bottom,z);
  car.piece(0,-.027,0,.95,.08,.95,ivory,0,'disc');
  car.piece(0,1.69,0,.97,.09,.97,teal,0,'disc');
  car.piece(0,1.74,0,.9,.035,.9,amber,0,'disc');
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    if(Math.cos(a-lowDoor)>.66||Math.cos(a-highDoor)>.66)continue;
    const dx=.91*Math.sin(a),dz=.91*Math.cos(a);
    car.piece(dx,.86,dz,.046,1.72,.048,teal,a);
    car.piece(dx,.58,dz,.46,.055,.07,amber,a);
  }
  car.finish();
  group.add(cabin);
  const gates=[];
  for(const [height,dir] of [[bottom,lowDoor],[y,highDoor]]){
    // Each floor's open doorway faces its own approach.
    const rim=a=>[x+.966*Math.sin(a),height+.58,z+.966*Math.cos(a)];
    // The two jambs meet the ends of the curved guard. Leave the
    // widened approach open through a 112.5 degree sector.
    for (let i=5;i<27;i++) recordRail(group,rim(dir+i*Math.PI/16),rim(dir+(i+1)*Math.PI/16),.075);
    const sin=Math.sin(dir),cos=Math.cos(dir);
    const px=x+sin*.82,pz=z+cos*.82;
    for(const side of [-1,1]){
      const dx=side*.807*cos,dz=-side*.807*sin;
      frame(px+dx,height+.83,pz+dz,.087,1.66,.115,navy,dir);
      frame(px+dx,height+.61,pz+dz,.105,.18,.146,amber,dir);
    }
    frame(px,height+1.68,pz,1.71,.11,.17,ivory,dir);
    lights.push({x:px,y:height+1.609,z:pz,w:1.58,h:.035,d:.122,angle:dir});
    gates.push({height,dir,px,pz,sin,cos});
  }
  const panels=new T.InstancedMesh(unit,clear,4);
  panels.name='lift-screens-'+index;
  panels.boundingSphere=new T.Sphere(point(x,z,(top+bottom)/2),3.3);
  const m=new T.Object3D();
  group.add(panels);
  const centre=bayLifts[index];
  let previous;
  return (time,feet)=>{
    // Bring the car to the doorway before crossing the fixed threshold.
    // Override only this shaft. The other car keeps its passenger clock.
    const riding=feet && feet.y>=bottom-.08 && feet.y<=y+.08 &&
      Math.hypot(feet.x-centre.x,feet.z-centre.z)<1.30;
    const level=riding ? T.MathUtils.clamp(feet.y,bottom,y) : westLiftY(time,bottom);
    if(previous===level)return;
    previous=level;
    cabin.position.y=level;
    let n=0;
    for(const {height,dir,px,pz,sin,cos} of gates){
      const closed=T.MathUtils.smoothstep(Math.abs(level-height),0,.4);
      for(const side of [-1,1]){
        const offset=side*(.747-.368*closed);
        m.position.set(px+offset*cos,height+.78,pz-offset*sin);
        m.rotation.y=dir;
        m.scale.set(.04+.71*closed,1.54,.045);
        m.updateMatrix();
        panels.setMatrixAt(n++,m.matrix);
      }
    }
    panels.instanceMatrix.needsUpdate=true;
  };
}

export function westTransfer(){
  const group=new T.Group();
  group.name='west-bay-transfer';
  group.position.copy(bayShift);
  const {piece,finish}=fixtures(group),lights=[];
  // A continuous tactile route links both entrances, the boarding line
  // and the lift. Recessed joints keep the paving out of the bus lane.
  const guide=(x,z,x2,z2)=>{
    const length=Math.hypot(x2-x,z2-z),n=Math.ceil((length-.32)/.29);
    const dx=(x2-x)/length,dz=(z2-z)/length;
    const step=(length-.32)/n;
    for(let i=0;i<n;i++){
      const u=.16+step*(i+.5);
      piece(x+dx*u,1.665,z+dz*u,.25,.022,step-.015,'#d99a22',Math.atan2(dx,dz));
    }
  };
  for(const [x,z,x2,z2] of [[-64,25.5,-62,25.5],[-62,25.5,-57,25.5],[-57,25.5,-55.8,25.5],
    [-55.8,25.5,-55.8,28.42],[-62,25.5,-62,25.01],[-64,25.5,-64,31],[-57,25.5,-57,19.5]]){
    guide(x,z,x2,z2);
    piece(x2,1.664,z2,.3,.024,.3,amber);
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)piece(x2+i*.085,1.68,z2+j*.085,.038,.012,.038,ivory);
  }
  piece(-64,1.664,25.5,.3,.024,.3,amber);
  for(const side of [-1,1])piece(-62+side*1.58,1.664,25.01,2.83,.023,.17,amber);
  // A low rail along the exposed water side. Leave a full lift approach.
  for(let j=0;j<9;j++){
    const z=20.24+j*1.01;
    piece(-54.64,1.94,z,.065,.58,.065,navy);
    if(j%2===0)lights.push({x:-54.64,y:2.3,z,w:.091,h:.073,d:.091});
  }
  recordRail(group,[-54.64,2.23,20.20],[-54.64,2.23,28.36],.065);
  for(const h of [1.89,2.23])piece(-54.64,h,24.28,.08,.067,8.16,h>2?amber:navy);
  const lifts=liftsLocal.map((lift,i)=>tower(group,lift,i,piece,lights));
  const start=point(-55.8+.8*Math.sin(angle),29.5+.8*Math.cos(angle));
  const end=point(eastX-.81,32);
  const upper=[start,point(-53,32),end];
  const addDeck=(path,w,paint,name)=>{
    const deck=new T.Mesh(bridgeRibbon(path,w,[],{thickness:.205,underside:true}),new T.MeshStandardMaterial({color:paint,roughness:.71}));
    deck.name=name;
    deck.castShadow=deck.receiveShadow=true;
    group.add(deck);
  };
  const offsetWidth=shelterWalkWidth/2-.044;
  addDeck(upper,shelterWalkWidth,'#efdfc3','west-bay-overpass');
  const l=stationFeeder(shore,landing,-stationFeederHalf),r=stationFeeder(shore,landing,stationFeederHalf);
  const lower=point(eastX,32.82,landing.y);
  const deck=new T.BufferGeometry();
  const a=point(l.x,lower.z,lower.y), b=point(r.x,lower.z,lower.y);
  const vertices=[a,b,l,r,...[a,b,l,r].map(v=>v.clone().setY(v.y-.18))];
  deck.setFromPoints(vertices);
  deck.setIndex([0,2,1,1,2,3,4,5,6,5,7,6,0,4,2,2,4,6,1,3,5,3,7,5,0,1,5,0,5,4,2,6,7,2,7,3]);
  deck.computeVertexNormals();
  const feeder=new T.Mesh(deck,new T.MeshStandardMaterial({color:'#c9b38e',side:T.DoubleSide}));
  feeder.name='west-bay-platform-landing';
  group.add(feeder);
  for(const edge of [l,r]){
    const length=edge.z-a.z;
    recordRail(group,[edge.x,1.55,a.z],[edge.x,1.55,edge.z],.057);
    piece(edge.x,1.55,a.z+length/2,.057,.06,length,teal);
    piece(edge.x,1.37,edge.z,.055,.4,.055,navy);
  }
  // Use the same mitred cross-sections as the footway. Two rectangular
  // sheets would overlap on the inside and leave a hole on the outside.
  const canopy=new T.Mesh(bridgeRibbon(upper,shelterWalkWidth+.18,[],{rise:1.725,thickness:.044}),clear);
  canopy.name='west-bay-bridge-canopy';
  group.add(canopy);
  const bend=Math.tan((Math.PI/2-angle)/2);
  for(let i=1;i<upper.length;i++){
    const a=upper[i-1],b=upper[i],axis=b.clone().sub(a).normalize();
    const yaw=Math.atan2(axis.x,axis.z),steps=Math.ceil(a.distanceTo(b)/1.45);
    for(let j=i===1?0:1;j<=steps;j++){
      const {x,z}=a.clone().lerp(b,j/steps);
      const joint=i===1&&j===steps;
      piece(x,6.346,z,shelterWalkWidth+(joint?.33:.17),.061,.069,ivory,joint?(angle+Math.PI/2)/2:yaw);
    }
    for(const side of [-1,1]){
      const offset=new T.Vector3(axis.z,0,-axis.x).multiplyScalar(side*offsetWidth);
      const start=a.clone().add(offset),end=b.clone().add(offset);
      if(i===1)end.addScaledVector(axis,-side*offsetWidth*bend);
      else start.addScaledVector(axis,side*offsetWidth*bend);
      recordRail(group,start,end,.085,.49);
      const center=start.clone().lerp(end,.5),len=start.distanceTo(end);
      for(const [h,w,c] of [[4.49,.13,navy],[5.09,.05,amber],[6.32,.08,teal]]){
        piece(center.x,h,center.z,.085,w,len+.032,c,yaw);
      }
      lights.push({x:center.x,y:6.271,z:center.z,w:.064,h:.025,d:len-.04,angle:yaw,paint:'#fbe9b8'});
      piece(center.x,4.83,center.z,.035,.45,len,ivory,yaw,'glass');
      for(let j=i===1?0:1;j<=steps;j++){
        const {x,z}=start.clone().lerp(end,j/steps);
        piece(x,5.45,z,.048,1.72,.058,navy,yaw);
        lights.push({x,y:5.13,z,w:.07,h:.068,d:.075,paint:'#ffce87'});
      }
    }
  }
  finish();
  group.add(nightBatch(lights));
  let viewer, seconds=0;
  function sync(){for(const lift of lifts)lift(seconds,viewer);}
  return {
    group,
    update(time){seconds=time;sync();},
    // The walk frame also ticks when animation and the rail clock are paused.
    setWalkViewer(feet){
      if(!feet && !viewer)return;
      viewer=feet;
      sync();
    }
  };
}
