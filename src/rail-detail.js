import { BufferAttribute, BufferGeometry } from 'three';

// One authored tile spans ten sleepers and twenty longitudinal intervals.
// Keep each cross-section intact, including the UV seams, hard normals and
// rounded caps at the joins. Only shorten the list of sections on a curve.
function railProfiles(source) {
  const p = source.attributes.position, index = source.index.array;
  const { min, max } = source.boundingBox;
  const row = i => Math.round(20 * (p.getZ(i) - min.z) / (max.z - min.z));
  const section = i => p.getX(i) + ',' + p.getY(i);
  const starts = Array.from({length:20}, () => new Map());
  const ends = Array.from({length:20}, () => new Map());
  const caps = [];
  for (let i = 0; i < index.length; i += 3) {
    let a = index[i], b = index[i+1], c = index[i+2];
    // Each side triangle has exactly one edge in a cross-section.
    if (row(a) !== row(b)) [a,b,c] = row(b) === row(c) ? [b,c,a] : [c,a,b];
    const first = row(a), last = row(c);
    if (first === last) {
      if (first !== 0 && first !== 20) return null;
      caps.push(a,b,c);
      continue;
    }
    if (row(b) !== first || Math.abs(first-last) !== 1) return null;
    const edges = first < last ? starts[first] : ends[last];
    const key = first < last ? section(a)+'/'+section(b) : section(b)+'/'+section(a);
    if (edges.has(key)) return null;
    edges.set(key,[a,b]);
  }
  // If the source is replaced with another topology, keep that asset intact.
  if (starts.some(row => row.size !== 36) || ends.some(row => row.size !== 36)) return null;
  return stride => {
    const out = [...caps];
    for (let i = 0; i < 20; i += stride) {
      for (const [key,[a,b]] of starts[i]) {
        const opposite = ends[i + stride - 1].get(key);
        if (!opposite) return null;
        const [c,d] = opposite;
        out.push(a,b,d, c,d,b);
      }
    }
    return out;
  };
}

// Reuse the source corners of each timber face, including that face's UV
// island. The intermediate view retains the original steel clips on top.
function sleeperProfiles(tie) {
  const { position:p, normal } = tie.attributes, { min, max } = tie.boundingBox;
  const corners = Array.from({length:6}, () => []);
  let top = -Infinity;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    if ((x !== min.x && x !== max.x) || (z !== min.z && z !== max.z)) continue;
    top = Math.max(top,p.getY(i));
    const high = [x === max.x, p.getY(i) > min.y, z === max.z];
    for (let axis = 0; axis < 3; axis++) {
      const sign = normal.getComponent(i,axis);
      if (Math.abs(sign) < .999) continue;
      const face = axis*2 + Number(sign > 0);
      const slot = Number(high[(axis+1)%3]) + 2*Number(high[(axis+2)%3]);
      corners[face][slot] = i;
    }
  }
  const board = [];
  for (const [face, [a,b,c,d]] of corners.entries()) {
    if (![a,b,c,d].every(Number.isInteger)) return null;
    if (face%2) board.push(a,b,c, b,d,c);
    else board.push(a,c,b, b,c,d);
  }
  const clips = [...board], indices = tie.index.array;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i+1], c = indices[i+2];
    if (Math.max(p.getY(a),p.getY(b),p.getY(c)) > top) clips.push(a,b,c);
  }
  return { board, clips };
}

function indexedView(full, indices, repeats = 1) {
  const view = new BufferGeometry();
  for (const [name, attribute] of Object.entries(full.attributes)) view.setAttribute(name,attribute);
  const vertices = full.attributes.position.count / repeats;
  const buffer = new full.index.array.constructor(indices.length * repeats);
  for (let tile = 0; tile < repeats; tile++) {
    for (let i = 0; i < indices.length; i++) buffer[tile*indices.length+i] = tile*vertices + indices[i];
  }
  view.setIndex(new BufferAttribute(buffer,1));
  view.boundingBox = full.boundingBox;
  view.boundingSphere = full.boundingSphere;
  full.addEventListener('dispose', () => view.dispose());
  return view;
}

export function railLevels(source, bars, sleepers, tiles, forest) {
  const profile = railProfiles(source), ties = sleeperProfiles(sleepers.geometry);
  if (!profile || !ties) return;
  // The mountain has tighter bends. Its longest chord is two intervals.
  const far = profile(forest ? 2 : 4), mid = forest ? null : profile(2);
  if (!far || (!forest && !mid)) return;
  const rails = [indexedView(bars.geometry,far,tiles), mid ? indexedView(bars.geometry,mid,tiles) : bars.geometry, bars.geometry];
  const timber = [indexedView(sleepers.geometry,ties.board), indexedView(sleepers.geometry,ties.clips), sleepers.geometry];
  let level = 2;
  return (scale, force) => {
    const next = force || scale >= (level === 2 ? 2.10 : 2.35) ? 2 :
      scale >= (level === 0 ? 1.52 : 1.30) ? 1 : 0;
    if (next === level) return;
    level = next;
    bars.geometry = rails[level];
    sleepers.geometry = timber[level];
  };
}
