import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { EquirectangularReflectionMapping, LinearFilter, MeshStandardMaterial } from 'three';
import { focusArtLight, reflectMaterial, setArtLight } from '../src/art-light.js';
import { groundById } from '../src/islands.js';

// RGBA bytes from the previous per-pixel renderer. A deliberate skyline,
// lighting or site-layout edit should be reviewed before updating these.
const reference = {
  'seascape-day': 'c0d6d28d5345997b4f801127758ab891aae564281ec804a54de4ad369137d8db',
  'seascape-night': 'cd3265bd1550675d124bf2a443463a929fdd6b6a6784ad95e8de14e31a950202',
  'soochow-day': '577ab163c938bd4186df5789035201a7c14d8155d695e77b0089c14739ccc89f',
  'soochow-night': '5f0bdceb2e629d3b648b1663ffdca744dc13abe5edef39e4d9547439a354902f',
  'mall-island-day': '01e7b71b6fb1e987d0b814d4fbcf21403d8fb68e067249d16849ee259ada6652',
  'mall-island-night': '7e396799bd82c21a7c4b7346aa50da8aea34ec3859885bbf769068089a300dff',
  'care-island-day': '7169a9d6cd8f5cc378e42de98bed11f422c1cbaafb56966e208a62559986f1ad',
  'care-island-night': '00996cd08d74705cddbc6f40b70a3362b0e400b756781a457bfa83cb5d64f086',
  'okinawa-day': '715d55dd6ae52bec43abdf60496d34f1b18cd5ea4788ea15921b70baa331eebf',
  'okinawa-night': 'b3c5930e9dd29372475d3e14f11259d614dc1ec7e40157abe1f4b55da0bb4aeb',
};

test('all ten reflection maps retain the original skyline, water, lighting and cache identity', () => {
  const glass = reflectMaterial(new MeshStandardMaterial(), 1.23);
  const metal = reflectMaterial(new MeshStandardMaterial(), .48);
  const seen = new Map();
  // Begin at night on campus so that the night seascape is lazily built
  // while rendering a district. Visit the same maps again in reverse.
  const views = ['soochow', 'mall-island', 'care-island', 'okinawa', 'seascape'];
  for (const id of [...views, ...views.toReversed()]) {
    focusArtLight(groundById.get(id), id !== 'seascape');
    for (const night of [true, false]) {
      setArtLight(night);
      const key = id + (night ? '-night' : '-day');
      const map = glass.envMap;
      assert.equal(map, metal.envMap);
      assert.equal(map.mapping, EquirectangularReflectionMapping);
      assert.equal(map.minFilter, LinearFilter);
      assert.equal(map.magFilter, LinearFilter);
      assert.equal(glass.envMapIntensity, 1.23 * (night ? .62 : 1));
      assert.deepEqual([map.image.width, map.image.height], [192, 96]);
      assert.equal(createHash('sha256').update(map.image.data).digest('hex'), reference[key], key);
      if (seen.has(key)) assert.equal(map, seen.get(key));
      seen.set(key, map);
    }
  }
  assert.equal(new Set([...seen.values()].map(map => map.image.data.buffer)).size, 10);
  focusArtLight(undefined, false);
});
