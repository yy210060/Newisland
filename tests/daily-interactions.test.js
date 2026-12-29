import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4, Vector3} from 'three';
import {residents} from '../src/citizens.js';
import {createWalkers} from '../src/walkers.js';
import {residentGesture} from '../src/life-gestures.js';
import {expression} from '../src/resident-manner.js';

test('neighbours take turns at supper and put the spoons away before leaving the suite',()=>{
  const [host,guest]=residents.slice(30,32);
  const walkers=createWalkers({});
  const states=[host,guest].map((p,i)=>({...p,phase:'sleep',destination:p.home,
    startsAt:-16731*i,endsAt:102000-16731*i}));
  walkers.setLife({epoch:0,travelEpoch:0,states});
  walkers.setCutaway({id:host.home,x:0,y:0,z:0,occupant:host,size:[10,9]});
  const props=()=>walkers.group.getObjectByName('resident-hand-props');
  function sample(time,reduced=false){
    walkers.update(time,time*1000,reduced);
    assert.equal(props().count,6);
    assert.ok(walkers.lookup(host.id).distanceTo(walkers.lookup(guest.id))>.84);
    return [1,4].map(i=>{
      const m=new Matrix4();
      props().getMatrixAt(i,m);
      return new Vector3().setFromMatrixPosition(m);
    });
  }
  const first=sample(13),second=sample(15.65);
  assert.ok(first[0].y>1.08 && first[1].y<.85);
  assert.ok(second[1].y>1.08 && second[0].y<.85);
  assert.ok(first[0].z>second[0].z && second[1].z>first[1].z);
  assert.deepEqual(sample(13,true),sample(15.65,true));
  walkers.setCutaway(null);
  walkers.update(16,16000);
  assert.equal(props().visible,false);
});

test('checkout card is taken out while queuing, stowed before the bag and never used as a picking target',()=>{
  const person=residents[30],walkers=createWalkers({});
  const state={...person,phase:'shop',destination:person.shop,startsAt:0,endsAt:29000};
  walkers.setLife({epoch:0,travelEpoch:0,states:[state]});
  function sample(ms,reduced=false){
    walkers.update(ms/1000,ms,reduced);
    const mesh=walkers.group.getObjectByName('resident-hand-props');
    if(!mesh?.visible)return 0;
    const hits=[];
    mesh.raycast(null,hits);
    assert.deepEqual(hits,[]);
    const m=new Matrix4();
    mesh.getMatrixAt(0,m);
    assert.ok(new Vector3().setFromMatrixPosition(m).distanceTo(walkers.lookup(person.id))<1.44);
    return mesh.count;
  }
  assert.equal(sample(12000),0);
  assert.equal(sample(13500),3);
  assert.equal(sample(17000),3);
  assert.equal(sample(17000,true),0);
  assert.equal(sample(18900),0);
  assert.equal(sample(20000),6);
});

test('a reply has a distinct nod, and passengers stow phones to look at the arriving vehicle',()=>{
  const greet=reply=>residentGesture({},1.1,0,1.1,null,null,false,.6,true,0,reply);
  assert.ok(greet(true).nod>greet(false).nod+.08);
  assert.ok(Math.abs(greet(true).wave-greet(false).wave)>.4);
  function sample(time,bearing,reduced=false,mode='walk'){
    const gait={motion:0};
    residentGesture(gait,time,0,null,null,null,false);
    expression(gait,time,0,mode,reduced,{start:0,end:4},time,bearing);
    return gait.gesture;
  }
  assert.equal(sample(1.5,1).phone,1);
  for(const side of [-1,1]){
    for(const mode of ['walk','chair']){
      const near=sample(3.4,side,false,mode);
      assert.equal(near.phone,0);
      assert.ok(side*near.look>.5 && near.pitch<-.12);
      assert.equal(Math.abs(sample(3.4,side,true,mode).look),0);
      assert.equal(Math.abs(sample(4,side,false,mode).look),0);
    }
  }
});
