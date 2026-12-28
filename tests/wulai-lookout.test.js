import test from 'node:test';
import assert from 'node:assert/strict';
import { ranges } from '../src/islands.js';
import { buildMountainScenery } from '../src/mountain-scenery.js';
import { mountainStaff } from '../src/mountain-duties.js';
import { setNightLights } from '../src/night-lighting.js';

const pieces=[];
const { group, ground }=buildMountainScenery({
  part:(...args)=>pieces.push(args), lamp(){}
},ranges.find(r=>r.profile==='shamao'));

test('Wulai walkways meet the two landings and clear the relief on both sides',()=>{
  for(const [name,y] of [['wulai-lovers-trail',8.49],['wulai-river-walk',5.502]]){
    const attr=group.getObjectByName(name).geometry.attributes.position;
    assert.ok(Math.abs(attr.getY(0)-y)<.001);
    for(let i=0;i<attr.count;i++){
      assert.ok(attr.getY(i)>ground(attr.getX(i),attr.getZ(i))+.10);
    }
  }
  const actor=mountainStaff.find(person=>person.island==='shamao');
  for(const [x,z] of actor.points){
    assert.ok(pieces.some(([shape,cx,cy,cz,w,h,d])=>shape==='box'&&
      Math.abs(cx-x)<w/2 && Math.abs(cz-z)<d/2+.003 && Math.abs(cy+h/2-actor.job.y)<.001));
  }
});

test('the Wulai gondola stays above the valley floor, docks and returns on the same path',()=>{
  const car=group.getObjectByName('wulai-cable-car');
  const initial=car.position.clone();
  for(let i=0;i<=192;i++){
    car.userData.move(i/4);
    const {x,y,z}=car.position;
    for(const side of [-1,1])assert.ok(y-1.407>ground(x+side*.51,z-.35));
  }
  assert.ok(initial.equals(car.position));
  for(const [t,floor] of [[9,11.25],[10,11.25],[33,8.49],[34,8.49]]){
    car.userData.move(t);
    assert.ok(Math.abs(car.position.y-1.407-floor)<.06);
  }
  const lamp=car.children.find(c=>c.userData.nightLight);
  for(const active of [true,false]){
    setNightLights(group,active);
    assert.equal(lamp.visible,active);
  }
});
