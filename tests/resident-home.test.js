import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Color, Vector3 } from 'three';
import { residents } from '../src/citizens.js';
import { placesById } from '../src/places.js';
import { buildInterior } from '../src/interior-art.js';
import { suiteSize, positionInSuite, bedX, roomDirection, homeItem, homeActivity, homeStyle } from '../src/resident-home.js';

import { residentSchedule } from '../src/life-data.js';
import { createWalkers } from '../src/walkers.js';
import { makeLandmarks } from '../src/models.js';
import { windowSchedule } from '../src/night-lighting.js';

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

test('all home stays leave time for sleep and use continuous paths in both layouts', () => {
  assert.equal(new Set(residents.map(p => homeStyle(p).name)).size,4);
  for (const person of residents) {
    const endsAt = residentSchedule(person).phases[1][0];
    const state = {id:person.id,phase:'sleep',startsAt:0,endsAt};
    const activities = new Set();
    let previous;
    for(let now=0;now<endsAt;now+=100) {
      const step = homeActivity(state,now);
      activities.add(step.action);
      if (previous) assert.ok(Math.hypot(step.x-previous.x,step.z-previous.z)<.16,person.id);
      previous = step;
    }
    assert.equal(previous.action,'sleep');
    assert.ok(activities.has('change'));
    assert.equal(['read','meal','collect'].filter(a=>activities.has(a)).length,endsAt>=56000?3:endsAt>=34000?2:1);
    assert.equal(homeActivity(state,endsAt),null);
  }
});

test('only the linked animal enters the suite and settles on its own mat', () => {
  const walkers = createWalkers({});
  const [a,b] = residents;
  walkers.setLife({epoch:0,states:[a,b].map(p=>({...p,phase:'sleep',destination:p.home,startsAt:0,endsAt:102000}))});
  walkers.setCompanions([{id:'pet-1',companion:a.id},{id:'pet-2',companion:b.id}]);
  for (const [i,occupant] of [a,b].entries()) {
    walkers.setCutaway({occupant,x:0,y:2,z:0,size:suiteSize});
    walkers.update(90,90000);
    const id = 'pet-'+(i+1);
    assert.deepEqual(walkers.targets.filter(t=>!t.hidden).map(t=>t.person.id),[occupant.id,id]);
    assert.equal(walkers.lookup(id).x,-4.12*roomDirection(occupant));
  }
  walkers.setCutaway(null);
  walkers.update(91,91000);
  assert.ok(walkers.targets.find(t=>t.person.id==='pet-2').hidden);
});

test('night windows in both towers and the village are tied to all 50 addresses', () => {
  const root = makeLandmarks(()=>{});
  const update = windowSchedule(root,residents);
  const seen = new Set();
  update(1,id=>{seen.add(id);return 'meal';});
  assert.equal(seen.size,50);
  const panes = [];
  root.traverse(mesh => {
    if(mesh.userData.units) for (const i of mesh.userData.windowPanes) {
      if(mesh.userData.units[i]) panes.push([mesh,i]);
    }
  });
  const brightness = () => panes.map(([m,i])=>{const c=new Color();m.getColorAt(i,c);return c.r;});
  const awake = brightness();
  assert.ok(panes.some(([m,i])=>m.geometry.getAttribute("awake")?.getX(i)===1));
  update(1,()=> 'sleep');
  assert.ok(panes.every(([m,i])=>!m.geometry.getAttribute('awake')?.getX(i)));
  assert.ok(brightness().every((v,i)=>v<awake[i]*.05));
});
