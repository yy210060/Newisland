import assert from 'node:assert/strict';
import { createHash, pbkdf2Sync, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { youtubeVideoId } from '../src/youtube.js';
import { promotion } from '../worker/promo.js';

const sql = name => readFileSync(new URL('../migrations/' + name, import.meta.url), 'utf8');
const id = 'a1000000-a200-a300-a400-a50000000000';
const token = 'a'.repeat(64);

test('YouTube links resolve to a single video only on supported HTTPS hosts', () => {
  const video = 'M7lc1UVf-VE';
  for (const url of [
    `https://www.youtube.com/watch?v=${video}&list=PLexample`,
    `https://youtu.be/${video}?si=example`,
    `https://m.youtube.com/shorts/${video}`,
    `https://youtube.com/live/${video}`,
    `https://www.youtube-nocookie.com/embed/${video}`
  ]) assert.equal(youtubeVideoId(url), video);
  for (const url of [
    `http://www.youtube.com/watch?v=${video}`,
    `https://www.youtube.com.example.test/watch?v=${video}`,
    `https://www.youtube.com@example.test/watch?v=${video}`,
    `https://example.test@www.youtube.com/watch?v=${video}`,
    `https://www.youtube.com:8443/watch?v=${video}`,
    `https://youtu.be/${video}/extra`,
    'https://www.youtube.com/playlist?list=PLexample',
    'https://www.youtube.com/watch?v=invalid'
  ]) assert.equal(youtubeVideoId(url), null);
});

test('Pages accepts the simple material password only in a browser enrolled with the private key', async () => {
  const sqlite = new DatabaseSync(':memory:');
  try {
    sqlite.exec(['0003_promo.sql', '0004_promo_sessions.sql', '0007_promo_channels.sql', '0008_promo_video_uploads.sql'].map(sql).join('\n'));
    const password = randomBytes(32).toString('base64url');
    const hash = value => createHash('sha256').update(value).digest('hex');
    const env = {
      PROMO_PAGES_HOST: 'newisland.pages.dev', PROMO_PAGES_ACCESS_HASH: hash(password),
      DB: {
        prepare(query) {
          const statement = sqlite.prepare(query);
          function bind(...args) {
            return { first: async () => statement.get(...args), all: async () => ({ results: statement.all(...args) }), run: async () => statement.run(...args) };
          }
          return { bind, ...bind() };
        },
        async batch(statements) { for (const statement of statements) await statement.run(); }
      }
    };
    const request = (path, init, origin = 'https://newisland.pages.dev') => {
      const url = new URL('/api/promo' + path, origin);
      return promotion(new Request(url, init), env, url);
    };
    const login = (key, origin) => request('/login', { method: 'POST', body: JSON.stringify({ username: 'admin', password: key }) }, origin);

    assert.equal((await (await request('')).json()).canSignIn, true);
    assert.equal((await request('/manage')).status, 401);
    assert.equal((await login('admin')).status, 401);
    assert.equal((await login(password, 'https://preview.newisland.pages.dev')).status, 403);
    assert.equal((await login(password, 'http://newisland.pages.dev')).status, 403);
    const signedIn = await login(password);
    assert.equal(signedIn.status, 200);
    const [session, device] = signedIn.headers.getSetCookie();
    assert.match(session, /Path=\/api\/promo; HttpOnly; SameSite=Strict; Secure$/);
    assert.match(device, /^__Host-atlas_promo_device=\w+; Max-Age=\d+; Path=\/; HttpOnly; SameSite=Strict; Secure$/);
    const deviceHeaders = { cookie: device.split(';')[0] };
    const headers = { cookie: session.split(';')[0] + '; ' + deviceHeaders.cookie };
    assert.equal((await request('/manage', { headers })).status, 200);
    assert.equal((await request('/manage', { headers: deviceHeaders })).status, 401);
    assert.equal((await (await request('', { headers })).json()).canManage, true);
    assert.equal((await request('/logout', { headers, method: 'POST' })).status, 200);
    assert.equal((await request('/manage', { headers })).status, 401);
    assert.equal((await (await request('', { headers: deviceHeaders })).json()).deviceAuthorized, true);

    const shortLogin = () => request('/login', { method: 'POST', headers: deviceHeaders,
      body: JSON.stringify({ username: 'admin', password: 'admin' }) });
    const signedInAgain = await shortLogin();
    assert.equal(signedInAgain.status, 200);
    const renewedSession = signedInAgain.headers.getSetCookie()[0].split(';')[0];
    assert.equal((await request('/manage', { headers: { cookie: renewedSession } })).status, 200);
    const replacement = 'test-password-42';
    const salt = randomBytes(16);
    const digest = pbkdf2Sync(replacement, salt, 100_000, 32, 'sha256').toString('hex');
    env.PROMO_PAGES_ACCESS_HASH = `${salt.toString('hex')}:${digest}`;
    assert.equal((await shortLogin()).status, 401);
    assert.equal((await request('/manage', { headers: { cookie: renewedSession } })).status, 401);
    assert.equal((await login(password)).status, 401);
    assert.equal((await login(replacement.toUpperCase())).status, 401);
    assert.equal((await login(replacement, 'https://preview.newisland.pages.dev')).status, 403);
    assert.equal((await login(replacement)).status, 200);
    delete env.PROMO_PAGES_ACCESS_HASH;
    assert.equal((await (await request('')).json()).canSignIn, false);
  } finally {
    sqlite.close();
  }
});

test('legacy poster is kept when its island film is replaced and freed after the last reference changes', async () => {
  const sqlite = new DatabaseSync(':memory:');
  try {
    sqlite.exec(sql('0003_promo.sql') + sql('0004_promo_sessions.sql'));
    sqlite.prepare('INSERT INTO promo_items VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, '原本的短片', 'video', 'origin/asset', 'origin/poster', 12, 7, 1, 'original');
    const disabled = 'a1000000-a200-a300-a400-a59999999999';
    sqlite.prepare('INSERT INTO promo_items VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(disabled, '已停用的海報', 'image', 'disabled/image', 'disabled/image', 8, 14, 0, 'disabled');
    sqlite.exec(sql('0007_promo_channels.sql') + sql('0008_promo_video_uploads.sql'));
    sqlite.prepare('INSERT INTO promo_sessions VALUES (?, ?, ?)').run(
      createHash('sha256').update(token).digest('hex'), 'qa', Date.now() + 60000);

    const deleted = [];
    const env = {
      PROMO_LOCAL_AUTH: '1', PROMO_ADMIN_EMAIL: 'qa@example.test',
      PROMO_MEDIA: {
        async put() {},
        async delete(keys) { deleted.push(...[keys].flat()); }
      },
      DB: {
        prepare(query) {
          const statement = sqlite.prepare(query);
          function bind(...args) {
            return { first: async () => statement.get(...args), all: async () => ({ results: statement.all(...args) }) };
          }
          return { bind, ...bind() };
        }
      }
    };
    const request = (path, init = {}) => {
      const url = new URL(path, 'http://localhost');
      return promotion(new Request(url, {
        ...init, headers: { 'oai-authenticated-user-id': 'qa', 'oai-authenticated-user-email': 'qa@example.test', cookie: '__atlas_promo=' + token, ...init.headers }
      }), env, url);
    };
    const before = await (await request('/api/promo')).json();
    assert.equal(before.items.length, 1);
    assert.equal(before.screenItems.length, 1);
    assert.equal(before.screenItems[0].id, id);
    assert.notEqual(before.items[0].id, id);
    assert.equal(before.items[0].kind, 'image');
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM promo_items WHERE enabled=0').get().n, 2);

    const newImage = channel => {
      const form = new FormData();
      form.set('channel', channel);
      form.set('title', channel);
      form.set('asset', new File([new Uint8Array([255, 216, 255])], 'art.jpg'));
      return form;
    };
    const replace = (item, channel) => request('/api/promo/manage/' + item, { method: 'POST', body: newImage(channel) });
    assert.equal((await replace(id, 'carousel')).status, 400);
    assert.equal((await replace(id, 'screen')).status, 200);
    assert.deepEqual(deleted, ['origin/asset']);
    assert.equal((await replace(before.items[0].id, 'carousel')).status, 200);
    assert.deepEqual(deleted, ['origin/asset', 'origin/poster']);
    assert.deepEqual(sqlite.prepare('SELECT title, rank, enabled FROM promo_items WHERE enabled=1 ORDER BY channel').all()
      .map(row => [row.title, row.rank, row.enabled]), [['carousel', 7, 1], ['screen', 7, 1]]);

    const linked = await request('/api/promo/manage', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: '直連影片', channel: 'screen', kind: 'video', source: 'https://assets.example.test/video.mp4?a=1' })
    });
    assert.equal(linked.status, 201);
    const { item } = await linked.json();
    assert.equal(item.src, 'https://assets.example.test/video.mp4?a=1');
    assert.equal(item.poster, null);
    assert.equal(item.source, 'link');
    assert.equal((await request('/api/promo/manage/' + item.id, { method: 'DELETE', headers: { 'if-match': 'old' } })).status, 409);
    assert.equal((await request('/api/promo/manage/' + item.id, { method: 'DELETE', headers: { 'if-match': item.version } })).status, 200);
    assert.ok(!(await (await request('/api/promo')).json()).screenItems.some(row => row.id === item.id));
    assert.deepEqual(deleted, ['origin/asset', 'origin/poster']);

    const addLink = (source, kind, channel = 'screen') => request('/api/promo/manage', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'YouTube 測試', channel, source, kind })
    });
    const code = 'M7lc1UVf-VE';
    const youtubeLink = `https://youtu.be/${code}?si=example`;
    const youtube = await addLink(youtubeLink, 'youtube');
    assert.equal(youtube.status, 201);
    const { item: savedVideo } = await youtube.json();
    assert.equal(savedVideo.kind, 'video');
    assert.equal(savedVideo.youtubeId, code);
    assert.equal(savedVideo.src, `https://www.youtube.com/watch?v=${code}`);
    assert.equal(savedVideo.poster, null);
    assert.equal((await addLink(youtubeLink, 'image', 'carousel')).status, 400);
    assert.equal((await addLink('https://example.test/video.mp4', 'youtube')).status, 400);
    sqlite.prepare('UPDATE promo_items SET source_url=?, kind=? WHERE id=?').run(youtubeLink, 'image', savedVideo.id);
    const fromLegacyLink = (await (await request('/api/promo')).json()).screenItems.find(row => row.id === savedVideo.id);
    assert.equal(fromLegacyLink.youtubeId, code);
    assert.equal(fromLegacyLink.kind, 'video');
  } finally {
    sqlite.close();
  }
});
