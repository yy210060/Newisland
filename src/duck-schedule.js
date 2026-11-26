import { residentDay, residentOffset } from './travel-schedule.js';

export const duckWait = 8;
export const duckLeg = 28;
export const duckLap = 2 * (duckWait + duckLeg);
const departAfterCheckout = 356_000;
const earliestBoard = 17_000;
const lastHomeWalk = 22_000;

function possibleTrip(index, epoch, day) {
  if (index % 3 !== 2) return null;
  const start = epoch + day * residentDay - residentOffset(index);
  const from = start + departAfterCheckout;
  const until = start + residentDay;
  const dock = epoch + Math.ceil((from + earliestBoard - epoch) / (duckLap * 1000)) * duckLap * 1000;
  if (dock + duckLap * 1000 + lastHomeWalk > until) return null;
  return { start, from, until, dock, index };
}

export function duckTrip(index, epoch, now, size) {
  const day = Math.floor((now - epoch + residentOffset(index)) / residentDay);
  const trip = possibleTrip(index, epoch, day);
  if (!trip || now < trip.from) return null;
  let seat = 0;
  for (let other = 0; other < index && other < size; other++) {
    const otherDay = Math.floor((trip.dock - epoch + residentOffset(other)) / residentDay);
    if (possibleTrip(other, epoch, otherDay)?.dock === trip.dock) seat++;
  }
  return seat < 4 ? { ...trip, seat } : null;
}
