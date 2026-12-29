import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {groundById} from './islands.js';
import {scooterReserve} from './scooter-reserve.js';
import {serviceState} from './service-clock.js';

const white='#fffae9',red='#c44731',navy='#213949',mint='#20877d',glass='#376377',silver='#accac9';
const paint=new T.MeshStandardMaterial({roughness:.57});
// HDR values are limited to the powered lenses; no point lights.
paint.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    totalEmissiveRadiance += diffuseColor.rgb * smoothstep(1.,1.8,diffuseColor.r);
  `);
};
const shapes=[new T.BoxGeometry(),new RoundedBoxGeometry(1,1,1,1,.16),new T.SphereGeometry(.5,12,10),new T.CylinderGeometry(.5,.5,1,16)];
const smooth=T.MathUtils.smoothstep;
export function reception(time) {
  const back=smooth(time,2,11)-smooth(time,55,64);
  const gate=smooth(time,12,14)-smooth(time,52,54);
  const handover=smooth(time,15,26)-smooth(time,39,50);
  return {back,gate,handover};
}

// A dedicated short bay on the east side of the hospital. Keep both the
// pedestrian loop and the ramp mouths clear through the entire cycle.
export function ambulanceBay(){
  const group=new T.Group();
  const island=groundById.get('care-island');
  const lane=scooterReserve(island.id);
  group.position.set(island.x+lane.local[0],1.658,island.z);
  group.name='hospital-arrival';
  group.userData.place='hospital';
  const parts=shapes.map(()=>[]);
  function add(shape,color,x,y,z,w,h,d,pitch=0,roll=0){
    const part={x,y,z,w,h,d,pitch,roll,color};
    parts[shape].push(part);
    return part;
  }
  for(const x of [-.68,.68])add(0,white,x,.006,-2.75,.043,.012,5.06);
  for(let i=0;i<4;i++)add(0,'#f2bd45',-.45+i*.30,.007,-.36,.175,.012,.11);
  const truck=[].concat(
    add(1,white,0,.61,.17,1.02,.99,1.34),
    add(1,white,0,.438,-.638,.991,.583,.785),
    add(1,glass,0,.741,-.601,.91,.417,.63,.21),
    add(1,white,0,.952,-.52,.99,.089,.68),
    add(0,navy,0,.209,-1.037,.951,.092,.094),
    add(0,red,0,1.059,-.68,.777,.139,.155),
    add(0,'#f8cb56',0,1.076,-.69,.41,.135,.16),
    add(0,navy,0,.604,.849,.802,.807,.035)
  );
  const heads=[],tails=[],beacons=[],reverse=[];
  for(const s of [-1,1]){
    heads.push(add(0,white,s*.338,.446,-1.037,.226,.108,.037));
    tails.push(add(0,red,s*.452,.419,.846,.061,.194,.04));
    reverse.push(add(0,white,s*.452,.548,.846,.061,.044,.04));
    beacons.push(add(0,red,s*.285,1.064,-.68,.186,.14,.168));
    truck.push(add(0,red,s*.515,.439,.163,.024,.115,1.319),
      add(0,red,s*.516,.791,.093,.018,.353,.114),
      add(0,red,s*.518,.791,.093,.023,.117,.359),
      add(0,glass,s*.512,.788,.588,.037,.282,.321),
      heads.at(-1),tails.at(-1),beacons.at(-1),reverse.at(-1));
    for(const axle of [-.634,.55])truck.push(add(3,navy,s*.473,.191,axle,.381,.116,.381,0,Math.PI/2),
      add(3,silver,s*.536,.191,axle,.202,.035,.202,0,Math.PI/2));
  }
  const hatch=add(1,white,0,0,0,.823,.8,.048);
  const pane=add(0,glass,0,0,0,.704,.28,.056);
  const cot=[add(1,mint,0,.43,0,.486,.118,.926),add(1,white,0,.522,0,.462,.091,.904),add(1,'#c9dcd7',0,.603,-.297,.37,.098,.213)];
  for(const x of [-.19,.19]){
    cot.push(add(0,silver,x,.553,0,.031,.142,.975));
    for(const s of [-1,1])cot.push(add(0,navy,x,.228,0,.032,.494,.034,s*.76),
      add(3,navy,x,.066,s*.223,.123,.055,.123,0,Math.PI/2));
  }
  const staff=[add(1,mint,0,.532,0,.314,.377,.213),add(2,'#c3825a',0,.837,0,.307,.342,.32),
    add(2,navy,0,.911,.034,.327,.24,.324),add(1,white,0,.773,-.11,.278,.121,.107),
    add(0,white,0,.638,.106,.268,.039,.018)];
  const legs=[];
  for(const s of [-1,1]){
    staff.push(add(0,mint,s*.156,.605,-.107,.088,.097,.303,.35),add(2,white,s*.157,.56,-.269,.105,.111,.122));
    legs.push(add(1,navy,s*.086,.202,0,.106,.372,.128),add(1,navy,s*.086,.049,-.024,.12,.082,.189));
  }
  const base=new Map(parts.flat().map(p=>[p,p.z]));
  const move=(list,z)=>{for(const p of list)p.z=base.get(p)+z;};
  const tmp=new T.Object3D();
  const batches=parts.map((list,i)=>{
    const batch=new T.InstancedMesh(shapes[i],paint,list.length);
    batch.boundingSphere=new T.Sphere(new T.Vector3(0,.65,-2.8),3.6);
    batch.castShadow=batch.receiveShadow=true;
    list.forEach((p,j)=>batch.setColorAt(j,new T.Color(p.color)));
    group.add(batch);
    return batch;
  });
  const head=new T.Color(1.86,1.61,1.02),off=new T.Color('#bdc4bb');
  const tail=new T.Color(red),stop=new T.Color(2,.09,.035);
  const light=(part,color)=>batches[0].setColorAt(parts[0].indexOf(part),color);
  let last,previous;
  function update(seconds,reduced,night=false){
    const state=serviceState('hospital',0,seconds*1000);
    const t=(seconds*1000-state.startsAt)/1000+state.offset;
    const {back,gate,handover}=reception(t);
    // The ambulance reverses into the covered bay, brakes before
    // handover and returns nose-first to its own stand-by position.
    const backing=t>=2 && t<11;
    const dispatch=backing || t>=55 && t<64;
    const braking=t>=9 && t<12 || t>=62 && t<65;
    const pulse=!dispatch?0:reduced?3:1+Math.floor(t/.45)%2;
    const lights=pulse+4*backing+8*braking+16*night;
    if(previous!==lights) {
      previous=lights;
      for(let i=0;i<2;i++) {
        light(heads[i],night?head:off);
        light(tails[i],braking?stop:tail);
        light(reverse[i],backing?head:off);
        light(beacons[i],pulse&(1<<i)?stop:tail);
      }
      batches[0].instanceColor.needsUpdate=true;
    }
    const key=back+gate*3+handover*8;
    if(last===key)return;
    last=key;
    const bus=-4.39+back*1.37;
    move(truck,bus);
    const angle=-gate*1.61;
    for(const item of [hatch,pane]){
      const len=item===pane?.284:.4;
      item.pitch=angle;
      item.z=bus+.894-Math.sin(angle)*len;
      item.y=1.037-Math.cos(angle)*len;
    }
    const bed=-1.57+handover*.768;
    move(cot,bed);
    move(staff,bed+.745);
    const stride=reduced?0:.33*Math.sin(handover*4*Math.PI);
    legs.forEach((leg,i)=>{
      const r=i<2?stride:-stride;
      leg.z=bed+.745+base.get(leg)-Math.sin(r)*(i%2?.35:.175);
      leg.pitch=i%2?0:r;
    });
    parts.forEach((list,i)=>{
      const batch=batches[i];
      list.forEach(({x,y,z,w,h,d,pitch,roll},j)=>{
        tmp.position.set(x,y,z);tmp.rotation.set(pitch,0,roll);tmp.scale.set(w,h,d);
        tmp.updateMatrix();batch.setMatrixAt(j,tmp.matrix);
      });
      batch.instanceMatrix.needsUpdate=true;
    });
  }
  update(0,true);
  return {group,update};
}
