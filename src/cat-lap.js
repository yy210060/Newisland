import {MathUtils} from 'three';

// All distances are in the garden's local frame, +Z toward the water.
export const benchX=-1.94,benchZ=-2.14,seatTop=.277;
export const lapStart=41.25;
const smooth=MathUtils.smoothstep;
const launch=6.25,flight=.62,land=launch+flight;
export const lapDuration=nap=>nap?30:21.6;
const walkStart=.54,walkEnd=4.72;
const aisle=benchZ+.375,walkLength=Math.hypot(benchX-.70,aisle+1.25);
const heading=Math.atan2(benchX-.70,aisle+1.25);

// Both stops share a single hand/head contact clock. Return the cat's
// small step towards the reaching palm, including the walk back to her mark.
export function pettingStep(pat,t,left){
  const edge=Math.min(t,left);
  pat.offer=smooth(edge,1.32,2.34);
  pat.lift=smooth(t,1.9,2.58)*smooth(left,1.52,2.28);
  pat.touch=smooth(edge,2.32,2.61);
  pat.stroke=.5-.5*Math.cos(4*Math.PI*smooth(t,2.47,5.33));
  return .07*smooth(edge,1.67,2.28);
}

// The same curved-in-time approach is walked backwards on the way home,
// keeping the soles planted during the turn and the sit/stand transition.
export function sitOutside(t,end,pose){
  const age=Math.min(t,end-t),back=t>end/2;
  const u=MathUtils.clamp((age-walkStart)/(walkEnd-walkStart),0,1);
  const travel=u*u*(3-2*u);
  pose.x=MathUtils.lerp(.70,benchX,travel);
  pose.z=MathUtils.lerp(-1.25,aisle,travel);
  pose.y=0;
  pose.phase=walkLength*(back?2-travel:travel)*2*Math.PI/.74;
  pose.motion=4*u*(1-u);
  pose.sit=smooth(age,4.99,5.91);
  const enter=smooth(age,0,.90),turn=smooth(age,4.27,5.08);
  pose.angle=back?MathUtils.lerp(Math.PI,heading+Math.PI,enter)*(1-turn):
    MathUtils.lerp(-Math.PI,heading,enter)*(1-turn);
  pose.lapWatch=pose.cradle=pose.rub=pose.dream=0;
  return pose;
}

// Pause in the doorway until the carer has passed. She walks to the east
// armrest, gathers her paws, and jumps sideways across both knees.
export function sampleLap(t,nap,point,action,pose){
  const end=lapDuration(nap),age=Math.min(t,end-t),back=t>end/2;
  sitOutside(t,end,pose);
  const door=smooth(age,1.45,3.34),approach=smooth(age,3.12,5.46);
  const progress=MathUtils.clamp((age-launch)/flight,0,1);
  const arc=4*progress*(1-progress);
  const grounded=smooth(age,land,land+.32);
  const napWeight=nap?smooth(t,10,12.3)*smooth(end-t,8.1,10):0;
  const affection=smooth(t,7.62,8.52)*(1-smooth(t,nap?9.6:12.49,nap?10.71:13.42));
  const rub=affection*(.5-.5*Math.cos((t-7.62)*3.09));
  const lapY=seatTop+.096-.018*grounded;
  const x=.234-.143*door-1.118*approach;
  const z=-.59-.855*door-.034*approach;
  point.set(MathUtils.lerp(x,benchX-.086,progress),
    .064*(1-smooth(door,.35,.8))+lapY*progress+.274*arc,
    MathUtils.lerp(z,aisle-.065,progress));
  action.lap=t;
  action.lapEnd=end;
  action.dream=napWeight;
  action.rub=rub;
  action.settle=grounded;
  action.jump=arc;
  action.tuck=arc;
  action.crouch=smooth(age,5.78,6.18)*(1-smooth(age,6.18,6.36))
    +.68*smooth(age,land-.09,land+.07)*(1-smooth(age,land+.07,land+.37));
  // Turn to face the landing before jumping down, then return to the door.
  const along=-Math.PI+.248;
  action.turn=back
    ? along+3.182*smooth(age,.32,1.48)+1.24*smooth(age,2.55,3.5)
      -.28*smooth(age,5.53,6)-2.52*smooth(age,7.18,8.06)
    : along-.098*smooth(age,.55,1.45)+1.4*smooth(age,2.56,3.65)
      -.27*smooth(age,5.4,5.92)+.59*smooth(age,land,7.43);
  action.pivot=back?Math.sin(t*16)*smooth(age,7.05,7.27)*(1-smooth(age,8,8.23)):0;
  pose.lapWatch=smooth(age,5.15,6.32);
  pose.cradle=smooth(age,land+.18,7.98);
  pose.rub=rub;
  pose.dream=napWeight;
  return point;
}
