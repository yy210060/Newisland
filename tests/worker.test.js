import { checkoutAt, displayAt, tripSchedule, souvenirs } from '../src/travel-schedule.js';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import test from 'node:test';
import { database, migrations } from '../scripts/qa-database.mjs';
import worker, { advance } from '../worker/worker.js';
import { ledgerDailyBudget } from '../worker/resident-life.js';
import { dueEvents, residentPhase, villageOpening } from '../src/life-data.js';
import { originalResidents, residents } from '../src/citizens.js';

const endpoint = request => new URL(request, 'https://atlas.example');
async function call(db, url, method = 'GET', body, cookie) {
  return worker.fetch(new Request(endpoint(url), {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body)
  }), { DB: db });
}

test('recognition is unique, visible to visitors and tied to the claiming browser', async () => {
  const db = database();
  const [first, second] = await Promise.all([
    call(db, '/api/residents', 'POST', { id: 'resident-04', nickname: '南岸', mobility: 'wheelchair', interests: ['gender', 'gender', 'housing', 'bogus'] }),
    call(db, '/api/residents', 'POST', { id: 'resident-04', nickname: '東岸' })
  ]);
  assert.deepEqual([first.status, second.status].sort(), [201, 409]);
  const cookie = [first, second].find(response => response.status === 201).headers.get('set-cookie').split(';')[0];
  const publicList = await (await call(db, '/api/residents')).json();
  assert.equal(publicList.records.length, 1);
  assert.equal(publicList.records[0].mine, false);
  assert.equal('mobility' in publicList.records[0], false);
  const saved = JSON.parse(db.sql.prepare('SELECT profile FROM claims').get().profile);
  db.sql.prepare('UPDATE claims SET profile=?').run(JSON.stringify({ ...saved, mobility: 'wheelchair' }));
  assert.equal('mobility' in (await (await call(db, '/api/residents')).json()).records[0], false);
  assert.match(publicList.records[0].nickname, /岸$/);
  assert.equal((await call(db, '/api/residents', 'PUT', { id: 'resident-04', nickname: '換名' })).status, 403);
  assert.equal((await call(db, '/api/residents', 'PUT', { id: 'resident-04', nickname: '換名' }, cookie)).status, 200);
  assert.equal((await call(db, '/api/animals', 'POST', { id: 'pet-1', nickname: '白豆' }, cookie)).status, 201);
  const pet = (await (await call(db, '/api/animals')).json()).records[0];
  assert.equal(pet.companion, 'resident-04');
  assert.equal((await call(db, '/api/residents', 'DELETE', { id: 'resident-04' }, cookie)).status, 200);
  assert.equal((await (await call(db, '/api/animals')).json()).records[0].companion, null);
});

test('plaza messages are consent-based and shared across a filtered paginated feed', async () => {
  const db = database();
  const draft = { nickname: '走讀的人', island: 'disability', message: '教室附近有坡道嗎？' };
  assert.equal((await call(db, '/api/plaza', 'POST', draft)).status, 400);
  assert.equal((await call(db, '/api/plaza', 'POST', { ...draft, consent: true, island: 'foo' })).status, 400);
  for (let n = 0; n < 13; n++) assert.equal((await call(db, '/api/plaza', 'POST', { ...draft, consent: true, message: draft.message + n })).status, 201);
  const page = await (await call(db, '/api/plaza?topic=disability')).json();
  assert.equal(page.entries.length, 12);
  assert.equal((await (await call(db, '/api/plaza?topic=gender')).json()).entries.length, 0);
  assert.equal((await (await call(db, `/api/plaza?topic=disability&before=${page.next}`)).json()).entries.length, 1);
});

test('the twenty village residents can be claimed and post local events only after opening', async t => {
  const db = database(), epoch = villageOpening - 600_000;
  await advance(db, epoch);
  await advance(db, villageOpening - 1);
  const villageEntries = () => db.sql.prepare("SELECT event_id, kind, place FROM ledger WHERE resident = 'resident-50' ORDER BY occurred").all();
  assert.equal(villageEntries().length, 0);
  const claim = await call(db, '/api/residents', 'POST', { id: 'resident-50', nickname: '福木鄰居' });
  assert.equal(claim.status, 201);
  assert.equal((await call(db, '/api/residents', 'POST', { id: 'resident-50', nickname: '另一位' })).status, 409);
  const when = villageOpening + 900_000;
  t.mock.method(Date, 'now', () => when);
  await advance(db, when);
  const entries = villageEntries();
  assert.ok(entries.some(entry => entry.kind === 'shop' && entry.place === 'village-store'));
  assert.ok(entries.every(entry => entry.event_id.includes(':paced:')));
  await advance(db, when);
  assert.deepEqual(villageEntries(), entries);
  const { states } = await (await call(db, '/api/life')).json();
  assert.equal(states.length, 50);
  assert.equal(states.find(state => state.id === 'resident-50').home, 'red-tile-home-10');
});

test('scheduled catch-up is idempotent and wages post at the completion of a whole shift', async () => {
  const db = database();
  const epoch = 1_760_000_000_000;
  await advance(db, epoch);
  db.sql.prepare('UPDATE simulation_clock SET travel_epoch=?').run(epoch + 960_000);
  const person = residents[0];
  assert.equal(residentPhase(person, 0, epoch, epoch + 172_000).phase, 'work');
  assert.equal(dueEvents(epoch, epoch, epoch + 293_999).some(event => event.id === 'resident-01:0:shift'), false);
  await advance(db, epoch + 294_000);
  await advance(db, epoch + 294_000);
  await advance(db, epoch + 360_000);
  await advance(db, epoch + 360_000);
  const rows = db.sql.prepare("SELECT * FROM ledger WHERE resident = 'resident-01' ORDER BY occurred").all();
  assert.equal(rows.length, 2);
  assert.equal(rows[0].amount, person.job.wage);
  assert.equal(rows[1].kind, 'shop');
  assert.ok(120 + rows[0].amount + rows[1].amount > 0);
});

test('plaza replies are tied to their original question and visible to every reader', async () => {
  const db = database(), post = await (await call(db, '/api/plaza', 'POST', {
    nickname: '訪客甲', island: 'children', message: '如何一起規劃遊戲場？', consent: true
  })).json();
  const link = `/api/plaza/${post.entry.id}/replies`;
  const reply = { nickname: '訪客乙', message: '可以一起走訪校園。', consent: true };
  assert.equal((await call(db, link, 'POST', { ...reply, consent: false })).status, 400);
  assert.equal((await call(db, link, 'POST', reply)).status, 201);
  assert.equal((await call(db, '/api/plaza/9999/replies', 'POST', reply)).status, 404);
  const thread = await (await call(db, link)).json();
  assert.equal(thread.entries[0].message, reply.message);
  const feed = await (await call(db, '/api/plaza')).json();
  assert.equal(feed.entries[0].replies, 1);
});

test('plaza authors can delete their own posts and replies and deletion respects the thread', async () => {
  const db = database();
  const draft = { nickname: '島民', island: 'children', message: '如何改善遊戲場？', consent: true };
  const postResponse = await call(db, '/api/plaza', 'POST', draft);
  const postCookie = postResponse.headers.get('set-cookie').split(';')[0];
  const { entry: post } = await postResponse.json();
  const path = `/api/plaza/${post.id}`;
  const replyResponse = await call(db, `${path}/replies`, 'POST', { ...draft, message: '可以先訪問附近的居民。' });
  const replyCookie = replyResponse.headers.get('set-cookie').split(';')[0];
  const { entry: reply } = await replyResponse.json();
  const replyPath = `${path}/replies/${reply.id}`;

  assert.equal(post.canDelete, true);
  assert.equal(reply.canDelete, true);
  assert.equal('owner' in post || 'owner' in reply, false);
  assert.equal((await (await call(db, '/api/plaza', 'GET', undefined, replyCookie)).json()).entries[0].canDelete, false);
  assert.equal((await (await call(db, '/api/plaza', 'GET', undefined, postCookie)).json()).entries[0].canDelete, true);
  assert.equal((await (await call(db, `${path}/replies`, 'GET', undefined, postCookie)).json()).entries[0].canDelete, false);
  assert.equal((await call(db, path, 'DELETE')).status, 403);
  assert.equal((await call(db, path, 'DELETE', undefined, replyCookie)).status, 403);
  assert.equal((await call(db, replyPath, 'DELETE', undefined, postCookie)).status, 403);
  assert.equal((await call(db, `/api/plaza/${post.id + 1}/replies/${reply.id}`, 'DELETE', undefined, replyCookie)).status, 403);
  assert.equal((await call(db, replyPath, 'DELETE', undefined, replyCookie)).status, 200);
  assert.equal((await (await call(db, '/api/plaza')).json()).entries[0].replies, 0);
  assert.equal((await call(db, `${path}/replies`, 'POST', draft, replyCookie)).status, 201);
  assert.equal((await call(db, path, 'DELETE', undefined, postCookie)).status, 200);
  assert.equal((await (await call(db, '/api/plaza')).json()).entries.length, 0);
  assert.equal((await call(db, `${path}/replies`)).status, 404);
  assert.equal(db.sql.prepare('SELECT count(*) AS count FROM plaza_replies').get().count, 0);
});

test('the signed-in site owner can remove legacy plaza content', async () => {
  const db = database();
  db.sql.exec(`INSERT INTO plaza_messages (nickname, island, message, created) VALUES ('訪客', 'children', '舊留言', 0);
    INSERT INTO plaza_replies (post, nickname, message, created) VALUES (1, '訪客', '舊回覆', 0);`);
  const route = '/api/plaza/1';
  const headers = { 'oai-authenticated-user-id': 'qa-owner', 'oai-authenticated-user-email': 'owner@example.test' };
  const run = (path, method, identity = headers) => worker.fetch(new Request(`http://localhost${path}`, { method, headers: identity }),
    { DB: db, PROMO_LOCAL_AUTH: '1', PROMO_ADMIN_EMAIL: 'owner@example.test' });
  assert.equal((await (await call(db, '/api/plaza')).json()).entries[0].canDelete, false);
  assert.equal((await (await run('/api/plaza', 'GET')).json()).entries[0].canDelete, true);
  assert.equal((await run(route, 'DELETE', { ...headers, 'oai-authenticated-user-email': 'guest@example.test' })).status, 403);
  assert.equal((await run(`${route}/replies/1`, 'DELETE')).status, 200);
  assert.equal((await run(route, 'DELETE')).status, 200);
});

test('the Pages material login authorizes plaza moderation and logout revokes access', async () => {
  const db = database();
  db.sql.exec(`INSERT INTO plaza_messages (nickname, island, message, created) VALUES ('訪客', 'children', '舊留言', 0);
    INSERT INTO plaza_replies (post, nickname, message, created) VALUES (1, '訪客', '舊回覆', 0);`);
  const password = randomBytes(32).toString('base64url');
  const env = { DB: db, PROMO_PAGES_HOST: 'atlas.example', PROMO_PAGES_ACCESS_HASH: createHash('sha256').update(password).digest('hex') };
  const request = (path, init) => worker.fetch(new Request(endpoint(`/api/promo${path}`), init), env);
  const post = '/plaza/1';
  const reply = `${post}/replies/1`;
  assert.equal((await request('/plaza')).status, 401);
  assert.equal((await request(reply, { method: 'DELETE' })).status, 401);

  const login = await request('/login', { method: 'POST', body: JSON.stringify({ username: 'admin', password }) });
  assert.equal(login.status, 200);
  const [session, device] = login.headers.getSetCookie();
  const headers = { cookie: session.split(';')[0] };
  assert.equal((await request('/plaza', { headers: { cookie: device.split(';')[0] } })).status, 401);
  const feed = await (await request('/plaza?topic=children', { headers })).json();
  assert.equal(feed.entries[0].canDelete, true);
  const thread = await (await request(`${post}/replies`, { headers })).json();
  assert.equal(thread.entries[0].canDelete, true);
  assert.equal((await request(reply, { method: 'DELETE', headers: { ...headers, origin: 'https://other.example' } })).status, 403);
  assert.equal((await request(reply, { method: 'DELETE', headers })).status, 200);
  assert.equal((await (await call(db, '/api/plaza')).json()).entries[0].replies, 0);
  assert.equal((await request(post, { method: 'DELETE', headers })).status, 200);
  assert.equal((await (await call(db, '/api/plaza')).json()).entries.length, 0);
  assert.equal((await request('/logout', { method: 'POST', headers })).status, 200);
  assert.equal((await request('/plaza', { headers })).status, 401);
});

test('checkout spends at completion only and never overdraws or duplicates a transaction', async () => {
  const db = database(), epoch = 1_760_000_000_000;
  await advance(db, epoch);
  db.sql.prepare('UPDATE simulation_clock SET travel_epoch=?').run(epoch + 1_440_000);
  const entries = () => db.sql.prepare("SELECT * FROM ledger WHERE resident = 'resident-01' AND kind = 'shop' ORDER BY occurred").all();
  await advance(db, epoch + 355_999);
  assert.equal(entries().length, 0);
  await advance(db, epoch + 356_000);
  assert.equal(entries().length, 1);
  const drain = db.sql.prepare("INSERT INTO ledger(event_id, resident, kind, amount, label, place, occurred) VALUES (?, 'resident-01', 'adjustment', ?, '試驗', 'tower', ?)");
  drain.run('qa-adjustment', -169, epoch + 600_000);
  await advance(db, epoch + 836_000);
  await advance(db, epoch + 836_000);
  assert.equal(entries().length, 1);
  await advance(db, epoch + 1_316_000);
  assert.equal(entries().length, 2);
});

test('an overseas purchase appears at checkout and reaches the public shelf only after arrival', async t => {
  const db = database(), epoch = 1_760_000_000_000;
  await advance(db, epoch);
  const trip = tripSchedule(epoch, epoch, originalResidents.length, 0);
  const resident = residents[trip.index].id;
  const purchase = souvenirs[trip.itemKey];
  const clock = t.mock.method(Date, 'now', () => epoch);
  const read = async at => {
    clock.mock.mockImplementation(() => at);
    const result = await call(db, `/api/life?resident=${resident}`);
    assert.equal(result.status, 200);
    return result.json();
  };
  const earlier = await read(trip.start + checkoutAt - 1);
  assert.equal(earlier.states[0].tripStep, 'souvenir-shop');
  assert.equal(earlier.states[0].balance, 120);
  const checkoutTime = trip.start + checkoutAt;
  assert.equal((await read(checkoutTime)).states[0].balance, 120);
  await advance(db, checkoutTime);
  const checkout = await read(checkoutTime);
  assert.equal(checkout.states[0].balance, 120 - purchase.price);
  assert.equal(checkout.entries.filter(event => event.kind === 'souvenir').length, 1);
  assert.deepEqual(checkout.states[0].souvenirs, []);
  const arrival = trip.start + displayAt;
  assert.deepEqual((await read(arrival - 1)).states[0].souvenirs, []);
  const after = await read(arrival);
  assert.deepEqual(after.states[0].souvenirs, [{ item: trip.itemKey, copies: 1 }]);
  assert.equal(after.states[0].expenses, purchase.price);
  const repeated = await read(arrival);
  assert.deepEqual(repeated.entries, after.entries);
  assert.deepEqual(repeated.states[0].souvenirs, after.states[0].souvenirs);
  assert.equal(after.entries.length, 1);
});

test('migration does not grant historic souvenirs and a resident cannot overdraw for one', async () => {
  const db = database(), epoch = 1_760_000_000_000;
  const activation = epoch + 960_000;
  db.sql.prepare('INSERT INTO simulation_clock(singleton, epoch, accounted_until) VALUES (1, ?, ?)').run(epoch, activation - 1);
  const { travelEpoch } = await advance(db, activation);
  assert.equal(travelEpoch, activation);
  const trip = tripSchedule(epoch, travelEpoch, originalResidents.length, 0);
  const item = residents[trip.index];
  db.sql.prepare("INSERT INTO ledger(event_id,resident,kind,amount,label,place,occurred) VALUES ('spent', ?, 'shop', -118, '備品', 'tower', ?)")
    .run(item.id, activation - 1);
  await advance(db, trip.start + displayAt);
  assert.equal(db.sql.prepare("SELECT count(*) AS count FROM ledger WHERE kind='souvenir'").get().count, 0);
  assert.equal(db.sql.prepare('SELECT sum(amount) AS total FROM ledger WHERE resident = ?').get(item.id).total, -118);
});

test('snapshot migration preserves history, totals and souvenir release times', async t => {
  const db = database(migrations.slice(0, -1).join('\n'));
  const epoch = 1_760_000_000_000;
  db.sql.prepare('INSERT INTO simulation_clock(singleton, epoch, accounted_until, travel_epoch) VALUES (1, ?, ?, ?)').run(epoch, epoch, epoch);
  const add = db.sql.prepare(`INSERT INTO ledger(event_id, resident, kind, amount, label, place, occurred, item_key, display_at)
    VALUES (?, 'resident-01', ?, ?, '紀錄', 'tower', ?, ?, ?)`);
  add.run('wage', 'shift', 32, epoch - 500, null, null);
  add.run('hobby', 'hobby', 0, epoch - 400, null, null);
  add.run('first-souvenir', 'souvenir', -10, epoch - 300, 'toy', epoch - 100);
  add.run('second-souvenir', 'souvenir', -10, epoch - 200, 'toy', epoch + 100);
  const ledger = () => db.sql.prepare('SELECT * FROM ledger ORDER BY event_id').all();
  const original = ledger();
  db.sql.exec(migrations.at(-1));
  assert.deepEqual(ledger(), original);
  assert.throws(() => db.sql.exec('UPDATE simulation_clock SET accounted_until=accounted_until'), /Ledger writer must be updated/);

  const clock = t.mock.method(Date, 'now', () => epoch);
  const seen = [];
  const tracked = { ...db, prepare(query) { seen.push(query); return db.prepare(query); } };
  const { states } = await (await call(tracked, '/api/life')).json();
  assert.equal(states.length, 50);
  assert.equal(states[0].balance, 132);
  assert.equal(states[0].expenses, 20);
  assert.equal(states[0].activities, 1);
  assert.deepEqual(states[0].souvenirs, [{ item: 'toy', copies: 1 }]);
  assert.ok(seen.every(query => !/\bledger\b/.test(query) && /^SELECT/.test(query)));
  clock.mock.mockImplementation(() => epoch + 100);
  const details = await (await call(db, '/api/life?resident=resident-01')).json();
  assert.equal(details.entries.length, 4);
  assert.deepEqual(details.states[0].souvenirs, [{ item: 'toy', copies: 2 }]);
  const plan = db.sql.prepare('EXPLAIN QUERY PLAN SELECT * FROM ledger WHERE resident = ? ORDER BY occurred DESC, event_id LIMIT 40').all('resident-01');
  assert.ok(plan.some(row => row.detail.includes('USING PRIMARY KEY')));
});

test('overlapping settlements preserve a single history and resume when the budget resets', async () => {
  const db = database(), baseline = database();
  const epoch = Date.UTC(2026, 10, 26);
  const latest = epoch + 900_000;
  await advance(db, epoch);
  await advance(baseline, epoch);
  db.sql.prepare('UPDATE simulation_clock SET ledger_write_day=?, ledger_writes=?').run(Math.floor(epoch / 86_400_000), ledgerDailyBudget - 2);
  await advance(db, latest);
  const ledger = store => store.sql.prepare('SELECT * FROM ledger ORDER BY event_id').all();
  assert.deepEqual(ledger(db), []);
  assert.ok(db.sql.prepare('SELECT ledger_writes FROM simulation_clock').get().ledger_writes <= ledgerDailyBudget);
  // Move the stored budget to the previous UTC day while keeping the same event interval.
  db.sql.exec('UPDATE simulation_clock SET ledger_write_day=ledger_write_day-1');
  await Promise.all([advance(db, epoch + 360_000), advance(db, latest), advance(db, latest)]);
  await advance(db, latest);
  await advance(baseline, latest);
  assert.deepEqual(ledger(db), ledger(baseline));
  const summaries = store => store.sql.prepare('SELECT * FROM resident_latest ORDER BY resident').all();
  assert.deepEqual(summaries(db), summaries(baseline));
});

test('quota errors report the next reset and leave static pages usable', async t => {
  const now = Date.UTC(2026, 10, 26, 16);
  t.mock.method(Date, 'now', () => now);
  const env = { DB: { prepare() { throw new Error("D1_ERROR: Your account has exceeded D1's free tier daily row read limit."); } },
    ASSETS: { fetch: () => new Response('Static atlas') } };
  const blocked = await worker.fetch(new Request(endpoint('/api/life')), env);
  assert.equal(blocked.status, 503);
  assert.equal(blocked.headers.get('retry-after'), '28800');
  assert.equal((await blocked.json()).code, 'daily-limit');
  assert.equal(await (await worker.fetch(new Request(endpoint('/text.html')), env)).text(), 'Static atlas');
});

test('resident gameplay and the interactive D1 features use independent storage', async t => {
  const db = database();
  const calls = [];
  const env = {
    DB: db,
    RESIDENT_LEDGER: {
      idFromName: name => name,
      get: () => ({ fetch: async url => {
        calls.push(url.pathname);
        throw new Error('Resident ledger limit reached');
      } })
    }
  };
  const read = path => worker.fetch(new Request(endpoint(path)), env);
  assert.equal((await read('/api/health')).status, 200);
  t.mock.method(console, 'error', () => {});
  assert.equal((await read('/api/life')).status, 503);
  assert.equal((await read('/api/plaza')).status, 200);
  assert.equal((await read('/api/residents')).status, 200);
  assert.equal((await read('/api/promo')).status, 200);
  assert.deepEqual(calls, ['/life']);

  const isolated = { DB: { prepare() { throw new Error('Unexpected D1 query'); } }, RESIDENT_LEDGER: {
    idFromName: name => name,
    get: () => ({ fetch: async url => Response.json({ resident: url.searchParams.get('resident') }) })
  } };
  const response = await worker.fetch(new Request(endpoint('/api/life?resident=resident-01')), isolated);
  assert.deepEqual(await response.json(), { resident: 'resident-01' });
});

test('claim administration verifies sessions and moves profiles atomically without exposing or transferring browser ownership', async () => {
  const db = database();
  const password = randomBytes(32).toString('base64url');
  const env = { DB: db, PROMO_PAGES_HOST: 'atlas.example', PROMO_PAGES_ACCESS_HASH: createHash('sha256').update(password).digest('hex') };
  const login = await worker.fetch(new Request(endpoint('/api/promo/login'), {
    method: 'POST', body: JSON.stringify({ username: 'admin', password })
  }), env);
  const [session, device] = login.headers.getSetCookie().map(cookie => cookie.split(';')[0]);
  const admin = (method = 'GET', body, cookie = session, origin = 'https://atlas.example') =>
    worker.fetch(new Request(endpoint('/api/promo/claims'), { method, headers: { cookie, origin }, body: JSON.stringify(body) }), env);
  const records = async () => (await (await admin()).json()).records;
  const id = 'resident-04', target = 'resident-50';
  const draft = { id, nickname: '晨光', outfit: 'moss', interests: ['gender'], message: '你好' };
  const visitor = (await call(db, '/api/residents', 'POST', draft)).headers.get('set-cookie').split(';')[0];
  await call(db, '/api/animals', 'POST', { id: 'pet-1', nickname: '貓咪' }, visitor);
  for (const token of ['', device, visitor]) {
    for (const method of ['GET', 'POST', 'PUT', 'DELETE']) assert.equal((await admin(method, undefined, token)).status, 401);
  }
  // Simulate a pre-upgrade profile without a revision or newer optional fields.
  db.sql.prepare('UPDATE claims SET profile = ? WHERE item = ?').run(JSON.stringify({ ...draft, mobility: 'legacy' }), id);
  const first = (await records()).find(item => item.id === id);
  assert.match(first.version, /^legacy:/);
  assert.equal('mobility' in first, false);
  assert.equal(first.manual, false);
  assert.equal('owner' in first, false);
  assert.equal((await admin('DELETE', first, session, 'https://other.example')).status, 403);
  assert.equal((await admin('DELETE', { id })).status, 400);
  assert.equal((await admin('PUT', { ...first, target: 'pet-2' })).status, 400);
  assert.equal((await admin('POST', { ...draft, id: 'figure-1' })).status, 404);
  assert.equal((await admin('POST', { ...draft, id: 'resident-03' })).status, 201);
  assert.equal((await admin('POST', { ...draft, id: 'resident-03' })).status, 409);
  assert.equal((await admin('PUT', { ...first, target: 'resident-03' })).status, 409);
  assert.equal((await admin('PUT', { ...first, nickname: '  ' })).status, 400);
  assert.equal((await admin('PUT', { ...first, target, nickname: '新名字', owner: 'forged' })).status, 200);
  const people = (await (await call(db, '/api/residents', 'GET', undefined, visitor)).json()).records;
  assert.deepEqual(people.find(row => row.id === target), { ...draft, id: target, nickname: '新名字', rain: 'umbrella', wishes: '', mine: true });
  assert.equal(people.find(row => row.id === 'resident-03').mine, false);
  assert.equal((await (await call(db, '/api/animals')).json()).records[0].companion, target);
  const moved = (await records()).find(row => row.id === target);
  assert.equal((await call(db, '/api/residents', 'PUT', { ...draft, id: target }, visitor)).status, 200);
  assert.equal((await admin('DELETE', moved)).status, 409);
  assert.equal((await admin('PUT', moved)).status, 409);
  const pet = (await records()).find(row => row.id === 'pet-1');
  assert.equal((await admin('PUT', { ...pet, target: 'pet-2' })).status, 400);
  assert.equal((await admin('PUT', { ...pet, note: '貓咪介紹' })).status, 200);
  const manual = (await records()).find(row => row.id === 'resident-03');
  assert.equal(manual.manual, true);
  assert.equal((await admin('DELETE', manual)).status, 200);
  assert.equal((await call(db, '/api/residents', 'POST', { ...draft, id: manual.id })).status, 201);
  assert.equal((await admin('DELETE', manual)).status, 409);
  db.sql.exec('UPDATE promo_sessions SET expires = 0');
  assert.equal((await admin()).status, 401);
  assert.equal((await admin('DELETE', pet)).status, 401);
});

test('Pages refreshes old ledger movement without changing account data', async () => {
  const epoch = Date.UTC(2026, 11, 1), now = epoch + 588263;
  const states = [{ id: residents[8].id, balance: 150, souvenirs: ['cup'], phase: 'hobby' }];
  const env = { RESIDENT_LEDGER: {
    idFromName: name => name,
    get: () => ({ fetch: async () => Response.json({ states, epoch, now, travelEpoch: epoch }) })
  } };
  const response = await worker.fetch(new Request(endpoint('/api/life')), env);
  const [state] = (await response.json()).states;
  assert.equal(state.phase, 'duck-outing');
  assert.equal(state.balance, 150);
  assert.deepEqual(state.souvenirs, ['cup']);
});
