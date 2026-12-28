import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Raycaster, Triangle, Vector3 } from 'three';
import { landmarkLots } from '../src/architecture.js';
import { islands } from '../src/islands.js';
import { memorialId } from '../src/memorial.js';
import { makeLandmarks } from '../src/models.js';
import { roofSculpture } from '../src/roof-sculptures.js';

const topics = islands.filter(i=>i.id!==memorialId);
const triangle = new Triangle();

test('the campus and ten topics have distinct solid, single-draw roof pieces',()=>{
  const geometry = new Set(), materials = new Set(), shapes = new Set();
  let triangles = 0;
  for (const {id} of topics) {
    const art = roofSculpture(id,landmarkLots[id]);
    assert.ok(art.isMesh && !art.children.length,id);
    assert.equal(art.geometry,roofSculpture(id,landmarkLots[id]).geometry,id);
    assert.ok(art.material.vertexColors && !art.material.transparent,id);
    assert.equal(art.geometry.groups.length,0);
    const {position,color,normal} = art.geometry.attributes;
    assert.equal(position.count,color.count);
    assert.equal(normal.count,color.count);
    const bounds = new Box3().setFromBufferAttribute(position);
    const size=bounds.getSize(new Vector3());
    assert.ok(size.x>1.7 && size.x<2.8 && size.y>1.3 && size.y<2 && size.z>.5,id);
    for (let i=0;i<position.count;i+=3) {
      triangle.setFromAttributeAndIndices(position,i,i+1,i+2);
      assert.ok(triangle.getArea()>1e-8,id+' face '+i/3);
    }
    shapes.add(size.toArray().join('/'));
    geometry.add(art.geometry);
    materials.add(art.material);
    triangles+=position.count/3;
  }
  assert.equal(shapes.size,11);
  assert.equal(geometry.size,11);
  assert.equal(materials.size,1);
  assert.ok(triangles<10000);
  assert.equal(roofSculpture(memorialId,landmarkLots[memorialId]),null);
});

test('every roof sculpture is seated on its actual landmark and clears street and terrace traffic',()=>{
  const root=makeLandmarks(()=>{});
  root.updateMatrixWorld(true);
  const ray=new Raycaster();
  const works=[];
  root.traverse(part=>{if(part.name.startsWith('roof-art-'))works.push(part);});
  assert.equal(works.length,11);
  for (const {id} of topics) {
    const art=root.getObjectByName('roof-art-'+id);
    assert.ok(art,id);
    assert.equal(art.parent.parent.userData.area,id);
    if(id==='soochow') assert.equal(art.parent.userData.exterior,'campus');
    const anchor=art.getWorldPosition(new Vector3());
    const bounds=new Box3().setFromObject(art);
    assert.ok(bounds.min.y>4.4,id);
    const [x,z,w,d]=landmarkLots[id];
    assert.ok(Math.abs(art.position.x-x)<w/2 && Math.abs(art.position.z-z)<d/2+.24,id);
    ray.set(anchor.clone().add(new Vector3(0,3,0)),new Vector3(0,-1,0));
    assert.equal(ray.intersectObject(art).length,0,id);
    const roof=ray.intersectObject(art.parent,true)[0];
    assert.ok(Math.abs(roof.point.y-anchor.y)<.01,id);
    assert.ok(roof.point.y>bounds.min.y+.025,id);
  }
});

// Faces sharing a plane may meet at a seam. A positive overlap on every
// edge normal means they occupy the same area and will flicker on rotation.
function separated(a,b,normal) {
  const axis=new Vector3();
  for (const face of [a,b]) for(let i=0;i<3;i++) {
    axis.subVectors(face[i],face[(i+1)%3]).cross(normal).normalize();
    const first=a.map(point=>point.dot(axis)), second=b.map(point=>point.dot(axis));
    const upper=Math.min(Math.max(...first),Math.max(...second));
    const lower=Math.max(Math.min(...first),Math.min(...second));
    if(upper-lower<1e-5) return true;
  }
  return false;
}

test('enamel layers have no coplanar faces fighting for depth',()=>{
  for (const {id} of topics) {
    const {position}=roofSculpture(id,landmarkLots[id]).geometry.attributes;
    const planes=new Map(), normal=new Vector3();
    for(let i=0;i<position.count;i+=3) {
      const face=new Triangle().setFromAttributeAndIndices(position,i,i+1,i+2);
      face.getNormal(normal);
      const key=[...normal.toArray(),normal.dot(face.a)].map(n=>Math.round(n*1e4)).join('/');
      const rows=planes.get(key)??[];
      const points=[face.a,face.b,face.c];
      for(const previous of rows) assert.ok(separated(previous,points,normal),id+' face '+i/3);
      rows.push(points);
      planes.set(key,rows);
    }
  }
});
