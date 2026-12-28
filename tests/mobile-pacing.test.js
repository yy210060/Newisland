import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mobilePacing,qualityName,renderBudget,resolution,overviewRatio} from '../src/render-quality.js';
import {shadowDue} from '../src/shadow-frame.js';

const target=1000/30;
function stream(){
  const {sample,reset}=mobilePacing();
  let now=0;
  sample(now,target,true);
  return {reset,run(n,delta,eligible=true){
    let value;
    while(n-->0)value=sample(now+=delta,target,eligible);
    return value;
  }};
}
test('auto starts at standard resolution and keeps standard shadow detail',()=>{
  assert.equal(qualityName('auto'),'auto');
  for(const mobile of [true,false]){
    assert.deepEqual(renderBudget('auto',mobile),renderBudget('standard',mobile));
    for(const near of [true,false])for(const inside of [true,false])for(const dpr of [1,1.25,2,3]){
      const args=[mobile,near,inside,dpr,390*844];
      const ratio=resolution('standard',...args);
      assert.equal(resolution('auto',...args),ratio);
      assert.equal(overviewRatio(ratio,1,false),ratio);
      assert.equal(overviewRatio(ratio,2,true),ratio);
      assert.ok(overviewRatio(ratio,2,false)>=Math.max(ratio*.92,Math.min(1,ratio)));
    }
  }
});
test('sustained pressure slows shadow refresh, then limits only supersampled overviews, with a slower recovery',()=>{
  const s=stream();
  assert.equal(s.run(79,50),0);
  assert.equal(s.run(1,50),1);
  assert.equal(s.run(80,50),2);
  assert.equal(shadowDue(.2,0,true,true,1),false);
  assert.equal(shadowDue(.281,0,true,true,2),true);
  assert.equal(shadowDue(.2,0,true,true),true);
  assert.equal(s.run(200,target),2);
  assert.equal(s.run(108,target),1);
  assert.equal(s.run(308,target),0);
});
test('pause, visibility and switching manually never accumulate slow samples',()=>{
  const s=stream();
  for(let i=0;i<100;i++){
    assert.equal(s.run(60,50),0);
    assert.equal(s.run(1,9000),0);
    assert.equal(s.run(50,50),0);
    assert.equal(s.run(1,500,false),0);
  }
  assert.equal(s.run(170,50),2);
  assert.equal(s.run(1,16,false),0);
  s.reset();
  assert.equal(s.run(60,50),0);
});
test('30 simulated minutes of stable, throttled and interrupted rendering recover without oscillating',()=>{
  const s=stream();
  let prior=0,changes=0,frames=0;
  for(let minute=0;minute<30;minute++){
    const slow=minute%5===2;
    const dt=slow?50:target;
    for(let i=0;i<(slow?1200:1800);i++){
      const level=s.run(1,dt+(i%2===0?.4:-.4));
      if(level!==prior)changes++;
      prior=level;
      frames++;
    }
    assert.equal(prior,slow?2:0);
    if(minute%5===4){s.reset();assert.equal(s.run(1,15000,false),0);}
  }
  assert.equal(changes,24);
  assert.equal(frames,50400);
});
