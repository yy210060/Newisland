import { layoutConstraints, publicPlotFits } from './district-layout.js';
import { promenade } from './promenade.js';
import { streetLayout } from './street-layout.js';
import { elevation, shore } from './terrain.js';
import { groundHeight } from './okinawa.js';

// Sample by distance, independent of the number of vertices used to round a bend.
function sample(line, spacing, visit) {
  const lengths = [0];
  for (let i = 1; i < line.length; i++) {
    const [x, z] = line[i];
    lengths.push(lengths[i-1] + Math.hypot(x-line[i-1][0], z-line[i-1][1]));
  }
  const total = lengths.at(-1);
  const count = Math.max(1, Math.round(total / spacing));
  let j = 1;
  for (let i = 0; i < count && total > .01; i++) {
    const distance = (i + .5) * total / count;
    while (lengths[j] < distance) j++;
    const [x,z] = line[j-1], [u,v] = line[j];
    const length = lengths[j] - lengths[j-1];
    const t = (distance - lengths[j-1]) / length;
    visit(x + (u-x)*t, z + (v-z)*t, (v-z)/length, (x-u)/length);
  }
}

export function streetPosts(island, clearings) {
  const safe = layoutConstraints(island);
  for (const { local, size, id } of clearings) {
    if (local && size && !['plaza','beach','harbor'].includes(id)) safe.boxes.push([...local, ...size]);
  }
  const quiet = island.id === 'transitional-justice' || island.biome === 'beach';
  const spacing = quiet ? 5.6 : 3.5;
  const posts = [];
  const land = island.biome === 'okinawa' ? groundHeight : (x,z) => elevation(x,z,island);
  const plan = promenade(island);
  const vehicle = streetLayout(island).vehicle;
  const routes = vehicle ? [{ lines: [vehicle.line], width: vehicle.width }, ...plan.walks] : plan.walks;
  for (const {lines,width} of routes) for (const line of lines) {
    sample(line, spacing / 2, (x,z,nx,nz) => {
      const offset = width/2 + .32;
      // Prefer the seaward verge, with the inner verge available at landings.
      const outer = x*nx + z*nz > 0 ? 1 : -1;
      for (const side of [outer,-outer]) {
        const px = x + nx*side*offset, pz = z + nz*side*offset;
        if (posts.some(p => Math.hypot(px-p.local[0],pz-p.local[1]) < spacing*.82)) continue;
        if (!publicPlotFits(island, [px,pz,.32,.32], safe)) continue;
        const y = land(px,pz);
        if (Math.abs(y-land(x,z)) > .25) continue;
        posts.push({ local: [px,pz], size: [.32,.32], x: island.x+px, y, z: island.z+pz,
          height: quiet ? .91 : 1.66, island: island.id });
        return;
      }
    });
  }
  return posts;
}

// Flush studs trace the waterfront even where a full post would block a path.
export function pathStuds(island, posts) {
  if (island.id === 'transitional-justice') return [];
  const { loop, walks } = promenade(island);
  const vehicle = streetLayout(island).vehicle;
  const lines = loop.length ? [loop] : vehicle ? [vehicle.line] : walks[0].lines;
  const studs = [];
  for (const line of lines) sample(line, 2.12, (x,z,nx,nz) => {
    const edge = (x*nx+z*nz > 0 ? 1 : -1) * (vehicle && !loop.length ? .88 : walks[0].width*.36);
    const px = x+nx*edge, pz = z+nz*edge;
    const scaled=pz/island.along;
    if(Math.hypot(px,scaled)>=shore(Math.atan2(scaled,px),island.radius,island.seed)*.965)return;
    if (island.biome === 'beach' && (pz > .45 || Math.abs(px)<1.1)) return;
    if (posts.some(p => Math.hypot(px-p.local[0],pz-p.local[1]) < 1.22)) return;
    if (studs.some(p => Math.hypot(px+island.x-p.x,pz+island.z-p.z) < 1.67)) return;
    const y = island.biome === 'okinawa' ? groundHeight(px,pz) : elevation(px,pz,island);
    studs.push({x:island.x+px,y:y+.025,z:island.z+pz, island:island.id});
  });
  return studs;
}
