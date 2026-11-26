import { originalResidents, residents, residentsById } from '../src/citizens.js';
import { dueEvents, residentPhase } from '../src/life-data.js';
import { civicServices, serviceState } from '../src/service-clock.js';
import { nextTrip } from '../src/travel-schedule.js';

const maxCatchup = 7_200_000;
const dayMs = 86_400_000;
const initialEpoch = Date.UTC(2026, 10, 26);
export const ledgerDailyBudget = 85_000;

export function residentLedger(env) {
  return env.RESIDENT_LEDGER.get(env.RESIDENT_LEDGER.idFromName('atlas'));
}

const readClock = db => db.prepare('SELECT * FROM simulation_clock WHERE singleton = 1');
const pendingBefore = "(SELECT 1 FROM json_each(pending_souvenirs) WHERE json_extract(value, '$[1]') <= ?)";
// The ledger row and unique event index plus the resident row. Souvenirs also update their partial index.
const eventWrites = event => event.kind === 'souvenir' ? 4 : 3;

function progress(state, now) {
  return { epoch: state.epoch, travelEpoch: state.travel_epoch, caughtUp: state.accounted_until >= now };
}

export async function advance(db, now) {
  let state = await readClock(db).first();
  if (!state) {
    await db.prepare('INSERT OR IGNORE INTO simulation_clock(singleton, epoch, accounted_until, travel_epoch) VALUES (1, ?, ?, ?)')
      .bind(now, now, now).run();
    state = await readClock(db).first();
  }
  const from = state.accounted_until;
  let through = Math.min(now, from + maxCatchup);
  if (through <= from) return progress(state, now);

  const travelEpoch = state.travel_epoch ?? now;
  const day = Math.floor(now / dayMs);
  const spent = state.ledger_write_day === day ? state.ledger_writes : 0;
  if (spent >= ledgerDailyBudget) return progress(state, now);
  const { count: ready } = await db.prepare(`SELECT count(*) AS count FROM resident_latest WHERE EXISTS ${pendingBefore}`).bind(from).first();
  const planned = dueEvents(state.epoch, from, through, travelEpoch);
  let cost = 1 + ready;
  for (const event of planned) {
    cost += eventWrites(event);
    if (spent + cost <= ledgerDailyBudget) continue;
    // Settle complete timestamps so the cursor can safely resume an interrupted day.
    through = event.at - 1;
    break;
  }
  if (through <= from) return progress(state, now);
  const events = planned.filter(event => event.at <= through);
  const estimate = events.reduce((total, event) => total + eventWrites(event), 1 + ready);
  if (spent + estimate > ledgerDailyBudget) return progress(state, now);

  const commit = crypto.randomUUID();
  const writes = [db.prepare(`UPDATE simulation_clock SET accounted_until = ?, travel_epoch = ?, ledger_commit = ?,
      ledger_write_day = ?, ledger_writes = ? WHERE singleton = 1 AND ledger_commit = ? AND accounted_until = ?`)
    .bind(through, travelEpoch, commit, day, spent + estimate, state.ledger_commit, from)];
  const ownedBatch = 'EXISTS (SELECT 1 FROM simulation_clock WHERE singleton = 1 AND ledger_commit = ?)';
  if (ready) writes.push(db.prepare(`UPDATE resident_latest SET pending_souvenirs = (
      SELECT json_group_array(json(value)) FROM json_each(pending_souvenirs) WHERE json_extract(value, '$[1]') > ?
    ) WHERE ${ownedBatch} AND EXISTS ${pendingBefore}`).bind(from, commit, from));
  for (let start = 0; start < events.length; start += 160) {
    const chunk = events.slice(start, start + 160);
    writes.push(db.prepare(`INSERT OR IGNORE INTO ledger(event_id, resident, kind, amount, label, place, occurred, item_key, display_at)
      SELECT json_extract(value, '$.id'), json_extract(value, '$.resident'), json_extract(value, '$.kind'),
             json_extract(value, '$.amount'), json_extract(value, '$.label'), json_extract(value, '$.place'),
             json_extract(value, '$.at'), json_extract(value, '$.itemKey'), json_extract(value, '$.displayAt')
      FROM json_each(?) WHERE ${ownedBatch} ORDER BY CAST(key AS INTEGER)`).bind(JSON.stringify(chunk), commit));
  }
  const results = await db.batch(writes);
  if (!results[0].meta.changes) return progress(await readClock(db).first(), now);
  const actual = results.reduce((sum, result) => sum + (result.meta.rows_written ?? 0), 0);
  if (actual > estimate) console.warn('Resident ledger write estimate exceeded', { actual, estimate });
  return progress({ ...state, accounted_until: through, travel_epoch: travelEpoch }, now);
}

function displaySouvenirs(row, now) {
  if (!row) return [];
  const owned = JSON.parse(row.souvenirs);
  for (const [item, visibleAt] of JSON.parse(row.pending_souvenirs)) {
    if (visibleAt > now) owned[item]--;
  }
  return Object.keys(owned).sort().filter(item => owned[item] > 0).map(item => ({ item, copies: owned[item] }));
}

export async function residentLife(db, resident, now) {
  const snapshot = resident ? db.prepare('SELECT * FROM resident_latest WHERE resident = ?').bind(resident)
    : db.prepare('SELECT * FROM resident_latest');
  const queries = [readClock(db), snapshot];
  if (resident) queries.push(db.prepare(`SELECT event_id, kind, amount, label, place, occurred, item_key, display_at
    FROM ledger WHERE resident = ? ORDER BY occurred DESC, event_id LIMIT 40`).bind(resident));
  const [clockResult, summaryResult, ledger] = await db.batch(queries);
  const clock = clockResult.results[0];
  const epoch = clock?.epoch ?? initialEpoch;
  const travelEpoch = clock?.travel_epoch ?? epoch;
  const accountedThrough = clock?.accounted_until ?? null;
  const byResident = new Map(summaryResult.results.map(row => [row.resident, row]));
  const states = residents.flatMap((person, index) => {
    if (resident && resident !== person.id) return [];
    const row = byResident.get(person.id);
    return [{ ...residentPhase(person, index, epoch, now, travelEpoch),
      balance: person.balance + (row?.balance_delta ?? 0), income: row?.income ?? 0,
      expenses: row?.expenses ?? 0, activities: row?.activities ?? 0, souvenirs: displaySouvenirs(row, now) }];
  });
  const services = civicServices.map(id => serviceState(id, epoch, now));
  const trip = nextTrip(epoch, travelEpoch, originalResidents.length, now);
  const departure = trip ? { at: trip.start + 60_000, resident: residents[trip.index].id } : null;
  return { states, services, entries: ledger?.results ?? [], now, epoch, travelEpoch, departure,
    continuous: true, accountedThrough, caughtUp: accountedThrough !== null && accountedThrough >= now };
}
