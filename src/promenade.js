import { walkWidths } from './path-widths.js';
import { terraces,turnWidth } from './terraces.js';
import { scooterClearings } from './scooter-bridge.js';
import * as THREE from 'three';
import { walkLoop } from './routes.js';
import { streetLayout, overlapsCorridor } from './street-layout.js';
import { outdoorFootprints } from './outdoor-paths.js';
import { forecourts } from './streetscape-plan.js';
import { elevation, shore } from './terrain.js';
import { usesNaturalSurface } from './city-surfaces.js';
import { memorialId } from './memorial.js';
import { cornerStone, drainCover } from './street-details.js';

const distance = (a,b) => Math.hypot(a[0]-b[0], a[1]-b[1]);
const mix = (a,b,t) => [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t];

// Round only the ring. Retain every branch endpoint, including detours and ramps.
export function promenade(island) {
  const { walks } = streetLayout(island);
  const ring = walkLoop(island.id).slice(0,-1).map(p => [p.x-island.x,p.z-island.z]);
  if (!ring.length || ['okinawa','beach','village'].includes(island.biome))
    return { walks, loop: [], landings: [] };
  const width=walkWidths(island.id).loop;
  const loop = [], landings = [];
  const branches = walks[0].lines.slice(ring.length);
  for (const [i,p] of ring.entries()) {
    const prev = ring[(i+ring.length-1)%ring.length], next = ring[(i+1)%ring.length];
    const l = distance(p,prev), r = distance(p,next);
    if (l < .001 || r < .001) continue;
    const trim = Math.min(1.42,.38*l,.38*r);
    const a = mix(p,prev,trim/l), b = mix(p,next,trim/r);
    // Limit deviation so the original walking centre remains on the paving.
    const limit = Math.min(1,.28/(.5*distance(p,mix(a,b,.5)) || .001));
    const start = mix(p,a,limit), end = mix(p,b,limit);
    for (let step=0; step<=5; step++) {
      const t = step/5;
      loop.push(mix(mix(start,p,t),mix(p,end,t),t));
    }
    if (branches.some(line => line.some(q => distance(q,p)<.01))) landings.push(p);
  }
  loop.push(loop[0]);
  return { loop, landings, walks: [{ width, lines:[loop] },
    { width:walks[0].width, lines:branches }, ...walks.slice(1)] };
}

const stone = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.82, side:THREE.DoubleSide });

// Each kerb is a low chamfered solid. Sample at equal arc intervals, leaving
// full-width gaps at crossings, doors, squares, natural banks and bridge heads.
export function kerbBlocks(island, plan) {
  const {loop,landings} = plan;
  if (!loop.length) return [];
  const routes = [...streetLayout(island).protectedRoutes];
  const t=Object.values(terraces).find(item=>item.island===island.id);
  if(t) routes.push({line:[[t.first,t.runZ+t.gap],[t.last+turnWidth,t.runZ+t.gap]],width:t.gap+.18});
  for (const {local:[x,z],size:[width,length]} of scooterClearings(island.id)) {
    if (width>length) routes.push({line:[[x-width/2,z],[x+width/2,z]],width:length});
    else routes.push({line:[[x,z-length/2],[x,z+length/2]],width});
  }
  const boxes = outdoorFootprints(island);
  const court = forecourts[island.id];
  const blocks = [];
  const inner=plan.walks[0].width/2+.025, outer=inner+.218;
  const lengths = [0];
  for (let i=1;i<loop.length;i++) lengths.push(lengths[i-1]+distance(loop[i-1],loop[i]));
  const total = lengths.at(-1), count = Math.ceil(total/.91);
  let j = 1;
  function at(s) {
    while (j<loop.length-1 && lengths[j]<s) j++;
    return mix(loop[j-1],loop[j],(s-lengths[j-1])/(lengths[j]-lengths[j-1] || 1));
  }
  const points = Array.from({length:count+1},(_,i)=>at(total*i/count));
  for (const side of [-1,1]) {
    const edge = points.map(([x,z],i)=>{
      const [ax,az]=points[(i+count-1)%count], [bx,bz]=points[(i+1)%count];
      const scale = side/(Math.hypot(bx-ax,bz-az)||1);
      return offset=>[x+(bz-az)*scale*offset,z-(bx-ax)*scale*offset];
    });
    const row = [];
    for (let i=0;i<count;i++) {
      const polygon=[edge[i](inner),edge[i+1](inner),edge[i+1](outer),edge[i](outer)];
      if (distance(polygon[0],polygon[1])<.42 || distance(polygon[2],polygon[3])<.38) continue;
      if (polygon.some(([x,z])=>
        Math.hypot(x,z/island.along) > .909*shore(Math.atan2(z/island.along,x),island.radius,island.seed) ||
        usesNaturalSurface(island,x,z) || Math.abs(elevation(x,z,island)-1.65)>.015 ||
        landings.some(p=>distance(p,[x,z])<inner+.4) ||
        (court && Math.abs(x-court[0])<court[2]/2+.17 && Math.abs(z-court[1])<court[3]/2+.17) ||
        boxes.some(b=>x+island.x>b.minX && x+island.x<b.maxX && z+island.z>b.minZ && z+island.z<b.maxZ))) continue;
      if (!routes.some(route=>overlapsCorridor(polygon,route))) row[i]=polygon;
    }
    for (const [i,polygon] of row.entries()) {
      if (polygon && (row[(i+count-1)%count] || row[(i+1)%count])) blocks.push(polygon);
    }
  }
  return blocks;
}

export function buildKerbs(island, blocks, pathTone, addGuidance) {
  if (!blocks.length) return;
  const positions=[], colors=[], indices=[];
  const tint = new THREE.Color(pathTone).lerp(new THREE.Color('#c4b7a1'),.57);
  function face(points,brightness,paint=tint) {
    const start=positions.length/3;
    for (const p of points) {
      positions.push(...p);
      colors.push(paint.r*brightness,paint.g*brightness,paint.b*brightness);
    }
    indices.push(start,start+1,start+2,start,start+2,start+3);
  }
  // Each run meets the paving with a dropped end stone. Use the shared
  // inner vertices, including the wrap at the start of the closed ring.
  const key = ([x,z]) => Math.round(x*1000) + ',' + Math.round(z*1000);
  const starts = new Map(blocks.map(p => [key(p[0]),p]));
  const ends = new Map(blocks.map(p => [key(p[1]),p]));
  const urban = island.id!==memorialId && island.biome!=='beach';
  // Only the low end of a sufficiently long run can take a slotted stone.
  // Everything, including the grate, stays in the existing kerb footprint.
  const drains=new Set();
  if(urban) for(const poly of blocks){
    const next=starts.get(key(poly[1]));
    if(ends.has(key(poly[0])) || !next || !starts.has(key(next[1]))) continue;
    if(Math.min(distance(poly[0],poly[1]),distance(poly[2],poly[3]))<.68) continue;
    // One inlet per catchment. Avoid doubles on opposite sides of a path.
    if(![...drains].some(other=>distance(poly[0],other[0])<6)) drains.add(poly);
  }
  for (const [i,poly] of blocks.entries()) {
    const openStart = !ends.has(key(poly[0]));
    const openEnd = !starts.has(key(poly[1]));
    const inlet=drains.has(poly), afterDrain=drains.has(ends.get(key(poly[0])));
    const tone=.75+.12*Math.sin(i*74.31+island.seed);
    function row(y,inset,end,low = y,neck = y) {
      return poly.map((p,k)=>{
        const [x,z]=mix(mix(p,poly[k^1],end),mix(poly[k^3],poly[k^2],end),inset);
        const start = k===0 || k===3;
        const dropped = start ? openStart : openEnd;
        return [x,dropped ? low : (start ? afterDrain : inlet) ? neck : y,z];
      });
    }
    const bottom=row(1.617,0,.006);
    const shoulder=row(1.759,0,.006,1.655,1.687), top=row(1.814,.16,.043,1.671,1.714);
    const before=ends.get(key(poly[0])), next=starts.get(key(poly[1]));
    // Compare the two tangent directions at a bend. Only inlay solid
    // stones at full height, never the accessible dropped transitions.
    let reflector=false;
    if (urban && before && next && !inlet && !afterDrain) {
      const a=before[0], b=poly[0], c=poly[1], d=next[1];
      const bend=((b[0]-a[0])*(d[1]-c[1])-(b[1]-a[1])*(d[0]-c[0]))/
        (distance(a,b)*distance(c,d));
      reflector=Math.abs(bend)>.326 && i%2===0;
    }
    if(inlet) drainCover(top,tone*1.13,face);
    else if(reflector) cornerStone(top,tone*1.13,face);
    else face(top,tone*1.13);
    for (let k=0;k<4;k++) {
      const n=(k+1)%4;
      face([bottom[k],bottom[n],shoulder[n],shoulder[k]],tone*.57);
      face([shoulder[k],shoulder[n],top[n],top[k]],tone*.94);
    }
  }
  // Small walkable studs share this island's draw call but are kept out
  // of the collision outline used for kerbs and their baked shadows.
  if(urban && addGuidance) addGuidance(island,face);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh=new THREE.Mesh(geometry,stone);
  mesh.name='promenade-kerbs';
  mesh.raycast=()=>{};
  mesh.receiveShadow=mesh.castShadow=true;
  return mesh;
}
