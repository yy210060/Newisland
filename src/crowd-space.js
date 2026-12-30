// Ground-plane clearance in scene units, independent of LOD, zoom and pose.
// A raised umbrella reserves headroom when passing, not a larger footprint
// through narrow gates. A cycle needs more stopping distance than a walker.
export function bodyRadius(person,cycle=false){
  if(person.kind==='cat')return .195;
  if(person.kind==='dog')return .245;
  if(person.usesWheelchair)return .36;
  if(cycle)return .395;
  return .315;
}

export const reach=3.2;
const cell=n=>Math.floor(n/reach);
const key=(x,z)=>x+z*1024;

// Read only last frame's unshifted paths. Each character therefore sees the
// same crowd, regardless of the order in which their bodies are animated.
// Reuse buckets and the scratch list across frames, including phone views.
export function crowdGrid(){
  const bins=new Map(),active=[],nearby=[];
  function clear(){
    for(const bin of active)bin.length=0;
    active.length=0;
  }
  function add(line){
    const k=key(cell(line.x),cell(line.z));
    let bucket=bins.get(k);
    if(!bucket)bins.set(k,bucket=[]);
    if(!bucket.length)active.push(bucket);
    bucket.push(line);
  }
  function near(p){
    nearby.length=0;
    const x=cell(p.x),z=cell(p.z);
    for(let i=x-1;i<=x+1;i++)for(let j=z-1;j<=z+1;j++){
      const bucket=bins.get(key(i,j));
      if(!bucket)continue;
      for(const line of bucket){
        if(Math.abs(p.y-line.y)>.42)continue;
        if((line.x-p.x)**2+(line.z-p.z)**2<=reach*reach)nearby.push(line);
      }
    }
    return nearby;
  }
  return {clear,add,near};
}
