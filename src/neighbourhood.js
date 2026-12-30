import { MathUtils, Vector3 } from 'three';
import { residentDay } from './travel-schedule.js';
import { residents } from './citizens.js';
import { groundById } from './islands.js';
import { boardwalk, deckApproaches, deckLevel } from './waterfront.js';
import { walkLoop, footPath, pathDistance, walkPosition, residencePosition } from './routes.js';
import { roomDirection } from './resident-home.js';

const clamp = t=>Math.max(0,Math.min(1,t));
const pairs = residents.flatMap((host,i)=>{
  const friend = residents[i+1];
  return friend?.home===host.home && friend.floor===host.floor &&
    (host.shop || host.room===4 || host.room===1 || host.room===2 && host.floor!==2) ? [[host,friend]] : [];
});
const routes = new Map();
function lane(host) {
  if (!routes.has(host.home)) {
    const path = footPath(host.home,'village-store');
    routes.set(host.home,{path,length:pathDistance(path)});
  }
  return routes.get(host.home);
}

// The housing quay is reached from the existing eastern promenade.
// Use the guest's nearer seat first on the way home, keeping the aisle open.
const waterfrontTrips = new Map();
function readingTrip(guest) {
  if (waterfrontTrips.has(guest)) return waterfrontTrips.get(guest);
  const g=groundById.get('housing-services-island');
  const deck=boardwalk(g);
  const [entry,shore]=deckApproaches(g,walkLoop(g.id).map(p=>[p.x-g.x,p.z-g.z]))[1];
  const path=footPath('villa-east',g.id+':2').slice(0,-1);
  const world=([x,z],y=deckLevel)=>new Vector3(g.x+x,y,g.z+z);
  path.push(world(entry,1.7),world(shore),world(deck.at(.58,1.10)));
  const seat=guest ? .106 : -.106;
  for(let i=1;i<=6;i++)path.push(world(deck.at(.58+(seat-.58)*i/6,1.10)));
  path.push(world(deck.at(seat,.28)));
  const [u,v]=deck.at(seat);
  const trip={path,length:pathDistance(path),angle:Math.atan2(u,v)};
  waterfrontTrips.set(guest,trip);
  return trip;
}

// Follow the existing public walk from the west flats. Leave in single
// file, then the first person waits for their friend on the wider pavement.
// Use the same lanes on return so nobody cuts across at the turn.
let westWalk;
const strollDuration=31;
function walkWest(distance,guest,point) {
  if(!westWalk){
    const path=footPath('villa','housing-services-island:9');
    const tangent=path.at(-1).clone().sub(path.at(-2)).normalize();
    westWalk={path,length:pathDistance(path),tangent};
  }
  const {path,length,tangent}=westWalk;
  walkPosition(path,distance/length,point);
  const lane=(guest?-.44:.44)*MathUtils.smoothstep(distance,1.46,3.35);
  point.x+=lane*tangent.z;
  point.z-=lane*tangent.x;
  return point;
}

function stroll(host,friend,guest,elapsed) {
  const t=Math.min(elapsed,strollDuration-elapsed);
  const start=guest?1.28:0, step=Math.max(0,t-start), indoors=step<6.8;
  const distance=Math.min(6.18,Math.max(0,step-6.8)
    -(guest?0:1.28*MathUtils.smoothstep(step,10,13)));
  const point=new Vector3(),person=guest?friend:host;
  let angle;
  if(indoors)residencePosition(person,1-step/6.8,point);
  else {
    walkWest(distance,guest,point);
    if(distance===6.18){
      const {tangent}=westWalk;
      const turn=MathUtils.smoothstep(elapsed,14.3,15.12)+MathUtils.smoothstep(elapsed,15.97,16.7);
      angle=Math.atan2(tangent.x,tangent.z)+(guest?1:-1)*Math.PI*.5*turn;
    }
  }
  return {host,partner:guest?host:friend,guest,point,elapsed,stroll:true,distance,
    handFree:!person.usesWheelchair,label:'和鄰居散步',action:'walk',sit:0,angle,location:indoors?person.id:null,
    x:0,z:.21+2.59*clamp(step/6.8)};
}

export function strollCompanion(walk,point){
  return walkWest(Math.max(0,walk.distance-.72),walk.guest,point);
}

// Only share time that both neighbours already have off. The return to their
// own suites meets the next ordinary activity at the central aisle.
export function meetings(states,now,rain) {
  const active = new Map();
  for (const [host,friend] of pairs) {
    const a=states.get(host.id), b=states.get(friend.id);
    if (a?.phase!=='sleep' || b?.phase!=='sleep' || b.startsAt>=a.startsAt) continue;
    // Rooms 1–2 and 2–3 share a neighbour. Use that neighbour's own
    // break as the booking key, even across a city-day boundary.
    if (!host.shop && host.room<=2 && host.floor!==2) {
      const shared=host.room===1 ? b : a;
      if (Math.floor(shared.startsAt/residentDay)%2!==host.room-1) continue;
    }
    const time=(now-a.startsAt)/1000;
    const overlap=(Math.min(a.endsAt,b.endsAt)-a.startsAt)/1000;
    if (overlap<39 || time<0 || time>=overlap) continue;
    const village=!!host.shop;
    const shore=host.room===4 && host.home==='villa-east' && overlap>=78 && !host.usesWheelchair && !friend.usesWheelchair;
    // The west outing fits entirely inside the same small break as the
    // mountain shuttle. Its booking takes precedence on excursion days.
    const west=host.home==='villa' && host.room===4 && overlap>=24+strollDuration+2;
    const end=shore ? 76 : west ? 24+strollDuration : village ? 46.64 : 24;
    if (time>=end || overlap<end+2) continue;
    const outside=village && time>=24;
    const game=(Math.floor(a.startsAt/480000)+Number(host.id.slice(-2)))%3===0;
    for (const person of [host,friend]) {
      const guest=person===friend;
      const partner=guest?host:friend;
      if (west && time>=24) {
        active.set(person.id,stroll(host,friend,guest,time-24));
        continue;
      }
      if (shore && time>=24) {
        const elapsed=time-24, trip=readingTrip(guest);
        const t=Math.max(0,Math.min(elapsed,end-time)-(guest?1.08:0));
        const point=new Vector3(), indoors=t<2.93;
        const progress=(t-2.93)*.985/trip.length;
        if (indoors) residencePosition(person,1-t/2.93,point);
        else walkPosition(trip.path,progress,point);
        const seated=progress>=1, shelter=(1-progress)*trip.length<=.62;
        active.set(person.id,{host,partner,guest,point,shore:true,elapsed,shelter,progress,
          location:indoors?person.id:null,action:seated?'read':'walk',sit:1,
          label:seated ? (rain?'在海堤雨棚下閱讀':'在海邊長椅看書') : '和鄰居沿海堤散步',angle:seated?trip.angle:undefined,
          x:0,z:.21+2.59*clamp(t/2.93)});
        continue;
      }
      if (!outside) {
        if (guest && time<7.19) continue;
        // The visitor slides into the far chair before the host takes the near seat.
        const enter=guest?7.19:7,leave=guest?20:17;
        const t=clamp(Math.min((time-enter)/(guest?3.6:5),(24-time)/(24-leave)));
        const seat=guest?2.583:1.726;
        const x=guest?seat*t:seat*clamp((t-.55)/.45);
        const z=guest?2.72-.35*t:.21+2.16*clamp(t/.55);
        // Let each neighbour settle their weight independently. Their arrival
        // times and the central aisle are unchanged.
        const sit=MathUtils.smoothstep(t,.88,1);
        const seated=sit>0;
        active.set(person.id,{host,partner,guest,location:host.id,elapsed:time,
          label:guest?'到鄰居家用餐':time<7?'準備招待鄰居':'招待鄰居',x,z,action:seated?'meal':'walk',
          angle:seated?Math.PI:undefined,sit,gesture:sit*(.5+.5*Math.sin(time*2.28+(guest?Math.PI:0)))});
        continue;
      }
      const offset=guest?1.38:0;
      const remaining=end-time;
      const elapsed=time-24;
      const t=Math.max(0,Math.min(elapsed-offset,remaining-offset));
      const {path,length}=lane(host);
      const shelter=rain;
      const reach = shelter ? (guest ? 0 : .46) : game ? (guest ? .88 : 3.03) : (guest ? 3.63 : 4.82);
      const dist=Math.min(reach,Math.max(0,t-3.6)*.84);
      const point=new Vector3();
      if (t<3.6) residencePosition(person,.89*(1-t/3.6),point);
      else walkPosition(path,dist/length,point);
      const playing=game&&!shelter && elapsed>8 && remaining>8;
      const atDoor=t<3.6;
      if (shelter && guest && !atDoor) point.z-=.41*clamp((t-3.6)/.6);
      active.set(person.id,{host,partner,guest,point,playing,elapsed,location:atDoor?person.id:null,
        label:shelter?'在屋簷下避雨':playing?'和鄰居傳球':'和鄰居散步',action:'walk',
        x:0,z:.21+2.59*clamp(t/3.6)});
    }
  }
  return active;
}

// A companion stays in the aisle when its owner turns around to sit down.
// Refer to the path, not the owner's facing, to avoid jumping behind the seat.
export function shoreCompanion(meeting,point) {
  const trip=readingTrip(meeting.guest);
  return walkPosition(trip.path, Math.min(1,meeting.progress)-.70/trip.length,point);
}

export function visitPosition(meeting,view,point,visitor) {
  if (!meeting.location || view?.occupant?.id!==meeting.location) return false;
  if(view.suite?.visit)return view.suite.visit(meeting,view,point,visitor);
  point.set(view.x+meeting.x*roomDirection(view.occupant),view.y,view.z+meeting.z);
  return true;
}
