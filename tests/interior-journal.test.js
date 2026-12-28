import {test} from 'node:test';
import assert from 'node:assert/strict';
import {residents} from '../src/citizens.js';
import {suiteSize} from '../src/resident-home.js';
import {placesById} from '../src/places.js';
import {interiorWall} from '../src/interior-art.js';
import {addEntry,clearJournal} from '../src/resident-journal.js';
import {journalCards,journalWall} from '../src/interior-journal.js';

const modes=['west-bus','plane','duck','bike','motorcycle','rail','shuttle'];
const samples=[{kind:'friend',friend:'resident-11'},{kind:'hobby',place:'court'},{kind:'trip'},
  {kind:'ride',mode:'rail'},{kind:'shop',product:1}];
function wall(occupant,side='back'){
  const pieces=[];
  const place={...placesById.get(occupant.home),occupant,size:suiteSize};
  interiorWall({part(...args){pieces.push(args)},lamp(){}}, place,0,side);
  return pieces;
}
test('the newest observed clipping of each kind takes precedence over work, with no fallback entries',()=>{
  const frequent=[{kind:'work'},{kind:'visit'},...samples,{kind:'ride',mode:'plane'}];
  assert.deepEqual(journalCards(frequent),samples);
  assert.deepEqual(journalCards([]),[]);
  assert.deepEqual(journalCards([{kind:'visit'}]),[{kind:'visit'}]);
});
test('all 50 rooms mount a personal rail only on the removable rear wall, above the windows',()=>{
  for(const person of residents){
    const before=wall(person), right=wall(person,'right');
    for(const [token,event] of samples.entries()){
      addEntry(person.id,{...event,friend:event.friend===person.id?'resident-03':event.friend,token},token);
    }
    const after=wall(person);
    const rail=after.filter(([,x,y])=>y>1.24 && Math.abs(x)<2.1);
    assert.ok(rail.length>60 && rail.length<110);
    for(const [,x,y,z,w,h,d] of rail){
      assert.ok(y-h/2>1.23 && y+h/2<2.11);
      assert.ok(z+d/2< -2.67 && Math.abs(x)+w/2<2.02);
    }
    assert.deepEqual(wall(person,'right'),right);
    clearJournal(person.id);
    assert.deepEqual(wall(person),before);
    assert.equal(after.length-before.length,rail.length);
  }
});
test('miniatures distinguish destinations, visits, all vehicle modes and all four product types',()=>{
  function design(event){
    const parts=[];
    journalWall({part(...args){parts.push(args)},lamp(){}},0,0,[event],'oak','birch','white');
    assert.ok(parts.every(([,x,y,z,w,h,d])=>[x,y,z,w,h,d].every(Number.isFinite)));
    return JSON.stringify(parts);
  }
  const plaza=design({kind:'trip',place:'plaza'});
  assert.notEqual(plaza,design({kind:'trip',place:'souvenir-shop'}));
  assert.notEqual(plaza,design({kind:'visit',friend:'resident-11'}));
  assert.equal(new Set(modes.map(mode=>design({kind:'ride',mode}))).size,modes.length);
  assert.equal(new Set([0,1,2,3].map(product=>design({kind:'shop',product}))).size,4);
});
