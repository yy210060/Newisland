// Loaded only on opening the Taiwan directory. The smaller game journal and
// the visitor's own field notes have different IDs and independent lifetimes.
import data from '../content/taiwan-fishes.json' with {type:'json'};
import {species} from './fish-species.js';

export const source=data;
const models=new Map(species.map(f=>[f.scientific,f]));
const fold=s=>s.normalize('NFKC').toLowerCase().replaceAll('臺','台').replaceAll('鈎','鉤')
  .replaceAll('鰕','蝦').replaceAll('鮎','鯰').replaceAll('鱻','鮮');
const keys=s=>fold(s).split(/[\s,，、]+/).filter(Boolean);
const highlights=['Rhincodon typus','Oncorhynchus masou','Hippocampus kuda','Scomberomorus commerson',
  'Amphiprion ocellaris','Chanos chanos','Anguilla japonica','Mugil cephalus','Mobula birostris','Pagrus major',
  'Coryphaena hippurus','Acanthopagrus schlegelii','Zanclus cornutus','Paracanthurus hepatus',
  'Pterois volitans','Sphyrna lewini','Diodon holocanthus','Katsuwonus pelamis','Carassius auratus'];
const priority=new Map(highlights.map((s,i)=>[s,i]));

export const fishRecords=data.rows.map(([id,latin,zh,aliases,author,family,water,origin,flags,protectedLevel,red])=>{
  const [familyZh,order]=data.families[family];
  const [orderZh,group]=data.orders[order];
  const [groupZh]=data.classes[group];
  const lower=data.subspecies[id]??[];
  const model=models.get(latin);
  const names=[zh,latin,aliases,model?.name,model?.en,...lower.flatMap(s=>s.slice(1,4))];
  const terms=fold([...names,family,familyZh,order,orderZh,group,groupZh,id].join(' '));
  const allWaters=water+lower.map(s=>s[7]).join('');
  return {id,latin,zh,aliases,author,family,water,allWaters,origin,protectedLevel,red,familyZh,order,
    orderZh,group,groupZh,lower,model,terms,endemic:flags.includes('e'),fossil:flags.includes('f'),
    names:fold(names.join(',')).split(',').filter(Boolean)};
}).sort((a,b)=>(priority.get(a.latin)??99)-(priority.get(b.latin)??99));
const validIds=new Set(fishRecords.map(f=>f.id));

export function findFish({query='',water='',filter='',stars=new Set(),caught=()=>false}={}){
  const words=keys(query),q=words.join(' '),exact=[],others=[];
  for(const fish of fishRecords){
    if(water && !fish.allWaters.includes(water))continue;
    if(filter==='stars'&&!stars.has(fish.id))continue;
    if(filter==='model'&&!fish.model)continue;
    if(filter==='seen'&&(!fish.model||!caught(fish.model.id)))continue;
    if(filter==='endemic'&&!fish.endemic&&!fish.lower.some(s=>s[5]))continue;
    if(filter==='native'&&fish.origin!=='native')continue;
    if(filter==='alien'&&!['invasive','cultured','naturalized'].includes(fish.origin))continue;
    if(filter==='protected'&&!fish.protectedLevel&&!fish.lower.some(s=>s[6]))continue;
    if(filter==='fossil'&&!fish.fossil)continue;
    if(filter==='unflagged'&&fish.fossil)continue;
    if(filter.startsWith('group:')&&fish.group!==filter.slice(6))continue;
    if(words.some(w=>!fish.terms.includes(w)))continue;
    if(q&&fish.names.includes(q))exact.push(fish);
    else others.push(fish);
  }
  return exact.concat(others);
}

const key='scu-atlas-fish-stars-v1';
let transient;
export function fishStars(storage){
  let saved=true,stars=new Set();
  try{
    storage??=globalThis.localStorage;
    const entries=JSON.parse(storage.getItem(key)??'[]');
    if(Array.isArray(entries))stars=new Set(entries.filter(id=>validIds.has(id)));
  }catch{saved=false;}
  if(transient?.storage===storage&&transient){stars=transient.stars;saved=false;}
  function toggle(id){
    if(!validIds.has(id))return;
    if(stars.has(id))stars.delete(id);
    else stars.add(id);
    try{
      storage.setItem(key,JSON.stringify([...stars]));
      if(transient?.storage===storage)transient=null;
      saved=true;
    }catch{transient={storage,stars};saved=false;}
  }
  return {stars,toggle,get saved(){return saved;}};
}
