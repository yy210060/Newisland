import {planScale} from './islands.js';
import {CatmullRomCurve3, Vector3} from 'three';

// Stay on the inside of the railway, even while the ferry rounds the
// northeast bend. The first berth leaves space for a complete turn.
export const ferryCurve=new CatmullRomCurve3([
  [30.3,-50],[34,-42],[39,-33],[43.48,-25],[46.38,-15],
  [47.7,-3],[46,17],[42,40],[32,54]
].map(([x,z])=>new Vector3(x*planScale,-.11,z*planScale)));
export function sailLoop(a,p){
  p.set((-40.7+6.15*Math.sin(a))*planScale,-.14,(21.6+9.5*Math.cos(a))*planScale);
  return Math.atan2(6.15*Math.cos(a),-9.5*Math.sin(a));
}
