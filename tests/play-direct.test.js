import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Raycaster,PerspectiveCamera,Vector3} from 'three';
import {activityAt,courts,courtX,pitchX} from '../src/play/block.js';
import {parkOrigin} from '../src/play/site.js';
import {district} from '../src/play/district.js';
import {trackPoint} from '../src/play/park.js';
import {fishingSites} from '../src/fishing-sites.js';
import {catalog} from '../src/play/catalog.js';
import {sportsActions} from '../src/play/entrances.js';
import {residents} from '../src/citizens.js';
import {fresh} from '../src/play/passport.js';
import {prepareSession,session} from '../src/play/session.js';

test('map targets match all running lanes, the grass pitch, the three courts and neutral paving',()=>{
  for(let lane=0;lane<6;lane++)for(let step=0;step<100;step++){
    const p=trackPoint(lane,step);
    assert.equal(activityAt(p.x,p.z),'track');
  }
  assert.equal(activityAt(pitchX,0),'football');
  for(const [id,z] of Object.entries(courts))assert.equal(activityAt(courtX,z),id);
  assert.equal(activityAt(0,-15),'menu');
});

test('the 3D deck and instanced fishing buoys expose distinct map targets',()=>{
  const {root}=district(new Scene(),new Vector3(),()=>{});
  root.updateMatrixWorld();
  function pick(at){
    const ray=new Raycaster(at.clone().add(new Vector3(0,10,0)),new Vector3(0,-1,0));
    for(const hit of ray.intersectObject(root)){
      for(let node=hit.object;node;node=node.parent){
        if(node.userData.sportAt)return node.userData.sportAt(hit.point,hit.instanceId);
      }
    }
  }
  for(const [x,z,expected] of [[-4,0,'football'],[-11,0,'track'],[8,-10,'basketball'],[8,0,'volleyball'],[8,10,'badminton']]){
    assert.equal(pick(parkOrigin.clone().add(new Vector3(x,0,z))),expected);
  }
  const buoys=root.getObjectByName('fishing-spots');
  assert.equal(buoys.count,fishingSites.length);
  fishingSites.forEach((site,index)=>{
    const at=new Vector3().fromArray(buoys.instanceMatrix.array,index*16+12);
    assert.equal(pick(at),site.id);
  });
});

test('facility shortcuts reach every field game and all six shores in both languages',()=>{
  const places=['school','court','harbor','park','beach','village-store','naha-airport','wheel','lookout','cinema'];
  for(const en of [true,false]){
    const content=places.map(id=>sportsActions(id,en)).join(' ');
    if(en)assert.doesNotMatch(content,/[\u3400-\u9fff]/);
    const entries=new Set([...content.matchAll(/data-sports="([^"]+)"/g)].map(x=>x[1]));
    const {items}=catalog(en);
    const known=new Set([...items,...fishingSites].map(p=>p.id));
    for(const id of entries)assert.ok(known.has(id),id);
    for(const {id} of [...items.filter(e=>e.engine==='field'),...fishingSites])assert.ok(entries.has(id),id);
    assert.equal(sportsActions('hospital',en),'');
  }
});

test('quick play needs no street and keeps the visitor, claim and residents separate',async()=>{
  const before=structuredClone(residents),person=residents[1];
  const world={scene:new Scene(),weather:()=>({rain:false,night:false,wind:.3}),ensurePark(){}};
  const view=new PerspectiveCamera(),focus=new Vector3();
  for(const entry of catalog(false).items.filter(e=>e.engine==='field')){
    const engine=await prepareSession(entry,world);
    for(const mode of ['play','practice','watch'])for(const id of [undefined,person.id]){
      const game=session({entry,engine,mode,profile:fresh(),world,walker:{avatar:{id}},en:false,reduced:false,status(){},result(){}});
      if(id)assert.equal(game.roster.filter(p=>p?.id===id).length,Number(mode!=='watch'));
      if(mode!=='watch')assert.equal(game.roster[0],id?person:null);
      game.step(.03);game.aim(view,focus,.47);
      assert.ok([...view.position,...focus].every(Number.isFinite));
      game.dispose();
      assert.equal(world.scene.children.length,0);
    }
  }
  assert.deepEqual(residents,before);
});
