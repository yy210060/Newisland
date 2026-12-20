import { duckTrip } from './duck-schedule.js';
import { residentRouteTimes } from './resident-route-times.js';
import { originalResidents, residents } from './citizens.js';

import { activeTrip, checkoutAt, displayAt, departureInterval, residentDay, residentOffset, souvenirs, travelPhase, tripSchedule } from './travel-schedule.js';

export const cycle = residentDay;
const schedule = [
  [0, 'sleep', 'home'],
  [102_000, 'commute-work', 'work'],
  [154_000, 'work', 'work'],
  [294_000, 'commute-shop', 'shop'],
  [337_000, 'shop', 'shop'],
  [366_000, 'commute-hobby', 'hobby'],
  [411_000, 'hobby', 'hobby'],
  [449_000, 'commute-home', 'home']
];
const routine = new Map();
export const villageOpening = Date.UTC(2026, 10, 25, 14, 55);
const destinationsOf = person => ({ home: person.home, work: person.job.at, shop: person.shop ?? 'tower', hobby: person.hobby });

export function residentSchedule(person) {
  if (!routine.has(person.id)) {
    const minimum = [18_000, 12_000, 22_000, 8_000];
    const originalStay = [102_000, 140_000, 29_000, 38_000];
    const originalTravel = [52_000, 43_000, 45_000, 31_000];
    const travel = [...(residentRouteTimes[person.id] ?? originalTravel)];
    const stay = [...originalStay];
    for (const n of [1, 0, 3, 2]) {
      const deficit = travel.reduce((sum, time, i) => sum + Math.max(time, originalTravel[i]), 0) + stay.reduce((a,b) => a+b, 0) - cycle;
      stay[n] -= Math.max(0, Math.min(deficit, stay[n] - minimum[n]));
    }
    const spare = cycle - stay.reduce((a,b) => a+b,0) - travel.reduce((a,b) => a+b,0);
    let available = Math.max(0, spare);
    for (let i = 0; i < travel.length; i++) {
      const extra = Math.min(available, Math.max(0, originalTravel[i] - travel[i]));
      travel[i] += extra;
      available -= extra;
    }
    stay[0] += available;

    let time = 0;
    const planned = schedule.map(([, phase, target], i) => {
      const result = [time, phase, target];
      time += i % 2 ? travel[i >> 1] : stay[i >> 1];
      return result;
    });
    routine.set(person.id, { phases: planned, span: time });
  }
  return routine.get(person.id);
}

const classic = { phases: schedule, span: cycle };
function routeEpoch(index, epoch) {
  const offset = residentOffset(index);
  return epoch + Math.max(0, Math.ceil((villageOpening - epoch + offset) / cycle)) * cycle - offset;
}

const phaseLabels = {
  sleep: '在家休息', 'commute-work': '正在上班途中', work: '正在工作',
  'commute-shop': '正前往 101 商場', shop: '正在商場選購', 'commute-hobby': '正前往休閒設施',
  hobby: '正在參加島上活動', 'commute-home': '正在返家'
};
export const products = [
  { name: '飯糰與茶', price: 12 }, { name: '人權入門書', price: 22 },
  { name: '觀景台門票', price: 18 }, { name: '棉布手提袋', price: 16 }
];
export const checkoutOffset = 19_000;
const shopTimeline = [
  [0, 'enter', '走進 101 商場'], [3_700, 'browse', '挑選商品'], [10_000, 'queue', '在收銀台前排隊'],
  [15_000, 'checkout', '結帳'], [checkoutOffset, 'exit', '離開商場']
];
const villageShopLabels = { enter: '走進紅瓦村店', exit: '離開紅瓦村店' };

export function shopState(state, now) {
  if (state.phase !== 'shop') return null;
  const elapsed = Math.max(0, now - state.startsAt);
  const i = shopTimeline.findLastIndex(([start]) => elapsed >= start);
  const [start, phase, label] = shopTimeline[i];
  const end = shopTimeline[i + 1]?.[0] ?? state.endsAt - state.startsAt;
  const location = state.destination === 'village-store' ? villageShopLabels[phase] ?? label : label;
  return { phase, label: location, progress: Math.max(0, Math.min(1, (elapsed - start) / (end - start))) };
}

// The ferry and flight timetables repeat on 480 s boundaries. Residents
// with longer workdays keep their normal itinerary instead of being cut off.
function ferryTiming(index, start) {
  if (start < villageOpening) return undefined;
  const person = originalResidents[index];
  const { phases, span } = residentSchedule(person);
  if (span !== cycle) return false;
  // Rounded up from the walking graph at 2 units/s plus disembarking and getting to bed.
  return { leaveShop: phases[5][0], walkOut: 54_000, walkHome: person.home === 'villa' ? 67_000 : 80_000 };
}

// Stagger shoppers between three service positions in order of arrival.
// Assign once at the phase boundary, independent of the rendering frame.
function checkoutLane(index, epoch, start) {
  let before = 0;
  for (const [other, person] of originalResidents.entries()) {
    const { phases, span } = residentSchedule(person);
    const first = routeEpoch(other, epoch) + phases[4][0];
    if (start < first) continue;
    const elapsed = start - first;
    before += Math.floor(elapsed / span) + Number(elapsed % span !== 0 || other < index);
  }
  return before % 3;
}

export function residentPhase(resident, index, epoch, now, travelEpoch) {
  const trip = activeTrip(epoch, travelEpoch, originalResidents.length, now);
  const activation = routeEpoch(index, epoch);
  const modern = now >= activation;
  const { phases: plan, span } = modern ? residentSchedule(resident) : classic;
  const time = Math.max(0, modern ? now - activation : now - epoch + residentOffset(index));
  const position = time % span;
  const i = plan.findLastIndex(([start]) => position >= start);
  const [start, phase, place] = plan[i];
  const outing = index < originalResidents.length && Number.isFinite(travelEpoch) && now >= travelEpoch && trip?.index !== index ? duckTrip(index, epoch, now, originalResidents.length, ferryTiming) : null;
  const next = plan[i + 1]?.[0] ?? span;
  const destination = destinationsOf(resident);
  const fromKey = schedule[(i + schedule.length - 1) % schedule.length][2];
  const product = products[(index + Math.floor(time / span)) % products.length];
  return {
    ...(modern && phase === 'shop' && !resident.shop ? { checkoutLane: checkoutLane(index, epoch, now - position + start) } : {}),
    id: resident.id, phase, phaseLabel: phase === 'hobby' ? resident.interest : resident.shop && phase.endsWith('shop') ? (phase === 'shop' ? '在紅瓦村店採買' : '前往紅瓦村店') : phaseLabels[phase], destination: destination[place], from: destination[fromKey],
    startsAt: now - (position - start), endsAt: now + next - position, floor: resident.floor, room: resident.room, home: resident.home,
    job: resident.job.name, hobby: resident.interest, product: product.name, productPrice: product.price,
    ...(trip?.index === index ? travelPhase(trip, now, resident.home) : {}),
    ...(outing && outing.from >= travelEpoch ? { phase: 'duck-outing', phaseLabel: '搭小鴨船到想法廣場', destination: 'plaza', startsAt: outing.from, endsAt: outing.until, outing } : {})
  };
}

export function dueEvents(epoch, from, through, travelEpoch) {
  const events = [];
  const vacations = new Set();
  if (Number.isFinite(travelEpoch)) {
    const first = Math.max(0, Math.floor((from - travelEpoch) / departureInterval) - 1);
    const last = Math.floor((through - travelEpoch) / departureInterval);
    for (let slot = first; slot <= last; slot++) {
      const trip = tripSchedule(epoch, travelEpoch, originalResidents.length, slot);
      vacations.add(trip.index + ':' + trip.start);
      const at = trip.start + checkoutAt;
      if (at <= from || at > through) continue;
      const { name, price } = souvenirs[trip.itemKey];
      const resident = residents[trip.index].id;
      events.push({ id: `${resident}:okinawa:${slot}`, resident, kind: 'souvenir', amount: -price,
        label: `潮港紀念品 · ${name}`, place: 'souvenir-shop', at, itemKey: trip.itemKey, displayAt: trip.start + displayAt });
    }
  }
  for (const [index, resident] of residents.entries()) {
    const shift = residentOffset(index);
    const activation = routeEpoch(index, epoch);
    const options = [
      { ...classic, origin: epoch - shift, lower: from, upper: Math.min(through, activation - 1), modern: false },
      { ...residentSchedule(resident), origin: activation, lower: Math.max(from, activation - 1), upper: through, modern: true }
    ];
    for (const { phases: plan, span, origin, lower, upper, modern } of options) {
      if (upper <= lower || resident.shop && !modern) continue;
      const first = Math.max(0, Math.floor((lower - origin) / span));
      const last = Math.floor((upper - origin) / span);
      for (let step = first; step <= last; step++) {
        const product = products[(index + step) % products.length];
        const start = origin + step * span;
        if (!modern && vacations.has(index + ':' + start)) continue;
        const outing = index < originalResidents.length && Number.isFinite(travelEpoch) ?
          duckTrip(index, epoch, start + 438_000, originalResidents.length, ferryTiming) : null;
        const duck = outing && outing.from >= travelEpoch;
        const candidates = [
          ['shift', plan[3][0], resident.job.wage, `完成工作 · ${resident.job.name}`, resident.job.at],
          ['shop', plan[4][0] + checkoutOffset, -product.price, `添購 · ${product.name}`, resident.shop ?? 'tower'],
          ['hobby', modern ? plan[7][0] - 500 : 438_000, 0,
            `參與活動 · ${duck ? '搭小鴨船到想法廣場' : resident.interest}`, duck ? 'plaza' : resident.hobby]
        ];
        for (const [kind, after, amount, label, place] of candidates) {
          const at = start + after;
          if (at <= lower || at > upper || kind === 'shift' && start + plan[2][0] < epoch) continue;
          const trip = modern && activeTrip(epoch, travelEpoch, originalResidents.length, at);
          if (trip?.index === index) continue;
          const tag = modern ? 'paced:' : '';
          events.push({ id: `${resident.id}:${tag}${step}:${kind}`, resident: resident.id, kind, amount, label, place, at });
        }
      }
    }
  }
  return events.sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
}
