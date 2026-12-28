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

const smooth = MathUtils.smoothstep;
// All times reference one continuous local clock. Panning back to an actor
// does not restart a blink or a breath. Leave the arms free before boarding.
export function expression(gait,seconds,index,mode,reduced,wait,clock=seconds) {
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
  if(mode!=='walk'||!wait||p.lift||p.reach||gait.home)return;
  const elapsed=clock-wait.start;
  const phase=(elapsed+index%3*.42)%6.8;
  const read=smooth(elapsed,.22,.85)*(1-smooth(clock,wait.end-.73,wait.end-.06))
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
  if(activity?.action==='meal')return activity.excursion ? .288 : .391;
  if(activity?.action==='read')return activity.shore ? .341 : .485;
  if(!seat)return;
  if(seat.site==='garden'||seat.site==='park')return .234;
  return seat.site==='airport'||seat.site==='hospital' ? .22 : .221;
}
