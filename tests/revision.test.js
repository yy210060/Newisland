import assert from 'node:assert/strict';
import test from 'node:test';
import { surfaceMode } from '../src/trips.js';

test('residents choose suitable surface transport for each leg', () => {
  assert.equal(surfaceMode({ distance: 10 }), 'ground');
  assert.equal(surfaceMode({ distance: 28 }), 'bike');
  assert.equal(surfaceMode({ distance: 28, usesWheelchair: true }), 'ground');
  assert.equal(surfaceMode({ distance: 28, wet: true }), 'ground');
  assert.equal(surfaceMode({ distance: 28, wet: true, rainGear: 'coat' }), 'bike');
});

test('rail keeps its corridor clear of all outer mountain shorelines', async () => {
  const { ranges } = await import('../src/islands.js');
  const { shore } = await import('../src/terrain.js');
  const { railPoint, tunnel } = await import('../src/rail-geometry.js');
  for (let i = 0; i < 1440; i++) {
    const p = railPoint(i / 1440);
    for (const mountain of ranges) {
      const dx = p.x - mountain.x, dz = (p.z - mountain.z) / mountain.along;
      assert.ok(Math.hypot(dx, dz) > 1.01 * shore(Math.atan2(dz, dx), mountain.radius, mountain.seed) + 2.8);
    }
  }
  assert.ok(tunnel.halfWidth > 1.25 / 2 + .4 && tunnel.spring > 1);
});

test('resident rail movement includes waiting, boarding and walking after disembarking', async () => {
  const { railItinerary, railPosition } = await import('../src/routes.js');
  const { railPoint } = await import('../src/rail-geometry.js');
  const { residentPhase } = await import('../src/life-data.js');
  const { residents } = await import('../src/citizens.js');
  const resident = residents[29];
  const commute = residentPhase(resident, 29, 0, 290_000);
  assert.equal(commute.phase, 'commute-shop');
  assert.equal(railItinerary(commute, 0), null, 'too little time for the station transfer');
  const epoch = Date.UTC(2026, 11, 1);
  const home = residentPhase(residents[5], 5, epoch, epoch + 2690000);
  assert.equal(home.phase, 'commute-home');
  const trip = railItinerary(home, epoch, 0, 7);
  assert.ok(trip);
  assert.ok(trip.finish <= home.endsAt - 7000);
  const { pathDistance } = await import('../src/routes.js');
  for (const leg of [trip.out, trip.back]) assert.ok(pathDistance(leg.path) / leg.seconds <= 2.401);
  const train = railPoint(trip.out.station.turn);
  assert.equal(railPosition(trip, trip.board, train, train.clone()).onboard, true);
  assert.equal(railPosition(trip, trip.disembark + 500, train, train.clone()).onboard, true);
  assert.equal(railPosition(trip, trip.disembark + 1001, train, train.clone()).onboard, false);
  assert.ok(trip.finish > trip.disembark);
});

test('all new daily facilities are connected and housing is divided into two sets of 15 rooms', async () => {
  const { footPath, residencePath } = await import('../src/routes.js');
  const { residents } = await import('../src/citizens.js');
  const { groundById } = await import('../src/islands.js');
  for (const id of ['beach', 'harbor', 'office', 'villa-east']) assert.ok(footPath('campus', id).length > 2, id);
  for (const home of ['villa', 'villa-east']) {
    const occupants = residents.filter(person => person.home === home);
    assert.equal(occupants.length, 15);
    assert.equal(new Set(occupants.map(({ floor, room }) => residencePath(floor, home, room).at(-1).toArray().join(','))).size, 15);
  }
  assert.ok(groundById.has('beach-island') && groundById.has('harbor-island'));
});


test('shore activities use distinct water paths and return to dry land', async () => {
  const { dailyPosition } = await import('../src/daily-activity.js');
  const { Vector3 } = await import('three');
  const position = new Vector3();
  const activity = { phase: 'hobby', destination: 'beach', startsAt: 0, endsAt: 1000 };
  assert.equal(dailyPosition({ ...activity, hobby: '游泳' }, 0, 500, {}, 1, position), 'swim');
  assert.ok(position.y < 0);
  const swimmer = position.clone();
  assert.equal(dailyPosition({ ...activity, hobby: '划小艇' }, 0, 500, {}, 1, position), 'row');
  assert.ok(position.distanceTo(swimmer) > 2);
  assert.equal(dailyPosition({ ...activity, hobby: '划小艇' }, 0, 1000, {}, 1, position), 'ground');
  assert.ok(position.y > 1);
});

test('the display island has no foot access and keeps away from the railway', async () => {
  const { promoIsland } = await import('../src/promo-screen.js');
  const { footPath } = await import('../src/routes.js');
  const { railPoint } = await import('../src/rail-geometry.js');
  assert.deepEqual(footPath('campus', promoIsland.id), []);
  for (let i = 0; i < 720; i++) {
    const point = railPoint(i / 720);
    assert.ok(Math.hypot(point.x - promoIsland.x, point.z - promoIsland.z) > promoIsland.radius + 3);
  }
});

test('service vehicles stay on stable ground and meet their next phase without jumping', async () => {
  const { serviceState } = await import('../src/service-clock.js');
  const { enginePosition, officerPosition, fireCourse } = await import('../src/service-routes.js');
  const { makeTerrain } = await import('../src/terrain.js');
  const { Raycaster, Vector3 } = await import('three');
  const { civicIslandId, groundById } = await import('../src/islands.js');
  const island = groundById.get(civicIslandId);
  const land = makeTerrain(island);
  land.updateMatrixWorld(true);
  const ray = new Raycaster();
  for (const [x, y, z] of fireCourse) {
    ray.set(new Vector3(island.x + x, 10, island.z + z), new Vector3(0, -1, 0));
    const surface = ray.intersectObject(land, true)[0]?.point.y;
    assert.ok(surface > 1.35 && Math.abs(surface - y) < .28, `vehicle road at ${x} / ${z}`);
  }
  const point = new Vector3(), previous = new Vector3(), heading = new Vector3();
  for (const [id, position, boundaries] of [['police', officerPosition, [12, 34, 43, 57, 70]], ['fire', enginePosition, [18, 30, 48, 79]]]) {
    for (const boundary of boundaries) {
      const t = boundary * 1000 - (id === 'fire' ? 11000 : 7000);
      position(serviceState(id, 0, t - 1), t - 1, previous, heading);
      position(serviceState(id, 0, t), t, point, heading);
      assert.ok(previous.distanceTo(point) < .01, `${id} at ${boundary}s`);
    }
  }
});
