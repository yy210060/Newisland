import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {cityLife} from '../src/city-life.js';
import {venueNote} from '../src/venue-clock.js';
const at=h=>Date.UTC(2026,11,29)+(h-8)*3600000;
test('school, shop and campus reflect the same Taipei hour in both languages',()=>{
  assert.match(venueNote('school',at(16.5),false),/自主閱讀/);
  assert.match(venueNote('school',at(18),true),/After school/);
  assert.match(venueNote('campus',at(8),false),/較多/);
  assert.match(venueNote('market',at(22.8),true),/Open/);
  assert.match(venueNote('makishi',at(19),true),/Closed/);
  assert.equal(venueNote('hospital',at(0),false),'');
});
test('101 display shades cover the windows only, even at closing time',()=>{
  const trade=cityLife(),blinds=trade.group.getObjectByName('tower-display-blinds');
  for(const hour of [0,12,21,22]){
    trade.update(at(hour),0,true,null,new Vector3(),1);
    assert.equal(blinds.scale.y===1,hour===0||hour===22);
    const panes=blinds.children[0];
    panes.computeBoundingBox();
    assert(panes.boundingBox.min.x>-.22*8 && panes.boundingBox.max.x<4);
  }
});
