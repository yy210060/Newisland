import { MathUtils, Vector3 } from 'three';
import { childrenBench } from './city-beautification.js';

const smooth = t => MathUtils.smoothstep(t,0,1);
const pulse = (t, from, to, width) => smooth((t-from)/width)*smooth((to-t)/width);
const jumpDuration = .68;

// Take a short detour from the point on the public walk directly in front
// of the bench. Leave the loop cursor there until all four paws are back.
export function benchVisit(loop) {
  const seat = childrenBench();
  if(seat.depth<.68)return null;
  const land = new Vector3(seat.x,seat.y,seat.z);
  const entry = new Vector3();
  let d = 0;
  for (let i=1;i<loop.length;i++) {
    const a=loop[i-1], b=loop[i], segment=a.distanceTo(b);
    const t=(seat.x-a.x)/(b.x-a.x);
    if(t>=0 && t<=1 && entry.lerpVectors(a,b,t).z>seat.z+1.2 && entry.z<seat.z+3.1) {
      d+=segment*t;
      break;
    }
    d+=segment;
    if(i===loop.length-1)return null;
  }
  const launch=new Vector3(seat.x,entry.y,seat.z+1.05);
  const approach=entry.distanceTo(launch)/.66;
  const up=approach+.36, perch=up+jumpDuration, down=perch+4.4, leave=down+jumpDuration+.32;
  const duration=leave+approach;
  return {
    distance:d, duration,
    sample(action,point) {
      const t=action.elapsed;
      if(t<=up || t>=down+jumpDuration) {
        point.lerpVectors(entry,launch,Math.min(1,t/approach,(duration-t)/approach));
      } else if(t<perch || t>down){
        const fraction=t<perch ? (t-up)/jumpDuration : (down+jumpDuration-t)/jumpDuration;
        point.lerpVectors(launch,land,fraction);
        point.y+=1.3*fraction*(1-fraction);
      } else point.copy(land);
      action.turn=t<approach || t>leave ? null : Math.PI*(1-smooth((t-perch-.2)/1.1));
      action.pivot=pulse(t,perch+.20,perch+1.30,.17)*Math.sin((t-perch-.20)*18);
      action.tuck=pulse(t,up,perch,.24)+pulse(t,down,down+jumpDuration,.24);
      action.crouch=pulse(t,approach,up+.06,.18)+pulse(t,perch-.04,perch+.30,.16)
        +pulse(t,down-.34,down+.06,.18)+pulse(t,leave-.36,leave,.17);
      action.groom=pulse(t,perch+1.36,down-.32,.52);
    }
  };
}

// Normalised weights are shared by map silhouettes and skinned close-ups.
// Do not change the size, root transform, speed or stride of a moving pet.
export function petPosture(p, action, cat) {
  const t=action?.elapsed ?? 0;
  const paw=action?.paw??1, beat=t*(action?.tempo??1);
  const weight=action ? pulse(t,0,action.duration,.59)*smooth(action.release??1) : 0;
  const bow=action?.name==='stretch' ? weight :
    action?.name==='play' ? weight*(.75+.25*Math.sin(6*t)) : 0;
  const groom=action?.name==='groom' ? weight : action?.groom ?? 0;
  const nose=action?.name==='sniff' ? weight : 0;
  const sleep=action?.name==='nap' ? weight : 0;
  // A face wash follows two short licks. Keep the wrist high during
  // the wipe. The other front paw continues to support the body.
  const washTime=action?.name==='bench'?t-action.duration/2:beat-1.55;
  const wipe=groom*pulse(washTime,0,.95,.40);
  const lick=(groom-wipe)*Math.cos(10*beat);
  const cue=action?.cue;
  const tilt=cue==='listen' ? weight*paw*(.5+.5*pulse(beat,.5,1.52,.31)) : 0;
  const shake=cue==='shake' ? weight*pulse(beat,.1,1.48,.30) : 0;
  const tremor=shake*Math.sin(19*beat);
  const tracking=cue==='track' ? pulse(beat,1.05,2.28,.39)*weight : 0;
  const tuck=action?.tuck ?? 0, crouch=action?.crouch ?? 0;
  p.focus=Math.max(groom,bow,nose,sleep,Math.abs(tilt),shake);
  p.pawSide=paw;
  p.wipe=wipe;
  p.knead=cue==='knead'?weight*Math.sin(beat*8)*paw:0;
  p.tracking=tracking;
  p.roll=tilt*.35+tremor*.27-wipe*paw*.24;
  p.flap=tilt*.13+shake*.29*Math.sin(19*beat-1.18);
  p.rock=shake*.047*Math.sin(19*beat-.63);
  p.pivot=action?.pivot??0;
  p.bow=bow;
  p.tuck=tuck;
  p.groom=groom;
  p.sleep=sleep;
  p.lean=bow*(cat ? .34 : .31)+nose*.255+sleep*.145;
  p.lower=.017*bow+.028*nose+.023*groom+sleep*(.087+.003*Math.sin(3*t))+.044*crouch;
  p.nod=(.74+.072*Math.cos(13*t))*nose+.54*groom+.105*lick+.56*sleep-.17*bow
    -.25*wipe-.18*Math.abs(tilt)-.21*tracking;
  p.turn=paw*(.19*groom+.2*nose*Math.sin(beat*4)+.18*wipe+.24*tracking)+.28*tilt+.28*tremor;
  p.wag=.36*bow*Math.sin(t*11)+shake*.32*Math.sin(beat*19-1.7)+.16*tilt*Math.sin(beat*9);
  p.reach=bow*(cat ? .071 : .096)+sleep*.121+nose*.055;
  return p;
}
