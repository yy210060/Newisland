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
    line.speed=ds/Math.max(.001,dt);
    line.time=now;
    current.push(line);
    last.active=line;
    let space=0,lane=0;
    for(const other of previous){
      if(index===other.index)continue;
      const x=other.x-p.x,z=other.z-p.z;
      if(x*x+z*z>near*near)continue;
      const front=x*fx+z*fz, side=x*fz-z*fx;
      const alignment=other.fx*fx+other.fz*fz;
      if(alignment>.86){
        // Rank overlapping walkers consistently, even when their speeds tie.
        // Keep existing lanes if they already leave shoulder clearance.
        if(Math.abs(side)<.79){
          const sign=Math.abs(side)>.07?Math.sign(-side):Math.sign(index-other.index);
          lane+=sign*(.43-.5*Math.abs(side))*(1-MathUtils.smoothstep(Math.abs(front),.24,1.14));
        }
        continue;
      }
      if(alignment>-.78){
        // Compare both centre lines at the same time. Mixing the other
        // walker's previous position with ours can reverse who goes first.
        const lag=(now-other.time)*.001;
        if(lag<0||lag>=.45)continue;
        const ux=other.speed*other.fx,uz=other.speed*other.fz;
        const rx=x+ux*lag,rz=z+uz*lag;
        const vx=line.speed*fx-ux,vz=line.speed*fz-uz;
        const closest=(rx*vx+rz*vz)/(vx*vx+vz*vz);
        if(closest<-.75||closest>1.5)continue;
        const sx=rx-vx*closest,sz=rz-vz*closest;
        const clearance=Math.hypot(sx,sz);
        if(clearance>.75)continue;
        // Only an exact tie needs the convention of both turning right.
        const turn=(fz*sx-fx*sz)>1e-6?-1:1;
        const amount=.54*turn*(1-MathUtils.smoothstep(clearance,0,.75))*
          (1-MathUtils.smoothstep(closest,.24,1.5))*MathUtils.smoothstep(closest,-.75,-.21);
        if(Math.abs(amount)>Math.abs(space))space=amount;
        continue;
      }
      if(front>near || front< -1.35 || Math.abs(side)>.55)continue;
      // Choose the nearer edge. Head-on pairs both keep to their right.
      const amount=(side<-.12?1:-1)*(.41-.22*Math.abs(side))*
        (1-MathUtils.smoothstep(front,.6,near))*MathUtils.smoothstep(front,-1.35,-.36);
      if(Math.abs(amount)>Math.abs(space))space=amount;
    }
    if(Math.abs(lane)>Math.abs(space))space=MathUtils.clamp(lane,-.7,.7);
    let offset=MathUtils.clamp(space,last.shift-ds*.68,last.shift+ds*.68);
    if(offset)for(const b of boxes){
      const gap=Math.max(0,b.minX-p.x,p.x-b.maxX,b.minZ-p.z,p.z-b.maxZ);
      if(gap<.86)offset*=MathUtils.smoothstep(gap,.08,.86);
    }
    // Rotate the offset gradually around a corner instead of popping the
    // whole body from one edge of a pavement to the other.
    const ox=offset*fz,oz=-offset*fx;
    const delta=Math.hypot(ox-last.ox,oz-last.oz);
    const ease=Math.min(1,ds*.72/Math.max(delta,.00001));
    last.shift=offset;
    last.ox+=ease*(ox-last.ox);last.oz+=ease*(oz-last.oz);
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
