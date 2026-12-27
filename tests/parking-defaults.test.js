import assert from 'node:assert/strict';
import test from 'node:test';
import { Group } from 'three';
import { residents } from '../src/citizens.js';
import { eligible } from '../src/garage.js';
import { residentSchedule } from '../src/life-data.js';
import { createParking } from '../src/parking.js';
import { commuterBike } from '../src/trips.js';

test('resetting a personal motorcycle restores each resident’s original choice without selling it', () => {
  const epoch = Date.UTC(2026, 11, 22);
  let shared = 0, walking = 0;
  for (const person of residents.filter(eligible)) {
    const { phases, span } = residentSchedule(person);
    const departure = epoch + phases[1][0];
    const normal = commuterBike(person, false);
    if (normal) shared++;
    else walking++;
    const parking = createParking(new Group());
    const trip = (garage, when = departure, wet = false) =>
      parking.visit(person, { phase: 'commute-work', startsAt: when, garage }, epoch, undefined, wet).item;
    const owned = ['sport'];
    const selected = {owned, selected: 'sport', changedAt: departure - 4};
    assert.equal(trip(selected)?.id, 'sport');
    const reset = {owned, selected: null, changedAt: departure + 1,
      changes: [{at: departure + 1, previous: 'sport'}]};
    // No swap en route, even after the resident data is refreshed.
    assert.equal(trip(reset)?.id, 'sport');
    assert.equal(trip(reset, departure + span)?.id, normal?.id);
    const reselected = { ...selected, changedAt: departure + span + 8,
      changes: [...reset.changes, {at: departure + span + 8, previous: null}] };
    assert.equal(trip(reselected, departure + span)?.id, normal?.id);
    assert.equal(trip(reselected, departure + span * 2)?.id, 'sport');
    assert.equal(trip(reset, departure + span * 3, true), null);
    assert.deepEqual(owned, ['sport']);
  }
  assert.deepEqual([shared,walking], [9,4]);
});
