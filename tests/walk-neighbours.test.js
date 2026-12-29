import test from 'node:test';
import assert from 'node:assert/strict';
import {residents,servicePeople} from '../src/citizens.js';
import {groundById,memorialIsland} from '../src/islands.js';
import {placesById} from '../src/places.js';
import {extras,makeScenePeople} from '../src/scene-people.js';
import {additions} from '../src/scene-activities.js';
import {createWalkers} from '../src/walkers.js';
import {residentPhase} from '../src/life-data.js';
import {nearbySpeaker} from '../src/walk-neighbours.js';
import {conversation} from '../src/walk-dialogues.js';

const point=(x=0,z=0,y=1.7)=>({x,y,z});
const viewer=()=>({area:'west-bay',feet:point(),heading:0,third:false,avatar:{id:residents[2].id}});
const neighbour=(i,x,z)=>({feet:point(x,z),person:residents[i],canTalk:true});

test('street greetings require eye direction, proximity, a shared level and an eligible person',()=>{
  const player=viewer(),first=neighbour(0,0,-1),other=neighbour(1,0,-.8);
  const scene={walkResidents:[first,other]};
  assert.equal(nearbySpeaker(scene,player),other);
  assert.equal(nearbySpeaker(scene,player,first),first);
  player.heading=Math.PI;
  assert.equal(nearbySpeaker(scene,player,first),null);
  player.heading=0;
  scene.walkResidents=[neighbour(2,0,-1),neighbour(0,0,-4),neighbour(1,1,1),
    {...first,canTalk:false},{...first,hidden:true},{...first,feet:point(0,-.6,3.4)},
    {...first,person:{id:'pet',kind:'animal'}},{...first,person:{id:'history',kind:'representative'}}];
  assert.equal(nearbySpeaker(scene,player),null);
  scene.walkResidents=[first];
  assert.equal(nearbySpeaker(scene,{...player,ridingLift:true}),null);
  assert.equal(nearbySpeaker(scene,{...player,area:memorialIsland.id}),null);
  player.feet=point(memorialIsland.x,memorialIsland.z+memorialIsland.radius+1.9);
  first.feet=point(player.feet.x,player.feet.z-.8);
  assert.equal(nearbySpeaker(scene,player),null);
});

test('a shared doorstep allows a greeting but an intervening building blocks it',()=>{
  const place=placesById.get('hospital'),land=groundById.get(place.island);
  const x=land.x+place.local[0],z=land.z+place.local[1]+place.size[1]/2;
  const player={...viewer(),area:land.id,feet:point(x,z+1)};
  const first=neighbour(0,x,z+.45),scene={walkResidents:[first]};
  assert.equal(nearbySpeaker(scene,player),first);
  first.feet.z=z-.45;
  assert.equal(nearbySpeaker(scene,player),null);
});

test('only currently rendered outdoor staff can converse, even on a paused frame',()=>{
  const cast=makeScenePeople(),scene={walkStaff:cast.neighbours};
  const view={intersectsSphere:()=>true};
  cast.showDetails(view,null,true,'harbor-island');
  cast.update(0,true);
  const fisher=cast.neighbours.find(({actor})=>actor.role==='fisher');
  assert.ok(fisher);
  const {x,y,z}=fisher.feet;
  const player={...viewer(),area:'harbor-island',feet:point(x,z+.8,y)};
  assert.equal(nearbySpeaker(scene,player),fisher);
  assert.equal(nearbySpeaker(scene,{...player,area:'learning-island'}),null);
  cast.showDetails(view,null,true,'learning-island','school');
  cast.update(0,true);
  assert.equal(scene.walkStaff.length,0);
  cast.showDetails(view,null,false);
  assert.equal(scene.walkStaff.length,0);
});

test('residents greet visitors briefly on their own route, never in reduced motion',()=>{
  const epoch=Date.UTC(2026,11,30),now=epoch+67000;
  const w=createWalkers({}),resident=residents[4];
  w.setLife({epoch,states:[residentPhase(resident,4,epoch,now)]});
  w.update(67,now);
  const target=w.targets.find(t=>t.person===resident);
  assert.equal(target.feet,w.lookup(resident.id));
  assert.ok(target.canTalk);
  const visit={x:target.feet.x,z:target.feet.z+1,familiar:true};
  target.visitor=visit;
  w.update(67.1,now+100);
  assert.equal(visit.at,now+100);
  assert.ok(Number.isFinite(visit.bearing));
  w.update(69,now+2000);
  assert.equal(target.visitor,null);
  target.visitor={...visit,at:now+2000};
  w.update(69.1,now+2100,true);
  assert.equal(target.visitor,null);
});

test('all street roles, including the village jobs, have bilingual conversation titles and scripts',()=>{
  const people=[...extras,...additions].map(actor=>({actor}))
    .concat([...residents,...servicePeople].map(person=>({person})));
  for(const speaker of people)for(const english of [true,false]){
    const menu=conversation(speaker,english);
    assert.ok(menu.title&&menu.hint&&typeof menu.render==='function');
    if(speaker.actor)assert.equal(/[\u4e00-\u9fff]/u.test(menu.title),!english);
  }
});
