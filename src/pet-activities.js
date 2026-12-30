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
  const bask=action?.bask ? smooth((beat-2.44)/.82)*weight : 0;
  const stretch=action?.name==='stretch' ? weight*(action.bask?1-smooth((beat-1.97)/.67):1) : 0;
  const bow=action?.name==='stretch' ? stretch :
    action?.name==='play' ? weight*(.75+.25*Math.sin(6*t)) : 0;
  const groom=action?.name==='groom' ? weight : action?.groom ?? 0;
  const nose=action?.name==='sniff' ? weight : 0;
  const sleep=action?.name==='nap' ? weight : 0;
  // Follow a trail with two sniffs, then pause and lift the nose to listen.
  const sample=nose*(.5+.5*Math.cos(beat*5.1));
  const wake=sleep*smooth((beat-3.85)/.82);
  // A face wash follows two short licks. Keep the wrist high during
  // the wipe. The other front paw continues to support the body.
  const washTime=action?.name==='bench'?t-action.duration/2:
    action?.name==='veranda'?t-12.68:beat-1.55;
  const wipe=groom*(pulse(washTime,0,.95,.40)+.82*pulse(washTime,1.01,1.77,.34));
  const lick=(groom-wipe)*Math.cos(10*beat);
  const cue=action?.cue;
  const tilt=cue==='listen' ? weight*paw*(.5+.5*pulse(beat,.5,1.52,.31)) : 0;
  const shake=cue==='shake' ? weight*pulse(beat,.1,1.48,.30) : 0;
  const tremor=shake*Math.sin(19*beat);
  const tracking=cue==='track' ? pulse(beat,1.05,2.28,.39)*weight : 0;
  const tuck=action?.tuck ?? 0, crouch=action?.crouch ?? 0;
  p.focus=Math.max(groom,bow,nose,sleep,Math.abs(tilt),shake,bask);
  p.bask=bask;
  p.closed=cat ? bask*(.96+.04*Math.cos(beat*2)) : sleep-.8*wake;
  p.pawSide=paw;
  p.wipe=wipe;
  p.knead=cue==='knead'?stretch*Math.sin(beat*8)*paw:0;
  p.tracking=tracking;
  p.roll=tilt*.35+tremor*.27-wipe*paw*.24;
  p.flap=tilt*.13+shake*.29*Math.sin(19*beat-1.18)+.09*bask*Math.sin(5*beat)+.16*wake*Math.sin(9*beat);
  p.rock=shake*.047*Math.sin(19*beat-.63)+.032*bask*Math.sin(beat*1.9);
  p.pivot=action?.pivot??0;
  p.bow=bow;
  p.tuck=tuck;
  p.groom=groom;
  p.sleep=sleep;
  p.lean=bow*(cat ? .34 : .31)+nose*.255+sleep*.145;
  p.lower=.017*bow+.028*nose+.023*groom+sleep*(.087+.003*Math.sin(3*t))+.044*crouch
    +bask*(.032+.004*Math.sin(beat*2.8));
  p.nod=(.59+.07*Math.cos(13*t))*nose+.18*sample+.54*groom+.105*lick+.56*sleep-.17*bow
    -.25*wipe-.18*Math.abs(tilt)-.21*tracking-.38*wake-.34*bask;
  p.turn=paw*(.19*groom+.26*nose*Math.sin(beat*4)+.18*wipe+.24*tracking+.32*wake)
    +.28*tilt+.28*tremor+bask*(action?.sunYaw??0);
  p.wag=.36*bow*Math.sin(t*11)+shake*.32*Math.sin(beat*19-1.7)+.16*tilt*Math.sin(beat*9)
    +.18*bask*Math.sin(beat*2.5)+.16*wake*Math.sin(beat*6);
  p.reach=bow*(cat ? .071 : .096)+sleep*.121+nose*.055+bask*.022;
  p.upright=0;
  if(cat && action?.pat){
    // Lift the forehead to meet the palm, then rub from cheek to cheek.
    // The eyes soften after contact and reopen more slowly than the hand.
    const {offer,lift,touch,stroke}=action.pat,fade=smooth(action.release??1);
    const lean=lift*fade,contact=touch*fade;
    p.focus=offer*fade;
    p.closed=contact*(.87+.13*stroke)+.1*(1-touch)*lean;
    p.nod=-.30*lean+.085*stroke*contact;
    p.roll=(.11-.22*stroke)*contact;
    p.turn=.06*lean-.096*stroke*contact;
    p.flap=.08*lean*Math.sin(t*4.9);
    p.lean=-.054*lean;
    p.reach=.025*lean;
    p.upright=lean;
    p.wag=.32*lean*Math.sin((t-1.95)*3.48);
  }
  if(action?.lap!=null){
    const {lap,settle,rub,dream,jump,crouch}=action;
    const breath=Math.sin(2.2*lap)*dream;
    p.focus=Math.max(settle,jump);
    p.nod=-.058*settle-.20*rub+.42*dream;
    p.roll=.13*rub+.18*dream;
    p.turn=.48*settle-.23*rub+.25*dream;
    p.lower=.044*crouch+.055*settle+.040*dream+.004*breath;
    p.lean=-.13*jump+.084*dream;
    p.sleep=.28*settle+.72*dream;
    p.closed=smooth((rub-.32)/.34)+dream;
    p.reach=.036*settle+.051*dream;
    p.wag=.17*settle*(1-dream)*Math.sin(3.4*lap)-.82*dream;
    p.upright=dream?-1.84*dream:0;
    p.flap=.07*rub+.024*breath;
  }else if(action?.name==='veranda'){
    const {drink,kneading,doze,play,watch=0}=action;
    const sip=.5+.5*Math.sin(t*13);
    p.focus=Math.max(p.focus,drink,kneading,doze,play,watch);
    p.turn+=.35*watch;
    p.nod-=.24*watch;
    // A short listening tilt as the carer's footsteps reach the window.
    // The head straightens before the first sip, even after a long lap nap.
    p.roll+=.35*watch;
    p.flap+=.14*watch*Math.sin(t*9);
    p.wag+=.26*watch*Math.sin(t*6.2);
    p.lower+=drink*(.015+.009*sip)+.025*play+.024*kneading+doze*(.073+.004*Math.sin(t*2.16));
    p.lean+=drink*.16+play*.17+kneading*.13+doze*.07;
    p.nod+=drink*(.46+.06*sip)+kneading*.13+doze*.36+play*.56;
    p.closed=doze+.86*kneading*smooth(Math.cos(t*2.38));
    p.sleep=.75*doze;
    p.knead=kneading*Math.sin(t*8.8)+play*Math.max(0,Math.cos(t*6));
    p.reach+=.047*kneading+.090*doze+.06*play;
    p.flap+=doze*.10*Math.sin(t*3.2);
    p.wag+=.23*kneading*Math.sin(t*2.6)+.06*doze;
  }
  return p;
}

// The dog follows the same fluttering object in the crowd and on the GLB.
// Preserve the normal travelling paw solution throughout the chase.
export function followLeaf(p,leaf,point,angle){
  const dx=leaf.point.x-point.x, dz=leaf.point.z-point.z;
  const offset=Math.atan2(dx,dz)-angle;
  const t=leaf.elapsed, weight=leaf.weight;
  p.turn+=weight*.42*Math.sin(offset);
  p.nod+=weight*MathUtils.clamp((point.y+.46-leaf.point.y)*.78,-.21,.24);
  p.flap+=weight*.18*Math.sin(t*14);
  p.wag+=weight*.33*Math.sin(t*9.6);
  p.focus=Math.max(p.focus,weight);
}
