import test from 'node:test';
import assert from 'node:assert/strict';
import {ateliers,addAtelier} from '../src/district-ateliers.js';
import {regularIslands,memorialIsland} from '../src/islands.js'
import {districtPlots,layoutConstraints,publicPlotFits} from '../src/district-layout.js'
import {urbanPlots} from '../src/city-beautification.js'
import {buildPocketDetails} from '../src/pocket-details.js'
import {extras} from '../src/scene-routine.js'
import {prepareActivity} from '../src/scene-activities.js'
import {scooterClearings} from '../src/scooter-bridge.js'
for(const g of [...regularIslands,memorialIsland])test(g.id + " streetscape respects footways and plot boundaries",()=>{
 const c=layoutConstraints(g);
 c.boxes.push(districtPlots[g.id]);
 for(const b of [...(urbanPlots[g.id]??[]),...buildPocketDetails({part(){}},g),...scooterClearings(g.id)])c.boxes.push([...b.local,...b.size]);
 for(const f of extras.filter(a=>a.island===g.id))for(const route of [f.points,prepareActivity(f)?.path??[]])for(let i=1;i<route.length;i++)c.protectedRoutes.push({line:route.slice(i-1,i+1),width:.92});
 const plot=ateliers[g.id];
 assert.ok(publicPlotFits(g,plot,c),g.id);
 const [x,z,w,d]=plot;
 const shapes=[];
 const model=addAtelier({part(...args){shapes.push(args)},lamp(...args){shapes.push(['box',...args])}},g.id);
 assert.deepEqual([...model.local,...model.size],plot);
 assert.ok(shapes.length>5);
 const failures=[];
 for(const [type,u,y,v,a,b,r,color,angle=0,tilt=0] of shapes){
   assert.ok(Number.isFinite(y)&&a>0&&b>0&&r>0&&color);
   const cosine=Math.abs(Math.cos(angle)),sine=Math.abs(Math.sin(angle)),f=type==='column'?.54:.5;
   const left=Math.abs(u-x)+f*(a*cosine+r*sine);
   const depth=Math.abs(v-z)+f*(a*sine+r*cosine)*Math.abs(Math.cos(tilt))+.5*b*Math.abs(Math.sin(tilt));
   if(left>w/2+.001||depth>d/2+.001)failures.push([type,u-x,v-z,left,depth]);
 }
 assert.deepEqual(failures,[]);
});
