import {interests} from './studio-data.js';

// Never offer availability from an empty cache. Include legacy residents
// without a studio interest under "All", retaining their original appearance.
export function joinRoster(residents,profiles,state,requested=''){
  if(state!=='ready')return {state};
  const own=residents.find(person=>profiles.get(person.id)?.mine);
  if(own)return {state:'owner',own};
  const available=residents.filter(person=>!profiles.has(person.id));
  if(!available.length)return {state:'full'};
  const used=new Set(available.map(person=>person.studioInterest));
  const choices=interests.filter(id=>used.has(id));
  const filter=choices.includes(requested)?requested:'';
  return {state:'choose',available,choices,filter};
}

export function nextNeighbour(count,current,random=Math.random){
  if(count<2)return 0;
  return (current+1+Math.floor(random()*(count-1)))%count;
}
