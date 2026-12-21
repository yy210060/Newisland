import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { residents } from '../src/citizens.js';
import { placesById } from '../src/places.js';
import { buildInterior } from '../src/interior-art.js';
import { suiteSize, positionInSuite, bedX, roomDirection, homeItem } from '../src/resident-home.js';

test('all 50 addresses have a single bed, a hobby display and only their own souvenirs', () => {
  assert.equal(new Set(residents.map(p => [p.home,p.floor,p.room].join('/'))).size, 50);
  const designs = new Set();
  for (const occupant of residents) {
    const place = { ...placesById.get(occupant.home), occupant, size: suiteSize };
    const parts = [], items = [];
    const collection = Array.from({length:place.rooms ?? 5}, (_, i) => [{item:'slot-'+(i+1)}]);
    buildInterior({part(...args){parts.push(args);},lamp(){}}, place, 0, occupant.floor, collection,
      (_, item) => items.push(item));
    assert.deepEqual(items, ['slot-'+occupant.room]);
    assert.equal(parts.filter(([shape,,,,w,,d])=>shape==='cushion' && w>1 && d>2).length,1);
    assert.ok(homeItem(occupant));
    const display = parts.filter(([,x,y,z])=>Math.abs(x-.36)<.55 && y>.63 && Math.abs(z+2.35)<.35);
    assert.ok(display.length >= 3, homeItem(occupant));
    designs.add(JSON.stringify([parts,roomDirection(occupant)]));
    const view = {x:0,y:0,z:0,occupant}, point = new Vector3();
    const commute = {phase:'commute-home',startsAt:0,endsAt:30000};
    assert.equal(positionInSuite(commute, 22000, view, point),false);
    for (let now=23000;now<30000;now+=100) {
      assert.ok(positionInSuite(commute, now, view, point));
      if (point.z < .2) continue; // bedside transfer
      for (const [,x,y,z,w,h,d] of parts) {
        if (y+h/2<.1 || y-h/2>1.25) continue;
        assert.ok(Math.abs(point.x*roomDirection(occupant)-x)>w/2+.36 || Math.abs(point.z-z)>d/2+.36,occupant.id);
      }
    }
    assert.ok(positionInSuite({phase:'sleep'},30000,view,point));
    assert.equal(point.x,bedX*roomDirection(occupant));
    assert.ok(Math.abs(point.z+.38)<1e-6);
    assert.equal(positionInSuite({phase:'work'},30000,view,point),false);
  }
  assert.equal(designs.size, residents.length);
});
