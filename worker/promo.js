import { hasPromoDevice, hasSession, promoManager, revokeSession, startSession } from './promo-auth.js';
import { youtubeVideoId, youtubeWatchUrl } from '../src/youtube.js';

const MiB = 1024 * 1024;
const imageLimit = 8 * MiB;
export const promoImageRequestLimit = 9 * MiB;
const minPartSize = 8 * MiB;
const maxParts = 10_000;
const idPattern = '[0-9a-f-]{36}';

function json(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers } });
}
function error(message, status = 400) { return json({ error: message }, status); }

function record(row) {
  const base = `/api/promo/media/${row.id}`;
  const youtubeId = row.channel === 'screen' ? youtubeVideoId(row.source_url) : null;
  const kind = youtubeId ? 'video' : row.kind;
  return {
    id: row.id, title: row.title, kind, seconds: row.seconds,
    enabled: Boolean(row.enabled), version: row.version, channel: row.channel,
    source: row.source_url ? 'link' : 'file',
    src: youtubeId ? youtubeWatchUrl(youtubeId) : row.source_url || `${base}/asset?v=${row.version}`,
    poster: kind === 'image' ? row.source_url || `${base}/poster?v=${row.version}` : null,
    ...(youtubeId ? { youtubeId } : {})
  };
}

function byteType(bytes) {
  const head = String.fromCharCode(...bytes);
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg';
  if (bytes[0] === 137 && head.slice(1, 8) === 'PNG\r\n\x1a\n') return 'image/png';
  if (head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP') return 'image/webp';
  if (head.slice(4, 8) === 'ftyp' && head.slice(8, 12) !== 'qt  ') return 'video/mp4';
  return null;
}

function validChannel(channel) {
  return channel === 'carousel' || channel === 'screen';
}

function titleOf(name) {
  return typeof name === 'string' ? [...name.trim()].slice(0, 80).join('') : '';
}

const getItem = (db, id) => db.prepare('SELECT * FROM promo_items WHERE id=?').bind(id).first();
const getUpload = (db, id) => db.prepare('SELECT * FROM promo_uploads WHERE id=?').bind(id).first();
const videoKey = ({ item_id, id }) => `${item_id}/${id}/asset`;

async function releaseKey(env, key) {
  if (!key) return;
  const referenced = await env.DB.prepare('SELECT id FROM promo_items WHERE asset=? OR poster=? LIMIT 1').bind(key, key).first();
  if (!referenced) await env.PROMO_MEDIA.delete(key);
}

async function releaseMedia(env, previous) {
  for (const key of new Set([previous.asset, previous.poster])) {
    if (!key) continue;
    try { await releaseKey(env, key); }
    catch { await env.DB.prepare('INSERT OR IGNORE INTO promo_media_cleanup(key) VALUES(?)').bind(key).run(); }
  }
}

async function publish(env, { id, version, channel, title, kind, asset = '', poster = '', source = null, previous }) {
  const seconds = kind === 'video' ? 0 : 8;
  const db = env.DB;
  const row = previous
    ? await db.prepare(`UPDATE promo_items SET title=?,kind=?,asset=?,poster=?,seconds=?,version=?,source_url=?
        WHERE id=? AND version=? RETURNING *`)
      .bind(title, kind, asset, poster, seconds, version, source, id, previous.version).first()
    : await db.prepare(`INSERT OR IGNORE INTO promo_items(id,title,kind,asset,poster,seconds,version,channel,source_url,rank)
        VALUES(?,?,?,?,?,?,?,?,?,(SELECT coalesce(max(rank)+1,0) FROM promo_items WHERE channel=?)) RETURNING *`)
      .bind(id, title, kind, asset, poster, seconds, version, channel, source, channel).first();
  if (row && previous) await releaseMedia(env, previous).catch(() => {});
  return row;
}

async function saveMaterial(request, env, previous) {
  let data;
  const multipart = request.headers.get('content-type')?.startsWith('multipart/form-data');
  try { data = multipart ? Object.fromEntries(await request.formData()) : await request.json(); }
  catch { return error('無法讀取素材資料。'); }
  if (!data || typeof data !== 'object') return error('無法讀取素材資料。');
  const channel = previous?.channel ?? data.channel ?? 'screen';
  if (!validChannel(channel) || data.channel !== undefined && data.channel !== channel) return error('請選擇素材播放位置。');
  const title = titleOf(data.title);
  if (!title) return error('請填寫素材標題。');
  const id = previous?.id ?? crypto.randomUUID();
  const version = crypto.randomUUID();
  let input = { id, version, channel, title, previous };
  if (multipart) {
    if (!env.PROMO_MEDIA) return error('素材儲存服務暫時無法連線。', 503);
    const file = data.asset;
    if (!(file instanceof File) || !file.size) return error('請選擇素材。');
    if (file.size > imageLimit) return error('圖片超過 8 MB。', 413);
    const type = byteType(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
    if (!type?.startsWith('image/')) return error('請使用 JPEG、PNG 或 WebP 圖片。');
    const asset = `${id}/${version}/asset`;
    await env.PROMO_MEDIA.put(asset, file, { httpMetadata: { contentType: type } });
    input = { ...input, kind: 'image', asset, poster: asset };
  } else {
    let link;
    if (typeof data.source !== 'string' || data.source.length > 4096) return error('請輸入素材的 HTTPS 連結。');
    try { link = new URL(data.source); } catch { return error('請輸入素材的 HTTPS 連結。'); }
    if (link.protocol !== 'https:' || link.username || link.password) return error('請輸入素材的 HTTPS 連結。');
    const youtubeId = youtubeVideoId(link);
    if (data.kind === 'youtube' && !youtubeId) return error('請貼上單一 YouTube 影片的連結。');
    if (youtubeId && channel === 'carousel') return error('YouTube 影片請加入「島上大螢幕」。');
    const kind = youtubeId ? 'video' : data.kind;
    if (kind !== 'image' && kind !== 'video' || channel === 'carousel' && kind !== 'image') return error('請選擇此播放位置支援的素材類型。');
    input = { ...input, kind, source: youtubeId ? youtubeWatchUrl(youtubeId) : link.href };
  }
  let row;
  try {
    row = await publish(env, input);
  } finally {
    if (!row && input.asset) await releaseMedia(env, input).catch(() => {});
  }
  return row ? json({ item: record(row) }, previous ? 200 : 201) : error('素材已被更新，請重新整理。', 409);
}

async function beginVideo(request, env) {
  const data = await request.json();
  const title = titleOf(data?.title);
  const size = data?.size;
  if (!title || data.channel !== 'screen' || !Number.isSafeInteger(size) || size < 12) return error('請填寫標題並選擇 MP4 影片。');
  const previous = data.item ? await getItem(env.DB, data.item) : null;
  if (data.item && (!previous || previous.channel !== 'screen')) return error('找不到素材。', 404);
  if (data.version && previous?.version !== data.version) return error('素材已被更新，請重新整理。', 409);
  const row = { id: crypto.randomUUID(), item_id: previous?.id ?? crypto.randomUUID() };
  const partSize = Math.max(minPartSize, Math.ceil(size / (maxParts * MiB)) * MiB);
  const upload = await env.PROMO_MEDIA.createMultipartUpload(videoKey(row), { httpMetadata: { contentType: 'video/mp4' } });
  try {
    await env.DB.prepare(`INSERT INTO promo_uploads(id,upload_id,item_id,base_version,channel,title,size,part_size,updated_at)
      VALUES(?,?,?,?,?,?,?,?,?)`).bind(row.id, upload.uploadId, row.item_id, previous?.version ?? null, 'screen', title, size, partSize, Date.now()).run();
  } catch (exception) {
    await upload.abort().catch(() => {});
    throw exception;
  }
  return json({ upload: row.id, partSize }, 201);
}

async function savePart(request, env, row, number) {
  const count = Math.ceil(row.size / row.part_size);
  if (row.finishing || number > count || number < 1 || !request.body) return error('無法接收這段影片。', 409);
  const bytes = Math.min(row.part_size, row.size - (number - 1) * row.part_size);
  const supplied = request.headers.get('content-length');
  if (supplied !== null && Number(supplied) !== bytes) return error('影片分段長度不符。');
  const target = env.PROMO_MEDIA.resumeMultipartUpload(videoKey(row), row.upload_id);
  let part;
  if (typeof FixedLengthStream === 'function') {
    const stream = new FixedLengthStream(bytes);
    [part] = await Promise.all([target.uploadPart(number, stream.readable), request.body.pipeTo(stream.writable)]);
  } else {
    const data = await request.arrayBuffer();
    if (data.byteLength !== bytes) return error('影片分段長度不符。');
    part = await target.uploadPart(number, data);
  }
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO promo_upload_parts(upload,number,etag) VALUES(?,?,?)
      ON CONFLICT(upload,number) DO UPDATE SET etag=excluded.etag`).bind(row.id, number, part.etag),
    env.DB.prepare('UPDATE promo_uploads SET updated_at=? WHERE id=?').bind(Date.now(), row.id)
  ]);
  return json({ ok: true });
}

async function finishVideo(env, row) {
  const { DB: db, PROMO_MEDIA: bucket } = env;
  const key = videoKey(row);
  const version = row.id;
  const previous = await getItem(db, row.item_id);
  const forget = () => db.prepare('DELETE FROM promo_uploads WHERE id=?').bind(row.id).run();
  if (previous?.version === version) {
    await forget();
    return json({ item: record(previous) });
  }
  if ((previous?.version ?? null) !== row.base_version) return error('素材已被更新，請重新整理。', 409);
  const { results } = await db.prepare('SELECT number,etag FROM promo_upload_parts WHERE upload=? ORDER BY number').bind(row.id).all();
  const count = Math.ceil(row.size / row.part_size);
  if (results.length !== count || results.some((part, i) => part.number !== i + 1)) return error('影片仍有分段尚未上傳。', 409);
  const draft = await db.prepare('UPDATE promo_uploads SET finishing=1,updated_at=? WHERE id=? RETURNING id').bind(Date.now(), row.id).first();
  if (!draft) return error('找不到上傳工作。', 404);
  if (!await bucket.head(key)) {
    try {
      await bucket.resumeMultipartUpload(key, row.upload_id).complete(results.map(part => ({ partNumber: part.number, etag: part.etag })));
    } catch (exception) {
      if (!await bucket.head(key)) throw exception;
    }
  }
  const header = await bucket.get(key, { range: { offset: 0, length: Math.min(row.size, 16) } });
  if (!header || header.size !== row.size || byteType(new Uint8Array(await header.arrayBuffer())) !== 'video/mp4') {
    await forget();
    await releaseMedia(env, { asset: key });
    return error('檔案格式不符，請使用 MP4 影片。');
  }
  const item = await publish(env, { id: row.item_id, version, channel: row.channel, title: row.title, kind: 'video', asset: key, previous });
  const saved = item ?? await getItem(db, row.item_id);
  await forget();
  if (saved?.version !== version) {
    await releaseMedia(env, { asset: key });
    return error('素材已被更新，請重新整理。', 409);
  }
  return json({ item: record(saved) }, previous ? 200 : 201);
}

async function discardUpload(env, row) {
  const key = videoKey(row);
  await env.PROMO_MEDIA.resumeMultipartUpload(key, row.upload_id).abort().catch(() => {});
  await releaseMedia(env, { asset: key });
}

export async function cleanPromotion(env, now = Date.now()) {
  if (!env.DB || !env.PROMO_MEDIA) return;
  const db = env.DB;
  const old = now - 48 * 60 * 60 * 1000;
  const { results: drafts } = await db.prepare('SELECT * FROM promo_uploads WHERE updated_at<? LIMIT 20').bind(old).all();
  for (const row of drafts) {
    const deleted = await db.prepare('DELETE FROM promo_uploads WHERE id=? AND updated_at<? RETURNING id').bind(row.id, old).first();
    if (deleted) await discardUpload(env, row).catch(() => {});
  }
  const { results: keys } = await db.prepare('SELECT key FROM promo_media_cleanup LIMIT 30').all();
  for (const { key } of keys) {
    try {
      await releaseKey(env, key);
      await db.prepare('DELETE FROM promo_media_cleanup WHERE key=?').bind(key).run();
    } catch { /* The following scheduled run can retry the key. */ }
  }
}

async function update(request, db, row) {
  const change = await request.json();
  if (typeof change?.enabled === 'boolean') {
    await db.prepare('UPDATE promo_items SET enabled = ? WHERE id = ?').bind(Number(change.enabled), row.id).run();
  } else if (change?.move === 'up' || change?.move === 'down') {
    const { results } = await db.prepare('SELECT id,rank FROM promo_items WHERE channel=? ORDER BY rank,id').bind(row.channel).all();
    const index = results.findIndex(item => item.id === row.id);
    const nearby = results[index + (change.move === 'up' ? -1 : 1)];
    if (index >= 0 && nearby) await db.batch([
      db.prepare('UPDATE promo_items SET rank = ? WHERE id = ?').bind(nearby.rank, row.id),
      db.prepare('UPDATE promo_items SET rank = ? WHERE id = ?').bind(results[index].rank, nearby.id)
    ]);
  } else return error('請選擇素材的播放狀態或排序。');
  return json({ ok: true });
}

function byteRange(header, size) {
  if (!header) return null;
  const match = header.match(/^bytes=(\d*)-(\d*)$/);
  if (!match || (!match[1] && !match[2])) return false;
  const offset = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(end) || offset < 0 || end < offset || offset >= size) return false;
  return { offset, length: end - offset + 1, end };
}

async function media(request, bucket, row, field) {
  const key = field === 'poster' ? row.poster : row.asset;
  if (!key) return error('找不到素材。', 404);
  const meta = await bucket.head(key);
  if (!meta) return error('找不到素材。', 404);
  const range = byteRange(request.headers.get('range'), meta.size);
  const headers = new Headers({
    'content-type': meta.httpMetadata?.contentType ?? 'application/octet-stream',
    'accept-ranges': 'bytes', 'cache-control': row.enabled ? 'private, max-age=120' : 'no-store', 'x-content-type-options': 'nosniff'
  });
  if (range === false) {
    headers.set('content-range', `bytes */${meta.size}`);
    return new Response(null, { status: 416, headers });
  }
  headers.set('content-length', String(range?.length ?? meta.size));
  if (range) headers.set('content-range', `bytes ${range.offset}-${range.end}/${meta.size}`);
  if (request.method === 'HEAD') return new Response(null, { status: range ? 206 : 200, headers });
  const item = await bucket.get(key, range ? { range: { offset: range.offset, length: range.length } } : undefined);
  if (!item) return error('找不到素材。', 404);
  return new Response(item.body, { status: range ? 206 : 200, headers });
}

export async function promotion(request, env, url) {
  const key = url.pathname;
  const manager = promoManager(request, env, url);
  const owner = manager?.id;
  const read = ['GET', 'HEAD'].includes(request.method);
  if (key === '/api/promo/login' && request.method === 'POST') {
    if (!owner) return error('只有島嶼管理者可以登入。', 403);
    if (!manager.hash) return error('素材登入暫時無法使用。', 503);
    const cookies = await startSession(request, env, manager, url);
    if (!cookies) return error('帳號或密碼不正確。', 401);
    const response = json({ canManage: true, deviceAuthorized: manager.standalone || undefined });
    for (const cookie of cookies) response.headers.append('set-cookie', cookie);
    return response;
  }
  if (key === '/api/promo/logout' && request.method === 'POST') {
    return json({ canManage: false }, 200, { 'set-cookie': await revokeSession(request, env, owner, url) });
  }
  if (key === '/api/promo' && request.method === 'GET') {
    const rows = await env.DB.prepare('SELECT * FROM promo_items WHERE enabled = 1 ORDER BY rank,id').all();
    return json({
      items: rows.results.filter(row => row.channel === 'carousel').map(record),
      screenItems: rows.results.filter(row => row.channel === 'screen').map(record),
      canSignIn: Boolean(owner), canManage: await hasSession(request, env, owner),
      ...(manager?.standalone ? { deviceAuthorized: await hasPromoDevice(request, env, manager) } : {})
    });
  }
  if (key.startsWith('/api/promo/manage') && (!owner || !await hasSession(request, env, owner))) {
    return owner ? error('請先登入素材管理。', 401) : error('只有島嶼管理者可以管理宣傳素材。', 403);
  }
  if (key === '/api/promo/manage' && request.method === 'GET') {
    const channel = url.searchParams.get('channel') ?? 'screen';
    if (!validChannel(channel)) return error('找不到這個素材清單。');
    const rows = await env.DB.prepare('SELECT * FROM promo_items WHERE channel=? ORDER BY rank,id').bind(channel).all();
    return json({ items: rows.results.map(record) });
  }
  if (key === '/api/promo/manage' && request.method === 'POST') return saveMaterial(request, env, null);
  if (key === '/api/promo/manage/uploads' && request.method === 'POST') {
    if (!env.PROMO_MEDIA) return error('素材儲存服務暫時無法連線。', 503);
    return beginVideo(request, env);
  }
  const draft = key.match(new RegExp(`^/api/promo/manage/uploads/(${idPattern})(?:/(complete|parts/(\\d{1,5})))?$`));
  if (draft) {
    if (!env.PROMO_MEDIA) return error('素材儲存服務暫時無法連線。', 503);
    const row = await getUpload(env.DB, draft[1]);
    if (!row && draft[2] === 'complete' && request.method === 'POST') {
      const published = await env.DB.prepare('SELECT * FROM promo_items WHERE version=?').bind(draft[1]).first();
      if (published) return json({ item: record(published) });
    }
    if (!row) return error('找不到上傳工作。', 404);
    if (request.method === 'PUT' && draft[3]) return savePart(request, env, row, Number(draft[3]));
    if (request.method === 'POST' && draft[2] === 'complete') return finishVideo(env, row);
    if (request.method === 'DELETE' && !draft[2]) {
      const deleted = await env.DB.prepare('DELETE FROM promo_uploads WHERE id=? AND finishing=0 RETURNING id').bind(row.id).first();
      if (!deleted) return error('正在完成上傳，請稍候。', 409);
      await discardUpload(env, row);
      return json({ ok: true });
    }
    return error('不支援此操作。', 405);
  }
  const item = key.match(/^\/api\/promo\/(media|manage)\/([0-9a-f-]{36})(?:\/(asset|poster))?$/);
  if (!item) return error('找不到宣傳素材。', 404);
  const row = await env.DB.prepare('SELECT * FROM promo_items WHERE id = ?').bind(item[2]).first();
  if (!row || !row.enabled && item[1] === 'media' && !await hasSession(request, env, owner)) return error('找不到宣傳素材。', 404);
  if (item[1] === 'media' && read && item[3] && env.PROMO_MEDIA && !row.source_url) return media(request, env.PROMO_MEDIA, row, item[3]);
  if (item[1] === 'manage' && !item[3]) {
    if (request.method === 'POST') return saveMaterial(request, env, row);
    if (request.method === 'DELETE') {
      const version = request.headers.get('if-match') ?? row.version;
      const removed = await env.DB.prepare('DELETE FROM promo_items WHERE id=? AND version=? RETURNING *').bind(row.id, version).first();
      if (!removed) return error('素材已被更新，請重新整理。', 409);
      await releaseMedia(env, removed).catch(() => {});
      return json({ ok: true });
    }
    if (request.method === 'PATCH') return update(request, env.DB, row);
  }
  return error('不支援此操作。', 405);
}
