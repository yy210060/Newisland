// Estimate a short lead along a pan. A guided move already knows its final
// target. Only warm the latest destination, never a queue of old positions.
export function approach({streets,school,classroom,pets,enqueue,available}){
  let last=-Infinity,x,z,queued=false,allowed=false,scale=0;
  const ahead={x:0,z:0};
  function prepare(){
    queued=false;
    if(!allowed || !available())return;
    pets(ahead);
    if(scale>=2.65 && Math.hypot(ahead.x-school.x,ahead.z-school.z)<17){
      if(classroom())return;
    }
    if(scale<1.72)return;
    let next,best=Infinity;
    for(const item of streets){
      if(!item.create)continue;
      const island=item.island;
      const distance=Math.hypot(island.x-ahead.x,island.z-ahead.z);
      if(distance<best && distance<island.radius+18){
        best=distance;
        next=item;
      }
    }
    if(next){
      // The normal visibility pass still decides when to reveal the kerb.
      next.edges=next.create();
      if(next.edges)next.edges.visible=false;
      next.create=null;
    }
  }
  return (time,target,zoom,move,active)=>{
    allowed=active;
    if(!active){last=-Infinity;return;}
    const elapsed=time-last;
    if(elapsed<94)return;
    const dx=target.x-x,dz=target.z-z;
    const lead=elapsed<360?Math.min(155/elapsed,8/Math.max(.01,Math.hypot(dx,dz))):0;
    x=target.x;z=target.z;
    last=time;
    scale=zoom;
    ahead.x=move?.x??(lead?x+lead*dx:x);
    ahead.z=move?.z??(lead?z+lead*dz:z);
    if(!queued){queued=true;enqueue(prepare);}
  };
}
