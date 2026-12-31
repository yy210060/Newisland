import {gardenCat} from '../src/pet-home.js';
import {gardenPolicy,savePolicy} from './garden-policy.js';
import {studio} from './resident-studio.js';
import {validateStyle} from '../src/studio-data.js';
import { weeklyNewsResponse } from './weekly-news.js';
import { editionLimit, observatory } from './observatory.js';
import { decorate, withHomes } from './home-store.js';
import { residentPhase } from '../src/life-data.js';
import { animals, animalsById, outfits, residents, residentsById } from '../src/citizens.js';
import { islandById } from '../src/islands.js';
import { advance, residentLedger, residentLife } from './resident-life.js';
import { promotion, promoImageRequestLimit } from './promo.js';
import { hasSession, ownerId, promoManager } from './promo-auth.js';
import { directForecast, parseWeather } from '../src/weather.js';

export { advance };
const clock = new TextEncoder();
const ownerCookie = 'atlas-owner';
const feedSize = 12;
const devOrigin = 'http://127.0.0.1:5173';

function json(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers } });
}
function reject(message, status = 400) { return json({ error: message }, status); }

async function ownerFor(request, create = false) {
  const cookie = request.headers.get('cookie') ?? '';
  let token = cookie.match(/(?:^|;\s*)atlas-owner=([0-9a-f]{64})(?:;|$)/)?.[1];
  let setCookie;
  if (!token && create) {
    token = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
    const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
    setCookie = `${ownerCookie}=${token}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax${secure}`;
  }
  if (!token) return { owner: null };
  const digest = await crypto.subtle.digest('SHA-256', clock.encode(token));
  const owner = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  return { owner, setCookie };
}

function text(value, max) {
  if (typeof value !== 'string') return '';
  return [...value.trim()].slice(0, max).join('');
}

function claimProfile(kind, value) {
  const nickname = text(value.nickname, 24);
  if (!nickname) return null;
  if (kind === 'animal') return { nickname, note: text(value.note, 180) };
  const interests = Array.isArray(value.interests)
    ? [...new Set(value.interests.filter(id => islandById.has(id) && id !== 'soochow'))].slice(0, 3) : [];
  return {
    nickname, message: text(value.message, 260), wishes: text(value.wishes, 180), interests,
    outfit: Object.hasOwn(outfits, value.outfit) ? value.outfit : 'ocean',
    rain: value.rain === 'coat' ? 'coat' : 'umbrella'
  };
}

// A release and a new claim can share a millisecond. Older profiles predate
// revisions and receive a UUID on their next write, without a data migration.
const claimVersion = "COALESCE(json_extract(profile, '$.revision'), 'legacy:' || updated)";
// Editing a biography or moving an admin listing must preserve the studio.
const retainStudio = "json_patch(?, CASE WHEN json_type(profile,'$.studio')='object' THEN json_object('studio',json_extract(profile,'$.studio')) ELSE '{}' END)";
const serializeClaim = profile => JSON.stringify({ ...profile, revision: crypto.randomUUID() });

const unavailable = () => reject('名單已變動，請重新整理後再操作。', 409);
async function claims(request, db, kind, bucket) {
  if (request.method === 'GET') {
    const { owner } = await ownerFor(request);
    const query = kind === 'resident'
      ? 'SELECT item, owner, profile, updated FROM claims WHERE kind = ? ORDER BY item'
      : `SELECT c.item, c.owner, c.profile, r.item AS companion
         FROM claims AS c LEFT JOIN claims AS r ON r.owner = c.owner AND r.kind = 'resident'
         WHERE c.kind = ? ORDER BY c.item`;
    const { results } = await db.prepare(query).bind(kind).all();
    return json({ records: results.map(row => {
      const profile = JSON.parse(row.profile);
      delete profile.mobility;
      if(kind==='resident'&&profile.studio){
        const {home,style}=profile.studio;
        if(home)profile.homeKey=home==='default'?'default':String(row.updated);
        if(style)profile.style=style;
        delete profile.studio;
      }
      delete profile.revision;
      return { id: row.item, ...profile, mine: row.owner === owner,
        ...(kind === 'animal' ? { companion: row.companion } : {}) };
    }) });
  }
  if (!['POST', 'PUT', 'DELETE'].includes(request.method)) return reject('不支援此操作。', 405);
  const value = await request.json();
  if (!value || typeof value !== 'object') return reject('請填寫有效資料。');
  const catalog = kind === 'resident' ? residentsById : animalsById;
  if (!catalog.has(value.id)) return reject('名冊中找不到這筆資料。', 404);
  if(kind==='animal'&&request.method==='POST'&&value.id===gardenCat&&!(await gardenPolicy(bucket)).open)
    return unavailable();
  const { owner, setCookie } = await ownerFor(request, request.method === 'POST');
  if (!owner) return reject('請從認領時使用的瀏覽器操作。', 403);
  if (request.method === 'DELETE') {
    const result = await db.prepare('DELETE FROM claims WHERE kind = ? AND item = ? AND owner = ?').bind(kind, value.id, owner).run();
    return result.meta.changes ? json({ ok: true }) : reject('只有認領者可解除。', 403);
  }
  const profile = claimProfile(kind, value);
  if (!profile) return reject('請輸入暱稱。');
  if(kind==='resident'&&request.method==='POST'&&value.createStudio===true){
    const style=value.style==null?null:validateStyle(catalog.get(value.id),value.style);
    if(value.style!=null&&!style)return reject('角色設計資料不正確。');
    profile.studio={home:'default',...(style?{style}:{})};
  }
  const serialized = serializeClaim(profile);
  if (request.method === 'POST') {
    const result = await db.prepare('INSERT OR IGNORE INTO claims(kind, item, owner, profile, updated) VALUES (?, ?, ?, ?, ?)')
      .bind(kind, value.id, owner, serialized, Date.now()).run();
    if (!result.meta.changes) return reject(kind === 'resident' ? '這位居民已有人認領，或你已認領另一位居民。' : '這隻毛孩已被認領。', 409);
    return json({ ok: true, id: value.id }, 201, setCookie ? { 'set-cookie': setCookie } : {});
  }
  const result = await db.prepare(`UPDATE claims SET profile = ${retainStudio}, updated = ? WHERE kind = ? AND item = ? AND owner = ?`)
    .bind(serialized, Date.now(), kind, value.id, owner).run();
  return result.meta.changes ? json({ ok: true, id: value.id }) : reject('只有認領者可編輯。', 403);
}

// The admin session is scoped to /api/promo. Never send the browser owner key
// to an editor or accept it back as part of a change.
async function manageClaims(request, db, bucket) {
  if (request.method === 'GET') {
    const { results } = await db.prepare(`SELECT kind, item, profile, ${claimVersion} AS version,
      owner LIKE 'manual:%' AS manual FROM claims ORDER BY kind, item`).all();
    return json({ garden:await gardenPolicy(bucket), records: results.map(row => ({
      ...claimProfile(row.kind, JSON.parse(row.profile)), id: row.item, version: row.version, manual: Boolean(row.manual)
    })) });
  }
  if (!['POST', 'PUT', 'DELETE'].includes(request.method)) return reject('不支援此操作。', 405);
  const value = await request.json();
  const id = value?.id;
  const item = residentsById.get(id) ?? animalsById.get(id);
  if (!item) return reject('找不到認領對象。', 404);
  const kind = item.kind === 'resident' ? 'resident' : 'animal';
  const conflict = () => reject('名單已變動，請重新整理後再操作。', 409);
  if (request.method !== 'POST' && typeof value.version !== 'string') return reject('缺少認領版本。');
  if (request.method === 'DELETE') {
    const result = await db.prepare(`DELETE FROM claims WHERE kind = ? AND item = ? AND ${claimVersion} = ?`)
      .bind(kind, id, value.version).run();
    return result.meta.changes ? json({ ok: true }) : conflict();
  }
  const profile = claimProfile(kind, value);
  if (!profile) return reject('請輸入暱稱。');
  const serialized = serializeClaim(profile);
  if (request.method === 'POST') {
    if(id===gardenCat&&!(await gardenPolicy(bucket)).open)return unavailable();
    // A manual listing belongs to no visitor, including the signed-in administrator.
    const result = await db.prepare('INSERT OR IGNORE INTO claims(kind, item, owner, profile, updated) VALUES (?, ?, ?, ?, ?)')
      .bind(kind, id, 'manual:' + crypto.randomUUID(), serialized, Date.now()).run();
    return result.meta.changes ? json({ ok: true, id }, 201) : conflict();
  }
  const target = value.target ?? id;
  if ((residentsById.get(target) ?? animalsById.get(target))?.kind !== item.kind)
    return reject('請選擇同類別的角色。');
  if(target===gardenCat&&id!==target&&!(await gardenPolicy(bucket)).open)return unavailable();
  // A single conditional update keeps the owner and companion links intact.
  // The primary key prevents overwriting a newly claimed destination.
  const result = await db.prepare(`UPDATE OR IGNORE claims SET item = ?, profile = ${retainStudio}, updated = ?
    WHERE kind = ? AND item = ? AND ${claimVersion} = ?`)
    .bind(target, serialized, Date.now(), kind, id, value.version).run();
  return result.meta.changes ? json({ ok: true, id: target }) : conflict();
}

async function plazaActor(request, env, url, { create = false, moderator = false } = {}) {
  return { ...await ownerFor(request, create), moderator: moderator || Boolean(ownerId(request, env, url)) };
}

function plazaEntry({ owner, ...entry }, actor) {
  return { ...entry, canDelete: actor.moderator || Boolean(owner && owner === actor.owner) };
}

async function deletePlaza(request, env, url, post, reply, moderator) {
  if (request.method !== 'DELETE') return reject('不支援此操作。', 405);
  if (!Number.isSafeInteger(post) || post < 1 || (reply !== undefined && (!Number.isSafeInteger(reply) || reply < 1)))
    return reject('找不到這則留言。', 404);
  const actor = await plazaActor(request, env, url, { moderator });
  const denied = () => reject('找不到可刪除的留言，或你沒有刪除權限。', 403);
  if (!actor.owner && !actor.moderator) return denied();
  const statement = reply === undefined
    ? env.DB.prepare('DELETE FROM plaza_messages WHERE id = ? AND (owner = ? OR ?)').bind(post, actor.owner, Number(actor.moderator))
    : env.DB.prepare('DELETE FROM plaza_replies WHERE post = ? AND id = ? AND (owner = ? OR ?)').bind(post, reply, actor.owner, Number(actor.moderator));
  return (await statement.run()).meta.changes ? json({ ok: true }) : denied();
}

async function replies(request, env, url, post, moderator) {
  const db = env.DB;
  if (!Number.isSafeInteger(post) || post < 1) return reject('找不到這則問題。', 404);
  if (request.method === 'GET') {
    if (!await db.prepare('SELECT id FROM plaza_messages WHERE id = ?').bind(post).first()) return reject('找不到這則問題。', 404);
    const after = Number(url.searchParams.get('after') ?? 0);
    if (!Number.isSafeInteger(after) || after < 0) return reject('無效的回覆頁碼。');
    const [actor, { results }] = await Promise.all([plazaActor(request, env, url, { moderator }),
      db.prepare('SELECT * FROM plaza_replies WHERE post = ? AND id > ? ORDER BY id LIMIT 21').bind(post, after).all()]);
    const entries = results.slice(0, 20).map(entry => plazaEntry(entry, actor));
    return json({ entries, next: results.length > 20 ? entries.at(-1).id : null });
  }
  if (request.method !== 'POST') return reject('不支援此操作。', 405);
  const value = await request.json();
  const nickname = text(value?.nickname, 24);
  const message = typeof value?.message === 'string' ? value.message.trim() : '';
  if (!nickname || [...message].length < 2 || [...message].length > 800 || value?.consent !== true)
    return reject('請填寫暱稱、輸入 2 至 800 字，並確認同意公開。');
  const actor = await plazaActor(request, env, url, { create: true });
  const entry = await db.prepare(`INSERT INTO plaza_replies(post, nickname, message, created, owner)
    SELECT id, ?, ?, ?, ? FROM plaza_messages WHERE id = ? RETURNING *`)
    .bind(nickname, message, Date.now(), actor.owner, post).first();
  if (!entry) return reject('找不到這則問題。', 404);
  return json({ entry: plazaEntry(entry, actor) }, 201, actor.setCookie ? { 'set-cookie': actor.setCookie } : {});
}

async function plaza(request, env, url, moderator) {
  const db = env.DB;
  if (request.method === 'GET') {
    const island = url.searchParams.get('topic') ?? 'all';
    const cursorValue = url.searchParams.get('before');
    const before = cursorValue ? Number(cursorValue) : Number.MAX_SAFE_INTEGER;
    if (!Number.isSafeInteger(before) || before < 1 || (island !== 'all' && !islandById.has(island))) return reject('留言篩選條件不正確。');
    const query = island === 'all'
      ? db.prepare('SELECT p.*, (SELECT count(*) FROM plaza_replies WHERE post = p.id) AS replies FROM plaza_messages p WHERE p.id < ? ORDER BY id DESC LIMIT ?').bind(before, feedSize + 1)
      : db.prepare('SELECT p.*, (SELECT count(*) FROM plaza_replies WHERE post = p.id) AS replies FROM plaza_messages p WHERE p.island = ? AND p.id < ? ORDER BY id DESC LIMIT ?').bind(island, before, feedSize + 1);
    const [actor, { results }] = await Promise.all([plazaActor(request, env, url, { moderator }), query.all()]);
    const entries = results.slice(0, feedSize).map(entry => plazaEntry(entry, actor));
    return json({ entries, next: results.length > feedSize ? entries.at(-1).id : null });
  }
  if (request.method !== 'POST') return reject('不支援此操作。', 405);
  const value = await request.json();
  const nickname = text(value?.nickname, 24);
  const message = typeof value?.message === 'string' ? value.message.trim() : '';
  if (!nickname || !islandById.has(value?.island) || [...message].length < 2 || [...message].length > 800 || value?.consent !== true)
    return reject('請填寫暱稱、選擇議題、輸入 2 至 800 字，並確認同意公開。');
  const actor = await plazaActor(request, env, url, { create: true });
  const entry = await db.prepare('INSERT INTO plaza_messages(nickname, island, message, created, owner) VALUES (?, ?, ?, ?, ?) RETURNING *')
    .bind(nickname, value.island, message, Date.now(), actor.owner).first();
  return json({ entry: plazaEntry(entry, actor) }, 201, actor.setCookie ? { 'set-cookie': actor.setCookie } : {});
}

async function life(env, url) {
  const resident = url.searchParams.get('resident');
  if (resident && !residentsById.has(resident)) return reject('查無居民帳本。', 404);
  if (env.RESIDENT_LEDGER) {
    const target = new URL('https://ledger.internal/life');
    if (resident) target.searchParams.set('resident', resident);
    const response = await residentLedger(env).fetch(target);
    // Pages and the persistent ledger can roll out independently. Keep financial
    // data authoritative but use the same timetable as the rendered scene.
    if (response.status === 200) {
      const snapshot = await response.json();
      const { epoch, now, travelEpoch } = snapshot;
      if (Number.isFinite(epoch) && Number.isFinite(now) && Array.isArray(snapshot.states)) {
        for (const state of snapshot.states) {
          const person = residentsById.get(state.id);
          if (!person) continue;
          delete state.outing;
          delete state.checkoutLane;
          Object.assign(state, residentPhase(person, residents.indexOf(person), epoch, now, travelEpoch));
        }
      }
      return json(await withHomes(env.DB,snapshot,resident));
    }
    if (response.status !== 425) return response;
  }
  if (!env.DB) return reject('居民帳本暫時無法連線。', 503);
  return json(await withHomes(env.DB,await residentLife(env.DB,resident,Date.now()),resident));
}

let weatherCache;
async function weather() {
  if (weatherCache && Date.now() - weatherCache.fetchedAt < 600_000) return json(weatherCache);
  try {
    const response = await fetch(directForecast, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error('weather_unavailable');
    weatherCache = parseWeather(await response.json());
    return json(weatherCache);
  } catch {
    return weatherCache ? json({ ...weatherCache, stale: true }) : reject('暫時讀不到台北天氣。', 503);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS?.fetch(request) ?? new Response('Not found', { status: 404 });
    const mutating = !['GET', 'HEAD'].includes(request.method);
    const origin = request.headers.get('origin');
    if (mutating && origin && origin !== url.origin && !(env.LOCAL_DEV === '1' && origin === devOrigin)) return reject('來源不符。', 403);
    const promoPath = url.pathname === '/api/promo' || url.pathname.startsWith('/api/promo/');
    const imageUpload = url.pathname.startsWith('/api/promo/manage') && request.method === 'POST' &&
      request.headers.get('content-type')?.startsWith('multipart/form-data');
    const videoPart = request.method === 'PUT' && /^\/api\/promo\/manage\/uploads\/[0-9a-f-]{36}\/parts\/\d{1,5}$/.test(url.pathname);
    const exhibitions = url.pathname === '/api/promo/observatory';
    const bodyLimit = imageUpload ? promoImageRequestLimit : exhibitions ? editionLimit : 10_000;
    if (mutating && !videoPart && Number(request.headers.get('content-length')) > bodyLimit) return reject('資料超出長度限制。', 413);
    if (url.pathname === '/api/weekly-news' && !mutating) return weeklyNewsResponse();
    if (url.pathname === '/api/weather' && !mutating) return weather();
    try {
      if (url.pathname === '/api/observatory') return await observatory(request, env.PROMO_MEDIA);
      if (url.pathname === '/api/life' && !mutating) return await life(env, url);
      if (!env.DB) return reject('共享服務暫時無法連線。', 503);
      const moderationPath = url.pathname === '/api/promo/plaza' || url.pathname.startsWith('/api/promo/plaza/');
      const claimManagement = url.pathname === '/api/promo/claims';
      const adoptionSetting = url.pathname === '/api/promo/claims/adoption';
      if (moderationPath || claimManagement || exhibitions || adoptionSetting) {
        const manager = promoManager(request, env, url);
        if (!await hasSession(request, env, manager?.id)) return reject('請先登入管理員帳號。', 401);
        if (exhibitions) return await observatory(request, env.PROMO_MEDIA, true);
        if (adoptionSetting) {
          if(request.method!=='PUT')return reject('不支援此操作。',405);
          if(request.headers.get('content-type')?.split(';')[0]!=='application/json')return reject('請提交 JSON 格式。',415);
          const data=await request.json();
          if(typeof data?.open!=='boolean'||!data.version)return reject('設定資料不正確。');
          if(!env.PROMO_MEDIA)return reject('暫時無法儲存設定。',503);
          const saved=await savePolicy(env.PROMO_MEDIA,data.open,data.version);
          return saved?json(saved):unavailable();
        }
        if (claimManagement) return await manageClaims(request, env.DB,env.PROMO_MEDIA);
        if (!['GET', 'DELETE'].includes(request.method)) return reject('不支援此操作。', 405);
      } else if (promoPath) return await promotion(request, env, url);
      if (['/api/home','/api/garage'].includes(url.pathname) && request.method === 'POST') {
        const input = await request.json();
        const {owner} = await ownerFor(request);
        if (!owner || !residentsById.has(input?.id) ||
          !await env.DB.prepare("SELECT 1 FROM claims WHERE kind='resident' AND item=? AND owner=?").bind(input.id,owner).first())
          return reject('只有這位居民的認領者可以操作。',403);
        if (url.pathname === '/api/garage') input.slot='motorcycle';
        else if(input.slot==='motorcycle') return reject('請至機車行選購。');
        const result = await decorate(env.DB,owner,input,async()=>{
          if (!env.RESIDENT_LEDGER) return (await residentLife(env.DB,input.id,Date.now())).states[0]?.balance;
          const response = await residentLedger(env).fetch('https://ledger.internal/life?resident='+input.id);
          if (!response.ok) return null;
          return (await response.json()).states.find(s=>s.id===input.id)?.balance;
        });
        return json(result,result.error?409:200);
      }
      if (url.pathname === '/api/studio') {
        const {owner}=await ownerFor(request);
        return await studio(request,url,env.DB,owner,json,reject,claimVersion);
      }
      if (url.pathname === '/api/residents') return await claims(request, env.DB, 'resident');
      if (url.pathname === '/api/animals/directory' && request.method==='GET') {
        // Everyone can visit every pet. Adoption eligibility is separate from
        // the public roster and still requires a vacancy in the claims table.
        const {open}=await gardenPolicy(env.PROMO_MEDIA);
        const ids=animals.map(item=>item.id);
        return json({ids,adoptionIds:ids.filter(id=>id!==gardenCat||open)});
      }
      if (url.pathname === '/api/animals') return await claims(request, env.DB, 'animal',env.PROMO_MEDIA);
      const plazaPath = moderationPath ? '/api' + url.pathname.slice('/api/promo'.length) : url.pathname;
      const message = plazaPath.match(/^\/api\/plaza\/(\d+)(?:\/replies\/(\d+))?$/);
      if (message) return await deletePlaza(request, env, url, Number(message[1]), message[2] && Number(message[2]), moderationPath);
      const thread = plazaPath.match(/^\/api\/plaza\/(\d+)\/replies$/);
      if (thread) return await replies(request, env, url, Number(thread[1]), moderationPath);
      if (plazaPath === '/api/plaza') return await plaza(request, env, url, moderationPath);
      if (url.pathname === '/api/health' && !mutating) return json({ ok: true, residents: residents.length, animals: animals.length });
      return reject('查無此服務。', 404);
    } catch (error) {
      if (error instanceof SyntaxError) return reject('資料格式有誤。');
      if (/D1.*daily.*(?:read|write).*limit|free tier daily row (?:read|write) limit/i.test(error.message)) {
        const reset = (Math.floor(Date.now() / 86_400_000) + 1) * 86_400_000;
        const seconds = Math.ceil((reset - Date.now()) / 1000);
        return json({ code: 'daily-limit', retryAt: reset, error: '共享資料已達今日免費額度，台灣時間上午 8 點會重新開放。' },
          503, { 'retry-after': String(seconds) });
      }
      console.error('Atlas API request failed', url.pathname, error.message);
      return reject('共享服務暫時無法連線，請稍後再試。', 503);
    }
  }
};
