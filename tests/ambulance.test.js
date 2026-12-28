import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ambulanceBay,reception} from '../src/ambulance.js';
import {serviceState} from '../src/service-clock.js';
import {Matrix4} from 'three';

test('The hospital vehicle is parked before doors open and during the handover',()=>{
 const bay=ambulanceBay(), matrix=new Matrix4();
 assert.equal(bay.group.children.length,4);
 const phases=new Set();
 for(let k=0;k<840;k++){
   const time=k/10;
   bay.update(time,false);
   const {back,gate,handover}=reception((time+15)%84);
   if(gate>0)assert.equal(back,1);
   if(handover>0)assert.equal(gate,1);
   phases.add(serviceState('hospital',0,time*1000).phase);
   for(const part of bay.group.children)for(let i=0;i<part.count;i++){
     part.getMatrixAt(i,matrix);
     assert.ok(matrix.elements.every(Number.isFinite));
     const [x,y,z]=matrix.elements.slice(12);
     assert.ok(Math.abs(x)<.7 && y>=0 && z<.1 && z> -5.6);
   }
 }
 assert.equal(phases.size,5);
});
