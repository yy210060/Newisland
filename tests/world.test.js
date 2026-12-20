import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { groundById, islands, islandById, links, memorialIsland, okinawa } from '../src/islands.js';
import { content, tour } from '../src/content.js';
import { buildingAccess, places, placesById } from '../src/places.js';
import { residents, representatives, animals } from '../src/citizens.js';
import { footPath, residencePath, residenceSleepPosition, walkwayOpen, walkPosition } from '../src/routes.js';
import { stations } from '../src/rail-data.js';
import { facilityCases, facilityQuestions, transportLabels } from '../src/facility-questions.js';
import { railPoint, trainState } from '../src/transport.js';
import { bikeCornerSpeed, bikeProfile, bikeTopSpeed, requiredCommute } from '../src/commute.js';
import { residentSchedule } from '../src/life-data.js';
import { residentRouteTimes } from '../src/resident-route-times.js';
import { historicalNews } from '../src/historical-news.js';
import { satellitesByIsland } from '../src/satellite-buildings.js';
import { mapOffset, mapTarget, overviewFrame } from '../src/map-view.js';
import { airportSeatPlot } from '../src/streetscape-plan.js';
import { layoutConstraints, publicPlotFits } from '../src/district-layout.js';
import { okinawaRoadClearings, okinawaRunway, roadFacing, roadPosition } from '../src/okinawa.js';
import { buildVillagePlace } from '../src/village-art.js';
import { buildInterior } from '../src/interior-art.js';
import { villageHomeOpening, villageHomes, villageRoom } from '../src/village-layout.js';
import { bridgePath } from '../src/bridges.js';
import { flightPosition } from '../src/flight.js';
import { shore } from '../src/terrain.js';
import { textArticle } from '../src/text-content.js';
import { classifyLink } from '../scripts/check-editorial-links.mjs';

test('each island has a unique deep link, four entries and valid bridges', () => {
  assert.equal(islands.length, 12);
  assert.equal(islandById.size, 12);
  for (const island of islands) {
    assert.equal(content[island.id].nodes.length, 4);
    if (island.id !== 'soochow') {
      assert.ok(content[island.id].nodes[0][4]);
      assert.match(content[island.id].nodes[0][3][1], /^https:\/\//);
    }
  }
  for (const [a, b] of links) assert.ok(islandById.has(a) && islandById.has(b));
  assert.equal(representatives.length, 27);
  assert.equal(residents.length, 50);
  assert.ok(animals.some(animal => animal.kind === 'cat') && animals.some(animal => animal.kind === 'dog'));
});

test('the guide starts at campus and visits all eleven topics by connected bridges', () => {
  assert.equal(tour[0], 'soochow');
  assert.equal(tour.length, 12);
  assert.deepEqual(tour.slice(3, 6), ['justice', memorialIsland.id, 'expression']);
  assert.deepEqual(new Set(tour.slice(1)), new Set(islands.filter(island => island.id !== 'soochow').map(island => island.id)));
  for (let i = 1; i < tour.length; i++) {
    const [from, to] = [tour[i - 1], tour[i]];
    assert.ok(links.some(([a, b]) => (a === from && b === to) || (a === to && b === from)), `${from} to ${to}`);
  }
});

test('the memorial stays outside the railway, flight and simulated resident routes', () => {
  const { id, x, z, radius, seed, along } = memorialIsland;
  const clear = (point, margin) => {
    const dx = point.x - x, dz = (point.z - z) / along;
    return Math.hypot(dx, dz) - shore(Math.atan2(dz, dx), radius, seed) > margin;
  };
  for (let i = 0; i <= 1200; i++) {
    assert.ok(clear(railPoint(i / 1200), 4));
    const point = new Vector3();
    flightPosition(i / 1200, false, point, new Vector3());
    assert.ok(clear(point, 70));
  }
  for (const point of [...bridgePath('justice', id), ...bridgePath(id, 'expression')]) {
    assert.ok(Array.from({ length: 360 }, (_, i) => railPoint(i / 360))
      .every(rail => Math.hypot(rail.x - point.x, rail.z - point.z) > 6));
  }
  assert.ok([...residents, ...animals].every(person => person.island !== id));
  assert.deepEqual(representatives.filter(person => person.island === id).map(person => person.staticExhibit), [true]);
});

test('selected facilities have keyboard-selectable questions or sourced cases, with bridges and issue islands exempt', () => {
  const locations = new Set([...places.map(place => place.id), 'promo',
    ...stations.map(station => 'station-' + station.island), ...Object.keys(transportLabels)]);
  const html = textArticle();
  const questions = [...html.matchAll(/data-rights-question="([^"]+)"><p tabindex="0" data-text-block>/g)].map(([, id]) => id);
  assert.deepEqual(questions.sort(), Object.keys(facilityQuestions).sort());
  assert.equal(new Set(questions.map(id => facilityQuestions[id][0])).size, questions.length);
  for (const id of questions) {
    const [question, topics] = facilityQuestions[id];
    assert.ok(locations.has(id) && id !== 'campus', id);
    assert.match(question, /？/);
    assert.ok(topics.every(topic => islandById.has(topic)), id);
  }
  const cases = [...html.matchAll(/data-rights-case="([^"]+)">\s*<p tabindex="0" data-text-block>/g)].map(([, id]) => id);
  assert.deepEqual(cases.sort(), ['ferry', 'naha-airport', 'rail', 'shuttle']);
  for (const id of cases) {
    const study = facilityCases[id];
    const card = html.split(`data-rights-case="${id}"`)[1].split('</div>')[0];
    assert.ok(!questions.includes(id) && locations.has(id));
    assert.match(study.context, /\d{4} 年/);
    assert.match(card, /<p tabindex="0" data-text-block>[^<]+<\/p>/);
    for (const [, url] of study.sources) {
      assert.match(url, /^https:\/\//);
      assert.ok(card.includes(url.replaceAll('&', '&amp;')), id);
    }
  }
  const chapters = html.slice(html.indexOf('<section id="text-' + tour[0]), html.indexOf('<section id="text-people"'));
  const bridges = html.slice(html.indexOf('<section id="text-bridges"'), html.indexOf('<section id="text-transport"'));
  assert.doesNotMatch(chapters + bridges, /data-rights-(?:question|case)/);
  assert.match(bridges, /造型參考/);
});

test('the text edition mirrors the tour and labels archival provenance once', () => {
  const html = textArticle();
  const chapters = [...html.matchAll(/<section id="text-([^"]+)"/g)].slice(0, tour.length).map(([, id]) => id);
  assert.deepEqual(chapters, tour);
  assert.equal(html.split('竹富島傳統聚落的文化資產資料').length, 2);
  assert.match(html, /本島取材自白色恐怖景美紀念園區，非實景重現。/);
  const exhibit = html.slice(html.indexOf('id="text-' + memorialIsland.id), html.indexOf('id="text-expression"'));
  assert.ok(exhibit.includes('略過本展') && exhibit.includes('第 60/147 號決議'));
  for (const text of ['1947–1996', '1995.04.07', '1996.01.11', '白色跫音', '限於原平台瀏覽', '蘇貞昌', '陳俐甫']) {
    assert.ok(exhibit.includes(text), text);
  }
  assert.match(exhibit, /href="tel:1925"/);
  assert.doesNotMatch(exhibit, /[0-9,]+\s*(?:萬人|人死亡|人遇難)/);
  assert.equal(classifyLink(403), '可能被擋／限流');
  assert.equal(classifyLink(404), '確認失效');
});

test('work, shopping, homes and each recreation site are connected by a walkable route', () => {
  for (const person of residents) {
    const shop = person.shop ?? 'tower';
    for (const [from, to] of [[person.home, person.job.at], [person.job.at, shop], [shop, person.hobby], [person.hobby, person.home]]) {
      const path = footPath(from, to);
      assert.ok(path.length > 0, `${from} to ${to}`);
      assert.ok(walkPosition(path, .46).toArray().every(Number.isFinite));
    }
    const path = residencePath(person.floor, person.home, person.room);
    const [door, lobby, , liftStart, liftEnd] = path;
    const room = path.at(-1);
    assert.ok(door.distanceTo(lobby) > 0);
    if (person.shop) {
      assert.ok(path.every(point => point.y === door.y));
      assert.ok(room.distanceTo(lobby) > .5);
    } else {
      assert.equal(liftStart.x, liftEnd.x);
      assert.equal(liftStart.z, liftEnd.z);
      assert.ok(room.distanceTo(liftEnd) > .5);
      assert.ok(liftEnd.y >= liftStart.y);
    }
  }
  assert.ok(places.length >= 15);
});

test('rail stops at each of nine distinct stations with separate tracks', () => {
  assert.equal(new Set(stations.map(station => station.island)).size, 9);
  assert.ok(!stations.some(station => station.island === 'environment'));
  for (const station of stations) {
    const start = trainState(station.arrival);
    const moving = trainState(station.arrival + 8);
    assert.equal(start.station.name, station.name);
    assert.equal(start.stopped, true);
    assert.equal(moving.stopped, false);
    assert.ok(railPoint(start.turn).distanceTo(railPoint(moving.turn)) > 0);
    assert.ok(railPoint(start.turn).distanceTo(railPoint(start.turn + 1)) < .001);
  }
});

test('each landmark, facility and surviving station exposes a reference', async () => {
  const { landmarks, facilityReferences } = await import('../src/building-references.js');
  for (const source of [
    ...islands.map(island => landmarks[island.id]),
    ...places.map(place => facilityReferences[place.id]),
    ...stations.map(station => station.reference)
  ]) {
    assert.ok(source[0] && source[2]);
    assert.match(source[1], /^https:\/\//);
  }
});

test('the removed station lies inside a through segment without a stop', () => {
  const before = stations.find(station => station.island === 'indigenous');
  const elapsed = before.arrival + 3.5 + (.278 - before.turn) / (.348 - before.turn) * 26;
  const passing = trainState(elapsed);
  assert.equal(passing.stopped, false);
  assert.ok(Math.abs(passing.turn - .278) < .00001);
  assert.equal(passing.next.island, 'labor');
});

test('riding profiles meet both speed caps and browser routes fit their ledger schedules', () => {
  for (const person of residents) {
    const shop = person.shop ?? 'tower';
    const routes = [[person.home, person.job.at], [person.job.at, shop], [shop, person.hobby], [person.hobby, person.home]];
    const narrow = Boolean(person.shop);
    const { phases, span } = residentSchedule(person);
    for (const [i, [from, to]] of routes.entries()) {
      const profile = bikeProfile(footPath(from, to), narrow);
      for (const segment of profile.segments) {
        const cap = narrow ? bikeCornerSpeed : bikeTopSpeed;
        assert.ok(segment.speed <= cap + 1e-7);
        assert.ok(segment.speed + segment.acceleration * (segment.end - segment.time) <= cap + 1e-7);
      }
      const time = requiredCommute(from, to, i === 0 || i === 3, narrow);
      assert.equal(time, residentRouteTimes[person.id][i]);
      assert.ok((phases[i * 2 + 2]?.[0] ?? span) - phases[i * 2 + 1][0] >= time);
    }
  }
});

test('all subject islands and eligible floors include their new content', () => {
  assert.deepEqual(Object.keys(historicalNews).sort(), islands.slice(1).map(island => island.id).sort());
  assert.equal(new Set(Object.values(satellitesByIsland).flat().map(([name]) => name)).size, 44);
  const interiors = places.filter(place => place.interior);
  assert.equal(interiors.length, 23);
  assert.equal(interiors.reduce((count, place) => count + (place.floors ?? 1), 0), 31);
  assert.equal(new Set(residents.map(person => [person.home, person.floor, person.room].join(':'))).size, 50);
});

test('the overview fits into the screen area beside the in-map index', () => {
  const backward = mapOffset.clone().normalize();
  const horizontal = new Vector3(backward.z, 0, -backward.x).normalize();
  const up = new Vector3().crossVectors(backward, horizontal);
  const points = [[-100, -50], [-100, 50], [100, -50], [100, 50]]
    .map(([x, y]) => mapTarget.clone().addScaledVector(horizontal, x).addScaledVector(up, y));
  const view = { width: 1024, height: 650, top: 140, bottom: 60, right: 330 };
  const { centerX, centerY, half } = overviewFrame(points, backward, view);
  const worldPerPixel = 2 * half / view.height;
  for (const point of points) {
    const relative = point.clone().sub(mapTarget);
    const x = (relative.dot(horizontal) - centerX) / worldPerPixel + view.width / 2;
    const y = (centerY - relative.dot(up)) / worldPerPixel + view.height / 2;
    assert.ok(x >= 10 && x <= view.width - view.right - 10);
    assert.ok(y >= view.top - .001 && y <= view.height - view.bottom + .001);
  }
});

test('the airport seat clears passenger walkways, the ring road and runway', () => {
  const { local: [x, z], size: [width, depth] } = airportSeatPlot;
  const clearance = layoutConstraints(okinawa);
  clearance.boxes.push(...okinawaRoadClearings().map(({ local, size }) => [...local, ...size]));
  assert.ok(publicPlotFits(okinawa, [x, z, width, depth], clearance));
  assert.ok(walkwayOpen(okinawa, x, z, Math.hypot(width, depth) / 2));
  assert.equal(x, placesById.get('naha-airport').local[0]);
  assert.ok(z - depth / 2 > okinawaRunway.z + okinawaRunway.width / 2);
  assert.ok(Math.cos(airportSeatPlot.facing) > .98);
});

test('village residents can walk through real entrances and finish beside their own beds', () => {
  const { floor, width, height } = villageHomeOpening;
  for (const home of villageHomes) {
    const [x, z] = home.local;
    const front = z + home.size[1] / 2;
    const parts = [];
    buildVillagePlace({ part: (...part) => parts.push(part), lamp() {} }, home);
    for (const [shape, px, py, pz, w, h, d] of parts) {
      if (shape !== 'box' || pz + d / 2 < front - .12 || pz - d / 2 > front + .20 ||
          py - h / 2 >= floor + height - .001 || py + h / 2 <= floor + .05) continue;
      assert.ok(Math.abs(px - x) - w / 2 >= width / 2 - .001, home.name + ' obstructed its entrance');
    }
    const furniture = [];
    buildInterior({ part: (...part) => furniture.push(part), lamp() {} }, home, floor, 0, [], () => {});
    const island = groundById.get(home.island);
    const access = buildingAccess(home);
    for (const person of residents.filter(resident => resident.home === home.id)) {
      const { floor: level, room } = person;
      const layout = villageRoom(home, room);
      const approach = footPath(person.job.at, home.id).at(-2);
      const path = residencePath(level, home.id, room);
      const bed = residenceSleepPosition(level, home.id, room, new Vector3());
      assert.ok(Math.abs(approach.x - path[0].x) < 1e-6);
      assert.ok(approach.z > path[0].z && path[0].z > front + island.z && path[1].z < front + island.z);
      assert.equal(path[0].y, access.door[1]);
      assert.equal(path[1].z, path[2].z);
      assert.ok(path.at(-1).z >= z + island.z + layout.z + layout.bedDepth / 2 + .37);
      assert.ok(bed.z < path.at(-1).z && bed.y > path.at(-1).y);
      for (let i = 0; i <= 36; i++) {
        const point = walkPosition(path, i / 36);
        const px = point.x - island.x - x, pz = point.z - island.z - z;
        for (const [, fx, fy, fz, w, h, d] of furniture) {
          if (fy + h / 2 <= floor + .11 || fy - h / 2 >= floor + 1.2) continue;
          const dx = Math.max(0, Math.abs(px - fx) - w / 2);
          const dz = Math.max(0, Math.abs(pz - fz) - d / 2);
          assert.ok(Math.hypot(dx, dz) >= .31, home.name + ' has furniture in room ' + room + ' approach');
        }
      }
    }
  }
});

test('the Dark Magician display faces the nearest point on the ring road', () => {
  const x = 18, z = -10;
  const samples = Array.from({ length: 360 }, (_, i) => roadPosition(i / 360));
  const towardRoad = samples.reduce((best, point) =>
    (point.x - x) ** 2 + (point.z - z) ** 2 < (best.x - x) ** 2 + (best.z - z) ** 2 ? point : best);
  const facing = roadFacing(x, z);
  assert.ok(Math.cos(facing - Math.atan2(towardRoad.x - x, towardRoad.z - z)) > .999);
});
