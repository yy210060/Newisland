import test from 'node:test';
import assert from 'node:assert/strict';
import {fishStars} from '../src/fish-journal.js';
import {source,fishRecords,findFish} from '../src/fish-index.js';
import {fishShape} from '../src/fish-shapes.js';
import {species} from '../src/fish-species.js';

test('the Taiwan snapshot counts accepted species once, retaining 20 subspecies under their parents',()=>{
  assert.equal(fishRecords.length,3760);
  for(const key of ['id','latin'])assert.equal(new Set(fishRecords.map(r=>r[key])).size,fishRecords.length);
  assert.equal(Object.keys(source.families).length,336);
  assert.equal(Object.keys(source.orders).length,61);
  assert.equal(Object.keys(source.classes).length,4);
  assert.equal(fishRecords.flatMap(f=>f.lower).length,20);
  for(const f of fishRecords){
    assert.match(f.id,/^t\d+$/);
    assert.ok(f.group&&f.family&&f.order&&f.latin);
    assert.match(f.water,/^m?f?b?$/);
    assert.ok(['Actinopteri','Elasmobranchii','Holocephali','Myxini'].includes(f.group));
    assert.ok(!f.terms.includes('undefined'));
  }
  assert.equal(findFish({filter:'fossil'}).length,76);
  assert.ok(fishRecords.filter(f=>!f.fossil&&fishShape(f.family,f.order,f.latin.split(' ')[0])).length>3200);
  for(const fish of species)assert.equal(fishRecords.find(f=>f.model===fish)?.id,fish.bookmark);
  assert.deepEqual(new Set(findFish({filter:'model'}).map(f=>f.model.id)),new Set(species.map(f=>f.id)));
});

test('Taiwanese aliases, abbreviated terms, English, scientific and subspecies names share an index',()=>{
  const first=query=>findFish({query})[0]?.latin;
  assert.equal(first('豆腐鯊'),'Rhincodon typus');
  assert.equal(first('土魠'),'Scomberomorus commerson');
  assert.equal(first('MUGIL cephALus'),'Mugil cephalus');
  assert.equal(first('鬼頭刀'),'Coryphaena hippurus');
  assert.equal(first('台灣櫻花鉤吻鮭'),'Oncorhynchus masou');
  assert.equal(first('日本鰻鱺'),'Anguilla japonica');
  assert.equal(first('公子小丑'),'Amphiprion ocellaris');
  assert.equal(first('mahi-mahi'),'Coryphaena hippurus');
  assert.ok(findFish({query:'鮭',water:'f',filter:'endemic'}).some(f=>f.id==='t0098149'));
  assert.ok(findFish({query:'鮭',filter:'protected'}).some(f=>f.id==='t0098149'));
  assert.equal(findFish({query:'豆腐鯊',water:'f'}).length,0);
  assert.ok(findFish({query:'Gobiidae'}).length>300);
  assert.equal(findFish({filter:'group:Myxini'}).length,13);
  assert.equal(findFish({filter:'seen',caught:id=>id==='mullet'}).length,1);
  assert.deepEqual(findFish({query:'unknown12345'}),[]);
});
test('bookmarks for any species survive reload without changing the catch log',()=>{
  const saved=new Map();
  const db={getItem:key=>saved.get(key),setItem:(k,v)=>saved.set(k,v)};
  const guide=fishStars(db);
  guide.toggle('unknown');guide.toggle('t0056065');
  assert.equal(saved.size,1);
  assert.equal(findFish({filter:'stars',stars:fishStars(db).stars})[0].latin,'Rhincodon typus');
  fishStars(db).toggle('t0056065');
  assert.equal(fishStars(db).stars.size,0);
  const denied={getItem(){throw Error();},setItem(){throw Error();}};
  const session=fishStars(denied);
  session.toggle('t0056065');
  assert.ok(!session.saved&&fishStars(denied).stars.has('t0056065'));
});
test('each game species has its own offline WebP side view',async()=>{
  const {default:images}=await import('../content/fish-portraits.json',{with:{type:'json'}});
  assert.deepEqual(Object.keys(images).sort(),species.map(s=>s.id).sort());
  assert.equal(new Set(Object.values(images)).size,species.length);
  for(const url of Object.values(images)){
    assert.match(url,/^data:image\/webp;base64,/);
    const image=Buffer.from(url.split(',')[1],'base64');
    assert.equal(image.toString('ascii',0,4),'RIFF');
    assert.equal(image.toString('ascii',8,12),'WEBP');
    assert.equal(image.readUInt32LE(4)+8,image.length);
  }
});
