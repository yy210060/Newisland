import {Group,Vector3} from 'three';
import {cycle,pulse,blend} from './activity-clock.js';
import {turnResident} from './resident-manner.js';
import {handsets} from './handset.js';
import {lap,dwell} from './rail-data.js';
import {passingSpace} from './foot-traffic.js';
import {advanceGait} from './walking-animation.js';
import {makeCozyPeople} from './cozy-people.js';
import {createUmbrellas} from './rain-gear.js';
import {rollWheelchair} from './wheelchair-art.js';
import {extraWestRiders,westPassengers,westPassengerSchedule,westPassengerPosition,outsideBay} from './west-bay-passengers.js';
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

// Use the scheduled wait rather than a looping idle clip. The final greeting
// finishes before the first step, and hands stay free through the doorway.
export function busGesture(rider,post,step,departure,time,reduced){
  const g=rider.gesture??={};
  g.wave=g.lift=g.phone=g.watch=g.reach=g.pitch=g.yaw=g.crouch=g.lean=0;
  if(reduced || time==null)return;
  const shuttle=post?.bus!=null;
  const start=shuttle?post.waitAt:step.start;
  const end=shuttle?post.boardAt:step.end;
  if((shuttle||step.type==='wait') && time>=start && time<end){
    const remaining=end-time, elapsed=time-start;
    const read=pulse(elapsed,.3,Math.min(4.1,end-start-1.55),.48);
    const check=pulse(remaining,.1,1.43,.43)*blend(elapsed,.07,.42);
    const display=pulse(elapsed,4.85,Math.min(7.5,end-start-1.58),.5);
    g.yaw=.13*read+.38*check-.33*display;
    g.pitch=.37*read-.09*check-.29*display;
    if(rider.usesWheelchair)return;
    if(end-start>5)g.phone=read;
    else g.watch=read;
    g.reach=read;
    g.lift=check*.93;
    g.lean=.024*read;
    return;
  }
  // Dip the head slightly at the sill, returning upright on the platform.
  const boarding=shuttle?post.enterAt-time:step.type==='board'?departure-1-time:-1;
  const leaving=shuttle?time-post.exitAt:step.type==='alight'?time-step.start:-1;
  const offset=boarding>=0?boarding:leaving;
  if(offset<0 || offset>.5 || rider.usesWheelchair)return;
  const stepDown=1-blend(offset,0,.5);
  g.crouch=stepDown;
  g.pitch=.24*stepDown;
}

// A scheduled resident replaces the background passenger at that exact
// stop and departure. Do not remove the same seat on subsequent laps.
export function reservedGate(post,railTime,epoch,bookings){
  if(!post?.station || !bookings?.size)return false;
  const at=post.station.arrival+dwell;
  const depart=epoch+(Math.ceil((railTime-at)/lap)*lap+at)*1000;
  return !!(bookings.get(depart)&(1<<post.slot));
}

// Only the public approach can bend around a visitor. Once passengers
// reach their gate, their wait, lift and vehicle steps keep exact marks.
function approachTime(post,step,railTime,tripTime){
  if(post?.station){
    const elapsed=cycle(railTime-post.station.arrival-dwell,lap)+dwell-lap;
    return -8+post.slot*2.25-elapsed;
  }
  if(post)return post.waitAt-tripTime;
  return step?.type==='walk' ? step.end-railTime : 0;
}

export function makeCommuters(invalidate) {
  const group = new Group();
  group.userData.sceneryStaff = true;
  group.name = 'waiting-passengers';
  const west=westPassengerSchedule(),umbrella=createUmbrellas(group);
  const hand=new Vector3(),phones=handsets(group);
  const riders=passengers.concat(westPassengers,Array(extraWestRiders).fill({})).map((post,i)=>({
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
  function update(near, view, focus, railTime, tripTime, reduced, wet=false, residentRides, epoch, railBookings, visitor=null){
    group.visible=near;
    if(!near)return;
    aperture=view;
    target=focus;
    west.update(railTime,epoch);
    const walking=!reduced && visitor?.feet && !visitor.insideRoom && !visitor.ridingLift && !visitor.onBoard;
    riders.forEach((r,i)=>{
      const post=passengers[i];
      const plan=post?null:west.plans[i-passengers.length];
      const station=!plan||residentRides?.has(plan.busDeparture)?null:westPassengerPosition(plan,railTime,next);
      if(!post)umbrella(i,null);
      if(post ? reservedGate(post,railTime,epoch,railBookings)||west.replaces(post,railTime)||!passengerPosition(post,railTime,tripTime,next,reduced) : !station){
        r.point.y=-10000;
        return;
      }
      if(!post?.station)busGesture(r,post,station,plan?.entered!=null?plan.entered+1:plan?.busDeparture,post?tripTime:railTime,reduced);
      // Keep this local to each passenger so changing camera distance
      // cannot disturb reservations in the opposite queue.
      if(walking && next.distanceToSquared(visitor.feet)<16){
        const remaining=approachTime(post,station,railTime,tripTime);
        if(remaining>0){
          const traffic=r.traffic??=passingSpace();
          const now=railTime*1000;
          const body=contacts[i];
          body.remaining=remaining;
          traffic.begin(now,visitor,null,visitor.avatar?.usesWheelchair);
          traffic.pass(0,next,now,body);
        }
      }
      const line=post?.bus!=null && tripTime>=post.exitAt
        ?post.exit.path[2]:post?.line??station.face??station.b;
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
  const contacts=riders.map(r=>({feet:r.point,radius:r.usesWheelchair ? .36 : .29}));
  return {group,update,ready:art.ready,get contacts(){return group.visible ? contacts : null;}};
}
