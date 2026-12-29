import { CatmullRomCurve3, Vector3 } from 'three';

// Follow the inside of the rail curve before crossing it at right angles.
// Both abutments are level past the high water line. The central suspension
// span stays straight so its portals and hangers land on the actual deck.
// Railhead at .84, wheel offset .036 and maximum car height 1.36.
// The .24 deep span leaves over half a unit above the car roof.
const level = 3.01;
export const coastalDepth = .24;
const at = (x,z) => new Vector3(x,level,z);
function approach(foot, points, summit) {
  const guide = new CatmullRomCurve3([...points, summit]);
  const steps = guide.getSpacedPoints(18);
  const run = [0];
  for (const [i,p] of steps.slice(1).entries()) run.push(run[i]+p.distanceTo(steps[i]));
  for (const [i,p] of steps.entries()) p.y=foot.y+(level-foot.y)*run[i]/run.at(-1);
  return [foot,...steps];
}

export function coastalWalk(start, end) {
  const north=approach(start,[at(1.15,89.98),at(4,89.33),at(7.12,85.66),at(9.49,85.35),at(11.10,86.86)],at(12.18,90.94));
  const south=approach(end,[at(-1.15,106.16),at(6.12,103.04),at(9.50,101.45),at(12.63,99.27)],at(13.75,97.15));
  return [...north,...south.reverse()];
}

export function coastalSpan(path) {
  return path.slice(path.length/2-1,path.length/2+1);
}
