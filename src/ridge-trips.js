import { sunriseDeck } from './mountains.js';
import { MathUtils, Vector3 } from 'three';
import { residentsById } from './citizens.js';
import { ranges } from './islands.js';
import { elevation, terrainSampler } from './terrain.js';
import { residencePath, residenceSleepPosition, walkPosition } from './routes.js';
import { residentDay } from './travel-schedule.js';

// Neighbours with a shared break in the same building. The timetable and
// shop/commute bookings have priority. No balance, claim or server state changes.
const pairs=[['resident-04','resident-05'],['resident-13','resident-14']]
  .map(ids=>ids.map(id=>residentsById.get(id)));
const halls=new Map(pairs.flat().map(person=>{
  const {floor,home,room}=person;
  const bed=residenceSleepPosition(floor,home,room,new Vector3());
  return [person,[bed,...residencePath(floor,home,room).slice(4).reverse()]];
}));
const len=56, board=5, landing=20;
const smooth=MathUtils.smoothstep;
const tea=ranges.find(r=>r.profile==='qixing'),forest=ranges.find(r=>r.profile==='tashan');
let deck;
function disembark(point,isTea,guest,t){
  if(isTea)return point.set(tea.x+(guest?-7.08:-8.45),8.018,tea.z-2.73+.22*t);
  return point.set(forest.x-.59+.68*t,deck+.012,forest.z-11.61+(guest?.367:-.367));
}
function stops(site){
  if(site===tea)return new Vector3(tea.x-7.75,9.76,tea.z-3);
  deck??=sunriseDeck(terrainSampler(forest),(x,z)=>elevation(x,z,forest));
  return new Vector3(forest.x-1.13,deck+.13,forest.z-11.61);
}

// One two-seat electric sky shuttle. Climb vertically above the roof before
// crossing the city. The western route skirts the memorial by over 40 units.
function journey(person,site,t){
  const end=stops(site);
  const lift=halls.get(person).at(-1);
  const start=new Vector3(lift.x-2.17,5.64,lift.z);
  const progress=smooth(t,board+3.3,landing-2.6);
  const position=start.clone().lerp(end,progress);
  const height=site===tea?32:22;
  position.y=MathUtils.lerp(start.y,height,smooth(t,board+.7,board+4.1))
    + (end.y-height)*smooth(t,landing-3.4,landing);
  const heading=Math.atan2(end.x-start.x,end.z-start.z);
  return {position,heading};
}

export function mountainVisits(active,states,now){
  for(const [i,[host,friend]] of pairs.entries()){
    const a=states.get(host.id),b=states.get(friend.id);
    if(a?.phase!=='sleep'||b?.phase!=='sleep'||a.startsAt<b.startsAt)continue;
    const seconds=(now-a.startsAt)/1000;
    if(seconds<0 || seconds>=len || Math.min(a.endsAt,b.endsAt)-a.startsAt<(len+3)*1000)continue;
    // Alternate ordinary days with excursions. Use departure time even if noon
    // or midnight passes while airborne. Both travellers get the same booking.
    const day=Math.floor(a.startsAt/residentDay);
    if((day+i)%2!==0)continue;
    const hour=new Date(a.startsAt+28800000).getUTCHours();
    if(hour<5||hour>=22)continue;
    const site=hour<8?forest:hour>=16?tea:(day+i)%4===0?tea:forest;
    const elapsed=Math.min(seconds,len-seconds),returning=seconds>len/2;
    const isTea=site===tea;
    const shuttle=journey(host,site,elapsed);
    shuttle.heading+=Math.PI*smooth(seconds,landing+1,len-landing-1);
    for(const person of [host,friend]){
      const guest=person===friend, partner=guest?host:friend;
      const meeting={host,partner,guest,elapsed:seconds,excursion:site.profile,
        token:a.startsAt,action:'walk',sit:0,point:new Vector3()};
      if(elapsed<board){
        const t=smooth(elapsed,0,board);
        walkPosition(halls.get(person),t,meeting.point);
        meeting.location=person.id;
        meeting.x=0;meeting.z=.21+2.59*t;
        meeting.label=returning?'旅行後回到家':'和鄰居準備出遊';
      }else{
        meeting.shuttle=shuttle;
        if(elapsed<landing){
          meeting.onboard=true;
          meeting.point.copy(shuttle.position);
          // Ease the camera across the lift and the landing, keeping the
          // invisible passenger at the craft's real position in both directions.
          if(elapsed<board+1.5){
            meeting.focus=halls.get(person).at(-1).clone().lerp(meeting.point,smooth(elapsed,board,board+1.5));
          }else if(elapsed>landing-1.25){
            meeting.focus=disembark(new Vector3(),isTea,guest,0).lerp(meeting.point,1-smooth(elapsed,landing-1.25,landing));
          }
          meeting.label=returning?'搭觀景接駁機返家':isTea?'搭觀景接駁機前往九份':'搭觀景接駁機前往阿里山';
        }else{
          meeting.arrived=true;
          const t=smooth(elapsed,landing,landing+2.2);
          disembark(meeting.point,isTea,guest,t);
          if(isTea){
            // Two existing stools on the tea terrace. Keep the server's aisle free.
            meeting.angle=Math.PI+(guest?.14:-.14);
            meeting.sit=smooth(t,.46,1);
            meeting.action='meal';
            meeting.gesture=(.5+.5*Math.sin(seconds*1.8+(guest?Math.PI:0)))*meeting.sit;
            meeting.label='和鄰居在九份品茶';
          }else{
            meeting.angle=Math.PI/2;
            meeting.label=hour<8?'和鄰居在阿里山看晨光':'和鄰居在阿里山遠眺山景';
          }
        }
      }
      active.set(person.id,meeting);
    }
  }
}
