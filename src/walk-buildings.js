import {Box3, Matrix4, Vector3} from 'three';
import {distanceToFootway} from './outdoor-paths.js';
import {islandFootways} from './routes.js';
import {terraces} from './terraces.js';
import {groundById} from './islands.js';

// The resident route planner reserves more turning space than one walker.
// Use a round footprint so the walker can slide around corners and columns.
const radius=.145, height=1.24, step=.175;
const campus=groundById.get('soochow');
const doorX=campus.x+terraces.campus.x, doorZ=campus.z+terraces.campus.door;
const index=new WeakMap();
const cell=n=>Math.floor(n/2);
const key=(i,j)=>i+1024*j;
const moving=new Set(['north-hill-lift','civic-lift-car','civic-lift-gates','tower-climber']);
const primitives=new Set(['BoxGeometry','CylinderGeometry','SphereGeometry','ConeGeometry','RoundedBoxGeometry']);

function build(group) {
  const grid=new Map(), local=new Matrix4(), world=new Matrix4(), bounds=new Box3();
  const center=new Vector3(),size=new Vector3();
  group.updateWorldMatrix(true,true);
  function add(shape,m) {
    const box=shape.boundingBox;
    bounds.copy(box).applyMatrix4(m);
    const {min,max}=bounds;
    if (max.y-min.y<.16 || max.y<.32 || min.y>12.5) return;
    box.getSize(size);
    box.getCenter(center).applyMatrix4(m);
    const e=m.elements;
    const sx=Math.hypot(e[0],e[1],e[2]), sy=Math.hypot(e[4],e[5],e[6]), sz=Math.hypot(e[8],e[9],e[10]);
    if (Math.min(sx,sy,sz)<1e-6) return;
    const w=size.x*sx/2,d=size.z*sz/2;
    const tilted=Math.abs(e[1])>sx*.002 || Math.abs(e[9])>sz*.002;
    const round=shape.type==='CylinderGeometry'||shape.type==='SphereGeometry'||shape.type==='ConeGeometry';
    const solid={x:center.x,z:center.z,low:min.y,high:max.y,w,d,
      ux:e[0]/sx,uz:e[2]/sx,round};
    // A tilted brace may span an entire opening in projection. Only test the
    // part of it actually crossed by the upright body, in its own coordinates.
    if (tilted) {
      solid.inverse=m.clone().invert().elements;
      solid.local=box.clone().expandByVector(new Vector3(radius/sx,radius/sy,radius/sz));
    }
    const right=cell(max.x+radius), front=cell(max.z+radius);
    for (let i=cell(min.x-radius);i<=right;i++) for (let j=cell(min.z-radius);j<=front;j++) {
      const id=key(i,j);
      if (!grid.has(id)) grid.set(id,[]);
      grid.get(id).push(solid);
    }
  }
  function visit(node) {
    // The renderer retains the original batches when switching levels of
    // detail. Read them even if a camera temporarily hides a facade.
    if (node.userData.nightLight || moving.has(node.name) || node.name==='district-drawing') return;
    if (node.isMesh && (node.isInstancedMesh || primitives.has(node.geometry.type)) &&
        !node.isSkinnedMesh && node.material?.visible!==false) {
      const shape=node.geometry;
      if (!shape.boundingBox) shape.computeBoundingBox();
      if (!node.isInstancedMesh) add(shape,node.matrixWorld);
      else for (let i=0;i<node.count;i++) {
        // Fixed door jambs and moving door leaves often share one mesh.
        if (node.userData.sliding?.some(panel=>panel.index===i)) continue;
        node.getMatrixAt(i,local);
        add(shape,world.multiplyMatrices(node.matrixWorld,local));
      }
    }
    for (const child of node.children) visit(child);
  }
  visit(group);
  index.set(group,grid);
  return grid;
}

function tiltedHit(s,x,y,z) {
  const e=s.inverse,{min,max}=s.local;
  let low=y+step, high=y+height;
  for (let i=0;i<3;i++) {
    const a=min.getComponent(i), b=max.getComponent(i);
    const start=e[i]*x+e[8+i]*z+e[12+i], slope=e[4+i];
    if (Math.abs(slope)<1e-8) {
      if (start<a || start>b) return false;
    } else {
      const enter=(a-start)/slope, exit=(b-start)/slope;
      low=Math.max(low,Math.min(enter,exit));
      high=Math.min(high,Math.max(enter,exit));
      if (low>high) return false;
    }
  }
  return true;
}

export function obstructed(group,area,x,y,z) {
  if (!group) return false;
  const list=(index.get(group)??build(group)).get(key(cell(x),cell(z)));
  if (!list) return false;
  for (const s of list) {
    if (s.high<=y+step || s.low>=y+height) continue;
    // The inclined walking plane interpolates between the treads. A foot
    // extends over the next riser on the steep mountain staircases.
    if ((area==='qixing' || (area==='okinawa' && y>6)) && s.high-y<.34) continue;
    // The outer campus facade includes a handle and mullion over the sill.
    // Preserve the public landing up to, but never through, the door plane.
    if (area==='soochow' && Math.abs(x-doorX)<.40 && z>=doorZ && z<doorZ+.32 &&
        s.z<doorZ+.16 && Math.abs(s.x-doorX)<1.5) continue;
    const dx=x-s.x,dz=z-s.z;
    let edge=false;
    if (s.inverse) {
      if (!tiltedHit(s,x,y,z)) continue;
    } else {
      const u=Math.abs(dx*s.ux+dz*s.uz),v=Math.abs(dz*s.ux-dx*s.uz);
      if (u>s.w+radius || v>s.d+radius) continue;
      edge=u>s.w+.014 || v>s.d+.014;
      if (s.round) {
        if ((u/(s.w+radius))**2+(v/(s.d+radius))**2>1) continue;
      } else if (Math.max(0,u-s.w)**2+Math.max(0,v-s.d)**2>radius**2) continue;
    }
    // The bounding box of a tree crown includes empty corners. Keep the
    // intended aisle under foliage open, never the trunk or a column.
    if ((edge || s.low>y+.55) && islandFootways(area).some(([a,b])=>distanceToFootway(x,z,a,b)<.23)) continue;
    return true;
  }
  return false;
}
