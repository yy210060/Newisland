const ease = n => {
  const t = Math.max(0, Math.min(1,n));
  return t*t*(3-2*t);
};
const pulse = (t,a,b,edge) => ease((t-a)/edge)*ease((b-t)/edge);

// Wait for the feet to settle before shifting weight. Stagger the
// observations by resident so a queue never turns in unison.
function standingGesture(p,seconds,index,motion,remaining) {
  if (p.stoodAt==null || seconds<p.lastStand || seconds-p.lastStand>1.25) {
    if(motion>.1) return;
    p.stoodAt=seconds;
  }
  p.lastStand=seconds;
  const elapsed=seconds-p.stoodAt;
  const still=ease(elapsed/.74)*ease(remaining/.62)*(1-ease((motion-.1)/.86));
  const side=index%2?-1:1;
  const beat=elapsed*(1.26+.06*(index%4))+index;
  p.lean=.031*Math.sin(beat)*still;
  p.pitch=.019*Math.sin(beat*1.53)*still;
  const delay=.78+(index%5)*.26, interval=8.6+(index%7)*.47;
  if(elapsed<=delay) return;
  const t=(elapsed-delay)%interval;
  const action=(index+Math.floor((elapsed-delay)/interval))%3;
  if(action===0) {
    // Lift the wrist first, look down, then look up before lowering it.
    p.watch=p.reach=pulse(t,0,2.24,.48)*still;
    const look=pulse(t,.19,1.92,.43)*still;
    p.yaw=.18*look;
    p.pitch+=.42*look;
    p.lean-=.027*look;
  } else {
    const turn=pulse(t,0,2.89,.67)*still;
    const glance=pulse(t,1.37,2.63,.53)*still;
    p.yaw=side*(action===1 ? .39*turn-.57*glance : -.26*turn);
    p.pitch+=action===1 ? .073*glance : -.14*turn;
    p.lean-=.075*p.yaw;
  }
}

// A short look and a hand gesture ride on top of each existing stride.
// No gesture can change the character's speed, position or schedule.
export function residentGesture(gait, seconds, index, greeting, neighbour, shopping, rain, bearing = 0, wave = true, standingTime = 0, returningGreeting = false) {
  const p=gait.gesture ??= {};
  p.lift=p.wave=p.reach=p.yaw=p.pitch=p.lean=0;
  p.nod=p.watch=p.sip=p.phone=p.examine=p.card=p.bite=p.scoop=0;
  const passing=greeting!=null && greeting>=0 && greeting<1.65;
  if(standingTime>0 && gait.motion<.96 && !passing && !shopping && !neighbour && !rain) {
    standingGesture(p,seconds,index,gait.motion,standingTime);
    return p;
  }
  p.stoodAt=null;
  if (passing) {
    // Notice the other walker first. A short nod works with both hands
    // occupied; only familiar neighbours with a free hand raise it.
    p.yaw=bearing*.52*pulse(greeting,0,1.57,.21);
    p.nod=(wave ? .11 : .17)*pulse(greeting,.2,.86,.30);
    // The second person answers with a slower, single sweep and a small
    // confirming nod. A seated rider or an umbrella user keeps both grips.
    if(returningGreeting)p.nod+=.095*pulse(greeting,.91,1.38,.21);
    p.pitch=p.nod+(rain ? .07+.027*Math.cos(seconds*1.8+index) : 0);
    if(wave){
      p.lift=pulse(greeting,.21,1.65,.29);
      p.wave=Math.sin((greeting-.21)*(returningGreeting ? 5.4 : 9.6))*p.lift;
      p.lean=-.045*bearing*pulse(greeting,.12,1.52,.38);
    }
  } else if (neighbour?.action==='meal') {
    if(neighbour.location && neighbour.partner && !neighbour.excursion){
      // Both visitors are seated between 12 and 17 s on the host's clock.
      // Look down before scooping, then turn back to the other person.
      const time=neighbour.elapsed, t=time-(neighbour.guest?14.55:12);
      p.scoop=pulse(t,.03,2.32,.34);
      p.bite=pulse(t,.48,1.88,.49);
      const listen=pulse(t+(neighbour.guest?2.55:-2.55),.29,2.28,.41);
      const reply=pulse(t,1.95,2.48,.24);
      p.yaw=bearing*(.32+.18*listen)*(1-.92*p.scoop)*neighbour.sit;
      p.pitch=.31*p.scoop-.23*p.bite+.15*reply;
      p.lean=.045*bearing*listen;
    }else{
      const talk=.5+.5*Math.cos(seconds*1.65+(neighbour.guest?Math.PI:0));
      p.yaw=bearing*(.18+talk*.32);
      p.pitch=.095*Math.sin(seconds*5)*talk+.04;
    }
  } else if (neighbour?.stroll && !neighbour.location) {
    // The first neighbour slows on the pavement and looks over. Their
    // friend catches up, answers, and starts the conversation on the way back.
    const {elapsed:t,guest}=neighbour;
    const hello=pulse(t,10.25,14.25,.74),reply=pulse(t,16.76,20.91,.70);
    const wave=pulse(t,guest?11.96:10.71,guest?13.14:11.91,.32);
    p.yaw=bearing*(hello*(guest?.50:.66)+reply*(guest?.59:.43));
    p.nod=.17*(pulse(t,guest?11.55:12.95,guest?12.23:13.67,.29)
      +pulse(t,guest?19.65:18.06,guest?20.36:18.85,.32));
    p.pitch=p.nod-.06*pulse(t,14.5,16.36,.62);
    p.lean=-.035*p.yaw;
    if(!rain && neighbour.handFree){
      p.lift=.81*wave;
      p.wave=.53*wave*Math.sin(t*9.8);
    }
  } else if (neighbour?.point && !neighbour.location) {
    const age=neighbour.elapsed;
    const near=pulse(age,5.1,17.54,.75);
    if(neighbour.playing) {
      p.pitch=-.21*Math.abs(Math.sin((age-8)*Math.PI));
    } else {
      const listen=.5+.5*Math.sin(age*1.85+(neighbour.guest?Math.PI:0));
      p.yaw=.48*bearing*near*(.3+.7*listen);
      // The listener answers after the other neighbour finishes speaking.
      const reply=pulse(age,neighbour.guest?10.7:13.1,neighbour.guest?11.47:13.87,.34);
      p.pitch=near*(rain?-.12:.065*Math.sin(age*4)*listen+.147*reply);
      p.lean=near*(rain ? .047 : .024)*bearing;
    }
  } else if (shopping) {
    const t=shopping.progress, side=index%2?-1:1;
    if(shopping.phase==='browse') {
      const scan=pulse(t,.32,1,.16);
      p.yaw=.29*side*Math.sin((t-.44)*8)*scan;
      p.pitch=.13*scan;
      p.examine=.86*pulse(t,.41,.93,.16);
      p.pitch+=.17*p.examine;
    } else if(shopping.phase==='queue') {
      const waiting=pulse(t,.53,.79,.065);
      p.yaw=.235*side*waiting;
      p.lean=.046*side*waiting;
      p.card=ease((t-.59)/.14);
      p.pitch=.24*pulse(t,.60,.89,.12);
    } else if(shopping.phase==='checkout') {
      p.card=1-ease((t-.74)/.19);
      p.pitch=.14*pulse(t,.15,.77,.14)+.16*pulse(t,.75,.96,.1);
      p.reach=pulse(t,.21,.83,.23);
    }
  } else if (rain) {
    p.pitch=.07+.027*Math.cos(seconds*1.8+index);
  }
  return p;
}

// The map, wardrobe and guest rigs share the same curved raising arc.
// Start from each rig's own swinging hand to avoid snapping at either end.
export function gestureHand(p, x, y, z, shoulderHeight, scale=1) {
  const weight=p.lift+p.reach, watch=p.watch??0, phone=(p.phone||p.sip||0);
  p.x=x+(.105*p.lift+.044*p.wave-.032*p.reach-.093*watch-.063*phone)/scale;
  p.y=y+(shoulderHeight-y)*weight+(.12*p.lift-.117*p.reach+.051*watch+.098*phone)/scale;
  p.z=z*(1-weight)+(.108*p.lift+.173*p.reach+.412*p.lift*(1-p.lift)+watch*(.027+.14*(1-watch))+.083*phone)/scale;
  return p;
}

// Vary the brief stops along the normal route. Smooth the transition when the
// owner moves away or the pet starts walking, without restarting the GLB clip.
export function petGesture(gait,seconds,index,cat,rain,waiting,owner,point) {
  const p=gait.gesture??={at:seconds,rest:seconds,sequence:index,yaw:0,pitch:0,ear:0,tail:0};
  const dt=Math.max(0,Math.min(.08,seconds-p.at));
  p.at=seconds;
  if(gait.motion>.53) {
    if(seconds-p.rest>.34) p.sequence++;
    p.rest=seconds;
  }
  const still=ease((.7-gait.motion)/.65), elapsed=seconds-p.rest;
  const phase=seconds*(cat?2.3:6.8)+index*1.31;
  let yaw=0,pitch=0,ear=0,tail=(cat ? .10 : .24)*Math.sin(phase);
  const nearby=owner && !waiting && point.distanceToSquared(owner)<2.89;
  const t=elapsed%3.8;
  const turn=pulse(t,.02,1.51,.28);
  const side=p.sequence%2?1:-1;
  if (rain && elapsed<.82) {
    const shake=pulse(t,0,.82,.16)*still;
    yaw=.25*shake*Math.sin(t*24);
    ear=.21*shake*Math.cos(t*24);
  } else if (nearby) {
    const lateral=(owner.x-point.x)*Math.cos(gait.angle)-(owner.z-point.z)*Math.sin(gait.angle);
    yaw=Math.max(-.45,Math.min(.45,lateral*.88))*still;
    pitch=-(.15+turn*.17)*still;
    tail+=(cat ? .14 : .37)*Math.sin(phase*1.38);
    ear=.13*turn;
  } else if(waiting || (p.sequence+Math.floor(elapsed/3.8))%3===1) {
    yaw=side*turn*(cat ? .45 : .34)*still;
    pitch=-turn*.13*still;
    ear=.23*turn*Math.sin(t*8)*still;
  } else {
    pitch=(cat ? .245 : .275)*turn*(.87+.13*Math.sin(t*15))*still;
    yaw=.14*side*turn*still*Math.sin(t*4);
    ear=(cat ? .21 : .09)*still*pulse(t,.6,1.05,.22);
  }
  const blend=1-Math.exp(-dt*16);
  p.yaw+=Math.max(-dt*4,Math.min(dt*4,(yaw-p.yaw)*blend));
  p.pitch+=Math.max(-dt*3.4,Math.min(dt*3.4,(pitch-p.pitch)*blend));
  p.ear+=(ear-p.ear)*blend;
  p.tail+=(tail-p.tail)*blend;
  return p;
}
