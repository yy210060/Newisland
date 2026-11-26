import * as THREE from 'three';
import { elevation } from './terrain.js';
import { forestAlignment } from './forest-alignment.js';

export const forestLapSeconds = 58;
const wraps = value => (value % 1 + 1) % 1;

export function forestRailCurve(island) {
  const path = forestAlignment;
  const count = 240, spacing = path.getLength() / count;
  const points = Array.from({ length: count }, (_, i) => path.getPointAt(i / count));
  const floors = points.map((point, i) => {
    const { x, z } = path.getTangentAt(i / count);
    return Math.max(...[-.88, -.44, 0, .44, .88]
      .map(edge => elevation(point.x + z * edge, point.z - x * edge, island))) + .28;
  });
  // Raise the approach over high spots gradually. The grade stays continuous across the loop seam.
  for (const [i, point] of points.entries()) {
    point.y = Math.max(...floors.map((floor, j) => {
      const gap = Math.abs(i - j);
      return floor - .165 * spacing * Math.min(gap, count - gap);
    }));
  }
  return new THREE.CatmullRomCurve3(points, true);
}

export function forestRailPose(curve, seconds, offset, point, tangent) {
  const turn = wraps(seconds / forestLapSeconds - offset / curve.getLength());
  curve.getPointAt(turn, point);
  curve.getTangentAt(turn, tangent);
}
