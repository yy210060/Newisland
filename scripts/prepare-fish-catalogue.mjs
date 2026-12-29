// Manual refresh, independent of the server and of the game/claim databases.
// node scripts/prepare-fish-catalogue.mjs
// To replay local API responses: node scripts/prepare-fish-catalogue.mjs <directory> YYYY-MM-DD
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {species} from '../src/fish-species.js';

const source='https://api.taicol.tw/v2/taxon';
const [cache,date=new Date().toISOString().slice(0,10)]=process.argv.slice(2);
assert.match(date,/^\d{4}-\d{2}-\d{2}$/);
async function taxa(rank){
  const all=[];
  let total;
  do{
    const query=new URLSearchParams({taxon_group:'Vertebrata',rank,is_in_taiwan:true,limit:300,offset:all.length});
    let page;
    if(cache){
      const filename=(rank==='Species'?'page':'subs')+all.length+'.json';
      page=JSON.parse(await readFile(join(cache,filename),'utf8'));
    }else{
      const r=await fetch(source+'?'+query,{signal:AbortSignal.timeout(60000)});
      if(!r.ok)throw new Error(rank+' HTTP '+r.status);
      page=await r.json();
      await new Promise(resolve=>setTimeout(resolve,1000));
    }
    const {info,data,status}=page;
    assert.equal(status.code,200);
    total??=info.total;
    assert.equal(info.total,total);
    assert.equal(info.offset,all.length);
    assert.ok(data.length && data.every(r=>r.rank===rank && r.is_in_taiwan===true));
    all.push(...data);
  }while(all.length<total);
  assert.equal(all.length,total);
  assert.equal(new Set(all.map(r=>r.taxon_id)).size,total);
  return all;
}
const lineage=(r,rank)=>r.higher_taxa.find(t=>t.rank===rank);
const fishClasses=new Set(['Actinopteri','Elasmobranchii','Holocephali','Myxini','Petromyzonti','Petromyzontida','Cladistia','Dipnoi','Actinistia']);
const isFish=r=>r.taxon_status==='accepted' && !r.not_official && !r.is_hybrid &&
  fishClasses.has(lineage(r,'Class')?.simple_name);
const all=await taxa('Species');
const unknownClasses=[...new Set(all.filter(r=>r.taxon_status==='accepted' &&
  !fishClasses.has(lineage(r,'Class')?.simple_name) && !r.higher_taxa.some(t=>t.simple_name==='Tetrapoda')).map(r=>lineage(r,'Class')?.simple_name))];
assert.deepEqual(unknownClasses,[],'Review new or unplaced vertebrate classes before publishing.');
const compare=(a,b)=>a.simple_name<b.simple_name?-1:a.simple_name>b.simple_name?1:0;
const accepted=all.filter(isFish).sort(compare);
const lower=(await taxa('Subspecies')).filter(isFish).sort(compare);
const ids=new Set(accepted.map(r=>r.taxon_id));
const names=new Set(accepted.map(r=>r.simple_name));
assert.equal(accepted.length,names.size);
assert.ok(accepted.length>=3500,'Check for a partial response or changed classification.');
for(const f of species)assert.ok(names.has(f.scientific)||lower.some(s=>s.simple_name===f.scientific),'Check the accepted name of '+f.scientific);
const classes={},orders={},families={},subspecies={};
function register(dict,group,parent){
  const key=group.simple_name;
  const entry=[group.common_name_c??'',...parent?[parent.simple_name]:[]];
  if(Object.hasOwn(dict,key))assert.deepEqual(dict[key],entry,key);
  else dict[key]=entry;
}
function fields(r){
  assert.match(r.taxon_id,/^t\d+$/);
  return [r.taxon_id,r.simple_name,r.common_name_c??'',r.alternative_name_c??'',r.name_author??''];
}
const waterOf=r=>[r.is_marine?'m':'',r.is_freshwater?'f':'',r.is_brackish?'b':''].join('');
for(const r of lower){
  const parent=lineage(r,'Species').taxon_id;
  assert.ok(ids.has(parent));
  (subspecies[parent]??=[]).push([...fields(r),!!r.is_endemic,r.protected??'',waterOf(r)]);
}
const rows=accepted.map(r=>{
  const c=lineage(r,'Class'),o=lineage(r,'Order'),f=lineage(r,'Family');
  register(classes,c);
  register(orders,o,c);
  register(families,f,o);
  const water=waterOf(r);
  const flags=(r.is_endemic?'e':'')+(r.is_fossil?'f':'');
  return [...fields(r),f.simple_name,water,r.alien_type??'',flags,r.protected??'',r.redlist??''];
});
const metadata={date,source,credit:'臺灣物種名錄 TaiCOL, Biodiversity Research Center, Academia Sinica',
  license:'https://creativecommons.org/licenses/by/4.0/',policy:'https://taicol.tw/zh-hant/policy',
  scope:'Vertebrata, is_in_taiwan=true, accepted official fish species, excluding hybrids. Fossil records retained. Subspecies nested. Selected fields, regrouped.',
  classes,orders,families,subspecies};
const data=JSON.stringify(metadata).slice(0,-1)+',\n"rows":[\n'+rows.map(r=>JSON.stringify(r)).join(',\n')+'\n]}\n';
await writeFile(new URL('../content/taiwan-fishes.json',import.meta.url),data);
console.log(date,rows.length,'species,',lower.length,'subspecies,',Object.keys(families).length,'families');
