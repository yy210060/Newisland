// Keep a four-entry nearest list. The lighting radius, number of active
// lights, tie order and falloff stay identical to the original full sort.
export function lampSearch(anchors){
  const cells=new Map(),radius=19;
  const key=(x,z)=>x*65536+z;
  for(const [index,point] of anchors.entries()){
    const cell=key(Math.floor(point[0]/radius),Math.floor(point[2]/radius));
    let list=cells.get(cell);
    if(!list)cells.set(cell,list=[]);
    list.push({point,index});
  }
  const distances=new Float64Array(4),order=new Int32Array(4),nearest=[];
  let priorX,priorZ;
  return ({x,z})=>{
    if(x===priorX&&z===priorZ)return nearest;
    priorX=x;priorZ=z;
    const col=Math.floor(x/radius),row=Math.floor(z/radius);
    nearest.length=0;
    for(let a=col-1;a<=col+1;a++)for(let b=row-1;b<=row+1;b++){
      const cell=cells.get(key(a,b));
      if(!cell)continue;
      for(const {point,index} of cell){
        const d=(point[0]-x)**2+(point[2]-z)**2;
        if(d>=radius*radius)continue;
        let slot=nearest.length;
        while(slot>0&&(distances[slot-1]>d||distances[slot-1]===d&&order[slot-1]>index)){
          if(slot<4){
            nearest[slot]=nearest[slot-1];
            order[slot]=order[slot-1];
            distances[slot]=distances[slot-1];
          }
          slot--;
        }
        if(slot<4){nearest[slot]=point;order[slot]=index;distances[slot]=d;}
      }
    }
    return nearest;
  };
}
