import test from 'node:test';
import assert from 'node:assert/strict';
import {cityObservations,observationPlots} from '../src/city-observations.js';
import {buildRightsScene} from '../src/rights-scenes.js';
import {ateliers} from '../src/district-ateliers.js';
import {regularIslands,memorialIsland,islandById} from '../src/islands.js';
import {districtPlots,layoutConstraints,publicPlotFits} from '../src/district-layout.js';
import {urbanPlots} from '../src/city-beautification.js';
import {buildPocketDetails} from '../src/pocket-details.js';
import {extras} from '../src/scene-routine.js';
import {additions,prepareActivity} from '../src/scene-activities.js';
import {scooterClearings} from '../src/scooter-bridge.js';
import {terrainSampler} from '../src/terrain.js';

test('Ten observation sites use distinct camera targets and leave the memorial quiet',()=>{
  assert.deepEqual(Object.keys(cityObservations),regularIslands.slice(1).map(i=>i.id));
  assert.equal(buildRightsScene({},memorialIsland),null);
  assert.equal(buildRightsScene({},regularIslands[0]),null);
  assert.equal(new Set(Object.values(cityObservations).map(item=>item.title)).size,10);
});

for(const [id,plot] of Object.entries(observationPlots))test(id+' observation clears existing routes, people, buildings and landscape',()=>{
  const g=islandById.get(id),[x,z,w,d]=plot;
  const c=layoutConstraints(g);
  c.boxes.push(districtPlots[id],ateliers[id]);
  const features=[...urbanPlots[id],...buildPocketDetails({part(){}},g),...scooterClearings(id)];
  for(const b of features)c.boxes.push([...b.local,...b.size]);
  for(const f of [...extras,...additions].filter(a=>a.island===id)){
    for(const route of [f.points??[],prepareActivity(f)?.path??[]])
      for(let i=1;i<route.length;i++)c.protectedRoutes.push({line:route.slice(i-1,i+1),width:.92});
  }
  assert.ok(publicPlotFits(g,plot,c));
  const ground=terrainSampler(g);
  for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++)
    assert.ok(Math.abs(ground(x+w*i/10,z+d*j/10)-1.65)<.002);
  const parts=[];
  const scene=buildRightsScene({
    part(...args){parts.push(args);},
    lamp(...args){parts.push(['box',...args]);}
  },g);
  assert.deepEqual(cityObservations[id].local,scene.local);
  assert.ok(cityObservations[id].text.length>28);
  assert.deepEqual([...scene.local,...scene.size],plot);
  assert.ok(parts.length>=12 && parts.length<90);
  for(const [shape,u,y,v,a,b,e,color,angle=0,tilt=0] of parts) {
    assert.ok([u,y,v,a,b,e].every(Number.isFinite)&&a>0&&b>0&&e>0&&color);
    assert.equal(angle,0);
    const depth=e*Math.abs(Math.cos(tilt))+b*Math.abs(Math.sin(tilt));
    // Only the flush guidance strip crosses the short gap to the
    // existing automatic entrance. All standing pieces stay inside.
    if(id==='disability' && color==='#ffc44a' && v<z && y<1.68){
      assert.ok(Math.abs(u-ateliers[id][0])<.14);
      assert.ok(Math.abs((v-e/2)-(ateliers[id][1]+.779))<.08);
    }else {
      assert.ok(Math.abs(u-x)+a/2<=w/2+.001,shape+' x='+u);
      assert.ok(Math.abs(v-z)+depth/2<=d/2+.001,shape+' z='+v);
    }
  }
});

test('The tactile guide runs from the existing doorway to the foot of the deployed ramp',()=>{
  const parts=[];
  buildRightsScene({part(...data){parts.push(data);},lamp(){}},islandById.get('disability'));
  const guide=parts.filter(p=>p[7]==='#ffc44a' && p[6]>2);
  const ramp=parts.find(p=>p[7]==='#95adb7');
  assert.equal(guide.length,3);
  const [,u,y,z,w,h,d,,,slope]=ramp;
  assert.ok(Math.tan(slope)<.10 && w>.75);
  const lower=z+d*Math.cos(slope)/2;
  assert.ok(Math.abs(y+h/2-d*Math.sin(slope)/2-1.67)<.004);
  assert.ok(parts.some(([shape,a,,b])=>shape==='cylinder' && Math.abs(b-lower)<.05 && Math.abs(a+.042-(u-w/2))<.005));
});
