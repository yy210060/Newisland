import {furnishingById} from './furnishings.js';
import {roomEntry,planRoomPath,usePoint,posePoint} from './suite-layout.js';

const clamp=t=>Math.max(0,Math.min(1,t));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
const front={x:0,z:2.67};
function track(path){
  const lengths=path.slice(1).map((p,i)=>dist(p,path[i]));
  const total=lengths.reduce((a,b)=>a+b,0);
  return t=>{
    let length=total*clamp(t);
    for(let i=0;i<lengths.length;i++){
      if(length<=lengths[i])return mix(path[i],path[i+1],length/Math.max(.0001,lengths[i]));
      length-=lengths[i];
    }
    return path.at(-1);
  };
}
const priorities={reading:'read',nature:'plant',music:'collect',games:'computer',art:'collect',cooking:'meal',travel:'collect',sport:'collect'};
const habits={quiet:'read',curious:'computer',outgoing:'meal',careful:'plant'};
const interests={music:[26,27,28,34,35],art:[29,15],travel:[33,1,2,3,10],sport:[16,17,18,19,20,30,32]};

// Assemble short, collision-checked trips once on first occupancy. The visitor,
// the neighbours and returning residents use the same measured seats. All time
// below is sampled from the existing ledger, never inserted into it.
export function suiteRoutine(room,showActivity){
  const entries=room.items.map((p,i)=>({p,i,f:furnishingById.get(p.id)}));
  const find=action=>entries.find(e=>e.f.action===action);
  const rest=find('sleep');
  const desk=find('computer');
  const dining=entries.find(e=>e.f.category==='table'&&e.f.action==='meal')??find('meal');
  const seats=entries.filter(e=>e.f.action==='sit');
  const sofa=seats.find(e=>e.f.w>1)??seats[0];
  const chairsAt=site=>site?seats.filter(e=>e!==sofa&&dist(site.p,e.p)<1.35).sort((a,b)=>dist(a.p,site.p)-dist(b.p,site.p)):[];
  const diningChairs=chairsAt(dining);
  const workstation=chairsAt(desk)[0];
  const near=new Map();
  function station(e,chair=false){
    if(!e)return null;
    const key=e.i*2+Number(chair);
    if(near.has(key))return near.get(key);
    const landing=usePoint(room,e.i);
    if(!landing)return null;
    const destination=chair?posePoint(room,e.i):landing;
    // A resting resident is anchored at the feet. Visitors use a separate
    // curled-up pose that is centred on the mattress.
    if(e.f.action==='sleep'&&chair){
      destination.x-=Math.sin(destination.heading)*.72;
      destination.z+=Math.cos(destination.heading)*.72;
      destination.y=Math.max(0,e.f.seat-.14);
    }
    const path=planRoomPath(room,roomEntry,landing);
    if(!path)return null;
    const result={at:track(path),landing,destination,angle:Math.PI-destination.heading,id:e.i,chair};
    near.set(key,result);
    return result;
  }
  function aim(action,person,guest=false){
    const accessible=person?.usesWheelchair;
    if(action==='sleep')return station(rest,true);
    if(action==='meal'){
      const chair=diningChairs[guest?1:0];
      return !accessible&&chair?station(chair,true):station(dining);
    }
    if(action==='read')return !accessible&&sofa?station(sofa,true):station(find('read')??sofa);
    if(action==='computer')return !accessible&&workstation?station(workstation,true):station(desk);
    if(action==='plant')return station(entries.find(e=>e.f.action==='plant'&&e.p.on===undefined)??find('plant'));
    if(action==='collect'){
      const variants=interests[person?.studioInterest]??[];
      const favourite=entries.find(e=>e.f.category==='hobby'&&variants.includes(e.f.variant));
      const cabinet=entries.find(e=>e.f.category==='storage'&&e.f.action==='collect');
      return station(favourite??cabinet??find(action));
    }
    return station(find(action));
  }
  function play(action,station,t,age,elapsed=0,span=0){
    if(!station)return {action:'change',...roomEntry};
    const {landing,destination,id,chair,angle}=station;
    if(t<.84)return {action:'walk',...station.at(t/.84)};
    const settle=clamp((t-.84)/.16);
    const gesture=.5+.5*Math.sin(age*.003);
    const seated=chair&&action!=='sleep';
    // The standing model must stay at the bedside until the lying pose takes
    // over. Interpolating its feet into the mattress clips the footboard.
    if(action==='sleep'&&settle<.999)return {action:'walk',x:landing.x,z:landing.z};
    const point=mix(landing,destination,settle);
    return {action,...point,angle,gesture,index:id,
      seat:destination.seat,sit:seated?settle:0,standing:!chair,
      y:destination.y??0,
      ...(action==='meal'?{mealTime:elapsed*.001,mealSpan:span*.001}:{})};
  }
  const interestLists=new Map();
  function activity(state,now,person){
    const age=now-state.startsAt,duration=state.endsAt-state.startsAt;
    if(state.phase!=='sleep'||age<0||age>=duration)return null;
    const restStart=duration*.68;
    if(age>=restStart)return play('sleep',aim('sleep',person),clamp((age-restStart)/3000),age);
    if(age<1000)return {action:'change',...roomEntry};
    const key=person?.id;
    if(!interestLists.has(key)){
      const preferred=priorities[person?.studioInterest]??'collect';
      const habit=habits[person?.temperament]??'read';
      const options=[...new Set(['meal',preferred,habit,'read','computer','plant','collect'])];
      interestLists.set(key,options.flatMap(a=>{
        const goal=aim(a,person);
        return goal?[{action:a,goal}]:[];
      }));
    }
    const stops=interestLists.get(key);
    if(!stops.length)return {action:'change',...roomEntry};
    const count=Math.min(stops.length,duration>=56000?3:duration>=34000?2:1);
    const span=(restStart-1000)/count;
    const index=Math.floor((age-1000)/span);
    const elapsed=(age-1000)-index*span;
    const day=Math.abs(Math.floor(state.startsAt/480000));
    // Prefer their own hobby and rotate the last stop around the room.
    const scheduled=count>1&&(index<2||day%2===0);
    const choice=scheduled?index:(index+day)%stops.length;
    const {action,goal}=stops[choice];
    return play(action,goal,clamp(Math.min(elapsed,span-elapsed)/(.32*span)),age,elapsed-.32*span,.36*span);
  }
  function position(state,now,view,point,travel){
    const person=view.occupant;
    let current=activity(state,now,person);
    if(!current){
      let t;
      if(state.phase==='commute-work'){
        t=(now-state.startsAt)/travel;
        if(t>=0&&t<=.75)current=play('sleep',aim('sleep',person),Math.max(0,.999-t/.75),now);
        t=1-(t-.75)/.25;
      }else if(state.phase==='commute-home')t=1-(state.endsAt-now)/travel;
      else if(state.phase==='duck-outing')t=1-(state.outing?.until-now)/6300;
      else if(state.phase==='okinawa'){
        const elapsed=now-state.tripStart;
        t=elapsed<8000?1-elapsed/8000:(elapsed-465000)/7000;
      }
      if(!current&&t>=0&&t<=1)current={action:'walk',...mix(front,roomEntry,t)};
    }
    view.activity=current;
    showActivity?.(current);
    if(!current)return false;
    point.set(view.x+current.x,view.y+(current.y??0),view.z+current.z);
    return true;
  }
  function visit(meeting,view,point,visitor){
    const {guest,elapsed}=meeting;
    let current;
    if(!meeting.point&&Number.isFinite(elapsed)){
      const person=visitor??(guest?meeting.partner:meeting.host);
      let goal=aim('meal',person,guest);
      const other=guest&&aim('meal',meeting.host);
      if(guest&&goal&&other&&dist(goal.destination,other.destination)<.66){
        goal=aim('read',person);
      }
      const t=clamp(Math.min((elapsed-(guest?7.19:7))/(guest?3.6:5),(24-elapsed)/(guest?4:7)));
      current=play(goal?'meal':'change',goal,t,elapsed*1000);
      Object.assign(meeting,current);
      if(current.action==='walk'){meeting.angle=undefined;meeting.sit=0;}
    }else{
      current=mix(roomEntry,front,clamp((meeting.z-.21)/2.59));
      meeting.x=current.x;meeting.z=current.z;
    }
    point.set(view.x+current.x,view.y,view.z+current.z);
    if(!guest)showActivity?.(current);
    return true;
  }
  // Rest on open bedding, beside a closed tent or near the owner's bed.
  // Never hide the curled animal inside the solid shell of a felt cave.
  const mat=entries.find(e=>e.f.category==='pet'&&[2,3,4].includes(e.f.variant));
  const shelter=mat??entries.find(e=>e.f.category==='pet'&&e.f.variant<=5);
  let petSpot;
  function petStep(t){
    petSpot??=station(shelter??rest??sofa);
    if(!petSpot)return roomEntry;
    return mat?mix(mat.p,petSpot.landing,t):petSpot.at(1-.14*t);
  }
  return {position,visit,get petPoint(){return petStep(0);},petStep,petHeight:mat ? .212 : 0};
}
