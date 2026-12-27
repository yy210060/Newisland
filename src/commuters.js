import {Group,Vector3} from 'three';
import {advanceGait} from './walking-animation.js';
import {makeCozyPeople} from './cozy-people.js';
import {passengers,passengerPosition} from './passengers.js';

export function makeCommuters(invalidate) {
  const group = new Group();
  group.userData.sceneryStaff = true;
  group.name = 'waiting-passengers';
  const riders=passengers.map((post,i)=>({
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
  function update(near, view, focus, railTime, tripTime, reduced){
    group.visible=near;
    if(!near)return;
    aperture=view;
    target=focus;
    riders.forEach((r,i)=>{
      const post=passengers[i];
      if(!passengerPosition(post,railTime,tripTime,next,reduced)){
        r.point.y=-10000;
        return;
      }
      if(reduced || r.point.y<0 || r.point.distanceToSquared(next)>1) {
        r.angle=Math.atan2(post.line.x-next.x,post.line.z-next.z);
        r.motion=r.phase=0;
      } else {
        advanceGait(r,r.point,next,.54);
        if(r.motion<.06) {
          const a=Math.atan2(post.line.x-next.x,post.line.z-next.z)-r.angle;
          r.angle+=Math.atan2(Math.sin(a),Math.cos(a))*.17;
        }
      }
      r.point.copy(next);
    });
    art.show(positions,crop);
    riders.forEach((r,i)=>{
      if(art.active(i))art.pose(i,r.point,r,.93,colors[i].shirt,'walk');
    });
  }
  return {group,update,ready:art.ready};
}
