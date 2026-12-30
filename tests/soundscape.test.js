import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import test from 'node:test';
import { setImmediate as nextTurn } from 'node:timers/promises';
import { groundById, memorialIsland, ranges } from '../src/islands.js';
import { listenAt, natureBus } from '../src/soundscape.js';

const campus = groundById.get('soochow');
const beach = groundById.get('beach-island');
const shore = {x:beach.x + beach.radius - 2, z:beach.z, scale:4};
const street = {x:campus.x, z:campus.z, scale:4};

test('the atlas has gentle, centred surf while streets, mountains and beaches have distinct sound', () => {
  const atlas = listenAt({...shore, scale:1});
  const seaside = listenAt(shore);
  const inland = listenAt(street);
  const forest = listenAt({...ranges[0], scale:4});
  assert.ok(atlas.surf[0] > 0 && atlas.surf[0] < seaside.surf[0]);
  assert.equal(atlas.surf[1], 0);
  assert.equal(atlas.canopy[0] + atlas.rain[0], 0);
  assert.ok(inland.surf[0] < seaside.surf[0]);
  assert.ok(forest.canopy[0] > inland.canopy[0] && inland.canopy[0] > seaside.canopy[0]);
  assert.ok(listenAt({...street, wind:18}).canopy[0] > inland.canopy[0]);
});

test('turning around reverses the shore and trees without changing their volume', () => {
  const forwards = listenAt(shore);
  const reverse = listenAt({...shore, rightX:-1});
  const facingSea = listenAt({...shore, rightX:0, rightZ:1});
  assert.ok(forwards.surf[1] > 0 && forwards.canopy[1] < 0);
  for (const layer of ['surf','canopy']) {
    assert.equal(forwards[layer][0], reverse[layer][0]);
    assert.equal(forwards[layer][1], -reverse[layer][1]);
    assert.equal(Math.abs(facingSea[layer][1]), 0);
  }
});

test('rain blends in, rooms filter the outdoors, and night and the billboard lower all layers', () => {
  const dry = listenAt(street);
  const drizzle = {...street, rain:.5};
  const wet = listenAt(drizzle);
  const storm = listenAt({...street, rain:1});
  assert.ok(storm.rain[0] > wet.rain[0] && wet.rain[0] > dry.rain[0]);
  assert.ok(wet.surf[0] < dry.surf[0] && wet.canopy[0] < dry.canopy[0]);
  assert.ok(listenAt({...drizzle, inside:true}).frequency < wet.frequency);
  for (const setting of ['inside','night','screen']) {
    const quiet = listenAt({...drizzle, [setting]:true});
    for (const layer of ['surf','canopy','rain']) {
      assert.ok(quiet[layer][0] > 0 && quiet[layer][0] < wet[layer][0], setting+' '+layer);
    }
  }
  assert.equal(listenAt({...memorialIsland, scale:4, rain:1}), null);
  assert.equal(listenAt({...memorialIsland, z:memorialIsland.z + memorialIsland.radius + 1}), null);
});

function audioHarness(t, decodeAudioData) {
  const requests = [], sources = [];
  t.mock.method(globalThis, 'fetch', async url => {
    requests.push(new URL(url).pathname.split('/').pop());
    return {ok:true, arrayBuffer:async () => new ArrayBuffer(1)};
  });
  const param = () => ({cancelScheduledValues(){}, setValueAtTime(){}, setTargetAtTime(){}});
  const context = {
    currentTime:27, decodeAudioData,
    createBiquadFilter:() => ({connect(){}, Q:{}, frequency:param()}),
    createGain:() => ({connect(){}, gain:param()}),
    createStereoPanner:() => ({connect(){}, pan:param()}),
    createBufferSource() {
      const source = {connect(){}, start:t.mock.fn(), stop:t.mock.fn(), disconnect:t.mock.fn()};
      sources.push(source);
      return source;
    }
  };
  const failure = t.mock.fn();
  const update = natureBus(context, {}, failure);
  return {requests, sources, context, failure, update};
}

test('mute during decoding cannot restart sound, and later playback reuses the decoded loop', async t => {
  const pending = Promise.withResolvers();
  const {requests, sources, failure, update} = audioHarness(t, () => pending.promise);
  update(null, true);
  assert.deepEqual(requests, []);
  update(campus);
  update(campus);
  await nextTurn();
  assert.deepEqual(requests, ['surf.mp3']);
  update(null, true);
  pending.resolve({duration:19});
  await nextTurn();
  assert.equal(sources.length, 0);
  update(campus);
  assert.equal(sources[0].loop, true);
  assert.equal(sources[0].start.mock.callCount(), 1);
  update(null, true);
  assert.equal(sources[0].stop.mock.callCount(), 1);
  assert.equal(sources[0].disconnect.mock.callCount(), 1);
  update(campus);
  assert.equal(sources.length, 2);
  assert.equal(sources[1].buffer, sources[0].buffer);
  assert.deepEqual(requests, ['surf.mp3']);
  assert.equal(failure.mock.callCount(), 0);
  update(null, true);
});

test('only audible layers load, and entering the memorial stops every loop', async t => {
  const {requests, sources, context, update} = audioHarness(t, async () => ({duration:18}));
  update(street);
  await nextTurn();
  assert.deepEqual(requests, ['surf.mp3','canopy.mp3']);
  context.currentTime++;
  update({...street, rain:.5});
  await nextTurn();
  assert.equal(requests[2], 'rain.mp3');
  assert.equal(sources.length, 3);
  // A final camera change can occur within one frame on a paused map.
  context.currentTime += .01;
  update(memorialIsland);
  for (const source of sources) assert.equal(source.stop.mock.callCount(), 1);
  const sizes = requests.map(name => statSync(new URL('../src/ambience/'+name, import.meta.url)).size);
  assert.ok(sizes.every(size => size > 0) && sizes.reduce((a,b) => a+b) < 500 * 1024);
});

test('a failed track waits for a new listening session before retrying', async t => {
  let offline = true;
  const {requests, sources, failure, update} = audioHarness(t, async () => {
    if (offline) throw new Error('offline');
    return {duration:17};
  });
  update(campus);
  await nextTurn();
  offline = false;
  update(campus);
  update(campus);
  await nextTurn();
  assert.equal(failure.mock.callCount(), 1);
  assert.deepEqual(requests, ['surf.mp3']);
  update(null,true);
  update(campus);
  await nextTurn();
  assert.deepEqual(requests, ['surf.mp3','surf.mp3']);
  assert.equal(sources.length, 1);
  update(null,true);
});
