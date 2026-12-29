import {test} from 'node:test';
import assert from 'node:assert/strict';
import {carerWalk,readyClock,soloClock,carerPeriod,teaStop,parting} from '../src/carer-walk.js';
import {verandaSite,gardenLoop} from '../src/cat-routine.js';
import {outdoorFootprints,distanceToFootway} from '../src/outdoor-paths.js';
import {pathDistance,walkPosition} from '../src/routes.js';
import {groundById} from '../src/islands.js';

test('refills after drinking and stays for the beginning of the nap',()=>{
  assert.ok(carerWalk(10).z<-2);
  const pose=carerWalk(16);
  assert.equal(pose.x,.7);assert.equal(pose.z,-1.25);
  assert.equal(pose.angle,0);
  assert.equal(pose.pour,1);assert.equal(pose.crouch,1);assert.equal(pose.motion,0);
  assert.equal(carerWalk(22).watch,1);
  assert.ok(carerWalk(22).angle<0);
  assert.ok(carerWalk(readyClock+2).x>1);
  const still=carerWalk(0,true);
  assert.deepEqual(still,carerWalk(147.1,true));
  assert.ok(still.crouch>.5&&still.motion===0&&still.pour===0);
  const out={};
  assert.equal(carerWalk(16,false,out),out);
  carerWalk(1234567,false,out);
  assert.deepEqual(carerWalk(16,false,out),pose);
});

test('varied walks stay on public paths and the separate spur, clear of buildings and the cat',()=>{
  const path=gardenLoop(),boxes=outdoorFootprints(groundById.get('soochow'));
  const {center}=verandaSite();
  const step=.05;
  let previous=carerWalk(0),next={},visits=0,start=0,distances=new Set();
  for(let i=1;i<=8000;i++){
    carerWalk(i*step,false,next);
    const {x,y,z,angle,motion,crouch,pour,watch,phase}=next;
    const dx=x-previous.x,dz=z-previous.z;
    const walked=Math.hypot(dx,dz);
    assert.ok(walked<=step*1.03);
    assert.ok(Math.cos(angle-previous.angle)>.91);
    assert.ok(phase>=previous.phase-1e-9 && phase-previous.phase<.45);
    if(motion===1&&previous.motion===1&&Math.abs(angle-previous.angle)<1e-6)
      assert.ok(Math.abs((phase-previous.phase)*.74/Math.PI/2-walked)<1e-8);
    assert.ok([motion,crouch,pour,watch].every(v=>v>=0&&v<=1));
    assert.ok(Math.abs(y)<.01);
    assert.ok(Math.abs(x)>1.31||Math.abs(z)>1.1);
    if(crouch>0||watch>0||pour>0)assert.ok(x>.42&&motion===0);
    const u=x+center.x,v=z+center.z;
    assert.ok(boxes.every(b=>u<=b.minX||u>=b.maxX||v<=b.minZ||v>=b.maxZ));
    assert.ok((x===.7&&z<=-1.25)||path.some((p,k)=>k&&distanceToFootway(u,v,path[k-1],p)<1e-7));
    if(pour>0&&previous.pour===0){
      if(visits++)distances.add(Math.round(i*step-start));
      start=i*step;
    }
    const temp=previous;previous=next;next=temp;
  }
  assert.ok(visits>=4&&distances.size>=3);
});

test('clock override, shared departure and independent handoff preserve the feet and stride',()=>{
  const out={};
  for(const [distance,clock,motion] of [[0,readyClock,0],[parting,soloClock,1]]){
    const solo=carerWalk(clock);
    assert.deepEqual(carerWalk(1234,false,out,{clock,distance:null}),solo);
    const care={clock,distance,motion,stop:0};
    assert.equal(carerWalk(5678,false,out,care),out);
    for(const key in solo)assert.ok(Math.abs(solo[key]-out[key])<1e-10,key);
    assert.deepEqual(carerWalk(0,true,out,care),carerWalk(1,true));
  }
  for(const age of [0,23,readyClock,soloClock]){
    const a=carerWalk(age),b=carerWalk(age+carerPeriod);
    for(const key of ['x','y','z','angle','motion','pour','watch','crouch'])assert.ok(Math.abs(a[key]-b[key])<1e-10);
  }
});

test('guide leads the cat around bends and turns toward tea before checking on the cat',()=>{
  const path=gardenLoop(),length=pathDistance(path);
  const {center,distance,bearing}=verandaSite();
  const lead=.70/Math.sin(bearing);
  const care={clock:readyClock,distance:0,motion:.68,stop:0};
  const out={};
  const firstPhase=carerWalk(readyClock).phase;
  for(let i=0;i<=600;i++){
    care.distance=i*.05;
    const p=walkPosition(path,((distance+care.distance+lead)%length)/length).sub(center);
    carerWalk(0,false,out,care);
    assert.ok(Math.hypot(out.x-p.x,out.z-p.z)<1e-8);
    assert.equal(out.motion,.68);
    assert.ok(Math.abs(out.phase-firstPhase-care.distance*2*Math.PI/.74)<1e-9);
  }
  const soochow=groundById.get('soochow');
  for(const s of [7,12.2,teaStop]){
    care.distance=s;care.motion=care.stop=0;
    const start=carerWalk(0,false,{},care);
    let angle=start.angle;
    for(let i=0;i<=100;i++){
      care.stop=i/100;
      carerWalk(i,false,out,care);
      assert.equal(out.x,start.x);assert.equal(out.z,start.z);
      assert.equal(out.phase,start.phase);
      assert.ok(Math.cos(out.angle-angle)>.995);
      angle=out.angle;
      if(s===teaStop&&i===50){
        const tea=Math.atan2(soochow.x+7.6-center.x-out.x,soochow.z+7.05-center.z-out.z);
        assert.ok(Math.cos(out.angle-tea)>.999999);
      }
    }
    const cat=walkPosition(path,((distance+s)%length)/length).sub(center);
    assert.ok(Math.cos(out.angle-Math.atan2(cat.x-out.x,cat.z-out.z))>.999999);
    assert.ok(out.watch===1&&out.crouch>0&&out.crouch<.65&&out.pour===0);
  }
});
