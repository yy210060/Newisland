import {recordRail, attachRails} from './rail-footprints.js';
import * as THREE from 'three';
import { terraceBase } from './terraces.js';

// The pocket between the postbox, the ferry path and the west LED support.
export const forumPlot = { local: [-4.30, -1.60], size: [3.90, 3.90] };
const [cx, cz] = forumPlot.local;
const rim = 1.92, depth = .24, inner = .96, outer = 1.86;
const floor = terraceBase - depth;
const count = 96, step = Math.PI * 2 / count;
const rings = [.46, .90, inner, 1.41, outer, rim];
const point = (r, a) => [cx + r*Math.cos(a), cz + r*Math.sin(a)];

// The entry faces the ferry path. The inner, steepest line of the ramp
// travels .96*pi units for a .24 drop. The west landing opens to the floor.
function lift(a) {
  if (a <= Math.PI) return depth * (1 - a/Math.PI);
  return depth * THREE.MathUtils.smoothstep(a, 87*step, 94*step);
}

export function forumDrop(x,z) {
  const u = x-cx, v = z-cz;
  if (Math.abs(u) >= rim || Math.abs(v) >= rim) return 0;
  // Project into the sector's two radial axes. Interpolate along the same
  // diagonal used by appendForumGround, including on the two steep reveals.
  const theta = (Math.atan2(v,u) + 2*Math.PI) % (2*Math.PI);
  const a = Math.floor(theta/step)*step;
  const next = (v*Math.cos(a) - u*Math.sin(a))/Math.sin(step);
  const radius = next + (u*Math.sin(a+step) - v*Math.cos(a+step))/Math.sin(step);
  if (radius >= rim) return 0;
  if (radius <= .90) return depth;
  const i = rings.findIndex(r => r >= radius);
  const low = rings[i-1], high = rings[i], t = (radius-low)/(high-low);
  const level = (r,angle) => r === rim ? 0 : r < inner ? depth : depth-lift(angle);
  const diagonal = (1-t)*level(low,a) + t*level(high,a+step);
  const across = next - t*high;
  return across < 0 ? diagonal - across/high * (level(high,a)-level(high,a+step))
    : diagonal + across/low * (level(low,a+step)-level(low,a));
}

// Cut the plaza out of the grid and stitch the ramp into the terrain's
// own indexed surface. Walkers, raycasts and paving use the same triangles.
export function forumOpening() {
  return Array.from({length:count}, (_,i) => new THREE.Vector2(...point(rim,i*step)));
}

export function appendForumGround(vertex, indices) {
  const center = vertex([cx,cz]);
  let previous;
  for (const r of rings) {
    const ring = Array.from({length:count}, (_,i) => vertex(point(r,i*step)));
    for (let i=0; i<count; i++) {
      const j = (i+1)%count;
      if (previous) indices.push(previous[i],ring[j],ring[i], previous[i],previous[j],ring[j]);
      else indices.push(center,ring[j],ring[i]);
    }
    previous = ring;
  }
}

const finish = new THREE.MeshStandardMaterial({vertexColors:true, roughness:.74, side:THREE.DoubleSide});

export function forumTerrace() {
  const positions = [], colors = [], indices = [], rails = {};
  const tint = new THREE.Color();
  function face(a,b,c,d,color) {
    const i = positions.length/3;
    tint.set(color);
    for (const p of d ? [a,b,c,d] : [a,b,c]) {
      positions.push(...p);
      colors.push(tint.r,tint.g,tint.b);
    }
    indices.push(i,i+1,i+2);
    if (d) indices.push(i,i+2,i+3);
  }
  const at = (r,a,y) => [r*Math.cos(a),y,r*Math.sin(a)];
  // Curved solids, optionally following the longitudinal grade.
  function arc(r0,r1,a0,a1,bottom,top,color,grade=false) {
    const n = Math.max(1,Math.ceil((a1-a0)/step));
    const section = a => {
      const h = grade ? lift(a) : 0;
      return [at(r0,a,bottom+h),at(r0,a,top+h),at(r1,a,top+h),at(r1,a,bottom+h)];
    };
    let p = section(a0);
    for (let i=1; i<=n; i++) {
      const q = section(a0+(a1-a0)*i/n);
      if (!r0) face(p[1],q[2],p[2],null,color);
      for (let j = r0 ? 0 : 2; j<3; j++) face(p[j],q[j],q[j+1],p[j+1],color);
      if (bottom > floor+.30) face(p[3],q[3],q[0],p[0],color);
      p = q;
    }
    if (a1-a0 < 2*Math.PI) {
      face(...section(a0),color);
      face(...p.reverse(),color);
    }
  }
  const stone = '#e5cfab', bronze = '#a16436', teal = '#245b60';
  // Two banks of slatted seats follow the north wall. Their stone ends
  // leave the entire turning space at the foot of the ramp open.
  for (let row=0; row<2; row++) {
    const r = .92 + .48*row, y = floor + .30 + .29*row;
    const first = (61-row)*step, last = (89+row)*step;
    arc(r+.035,r+.43,first,last,floor-.02,y-.055,stone);
    arc(r+.022,r+.44,first,last,y-.057,y-.037,'#604634');
    const bays = row ? 10 : 7;
    const span = (last-first)/bays;
    for (let j=0; j<bays; j++) {
      arc(r,r+.46,first+j*span+.006,first+(j+1)*span-.006,y-.04,y,
        ['#b46a3b','#d89355','#c77a47'][j%3]);
    }
  }
  // Guard the drop along the outer edge and the raised end of the ramp.
  for (const [radius, end] of [[1.89,56], [.934,40]]) {
    const outside = radius > 1;
    const base = outside ? terraceBase : floor;
    arc(radius-.025,radius+.025,0,end*step,base+.37,base+.414,bronze,!outside);
    const grip=i=>at(radius,i*step,base+.414+(outside?0:lift(i*step)));
    for (let i=1;i<=end;i++) recordRail(rails,grip(i-1),grip(i),.05);
    for (let i=0; i<=end; i+=8) {
      const y = base + (outside ? 0 : lift(i*step));
      arc(radius-.020,radius+.020,i*step-.014,i*step+.014,floor-.012,y+.37,teal);
    }
  }
  // A pair of open speech forms share a brass plinth. The opening in each
  // is real negative space, visible from the ferry and across the court.
  arc(.66,.69,0,Math.PI*2,floor-.008,floor+.009,bronze);
  arc(0,.33,0,Math.PI*2,floor-.02,floor+.095,teal);
  arc(0,.30,0,Math.PI*2,floor+.095,floor+.132,bronze);
  for (const sign of [-1,1]) {
    const color = sign < 0 ? '#15857f' : '#e36440';
    const curve = new THREE.CatmullRomCurve3([
      [.04,.13],[.26,.42],[.57,.58],[.55,.98],[.15,1.07],[-.13,.89],[-.10,.60],[.13,.51],[.04,.13]
    ].map(([x,y]) => new THREE.Vector3(sign*x, floor+y*(sign<0?1.24:1), -sign*.115 + x*.16)));
    const tube = new THREE.TubeGeometry(curve,48,.066,8,false);
    const start = positions.length/3;
    positions.push(...tube.attributes.position.array);
    tint.set(color);
    for (let i=0; i<tube.attributes.position.count; i++) colors.push(tint.r,tint.g,tint.b);
    for (const i of tube.index.array) indices.push(start+i);
    tube.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  const court = new THREE.Mesh(geometry,finish);
  court.position.set(cx,0,cz);
  court.name = '想法廣場・對話小劇場';
  court.castShadow = court.receiveShadow = true;
  return attachRails(court,rails);
}
