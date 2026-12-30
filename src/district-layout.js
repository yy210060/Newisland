import { landmarkLots } from './architecture.js';
import { bridgePath } from './bridges.js';
import { airportRunway } from './flight.js';
import { airportIslandId, dailyLinks, groundById, links, okinawa } from './islands.js';
import { okinawaRunway } from './okinawa.js';
import { places } from './places.js';
import { promoIsland } from './promo-screen.js';
import { stationAccess } from './rail-geometry.js';
import { stations } from './rail-data.js';
import { shore } from './terrain.js';
import { beachEntry } from './beach.js';
import { districtDesigns } from './district-designs.js';
import { footwayWidth, streetLayout } from './street-layout.js';
import { terraces, entranceLine, turnWidth } from './terraces.js';

export const districtGrounds = [...groundById.values(), promoIsland];
const runwayLots = { [airportIslandId]: airportRunway, [okinawa.id]: okinawaRunway };
const worldToLocal = (island, point) => [point.x - island.x, point.z - island.z];

export function layoutConstraints(island) {
  const { id } = island;
  const boxes = places.filter(place => place.island === id && !['beach', 'plaza', 'harbor'].includes(place.id))
    .map(({ local, size }) => [...local, ...size]);
  if (id === 'harbor-island') boxes.push([0, -1.05, 3.6, 1.36]);
  if (landmarkLots[id] && id !== 'soochow') boxes.push(landmarkLots[id]);
  const protectedRoutes = [...streetLayout(island).protectedRoutes];
  // The street graph joins a building directly. Residents take the actual
  // switchback and cross its lower apron before joining that graph.
  const terrace = Object.values(terraces).find(t => t.island === id);
  if (terrace) {
    const { x, door, width, bottom, gap, last } = terrace;
    // Include the row of stone planters beside the stair's left rail.
    boxes.push([x - .33, (door + bottom) / 2, width + .66, bottom - door]);
    const ramp = entranceLine(terrace, true).map(([x, , z]) => [x, z]);
    for (let i = 1; i < ramp.length; i++) {
      const line = [ramp[i - 1], ramp[i]];
      const turn = line.some(([x]) => x > last);
      const clearance = ramp[i][1] >= bottom ? footwayWidth : turn ? turnWidth : gap;
      protectedRoutes.push({ line, width: clearance });
    }
  }
  for (const [from, to] of [...links, ...dailyLinks]) {
    if (id !== from && id !== to) continue;
    const ends = bridgePath(from, to);
    const [x, z] = worldToLocal(island, id === from ? ends[0] : ends.at(-1));
    boxes.push([x, z, 2.4, 2.4]);
  }
  const station = stations.find(stop => stop.island === id);
  // Haven Station now joins the raised bridge and has no shore entrance.
  if (station && id !== 'housing') {
    const { shore, landing, platform } = stationAccess(station);
    for (const point of [shore, landing, platform]) boxes.push([...worldToLocal(island, point), 2.4, 2.4]);
  }
  if (runwayLots[id]) {
    const { x, z, length, width } = runwayLots[id];
    boxes.push([x, z, length + 2.3, width + 1.8]);
  }
  if (id === 'beach-island') protectedRoutes.push({ line: [[.4, beachEntry], [.4, 7.5]], width: 4.1 });
  return { boxes, protectedRoutes };
}

function segmentHitsBox([[ax, az], [bx, bz]], x, z, w, d) {
  let lo = 0, hi = 1;
  for (const [start, delta, min, max] of [[ax, bx - ax, x - w / 2, x + w / 2], [az, bz - az, z - d / 2, z + d / 2]]) {
    if (Math.abs(delta) < 1e-8) {
      if (start < min || start > max) return false;
      continue;
    }
    const near = (min - start) / delta, far = (max - start) / delta;
    lo = Math.max(lo, Math.min(near, far));
    hi = Math.min(hi, Math.max(near, far));
    if (lo > hi) return false;
  }
  return true;
}

export function publicPlotFits(island, [x, z, w, d], { boxes, protectedRoutes }) {
  for (const dx of [-w / 2, 0, w / 2]) for (const dz of [-d / 2, 0, d / 2]) {
    const px = x + dx, pz = (z + dz) / island.along;
    if (Math.hypot(px, pz) > shore(Math.atan2(pz, px), island.radius, island.seed) * .885) return false;
    if (island.id === 'beach-island' && z + dz >= beachEntry - .17) return false;
  }
  if (boxes.some(([bx, bz, bw, bd]) => Math.abs(x - bx) < (w + bw) / 2 + .19 && Math.abs(z - bz) < (d + bd) / 2 + .19)) return false;
  return protectedRoutes.every(({ line, width }) => !segmentHitsBox(line, x, z, w + width + .08, d + width + .08));
}

function selectPlot(island) {
  const [, , , , , [x, z, w, d]] = districtDesigns[island.id];
  if (island.id === promoIsland.id) return [x, z, w, d];
  const safe = layoutConstraints(island);
  const limit = Math.min(island.radius, 9);
  const positions = [];
  for (let dz = -limit; dz < limit; dz += .28) for (let dx = -limit; dx < limit; dx += .28) {
    positions.push([x + dx, z + dz, Math.hypot(dx, dz)]);
  }
  positions.sort((a, b) => a[2] - b[2]);
  for (const scale of [1, .88, .74, .60]) {
    const nearest = positions.find(([px, pz, distance]) => distance < limit && publicPlotFits(island, [px, pz, w * scale, d * scale], safe));
    if (nearest) return [nearest[0], nearest[1], w * scale, d * scale].map(n => Math.round(n * 1e4) / 1e4);
  }
  throw new Error('No public plot fits ' + island.id);
}

export const districtPlots = Object.fromEntries(districtGrounds.filter(island => districtDesigns[island.id]).map(island => [island.id, selectPlot(island)]));
