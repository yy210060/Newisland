import {MathUtils,Vector3} from 'three';
import {ranges} from './islands.js';
import {wulingTerrace} from './mountains.js';
import {pettingStep} from './cat-lap.js';
import {verandaSite} from './cat-routine.js';

const smooth=MathUtils.smoothstep;
const board=4,land=24,duration=63;

// A short, supervised fair-weather visit. The pair leave from the garden
// gate and return to exactly the same marks before continuing to the tea shop.
export function createCatExcursion(){
  const {center,entry,bearing}=verandaSite();
  const hill=ranges.find(r=>r.profile==='hehuan');
  const gate=center.z+entry,deck=wulingTerrace.height+.12;
  const start=new Vector3(center.x+.35,center.y+.11,gate+1.58);
  const stop=new Vector3(hill.x+1.72,deck+.15,hill.z+5.86);
  const heading=Math.atan2(stop.x-start.x,stop.z-start.z);
  const shuttle={position:new Vector3(),heading:0};
  const away={},pat={},action={name:'scenic',elapsed:0,duration};
  const trip={away,shuttle,action,onboard:false,sample};

  function sample(t,point){
    t=Math.min(t,duration);
    const age=Math.min(t,duration-t),back=t>duration/2;
    const position=shuttle.position;
    // Clear the campus and the roadway vertically. While they walk, wait
    // above the western slope, leaving the terrace and both benches free.
    position.lerpVectors(start,stop,smooth(age,7,21));
    position.y=start.y+3.6*(1-smooth(age,0,1.55))+(27-start.y)*smooth(age,4.65,8.65)
      +(stop.y-27)*smooth(age,19.35,23.65)+3.5*smooth(age,24.65,26.8);
    const hover=smooth(age,26,29);
    position.x-=5*hover;
    position.z+=2.6*hover;
    shuttle.heading=(heading+(back?Math.PI:0))*(smooth(age,5,8)-smooth(age,20,23));
    trip.onboard=age>=board&&age<land;
    action.elapsed=t;
    action.pat=away.pat=null;
    away.watch=away.crouch=0;
    action.turn=null;
    let walk,length;
    if(age<land-1){
      walk=MathUtils.clamp((age-1.65)/1.62,0,1);
      length=.64;
      const step=length*smooth(walk,0,1);
      point.set(center.x,center.y,gate+step);
      away.x=.70;
      away.z=entry+.70/Math.tan(bearing)+step;
      away.y=0;
      away.angle=MathUtils.lerp(bearing,back?Math.PI:0,smooth(age,.16,1.53));
      if(walk===0)action.turn=away.angle;
    }else{
      // South arc only. Stay east of the photographing family, inside
      // the railing, and off the hikers' path, stairs and bicycle lane.
      walk=MathUtils.clamp((age-land-.24)/1.75,0,1);
      length=Math.hypot(.33,.56);
      const s=smooth(walk,0,1);
      const x=hill.x+2.06+.33*s,z=hill.z+6.79+.56*s;
      away.x=x-center.x;
      away.y=deck-center.y;
      away.z=z-center.z;
      const look=Math.atan2(.27,.65);
      const turn=smooth(age,27.6,29.3);
      const walkAngle=Math.atan2(.33,.56)+(back?-Math.PI:0);
      away.angle=MathUtils.lerp(walkAngle,look,smooth(age,26,27.5))-Math.PI*turn;
      const step=pettingStep(pat,t-27.6,duration-t-27.6);
      // Arc behind the visitor on the rim, then step in to meet the hand.
      point.set(hill.x+1.26+.86*s+Math.sin(look)*step,deck,
        hill.z+6.82-.12*s-.105*Math.sin(Math.PI*s)+Math.cos(look)*step);
      if(walk===0)action.turn=Math.atan2(.86,-.12-.105*Math.PI)+(back?-Math.PI:0);
      if(walk===1){
        const yaw=Math.atan2(.86,-.12+.105*Math.PI)+(back?-Math.PI:0);
        action.turn=MathUtils.lerp(yaw,look,smooth(age,26,27.5));
        away.watch=turn;
        away.crouch=.46*turn;
        away.pat=action.pat=pat;
      }
    }
    away.phase=length*(back?2-smooth(walk,0,1):smooth(walk,0,1))*2*Math.PI/.74;
    away.motion=4*walk*(1-walk);
    if(trip.onboard){
      // Keep the follow target continuous while both passenger meshes hide.
      point.lerp(position,smooth(age,board,board+.65)-smooth(age,land-.75,land));
      away.x=point.x-center.x;
      away.y=point.y-center.y;
      away.z=point.z-center.z;
      action.turn=shuttle.heading;
    }
    return t>=duration;
  }
  return trip;
}
