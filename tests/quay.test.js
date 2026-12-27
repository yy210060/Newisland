import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Line3, Vector3 } from 'three';
import { groundById } from '../src/islands.js';
import { islandTopOutline, makeTerrain } from '../src/terrain.js';

test('quay strips close on a full stone repeat with finite outward normals and no stretched seam', () => {
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), normal = new Vector3();
  for (const id of ['expression', 'harbor-island', 'airport-island', 'leisure-island', 'soochow']) {
    const {geometry} = makeTerrain(groundById.get(id)).children[0];
    const {index, groups, attributes:{position, uv, normal:directions}} = geometry;
    const start = new Set(), end = new Set();
    const vertices = new Set(index.array.subarray(0,groups[0].count));
    const endU = Math.max(...Array.from(vertices,i => uv.getX(i)));
    let underside = false, upper = false;
    for (const i of vertices) {
      if (uv.getX(i) === 0) start.add(a.fromBufferAttribute(position,i).toArray().join(','));
      if (uv.getX(i) === endU) end.add(a.fromBufferAttribute(position,i).toArray().join(','));
    }
    for (let k = 0; k < groups[0].count; k += 3) {
      const i = index.getX(k), j = index.getX(k+1), l = index.getX(k+2);
      const us = [uv.getX(i), uv.getX(j), uv.getX(l)];
      assert.ok(Math.max(...us) - Math.min(...us) < .20, id);
      a.fromBufferAttribute(position, i);
      b.fromBufferAttribute(position, j).sub(a);
      c.fromBufferAttribute(position, l).sub(a);
      const face = b.cross(c).normalize();
      for (const vertex of [i,j,l]) {
        normal.fromBufferAttribute(directions, vertex);
        assert.ok(Math.abs(normal.length() - 1) < 1e-5 && normal.dot(face) > 0, id);
        if (uv.getY(vertex) > .213 * 8) {
          underside ||= normal.y < -.6;
          upper ||= normal.y > .9;
        }
      }
    }
    assert.ok(underside && upper, id);
    assert.ok(Math.abs(endU / .185 - Math.round(endU / .185)) < 1e-5, id);
    assert.ok(start.size, id);
    assert.deepEqual(end, start, id);
    geometry.dispose();
  }
});

test('sloped coping follows the clipped pavement edge at each grid cut', () => {
  const island = groundById.get('expression');
  const {geometry} = makeTerrain(island).children[0];
  const {index, groups, attributes:{position,uv}} = geometry;
  const coast = islandTopOutline(island).map(p => p.sub(new Vector3(island.x, 0, island.z)).setY(0));
  const edges = coast.map((p,i) => new Line3(p,coast[(i+1)%coast.length]));
  const rim = [];
  for (let k = 0; k < groups[0].count; k += 6) {
    const i = index.getX(k+1), j = index.getX(k+5);
    if (uv.getY(i) > .213 * 8.9) {
      rim.push(new Line3(new Vector3().fromBufferAttribute(position,i), new Vector3().fromBufferAttribute(position,j)));
    }
  }
  const sample = new Vector3(), xz = new Vector3(), hit = new Vector3();
  const touches = (lines, p) => lines.some(line => line.closestPointToPoint(p,true,hit).distanceTo(p) < 1e-5);
  const top = new Set(index.array.subarray(groups[1].start));
  let count = 0;
  for (const i of top) {
    sample.fromBufferAttribute(position,i);
    if (!touches(edges,xz.copy(sample).setY(0))) continue;
    assert.ok(touches(rim,sample), sample.toArray().join(','));
    count++;
  }
  assert.ok(count > coast.length);
  geometry.dispose();
});
