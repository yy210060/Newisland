import test from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry,Group,InstancedMesh,Matrix4,Mesh,PerspectiveCamera,Vector3} from 'three';
import {flightClearance,flightPilot} from '../src/flight-controls.js';
import {makeLandmarks} from '../src/models.js';
import {makeStreetLights} from '../src/street-lights.js';
import {groundById} from '../src/islands.js';
import {placesById} from '../src/places.js';
import {towerCenter,towerTop} from '../src/tower-layout.js';

function move(pilot,seconds,fps=60){
  for(let i=0;i<Math.round(seconds*fps);i++)pilot.step(1/fps);
}
function heading(pilot){
  const view=new PerspectiveCamera(),look=new Vector3();
  view.zoom=2;
  pilot.aim(view,look,1.7);
  assert.equal(view.zoom,2);
  assert.equal(view.aspect,1.7);
  assert.ok(look.distanceTo(view.position)>0);
  return view.getWorldDirection(new Vector3());
}

test('free flight respects the map bearing, accelerates, coasts, and stops on reset',()=>{
  const pilot=flightPilot({direction:new Vector3(2,5,0)});
  const start=pilot.position.clone();
  assert.ok(heading(pilot).x<-.5);
  pilot.held.add('forward');
  move(pilot,.1);
  const first=start.distanceTo(pilot.position);
  assert.ok(first>0&&first<.7);
  move(pilot,.9);
  assert.ok(pilot.position.x<start.x-8);
  const last=pilot.position.x;
  pilot.held.clear();
  move(pilot,1);
  assert.ok(pilot.position.x<last&&pilot.position.x>last-1.2);
  assert.equal(pilot.step(.01),false);
  pilot.reset();
  assert.deepEqual(pilot.position,start);
  assert.equal(pilot.step(.08),false);
});

test('turning is smooth at low frame rates, and reduced motion has no residual drift',()=>{
  for(const fps of [15,30,60,120]){
    const pilot=flightPilot();
    pilot.turn(90,0);
    assert.ok(Math.abs(heading(pilot).x)<.001);
    move(pilot,.5,fps);
    assert.ok(heading(pilot).x>.75);
    pilot.turn(270,0);
    move(pilot,1,fps);
    assert.ok(heading(pilot).z<-.75);
  }
  const reduced=flightPilot({reduced:true});
  reduced.turn(90,0);
  assert.ok(heading(reduced).x>.75);
  reduced.held.add('forward');
  move(reduced,1);
  reduced.held.clear();
  const stop=reduced.position.clone();
  move(reduced,1);
  assert.deepEqual(reduced.position,stop);
  reduced.tap('climb');
  assert.ok(reduced.position.y>stop.y);
  reduced.turn(0,360);
  const up=heading(reduced);
  assert.ok(up.y>.9&&up.y<1);
});

test('a narrow instanced post stops fast flight, allows climbing over it and protects descent',()=>{
  const posts=new InstancedMesh(new BoxGeometry(.04,16,.04),undefined,2);
  posts.setMatrixAt(0,new Matrix4().makeTranslation(-10,8,5));
  posts.setMatrixAt(1,new Matrix4().makeTranslation(8,8,5));
  const group=new Group();
  group.position.set(10,0,4);
  group.add(posts);
  const floor=flightClearance([group]);
  assert.ok(floor(0,9)>16&&floor(18,9)>16);
  assert.ok(floor(9,9)<5);
  const pilot=flightPilot({floor});
  pilot.held.add('fast');pilot.held.add('forward');
  move(pilot,1,13);
  assert.ok(pilot.position.z>9&&pilot.position.z<11);
  pilot.stop();
  pilot.held.add('climb');move(pilot,.7);
  pilot.stop();
  assert.ok(pilot.position.y>16.6);
  pilot.position.z=9;
  pilot.held.add('descend');move(pilot,1);
  assert.ok(pilot.position.y>16);
  pilot.stop();
  pilot.held.add('forward');move(pilot,1);
  assert.ok(pilot.position.z<4);
});

test('large disconnected meshes leave the sea between them open',()=>{
  const box=new BoxGeometry(3,8,3);
  const a=new Mesh(box),b=new Mesh(box);
  a.position.set(-45,4,25);b.position.set(45,4,25);
  const floor=flightClearance([a,b]);
  assert.ok(floor(-45,25)>8&&floor(45,25)>8&&floor(0,25)<4);
  const pilot=flightPilot({floor});
  pilot.held.add('descend');
  move(pilot,20);
  assert.ok(pilot.position.y>=floor(0,18));
  pilot.held.add('forward');pilot.held.add('fast');
  move(pilot,30);
  assert.ok(pilot.position.z>=-264);
});

test('scene clearance uses actual Taipei 101 and streetlight positions',()=>{
  const posts=[],city=makeLandmarks(()=>{},posts);
  const floor=flightClearance([city,makeStreetLights(posts,[]).group]);
  const tower=placesById.get('tower'),district=groundById.get(tower.island);
  const [x,z]=towerCenter(...tower.local,tower.size[1]);
  assert.ok(floor(district.x+x,district.z+z)>towerTop);
  for(const post of posts)assert.ok(floor(post.x,post.z)>post.y+post.height);
});
