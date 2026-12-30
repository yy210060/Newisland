import {CatmullRomCurve3,Vector3} from 'three';
import {walkLoop} from '../routes.js';

export const parkID='sports-park';
export const parkOrigin=new Vector3(-98,1.7,112);
export const parkLanding={x:parkOrigin.x,y:parkOrigin.y,z:parkOrigin.z-15.35,area:parkID,heading:Math.PI};

// The turn east of B1 lets both ramps climb at less than 1:12. Use the
// identical cross-sections for rendering, walk samples and the minimap.
const route=new CatmullRomCurve3([walkLoop('learning-island')[2],...[
  [-66,72],[-70,78],[-80,81],[-92,84],[-98,89],[parkOrigin.x,parkOrigin.z-15.6]
].map(([x,z])=>new Vector3(x,1.7,z))]);
export const parkBridge=route.getSpacedPoints(144);
export const deckHalf=1.12;
export const parkNormals=parkBridge.map((p,i,path)=>{
  const a=path[i-1]??p,b=path[i+1]??p;
  return new Vector3(b.z-a.z,0,a.x-b.x).normalize();
});

// On a curve the inside rail is shorter than the centreline. The run
// available for *both* triangles of a board is the smaller perpendicular
// distance between the two end sections, at either outer corner.
const lengths=[0];
for(let i=1;i<parkBridge.length;i++){
  const p=parkBridge[i-1],q=parkBridge[i],a=parkNormals[i-1],b=parkNormals[i];
  let run=Infinity;
  for(const edge of [-deckHalf,deckHalf]){
    const dx=q.x-p.x+edge*(b.x-a.x),dz=q.z-p.z+edge*(b.z-a.z);
    run=Math.min(run,a.x*dz-a.z*dx,b.x*dz-b.z*dx);
  }
  lengths.push(lengths[i-1]+run);
}
for(const [i,p] of parkBridge.entries()){
  const available=Math.min(lengths[i]-1.86,lengths.at(-1)-lengths[i]-1.55);
  p.y+=Math.min(1.8,.081*Math.max(0,available));
}
export function parkFloor(x,z){
  const u=Math.abs(x-parkOrigin.x),v=Math.abs(z-parkOrigin.z);
  return u<12.68&&v<15.68&&Math.hypot(Math.max(0,u-11),Math.max(0,v-14))<1.68;
}
