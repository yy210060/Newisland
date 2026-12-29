import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group,PerspectiveCamera,Vector3} from 'three';
import {animals} from '../src/citizens.js';
import {gardenCat,petHome} from '../src/pet-home.js';
import {gardenDisplay,verandaSite,verandaBlocks,byBowl,sampleVeranda} from '../src/cat-routine.js';
import {createPetMovement} from '../src/pet-motion.js';
import {lapDuration} from '../src/cat-lap.js';
import {petPosture} from '../src/pet-activities.js';
import {createWalkGround} from '../src/walk-ground.js';
import {streetTrails} from '../src/street-walk.js';
import {walkLoop} from '../src/routes.js';

const index=animals.findIndex(a=>a.id===gardenCat),cat=animals[index];
const sun=new Vector3(.3,.87,.2);
const {center,entry}=verandaSite();

test('only the intended cat visits, irrespective of adopter text, without altering a profile',()=>{
  const saved={...cat,nickname:'test',note:'unchanged',companion:null};
  for(const id of [gardenCat,'another-cat']){
    const record=Object.freeze({...saved,id});
    const move=createPetMovement(record,index),point=new Vector3();
    let visited=false;
    for(let i=0;i<2000;i++){
      move(i/20,null,false,point,false,sun);
      visited ||= move.activity?.name==='veranda';
    }
    assert.equal(visited,id===gardenCat);
    assert.deepEqual(record,{...saved,id});
  }
});

test('enter and exit through the same path with continuous steps and a level landing',()=>{
  for(const fps of [20,60]){
    const move=createPetMovement(cat,index),point=new Vector3(),last=new Vector3();
    const gate=center.clone();gate.z+=entry;
    let atGarden=false,visits=0,exits=0,wasJumping=false;
    for(let f=0;f<410*fps;f++){
      last.copy(point);
      move(f/fps,null,false,point,false,sun);
      const jumping=move.activity?.jump>0;
      if(f)assert.ok(point.distanceTo(last)<(jumping||wasJumping?3:1.05)/fps);
      wasJumping=jumping;
      const visiting=move.activity?.name==='veranda';
      if(visiting!==atGarden){
        if(visiting)visits++;else exits++;
        assert.ok(point.distanceTo(gate)<.001);
        atGarden=visiting;
        if(exits===2)break;
      }
    }
    assert.equal(visits,2);
    assert.equal(exits,2);
    assert.equal(atGarden,false);
  }
});

test('a drink, alternating paws, wash and nap have distinct poses without sliding on the pad',()=>{
  const point=new Vector3();
  function pose(t){
    const action={};
    sampleVeranda(t,point,action);
    return petPosture({},action,true);
  }
  assert.ok(pose(4.5).nod>.4);
  assert.equal(point.y,.064);
  let left=false,right=false;
  const resting=new Vector3(-.305,.224,.17);
  for(let i=860;i<1090;i++){
    const p=pose(i/100);
    left ||= p.knead<-.9;
    right ||= p.knead>.9;
    assert.ok(point.distanceTo(resting)<1e-6);
  }
  assert.ok(left&&right);
  assert.ok(pose(13.12).wipe>.8);
  assert.equal(pose(21).closed,1);
  assert.ok(point.distanceTo(resting)<1e-6);
  assert.equal(pose(30).closed,0);
});

test('longer naps during rain still allow exercise and a new companion',()=>{
  for(const companion of [null,walkLoop(petHome(cat))[3]]){
    const move=createPetMovement(cat,index),p=new Vector3();
    for(let f=0;f<1800;f++)move(f/30,null,false,p,true);
    assert.equal(move.activity.doze,1);
    const bed=p.clone();
    for(let f=1800;f<3000+(companion?0:30*lapDuration(false));f++)move(f/30,companion,false,p,!!companion,sun);
    assert.ok(p.distanceTo(bed)>2);
    assert.notEqual(move.activity?.name,'veranda');
  }
});

test('reduced motion opens resting and never relocates a cat that is accompanying someone',()=>{
  const p=new Vector3();
  for(const owner of [null,walkLoop(petHome(cat))[3]]){
    const move=createPetMovement(cat,index);
    move(0,owner,false,p,true,null,true);
    if(owner)assert.equal(move.activity?.name,undefined);
    else assert.equal(move.activity?.doze,1);
    const initial=p.clone();
    move(12,owner,false,p,true,null,true);
    assert.ok(initial.equals(p));
  }
});

test('the water bowl is in reach from the path and the shelter does not occupy the street',()=>{
  const {x,y,z}=center;
  const ground=createWalkGround(streetTrails(),null,verandaBlocks);
  assert.equal(ground.sample(x,z,y,'soochow'),null);
  assert.ok(!verandaBlocks(x,y+3,z,'soochow')&&!verandaBlocks(x,y,z,'housing'));
  for(let i=0;i<=20;i++){
    const p={x,y,z:z+entry+(-1.08-entry)*i/20};
    assert.equal(ground.sample(p.x,p.z,p.y,'soochow')?.area,'soochow');
    if(p.z>z-1.8)assert.ok(byBowl(p,'soochow'));
    assert.ok(!byBowl(p,'housing'));
  }
  assert.ok(!byBowl({x,y,z:z+1.1},'soochow'));
  assert.ok(!byBowl({x,y:y+2,z:z-1.1},'soochow'));
});

test('the close model loads once, reveals the bed overhead and honours night, refill and motion settings',async()=>{
  const parent=new Group(),eye=new PerspectiveCamera();
  let ready;
  const loaded=new Promise(resolve=>{ready=resolve;});
  const garden=gardenDisplay(parent,ready);
  function frame(t,still=false,night=false,point=center,close=true){
    garden.frame(eye,point,close,t,still,night,null);
  }
  frame(0,false,false,center,false);
  frame(1,false,false,new Vector3(80,0,90));
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(parent.children.length,0);
  frame(2);frame(2);
  await loaded;
  frame(3);
  const model=parent.children[0],part=id=>model.getObjectByName('garden-'+id);
  assert.equal(parent.children.length,1);
  assert.ok(model.visible&&model.position.equals(center));
  let meshes=0;
  model.traverseVisible(n=>{if(n.isMesh)meshes++;});
  assert.ok(meshes<=21);
  assert.ok(!part('lights').visible&&!part('stream').visible);
  assert.ok(Math.abs(part('canopy').scale.z*1.8-2.88)<1e-6);
  eye.rotation.x=-Math.PI/2;
  garden.refill();frame(4,false,true);
  assert.ok(part('lights').visible&&part('stream').visible);
  assert.ok(part('canopy').scale.z<.1);
  frame(4.4,true);
  assert.ok(!part('stream').visible);
  frame(7);
  assert.ok(!part('stream').visible);
  frame(8,false,false,new Vector3(80,0,90));
  assert.equal(model.visible,false);
});

test('scene integration leaves the saved companion and adopter fields in control',async()=>{
  const {createWalkers}=await import('../src/walkers.js');
  const {residents}=await import('../src/citizens.js');
  const now=Date.UTC(2026,0,1);
  const walkers=createWalkers({});
  const owner=residents[0].id;
  const record=Object.freeze({id:cat.id,nickname:'test',note:'as entered',companion:owner});
  const saved=structuredClone(record);
  walkers.setCompanions(Object.freeze([record]));
  walkers.update(0,now,true);
  assert.equal(walkers.companionKind(owner),'cat');
  assert.notEqual(walkers.gardenPet.activity?.name,'veranda');
  assert.ok(walkers.lookup(gardenCat).distanceTo(center)>1);
  assert.deepEqual(record,saved);
  const solo=createWalkers({});
  solo.setCompanions([Object.freeze({...record,companion:null})]);
  solo.update(0,now,true);
  assert.equal(solo.gardenPet.activity.doze,1);
  const bedOffset=solo.lookup(gardenCat).clone().sub(center);
  assert.ok(bedOffset.distanceTo(new Vector3(-.305,.224,.17))<.001);
});

test('the extended playroom, including the collision margins, stays clear of the public footway',async()=>{
  const {layoutConstraints}=await import('../src/district-layout.js');
  const {overlapsCorridor}=await import('../src/street-layout.js');
  const {groundById}=await import('../src/islands.js');
  const land=groundById.get('soochow');
  const {protectedRoutes}=layoutConstraints(land);
  for(const [lo,hi,back] of [[-1.31,1.31,-1.02],[-2.345,-1.31,.24]]){
    const foot=[[lo,back],[hi,back],[hi,2.10],[lo,2.10]].map(([x,z])=>[x+center.x-land.x,z+center.z-land.z]);
    for(const route of protectedRoutes)assert.ok(!overlapsCorridor(foot,route),JSON.stringify(route));
  }
  assert.ok(verandaBlocks(center.x-2,center.y,center.z+.62,'soochow'));
  assert.ok(!verandaBlocks(center.x-2,center.y,center.z-.42,'soochow'));
});

test('on a cold nap the blanket unfolds over the torso, clear of the face, and folds before play',async()=>{
  const {createVeranda}=await import('../src/cat-veranda.js');
  const room=createVeranda(),part=id=>room.getObjectByName('garden-'+id);
  const cloth=part('quilt'),point=new Vector3(),action={};
  function pose(t,temp=14,still=false){
    sampleVeranda(t,point,action);
    room.userData.update(t,still,false,action,false,temp);
    cloth.geometry.computeBoundingBox();
    return cloth.geometry.boundingBox;
  }
  assert.ok(pose(9).max.x<-.25);
  assert.ok(pose(18,20).max.x>.4);
  assert.ok(pose(18,20).max.z<.16);
  assert.ok(pose(18,21).max.x<-.25);
  assert.ok(pose(18,14,true).max.x>.4);
  assert.equal(cloth.position.y,0);
  assert.ok(pose(29).max.x<-.25);
  let tapped=false;
  for(let i=0;i<450;i++){
    pose(i/10);
    if(Math.abs(point.z+.86)<.4)assert.ok(part('door').scale.y<.1);
    if(action.doze>.1)assert.equal(part('door').scale.y,1);
    if(part('fish').position.z>.02){
      assert.ok(point.z>1.1);
      tapped=true;
    }
  }
  assert.ok(tapped);
});

test('the cat goes out in sunshine and sustained rain, shops with the carer and walks home independently',async()=>{
  const {carerWalk,teaStop}=await import('../src/carer-walk.js');
  for(const wet of [true,false]){
    const move=createPetMovement(cat,index),p=new Vector3(),carer=new Vector3(),last=new Vector3();
    let seenHome=false,shopping=false,ownWalk=false,returned=false,chase=false,secondSolo=false;
    for(let i=0;i<(380+lapDuration(false)+lapDuration(true))*20;i++){
      const t=i/20;
      move(t,null,false,p,wet,sun);
      const pose=carerWalk(t,false,{},move.care);
      last.copy(carer);
      carer.set(pose.x,pose.y,pose.z).add(center);
      if(i)assert.ok(carer.distanceTo(last)<.054);
      if(move.activity?.name==='veranda'){
        seenHome=true;
        if(ownWalk)returned=true;
      }else if(move.care.distance!==null){
        assert.ok(seenHome);
        assert.ok(carer.distanceTo(p)>.42 && carer.distanceTo(p)<.8);
        if(move.activity?.tea){
          assert.equal(move.care.distance,teaStop);
          shopping ||= pose.watch>.8;
        }
      }else if(shopping && p.distanceTo(center)>6){
        ownWalk=true;
        if(returned)secondSolo=true;
      }
      chase ||= !!move.leaf && move.leaf.elapsed>move.leaf.launch;
    }
    assert.ok(shopping && ownWalk && returned && secondSolo);
    assert.equal(chase,!wet);
  }
});

test('the seaward garden joins campus on the same grade, with visible paving and furniture clear of the approach',async()=>{
  const {createCampusGarden,gardenSurface,insideGarden}=await import('../src/campus-garden.js');
  const {yardBlocked}=await import('../src/cat-yard.js');
  const {cottageOutline}=await import('../src/cat-cottage.js');
  const {Raycaster}=await import('three');
  const land=createCampusGarden(),cottage=cottageOutline();
  assert.ok(land.position.distanceTo(center)<.001);
  assert.ok(cottage.count<=cottage.instanceMatrix.count);
  land.updateMatrixWorld(true);
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));
  const ground=createWalkGround(streetTrails(),null,(x,y,z,id)=>verandaBlocks(x,y,z,id)||
    id==='soochow'&&yardBlocked(x-center.x,z-center.z));
  for(const dx of [0,.7]){
    const x=center.x+dx;
    let y=center.y;
    for(let i=0;i<=100;i++){
      const dz=entry+(-1.06-entry)*i/100,z=center.z+dz;
      const floor=ground.sample(x,z,y,'soochow');
      assert.equal(floor?.area,'soochow');
      assert.ok(Math.abs(y-floor.y)<.06);
      y=floor.y;
      ray.ray.origin.set(x,3,z);
      const hit=ray.intersectObject(land,true)[0];
      assert.ok(hit && Math.abs(hit.point.y-y)<.01);
    }
  }
  assert.ok(insideGarden(-2.3,2.67,.18));
  assert.ok(yardBlocked(-1.94,-2.14)&&!yardBlocked(0,-2.14));
  assert.equal(gardenSurface(center.x,center.z+3.8,center.y),null);
  assert.equal(gardenSurface(center.x,center.z+2.45,center.y+2),null);
});

test('cutting away a side wall clears the beam from the sightline to the napping cat',async()=>{
  const {createVeranda}=await import('../src/cat-veranda.js');
  const {Raycaster,Mesh}=await import('three');
  const room=createVeranda(),eye=new PerspectiveCamera();
  const target=new Vector3(-.305,.55,.17);
  const ray=new Raycaster();
  for(const sign of [-1,1]){
    eye.position.set(target.x+sign*3,2.68,.17);
    eye.lookAt(target);
    room.userData.frame(eye);
    room.updateMatrixWorld(true);
    ray.set(eye.position,eye.getWorldDirection(new Vector3()));
    ray.far=eye.position.distanceTo(target);
    room.traverseVisible(node=>{
      if(!node.isMesh||node.isSkinnedMesh)return;
      const hits=[];
      Mesh.prototype.raycast.call(node,ray,hits);
      assert.equal(hits.length,0,node.name+' blocks the pillow');
    });
  }
});

test('two gentle strokes meet the cat at the tea stop, then both resume their walk',async()=>{
  const {carerWalk,teaStop}=await import('../src/carer-walk.js');
  const {createCarer}=await import('../src/cat-carer.js');
  const man=createCarer(),hand=man.getObjectByName('palm1');
  for(const fps of [20,60]){
    const move=createPetMovement(cat,index),p=new Vector3(),pose={},gesture={};
    let mark,completed=false,peaks=0,last=0,contactFrames=0;
    for(let i=0;i<(120+lapDuration(false))*fps;i++){
      const t=i/fps;
      move(t,null,false,p,fps===20,sun);
      carerWalk(t,false,pose,move.care);
      petPosture(gesture,move.activity,true);
      if(!move.activity?.tea){
        assert.equal(pose.pat,null);
        if(move.activity?.lap==null)assert.equal(gesture.upright,0);
        if(mark){
          assert.ok(p.distanceTo(mark)<.002);
          completed=true;
          break;
        }
        continue;
      }
      mark??=p.clone();
      assert.equal(move.care.distance,teaStop);
      if(move.activity.elapsed===0){assert.equal(pose.pat,null);continue;}
      assert.equal(move.activity.pat,pose.pat);
      assert.equal(pose.motion,0);
      const {touch,stroke}=pose.pat;
      if(stroke>.95&&last<=.95)peaks++;
      last=stroke;
      if(touch!==1)continue;
      assert.ok(gesture.closed>.85 && gesture.upright===1 && gesture.nod<-.2);
      assert.ok(pose.crouch>.4 && pose.watch===1 && !pose.pour);
      assert.ok(Math.abs(p.distanceTo(mark)-.07)<.001);
      man.position.set(pose.x,pose.y,pose.z).add(center);
      man.rotation.y=pose.angle;
      man.userData.pose(pose);
      const palm=hand.getWorldPosition(new Vector3()).sub(p);
      assert.ok(palm.y>.65 && palm.y<.71);
      assert.ok(Math.hypot(palm.x,palm.z)<.21);
      contactFrames++;
    }
    assert.equal(peaks,2);
    assert.ok(completed && contactFrames>2.4*fps);
  }
});

test('no touch is scheduled at rest or while following a newly assigned companion',async()=>{
  const move=createPetMovement(cat,index),p=new Vector3();
  for(let i=0;i<1800;i++){
    move(i/20,null,false,p,false,sun);
    if(move.activity?.name==='veranda')assert.ok(!move.care.pat);
    if(move.care.pat?.touch===1){
      move((i+1)/20,p.clone(),false,p,false,sun);
      assert.equal(move.care.pat,null);
      const {carerWalk}=await import('../src/carer-walk.js');
      assert.equal(carerWalk(0,true,{},move.care).pat,null);
      return;
    }
  }
  assert.fail('The shared tea stop was never reached');
});
