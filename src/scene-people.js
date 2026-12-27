import {Group,Vector3,InstancedMesh,MeshStandardMaterial,BoxGeometry,Object3D,Color} from 'three';
import {groundById} from './islands.js';
import {elevation} from './terrain.js';
import {makeCozyPeople} from './cozy-people.js';
import {residentGesture} from './life-gestures.js';

// Local floor marks. Decorative roles never enter the resident registry,
// the navigation graph, the life service or the click targets.
export const casts = {
  'learning-island': [
    ['teacher',-1.53,-.98,.16],['pupil',-2.26,.05,2.63],['pupil',-1.42,.44,3.16],
    ['pupil',-.48,.15,-2.62],['pupil',0.81,-0.53,.36],['pupil',1.44,0.14,-2.64]
  ],
  soochow:[['reader',-3.62,2.96,.46],['student',-2.51,3.37,-1.52],['student',-3.13,4.04,2.87]],
  'care-island':[['nurse',.32,1.57,1.04],['doctor',1.42,1.95,-1.62]],
  'airport-island':[['traveller',-2.04,6.83,.53],['crew',0.4,7.99,-1.42]],
  'mall-island':[['vendor',.12,3.55,1.15],['shopper',1.1,3.82,-1.80]],
  'civic-services-island':[['police',-6.12,5.11,.55],['neighbour',-6.26,5.91,-1.97]],
  environment:[['ranger',-.75,3.45,1.28],['reader',0.72,4.03,-1.73]],
  expression:[['reporter',-1.32,4.92,1.36],['speaker',-0.17,4.99,-1.52]],
  plaza:[['reader',0.41,1.97,.57],['student',3.72,1.85,-1.65]]
};
const uniforms = {teacher:'#b45641',pupil:'#e1ebfb',reader:'#e4b868',student:'#438581',doctor:'#f2f3ee',nurse:'#5aa8ab',
  traveller:'#e88e58',crew:'#254466',vendor:'#b4573a',shopper:'#859755',police:'#314c66',neighbour:'#c69b63',ranger:'#427953',reporter:'#c69652',speaker:'#656599'};
export const extras = Object.entries(casts).flatMap(([island,roles])=>roles.map(([role,x,z,facing],i)=>({
  kind:'scenery',id:'scene-'+island+'-'+i,island,role,x,z,facing,scale:role==='pupil'?.95+i%3*.035:1.29
})));

const white='#fff7db', navy='#293e5b';
function props({role},i) {
  const pack = i%2 ? '#a54538' : '#275077';
  if (role==='pupil' || role==='student'||role==='traveller') return [
    [0,.40,-.135,.235,.28,.116,pack], [0,.360,-.198,.19,.127,.03,pack],
    [0,.423,-.214,.188,.018,.018,white], [0,.476,.12,.046,.096,.021,navy],
    ...[-1,1].map(s=>[s*.099,.504,.094,.026,.097,.033,pack])];
  if (role==='reader'||role==='teacher'||role==='reporter') return [
    [0,.364,.207,.346,.055,.194,role==='teacher'?'#356660':navy],
    [0,.385,.21,.31,.045,.16,white],[0,.41,.21,.013,.006,.16,'#ae9f87']];
  if (role==='nurse'||role==='doctor') return [[-.064,.442,.128,.09,.102,.018,white],[-.064,.449,.142,.061,.021,.013,'#16686b'],[-.064,.449,.142,.021,.061,.013,'#16686b']];
  if(role==='crew'||role==='police'||role==='ranger')return [[0,.47,.123,.051,.119,.017,navy],[.079,.464,.127,.057,.052,.013,'#ffcb54']];
  if(role==='shopper')return [[.215,.182,.02,.119,.216,.2,'#c5965c'],[.215,.271,.021,.14,.026,.2,white]];
  return [];
}
const books = new Set(['teacher','reader','reporter']);
export function makeScenePeople(invalidate) {
  const group = new Group();
  group.name='local-scene-people';
  group.userData.sceneryStaff=true;
  const appearance = extras.map(({role},i)=>({index:(i*5+2)%16,shirt:uniforms[role],skin:['#ce9766','#f2c59c','#ad775a','#ebba91'][i%4],
    hair:['#392925','#572e24','#272529','#704331'][i%4]}));
  const art=makeCozyPeople(group,extras,appearance,invalidate);
  const positions=new Map();
  const states=extras.map((actor,i)=>{
    const {x,z,island,facing,role}=actor, ground=groundById.get(island);
    const point=new Vector3(ground.x+x,elevation(x,z,ground),ground.z+z);
    positions.set(actor.id,point);
    return {point,angle:facing,phase:0,motion:0, props:props(actor,i),home:books.has(role)?{action:'read'}:null};
  });
  const items=new InstancedMesh(new BoxGeometry(),new MeshStandardMaterial({roughness:.82}),
    states.reduce((count,state)=>count+state.props.length,0));
  items.count=0;
  items.frustumCulled=false;
  group.add(items);
  const transform=new Object3D(), tint=new Color();
  let aperture, center;
  const crop={intersectsSphere(sphere) {
    return sphere.center.distanceToSquared(center)<34**2 && aperture.intersectsSphere(sphere);
  }};
  function showDetails(view,focus,near) {
    const changed=group.visible!==near;
    group.visible=near;
    if(!near)return changed;
    center=focus;
    aperture=view;
    return art.show(positions,crop)||changed;
  }
  function update(time,still) {
    if(!group.visible)return;
    let n=0;
    extras.forEach((actor,i)=>{
      if(!art.active(i))return;
      const state=states[i], size=actor.scale, phase=time*.83+i*2.14;
      const gaze=still ? 0 : Math.sin(phase)*.13;
      const greet=still||state.home?null:(time+i*3.67)%19;
      const gesture=residentGesture(state,still?0:time,i,greet,null,null,false);
      gesture.yaw+=gaze;
      gesture.pitch+=state.home?.action==='read'?.21:still?0:.06*Math.sin(phase*2.35);
      state.phase=still?0:phase;
      art.pose(i,state.point,state,size,appearance[i].shirt,'walk');
      for(const [x,y,z,w,h,d,color] of state.props) {
        const a=state.angle;
        transform.position.set((x*Math.cos(a)+z*Math.sin(a))*size,y*size,(z*Math.cos(a)-x*Math.sin(a))*size).add(state.point);
        transform.rotation.set(state.home?-.24:0,a,0,'YXZ');
        transform.scale.set(w*size,h*size,d*size);
        transform.updateMatrix();
        items.setMatrixAt(n,transform.matrix);
        items.setColorAt(n++,tint.set(color));
      }
    });
    items.count=n;
    if(n)items.instanceMatrix.needsUpdate=items.instanceColor.needsUpdate=true;
  }
  return {group,ready:art.ready,showDetails,update};
}
