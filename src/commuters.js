import {Group,Vector3} from 'three';
import {advanceGait} from './walking-animation.js';
import {makeCozyPeople} from './cozy-people.js';
import {createUmbrellas} from './rain-gear.js';
import {rollWheelchair} from './wheelchair-art.js';
import {westPassengers,westPassengerSchedule,westPassengerPosition,outsideBay} from './west-bay-passengers.js';
import {passengers,passengerPosition} from './passengers.js';

export function makeCommuters(invalidate) {
  const group = new Group();
  group.userData.sceneryStaff = true;
  group.name = 'waiting-passengers';
  const west=westPassengerSchedule(),umbrella=createUmbrellas(group);
  const hand=new Vector3();
  const riders=passengers.concat(westPassengers).map((post,i)=>({
    usesWheelchair:Boolean(post.usesWheelchair),
    id:'commuter-'+i,kind:'scenery',point:new Vector3(0,-10000,0),
    angle:0,motion:0,phase:0
  }));
  const positions = new Map(riders.map(r=>[r.id,r.point]));
  const colors=riders.map((_,i)=>({
    skin:['#d39c79','#b47b50','#efcaaa'][i%3],hair:['#3a2326','#462d21','#201e24'][i%3],
    shirt:['#4c8795','#e4ae61','#a9604e','#69795e'][i%4]
  }));
  const art = makeCozyPeople(group,riders,colors,invalidate);
  const next=new Vector3();
  let aperture, target;
  const crop={intersectsSphere(sphere) {
    const {center}=sphere;
    return center.y>0 && center.distanceToSquared(target)<34**2 &&
      aperture.intersectsSphere(sphere);
  }};
  function update(near, view, focus, railTime, tripTime, reduced, wet=false, residentRides){
    group.visible=near;
    if(!near)return;
    aperture=view;
    target=focus;
    west.update(railTime);
    riders.forEach((r,i)=>{
      const post=passengers[i];
      const plan=post?null:west.plans[i-passengers.length];
      const station=!plan||residentRides?.has(plan.busDeparture)?null:westPassengerPosition(plan,railTime,next);
      if(!post)umbrella(i,null);
      if(post ? west.replaces(post,railTime)||!passengerPosition(post,railTime,tripTime,next,reduced) : !station){
        r.point.y=-10000;
        return;
      }
      const line=post?.line??station.face??station.b;
      const reset=reduced || r.point.y<0 || r.point.distanceToSquared(next)>1;
      r.wet=Boolean(wet && station && outsideBay(station,next));
      if(r.usesWheelchair)rollWheelchair(r,Math.hypot(r.point.x-next.x,r.point.z-next.z),next.y-r.point.y,!reset);
      if(reset) {
        r.angle=Math.atan2(line.x-next.x,line.z-next.z);
        r.motion=r.phase=0;
      } else {
        advanceGait(r,r.point,next,.54);
        if(r.motion<.06) {
          const a=Math.atan2(line.x-next.x,line.z-next.z)-r.angle;
          r.angle+=Math.atan2(Math.sin(a),Math.cos(a))*.17;
        }
      }
      r.point.copy(next);
    });
    art.show(positions,crop);
    riders.forEach((r,i)=>{
      if(!art.active(i))return;
      const mode=r.usesWheelchair?'chair':r.wet?'umbrella':'walk';
      art.pose(i,r.point,r,.93,colors[i].shirt,mode,undefined,undefined,r.wet);
      if(r.wet)umbrella(i,art.grip(i,hand),r.angle,.93);
    });
  }
  return {group,update,ready:art.ready};
}
