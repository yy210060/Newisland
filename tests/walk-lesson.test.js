import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {createCampusHall} from '../src/walk-campus.js';
import {groundById} from '../src/islands.js';
import {buildingAccess,placesById} from '../src/places.js';
import {interiorShell} from '../src/interior-art.js';

const campus=placesById.get('campus'),land=groundById.get(campus.island);
const [cx,cz]=interiorShell(campus).local,floor=buildingAccess(campus).door[1];
const point=(x,z)=>new Vector3(land.x+cx+x,floor,land.z+cz+z);
function setup(en=false){
  const map=new Group(),district=new Group(),exterior=new Group();
  district.userData.area=land.id;exterior.userData.exterior=campus.id;
  district.add(exterior);map.add(district);
  const visit=createCampusHall(map,{sample(){return null;}},en);
  visit.update(point(0,2.5),false);
  return visit;
}

test('the door and real furniture aisles connect all six switches, twelve notebooks and the lectern',()=>{
  const {ground,hall,interaction,dispose}=setup();
  const queue=[[0,25]],seen=new Set(),found=new Set();
  for(const [x,z] of queue){
    const key=x+256*z;
    if(seen.has(key)||Math.abs(x)>55||z< -26||z>26)continue;
    seen.add(key);
    const p=point(x*.1,z*.1);
    if(!ground.sample(p.x,p.z,p.y,land.id))continue;
    const action=interaction(p);
    if(action)found.add(action.id);
    queue.push([x-1,z],[x+1,z],[x,z-1],[x,z+1]);
  }
  assert.deepEqual(found,new Set(['campus-board',...Array.from({length:6},(_,i)=>'campus-lamp-'+(i+1)),
    ...Array.from({length:12},(_,i)=>'campus-note-'+(i+1))]));
  for(const id of found)assert.ok(hall.getObjectByName(id));
  for(const p of [point(0,0),point(0,2.9),point(0,-1).setY(floor+2),point(5.1,-1.2)])
    assert.equal(interaction(p),null);
  dispose();
});

test('switches change one physical lamp, its halo and light pools without additional scene lights',()=>{
  const {hall,update,interaction,dispose}=setup();
  const target=point(.95,.61),item=interaction(target),other=interaction(point(-.95,.61));
  assert.equal(item.label,'打開桌燈');
  assert.ok(!item.lesson);
  const lamp=hall.getObjectByName(item.id),light=lamp.children.find(c=>c.isGroup);
  assert.ok(!light.visible);
  assert.match(item.activate(),/暖光/);
  assert.ok(light.visible);
  assert.equal(item.label,'關閉桌燈');
  assert.equal(other.label,'打開桌燈');
  assert.equal(light.children.filter(o=>o.isSprite).length,1);
  assert.equal(light.children.filter(o=>o.isMesh&&o.material.transparent).length,2);
  hall.getObjectByName('campus-lesson').traverse(o=>assert.ok(!o.isLight));
  item.activate();
  assert.ok(!light.visible);
  update(null);
  assert.equal(interaction(target),null);
  const geometry=light.children[0].geometry;
  let released=0;
  geometry.addEventListener('dispose',()=>released++);
  dispose();
  assert.equal(released,1);
  assert.equal(hall.getObjectByName('campus-lesson'),undefined);
});

test('board and individual folded notebook pages change independently and report the displayed topic',()=>{
  const {interaction,hall,dispose}=setup();
  const note=interaction(point(-3.51,-.7)),another=interaction(point(-2.68,-.7));
  const board=interaction(point(0,-1.3));
  assert.ok(note.lesson&&another.lesson&&board.lesson);
  assert.equal(note.label,'翻閱筆記');
  const book=hall.getObjectByName(note.id),slate=hall.getObjectByName(board.id);
  assert.ok(!book.visible);
  const start=slate.material;
  assert.equal(board.topic,'access');
  assert.match(board.activate(),/合照/);
  assert.notEqual(slate.material,start);
  assert.equal(board.topic,'privacy');
  let last;
  for(const topic of ['access','privacy','speech','education','access']){
    assert.match(note.activate(),/公約|宣言/);
    assert.equal(note.topic,topic);
    assert.ok(book.visible&&!hall.getObjectByName(another.id).visible);
    assert.notEqual(book.material,last);
    last=book.material;
  }
  assert.equal(board.topic,'privacy');
  dispose();
});

test('English prompts, notes and lesson questions use the selected interface language',()=>{
  const {interaction,dispose}=setup(true);
  assert.equal(interaction(point(.95,.61)).label,'Turn on lamp');
  assert.match(interaction(point(0,-1.3)).activate(),/photo/);
  assert.match(interaction(point(-3.51,-.7)).activate(),/Article 9/);
  dispose();
});
