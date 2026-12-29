import * as THREE from 'three';
import { okinawa, groundById } from './islands.js';
import { airportGate, nahaGate } from './flight.js';
import { shopStop, shuttleStep, groundHeight } from './okinawa.js';
import { shuttleCrossing } from './shuttle-doors.js';
import { buildingAccess, placesById } from './places.js';
import { footPath, walkPosition, residencePosition } from './routes.js';
import { duckLap, duckWait } from './duck-schedule.js';

const stand = id => {
  const place = placesById.get(id);
  const island = groundById.get(place.island);
  const door = buildingAccess(place).door;
  return new THREE.Vector3(island.x + door[0], door[1], island.z + door[2]);
};

const gate = stand('airport');
const terminal = stand('naha-airport');
const shop = stand('souvenir-shop');
shop.y = groundHeight(shop.x - okinawa.x, shop.z - okinawa.z) + .10;
const doorway = shop.clone().add(new THREE.Vector3(0, 0, -.44));
const counterAisle = doorway.clone().add(new THREE.Vector3(0, 0, -1.04));
const till = counterAisle.clone().add(new THREE.Vector3(1.22, 0, -.06));
const boarding = shuttleStep(0);
const shopApron = [shuttleStep(shopStop), shuttleStep(shopStop, false, 1.30), shuttleStep(shopStop, false, 1.30, -.46)];
const disembark = [...shopApron, shop];
const browse = [shop, doorway, counterAisle, till];
const leaveShop = [shuttleStep(shopStop, true), shop, doorway, counterAisle, till];
function planeApproach(runway, gate, heading, side) {
  const door = new THREE.Vector3(runway.x + heading * 1.08, runway.y - .10, runway.z + side * .83);
  const apron = door.clone().setZ(runway.z + side * 2.55);
  return [gate, apron, door];
}
const boardAirport = planeApproach(airportGate, gate, 1, 1);
const alightAirport = planeApproach(airportGate, gate, -1, 1);
const boardShuttle = [...planeApproach(nahaGate, terminal, 1, -1).reverse(),
  new THREE.Vector3(terminal.x, 1.69, boarding.z), boarding];
const returnPlane = planeApproach(nahaGate, terminal, -1, -1);
const returnShuttle = [returnPlane.at(-1), returnPlane[1], terminal,
  shuttleStep(0, true, 1.30, -.58), shuttleStep(0, true, 1.30), shuttleStep(0, true)];
const duckCache = new Map();
const plazaPier = footPath('duck-plaza-pier', 'duck-plaza-shore');
const vehicleSeat = new THREE.Vector3();

export function outingPosition(state, now, transit, point) {
  const { from, until, dock, seat } = state.outing;
  let legs = duckCache.get(state.home);
  if (!legs) {
    legs = [footPath('tower', 'duck-campus-pier'), footPath('duck-campus-pier', state.home,true,true)];
    duckCache.set(state.home, legs);
  }
  const [out, back] = legs;
  const time = (now - dock) / 1000;
  const arrival = duckLap / 2;
  const visit = time - arrival;
  const onDuck = () => transit.rider('duck', seat, vehicleSeat);
  if (time < 0) walkPosition(out, (now - from) / (dock - from), point);
  else if (time < 5) point.copy(out.at(-1));
  else if (time < arrival) { point.copy(onDuck()); return 'duck'; }
  else if (visit < 2) point.copy(plazaPier[0]);
  else if (visit < duckWait - 2) {
    const halfWalk = (duckWait - 4) / 2;
    walkPosition(plazaPier, 1 - Math.abs(visit - duckWait / 2) / halfWalk, point);
  } else if (time < duckLap) { point.copy(onDuck()); return 'duck'; }
  else if (time < duckLap + 2) point.copy(back[0]);
  else {
    const homeWalk = dock + (duckLap + 2) * 1000;
    const finish = until - 6300;
    if (now < finish) walkPosition(back, (now - homeWalk) / (finish - homeWalk), point);
    else residencePosition(state, (now - finish) / 6300, point);
  }
  return null;
}

export function overseasPosition(state, now, transit, point) {
  const time = Math.max(0, (now - state.tripStart) / 1000);
  const mix = (a, b) => (time - a) / (b - a);
  const walk = (path, start, end, reverse = false) => walkPosition(path, reverse ? 1 - mix(start, end) : mix(start, end), point);
  const route = footPath(state.home, 'airport',true,true);
  if (time < 8) residencePosition(state, 1 - mix(0, 8), point);
  else if (time < 45) walk(route, 8, 45);
  else if (time < 50) point.copy(gate);
  else if (time < 60) walk(boardAirport, 50, 60);
  else if (time < 150) { transit.rider('plane', 0, point); return 'plane'; }
  else if (time < shuttleCrossing.board) walk(boardShuttle, 150, shuttleCrossing.board);
  else if (time < shuttleCrossing.shop) { transit.rider('shuttle', 0, point); return 'shuttle'; }
  // Clear the roadway first, then slow down inside the workshop. Let the
  // returning commuter walk past the shop before approaching that same door.
  else if (time < 199.50) walk(disembark, shuttleCrossing.shop, 199.50);
  else if (time < 235) walk(browse, 199.50, 235);
  else if (time < 245.65) point.copy(till);
  else if (time < shuttleCrossing.leaveShop) walk(leaveShop, 245.65, shuttleCrossing.leaveShop, true);
  else if (time < shuttleCrossing.airport) { transit.rider('shuttle', 0, point); return 'shuttle'; }
  else if (time < 328) walk(returnShuttle, shuttleCrossing.airport, 328, true);
  else if (time < 335) point.copy(returnPlane.at(-1));
  else if (time < 425) { transit.rider('plane', 0, point); return 'plane'; }
  else if (time < 430) walk(alightAirport, 425, 430, true);
  else if (time < 465) walk(route, 430, 465, true);
  else residencePosition(state, mix(465, 472), point);
  return null;
}
