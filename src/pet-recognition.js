import {MathUtils} from 'three';
import {memorialIsland} from './islands.js';
import {distanceToFootway} from './outdoor-paths.js';

// A nearby person can be between two network nodes. Stop just short of
// their actual feet instead of passing them to reach the nearest junction.
// Only shorten a route on one or two contiguous, level pavement segments.
export function localApproach(loop,point,owner){
  if(Math.abs(point.y-1.7)>.02 || Math.abs(owner.y-1.7)>.02 || point.distanceToSquared(owner)>16)return;
  const on=(p,a,b)=>distanceToFootway(p.x,p.z,a,b)<.025;
  const n=loop.length-1;
  for(let i=0;i<n;i++){
    const a=loop[i],b=loop[i+1];
    if(!on(point,a,b))continue;
    if(on(owner,a,b))return [point.clone(),owner.clone()];
    if(on(owner,loop[(i+n-1)%n],a))return [point.clone(),a,owner.clone()];
    if(on(owner,b,loop[(i+2)%n]))return [point.clone(),b,owner.clone()];
  }
}

// Remember a second encounter with a local walker, never two consecutive
// frames of one encounter. Nothing is attached to a claim or saved to disk.
export function petRecognition(){
  const seen=new Map();
  let next=0,until=0,start=-Infinity,friend,nearbyOwner;
  return function notice(seconds,point,ahead,people,owner){
    if(!people && !owner){
      friend=null;
      nearbyOwner=null;
      return;
    }
    if(!owner)nearbyOwner=null;
    if(owner){
      const d2=point.distanceToSquared(owner);
      if(d2>4**2)nearbyOwner=null;
      if(nearbyOwner!==owner && d2<3.6**2){
        nearbyOwner=owner;
        friend={point:owner,owner:true};
        start=seconds;
      }
    }else if(!friend && seconds>=next && seconds>=until){
      next=seconds+.22;
      const ax=ahead.x-point.x, az=ahead.z-point.z;
      for(const target of people){
        const other=target.feet;
        if(Math.abs(other.y-point.y)>.12 || point.distanceToSquared(other)>3.1**2)continue;
        const last=seen.get(target.person.id);
        seen.set(target.person.id,seconds);
        if(last==null || seconds-last<12)continue;
        const dx=other.x-point.x,dz=other.z-point.z;
        const forward=dx*ax+dz*az;
        if(forward<.7 || Math.abs(dx*az-dz*ax)>1.12)continue;
        friend={point:other,target};
        start=seconds;
        until=seconds+18;
        break;
      }
    }
    if(!friend)return;
    const other=friend.point,age=seconds-start;
    if(age<0 || age>2.58 || (friend.owner ? owner!==other : owner || !people.includes(friend.target)) ||
       Math.abs(point.y-other.y)>.12 || point.distanceToSquared(other)>4**2 ||
       (point.x-memorialIsland.x)**2+(point.z-memorialIsland.z)**2<(memorialIsland.radius+3)**2){
      friend=null;
      return;
    }
    friend.weight=MathUtils.smoothstep(age,0,.32)*(1-MathUtils.smoothstep(age,1.63,2.58));
    return friend;
  };
}

export function lookUp(p,friend,point,angle,seconds,cat){
  const {weight,point:other}=friend;
  const dx=other.x-point.x,dz=other.z-point.z;
  const side=dx*Math.cos(angle)-dz*Math.sin(angle);
  const front=dx*Math.sin(angle)+dz*Math.cos(angle);
  const look=weight*MathUtils.smoothstep(front,-.37,.28);
  p.focus=Math.max(p.focus,look);
  p.turn+=look*MathUtils.clamp(Math.atan2(side,front),-.58,.58);
  p.nod-=look*(.23+.13*(1-MathUtils.smoothstep(front,.6,2)));
  p.roll+=look*(cat?.11:.18)*Math.sin(seconds*3.2);
  p.upright+=weight*(cat?.86:.33);
  p.wag+=weight*(cat?.16:.44)*Math.sin(seconds*(cat?3.5:12));
}
