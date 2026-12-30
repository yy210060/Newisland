import {residentDay} from './travel-schedule.js';
import {groundById} from './islands.js';
import {mainWalks} from './scene-main-routes.js';
import {outerWalks} from './scene-outer-routes.js';

// A circuit has a duty station, a destination and possibly intermediate
// corners. Periods divide the same eight-minute day as the resident clock.
// [seconds between departures, pace in map units/s, fraction working away]
const shifts = {
  pupil:[20,.68,.38], student:[24,.75,.52], teacher:[32,.65,.42],
  reader:[40,.57,.62], guide:[24,.64,.57], traveller:[24,.76,.40],
  nurse:[20,.78,.48], doctor:[30,.67,.58], coach:[24,.77,.45],
  police:[24,.74,.42], firefighter:[30,.72,.55], crew:[24,.75,.42],
  shopper:[24,.64,.62], vendor:[30,.60,.36], reporter:[24,.72,.62],
  fisher:[240,.47,.023], lifeguard:[24,.72,.56], ranger:[30,.64,.48],
  surveyor:[30,.62,.57], gardener:[32,.59,.62], artisan:[30,.64,.52]
};
const periods = [20,24,30,32,40,48,60,80,96,120,240];
const turnTime = .84;
const fullTurn = Math.PI*2;
const smooth = t => t*t*(3-2*t);
const mod = (x,n) => (x%n+n)%n;
const turn = (from,to,t) => from+Math.atan2(Math.sin(to-from),Math.cos(to-from))*smooth(t);

function plan(island, [role,points,facing], index) {
  const [x,z]=points[0];
  const scale=role==='pupil' ? 1+index%3*.035 : role==='student' ? 1.21 : 1.30;
  const [cadence,speed,away]=shifts[role] ?? [30,.66,.50];
  const legs=[];
  const order=points.map((_,i)=>i).concat(points.slice(1).map((_,i)=>points.length-2-i));
  let duration=0;
  for(let i=0;i<order.length-1;i++){
    const from=order[i], to=order[i+1], a=points[from], b=points[to];
    const dx=b[0]-a[0], dz=b[1]-a[1];
    const length=Math.hypot(dx,dz);
    const ramp=Math.min(.32,length/speed*.4);
    const walk=length/speed+ramp;
    legs.push({from,to,dx,dz,length,ramp,walk,direction:Math.atan2(dx,dz)});
    duration+=walk;
  }
  // Even long quayside routes leave time to put the tools down and turn.
  const corners=(legs.length-2)*turnTime;
  const period=periods.find(s=>s>=cadence && s>=duration+corners+6);
  if(!period || residentDay%(period*1000)) throw Error('Invalid duty circuit: '+island+' '+role);
  const spare=period-duration-corners;
  let start=0;
  for(const leg of legs){
    leg.start=start;
    leg.stop=leg.to===0 ? spare*(1-away) : leg.to===points.length-1 ? spare*away : turnTime;
    start+=leg.walk+leg.stop;
  }
  // Stagger classmates and co-workers without rolling new times on camera moves.
  const departure=mod(groundById.get(island).seed*3+index*7,period);
  return {kind:'scenery',id:'scene-'+island+'-'+index,island,role,x,z,facing,scale,points,legs,period,departure};
}

export const casts = {...mainWalks,...outerWalks};
export const extras = Object.entries(casts).flatMap(([island,walks])=>walks.map((route,i)=>plan(island,route,i)));

// Time the rod, seat and basket against the same clock as the steps.
// Release the rod into its rest before rising, then turn to walk away.
// Reverse that sequence on return. Each transition has its own interval.
function fish(actor,local,still,out) {
  const back=actor.legs.at(-1);
  const first=actor.legs[0];
  const atSeat=Math.min(local-back.start-back.walk,actor.period-local);
  const atBasket=Math.min(local-first.walk,back.start-local);
  const fade=(t,a,b)=>smooth(Math.min(1,Math.max(0,(t-a)/(b-a))));
  out.sit=still?1:fade(atSeat,turnTime,turnTime+1.14);
  out.reach=still?1:fade(atSeat,2,2.6);
  out.hold=still?1:fade(atSeat,2.6,3.4);
  out.cast=still?1:fade(atSeat,3.4,5.6);
  out.check=still?0:fade(atBasket,turnTime,1.53);
  out.lift=still?0:fade(atBasket,1.53,2.18);
  // A small bite every so often, with a short tug and slower release.
  const t=local;
  const tug=t<16?0:mod(t-16,29);
  out.tug=still?0:out.cast*fade(tug,12,12.52)*(1-fade(tug,12.52,14.35));
  out.surface=still?0:out.cast*fade(tug,11.8,12.5)*(1-fade(tug,12.5,13.5));
  out.bob=still?0:Math.sin(t*2.45)*.011+Math.sin(t*1.19)*.008;
  out.wind=still?0:Math.sin(t*.82);
  // Three complete turns take up the slack after a nibble. Let the line
  // drift back out with the current without reversing the crank.
  const winding=still || actor.period-local+tug<22 ? 0 : fade(tug,13.05,16.75);
  out.retrieve=out.cast*winding*(1-fade(tug,17,22));
  out.reel=fullTurn*((1-out.cast)*3 + winding*3);
  return out;
}

// Sample the schedule directly. Dropped frames, camera culling and returning
// from an interior cannot cause frame-dependent drift or feet sliding in place.
export function dutyPose(actor,seconds,still=false,out={}) {
  const {legs,points,period,departure,facing,scale}=actor;
  const local=mod(seconds-departure,period);
  const i=still ? 0 : legs.findLastIndex(leg=>leg.start<=local);
  const {start,from,to,dx,dz,length,direction,walk,stop,ramp}=legs[i];
  const elapsed=still ? 0 : local-start;
  const [x,z]=points[from];
  out.fishing=actor.role==='fisher' ? fish(actor,local,still,out.fishing??{}) : null;
  out.segment=Math.min(from,to);
  out.motion=out.phase=out.work=0;
  let fraction=0;
  if(still){
    out.angle=facing;
  } else if(elapsed<walk) {
    // Linear walking with equal acceleration and deceleration at either end.
    const edge=Math.min(elapsed,walk-elapsed);
    const covered=edge<ramp ? edge*edge/(2*ramp) : edge-ramp/2;
    fraction=elapsed<=walk/2 ? covered/(walk-ramp) : 1-covered/(walk-ramp);
    out.angle=direction;
    out.motion=Math.min(1,edge/ramp);
    out.phase=fraction*length*fullTurn/(scale*.72);
  } else {
    fraction=1;
    const next=legs[(i+1)%legs.length].direction;
    const wait=elapsed-walk;
    if(to===0 || to===points.length-1){
      const look=to===0 || actor.role==='fisher' ? facing : direction;
      const swivel=Math.min(turnTime,stop*.33);
      out.angle=wait<swivel ? turn(direction,look,wait/swivel)
        : wait>stop-swivel ? turn(look,next,(wait-stop+swivel)/swivel) : look;
      out.work=smooth(Math.min(1,Math.max(0,Math.min(wait,stop-wait)/swivel)));
    } else out.angle=turn(direction,next,wait/stop);
  }
  out.x=x+dx*fraction;
  out.z=z+dz*fraction;
  out.progress=from<to ? fraction : 1-fraction;
  return out;
}
