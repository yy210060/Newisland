import { CatmullRomCurve3, Vector3 } from 'three';

export function summitRoad(){
  const path = [[-9.8, 15.1], [-7.5, 13.4], [-4.7, 11.6], [-2.0, 8.3], [-1.77, 5.5],
    [-1.73, 3.7], [-.93, 1.3], [1.55, -.65], [2.68, -4.55], [4.97, -8.0], [7.87, -11.2]];
  return new CatmullRomCurve3(path.map(([x, z]) => new Vector3(x, 0, z)));
}
