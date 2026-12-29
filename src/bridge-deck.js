import * as THREE from 'three';
import { islandTopOutline } from './terrain.js';

const tolerance = 1e-7;
const cross = (a, b, p) => (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x);
const lerp = THREE.MathUtils.lerp;
const mix = (a, b, t) => ({
  x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t),
  u: lerp(a.u, b.u, t), v: lerp(a.v, b.v, t)
});

const coasts = new WeakMap();
function coast(island) {
  if (coasts.has(island)) return coasts.get(island);
  const ring = islandTopOutline(island);
  const plane = ring.map(({ x, z }) => new THREE.Vector2(x, z));
  const triangles = THREE.ShapeUtils.triangulateShape(plane, []).map(face => {
    const tri = face.map(index => ring[index]);
    if (cross(...tri) < 0) tri.reverse();
    return { tri, minX: Math.min(...tri.map(p => p.x)), maxX: Math.max(...tri.map(p => p.x)),
      minZ: Math.min(...tri.map(p => p.z)), maxZ: Math.max(...tri.map(p => p.z)) };
  });
  const result = { ring, triangles };
  coasts.set(island, result);
  return result;
}

function intersectBounds(points, bounds) {
  return ![p => p.x < bounds.minX, p => p.x > bounds.maxX,
    p => p.z < bounds.minZ, p => p.z > bounds.maxZ].some(outside => points.every(outside));
}

function split(polygon, a, b) {
  const inside = [], outside = [];
  for (const [i, p] of polygon.entries()) {
    const q = polygon[(i + 1) % polygon.length];
    const dp = cross(a, b, p), dq = cross(a, b, q);
    if (dp >= -tolerance) inside.push(p);
    if (dp <= tolerance) outside.push(p);
    if ((dp > tolerance && dq < -tolerance) || (dp < -tolerance && dq > tolerance)) {
      const edge = mix(p, q, dp / (dp - dq));
      inside.push(edge);
      outside.push(edge);
    }
  }
  return [inside, outside];
}

// Subtract a triangulated coastline from each deck face in X/Z. This also works
// when the coast crosses a bend or only part of the width of a lift landing.
function outsideTriangle(polygon, { tri, ...bounds }) {
  if (!intersectBounds(polygon, bounds)) return [polygon];
  let inside = polygon;
  const kept = [];
  for (let i = 0; i < 3; i++) {
    const [next, outside] = split(inside, tri[i], tri[(i + 1) % 3]);
    if (next.length < 3) return [polygon];
    if (outside.length >= 3) kept.push(outside);
    inside = next;
  }
  return kept;
}

function boundaryHeight(p, outlines) {
  for (const { ring } of outlines) {
    for (const [i, a] of ring.entries()) {
      const b = ring[(i + 1) % ring.length];
      const dx = b.x - a.x, dz = b.z - a.z;
      if (Math.abs(cross(a, b, p)) > tolerance) continue;
      const t = ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz);
      if (t >= -tolerance && t <= 1 + tolerance) return lerp(a.y, b.y, t);
    }
  }
  return p.y;
}

function crossSections(path) {
  let distance = 0;
  const directions = path.slice(1).map((b, i) => {
    const a = path[i];
    return new THREE.Vector2(b.z - a.z, a.x - b.x).normalize();
  });
  return path.map((p, i) => {
    if (i) distance += p.distanceTo(path[i - 1]);
    const incoming = directions[i - 1] ?? directions[i], outgoing = directions[i] ?? incoming;
    const miter = incoming.clone().add(outgoing).normalize();
    miter.divideScalar(miter.dot(incoming));
    return { p, miter, distance };
  });
}

function exteriorSpans(a, b, outlines) {
  const breaks = [0, 1];
  for (const { ring } of outlines) for (const [i, p] of ring.entries()) {
    const q = ring[(i + 1) % ring.length];
    const first = cross(p, q, a), last = cross(p, q, b);
    if (first * last >= 0 || cross(a, b, p) * cross(a, b, q) > 0) continue;
    breaks.push(first / (first - last));
  }
  breaks.sort((a, b) => a - b);
  return breaks.slice(1).flatMap((end, i) => {
    const start = breaks[i];
    if (end - start < tolerance) return [];
    const mid = mix(a, b, (start + end) / 2);
    const onLand = outlines.some(({ triangles }) => triangles.some(({ tri, ...bounds }) =>
      intersectBounds([mid], bounds) && tri.every((p, i) => cross(p, tri[(i + 1) % 3], mid) >= -tolerance)));
    return onLand ? [] : [[mix(a, b, start), mix(a, b, end)]];
  });
}

export function bridgeRibbon(path, width, land = [], { offset = 0, rise = 0, thickness = .32, underside = false, onEdge } = {}) {
  const outlines = land.map(coast);
  const clips = outlines.flatMap(({ triangles }) => triangles);
  const rows = crossSections(path).map(({ p, miter, distance }) => [-1, 1].map((side, u) => {
    const lateral = offset + side * width / 2;
    return { x: p.x + miter.x * lateral, y: p.y, z: p.z + miter.y * lateral, u, v: distance * .43 };
  }));
  const positions = [], uv = [];
  const add = (p, h = 0) => {
    positions.push(p.x, boundaryHeight(p, outlines) + rise + h, p.z);
    uv.push(p.u, p.v);
  };
  const wall = (a, b) => {
    for (const [p, q] of exteriorSpans(a, b, outlines)) {
      if (onEdge) onEdge([p.x,boundaryHeight(p,outlines)+rise,p.z],
        [q.x,boundaryHeight(q,outlines)+rise,q.z]);
      add(p, -thickness); add(p); add(q, -thickness);
      add(p); add(q); add(q, -thickness);
    }
  };
  for (let i = 1; i < rows.length; i++) {
    const [a, b] = rows[i - 1], [c, d] = rows[i];
    for (const face of [[a, b, c], [b, d, c]]) {
      const pieces = clips.reduce((polygons, clip) => polygons.flatMap(poly => outsideTriangle(poly, clip)), [face]);
      for (const [first, ...rest] of pieces) for (let index = 1; index < rest.length; index++) {
        const second = rest[index - 1], third = rest[index];
        const area = cross(first, second, third);
        if (Math.abs(area) < tolerance) continue;
        add(first); add(area < 0 ? second : third); add(area < 0 ? third : second);
        if (underside) {
          add(first, -thickness);
          add(area < 0 ? third : second, -thickness);
          add(area < 0 ? second : third, -thickness);
        }
      }
    }
  }
  for (let i = 1; i < rows.length; i++) {
    wall(rows[i][0], rows[i - 1][0]);
    wall(rows[i - 1][1], rows[i][1]);
  }
  wall(rows[0][0], rows[0][1]);
  wall(rows.at(-1)[1], rows.at(-1)[0]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
}
