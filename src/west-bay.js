// World X/Z coordinates. The B1 branches share the last 12.8 units of
// roadway, with a single reversible vehicle and a continuous platform edge.
import {Vector3, CubicBezierCurve3, MathUtils} from 'three';
import {westNames} from './west-bay-service.js';
import {walkLoop} from './routes.js';

export const roadY=1.53, deckY=1.65, halfWidth=.82;
export const bayBounds={ west:-71, east:-54.5, north:19.5, south:31 };
export const stops=[
  {id:'hospital',name:westNames[0],x:-89.75,z:1,island:'care-island'},
  {id:'west-bay',name:westNames[1],x:-62,z:24},
  {id:'school',name:westNames[2],x:-89.75,z:48,island:'learning-island'},
  {id:'wheel',name:westNames[3],x:-63.5,z:84,island:'leisure-island'}
];
const p=(x,z,y=roadY)=>new Vector3(x,y,z);
const [hospital,hub,school,wheel]=stops.map(({x,z})=>p(x,z));
const junction=p(-74.8,24);
const curve=(...points)=>new CubicBezierCurve3(...points).getSpacedPoints(64);
export const legs=[
  [hospital,...curve(p(-89.75,4),p(-89.75,20),p(-87.5,24),junction),hub],
  [hub,...curve(junction,p(-87.5,24),p(-89.75,28),p(-89.75,45)),school],
  Array.from({length:111},(_,i)=>{
    const t=i/110, u=MathUtils.clamp((t-.09)/.82,0,1);
    return school.clone().lerp(wheel,u**3*(10-15*u+6*u*u)).setZ(48+36*t);
  })
];
export const gates=stops.map(({x,z,island},i)=>i===1?
  p(x,25.5,deckY):p(x+1.56,z,deckY));
export function approaches(){
  // walkLoop holds the walking pose origin, .05 above the paving.
  const ring=(id,i)=>walkLoop(id)[i].clone().setY(deckY);
  return [
    {island:'care-island',path:[p(-57,19.5,deckY),ring('care-island',2)]},
    {island:'learning-island',path:[p(-64,31,deckY),ring('learning-island',13)]},
    ...stops.filter(s=>s.island).map(({island,x,z})=>({
      island,path:[p(x+halfWidth,z,deckY),p(x+4.45,z,deckY),ring(island,8)]
    }))
  ];
}
