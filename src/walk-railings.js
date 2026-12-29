import {Vector3} from 'three';
import {railRuns} from './rail-footprints.js';

const cell = n=>Math.floor(n/3);
const key = (x,z)=>x+z*1024;

// Query a visitor's horizontal footprint against actual rail segments.
// Sample the rail's interpolated height at the closest point on its run:
// a sloping handrail can cross a lower sidewalk without sealing either.
export function createWalkRailings(roots=[]) {
  const bins=new Map(), a=new Vector3(), b=new Vector3();
  function index(owner) {
    const runs=railRuns.get(owner);
    if (!runs) return;
    owner.updateWorldMatrix(true,false);
    const matrix=owner.matrixWorld;
    for (const row of runs) {
      a.fromArray(row).applyMatrix4(matrix);
      b.fromArray(row,3).applyMatrix4(matrix);
      const dx=b.x-a.x, dz=b.z-a.z, len=dx*dx+dz*dz;
      const r=.13+row[6]*.5;
      const segment={x:a.x,y:a.y,z:a.z,dx,dy:b.y-a.y,dz,inv:len>0?1/len:0,r2:r*r};
      const maxX=cell(Math.max(a.x,b.x)+r), maxZ=cell(Math.max(a.z,b.z)+r);
      for (let i=cell(Math.min(a.x,b.x)-r);i<=maxX;i++) {
        for (let j=cell(Math.min(a.z,b.z)-r);j<=maxZ;j++){
          const id=key(i,j);
          if (!bins.has(id)) bins.set(id,[]);
          bins.get(id).push(segment);
        }
      }
    }
  }
  for(const root of roots) root.traverse(index);

  return (x,y,z)=>{
    const candidates=bins.get(key(cell(x),cell(z)));
    if (!candidates) return false;
    for(const s of candidates) {
      const u=x-s.x,v=z-s.z;
      const t=Math.min(1,Math.max(0,(u*s.dx+v*s.dz)*s.inv));
      const height=s.y+t*s.dy-y;
      if (height<.035 || height>1.16) continue;
      if ((u-s.dx*t)**2+(v-s.dz*t)**2<s.r2) return true;
    }
    return false;
  };
}
