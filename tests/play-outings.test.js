import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Group,PerspectiveCamera,Vector3} from 'three';
import {residents} from '../src/citizens.js';
import {catalog,nearbyGame} from '../src/play/catalog.js';
import {fresh,record,passport} from '../src/play/passport.js';
import {interests,lineup,company} from '../src/play/neighbours.js';
import {openPractice,programme} from '../src/play/ambient.js';
import {prepareSession,session} from '../src/play/session.js';
import {parkOrigin} from '../src/play/site.js';
import * as games from '../src/play/sports.js';
import * as coast from '../src/play/coast.js';

const zh=catalog(false),en=catalog(true);
const now=Date.parse('2026-12-28T03:00:00Z');
test('each activity has two control guides, an interested resident and a device-only progress record',async()=>{
  const people=structuredClone(residents),ids=new Set(zh.items.map(g=>g.id));
  assert.equal(ids.size,33);
  assert.equal(en.items.length,ids.size);
  for(const g of zh.items){
    const translated=en.items.find(o=>o.id===g.id);
    assert.equal(translated.actions.length,g.actions.length);
    assert.ok(g.hint&&translated.hint&&g.note&&translated.note);
    assert.doesNotMatch([translated.title,translated.hint,...translated.actions].join(' '),/[\u3400-\u9fff]/u);
    assert.ok(interests(lineup(g.id,now)[0]).includes(g.id),g.id);
    const list=lineup(g.id,now,residents[3].id,residents[2].id);
    assert.equal(list[0].id,residents[3].id);
    assert.equal(new Set(list).size,12);
    assert.ok(!list.includes(residents[2]));
  }
  const p=fresh();record(p,'football',4,'football');record(p,'football',1,'football');
  company(p,residents[1]);company(p,residents[1]);
  assert.deepEqual(p.records.football,{visits:2,best:4});
  assert.equal(p.friends.length,1);assert.equal(p.bag.length,1);
  assert.deepEqual(people,residents);
  const memory=await passport();
  assert.equal(memory.local,false);assert.equal(memory.save(),false);
});

test('recommendation follows the physical court, current room and weather',()=>{
  for(const [x,z,id] of [[-3.8,0,'football'],[-10.02,0,'track'],[8.7,-10.35,'basketball'],[8.7,0,'volleyball'],[8.7,10.35,'badminton']]){
    const feet=parkOrigin.clone().add(new Vector3(x,0,z));
    assert.equal(nearbyGame(null,{area:'sports-park',feet},{}),id);
  }
  assert.equal(nearbyGame(null,{openBuilding:'hospital'},{}),'hospital');
  assert.equal(nearbyGame(null,{},{rain:true}),'cafe');
  assert.equal(nearbyGame(null,{},{night:true}),'cinema');
});

test('local residents practise on the actual deck and coast, then idle and release all their attachments',()=>{
  const weather={rain:true,night:true,wind:.4};
  assert.equal(programme(true,weather,now),'shells');
  for(const beach of [true,false]){
    const root=new Group(),practice=openPractice(root,beach?coast.coastOrigin:parkOrigin,beach?coast:games,beach);
    practice.update(false,1,false,weather);
    assert.equal(root.children.length,0);
    practice.update(true,2,false,weather);
    const team=root.getObjectByName('activity-players');
    assert.ok(team.count>0);
    const positions=team.instanceMatrix.array.slice();
    for(let i=0;i<88;i++)practice.update(true,2+i*.06,false,weather);
    assert.notDeepEqual(team.instanceMatrix.array,positions);
    practice.update(false,10,false,weather);
    assert.equal(root.children[0].visible,false);
    practice.update(false,80,false,weather);
    assert.equal(root.children.length,0);
  }
});

test('practice, watch and solo rooms share cameras, pause, visitor identity and clean teardown',async()=>{
  for(const entry of en.items.filter(e=>!['travel','coast'].includes(e.engine))){
    const world={scene:new Scene(),weather:()=>({rain:true,night:true,wind:.69}),ensurePark:()=>{}};
    const engine=await prepareSession(entry,world);
    const profile=fresh(),walker={feet:parkOrigin.clone(),avatar:{id:residents[0].id}};
    const camera=new PerspectiveCamera(),focus=new Vector3();
    for(const mode of ['play','watch']){
      const backup=structuredClone(profile);
      const guest=residents[13].id;
      const game=session({entry,engine,world,mode,profile,walker,guest,en:true,reduced:true,status(){},result(){}});
      if(mode==='play'&&entry.engine==='field')assert.equal(game.roster[1].id,guest);
      game.step(.02);game.aim(camera,focus,.46);
      assert.ok(camera.position.toArray().every(Number.isFinite),entry.id);
      const group=game.scene??world.scene;
      const team=group.getObjectByName('activity-players');
      assert.ok(team.count>0,entry.id);
      const prev=team.instanceMatrix.version;
      game.paused=true;game.step(.1);assert.equal(team.instanceMatrix.version,prev);
      game.paused=false;game.toggle();game.step(.08);game.aim(camera,focus,1.77);
      assert.ok(focus.toArray().every(Number.isFinite),entry.id);
      game.dispose();game.dispose();
      assert.equal(group.getObjectByName('activity-players'),undefined);
      if(mode==='watch')assert.deepEqual(backup,profile);
      assert.ok(walker.feet.equals(parkOrigin));
    }
  }
});
