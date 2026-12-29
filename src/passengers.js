import {MathUtils} from 'three';
import {stations,lap,dwell} from './rail-data.js';
import {stationGate} from './rail-geometry.js';
import {busStops,shuttleStep} from './okinawa.js';
import {shuttleTimes} from './travel-schedule.js';
import {footPath,pathDistance,walkPosition} from './routes.js';

export {boardingDoor} from './rail-geometry.js';

function stationQueue(station) {
  const {shore,landing,wait,crossing:[,line,threshold]} = stationGate(station);
  return [0,1].map(slot=>{
    // At Haven Station passengers arrive from opposite lift doors, then
    // share the same bridge junction and sloping path as the residents.
    const approach=station.island==='housing'
      ? footPath('housing:housing-services-island:'+(slot+1),'ramp-housing')
      : [shore,landing];
    return {
      station,slot,origin:approach[0],landing,approach,walk:pathDistance(approach)/1.17,
      wait:wait[slot],line,threshold
    };
  });
}

export const passengers = stations.flatMap(stationQueue);
function shuttleLanding(index,returning) {
  const [turn,forward]=busStops[index];
  const point=(d,side)=>{
    const p=shuttleStep(turn,false,d,side);
    p.y-=side < -1 ? .04 : .025;
    return p;
  };
  // The bus turns round at each terminus. Approach its right-hand step
  // in vehicle space, clearing the nose on the outbound journey.
  const wait=point(forward,-1.32), line=point(1.43,-.98);
  const bend=returning?point(-.74,-.92):point(1.43,.47);
  const threshold=returning?point(-.74,-.44):point(.74,.44);
  return {origin:point(forward+.97,-1.45),landing:point(forward+.75,-1.36),
    wait,line,threshold,path:[wait,line,bend,threshold]};
}

// Keep the same person, clothes and rig at both ends of a journey.
// Board first, then let the resident clear the step first on arrival.
for(const bus of [0,1]){
  const departure=bus?shuttleTimes.leaveShop:shuttleTimes.board;
  const arrival=bus?shuttleTimes.airport:shuttleTimes.shop;
  passengers.push({slot:0,bus,...shuttleLanding(bus,bus===1),exit:shuttleLanding(1-bus,bus===1),
    waitAt:departure-8.5,boardAt:departure-3.93,enterAt:departure-1.72,exitAt:arrival+2.3});
}

function shuttlePassenger(post,time,point,reduced) {
  if (time == null) return false;
  const {waitAt,boardAt,enterAt,exitAt,exit}=post;
  const dt=time-waitAt, elapsed=time-exitAt;
  if(dt>=-3.75 && time<enterAt){
    if(reduced)point.copy(post.wait);
    else if(dt< -2.5)point.lerpVectors(post.origin,post.landing,(dt+3.75)/1.25);
    else if(dt<0)point.lerpVectors(post.landing,post.wait,(dt+2.5)/2.5);
    else if(time<boardAt)point.copy(post.wait);
    else walkPosition(post.path,(time-boardAt)/(enterAt-boardAt),point);
  }else if(elapsed>=0 && elapsed<4.5){
    if(reduced)point.copy(exit.wait);
    else if(elapsed<2.9)walkPosition(exit.path,1-elapsed/2.9,point);
    else if(elapsed<4.1)point.lerpVectors(exit.wait,exit.landing,(elapsed-2.9)/1.2);
    else point.lerpVectors(exit.landing,exit.origin,(elapsed-4.1)/.4);
  }else return false;
  return true;
}

export function passengerPosition(post, railTime, tripTime, point, reduced) {
  if (!post.station) return shuttlePassenger(post,tripTime,point,reduced);
  // The longer approach starts more than 45 seconds before arrival.
  const elapsed = MathUtils.euclideanModulo(railTime-post.station.arrival-dwell,lap)+dwell-lap;
  const arrival = -8 + post.slot * 2.25;
  const walk = post.walk;
  const start = arrival - walk;
  const queue = .42 + post.slot * 1.28;
  if (elapsed < start || elapsed > queue+1.24 || elapsed >= dwell-.28) return false;
  if (reduced) point.copy(post.wait);
  else if (elapsed < arrival) walkPosition(post.approach,(elapsed-start)/walk,point);
  else if (elapsed < arrival+2.5) point.copy(post.landing).lerp(post.wait,(elapsed-arrival)/2.5);
  else if (elapsed < queue) point.copy(post.wait);
  else if (elapsed < queue+.83) point.copy(post.wait).lerp(post.line,(elapsed-queue)/.83);
  else point.copy(post.line).lerp(post.threshold,(elapsed-queue-.83)/.41);
  return true;
}
