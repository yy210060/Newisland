import { installHomes, readHomes, decorate } from './home-store.js';
import { advance, residentLife } from './resident-life.js';
import { ledgerSchema, ledgerTriggers } from './resident-ledger-schema.js';

const fields = ['event_id', 'resident', 'kind', 'amount', 'label', 'place', 'occurred', 'item_key', 'display_at'];
const columns = fields.join(', ');
const importBatchSize = 650;

function storageDatabase(storage) {
  function prepare(query, bindings = []) {
    function run() {
      const cursor = storage.sql.exec(query, ...bindings);
      const results = cursor.toArray();
      return { results, meta: { changes: cursor.rowsWritten, rows_written: cursor.rowsWritten } };
    }
    return {
      bind: (...values) => prepare(query, values),
      first: () => run().results[0] ?? null,
      run
    };
  }
  return { prepare, batch: statements => storage.transactionSync(() => statements.map(statement => statement.run())) };
}

export class ResidentLedger {
  constructor(state, env) {
    this.storage = state.storage;
    this.db = storageDatabase(this.storage);
    this.source = env.DB;
    this.schemaReady = false;
  }

  open() {
    if (this.schemaReady) return;
    const sql = this.storage.sql;
    this.storage.transactionSync(() => {
      const schema = sql.exec("SELECT 1 FROM sqlite_master WHERE name = 'resident_import'").toArray();
      if (!schema.length) sql.exec(ledgerSchema);
      installHomes(sql);
    });
    this.schemaReady = true;
  }

  importState() {
    return this.storage.sql.exec('SELECT * FROM resident_import WHERE singleton = 1').toArray()[0];
  }

  async importHistory(now) {
    const sql = this.storage.sql;
    const sourceClock = () => this.source.prepare('SELECT * FROM simulation_clock WHERE singleton = 1').first();
    let state = this.importState();
    if (!state) {
      const clock = await sourceClock();
      sql.exec('INSERT INTO resident_import(singleton, source_commit) VALUES (1, ?)', clock?.ledger_commit ?? '');
      state = this.importState();
    }
    let resume = state.last_event;
    for (let batch = 0; batch < 32; batch++) {
      const { results } = await this.source.prepare(`SELECT ${columns} FROM ledger WHERE event_id > ? ORDER BY event_id LIMIT ${importBatchSize}`)
        .bind(resume).all();
      if (!results.length) {
        const clock = await sourceClock();
        if ((clock?.ledger_commit ?? '') !== state.source_commit) throw new Error('Historical ledger changed during import');
        const { count } = await this.source.prepare('SELECT count(*) AS count FROM ledger').first();
        const { results: snapshots } = await this.source.prepare('SELECT * FROM resident_latest').all();
        this.storage.transactionSync(() => {
          const imported = sql.exec('SELECT count(*) AS count FROM ledger').one().count;
          if (imported !== count) throw new Error('Historical ledger row totals differ');
          if (clock) {
            // Account for the one-time import in the new object's own write budget.
            const cost = 3 * imported + snapshots.length + 20;
            sql.exec(`INSERT INTO simulation_clock(singleton, epoch, accounted_until, travel_epoch, ledger_commit, ledger_write_day, ledger_writes)
              VALUES (1, ?, ?, ?, ?, ?, ?)`, clock.epoch, clock.accounted_until, clock.travel_epoch, clock.ledger_commit, Math.floor(now / 86_400_000), cost);
          }
          for (const row of snapshots) {
            sql.exec('INSERT INTO resident_latest VALUES (?, ?, ?, ?, ?, ?, ?)', row.resident, row.balance_delta,
              row.income, row.expenses, row.activities, row.souvenirs, row.pending_souvenirs);
          }
          sql.exec(ledgerTriggers);
          sql.exec('UPDATE resident_import SET complete = 1 WHERE singleton = 1');
        });
        console.log('Resident ledger import complete', { entries: count, residents: snapshots.length });
        return true;
      }
      resume = results.at(-1).event_id;
      this.storage.transactionSync(() => {
        sql.exec(`INSERT INTO ledger (${columns}) SELECT ${fields.map(field => `json_extract(value, '$.${field}')`).join(', ')} FROM json_each(?)`, JSON.stringify(results));
        sql.exec('UPDATE resident_import SET last_event = ? WHERE singleton = 1', resume);
      });
    }
    return false;
  }

  async settle() {
    const now = Date.now();
    if (!this.importState()?.complete && !await this.importHistory(now)) return;
    await advance(this.db, now);
  }

  async fetch(request) {
    this.open();
    const url = new URL(request.url);
    if (request.method === 'POST' && url.pathname === '/settle') {
      this.settlement ??= this.settle().finally(() => { this.settlement = undefined; });
      await this.settlement;
      return new Response(null, { status: 204 });
    }
    if (request.method === 'POST' && url.pathname === '/home') {
      if (!this.importState()?.complete) return Response.json({error:'帳本同步中，請稍後再試。'},{status:503});
      const input = await request.json();
      const result = this.storage.transactionSync(()=>decorate(this.storage.sql,input,Date.now()));
      return Response.json(result,{status:result.error?409:200,headers:{'cache-control':'no-store'}});
    }
    if (request.method !== 'GET' || url.pathname !== '/life') return new Response(null, { status: 404 });
    if (!this.importState()?.complete) return new Response(null, { status: 425 });
    const body = await residentLife(this.db, url.searchParams.get('resident'), Date.now());
    const homes = readHomes(this.storage.sql,url.searchParams.get('resident'));
    for (const state of body.states) if (homes.has(state.id)) state.decor = homes.get(state.id);
    return Response.json(body, { headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
  }
}
