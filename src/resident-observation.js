import { ridgePlaces } from './ridge-catalog.js';
import { residentsById } from './citizens.js';
import { placesById } from './places.js';
import { checkoutOffset, products } from './life-data.js';
import { duckLap, duckWait } from './duck-schedule.js';
import { checkoutAt, shuttleTimes } from './travel-schedule.js';

const commuting = new Set(['rail', 'west-bus', 'motorcycle', 'bike']);
const productIndex = new Map(products.map(({ name }, index) => [name, index]));

// Observe the rendered journey, never a planned destination or the resident's
// transport preference. Keep only catalog IDs and stable simulation timestamps.
export function residentObservation(person, state, now, mode, meeting) {
  const resident = residentsById.get(person?.id);
  if (!resident || person.kind !== 'resident' || state?.id !== resident.id) return null;
  const { phase, startsAt, endsAt, destination: place } = state;
  if (typeof phase !== 'string' || !Number.isFinite(startsAt) || !Number.isFinite(now) || !Number.isFinite(endsAt) || now < startsAt || now >= endsAt) return null;
  const token = Math.floor(startsAt);
  if (!Number.isSafeInteger(token)) return null;

  if (meeting?.excursion) {
    const {excursion:site,token:start,stop=0}=meeting;
    if (!['sleep','commute-home'].includes(phase) || !meeting.arrived ||
        !Object.hasOwn(ridgePlaces,site) || !Number.isSafeInteger(start) || start<startsAt || start>now) return null;
    if (meeting.vehicle && meeting.vehicle===mode && (mode==='forest'||mode==='cable'))
      return {kind:'ride',mode,token:start};
    const friend=meeting.partner?.id;
    if (friend!==undefined && (!residentsById.has(friend) || friend===resident.id))return null;
    return {kind:'excursion',site,token:start,stop,...(friend?{friend}:{solo:true})};
  }
  if (phase === 'sleep') {
    // Hosts prepare ahead of the guest. Only count the shared part of the visit.
    const friend = meeting?.partner?.id;
    if (!residentsById.has(friend) || resident.id === friend) return null;
    if (meeting.action !== 'meal' && meeting.action !== 'read' && !meeting.playing) return null;
    if (meeting.action === 'meal') {
      const visiting = meeting.guest && meeting.location === friend;
      return { kind: visiting ? 'visit' : 'friend', friend, token };
    }
    // The shore outing or ball game starts after the meal. Give both
    // neighbours a second key, based on the shared start of the outing.
    const start = Math.round(now - meeting.elapsed * 1000);
    return Number.isSafeInteger(start) && start >= startsAt && start <= now
      ? { kind: 'friend', friend, token: start } : null;
  }
  if (commuting.has(mode)) {
    return phase.startsWith('commute-') ? { kind: 'ride', mode, token } : null;
  }
  if (!placesById.has(place)) return null;
  if (phase === 'duck-outing' && place === 'plaza') {
    const dock = state.outing?.dock;
    if (!Number.isSafeInteger(dock) || dock < startsAt || !Number.isSafeInteger(dock + duckLap * 1000)) return null;
    const elapsed = (now - dock) / 1000;
    const arrival = duckLap / 2, returning = arrival + duckWait - 2;
    if (elapsed < 5 || elapsed >= duckLap) return null;
    if (elapsed >= arrival && elapsed < returning)
      return mode === 'duck' ? null : { kind: 'trip', place, token: dock + arrival * 1000 };
    return mode === 'duck' ? { kind: 'ride', mode, token: dock + (elapsed < arrival ? 5 : returning) * 1000 } : null;
  }
  if (phase === 'okinawa') {
    const step = state.tripStep;
    const elapsed = (now - state.tripStart) / 1000;
    if (!Number.isSafeInteger(state.tripStart) || elapsed < 0) return null;
    if (mode === 'plane' && (step === 'flight-out' || step === 'flight-in')) return { kind: 'ride', mode, token };
    if (mode === 'shuttle' && ((step === 'shuttle-out' && elapsed >= shuttleTimes.board) || step === 'shuttle-in'))
      return { kind: 'ride', mode, token };
    // The first part of the shop stop is a walk from the shuttle. The till
    // is the first unambiguous arrival, not the timetable's stop label.
    if (step === 'souvenir-checkout' && place === 'souvenir-shop' && now >= state.tripStart + checkoutAt)
      return { kind: 'trip', place, token };
    return null;
  }
  if (phase === 'shop' && place === (resident.shop ?? 'tower')) {
    if (now - startsAt < checkoutOffset) return null;
    const product = productIndex.get(state.product);
    if (product !== undefined && Number.isSafeInteger(token + checkoutOffset))
      return { kind: 'shop', place, product, token: token + checkoutOffset };
  }
  if ((phase === 'work' && place === resident.job.at) || (phase === 'hobby' && place === resident.hobby)) {
    // Wait for the approach to finish, including the village's longer aisles.
    if (now - startsAt < (endsAt - startsAt) * .24) return null;
    if (place === 'wheel' && mode !== 'wheel') return null;
    return { kind: phase, place, token };
  }
  return null;
}
