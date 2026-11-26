export const residentDay = 480_000;
export const residentOffset = index => index * 16_731 % residentDay;
export const departureInterval = 2 * residentDay;
export const checkoutAt = 235_000;
export const displayAt = 472_000;
export const shuttleTimes = { board: 157, shop: 195, leaveShop: 250, airport: 320 };
export const souvenirs = {
  'wind-lion': { name: '風獅爺', price: 14 },
  pottery: { name: '壺屋燒小盤', price: 18 },
  bingata: { name: '紅型布飾', price: 22 }
};
const souvenirIds = Object.keys(souvenirs);
const tourPhases = [
  [0, 'airport-walk', '前往遷徙共融候機室', 'airport'],
  [45_000, 'airport-wait', '在遷徙共融候機室等候', 'airport'],
  [60_000, 'flight-out', '搭機前往潮港', 'naha-airport'],
  [150_000, 'shuttle-out', '搭乘潮港接駁車', 'souvenir-shop'],
  [195_000, 'souvenir-shop', '在海陶工坊挑選紀念品', 'souvenir-shop'],
  [checkoutAt, 'souvenir-checkout', '在海陶工坊結帳', 'souvenir-shop'],
  [250_000, 'shuttle-in', '搭乘接駁車返回潮港航空站', 'naha-airport'],
  [320_000, 'naha-wait', '在潮港航空站等候', 'naha-airport'],
  [335_000, 'flight-in', '搭機返回人權群島', 'airport'],
  [425_000, 'home-walk', '從候機島回家', 'home'],
  [displayAt, 'display', '回到房間整理旅途紀念品', 'home']
];

export function tripSchedule(epoch, travelEpoch, rosterSize, slot) {
  if (!Number.isFinite(travelEpoch) || slot < 0 || !rosterSize) return null;
  const boundary = (index, after) => epoch + Math.ceil((after - epoch + residentOffset(index)) / residentDay) * residentDay - residentOffset(index);
  let first = 0;
  for (let i = 1; i < rosterSize; i++) if (boundary(i, travelEpoch) < boundary(first, travelEpoch)) first = i;
  const index = (first + slot) % rosterSize;
  const start = boundary(index, travelEpoch + slot * departureInterval);
  return { slot, index, start, end: start + residentDay, itemKey: souvenirIds[(slot + index) % souvenirIds.length] };
}

export function activeTrip(epoch, travelEpoch, rosterSize, now) {
  if (!Number.isFinite(travelEpoch) || now < travelEpoch) return null;
  const slot = Math.floor((now - travelEpoch) / departureInterval);
  const trip = tripSchedule(epoch, travelEpoch, rosterSize, slot);
  return trip && now >= trip.start && now < trip.end ? trip : null;
}

export function nextTrip(epoch, travelEpoch, rosterSize, now) {
  if (!Number.isFinite(travelEpoch)) return null;
  const slot = Math.max(0, Math.floor((now - travelEpoch) / departureInterval));
  const trip = tripSchedule(epoch, travelEpoch, rosterSize, slot);
  return trip && now > trip.start + 60_000 ? tripSchedule(epoch, travelEpoch, rosterSize, slot + 1) : trip;
}

export function travelPhase(trip, now, home) {
  const index = tourPhases.findLastIndex(([time]) => time <= now - trip.start);
  const [time, step, label, destination] = tourPhases[index];
  const next = tourPhases[index + 1]?.[0] ?? residentDay;
  return {
    phase: 'okinawa', phaseLabel: label, tripStep: step, tripStart: trip.start, itemKey: trip.itemKey,
    startsAt: trip.start + time, endsAt: trip.start + next, destination: destination === 'home' ? home : destination
  };
}
