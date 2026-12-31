import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,PerspectiveCamera,Vector3} from 'three';
import {race} from '../src/play/relay.js';
import {blank,clock} from '../src/play/motion.js';
import {device} from '../src/play/input.js';

function fixture(mode='play',options={}){
  const group=new Group(),points=[],notes=[],meters=[],ends=[];
  const game=race({id:'track',group,mode,auto:mode==='watch',en:true,...options,
    status:note=>notes.push(note),
    actor(i,x,y,z,yaw,pose){points[i]={x,y,z,pose};},
    meter(fraction){meters.push(fraction);},
    finish(text,n){ends.push({text,n});}
  });
  const step=input=>game.step(1/60,input);
  for(let i=0;i<181;i++)step({});
  return {group,points,notes,meters,ends,game,step};
}

test('direction presses, quick touch releases and pad strokes survive a render frame without a tick',t=>{
  const root=new EventTarget(),keys=blank(),run=clock(),controller=new AbortController();
  const previous={window:globalThis.window,document:globalThis.document};
  globalThis.window=new EventTarget();globalThis.document=new EventTarget();
  t.after(()=>{
    controller.abort();
    for(const [k,v] of Object.entries(previous)){
      if(v===undefined)delete globalThis[k];else globalThis[k]=v;
    }
  });
  const pad={closest:()=>true,setPointerCapture(){},style:{setProperty(){}},
    getBoundingClientRect:()=>({left:0,top:0,width:100,height:100})};
  const boost={dataset:{press:'b'},closest:()=>false,setPointerCapture(){}};
  let target;
  root.querySelector=()=>pad;root.querySelectorAll=()=>[];root.closest=()=>target;
  device(root,keys,controller.signal,()=>{},()=>{});
  const fire=(el,name,args)=>el.dispatchEvent(Object.assign(new Event(name),args));
  fire(root,'keydown',{code:'ArrowLeft'});
  fire(root,'keydown',{code:'ArrowLeft',repeat:true});
  fire(window,'keyup',{code:'ArrowLeft'});
  const events=[];
  const tick=(_,k)=>events.push([k.taps,k.tapSide,k.b,k.x]);
  run(1/120,keys,tick);
  assert.equal(events.length,0);
  run(1/120,keys,tick);
  assert.deepEqual(events.pop(),[1,-1,false,0]);
  target=boost;
  for(let n=0;n<2;n++){
    fire(root,'pointerdown',{button:0,pointerId:n});
    fire(root,'pointerup',{pointerId:n});
  }
  run(1/30,keys,tick);
  assert.deepEqual(events.splice(0),[[2,0,true,0],[0,0,false,0]]);
  target=pad;
  fire(root,'pointerdown',{button:0,pointerId:2,clientX:11,clientY:50});
  fire(root,'pointermove',{pointerId:2,clientX:12,clientY:51});
  fire(root,'pointermove',{pointerId:2,clientX:88,clientY:50});
  fire(root,'pointerup',{pointerId:2});
  run(1/60,keys,tick);
  assert.deepEqual(events.pop(),[2,1,false,0]);
  fire(root,'keydown',{code:'KeyD'});
  fire(window,'blur',{});
  assert.deepEqual(keys,blank());
});

test('one-lap practice rewards a repeated stride, holding is steady, and easing off restores stamina',()=>{
  const paced=fixture('practice'),held=fixture('practice'),coast=fixture('practice');
  const forward=f=>Math.hypot(f.points[0].z-5.5,f.points[0].x+10.02);
  for(let i=0;i<126;i++){
    paced.step(i%12===0?{x:i%24?1:-1}:{});
    held.step({heldB:true});
    coast.step(i===0?{a:true}:{});
  }
  assert.ok(forward(paced)>forward(held)&&forward(held)>forward(coast));
  const before=paced.meters.at(-1);
  assert.ok(before<held.meters.at(-1));
  for(let i=0;i<90;i++)paced.step({});
  assert.ok(paced.meters.at(-1)>before);
  for(let i=0;i<520;i++)paced.step(i%11===0?{b:true}:{});
  assert.ok(paced.notes.some(n=>n.includes('Recovering')));
  assert.ok(paced.meters.every(n=>n>=0&&n<=1));
  for(let i=0;i<720;i++)paced.step({});
  assert.equal(paced.ends.length,1);
  assert.ok(!paced.group.getObjectByName('relay-exchange-zone'));
});

test('three accurate handovers beat missed passes; holding start also finishes all four legs',()=>{
  const paced=fixture(),held=fixture(),missed=fixture();
  const zone=paced.group.getObjectByName('relay-exchange-zone');
  assert.ok(zone.visible&&zone.geometry.attributes.position.array.every(Number.isFinite));
  for(let i=0;i<4100;i++){
    paced.step({heldB:true,a:paced.notes.at(-1)?.includes('Pass now!')});
    held.step({heldA:true});
    missed.step({heldB:true});
    for(let j=0;j<3;j++){
      const a=paced.points[j],b=paced.points[j+1];
      assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>.46);
    }
  }
  assert.equal(paced.notes.filter(s=>s==='Perfect pass!').length,3);
  assert.equal(held.notes.filter(s=>s==='Clean pass').length,3);
  assert.equal(missed.notes.filter(s=>s.includes('Late pass')).length,3);
  assert.ok(!zone.visible);
  for(const f of [paced,held,missed]){
    assert.equal(f.ends.length,1);
    assert.match(f.ends[0].text,/^#[123]/);
  }
  assert.ok(paced.ends[0].n>missed.ends[0].n);
});

test('spectators keep the full relay and a stationary reduced-motion camera without player markings',()=>{
  const f=fixture('watch',{reduced:true});
  const view=new PerspectiveCamera(),focus=new Vector3();
  f.game.aim(view,focus,.55,false);
  const first=view.position.clone();
  for(let i=0;i<4200;i++)f.step({});
  f.game.aim(view,focus,.55,false);
  assert.ok(view.position.equals(first));
  assert.ok(!f.group.getObjectByName('relay-exchange-zone'));
  assert.equal(f.ends.length,1);
  assert.equal(f.points.length,12);
});
