import {canDesign,defaultLook,validateLook,identityKeys,occasions} from './look-design.js';

export {identityKeys,occasions};
export const interests=['reading','nature','music','games','art','cooking','travel','sport'];
export const temperaments=['quiet','curious','outgoing','careful'];

const record=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
export function validateStyle(person,raw){
  if(!canDesign(person)||!record(raw)||!interests.includes(raw.interest)||!temperaments.includes(raw.character))return null;
  const daily=validateLook(raw.daily);
  if(!daily||Object.keys(raw).some(k=>!['daily','interest','character',...occasions].includes(k)))return null;
  const clean={daily,interest:raw.interest,character:raw.character};
  for(const key of occasions)if(Object.hasOwn(raw,key)){
    const design=validateLook(raw[key]);
    if(!design||identityKeys.some(k=>design[k]!==daily[k]))return null;
    clean[key]=design;
  }
  return clean;
}
export function presetStyle(person){
  if(!canDesign(person))return null;
  const interest=({garden:'reading',school:'art',court:'sport',beach:'sport',park:'nature',market:'cooking',harbor:'travel',
    airport:'travel',lookout:'nature',wheel:'games','village-workshop':'art','village-store':'cooking'})[person.hobby];
  const n=Number(person.id.slice(-2));
  return {daily:defaultLook(person),interest:interest??interests[n%interests.length],character:temperaments[n%temperaments.length]};
}

// Run only after a successful roster read. Missing network data must not
// reclassify an existing owner as unclaimed. No profile is written here.
export function applyRoster(residents,profiles){
  for(const person of residents){
    const claim=profiles.get(person.id);
    const style=claim?validateStyle(person,claim.style):presetStyle(person);
    person.design=style?.daily??null;
    person.wardrobe=style?Object.fromEntries(occasions.filter(k=>style[k]).map(k=>[k,style[k]])):null;
    person.studioInterest=style?.interest;
    person.temperament=style?.character;
    const key=claim?claim.homeKey??null:'default';
    if(key!==person.homeKey){person.roomDesign=null;person.roomLabel=null;}
    person.homeKey=key;
  }
}
