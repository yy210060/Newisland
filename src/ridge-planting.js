import { layoutConstraints, publicPlotFits } from './district-layout.js';
import { promenade } from './promenade.js';
import { relief, ridgesFor } from './relief.js';
import { elevation, random } from './terrain.js';

const bloom = ['#fff0bd', '#e69075', '#efb844', '#d7b2d9'];

export function plantRidges(kit, island, clearings = []) {
  const ridges = ridgesFor(island.id);
  if (!ridges.length) return;
  const safe = layoutConstraints(island);
  for (const { local, size } of clearings) safe.boxes.push([...local, ...size]);
  // The raised garden and its ramp are part of the terrain mesh.
  if (island.id === 'civic-services-island') safe.boxes.push([1.25, -3.4, 6.6, 5.8]);
  const { loop } = promenade(island);
  for (let i = 1; i < loop.length; i++) {
    safe.protectedRoutes.push({ line: [loop[i - 1], loop[i]], width: 1.8 });
  }

  const rng = random(island.seed + 7109);
  let count = 0;
  for (let pass = 0; pass < 2; pass++) for (const [a,b,u,v,r] of ridges) {
    if (count >= 4) return;
    for (let i = 0; i < 72; i++) {
      const t = rng(), angle = rng() * Math.PI * 2, offset = r * rng() * .9;
      const x = a + t * (u-a) + Math.cos(angle) * offset;
      const z = b + t * (v-b) + Math.sin(angle) * offset;
      const scale = (pass ? .82 : 1.05) - i * .007;
      const plot = [x, z, 1.55 * scale, 1.55 * scale];
      if (relief(island.id,x,z) < .14 || !publicPlotFits(island, plot, safe)) continue;
      safe.boxes.push(plot);
      const piece = (dx,dz,y,w,h,d,paint,base) => {
        const px = x + scale * (dx*Math.cos(angle) - dz*Math.sin(angle));
        const pz = z + scale * (dx*Math.sin(angle) + dz*Math.cos(angle));
        kit.part('canopy', px, (base ?? elevation(px,pz,island)) + y*scale, pz,
          w*scale, h*scale, d*scale, paint, -angle);
      };
      piece(0,0,.10,.82,.56,.66, pass ? '#4b805d' : '#578347');
      piece(.37,.19,.07,.58,.42,.52,'#8ba94f');
      piece(-.42,-.12,.035,.57,.38,.39, pass ? '#a29c85' : '#c2b697');
      // Blossoms follow the shrub crown even on a steep bank.
      const tint = bloom[Math.floor(rng()*bloom.length)], base = elevation(x,z,island);
      piece(.10,.12,.354,.142,.11,.133,tint,base);
      piece(-.13,.04,.355,.17,.128,.135,tint,base);
      piece(.04,-.16,.339,.115,.107,.12,'#ffedbf',base);
      count++;
      break;
    }
  }
}
