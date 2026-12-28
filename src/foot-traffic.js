import {MathUtils} from 'three';
import {groundById} from './islands.js';
import {outdoorFootprints} from './outdoor-paths.js';
import {bridgeLobbies} from './bridges.js';

const obstacles=[...groundById.values()].flatMap(outdoorFootprints);
for(const {base:{x,z}} of bridgeLobbies.values())obstacles.push({minX:x-1.32,maxX:x+1.32,minZ:z-1.32,maxZ:z+1.32});

// Previous-frame, unshifted centre lines make passing symmetric. The schedule
// and boarding points always use the original path. No frame-to-frame drift.
export function passingSpace(boxes=obstacles){
  let previous=[],current=[];
  const slots=[],near=2.8;
  function begin(){
    [previous,current]=[current,previous];
    current.length=0;
  }
  function pass(index,p,now){
    const last=slots[index]??={};
    const dx=p.x-last.x,dz=p.z-last.z,dt=(now-last.time)*.001;
    const ds=Math.sqrt(dx*dx+dz*dz);
    const valid=dt>=0 && dt<.45 && ds<1.2 && Math.abs(last.y-p.y)<.015;
    last.time=now;last.x=p.x;last.y=p.y;last.z=p.z;
    if(!valid){last.shift=last.ox=last.oz=0;last.active=null;return;}
    if(!ds && !dt){
      p.x+=last.ox||0;p.z+=last.oz||0;
      if(last.active)current.push(last.active);
      return;
    }
    if(ds<.0001){last.shift=last.ox=last.oz=0;last.active=null;return;}
    const fx=dx/ds,fz=dz/ds;
    const line=(last.buffers??=[{},{}])[last.parity=1-(last.parity??0)];
    line.x=p.x;line.z=p.z;line.fx=fx;line.fz=fz;line.index=index;
    current.push(line);
    last.active=line;
    let space=0;
    for(const other of previous){
      if(index===other.index || other.fx*fx+other.fz*fz>-.78)continue;
      const x=other.x-p.x,z=other.z-p.z;
      const front=x*fx+z*fz, side=x*fz-z*fx;
      if(front>near || front< -1.35 || Math.abs(side)>.55)continue;
      // Choose the nearer edge. Head-on pairs both keep to their right.
      const amount=(side<-.12?1:-1)*(.41-.22*Math.abs(side))*
        (1-MathUtils.smoothstep(front,.6,near))*MathUtils.smoothstep(front,-1.35,-.36);
      if(Math.abs(amount)>Math.abs(space))space=amount;
    }
    let offset=MathUtils.clamp(space,last.shift-ds*.61,last.shift+ds*.61);
    if(offset)for(const b of boxes){
      const gap=Math.max(0,b.minX-p.x,p.x-b.maxX,b.minZ-p.z,p.z-b.maxZ);
      if(gap<.86)offset*=MathUtils.smoothstep(gap,.08,.86);
    }
    last.shift=offset;
    last.ox=offset*fz;last.oz=-offset*fx;
    p.x+=last.ox;p.z+=last.oz;
  }
  return {begin,pass};
}

// Ignore lift movement, instant jumps, stairs with explicit treads and changes
// of pose. Smooth by distance travelled so the effect survives low frame rates.
export function walkingGrade(last,rise,distance,active){
  if(!active || distance>.9 || Math.abs(rise)>.48)return 0;
  if(distance<.0001)return Math.abs(rise)<.0001 ? last??0 : 0;
  const next=MathUtils.clamp(rise/distance,-.4,.4);
  return MathUtils.lerp(last??0,next,1-Math.exp(-distance*14));
}
