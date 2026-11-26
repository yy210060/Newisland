import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { promotion } from '../worker/promo.js';

const sql = name => readFileSync(new URL('../migrations/' + name, import.meta.url), 'utf8');
const id = 'a1000000-a200-a300-a400-a50000000000';
const token = 'a'.repeat(64);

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
  } finally {
    sqlite.close();
  }
});
