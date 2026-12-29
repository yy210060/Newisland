import {Group,Vector3} from 'three';
import {cycle,pulse} from './activity-clock.js';
import {turnResident} from './resident-manner.js';
import {handsets} from './handset.js';
import {lap} from './rail-data.js';
import {advanceGait} from './walking-animation.js';
import {makeCozyPeople} from './cozy-people.js';
import {createUmbrellas} from './rain-gear.js';
import {rollWheelchair} from './wheelchair-art.js';
import {westPassengers,westPassengerSchedule,westPassengerPosition,outsideBay} from './west-bay-passengers.js';
import {passengers,passengerPosition} from './passengers.js';

// Read the overhead departure board, then lower the phone before the
// train arrives. Keep the actual door queue and boarding times untouched.
export function platformGesture(rider,post,railTime,reduced){
  const g=rider.gesture??={};
  g.wave=g.lift=g.phone=g.reach=g.pitch=g.yaw=0;
  if(reduced||!post?.station)return;
  const elapsed=cycle(railTime-post.station.arrival+45,lap)-45;
  const board=post.slot?pulse(elapsed,-1.52,.45,.47):pulse(elapsed,-5.2,-2.73,.58);
  g.phone=g.reach=post.slot?pulse(elapsed,-3.11,-1.51,.45):pulse(elapsed,-2.69,-.4,.57);
  g.pitch=.383*g.phone-.34*board;
  g.yaw=.151*g.phone+(post.slot ? .21 : -.21)*board;
}
export function makeCommuters(invalidate) {
  const group = new Group();
  group.userData.sceneryStaff = true;
  group.name = 'waiting-passengers';
  const west=westPassengerSchedule(),umbrella=createUmbrellas(group);
  const hand=new Vector3(),phones=handsets(group);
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
      turnResident(r,railTime,0,reset);
      r.point.copy(next);
    });
    art.show(positions,crop);
    phones.start();
    riders.forEach((r,i)=>{
      if(!art.active(i))return;
      if(passengers[i]?.station)platformGesture(r,passengers[i],railTime,reduced);
      const mode=r.usesWheelchair?'chair':r.wet?'umbrella':'walk';
      art.pose(i,r.point,r,.93,colors[i].shirt,mode,undefined,undefined,r.wet);
      if(r.wet)umbrella(i,art.grip(i,hand),r.angle,.93);
      else if(r.gesture?.phone)phones.show(art.grip(i,hand),r.angle,.93,r.gesture.phone);
    });
  }
  return {group,update,ready:art.ready};
}
