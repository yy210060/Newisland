import {blend,cycle,pulse} from './activity-clock.js';

// A local performance within the existing reservation. Times here cannot
// change a commute, a checkout, a room booking or the accounting clock.
export function soloMeal(p,activity){
  if(activity?.action!=='meal'||activity.sit<.96)return false;
  const t=activity.mealTime;
  if(!Number.isFinite(t))return false;
  const bites=Math.max(1,Math.round(activity.mealSpan/3.1));
  const beat=cycle(t*bites/activity.mealSpan,1);
  p.scoop=pulse(beat,.02,.82,.17);
  p.bite=pulse(beat,.22,.65,.19);
  p.pitch=.32*p.scoop-.24*p.bite;
  return true;
}

const folders=new Set(['office','school','campus','hospital','village-hall']);
export function onShift(p,state,now,index,pose,motion){
  if(state?.phase!=='work'||(pose!=='working' && pose!=='sit')||motion>.08||
    state.destination==='fire'||p.lift||p.nod)return;
  const span=(state.endsAt-state.startsAt)*.001;
  const elapsed=(now-state.startsAt)*.001;
  // Wait for the chair and elbows to settle, stow everything before standing.
  if(elapsed<span*.26+.52 || elapsed>span*.74-.52)return;
  const rest=elapsed-span*(.46+.023*(index%4));
  const lunch=span>=30 && Math.abs(rest)<4.6;
  const t=lunch?rest+4.6:cycle(elapsed-.26*span-.52,11.5);
  const show=lunch?pulse(t,0,9.2,.54):pulse(t,0,4.7,.63)*blend(span*.74-elapsed,.52,1.11)
    *(span>=30?blend(Math.abs(rest),4.6,5.2):1);
  if(!show)return;
  const reading=!lunch&&folders.has(state.destination);
  const sip=reading?0:lunch?pulse(t,.81,3.15,.77)+pulse(t,5.23,7.94,.72):pulse(t,1.1,3.48,.78);
  p.watch=0;
  p.reach=show;
  p.sip=sip;
  p.pitch=(reading?.34:.21)*show-.29*sip;
  p.yaw=(reading?.13+.075*Math.sin(t*3.5):.12)*show;
  p.lean=0;
  p.tilt=.069*show-.086*sip;
  return lunch?'rice':reading?'folder':'tea';
}
