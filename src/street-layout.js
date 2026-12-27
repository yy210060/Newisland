import { scooterReserve } from './scooter-reserve.js';
import { westExit } from './scooter-bridge.js';
import { placesById, streetAccess } from './places.js';
import { campusEntrance, schoolShell } from './entrances.js';
import { civicIslandId } from './islands.js';
import { roadPosition } from './okinawa.js';
import { duckStops } from './plaza-ferry.js';
import { footPath, islandFootways } from './routes.js';
import { fireCourse } from './service-routes.js';
import { harborWalks } from './streetscape-plan.js';
import { bridgeStreetEnds } from './bridges.js';

export const footwayWidth = 1.26;
export const harborStreetWidth = 2.06;
export const serviceStreetWidth = 1.79;

const segments = line => line.slice(1).map((end, index) => [line[index], end]);
// Each half of the smooth taper reserves its widest cross section. Using
// the platform width all the way inland needlessly relocates street art.
function protectWalk({lines, width, entryWidth, taper}) {
  return lines.flatMap(segments).flatMap(line => {
    if (!taper) return [{line,width}];
    const [[x,z],[u,v]] = line;
    const t = taper / (2*Math.hypot(u-x,v-z));
    const mid = [x+t*(u-x),z+t*(v-z)];
    return [{line:[line[0],mid], width:(width+entryWidth)/2}, {line:[mid,line[1]], width}];
  });
}

const mapHarbor = Array.from({ length: 281 }, (_, i) => {
  const { x, z } = roadPosition(i / 280);
  return [x, z];
});
const streetById = new Map();

export function streetLayout(island) {
  if (streetById.has(island.id)) return streetById.get(island.id);
  const coastal = island.biome === 'okinawa';
  const local = ([x, z]) => [x - island.x, z - island.z];
  const walks = coastal
    ? [{ lines: harborWalks, width: 1.23 }]
    : [{ lines: islandFootways(island.id).map(line => line.map(({ x, z }) => local([x, z]))), width: footwayWidth }];
  if (island.id === 'soochow') {
    const { door, approach, width } = campusEntrance;
    walks.push({ lines: [[[door[0], door[2]], [approach[0], approach[2]]]], width });
  }
  const school = placesById.get('school');
  if (island.id === school.island) {
    const { door: [x,,z] } = streetAccess(school);
    const [,cz,,depth] = schoolShell(school);
    walks.push({ lines: [[[x,z], [x,cz+depth/2]]], width: footwayWidth });
  }
  for (const { line, width, taper } of bridgeStreetEnds(island)) {
    if (coastal) {
      // The hand-drawn port streets do not include the walk from the
      // coastal ring to the village bridge. Use the actual arrival path.
      const [x,z] = line[0];
      const paths = islandFootways(island.id);
      for (const [a,b] of paths) {
        if (Math.hypot(b.x-island.x-x,b.z-island.z-z) > .001) continue;
        const start = local([a.x,a.z]);
        // Continue along the incoming ring until it meets the asphalt,
        // leaving the rest of the hillside and the road markings intact.
        const approach = paths.find(([,end]) => end.equals(a));
        if (approach) {
          const from = local([approach[0].x,approach[0].z]);
          const road = mapHarbor.reduce((best,p) =>
            distanceSquared(p,from,start) < distanceSquared(best,from,start) ? p : best);
          if (distanceSquared(road,from,start) < (harborStreetWidth/2)**2)
            walks.push({ lines: [[road,start]], width: footwayWidth });
        }
        walks.push({ lines: [[start,line[0]]], width, entryWidth: footwayWidth,
          taper: Math.hypot(start[0]-x,start[1]-z) });
      }
    }
    walks.push(taper ? { lines: [line], width, entryWidth: footwayWidth, taper } : { lines: [line], width });
  }
  const protectedWalks = walks.flatMap(protectWalk);
  if (island.id === 'soochow' || island.id === 'plaza') {
    const { shore, board } = duckStops[island.id === 'soochow' ? 'campus' : 'plaza'];
    protectedWalks.push({ line: [local(shore), local(board)], width: 1.15 });
  }
  const vehicle = coastal ? { line: mapHarbor, width: harborStreetWidth } :
    island.id === civicIslandId ? { line: fireCourse.map(([x, , z]) => [x, z]), width: serviceStreetWidth } : null;
  const protectedRoutes = vehicle ? [...protectedWalks, ...segments(vehicle.line).map(line => ({ line, width: vehicle.width }))] : protectedWalks;
  const reserve = scooterReserve(island.id);
  if (reserve) protectedRoutes.push({ line: reserve.line, width: reserve.width + 2*reserve.buffer, reserved: true });
  if (island.id === westExit.island) {
    // This dedicated parking connection abuts the reserved strip. Keep the
    // entire paved approach clear of kerbs, planting and public buildings.
    const line = footPath(westExit.id, westExit.node).map(({ x, z }) => local([x, z]));
    walks.push({ lines: [line], width: westExit.width });
    protectedRoutes.push({ line, width: westExit.width, reserved: true });
  }
  const layout = { walks, vehicle, protectedRoutes, reserve };
  streetById.set(island.id, layout);
  return layout;
}

function distanceSquared([x, z], [ax, az], [bx, bz]) {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return (x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2;
}

function side([ax, az], [bx, bz], [x, z]) {
  return (bx - ax) * (z - az) - (bz - az) * (x - ax);
}

export function overlapsCorridor(polygon, { line: [a, b], width }) {
  const radius = width / 2, squared = radius ** 2;
  const minX = Math.min(a[0], b[0]) - radius, maxX = Math.max(a[0], b[0]) + radius;
  const minZ = Math.min(a[1], b[1]) - radius, maxZ = Math.max(a[1], b[1]) + radius;
  if (polygon.every(([x]) => x < minX) || polygon.every(([x]) => x > maxX) ||
      polygon.every(([, z]) => z < minZ) || polygon.every(([, z]) => z > maxZ)) return false;

  let containsA = false;
  for (const [index, p] of polygon.entries()) {
    const q = polygon[(index + 1) % polygon.length];
    if (distanceSquared(p, a, b) <= squared ||
        distanceSquared(a, p, q) <= squared || distanceSquared(b, p, q) <= squared) return true;
    if (side(a, b, p) * side(a, b, q) < 0 && side(p, q, a) * side(p, q, b) < 0) return true;
    if ((p[1] > a[1]) !== (q[1] > a[1]) && a[0] < p[0] + (q[0] - p[0]) * (a[1] - p[1]) / (q[1] - p[1])) {
      containsA = !containsA;
    }
  }
  return containsA;
}
