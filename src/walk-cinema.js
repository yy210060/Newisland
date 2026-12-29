import {ranges} from './islands.js';
import {terrainSampler} from './terrain.js';
import {jiufenTerraces} from './mountains.js';

const ridge=ranges.find(r=>r.profile==='qixing');
const {x,z}=jiufenTerraces[0];
const at=terrainSampler(ridge);
// Mirror the four corners and centre sampled by the mountain plot builder.
function floor(x,z,w,d){
  return .12+Math.max(at(x,z),...[-1,1].flatMap(s=>[-1,1].map(t=>at(x+s*w/2,z+t*d/2))));
}
const court=floor(3.78,-5.93,1.91,1.39);
const hall=floor(x,z-.85,2.85,2.12);
export const cinemaDoor={x:ridge.x+3.64,z:ridge.z-5.95,y:court,area:'qixing',heading:0};
export const cinemaAisle=[
  [3.64,court,-5.95],[3.64,court,-6.10],[3.64,(court+hall)/2,-6.31],
  [x,hall,-6.55],[x,hall,-7.82]
];
export function byCinema(feet,area){
  return area==='qixing'&&Math.abs(feet.x-cinemaDoor.x)<.69&&
    feet.z<cinemaDoor.z+.29&&feet.z>cinemaDoor.z-2.21&&Math.abs(feet.y-court)<.51;
}
