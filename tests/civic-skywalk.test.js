import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Raycaster,Vector3} from 'three';
import {civicSkywalkPlot,makeCivicSkywalk} from '../src/skywalk.js';
import {placesById,buildingAccess} from '../src/places.js';
import {fireCourse, lostProperty} from '../src/service-routes.js';
import {serviceStreetWidth} from '../src/street-layout.js';
import {groundById} from '../src/islands.js';
import {elevation} from '../src/terrain.js';
import {setNightLights} from '../src/night-lighting.js';
import {terraceArt} from '../src/terrace-art.js';
import {terraces} from '../src/terraces.js';

test('police and fire portal frames attach to both second storeys, with a continuous deck',()=>{
  const skywalk=makeCivicSkywalk();
  const {min,max}=new Box3().setFromObject(skywalk);
  const police=placesById.get('police'), fire=placesById.get('fire');
  assert.equal(police.island,fire.island);
  const left=police.local[0]+police.size[0]/2, right=fire.local[0]-fire.size[0]/2;
  assert.ok(Math.abs(min.x-left)<.03 && Math.abs(max.x-right)<.03);
  const floor=buildingAccess(police,1).room[1];
  assert.equal(floor,buildingAccess(fire,1).room[1]);
  for(const b of [police,fire]){
    assert.ok(min.z>b.local[1]-b.size[1]/2 && max.z<b.local[1]+b.size[1]/2);
  }
  const tags=[];
  skywalk.traverse(obj=>{ if(obj.userData.exterior)tags.push(obj.userData.exterior); });
  assert.deepEqual(tags.sort(),['fire','police']);
  const down=new Raycaster(new Vector3(), new Vector3(0,-1,0));
  for(let i=0;i<=24;i++){
    const x=left+.13+(right-left-.26)*i/24;
    for(const side of [-.36,0,.36]){
      down.ray.origin.set(x,floor+.93,skywalk.position.z+side);
      const hit=down.intersectObject(skywalk)[0];
      assert.ok(hit && Math.abs(hit.point.y-floor)<.003,'gap or obstruction at '+x);
    }
  }
});

test('the dispatch bridge leaves the service court and fire lane open, with lights only after dark',()=>{
  const root=makeCivicSkywalk();
  const {min,max}=new Box3().setFromObject(root);
  const island=groundById.get(placesById.get('fire').island);
  const {local:[x,z],size:[w,d]}=civicSkywalkPlot;
  assert.ok(max.z<z+d/2 && min.z>z-d/2 && min.x<=x-w/2 && max.x>=x+w/2);
  for(let u=min.x;u<=max.x;u+=.25)assert.ok(min.y-elevation(u,z,island)>1.40);
  assert.ok(lostProperty[2]>max.z+.18);
  for(const [px,,pz] of fireCourse) {
    const dx=Math.max(min.x-px,px-max.x,0), dz=Math.max(min.z-pz,pz-max.z,0);
    assert.ok(Math.hypot(dx,dz)>serviceStreetWidth/2);
  }
  const lamps=[];
  root.traverse(obj=>{if(obj.userData.nightLight) lamps.push(obj);});
  assert.equal(lamps.length,1);
  assert.equal(lamps[0].visible,false);
  setNightLights(root,true);
  assert.ok(lamps[0].visible&&lamps[0].count>0);
});

test('the six stair finishes stay in one static draw per entrance',()=>{
  const colors=new Set();
  for(const t of Object.values(terraces)){
    const mesh=terraceArt(t);
    assert.ok(mesh.isMesh && !Array.isArray(mesh.material) && !mesh.children.length);
    const geometry=mesh.geometry;
    assert.ok(geometry.index.count/3<11500,t.island);
    const palette=new Set();
    const c=geometry.attributes.color;
    for(let i=0;i<c.count;i++)palette.add([c.getX(i),c.getY(i),c.getZ(i)].join(','));
    colors.add([...palette].sort().join(';'));
    geometry.dispose();
  }
  assert.equal(colors.size,Object.keys(terraces).length);
});
