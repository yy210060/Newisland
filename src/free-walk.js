import { MathUtils, Vector3 } from 'three';
import { groundById } from './islands.js';
import { gateZ } from './entrances.js';
import { places, streetAccess } from './places.js';

// A destination only supplies a landing and a bearing. No route constrains
// walking once the feet are down. Approach the door from its own island.
export function walkStart(trail) {
  const {points,id,island}=trail;
  if(id==='campus'){
    const {x,z}=groundById.get(island);
    return {point:new Vector3(x,1.7,z+gateZ+3.55),heading:0,pitch:.16};
  }
  const start=id===island||id==='hill-lift'||id==='qixing'||id==='bitan';
  const point=(start?points[0]:points.at(-1)).clone();
  const direction=start?1:-1;
  const target=point.clone();
  let ahead;
  for(let i=start?1:points.length-2; i>=0&&i<points.length; i+=direction){
    const next=points[i];
    const d=Math.hypot(next.x-point.x,next.z-point.z);
    if(d<.01)continue;
    ahead=next;
    if(start||Math.abs(next.y-point.y)>.55)break;
    const inset=id==='yanbaru' ? .46 : id.startsWith('station-') ? .58 : 1.32;
    point.lerp(next,Math.min(1,inset/d));
    break;
  }
  if(start&&ahead)target.copy(ahead);
  if(id.startsWith('station-'))target.copy(points.at(-3)??points.at(-2));
  return {point,heading:Math.atan2(target.x-point.x,point.z-target.z)};
}

const doors=places.flatMap(place=>{
  const island=groundById.get(place.island);
  if(!island)return [];
  const [x,,z]=streetAccess(place).door;
  return [{x:island.x+x,z:island.z+z,place}];
});
export function nearbyDoor(feet,area){
  let best=2.45*2.45,near;
  for(const {x,z,place} of doors){
    if(place.island!==area)continue;
    const d=(feet.x-x)**2+(feet.z-z)**2;
    if(d<best){near=place;best=d;}
  }
  return near;
}

const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export function freeWalker(ground,camera,{third=true,changed=()=>{},crowd}={}){
  const feet=new Vector3(),held=new Set();
  let area,yaw=0,pitch=0,body=0,anchor,ride=null,travel=0;
  let stickX=0,stickZ=0,frame=0,reduced=false,actor;
  // The drive vector controls travel. The model can finish turning without
  // steering the player's camera or sending momentum through a closed door.
  let speed=0,direction=0,settle=0;
  const seatedEye=new Vector3(),aisle=new Vector3();
  let chair;
  const motion={speed:0,pose:null,sit:0,seatHeight:.234,
    sample:(x,z)=>ground.sample(x,z,feet.y,area)?.y};
  function stop(){
    held.clear();
    stickX=stickZ=speed=travel=motion.speed=0;
  }
  // Seat height is measured above the floor at the visitor's feet. A
  // sightline can turn independently of a seated visitor or fishing rod.
  function setPose(mode,seatHeight=.234,facing=yaw,seat){
    if(ride || (mode!==null&&mode!=='sit'&&mode!=='fish'))return;
    stop();
    if(chair && !mode && !reduced){
      motion.pose=null;
      return;
    }
    if(chair)feet.copy(aisle);
    chair=mode==='sit' && !actor?.usesWheelchair ? seat : null;
    if(chair){
      aisle.copy(feet);
      seatHeight=chair.height;
      facing=chair.heading;
      if(reduced)feet.set(chair.x,feet.y,chair.z);
    }
    motion.anchored=!!chair;
    motion.pose=mode;
    if(mode){
      motion.seatHeight=seatHeight;
      direction=wrap(facing);
      if(reduced)body=direction;
    }
    if(reduced)motion.sit=settle=mode==='sit'?1:0;
  }
  function setAt(p){
    feet.set(p.x,p.y,p.z);
    area=p.area;
  }
  function reset(){
    stop();
    motion.pose=chair=null;
    motion.anchored=false;
    motion.sit=settle=0;
    ride=null;
    setAt(anchor.point);
    yaw=body=direction=anchor.heading;
    pitch=anchor.pitch;
    camera.reset();
    changed();
  }
  function select(trail){
    const {point,heading,pitch=0}=walkStart(trail);
    anchor={point:ground.safeSpawn(point,trail.island),heading,pitch};
    reset();
  }
  // The landing has already been checked against the same ground and
  // railing index as the walk. Home should now return to this platform.
  function arrive(point){
    anchor={point,heading:point.heading,pitch:point.pitch??.13};
    reset();
  }
  function turn(dx,dy){
    yaw=wrap(yaw+dx);
    pitch=MathUtils.clamp(pitch+dy,-1.04,1.04);
  }
  function move(dx,dz,slide=false){
    const x=feet.x+dx,z=feet.z+dz;
    const next=ground.sample(x,z,feet.y,area);
    if(!next||!Number.isFinite(next.y)||Math.abs(next.y-feet.y)>.38)return false;
    const obstacle=crowd?.obstacle(x,next.y,z);
    if(obstacle)return slide && crowd.slide(obstacle,dx,dz,move);
    feet.set(x,next.y,z);
    area=next.area;
    return true;
  }
  function takeLift(){
    if(ride)return false;
    const lift=ground.liftAt(feet);
    if(!lift)return false;
    const from=lift.from??{...feet,area};
    ride={from,to:lift,u:0,seconds:MathUtils.clamp(feet.distanceTo(lift)/2.2,1,5)};
    setAt({...from,area:from.area??area});
    stop();
    motion.pose=chair=null;
    motion.anchored=false;
    motion.sit=settle=0;
    if(reduced)advanceLift(ride.seconds);
    else changed();
    return true;
  }
  function advanceLift(dt){
    const {from,to}=ride;
    ride.u=Math.min(1,ride.u+dt/ride.seconds);
    const u=MathUtils.smoothstep(ride.u,0,1);
    feet.lerpVectors(from,to,u);
    if(ride.u===1){
      setAt(to);
      ride=null;
      camera.reset();
      changed();
    }
  }
  function step(dt,still=reduced){
    frame=dt;
    reduced=still;
    if(ride){advanceLift(dt);return true;}
    const axis=(plus,minus)=>Number(held.has(plus))-Number(held.has(minus));
    const pan=axis('turnRight','turnLeft'),tilt=axis('up','down');
    if(pan||tilt)turn(pan*dt*1.85,tilt*dt*1.33);
    const f=axis('forward','back')+stickZ,s=axis('right','left')+stickX;
    const magnitude=Math.hypot(f,s);
    const instant=still||dt>=.25;
    const seating=motion.pose==='sit'&&!magnitude?1:0;
    const settling=settle!==seating;
    if(settling){
      settle=instant?seating:settle+MathUtils.clamp(seating-settle,-dt*6,dt*3.7);
      motion.sit=MathUtils.smoothstep(settle,0,1);
    }
    if(magnitude)motion.pose=null;
    if(chair){
      if(magnitude||!seating&&!motion.sit){
        // Leave the chair collision volume before attempting a ground step.
        feet.copy(aisle);
        chair=null;
      }else feet.set(MathUtils.lerp(aisle.x,chair.x,motion.sit),aisle.y,
        MathUtils.lerp(aisle.z,chair.z,motion.sit));
    }
    if(!motion.pose&&!motion.sit)motion.anchored=false;
    const target=(held.has('fast')?2.46:1.42)*Math.min(1,magnitude);
    const angle=magnitude?yaw+Math.atan2(s,f):direction;
    // Start at a fraction of walking pace so a short press still moves the
    // visitor. Integrate the braking stroke only up to the stop, even at low FPS.
    if(!speed&&target)speed=.42*target;
    const rate=speed<target?10:24;
    const ramp=instant?0:Math.min(dt,Math.abs(target-speed)/rate);
    const next=instant?target:speed+MathUtils.clamp(target-speed,-rate*dt,rate*dt);
    const distance=next*dt+(speed-next)*ramp*.5;
    speed=next;
    const count=Math.ceil(distance/.055);
    const dx=count?Math.sin(angle)*distance/count:0;
    const dz=count?-Math.cos(angle)*distance/count:0;
    const ox=feet.x,oz=feet.z;
    if(count)crowd?.prepare(walker,distance);
    for(let i=0;i<count;i++){
      if(move(dx,dz,true))continue;
      // Slide along the free axis, including on a diagonal approach to a wall.
      if(Math.abs(dx)>.00001&&Math.abs(dz)>.00001){
        if(Math.abs(dx)>Math.abs(dz)?move(dx,0)||move(0,dz):move(0,dz)||move(dx,0))continue;
      }
      break;
    }
    const moved=Math.hypot(feet.x-ox,feet.z-oz);
    motion.speed=dt>0?moved/dt:0;
    if(moved>1e-6){
      travel+=moved;
      direction=Math.atan2(feet.x-ox,oz-feet.z);
      changed();
    }else if(distance)speed=0;
    const delta=wrap(direction-body);
    if(Math.abs(delta)>1e-5)body=instant?direction:wrap(body+MathUtils.clamp(delta,-dt*10,dt*10));
    return !!(moved||pan||tilt||settling||Math.abs(delta)>1e-5);
  }
  const walker={
    held,feet,step,select,arrive,reset,turn,takeLift,stop,setPose,
    get pose(){return motion.pose;},
    get third(){return third;},
    get area(){return area;},
    get heading(){return yaw;},
    get ridingLift(){return !!ride;},
    get hillRide(){
      if(!ride?.to.hill){
        if(area!=='okinawa')return null;
        const lift=ground.liftAt(feet);
        return lift?.hill ? Number(lift.y<feet.y) : null;
      }
      const u=MathUtils.smoothstep(ride.u,0,1);
      return ride.from.y<ride.to.y?u:1-u;
    },
    get avatar(){return actor;},
    setAvatar(avatar){actor=avatar;},
    setStick(x,z){stickX=x;stickZ=z;},
    setThird(value){third=value;camera.reset();},
    resetLook(){yaw=body;pitch=0;camera.reset();},
    aim(view,focus,aspect){
      const eye=motion.sit?seatedEye.copy(feet):feet;
      if(motion.sit)eye.y-=Math.max(0,.37-motion.seatHeight)*motion.sit;
      const visible=camera.aim(view,focus,aspect,eye,yaw,pitch,third,frame,reduced);
      actor?.update(feet,body,travel,frame,visible&&third,reduced,motion);
      travel=0;
    }
  };
  return walker;
}
