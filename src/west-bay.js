// Hub, terminal roads and island paths use a common stop survey. The station
// architecture keeps its original scale as the city expands around it.
import {Vector3, CubicBezierCurve3, MathUtils} from 'three';
import {westNames} from './west-bay-service.js';
import {groundById,planScale} from './islands.js';
import {walkLoop} from './routes.js';

export const hallWalkWidth=2.20, shelterWalkWidth=1.85;
export const roadY=1.53, deckY=1.65, halfWidth=.82;
export const bayShift=new Vector3(-62,0,24).multiplyScalar(planScale-1);
const p=(x,z,y=roadY)=>new Vector3(x,y,z);
export const hallPoint=(x,z,y=deckY)=>p(x,z,y).add(bayShift);
export const bayBounds={west:-71+bayShift.x,east:-54.5+bayShift.x,north:19.5+bayShift.z,south:31+bayShift.z};
const terminal=(id,index,x,island)=>({id,name:westNames[index],x,z:groundById.get(island).z,island});
const trunk=-103.2;
export const stops=[
  terminal('hospital',0,trunk,'care-island'),
  {id:'west-bay',name:westNames[1],x:-62+bayShift.x,z:24+bayShift.z},
  terminal('school',2,trunk,'learning-island'),
  terminal('wheel',3,-73.1,'leisure-island')
];
// Reuse the actual side queue coordinates in the platform paint and
// collision map. The central aisle stays clear at peak times.
export const waitPocket=i=>i===1 ? hallPoint(-61.46,26.61) :
  p(stops[i].x+2.65,stops[i].z+1.40,deckY);
export const peakQueue=[waitPocket(1),hallPoint(-62.46,26.61),hallPoint(-63.46,26.61)];
const [hospital,hub,school,wheel]=stops.map(({x,z})=>p(x,z));
const junction=p(hub.x-14.72,hub.z);
const curve=(...points)=>new CubicBezierCurve3(...points).getSpacedPoints(64);
export const legs=[
  [hospital,...curve(p(trunk,hospital.z+3.45),p(trunk,hub.z-4.6),p(trunk+2.6,hub.z),junction),hub],
  [hub,...curve(junction,p(trunk+2.6,hub.z),p(trunk,hub.z+4.6),p(trunk,school.z-3.45)),school],
  Array.from({length:111},(_,i)=>{
    const t=i/110, u=MathUtils.clamp((t-.09)/.82,0,1);
    return school.clone().lerp(wheel,u**3*(10-15*u+6*u*u)).setZ(MathUtils.lerp(school.z,wheel.z,t));
  })
];
export const gates=stops.map(({x,z},i)=>i===1?
  p(x,z+1.5,deckY):p(x+1.56,z,deckY));
export function approaches(){
  const ring=(id,i)=>walkLoop(id)[i].clone().setY(deckY);
  return [
    {island:'care-island',path:[hallPoint(-57,19.5),ring('care-island',2)]},
    {island:'learning-island',path:[hallPoint(-64,31),ring('learning-island',13)]},
    ...stops.filter(s=>s.island).map(({island,x,z})=>({
      island,path:[p(x+halfWidth,z,deckY),p(x+4.45,z,deckY),ring(island,8)]
    }))
  ];
}
