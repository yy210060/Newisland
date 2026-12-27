import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Box3, Vector3, Matrix4 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { residents } from '../src/citizens.js';
import { petFace } from '../src/cozy-pets.js';
import { shopState } from '../src/life-data.js';
import { residentGesture, petGesture } from '../src/life-gestures.js';
import { meetings } from '../src/neighbourhood.js';
import { footPath, walkPosition } from '../src/routes.js';
import { createWalkers } from '../src/walkers.js';

test('both neighbours wave without stopping or accelerating and keep their umbrella grips in rain', () => {
  const epoch = Date.UTC(2026, 11, 30), pair = residents.slice(30, 32);
  const states = pair.map(({id, home}, i) => ({
    id, phase: 'commute-shop', from: home, destination: 'village-store',
    startsAt: epoch - 2100*i, endsAt: epoch - 2100*i + 35000
  }));
  const path = footPath(pair[0].home, 'village-store', true);
  for (const rain of [false, true]) {
    const walkers = createWalkers({});
    walkers.setLife({ states });
    walkers.setRain(rain);
    const hands = walkers.group.children.find(m => m.userData.walker === 'limbs' && m.geometry.type === 'SphereGeometry');
    const indices = pair.map(p => walkers.targets.findIndex(v => v.person === p));
    const matrix = new Matrix4(), v = new Vector3(), waving = new Set();
    for (let ms = 7900; ms <= 10300; ms += 40) {
      walkers.update(ms/1000, epoch+ms);
      for (const [i, state] of states.entries()) {
        const point = walkers.lookup(state.id);
        const t = (epoch+ms-state.startsAt)/(state.endsAt-state.startsAt);
        assert.ok(point.distanceTo(walkPosition(path, t)) < .0001);
        hands.getMatrixAt(indices[i]*2+1, matrix);
        v.setFromMatrixPosition(matrix);
        if (v.y-point.y > .99) waving.add(state.id);
        if (rain) assert.ok(Math.abs(v.y-point.y - .506*1.45) < .001);
      }
    }
    assert.equal(waving.size, rain ? 0 : 2);
  }
});

test('meeting and shopping gestures stay inside their existing activity windows', () => {
  const [a,b] = residents.slice(30,32);
  const states = new Map([a,b].map((p,i)=>[p.id,{phase:'sleep',startsAt:-16731*i,endsAt:102000-16731*i}]));
  const meal = meetings(states,13000,false);
  const left = residentGesture({},13,0,null,meal.get(a.id),null,false,-1);
  const right = residentGesture({},13,1,null,meal.get(b.id),null,false,1);
  assert.ok(left.yaw < 0 && right.yaw > 0);
  const walk = residentGesture({},35,0,null,meetings(states,35000,false).get(a.id),null,false,1);
  const dry = residentGesture({},35,0,null,meetings(states,35000,true).get(a.id),null,true,1);
  assert.ok(walk.yaw > 0 && dry.pitch < walk.pitch);
  assert.equal(dry.lift,0);
  for (const destination of ['village-store','tower']) {
    const state = {phase:'shop', destination, startsAt:0, endsAt:43000};
    let reach=0, lean=0, yaw=0;
    for(let ms=0; ms<43000; ms+=50) {
      const step = shopState(state,ms);
      const p = residentGesture({},ms/1000,1,null,null,step,false);
      reach = Math.max(reach,p.reach);
      lean = Math.max(lean,Math.abs(p.lean));
      yaw = Math.max(yaw,Math.abs(p.yaw));
      if(step.phase!=='checkout') assert.equal(p.reach,0);
      if(step.phase!=='queue' || step.progress<.53 || step.progress>.79) assert.equal(Math.abs(p.lean),0);
    }
    assert.ok(reach>.95 && lean>.03 && yaw>.20);
  }
});

test('cats and dogs sniff, look towards their owner, shake off rain and keep paws planted on both actual GLBs', async t => {
  const saved = { self: globalThis.self, createImageBitmap: globalThis.createImageBitmap };
  globalThis.self = globalThis;
  globalThis.createImageBitmap = async () => ({width:1,height:1,close(){}});
  t.after(() => {
    for (const [key,value] of Object.entries(saved)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  });
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  for (const cat of [true,false]) {
    const name = cat ? 'cozy-cat-vuena' : 'cozy-biscuit-puppy';
    const bytes = await readFile(new URL('../public/art/'+name+'.glb',import.meta.url));
    const {scene,animations} = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
    const sample = petFace(scene,cat,animations.find(clip=>clip.name==='idle'));
    const box = new Box3().setFromObject(scene,true), floor=box.min.y, height=box.max.y-floor;
    const paws = (cat?['FrontLowerLeg_L','FrontLowerLeg_R','BackLowerLeg_L','BackLowerLeg_R']:
      ['paw_FL','paw_FR','paw_BL','paw_BR']).map(key=>scene.getObjectByName(key));
    const anchors = paws.map(b=>b.getWorldPosition(new Vector3()));
    const head = scene.getObjectByName(cat?'Head':'head'), origin = new Vector3();
    const owner = new Vector3(.62,0,.5);
    for(const mode of ['owner','sniff','rain','walking']) {
      const gait={motion:mode==='walking'?1:0,angle:0};
      let up=0, down=0, left=0, right=0, ear=0, tail=0;
      for(let i=0; i<54; i++) {
        const time=i/30;
        const p=petGesture(gait,time,0,cat,mode==='rain',false,mode==='owner'?owner:null,origin);
        sample(time*.85,p);
        const q=head.quaternion.clone();
        sample(time*.85,p);
        assert.ok(head.quaternion.angleTo(q)<1e-5,'same frame must not accumulate an offset');
        up=Math.min(up,p.pitch);
        down=Math.max(down,p.pitch);
        left=Math.min(left,p.yaw);
        right=Math.max(right,p.yaw);
        tail=Math.max(tail,Math.abs(p.tail));
        ear=Math.max(ear,Math.abs(p.ear));
        if(i%6===0) {
          box.setFromObject(scene,true);
          assert.ok(box.min.y >= floor-.0001 && box.max.y-floor <= height*1.05);
          for(const [j,paw] of paws.entries()) assert.ok(paw.getWorldPosition(new Vector3()).distanceTo(anchors[j])<1e-6);
        }
      }
      if(mode==='owner') assert.ok(up<-.22 && right>.3);
      if(mode==='sniff') assert.ok(down>.20 && ear>.035);
      if(mode==='rain') assert.ok(left<-.09 && right>.09);
      if(mode==='walking') assert.ok(tail>.08 && down===0 && up===0);
    }
  }
});
