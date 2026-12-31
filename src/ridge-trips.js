import { MathUtils, Vector3 } from 'three';
import { memorialIsland } from './islands.js';
import { footPath, pathDistance, residencePosition, walkPosition } from './routes.js';
import { snapshotBookings } from './ridge-timetable.js';
import { mountainConnection } from './ridge-rides.js';
import { ridgeStop, ridgeStroll } from './ridge-strolls.js';

const smooth=MathUtils.smoothstep;
const outbound={
  qixing:'搭觀景接駁機前往九份',shamao:'搭觀景接駁機前往烏來',
  hehuan:'搭觀景接駁機前往合歡山',tashan:'搭觀景接駁機前往阿里山'
};

// Follow the actual doorstep and ramps for both red-tile houses and apartments.
const walks=new Map();
function doorstep(p,fromHome){
  const key=p.id+fromHome;
  if(!walks.has(key)){
    const path=fromHome?footPath(p.home,p.hobby,true,p.usesWheelchair):
      footPath(p.hobby,p.home,true,p.usesWheelchair);
    const length=pathDistance(path);
    const fraction=Math.min(1,1.65/length);
    const pad=walkPosition(path,fraction);
    pad.y+=.18;
    walks.set(key,{path,fraction,pad});
  }
  return walks.get(key);
}

function approach(m,person,fromHome,progress,returning){
  const route=doorstep(person,fromHome);
  const hall=fromHome ? .76 : 0;
  if(progress<hall){
    const t=progress/hall;
    residencePosition(person,1-t,m.point);
    m.location=person.id;
    m.x=0;m.z=.21+2.59*t;
  }else{
    const step=(progress-hall)/(1-hall);
    walkPosition(route.path,route.fraction*step*(m.guest ? .29 : 1),m.point);
  }
  m.label=returning?'旅行後回到家':m.partner?'和鄰居準備出遊':'步行前往觀景接駁機';
}

// Bend the flight corridor around the memorial. The tangent of the same
// curve steers the craft on both legs, independently of frame rate.
function flight(start,end,t,returning){
  const position=start.clone().lerp(end,smooth(t,3,12));
  const dx=end.x-start.x,dz=end.z-start.z,distance=Math.hypot(dx,dz);
  const ux=dx/distance,uz=dz/distance;
  const x=position.x-memorialIsland.x,z=position.z-memorialIsland.z;
  const along=ux*x+uz*z, lateral=ux*z-uz*x;
  const side=Math.sign(lateral)||1;
  const clearance=34*(1-(along/40)**2);
  let slope=0;
  if(Math.abs(lateral)<clearance){
    const shift=side*clearance-lateral;
    position.x-=uz*shift;
    position.z+=ux*shift;
    slope=-side*68*along/1600;
  }
  const y=34;
  position.y=MathUtils.lerp(start.y,y,smooth(t,.52,3.65))+
    (end.y-y)*smooth(t,11.3,14.65);
  return {position,heading:Math.atan2(ux-uz*slope,uz+ux*slope)+(returning?Math.PI:0)};
}

function visit(b,active,now){
  const {host,friend,site,start,length,phase,accessible,board,home}=b;
  const age=(now-start)/1000;
  const fromHome=phase==='sleep';
  const arrival=board+15,departure=length-home-15;
  const returning=age>=(arrival+departure)/2;
  const elapsed=returning?length-age:age;
  const walkTime=returning?home:board;
  const leavingHome=fromHome||returning;
  let shuttle;
  if(elapsed>=walkTime){
    const end=b.stop??=b.connection?.stop??ridgeStop(site,b.variant,accessible);
    shuttle=flight(doorstep(host,leavingHome).pad,end,elapsed-walkTime,returning);
    if(age>=arrival && age<=departure){
      // Rise clear of the visitors while turning to face the return route.
      const back=b.backHeading??=flight(doorstep(host,true).pad,end,15,true).heading;
      const out=b.outHeading??=flight(doorstep(host,fromHome).pad,end,15,false).heading;
      shuttle.heading=out+Math.atan2(Math.sin(back-out),Math.cos(back-out))*smooth(age,arrival,departure);
      shuttle.position.y+=3.5*smooth(Math.min(age-arrival,departure-age),0,2);
    }
  }
  function passenger(person,partner,guest){
    const m={host,partner,guest,elapsed:age,excursion:site,token:start,action:'walk',sit:0,point:new Vector3()};
    const stroll=progress=>{
      if(b.connection)b.connection.sample(m,progress*b.duration);
      else ridgeStroll(m,site,progress,b);
    };
    const t=elapsed-walkTime;
    if(t<0){
      approach(m,person,leavingHome,elapsed/walkTime,returning);
    }else if(t<15){
      m.onboard=true;
      if(t<1.5){
        approach(m,person,leavingHome,1,returning);
        m.focus=m.point.clone().lerp(shuttle.position,smooth(t,0,1.5));
      }else if(t>13.75){
        stroll(returning?1:0);
        m.focus=m.point.clone().lerp(shuttle.position,1-smooth(t,13.75,15));
      }
      m.point.copy(shuttle.position);
      m.label=returning?'搭觀景接駁機返家':outbound[site];
    }else{
      m.arrived=true;
      m.stop=b.connection?3:accessible?(site==='qixing'?1:0):b.variant;
      stroll((age-arrival)/b.duration);
    }
    if(shuttle)m.shuttle=shuttle;
    active.set(person.id,m);
  }
  passenger(host,friend,false);
  if(friend)passenger(friend,host,true);
}

export function mountainVisits(active,states,now,bookings=snapshotBookings(states),rain=false,epoch,vehicles){
  for(const b of bookings){
    if(now<b.start||now>=b.end)continue;
    const host=states.get(b.host.id),other=b.friend&&states.get(b.friend.id);
    if(host?.phase!==b.phase || host.startsAt!==b.start || host.endsAt<b.end ||
        b.friend && (other?.phase!=='sleep'||other.startsAt!==b.otherStart||other.endsAt<b.end))continue;
    // Lock the route at departure: a shower during a visit must not move
    // people across the mountain. Keep wet-weather visitors off cycling roads.
    if(b.wet===undefined){
      b.wet=rain;
      if(rain && b.regular===null)b.variant=b.site==='qixing'?2:0;
      if(!b.friend && !b.accessible && Number.isFinite(epoch)){
        b.connection=mountainConnection(b.site,(b.start-epoch)/1000+b.board+15,b.duration,vehicles);
      }
    }
    visit(b,active,now);
  }
}
