import { MathUtils } from 'three';

// Animation casting only. These profiles suggest ages through cadence and
// weight transfer without assigning ages to people or changing their routes.
const neutral = { stride:.78, swing:1, tilt:0 };
const styles = [
  { stride:.72, swing:1.14, tilt:-.011 }, // lively
  neutral,
  { stride:.81, swing:1.04, tilt:.008 },
  { stride:.68, swing:.76, tilt:.041 } // measured
];
export function walkingStyle(person) {
  if(person.kind!=='resident' || person.usesWheelchair)return neutral;
  return styles[Number(person.id.slice(-2))%styles.length] ?? neutral;
}

// Rate-limit the rendered heading, not the path or the time at the door.
// On a clock jump or scene change, take the new facing immediately.
export function turnResident(gait,seconds,distance,still){
  const dt=seconds-gait.lastPose;
  if(!still && dt>=0 && dt<.46 && distance<.95){
    const delta=gait.angle-gait.lastAngle;
    const step=Math.min(.34,6.4*dt);
    gait.angle=gait.lastAngle+MathUtils.clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-step,step);
  }
  gait.lastPose=seconds;
  gait.lastAngle=gait.angle;
}
const smooth = MathUtils.smoothstep;
// All times reference one continuous local clock. Panning back to an actor
// does not restart a blink or a breath. Leave the arms free before boarding.
export function expression(gait,seconds,index,mode,reduced,wait,clock=seconds,arrivalBearing=0) {
  const p = gait.gesture;
  p.breath=p.look=p.tilt=p.phone=p.salute=0;
  p.blink=gait.inBed ? 1 : 0;
  if(reduced)return;
  const beat=seconds*(1.38+.08*(index%6))+index*2.17;
  p.breath=(.8*Math.sin(beat)+.2*Math.sin(2*beat-.7))*(1-.63*gait.motion);
  if(mode==='rest')return;
  const cycle=3.21+.31*(index%8);
  const t=(seconds+index*1.702)%cycle;
  p.blink=smooth(t,0,.071)*(1-smooth(t,.096,.237));
  if(mode==='walk' || mode==='umbrella'){
    p.tilt=(gait.style?.tilt??0)*gait.motion;
    if(p.lift)p.salute=p.lift*.081;
    if(!p.yaw && !gait.home && !p.reach && !p.lift) {
      // Let the eyes lead a brief turn toward the shopfronts.
      const glance=(seconds+index*1.62)%7.46;
      p.look=(index%2?-1:1)*.225*gait.motion*smooth(glance,0,.69)*(1-smooth(glance,1.05,1.97));
    }
  }
  if(!wait||p.lift||p.reach||gait.home)return;
  // The final look follows the actual approaching train or the B1 bay door.
  // Leave enough time to stow the phone before stepping forward.
  const elapsed=clock-wait.start, remaining=wait.end-clock;
  const arrival=smooth(elapsed,.2,.65)*smooth(remaining,.05,.35)*(1-smooth(remaining,.9,1.68));
  p.look=arrivalBearing*.56*arrival;
  p.pitch-=.135*arrival;
  if(mode!=='walk')return;
  const phase=(elapsed+index%3*.42)%6.8;
  const read=smooth(elapsed,.22,.85)*smooth(remaining,.92,1.6)
    *smooth(phase,.45,.98)*(1-smooth(phase,3.58,4.21));
  if(!read)return;
  p.phone=read;
  p.reach=read;
  p.pitch+=.405*read;
  p.yaw+=.17*read;
}

// Seat height relative to the exact walking point. Only contact poses use
// this value. Bicycles, watercraft and wheelchairs keep their own anchors.
export function seatHeight(seat,activity) {
  if(activity?.action==='plant'||activity?.action==='computer')return .391;
  if(activity?.action==='meal')return activity.excursion ? .288 : .391;
  if(activity?.action==='read')return activity.shore ? .341 : .485;
  if(!seat)return;
  if(seat.site==='garden'||seat.site==='park')return .234;
  return seat.site==='airport'||seat.site==='hospital' ? .22 : .221;
}

// A spoon follows the active hand from the near rim to the mouth. These
// distances are in room units, independent of the resident's body scale.
export function supperReach({scoop,bite}) {
  return {
    x:.185-.066*scoop-.018*bite,
    y:.745+.052*scoop+.214*bite,
    z:.291+.091*scoop-.173*bite
  };
}

// Local targets for the two desk layouts, measured from the chair cushion
// toward the keyboard and the pot. Both detailed and fallback arms use them.
export function deskReach(activity,side){
  const {gesture,sit,action}=activity;
  const water=action==='plant'&&side>0;
  const key=side>0?gesture:1-gesture;
  return {
    x:side*(water ? .116:.089)+sit*(water?-.028:.028*(key-.5)),
    y:.54+sit*(water ? .515+.063*gesture:.213+.032*key),
    z:.14+sit*(water ? .251+.04*gesture:.42+.035*key)
  };
}
