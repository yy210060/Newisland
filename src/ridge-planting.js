import * as THREE from 'three';
import { layoutConstraints, publicPlotFits } from './district-layout.js';
import { promenade } from './promenade.js';
import { relief, ridgesFor } from './relief.js';
import { elevation, random, terrainSampler } from './terrain.js';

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
  const sites = [];
  for (let pass = 0; pass < 2; pass++) for (const [a,b,u,v,r] of ridges) {
    if (sites.length >= 4) break;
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
      sites.push({ x,z,angle,scale,plot });
      break;
    }
  }
  return { sites, safe };
}

// One instanced rock. Broken edges catch the sun between the broad top,
// bevel and undercut, even when several ledges overlap along a hillside.
const rim = [[-.48,-.17],[-.28,-.43],[.09,-.48],[.32,-.35],[.49,-.08],
  [.41,.31],[.15,.46],[-.24,.40],[-.42,.25]];
const footprint = [[0,0],...rim];
function ledgeGeometry() {
  const vertices = [], uv = [];
  function ring(scale, height, offset) {
    return rim.map(([x,z],i) => [scale*x+offset, height+.19*z+.065*Math.cos(i*5), scale*z]);
  }
  function face(...points) {
    for (const [x,y,z] of points) {
      vertices.push(x,y,z);
      uv.push(x+.5,z+.5+y*.23);
    }
  }
  const rings = [ring(.82,-.48,.02), ring(1,.03,0), ring(.88,.28,-.03), ring(.61,.42,-.08)];
  for (let i = 0; i < rim.length; i++) {
    const j = (i+1)%rim.length;
    for (let k = 1; k < rings.length; k++) {
      const a = rings[k-1], b = rings[k];
      face(a[i],b[i],b[j]);
      face(a[i],b[j],a[j]);
    }
    const top = rings.at(-1);
    face([-.15,.51,.02],top[j],top[i]);
    face([0,-.50,0],rings[0][i],rings[0][j]);
  }
  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute('position', new THREE.Float32BufferAttribute(vertices,3));
  mesh.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
  mesh.computeVertexNormals();
  return mesh;
}
export const ridgeStone = ledgeGeometry();

const rockColors = [
  ['#897a69','#b19f82','#9e927b'],
  ['#637069','#a2a594','#849085'],
  ['#827067','#bd9e87','#aa8a72']
];

// Read the actual fall of the ground. Curve the exposed ledges along the
// contour, with the broadest stone against the shrubs and smaller toes below.
export function addRidgeStones(kit, island, {sites,safe}) {
  let banks = 0;
  const tones = rockColors[island.seed % rockColors.length];
  for (const {x,z,scale,angle,plot} of sites) {
    if (banks >= (sites.length >= 4 ? 2 : 1)) break;
    const dx = elevation(x+.14,z,island) - elevation(x-.14,z,island);
    const dz = elevation(x,z+.14,island) - elevation(x,z-.14,island);
    if (Math.hypot(dx,dz) < .055) continue;
    const yaw = Math.atan2(dx,dz), side = Math.sin(angle) < 0 ? -1 : 1;
    const clear = { ...safe, boxes: safe.boxes.filter(box => box !== plot) };
    let best = [];
    // Try the lower face first. On a narrow bank turn the curve toward
    // the crest instead of leaving an isolated stone out on the paving.
    for (const factor of [1,-.91,.76,-.73]) {
      const face = Math.sign(factor);
      const s = (.49+.55*scale)*Math.abs(factor);
      const stones = [];
      function ledge(along, down, w, h, d, twist, color) {
        const px = x + s*(side*along*Math.cos(yaw) - face*down*Math.sin(yaw));
        const pz = z - s*(side*along*Math.sin(yaw) + face*down*Math.cos(yaw));
        const angle = yaw+side*face*twist;
        const area = [px,pz,w*s,w*s];
        if (!publicPlotFits(island, area, clear)) return false;
        // Test the actual rim as well as the centre so the toe remains on grass.
        for (const [u,v] of footprint) {
          const rx = px + s*(w*u*Math.cos(angle) + d*v*Math.sin(angle));
          const rz = pz + s*(d*v*Math.cos(angle) - w*u*Math.sin(angle));
          if (relief(island.id,rx,rz) <= .075) return false;
        }
        const y = 0; // Set on the selected bank below.
        stones.push({area,part:['ridgeStone',px,y,pz,w*s,h*s,d*s,tones[color],angle,0,'concrete']});
        return true;
      }
      if (!ledge(-.07,.41,1.25,.73,.70,-.08,0)) continue;
      for (const hand of [-1,1]) {
        if (ledge(.72*hand,.20,1.04,.50,.65,hand*.32,hand===1?1:2))
          ledge(1.17*hand,-.10,.78,.43,.49,hand*.78,0);
        ledge(.35*hand,.71,.86,.39,.54,hand*.20,hand===1?2:1);
      }
      if (stones.length > best.length) best = stones;
      if (best.length >= 3) break;
    }
    if (best.length < 2) continue;
    // Only query the accepted ledges. Peaks on the clipped coast can be
    // flatter in the triangulated surface than in the analytical profile.
    const ground=terrainSampler(island);
    for (const {area,part} of best) {
      part[2]=ground(part[1],part[3])+.05*part[5];
      kit.part(...part);
      safe.boxes.push(area);
    }
    banks++;
  }
}
