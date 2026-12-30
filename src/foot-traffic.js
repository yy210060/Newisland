import {MathUtils} from 'three';
import {crowdGrid,reach} from './crowd-space.js';
import {crossingAt,deckLimit} from './passing-bounds.js';
import {groundById} from './islands.js';
import {outdoorFootprints} from './outdoor-paths.js';
import {bridgeLobbies} from './bridges.js';

const obstacles=[...groundById.values()].flatMap(outdoorFootprints);
for(const {base:{x,z}} of bridgeLobbies.values())obstacles.push({minX:x-1.32,maxX:x+1.32,minZ:z-1.32,maxZ:z+1.32});

function level(ground,p,dx,dz){
  const hit=ground.sample(p.x+dx,p.z+dz,p.y);
  return hit && Math.abs(hit.y-p.y)<=.13;
}

// Previous-frame, unshifted centre lines make passing symmetric. The schedule
// and boarding points always use the original path. No frame-to-frame drift.
export function passingSpace(boxes=obstacles){
  let previous=crowdGrid(),current=crowdGrid(),ground;
  const slots=[],visitors=new WeakMap();

  // Visitors and scene staff are read-only. We predict their next step from
  // the actual feet, never from a name tag or the camera's target.
  function contact(actor,p,radius,now) {
    let seen=visitors.get(actor);
    if(!seen)visitors.set(actor,seen={});
    const dt=(now-seen.time)*.001, dx=p.x-seen.x,dz=p.z-seen.z;
    const d=Math.hypot(dx,dz);
    const moving=dt>0 && dt<.45 && d>.0001 && d<1.2;
    seen.x=p.x;seen.y=p.y;seen.z=p.z;seen.radius=radius;
    seen.fx=moving?dx/d:0;seen.fz=moving?dz/d:0;
    seen.speed=moving?Math.min(d/dt,4):0;
    seen.time=now;
    previous.add(seen);
  }
  function begin(now,visitor,staff,wheelchair=false){
    [previous,current]=[current,previous];
    current.clear();
    ground=visitor?.crowdGround;
    if(visitor?.feet && !visitor.onBoard && !visitor.ridingLift && !visitor.insideRoom)
      contact(visitor,visitor.feet,wheelchair ? .36 : .305,now);
    if(staff)for(const {actor,feet} of staff)contact(actor,feet,.26*(actor.scale??1),now);
  }
  function pass(index,p,now,body,move=true){
    const radius=body?.radius??.315;
    if(!radius){slots[index]=null;return;}
    const last=slots[index]??={};
    const dx=p.x-last.x,dz=p.z-last.z,dt=(now-last.time)*.001;
    const ds=Math.sqrt(dx*dx+dz*dz);
    const valid=dt>=0 && dt<.45 && ds<1.2 && Math.abs(last.y-p.y)<.14;
    last.time=now;last.x=p.x;last.y=p.y;last.z=p.z;
    if(!ds && !dt && move && last.active){
      p.x+=last.ox;p.z+=last.oz;
      current.add(last.active);
      return;
    }
    const moving=valid && move && ds>.0001;
    const fx=moving?dx/ds:0,fz=moving?dz/ds:0;
    const line=(last.buffers??=[{},{}])[last.parity=1-(last.parity??0)];
    line.x=p.x;line.y=p.y;line.z=p.z;line.fx=fx;line.fz=fz;line.index=index;
    line.speed=moving?ds/Math.max(.001,dt):0;
    line.time=now;line.radius=radius;
    line.moving=moving;
    line.pending=move && !valid;
    line.umbrella=body?.umbrella;
    line.chair=body?.person?.usesWheelchair;
    line.fallback=body?.fallback;
    line.person=body?.person?.id;
    line.companion=body?.companion;
    current.add(line);
    last.active=line;
    if(!moving){last.delay=last.shift=last.ox=last.oz=0;return;}
    let space=0,lane=0,yielding=false,fixed=false,brake=0;
    for(const other of previous.near(p)){
      // Unscheduled background walkers take the detour themselves. They
      // never displace a booked commute or a scripted reply to a neighbour.
      if(index===other.index || other.pending || !line.fallback && other.fallback)continue;
      if(line.companion && line.companion===other.person ||
          other.companion && other.companion===line.person)continue;
      const x=other.x-p.x,z=other.z-p.z;

      const front=x*fx+z*fz, side=x*fz-z*fx;
      const gap=radius+other.radius;
      const comfort=gap+.19+(line.umbrella && other.umbrella ? .56 : 0);
      // A wheelchair keeps a straighter course. The other participant
      // clears the matching share of the passing space.
      const give=!!line.chair===!!other.chair ? 0 : line.chair ? -.12 : .12;
      // A person at a desk, a visitor or a shopkeeper cannot be counted on
      // to move out of the way. Take the whole detour and ease back behind.
      if(!other.moving || line.fallback && !other.fallback){
        const ux=other.speed*other.fx,uz=other.speed*other.fz;
        const vx=line.speed*fx-ux,vz=line.speed*fz-uz;
        const rate=Math.hypot(vx,vz);
        if(other.speed>.15 && rate>.10){
          // A moving visitor may cross the street, not just walk towards
          // us. Project the closest encounter on the relative trajectory.
          // Take the full detour, combining a sidestep with a shorter stride.
          const closest=(x*vx+z*vz)/(rate*Math.max(rate,1.35));
          const cross=(x*vz-z*vx)/rate;
          if(closest< -1.25 || closest>2 || Math.abs(cross)>gap+.12)continue;
          const along=(fx*vz-fz*vx)/rate;
          const direction=Math.abs(cross)>.055 ? -Math.sign(cross) : along<0 ? 1 : -1;
          const scale=(gap+.115-Math.abs(cross))*(1-MathUtils.smoothstep(closest,.40,2))*
            MathUtils.smoothstep(closest,-1.25,-.42);
          if(scale>Math.hypot(space,brake)){
            brake=-direction*along*scale;
            space=direction*(fx*vx+fz*vz)/rate*scale;
            fixed=true;
          }
        }else if(front>=-1.15 && Math.abs(side)<gap+.14){
          const amount=(side<-.06?1:-1)*(gap+.088-Math.min(gap,Math.abs(side)))*
            (1-MathUtils.smoothstep(front,.72,reach))*MathUtils.smoothstep(front,-1.15,-.35);
          if(Math.abs(amount)>Math.hypot(space,brake)){
            space=amount;
            brake=0;
            yielding=front>.31;
            fixed=true;
          }
        }
        continue;
      }
      const alignment=other.fx*fx+other.fz*fz;
      if(alignment>.86){
        // Rank overlapping walkers consistently, even when their speeds tie.
        // Keep existing lanes if they already leave shoulder clearance.
        if(Math.abs(side)<comfort){
          const sign=Math.abs(side)>.07?Math.sign(-side):Math.sign(index-other.index);
          if(front>.31)yielding=true;
          lane+=sign*((comfort+.04)*.5-.5*Math.abs(side))*(1-MathUtils.smoothstep(Math.abs(front),.24,1.14));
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
        if(clearance>comfort-.07)continue;
        // Only an exact tie needs the convention of both turning right.
        const turn=(fz*sx-fx*sz)>1e-6?-1:1;
        const amount=(comfort+.26)*.5*turn*(1-MathUtils.smoothstep(clearance,0,comfort-.07))*
          (1-MathUtils.smoothstep(closest,.24,1.5))*MathUtils.smoothstep(closest,-.75,-.21);
        if(Math.abs(amount)>Math.abs(space))space=amount;
        continue;
      }
      if(front>reach || front< -1.35 || Math.abs(side)>gap)continue;
      if(front>.31 && (give>0 || !give && index>other.index))yielding=true;
      // Choose the nearer edge. Head-on pairs both keep to their right.
      const amount=(side<-.12?1:-1)*(.5*comfort+give-.22*Math.abs(side))*
        (1-MathUtils.smoothstep(front,.6,reach))*MathUtils.smoothstep(front,-1.35,-.36);
      if(Math.abs(amount)>Math.abs(space))space=amount;
    }
    if(Math.abs(lane)>Math.abs(space))space=MathUtils.clamp(lane,-.7,.7);
    if(!space && !brake && !last.ox && !last.oz && !last.delay)return;
    const span=boxes===obstacles ? crossingAt(p) : null;
    // Do not commit to the railing side of a stationary obstruction.
    // In free walk also consult the real scenery, including short fences.
    if(fixed && space){
      // Probe the full shoulder width early. Testing only this frame's
      // small shift can force a late reversal beside a stationary visitor.
      const clearance=Math.sign(space)*Math.max(Math.abs(space),radius+.395);
      const dx=fz*clearance,dz=-fx*clearance;
      const forward=deckLimit(span,p,dx,dz,radius);
      const reverse=deckLimit(span,p,-dx,-dz,radius);
      if(reverse>forward+.04 || ground && reverse>=forward &&
          !level(ground,p,dx,dz) && level(ground,p,-dx,-dz))space=-space;
    }
    const budget=body?.remaining??Infinity;
    const turn=ds*(body?.cycle ? .49 : fixed ? .91 : .68);
    const requested=MathUtils.clamp(space,last.shift-turn,last.shift+turn);
    const limit=deckLimit(span,p,requested*fz,-requested*fx,radius);
    let offset=requested*limit;
    let room=1;
    for(const b of boxes){
      const gap=Math.max(0,b.minX-p.x,p.x-b.maxX,b.minZ-p.z,p.z-b.maxZ);
      if(gap<.86)room=Math.min(room,MathUtils.smoothstep(gap,.08,.86));
    }
    // Let the lead walker or chair clear a pinch point. Borrow only a
    // fraction of a stride and repay it gradually before boarding or arrival.
    const wait=yielding && Math.abs(space)>.12 && (limit<.85 || room<.72);
    last.delay=Math.min(.58,budget*.45,Math.max(0,last.delay+ds*(wait ? .72 : -.4)));
    offset*=room*MathUtils.smoothstep(budget,0,.75);
    const lag=MathUtils.clamp(last.delay+brake*room,-.52,.78)*MathUtils.smoothstep(budget,0,.75);
    const ox=offset*fz-lag*fx,oz=-offset*fx-lag*fz;
    const delta=Math.hypot(ox-last.ox,oz-last.oz);
    const ease=Math.min(1,ds*(wait || fixed ? .94 : .72)/Math.max(delta,.00001));
    last.shift=offset;
    last.ox+=ease*(ox-last.ox);last.oz+=ease*(oz-last.oz);
    const legal=deckLimit(span,p,last.ox,last.oz,radius);
    last.ox*=legal;last.oz*=legal;
    if(ground && !level(ground,p,last.ox,last.oz)){
      // Back up to the last safe point instead of jumping to the path centre.
      let lo=0,hi=1;
      for(let i=0;i<5;i++){
        const k=(lo+hi)*.5;
        if(level(ground,p,last.ox*k,last.oz*k))lo=k;
        else hi=k;
      }
      last.ox*=lo;last.oz*=lo;last.shift*=lo;
    }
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
