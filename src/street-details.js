import { Color } from 'three';
import { streetLayout } from './street-layout.js';
import { elevation } from './terrain.js';
import { usesNaturalSurface } from './city-surfaces.js';
import { outdoorFootprints } from './outdoor-paths.js';
import { memorialId } from './memorial.js';

const iron = new Color('#5a6669'), recess = new Color('#273339');
const ochre = new Color('#dda242');
const brass = new Color('#c39a58'), reflector = new Color('#fbd992');
const mix = (a,b,t) => a.map((v,i)=>v+(b[i]-v)*t);

// Replace a portion of the stone itself. The slots have a recessed floor
// and vertical sides, so there is no decal or overlapping face to shimmer.
export function drainCover([a,b,c,d], tone, face) {
  const point=(u,v)=>mix(mix(a,b,u),mix(d,c,u),v);
  const quad=(s,t,l,r)=>[point(s,l),point(t,l),point(t,r),point(s,r)];
  const from=.26, to=.84, lip=.16;
  face(quad(0,from,0,1),tone);
  face(quad(to,1,0,1),tone);
  // Two brass end fasteners hold the shoulders of the removable grid.
  for(const edge of [0,1-lip]){
    const stop=edge+lip, block=.037;
    face(quad(from,from+block,edge,stop),.91,brass);
    face(quad(from+block,to-block,edge,stop),.83,iron);
    face(quad(to-block,to,edge,stop),.91,brass);
  }
  const low = p=>[p[0],1.658,p[2]];
  face(quad(from,to,lip,1-lip).map(low),.68,recess);
  const step=(to-from)/13;
  for(let i=0;i<13;i++){
    const bar=quad(from+i*step,from+(i+1)*step,lip,1-lip);
    if(i%2===0) face(bar,i%4===0?1.19:.92,iron);
    else for(let j=0;j<4;j++){
      const p=bar[j], q=bar[(j+1)%4];
      face([p,q,low(q),low(p)],.65,iron);
    }
  }
}

// Set two iron-seated lenses into a turning stone. The subdivision
// replaces the top face and shares its perimeter, including the taper.
export function cornerStone([a,b,c,d], tone, face) {
  const stops = [0,.31,.36,.46,.54,.64,.69,1];
  const strip = [null,iron,reflector,iron,reflector,iron,null];
  for(let i=0;i<strip.length;i++) {
    const from=stops[i], to=stops[i+1];
    face([mix(a,b,from),mix(a,b,to),mix(d,c,to),mix(d,c,from)],
      strip[i]?1:tone,strip[i]??undefined);
  }
}

// Use the actual widening walk between a path junction and the elevator.
// The ribs run toward the door and terminate in a transverse warning field.
export function liftGuidance(island,face) {
  if(island.biome==='beach' || island.id===memorialId) return;
  const walk=streetLayout(island).walks.find(w=>w.taper);
  if(!walk || walk.taper<.70) return;
  const [[x,z],[u,v]]=walk.lines[0], length=Math.hypot(u-x,v-z);
  const dx=(u-x)/length, dz=(v-z)/length;
  const at=(s,r,h)=>[x+dx*s-dz*r,1.65+h,z+dz*s+dx*r];
  const boxes=outdoorFootprints(island);
  for(const s of [0,walk.taper/2,walk.taper]) for(const r of [-.38,0,.38]){
    const [px,,pz]=at(s,r,0);
    if(Math.abs(elevation(px,pz,island)-1.65)>.002 || usesNaturalSurface(island,px,pz) ||
      boxes.some(b=>island.x+px>b.minX && island.x+px<b.maxX &&
        island.z+pz>b.minZ && island.z+pz<b.maxZ)) return;
  }
  function stud(s,r,halfLength,halfWidth) {
    const ring=(inset,h)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>
      at(s+a*(halfLength-inset),r+b*(halfWidth-inset),h));
    const top=ring(.009,.019), foot=ring(0,-.004);
    face(top,1,ochre);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      face([foot[i],foot[j],top[j],top[i]],.7,ochre);
    }
  }
  for(const r of [-.095,0,.095]) stud((walk.taper-.30)/2,r,(walk.taper-.38)/2,.027);
  for(const s of [walk.taper-.205,walk.taper-.106]) for(let j=-3;j<=3;j++) stud(s,j*.098,.032,.032);
}
