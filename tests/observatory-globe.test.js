import assert from 'node:assert/strict';
import test from 'node:test';
import {project,longitude} from '../src/observatory-globe.js';
import {exhibitFor} from '../src/observatory-selection.js';
import {localizedStories} from '../src/observatory-stories.js';
const items=localizedStories(false);
test('each location becomes the visible centre, with the antipode hidden',()=>{
  for(const item of items){
    const {lat,lon}=item,p=project(item,lat,lon);
    assert.ok(Math.hypot(p.x,p.y)<1e-8&&p.z>.99);
    assert.ok(project({lat:-lat,lon:lon+180},lat,lon).z<-.99);
    assert.ok(project({lat:lat+1,lon:lon+1},lat,lon).y<0);
    assert.ok(project({lat:lat+1,lon:lon+1},lat,lon).x>0);
  }
  assert.equal(longitude(179-(-179)),-2);
});
test('visitors start at Hong Kong, keep their own choice and fall back after withdrawal',()=>{
  const catalog={recommended:'hk',items};
  assert.equal(exhibitFor(catalog).id,'hk');
  assert.equal(exhibitFor(catalog,'jp').id,'jp');
  assert.equal(exhibitFor({...catalog,items:items.filter(item=>item.id!=='jp')},'jp').id,'hk');
  assert.equal(exhibitFor({...catalog,recommended:'ua'},'retired').id,'ua');
  assert.equal(catalog.recommended,'hk');
});
