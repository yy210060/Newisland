// Snapshot visible feet once per moving frame. A slow frame may contain many
// short steps, but only the people within reach need a test at each step.
export function walkCrowd(scene){
  const nearby=[];
  let count=0,range,feet,radius;
  function consider(target,size){
    const p=target.feet;
    if(!p||!size||target.hidden)return;
    const gap=radius+size;
    if(Math.abs(p.x-feet.x)>range+gap||Math.abs(p.z-feet.z)>range+gap)return;
    const entry=nearby[count++]??={};
    entry.p=p;
    entry.limit=gap*gap;
  }
  function prepare(visitor,distance){
    count=0;
    if(visitor.insideRoom||visitor.onBoard||visitor.ridingLift)return;
    feet=visitor.feet;
    range=distance;
    radius=visitor.avatar?.usesWheelchair ? .36 : .305;
    for(const target of scene.walkResidents??[]){
      if(visitor.avatar?.id && visitor.avatar.id===target.person.id)continue;
      consider(target,target.radius);
    }
    for(const target of scene.walkPassengers??[])if(target.feet.y>=0)consider(target,target.radius);
    for(const target of scene.walkStaff??[])consider(target,.26*(target.actor.scale??1));
  }
  function obstacle(x,y,z){
    for(let i=0;i<count;i++){
      const {p,limit}=nearby[i];
      if(Math.abs(p.y-y)>.42)continue;
      const next=(x-p.x)**2+(z-p.z)**2;
      // A doorway spawn or moving neighbour may already overlap the visitor.
      // Never trap them there, or push them involuntarily when they are idle.
      if(next<limit && next<(feet.x-p.x)**2+(feet.z-p.z)**2-1e-10)return p;
    }
  }
  function slide(p,dx,dz,move){
    const x=feet.x-p.x,z=feet.z-p.z;
    const d=Math.hypot(x,z);
    if(!d)return false;
    const turn=dx*z-dz*x;
    const step=Math.hypot(dx,dz);
    const scale=step/d*(turn<0?-1:1);
    // Follow the tangent, rechecking ground, walls and everyone else. Try
    // the other shoulder near head-on, including small joystick errors.
    return move(z*scale,-x*scale) ||
      (Math.abs(turn)<.28*d*step && move(-z*scale,x*scale));
  }
  return {prepare,obstacle,slide};
}
