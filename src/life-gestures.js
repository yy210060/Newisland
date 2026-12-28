const ease = n => {
  const t = Math.max(0, Math.min(1,n));
  return t*t*(3-2*t);
};
const pulse = (t,a,b,edge) => ease((t-a)/edge)*ease((b-t)/edge);

// A short look and a hand gesture ride on top of each existing stride.
// No gesture can change the character's speed, position or schedule.
export function residentGesture(gait, seconds, index, greeting, neighbour, shopping, rain, bearing = 0, wave = true) {
  const p=gait.gesture ??= {};
  p.lift=p.wave=p.reach=p.yaw=p.pitch=p.lean=0;
  p.nod=0;
  if (greeting!=null && greeting>=0 && greeting<1.65) {
    // Notice the other walker first. A short nod works with both hands
    // occupied; only familiar neighbours with a free hand raise it.
    p.yaw=bearing*.52*pulse(greeting,0,1.46,.28);
    p.nod=(wave ? .11 : .17)*pulse(greeting,.2,.86,.30);
    p.pitch=p.nod+(rain ? .07+.027*Math.cos(seconds*1.8+index) : 0);
    if(wave){
      p.lift=pulse(greeting,.13,1.65,.36);
      p.wave=Math.sin((greeting-.13)*9.6)*p.lift;
    }
  } else if (neighbour?.action==='meal') {
    const talk=.5+.5*Math.cos(seconds*1.65+(neighbour.guest?Math.PI:0));
    p.yaw=bearing*(.18+talk*.32);
    p.pitch=.095*Math.sin(seconds*5)*talk+.04;
  } else if (neighbour?.point && !neighbour.location) {
    const age=neighbour.elapsed;
    const near=pulse(age,5.1,17.54,.75);
    if(neighbour.playing) {
      p.pitch=-.21*Math.abs(Math.sin((age-8)*Math.PI));
    } else {
      const listen=.5+.5*Math.sin(age*1.85+(neighbour.guest?Math.PI:0));
      p.yaw=.48*bearing*near*(.3+.7*listen);
      p.pitch=near*(rain?-.12:.065*Math.sin(age*4)*listen);
      p.lean=near*(rain ? .047 : .024)*bearing;
    }
  } else if (shopping) {
    const t=shopping.progress, side=index%2?-1:1;
    if(shopping.phase==='browse') {
      const scan=pulse(t,.32,1,.16);
      p.yaw=.29*side*Math.sin((t-.44)*8)*scan;
      p.pitch=.13*scan;
    } else if(shopping.phase==='queue') {
      const waiting=pulse(t,.53,.79,.065);
      p.yaw=.235*side*waiting;
      p.lean=.046*side*waiting;
    } else if(shopping.phase==='checkout') {
      p.pitch=.14*pulse(t,.15,.77,.14);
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
  const weight=p.lift+p.reach;
  p.x=x+(.105*p.lift+.044*p.wave-.032*p.reach)/scale;
  p.y=y+(shoulderHeight-y)*weight+(.12*p.lift-.117*p.reach)/scale;
  p.z=z*(1-weight)+(.108*p.lift+.173*p.reach+.412*p.lift*(1-p.lift))/scale;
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
