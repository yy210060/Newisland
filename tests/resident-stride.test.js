import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {bootStep,humanStep} from '../src/human-gait.js';
import {residents} from '../src/citizens.js';
import {residentAppearance} from '../src/resident-appearance.js';
import {cozyLook} from '../src/cozy-looks.js';
import {buildCozyPerson,disposeCozyPerson,poseCozyPerson} from '../src/cozy-people.js';
import {standingScale} from '../src/walking-animation.js';

test('stair heights take precedence over the gradient and the shoe lies flat on each tread',()=>{
  const step=humanStep(0,-1,1,.55);
  const boot=bootStep(step,{reach:.13,height:.051,stair:1},.4,1,.068,.052,.108,{});
  assert(Math.abs(boot.pitch)<1e-8);
  assert(Math.abs(boot.y-.051)<1e-8);
  assert.equal(boot.z,.13);
});

test('skinned soles touch the grade, with opposing arm swing and steady pelvis transfer',async()=>{
  const bytes=await readFile(new URL('../public/art/cozy-wardrobe.glb',import.meta.url));
  const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(
    bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  const origin=new Vector3(32,1.64,-85),v=new Vector3();
  for(const person of [residents[0],residents[3]]){
    const appearance=residentAppearance(person);
    const rig=buildCozyPerson(scene,person,cozyLook(person,appearance.index),appearance);
    const shoes=rig.model.children.filter(c=>c.material?.name.startsWith('shoes_'));
    assert(shoes.length);
    for(const grade of [-.4,0,.4]){
      let previous;
      for(let i=0;i<64;i++){
        const phase=i*Math.PI/32;
        const gait={phase,grade,motion:1,angle:.77};
        const feet=[-1,1].map(side=>{
          const step=humanStep(phase,side,gait.motion,.78/standingScale);
          return {...step,height:step.reach*grade};
        });
        poseCozyPerson(rig,origin,gait,standingScale,appearance.shirt,'walk',feet);
        assert.equal(rig.model.scale.x,standingScale*rig.scale);
        const y=rig.hips.position.y;
        if(previous!=null)assert(Math.abs(y-previous)<.009);
        previous=y;
        if(i===0||i===32){
          const depth=bone=>rig.model.worldToLocal(rig.model.getObjectByName(bone).getWorldPosition(v)).z;
          assert((depth('footR')-depth('footL'))*(depth('handR')-depth('handL'))<0);
        }
        // Check deformed shoe geometry, not just the requested IK target.
        const height=[Infinity,Infinity];
        for(const shoe of shoes)for(let j=0;j<shoe.geometry.attributes.position.count;j++){
          shoe.getVertexPosition(j,v);
          const side=v.x<0?0:1;
          height[side]=Math.min(height[side],v.y-grade*v.z);
        }
        for(const side of [0,1])if(feet[side].stance)
          assert(Math.abs(height[side])<.005,'grade '+grade+' at frame '+i+' gap '+height[side]);
      }
    }
    disposeCozyPerson(rig);
  }
});
