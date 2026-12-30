import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { places } from '../src/places.js';
import { mainMapIslands } from '../src/islands.js';
import { islandMark, placeMark } from '../src/signage.js';
import { crossesPin, makeIslandLabelLayout } from '../src/map-labels.js';
import { Matrix4, Vector3 } from 'three';

const sprite = readFileSync(new URL('../src/enamel.svg', import.meta.url), 'utf8');
function decorative(mark) {
  assert.match(mark, /aria-hidden="true"/);
  assert.equal(mark.replace(/<[^>]+>/g, ''), '');
  const ref = mark.match(/href="#([^"]+)"/)?.[1];
  if (ref) assert.ok(sprite.includes('id="' + ref + '"'), ref);
}

test('map art is decorative and all shared enamel marks resolve', () => {
  for (const island of mainMapIslands) decorative(islandMark(island.id));
  for (const [id, name] of [['soochow','gate'], ['plaza','duck'], ['observatory','globe']]) {
    assert.ok(islandMark(id).includes('#enamel-' + name));
  }
  const topics = mainMapIslands.filter(({id}) => !['soochow', 'plaza', 'observatory'].includes(id));
  const artwork = topics.map(({id}) => islandMark(id));
  assert.equal(new Set(artwork).size, topics.length);
  for (const mark of artwork) {
    assert.match(mark, /class="topic-mark"/);
    assert.match(mark, /class="pin-dot"/);
  }
  for (const place of places) {
    if (!['campus', 'plaza'].includes(place.id)) decorative(placeMark(place));
  }
  for (const id of ['bridge', 'promo', 'west-bay', 'red-tile-village']) decorative(placeMark({id}));
  decorative(placeMark({range:true}));
  assert.equal(placeMark({id:'unknown'}), '');
});

test('signed places take priority over bridges in both languages, without remeasuring on drag', () => {
  for (const english of [false, true]) {
    const view = {
      parentElement:{querySelectorAll:()=>[]},
      getBoundingClientRect:()=>({width:320,height:440,left:0,top:0})
    };
    const layout = makeIslandLabelLayout(view, [], english);
    const camera = {matrixWorldInverse:new Matrix4(), projectionMatrix:new Matrix4()};
    let reads=0;
    function pin(bridge) {
      return {userData:{}, visible:true, position:new Vector3(), center:{x:.5,y:.5},
        element:{style:{}, classList:{contains:key=>bridge && key==='bridge-pin'},
          getBoundingClientRect(){ reads++; return {width:100,height:24}; }}};
    }
    const building=pin(false), bridge=pin(true);
    const labels=[bridge,building];
    layout.position(camera, labels, 3, true);
    assert.equal(building.element.style.top, '0px');
    assert.ok(Math.abs(parseFloat(bridge.element.style.top))>=27);
    layout.position(camera, labels, 3, false);
    assert.equal(reads, 2);
  }
});

test('leaders stop crossing pin text but keep diagonal gaps free', () => {
  const box = {x:20, y:20, w:80, h:20};
  assert.ok(crossesPin(box, 5, 30, 110, 0));
  assert.ok(crossesPin(box, 70, 82, 0, -75));
  assert.ok(crossesPin(box, 0, 0, 40, 25));
  assert.ok(crossesPin(box, 125, 43, -40, -12));
  assert.ok(crossesPin(box, 40, 81, 0, -40)); // one pixel from the lower lip
  assert.equal(crossesPin(box, 0, 30, 30, -30), false);
  assert.equal(crossesPin(box, 5, 30, 10, 0), false);
  assert.equal(crossesPin(box, 125, 45, -90, 0), false);
});
