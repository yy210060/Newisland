import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Raycaster, Vector3 } from 'three';
import { makeInterior, makeLandmarks } from '../src/models.js';
import { interiorFloorSize } from '../src/interior-art.js';
import { groundById } from '../src/islands.js';
import { buildingAccess, placesById } from '../src/places.js';
import { terraces, entranceLine, terraceBase } from '../src/terraces.js';

test('cutaway slabs meet the upper landing without extending over the ramps', () => {
  for (const id of ['school','hospital','campus','villa-east']) {
    const t = terraces[id], island = groundById.get(t.island);
    const place = placesById.get(id);
    const room = makeInterior(place, island, 0);
    const y = terraceBase + t.rise;
    assert.equal(room.userData.floorHeight, y);
    assert.deepEqual(buildingAccess(place).door, [t.x, y, t.door]);
    const front = room.position.z - island.z + interiorFloorSize(room.userData)[1]/2;
    const edge = t.lot[1] + t.lot[3]/2;
    assert.ok(front <= edge + 1e-6 && front > edge - .09, id);
    room.updateMatrixWorld(true);
    // Ray through the opening, wide enough for both wheels. Check the
    // actual wall and floor geometry in the room's translated frame.
    for (const offset of [-.30,0,.30]) {
      const x = island.x + t.x + offset;
      const through = new Raycaster(new Vector3(x,y+.14,island.z+t.door),new Vector3(0,0,-1),0,t.door-front+.23);
      assert.equal(through.intersectObject(room).length,0,id);
      const down = new Raycaster(new Vector3(x,y+.12,island.z+front-.15),new Vector3(0,-1,0),0,.2);
      const floor = down.intersectObject(room).find(hit => hit.object.name !== 'room-shade');
      assert.ok(floor && Math.abs(floor.point.y-y)<.001,id);
    }
  }
});

test('facades, trees, lights and hit targets stay out of the raised approaches', () => {
  const scene = makeLandmarks();
  scene.updateMatrixWorld(true);
  const ray = new Raycaster(new Vector3(), new Vector3(0,-1,0), 0, 1.16);
  for (const [id,t] of Object.entries(terraces)) {
    const island = groundById.get(t.island);
    const area = scene.children.find(g => g.userData.area === t.island && g.isGroup);
    const hit = scene.children[0].children.find(h => h.userData.exterior === id);
    if (placesById.has(id)) assert.ok(hit && hit.position.z + hit.scale.z/2 <= island.z + t.door,id);
    for (const ramp of [false,true]) {
      const path = entranceLine(t,ramp);
      for (let i=1;i<path.length;i++) {
        const [x,y,z] = path[i], [a,b,c] = path[i-1];
        for (const f of [.25,.75,1]) for (const side of [-.30,.30]) {
          ray.ray.origin.set(island.x+a+(x-a)*f+(x===a?side:0), b+(y-b)*f+1.32, island.z+c+(z-c)*f+(z===c?side:0));
          assert.equal(ray.intersectObject(area).length,0, [id,ramp,i,f,side].join(' '));
        }
      }
    }
  }
});
