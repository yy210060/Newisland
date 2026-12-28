import test from 'node:test';
import assert from 'node:assert/strict';
import {Color,Matrix4,Vector3} from 'three';
import {makeScenePeople,extras} from '../src/scene-people.js';
import {activity,additions,exchangeGaze,prepareActivity} from '../src/scene-activities.js';

test('partners leave the handoff clear and never speak on the move or in reduced motion',()=>{
  const pairs=new Map();
  for(const actor of [...extras,...additions]){
    const job=prepareActivity(actor);
    if(job?.action!=='partner')continue;
    if(!pairs.has(actor.island))pairs.set(actor.island,[]);
    pairs.get(actor.island)[job.index]=(time,still)=>activity(actor,job,time,still);
  }
  assert.equal(pairs.size,12);
  for(const [id,pair] of pairs){
    for(const still of [false,true]){
      for(let time=0;time<120;time+=.25){
        const [a,b]=pair.map(pose=>pose(time,still));
        exchangeGaze(a,b,true);
        exchangeGaze(b,a,false);
        assert(!(a.speech && b.speech),id);
        assert(!(a.nod && b.nod),id);
        if(still || a.motion || b.motion || time%40===19){
          assert(!a.attention&&!b.attention&&!a.speech&&!b.speech,id);
        }else if(time%40===12 || time%40===24.5){
          assert.equal(a.attention*b.attention,1,id);
          assert(Math.abs(a.gazePitch+b.gazePitch)<1e-6,id);
          assert.equal(a.speech,Number(time%40===12),id);
          assert.equal(b.speech,Number(time%40===24.5),id);
        }
      }
    }
  }
});

// Inspect actual instanced meshes, including head orientation and mouth size.
function faces(id){
  const crowd=makeScenePeople(),matrix=new Matrix4(),color=new Color();
  crowd.showDetails({intersectsSphere:()=>true},new Vector3(),true,id);
  const balls=crowd.group.getObjectByName('scene-porcelain');
  return (t,still=false)=>{
    crowd.update(t,still);
    const eyes=[],lips=[];
    for(let i=0;i<balls.count;i++){
      balls.getColorAt(i,color);
      const hex=color.getHex();
      if(hex!==0x352630 && hex!==0x883e3b)continue;
      balls.getMatrixAt(i,matrix);
      const size=new Vector3().setFromMatrixColumn(matrix,1).length();
      if(hex===0x883e3b)lips.push(size);
      else eyes.push({size,direction:new Vector3().setFromMatrixColumn(matrix,2).normalize()});
    }
    return {eyes,lips};
  };
}

test('teacher and seated pupil meet each other’s gaze, then look back down at the artwork',()=>{
  const sample=faces('children');
  const {eyes}=sample(12);
  assert(eyes[0].direction.y<-.15 && eyes[2].direction.y>.15);
  assert(eyes[0].direction.dot(eyes[2].direction)<-.99);
  assert(sample(13.75).eyes[2].direction.y<eyes[2].direction.y-.1);
  assert(sample(18.5).eyes[2].direction.y<-.25);
  assert.deepEqual(sample(12),sample(12));
});

test('interviewee speaks into the extended mic before the reporter replies; blinks are independent',()=>{
  const sample=faces('expression');
  const first=sample(12),second=sample(24.5);
  assert(first.lips[2]>first.lips[0]*1.5);
  assert(second.lips[0]>second.lips[2]*1.5);
  let independent=false;
  for(let t=0;t<12;t+=.1){
    const {eyes}=sample(t);
    assert(Math.abs(eyes[0].size-eyes[1].size)<1e-6);
    if(eyes[0].size<.01 && eyes[2].size>.05)independent=true;
  }
  assert(independent);
  const still=sample(12,true);
  assert(still.eyes.every(eye=>eye.size>.05));
  assert(still.lips.every(size=>size<.014));
  assert.deepEqual(still,sample(24.5,true));
});
