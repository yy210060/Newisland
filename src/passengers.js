import {MathUtils,Vector3} from 'three';
import {stations,lap,dwell} from './rail-data.js';
import {stationAccess} from './rail-geometry.js';
import {busStops,shuttleStep} from './okinawa.js';
import {shuttleTimes} from './travel-schedule.js';

// Local +x points landward on both shores. Use the actual door pair and
// station clock instead of placing people on a second, approximate rail path.
export function boardingDoor(z) {
  return z + (z < 0 ? .68 : -.68);
}

function stationQueue(station) {
  const {platform,position,forward,shore,landing} = stationAccess(station);
  const right = new Vector3(forward.z,0,-forward.x).normalize();
  const sign = Math.sign(right.dot(shore.clone().sub(platform))) || 1;
  const along = forward.clone().multiplyScalar(sign);
  right.multiplyScalar(sign);
  const door = boardingDoor(position.clone().sub(platform).dot(along));
  const at = (x,z) => platform.clone().addScaledVector(right,x).addScaledVector(along,z);
  return [0,1].map(slot=>({
    station,slot,origin:shore, landing, wait:at(-.32,slot ? 1.12 : -1.12),
    line:at(-.58,door), threshold:at(-1.04,door)
  }));
}

export const passengers = stations.flatMap(stationQueue);
for (const [i,[turn,forward]] of busStops.entries()) {
  const point=(d,side)=>{
    const p = shuttleStep(turn,false,d,side);
    p.y -= side < -1 ? .04 : .025;
    return p;
  };
  passengers.push({slot:0,bus:i, origin:point(forward+.97,-1.45), landing:point(forward+.75,-1.36),
    wait:point(forward,-1.32),line:point(1.22,-.98),threshold:point(.76,-.48)});
}

export function passengerPosition(post, railTime, tripTime, point, reduced) {
  let wait, elapsed;
  if (post.station) {
    elapsed = MathUtils.euclideanModulo(railTime-post.station.arrival+45,lap)-45;
    wait = dwell;
  } else {
    if (tripTime == null) return false;
    elapsed = tripTime - (post.bus ? shuttleTimes.leaveShop : shuttleTimes.board) + 3;
    wait = 3;
  }
  const arrival = -8 + post.slot * 2.25;
  const walk = post.station ? post.origin.distanceTo(post.landing) / 1.17 : 1.25;
  const start = arrival - walk;
  const queue = .42 + post.slot * 1.28;
  if (elapsed < start || elapsed > queue+1.24 || elapsed >= wait-.28) return false;
  if (reduced) point.copy(post.wait);
  else if (elapsed < arrival) point.copy(post.origin).lerp(post.landing,(elapsed-start)/walk);
  else if (elapsed < arrival+2.5) point.copy(post.landing).lerp(post.wait,(elapsed-arrival)/2.5);
  else if (elapsed < queue) point.copy(post.wait);
  else if (elapsed < queue+.83) point.copy(post.wait).lerp(post.line,(elapsed-queue)/.83);
  else point.copy(post.line).lerp(post.threshold,(elapsed-queue-.83)/.41);
  return true;
}
