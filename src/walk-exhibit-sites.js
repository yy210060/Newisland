import {groundById} from './islands.js';
import {elevation} from './terrain-shape.js';

// Island-local offsets keep the teaching stations alongside their footways
// when an island moves. Bearings turn the front (+Z) toward the arriving walker.
const plots=[
  ['soochow',     1.60,7.75, -45],
  ['gender',      7.35,4.80,-165],
  ['justice',     9.61,4.80,-165],
  ['migration',   7.77,2.90, 165],
  ['disability',  4.33,2.20, 120],
  ['children',    3.81,3.10, 135],
  ['expression',  7.97,5.10,-165],
  ['labor',       8.73,3.60,-150],
  ['indigenous',  6.02,2.10, 120],
  ['housing',     9.00,5.20, 180],
  ['environment', 5.19,1.50, 105]
];

export const exhibitSites=plots.map(([id,x,z,degrees])=>{
  const land=groundById.get(id);
  return {id,x:land.x+x,y:elevation(x,z,land),z:land.z+z,heading:degrees*Math.PI/180};
});
