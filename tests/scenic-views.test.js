import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { cameraShot } from '../src/cinema-camera.js';
import { rangeViews, scenicViews } from '../src/scenic-views.js';
import { ranges } from '../src/islands.js';
import { placesById } from '../src/places.js';
import { terrainSampler } from '../src/terrain.js';
import { buildMountainScenery } from '../src/mountain-scenery.js';
import { mountainStaff } from '../src/mountain-duties.js';
import { trailWalk, trailShelter } from '../src/trail-lookout.js';
import { setNightLights } from '../src/night-lighting.js';

test('every mountain and the coast lookout have a fixed, above-ground photo view at every pan angle',()=>{
  assert.deepEqual(Object.keys(rangeViews).sort(),ranges.map(r=>r.profile).sort());
  const view=new PerspectiveCamera(), focus=new Vector3();
  for(const [id,site] of scenicViews){
    const {island,eye:[x,y,z],target:[a,b,c]}=site;
    assert.ok(y > terrainSampler(island)(x,z)+.35,id);
    for(const aspect of [.51,1.77])for(let yaw=-35;yaw<=35;yaw++){
      cameraShot(id,120,aspect,null,view,focus,yaw);
      assert.deepEqual(view.position.toArray(),[island.x+x,y,island.z+z]);
      if(!yaw) assert.deepEqual(focus.toArray(),[island.x+a,b,island.z+c]);
      const center=focus.clone().project(view);
      assert.ok(Math.abs(center.x)<.001 && Math.abs(center.y)<.001 && Math.abs(center.z)<1,id);
    }
  }
});

test('Alishan timbers reach the signal deck and railway with no invalid dimensions',()=>{
  const parts=[];
  const {group}=buildMountainScenery({part(...p){parts.push(p);},lamp(){}},ranges.find(r=>r.profile==='tashan'));
  for(const [,x,y,z,w,h,d] of parts){
    assert.ok([x,y,z,w,h,d].every(Number.isFinite));
    assert.ok(w>0&&h>0&&d>0,JSON.stringify([x,y,z,w,h,d]));
  }
  const crew=mountainStaff.find(p=>p.island==='tashan');
  for(const [a,b] of crew.points)assert.ok(parts.some(([shape,x,y,z,w,h,d])=>shape==='box'&&
    Math.abs(x-a)<w/2&&Math.abs(z-b)<d/2&&Math.abs(y+h/2-crew.job.y)<.001));
  const station=group.getObjectByName('alishan-station-platform');
  const steps=parts.filter(([shape,x,,z,,h])=>shape==='box'&&z===12.78&&h===.19&&x>2.2&&x<4.26);
  assert.equal(steps.length,10);
  assert.ok(Math.abs(steps.at(-1)[2]+.095-crew.job.y)<.001);
  assert.ok(steps[0][2]+.095-station.position.y<.16);
  for(const active of [true,false]){
    setNightLights(group,active);
    assert.equal(group.getObjectByName('alishan-gallery-lights').visible,active);
    for(const name of ['alishan-engine','alishan-coach']){
      const car=group.getObjectByName(name);
      assert.equal(car.children.find(c=>c.userData.nightLight).visible,active);
    }
  }
});

test('the coast lookout leaves the promenade open and the walk reaches a clear spot on the deck',()=>{
  const place=placesById.get('lookout'),parts=[];
  const [cx,cz]=place.local;
  trailShelter({part(...p){parts.push(p);},lamp(){}},place);
  assert.deepEqual(trailWalk(0),[1.7,1.5]);
  for(let i=0;i<=100;i++){
    const [y,v]=trailWalk(i/200);
    const [backY,backV]=trailWalk(1-i/200);
    assert.ok(Math.abs(y-backY)<1e-6 && Math.abs(v-backV)<1e-6);
    const floor=parts.filter(([,x,,z,w,,d])=>Math.abs(x-cx)<=w/2+.001&&Math.abs(z-cz-v)<=d/2+.002);
    if(v<1.25)assert.ok(floor.some(([,,h,,,rise])=>Math.abs(h+rise/2-y)<.034));
    for(const [,,h,,,rise] of floor)assert.ok(h+rise/2<y+.05||h-rise/2>y+1.03);
  }
  assert.equal(trailWalk(.5)[0],1.99);
  assert.ok(parts.every(([,x,y,z,w,h,d,,,tilt=0])=>y>3||z+(d*Math.cos(tilt)+h*Math.abs(Math.sin(tilt)))/2<=cz+1.25+.008));
});
