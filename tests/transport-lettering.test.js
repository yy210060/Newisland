import test from 'node:test';
import assert from 'node:assert/strict';
import {Group, Vector3} from 'three';
import {drawBusBoard} from '../src/bus-displays.js';
import {createPlatformDisplays} from '../src/transit-stops.js';
import {stations} from '../src/rail-data.js';
import {westBaySign} from '../src/west-bay-sign.js';
import {westNames} from '../src/west-bay-service.js';

function recorder(){
  const text=[],rects=[];
  const ctx={
    fillText(label,x,y,max){text.push({label,x,y,max});},
    fillRect(x,y,w,h){rects.push({x,y,w,h});}
  };
  return {text,rects,ctx};
}

test('bus lettering and clock stay in their own atlas row during every phase',()=>{
  for(const [i,phase] of ['depart','arrive','alight','idle'].entries()){
    const {text,rects,ctx}=recorder();
    const top=i*128;
    drawBusBoard(ctx,top,'B1',westNames[0],{phase,destination:westNames[3],seconds:65});
    assert.ok(rects.every(({x,y,w,h})=>x>=0 && x+w<=512 && y>=top && y+h<=top+128));
    assert.ok(text.every(({y})=>y>top && y<top+128));
    assert.ok(text.some(({label})=>label===westNames[0]));
    assert.equal(text.some(({label})=>label==='01:05'),i<2);
  }
});

test('the hub and rail keep their enamel names when the countdown repaints',()=>{
  const {text,ctx}=recorder();
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  try{
    const hub=new Group(),tick=westBaySign(hub);
    const board=hub.getObjectByName('west-bay-departures');
    for(let i=0;i<3;i++){tick(i,4);board.onBeforeRender();}
    assert.equal(text.filter(({label})=>label===westNames[1]).length,1);
    assert.equal(text.filter(({label})=>/^\d\d:\d\d$/.test(label)).length,3);
    const rail=createPlatformDisplays(new Group());
    stations.forEach(station=>rail.attach(station,new Group(),new Group(),new Vector3()));
    rail.update(-.8,false);
    rail.update(0,false);
    for(const station of stations){
      assert.equal(text.filter(({label})=>label===station.name).length,1);
    }
    assert.ok(text.some(({label})=>label==='列車到站'));
    const count=text.length;
    rail.paintAt(22,()=>{});
    assert.equal(text.length,count);
  }finally{
    delete globalThis.document;
  }
});
