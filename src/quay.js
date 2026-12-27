import { Color, Vector3 } from 'three';

// One repeat in the retaining-wall material. The last point of each closed
// strip has its own UV so no face interpolates back across the whole island.
const blockU = .185, courseV = .213;
const wall = ['#527f6e', '#667a76', '#777b70', '#9d9b86', '#827e74', '#837e72', '#544e43', '#4c473c'];
const coping = ['#65594b', '#a4967e', '#c5b699', '#e0d4b5', '#d0c19e'];
const capV = [8.04, 8.28, 8.55, 8.66, 8.96];

function profile(biome) {
  // Deeper beams and blockier coping on working docks, a broader sloping
  // toe and shorter stones on landscaped banks. All end below the same rim.
  if (['harbor', 'harbor-outpost', 'labor'].includes(biome)) {
    return { block:1.72, width:.43, toe:1.42, base:.58, bevel:.87, drop:.34 };
  }
  if (['environment', 'indigenous', 'housing'].includes(biome)) {
    return { block:1.27, width:.33, toe:1.93, base:.42, bevel:.72, drop:.24 };
  }
  return { block:1.48, width:.39, toe:1.76, base:.51, bevel:.81, drop:.28 };
}

// The walking surface is clipped to a square grid. Use the exact same edge
// heights at those cuts where a bank meets the sea, even over a short ridge.
function rimSections({outline, foot, tide, cell, height}, {width, toe, base, bevel, drop}) {
  const sections = [];
  for (const [i, start] of outline.entries()) {
    const j = (i + 1) % outline.length, end = outline[j];
    const cuts = [0];
    for (const axis of [0, 2]) {
      const a = start[axis], b = end[axis];
      for (let k = Math.floor(Math.min(a,b) / cell) + 1; k * cell < Math.max(a,b); k++) {
        cuts.push((k * cell - a) / (b - a));
      }
    }
    cuts.sort((a,b) => a - b);
    for (const [n, t] of cuts.entries()) {
      if ((n && t - cuts[n-1] < 1e-5) || 1 - t < 1e-5) continue;
      const at = ring => new Vector3(...ring[i]).lerp(new Vector3(...ring[j]), t);
      const top = at(outline);
      if (t) {
        const y = height(top.x, top.z);
        if (Math.abs(y - top.y) < 1e-6) continue;
        top.y = y;
      }
      const {x, y, z} = top;
      const reach = Math.min(.045, width / Math.hypot(x,z));
      const out = (factor, level) => new Vector3(x * (1 + reach * factor), level, z * (1 + reach * factor));
      const spring = out(.33, y - drop - .06);
      sections.push({
        wall: [at(foot), at(tide), out(toe, base - .13), out(toe - .24, base - .02), out(1, base),
          out(.56, y - drop - .23), out(.33, y - drop - .18), spring],
        cap: [spring, out(1, y - drop), out(1, y - .10), out(bevel, y - .042), top]
      });
    }
  }
  return sections;
}

// Cut a shallow V into the exposed lip at each end of a coping stone.
// Keep both the contact line under the overhang and the walking rim fixed.
function capStones(sections) {
  const stones = [];
  for (const [i, a] of sections.entries()) {
    if (!i) continue;
    const b = sections[i - 1];
    const cuts = [b.u];
    for (let j = Math.floor(b.u); j <= Math.ceil(a.u); j++) {
      for (const u of [j - .03, j, j + .03]) {
        if (u > b.u + 1e-4 && u < a.u - 1e-4) cuts.push(u);
      }
    }
    for (const u of cuts) {
      const t = (u - b.u) / (a.u - b.u);
      const ring = b.cap.map((p,k) => p.clone().lerp(a.cap[k],t));
      const notch = Math.max(0, 1 - Math.abs(u - Math.round(u)) / .03);
      for (let k = 1; k <= 3; k++) {
        ring[k].lerp(ring[0], .085 * notch);
        ring[k].y -= notch * .009;
      }
      stones.push({u, cap:ring, shade:1 - .48 * notch});
    }
  }
  stones.push({...stones[0], u:sections.at(-1).u});
  return stones;
}

// Split vertices between courses. Smooth only along the shore so the bevel,
// underside and top of a stone respond independently to directional light.
function emitBands(sections, field, colors, vertex, indices, wallV) {
  const normal = new Vector3(), rise = new Vector3(), tangent = new Vector3();
  const tint = new Color(), palette = colors.map(hex => new Color(hex));
  for (let row = 0; row + 1 < colors.length; row++) {
    for (const [i, section] of sections.entries()) {
      const prev = sections[i ? i-1 : sections.length-2][field];
      const next = sections[i === sections.length-1 ? 1 : i+1][field];
      const strip = section[field];
      rise.subVectors(strip[row+1], strip[row]);
      for (let k = row; k <= row + 1; k++) {
        const {x,y,z} = strip[k];
        normal.crossVectors(rise, tangent.subVectors(next[k], prev[k])).normalize();
        tint.copy(palette[k]).multiplyScalar((section.shade ?? 1) * (1 + .08 * Math.sin(x * .44 + z * .25)));
        const v = field === 'cap' ? capV[k] * courseV : y * wallV;
        const end = vertex(x, y, z, tint, normal, section.u * blockU, v);
        if (i && k === row + 1) indices.push(end - 3, end - 2, end - 1, end - 1, end - 2, end);
      }
    }
  }
}

export function buildQuay(site, vertex, indices) {
  const shape = profile(site.biome);
  const sections = rimSections(site, shape);
  sections.push({...sections[0]});
  let length = 0;
  for (const [i, section] of sections.entries()) {
    if (i) length += section.cap.at(-1).distanceTo(sections[i-1].cap.at(-1));
    section.u = length;
  }
  const count = Math.round(length / shape.block);
  for (const section of sections) section.u = count * section.u / length;
  // Keep the highest ridge below the atlas row reserved for coping.
  const highest = Math.max(...sections.map(section => section.wall.at(-1).y));
  const wallV = Math.min(.5, 7.96 * courseV / highest);
  emitBands(sections, 'wall', wall, vertex, indices, wallV);
  emitBands(capStones(sections), 'cap', coping, vertex, indices);
}
