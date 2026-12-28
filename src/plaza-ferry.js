import { transitPace } from './transit-pace.js';
import * as THREE from 'three';
import { duckLap, duckLeg, duckWait } from './duck-schedule.js';
import { inset, planScale } from './islands.js';
import { shorePoint } from './terrain.js';

const plazaBoard = [inset.x, inset.z - 13.4*planScale];
const plazaShore = shorePoint(inset, { x: plazaBoard[0], z: plazaBoard[1] }, .85);

export const duckStops = {
  campus: { board: [-1.35, -19.7*planScale], shore: [-.45, -13.3*planScale] },
  plaza: { board: plazaBoard, shore: [plazaShore.x, plazaShore.z] }
};
export const duckSeats = [[-.24, 0, -.45], [.24, 0, -.45], [-.24, 0, -.80], [.24, 0, -.80]];
// Pass under the migration footbridge, then use the rail bridge's channel north of the billboard.
const route = [duckStops.campus.board, ...[[-2, -31], [-5.4, -38.8], [-7, -46], [-11, -52],
  [-20, -56], [-32, -56], [-44, -56], [-52.9, -56.3]].map(([x,z])=>[x*planScale,z*planScale]), duckStops.plaza.board];
const spline = new THREE.CatmullRomCurve3(route.map(([x, z]) => new THREE.Vector3(x, .50, z)));

export function duckPosition(seconds, point, heading) {
  const t = ((seconds % duckLap) + duckLap) % duckLap;
  const returning = t >= duckLap / 2;
  const clock = t % (duckLap / 2);
  const leg = Math.max(0, (clock - duckWait) / duckLeg);
  const progress = returning ? 1 - transitPace(leg) : transitPace(leg);
  spline.getPointAt(progress, point);
  spline.getTangentAt(progress, heading);
  const angle = Math.atan2(heading.x, heading.z) + (returning ? Math.PI : 0);
  const turn = clock >= duckWait ? 0 : Math.PI * (1 - Math.min(1, clock / 3));
  heading.set(Math.sin(angle + turn), 0, Math.cos(angle + turn));
  return clock < duckWait ? returning ? 'plaza' : 'campus' : null;
}
