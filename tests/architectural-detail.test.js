import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { places } from '../src/places.js';
import { groundById } from '../src/islands.js';
import { makeInterior } from '../src/models.js';
import { interiorZoom, overviewHalfSize } from '../src/map-view.js';
import { setNightLights } from '../src/night-lighting.js';
import { roofscape } from '../src/roofscape.js';

const rooms = places.filter(p => p.interior);
test('all cutaways fit the unobstructed area in landscape and portrait', () => {
  const direction = new Vector3(21,107,112).normalize();
  const right = new Vector3(direction.z,0,-direction.x).normalize();
  const up = direction.clone().cross(right);
  for (const view of [
    { width:390,height:640,top:215,bottom:58,right:0 },
    { width:1100,height:710,top:175,bottom:58,right:310 },
    { width:844,height:390,top:115,bottom:53,right:0 }
  ]) {
    const base = overviewHalfSize(view.width/view.height);
    for (const { size, id } of rooms) {
      const zoom = interiorZoom(size, direction, view, base);
      assert.ok(Number.isFinite(zoom) && zoom > 0);
      const pixels = view.height * zoom / (2*base);
      for (const x of [-1,1]) for (const y of [-1,1]) for (const z of [-1,1]) {
        const corner = new Vector3(x*(size[0]/2+.08),y*.97,z*(size[1]/2+.10));
        assert.ok(2*Math.abs(right.dot(corner))*pixels < view.width-view.right, id);
        assert.ok(2*Math.abs(up.dot(corner))*pixels < view.height-view.top-view.bottom, id);
      }
    }
  }
});

test('every interior level has local contact shadows, wall lighting and releasable texture memory', () => {
  for (const place of rooms) for (let floor=0; floor<(place.floors ?? 1); floor++) {
    const room = makeInterior(place, groundById.get(place.island), floor);
    const shade = room.getObjectByName('room-shade');
    const texture = shade.material.map;
    assert.ok(texture.image.data.some(v => v > 0),place.id);
    assert.equal(shade.material.depthWrite,false);
    assert.ok(shade.position.y > room.userData.floorHeight);
    const rear = room.getObjectByName('cutaway-back');
    const light = rear.children.find(m => m.userData.nightLight);
    assert.ok(light && !light.visible);
    setNightLights(room,true);
    assert.ok(light.visible);
    let disposed = 0;
    for (const obj of [texture,shade.material,shade.geometry]) obj.addEventListener('dispose', () => disposed++);
    shade.removeFromParent();
    assert.equal(disposed,3);
  }
});

test('roof detailing sits on the roof and keeps its materials and dimensions valid', () => {
  const profiles = new Set();
  for (const id of ['soochow','villa','office','airport','expression','justice']) {
    const parts = [];
    roofscape({part: (...p) => parts.push(p),lamp(){}},id,0,5,0,6,4);
    for (const [,x,y,z,w,h,d] of parts) {
      assert.ok([x,y,z,w,h,d].every(Number.isFinite));
      assert.ok(Math.min(w,h,d)>0);
      if(id!=='soochow') assert.ok(y-h/2 >= 4.99);
    }
    profiles.add(parts.length);
  }
  assert.equal(profiles.size,6);
});

test('the harbor, campus, village and downtown windows use distinct, wall-bound scenes', () => {
  const samples = new Set();
  for (const id of ['airport', 'school', 'red-tile-home-1', 'office']) {
    const place = places.find(place => place.id === id);
    const room = makeInterior(place, groundById.get(place.island), 0);
    const rear = room.getObjectByName('cutaway-back');
    const light = rear.children.find(item => item.userData.nightLight);
    assert.ok(light.count >= 4, id);
    const center = new Vector3();
    const windowLights = [];
    for (let i = 0; i < light.count; i++) {
      center.fromArray(light.instanceMatrix.array, 16 * i + 12);
      assert.ok(Math.abs(center.x) < room.userData.size[0] / 2, id);
      assert.ok(center.z < -room.userData.size[1] / 2 + .25, id);
      windowLights.push((center.y - room.userData.floorHeight).toFixed(3));
    }
    samples.add(windowLights.join(','));
    room.getObjectByName('room-shade').removeFromParent();
  }
  assert.equal(samples.size, 4);
});
