import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Line3, Matrix4, Vector3 } from 'three';
import { animals } from '../src/citizens.js';
import { walkLoop } from '../src/routes.js';
import { createPetMovement } from '../src/pet-motion.js';
import { followLeaf, petPosture } from '../src/pet-activities.js';
import { driftingLeaves } from '../src/pet-leaf.js';

test('cats stretch before turning to sunlight, relax their eyelids, and quietly release in shade',()=>{
  const cat=animals[0], point=new Vector3();
  function sunBath(sun,sheltered=false) {
    const move=createPetMovement(cat,0);
    let stretch=false,turn=null;
    for(let i=1;i<=15*40;i++){
      move(i/40,null,false,point,sheltered,sun);
      const p=petPosture({},move.activity,true);
      if(p.bow>.9)stretch=true;
      if(p.bask<.99)continue;
      assert.ok(stretch);
      assert.ok(p.closed>.9 && p.nod<-.3 && p.bow===0);
      turn=p.turn;
      const here=point.clone();
      let last=p.bask;
      for(let j=1;j<=16;j++){
        move((i+j)/40,null,false,point,false,null);
        const {bask}=petPosture({},move.activity,true);
        assert.ok(bask<=last && last-bask<.1);
        if(bask>0)assert.ok(point.equals(here));
        last=bask;
      }
      assert.equal(last,0);
      break;
    }
    return turn;
  }
  const east=new Vector3(.72,.6,.35);
  const turn=sunBath(east);
  assert.ok(Math.abs(turn)>.001);
  assert.ok(Math.abs(turn+sunBath(new Vector3(-.72,.6,-.35)))<1e-8);
  assert.equal(sunBath(null),null);
  assert.equal(sunBath(east,true),null);
  assert.equal(sunBath(new Vector3(.5,-.1,0)),null);
  const wash=t=>petPosture({},{name:'groom',elapsed:t,duration:3.5},true).wipe;
  assert.ok(wash(2)>.9 && wash(2.54)<.1 && wash(2.94)>.7);
});

test('a bow turns into a short leaf chase without changing the route or the planted walking gait',()=>{
  const dog=animals[1], loop=walkLoop(dog.island);
  const segments=loop.slice(1).map((p,i)=>new Line3(loop[i],p));
  const closest=new Vector3();
  for(const fps of [20,60]){
    const move=createPetMovement(dog,1), point=new Vector3(), previous=new Vector3();
    let bowed=false,peak=0,caught=false;
    for(let i=1;i<60*fps;i++){
      previous.copy(point);
      move(i/fps,null,false,point);
      const leaf=move.leaf;
      if(!leaf)continue;
      if(move.activity?.name==='play')bowed=true;
      const p=petPosture({},move.activity,false);
      const {reach,lower}=p;
      followLeaf(p,leaf,point,.89);
      assert.ok(Object.values(p).every(Number.isFinite));
      assert.equal(reach,p.reach);
      assert.equal(lower,p.lower);
      assert.ok(segments.some(s=>s.closestPointToPoint(point,true,closest).distanceTo(point)<1e-6));
      assert.ok(point.distanceTo(leaf.point)<2.5);
      peak=Math.max(peak,point.distanceTo(previous)*fps);
      if(leaf.elapsed-leaf.launch>1.4){
        assert.equal(move.activity,null);
        assert.ok(leaf.weight>.99 && p.focus>.99);
        move((i+1)/fps,fps===60?loop[2]:null,false,point,fps===20);
        assert.equal(move.leaf,null);
        caught=true;
        break;
      }
    }
    assert.ok(bowed && caught);
    assert.ok(peak>1.3 && peak<1.46);
  }
});

test('fallen leaves share one lazy, non-interactive mesh which is hidden between games',()=>{
  const group=new Group(), leaves=driftingLeaves(group,3);
  leaves.start();leaves.finish();
  assert.equal(group.children.length,0);
  const point=new Vector3(12,3,5);
  for(const spin of [1,2,3])leaves.show({point,spin,weight:.5});
  leaves.finish();
  const mesh=group.children[0], hits=[];
  mesh.raycast({},hits);
  assert.equal(hits.length,0);
  assert.equal(group.children.length,1);
  assert.equal(mesh.count,3);
  const matrix=new Matrix4();
  mesh.getMatrixAt(2,matrix);
  assert.ok(new Vector3().setFromMatrixPosition(matrix).equals(point));
  leaves.start();leaves.finish();
  assert.equal(mesh.count,0);
  assert.equal(mesh.visible,false);
});
