import test from 'node:test';
import assert from 'node:assert/strict';
import {Color, Matrix4} from 'three';
import {residents} from '../src/citizens.js';
import {makeLandmarks} from '../src/models.js';
import {placesById} from '../src/places.js';
import {residentialBalconies} from '../src/residential-fronts.js';
import {windowSchedule} from '../src/night-lighting.js';

test('The upper balconies form an entrance canopy with clearance for the entire sliding door',()=>{
  for (const id of ['villa','villa-east']) {
    const parts=[], place=placesById.get(id);
    residentialBalconies({part:(...args)=>parts.push(args),lamp(){}},place,1.63);
    assert.ok(parts.every(([,x,y,z,w,h,d])=>y-h/2>1.63+1.34 && Math.abs(x-place.local[0])+w/2<=place.size[0]/2));
    assert.ok(parts.some(p=>p[10]==='fabric'));
    assert.equal(parts.filter(p=>p[10]==='stone').length,10);
  }
});

test('Five homes per floor have individual windows, and each upper balcony light follows the correct room',()=>{
  const root=makeLandmarks(()=>{});
  const schedule=windowSchedule(root,residents);
  for(const id of ['villa','villa-east']){
    const place=placesById.get(id);
    const exterior=root.getObjectsByProperty('isGroup',true).find(o=>o.userData.exterior===id);
    assert.ok(exterior.children.length<=14);
    const lamps=exterior.children.find(o=>o.userData.units);
    const units=lamps.userData.units;
    const windows=lamps.userData.windowPanes;
    const rear=windows.filter(i=>{
      const matrix=new Matrix4();
      lamps.getMatrixAt(i,matrix);
      return matrix.elements[14]<place.local[1]-place.size[1]/2;
    });
    assert.deepEqual(rear.map(i=>units[i]),Array.from({length:15},(_,i)=>i+1));
    const fixtures=units.flatMap((u,i)=>u&&!windows.includes(i)?[i]:[]);
    assert.deepEqual(fixtures.map(i=>units[i]),Array.from({length:10},(_,i)=>i+6));
    for(const p of residents.filter(p=>p.home===id)){
      schedule(1,key=>key===p.id?'read':'sleep');
      for(const i of [...fixtures,...rear]){
        const color=new Color(); lamps.getColorAt(i,color);
        assert.equal(color.r>.5,units[i]===5*p.floor+p.room);
        if(fixtures.includes(i))assert.equal(lamps.geometry.getAttribute('awake').getX(i),0);
      }
    }
  }
});
