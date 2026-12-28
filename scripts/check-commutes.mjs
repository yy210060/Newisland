import {readFileSync,writeFileSync} from 'node:fs';
import {residents} from '../src/citizens.js';
import {requiredCommute} from '../src/commute.js';

// Update the route fixture only. The ledger's occupied slots never depend on a new street layout.
const file = new URL('../src/resident-route-times.js',import.meta.url);
const rows = residents.map(({id,home,job,shop,hobby})=>{
  const stops=[home,job.at,shop??'tower',hobby,home];
  const times=stops.slice(1).map((to,i)=>requiredCommute(stops[i],to,i===0||i===3,Boolean(shop)));
  return "  '"+id+"': ["+times.join(', ')+ "],";
});
const text = ['// Minimum travel times calculated from the walking graph, including door transitions.',
  'export const residentRouteTimes = {', ...rows,'};',''].join('\n');
if(process.argv.includes('--write'))writeFileSync(file,text);
else if(readFileSync(file,'utf8')!==text)throw Error('Stale route fixture. Run node scripts/check-commutes.mjs --write and check resident journeys.');
