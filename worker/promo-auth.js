const cookieName = '__atlas_promo';
const deviceCookieName = '__Host-atlas_promo_device';
const sessionAge = 8 * 60 * 60;
const deviceAge = 365 * 24 * 60 * 60;
const rounds = 100_000;
const encoder = new TextEncoder();
const legacyAccessHash = /^[0-9a-f]{64}$/;
const saltedPasswordHash = /^[0-9a-f]{32}:[0-9a-f]{64}$/;

function hex(bytes) {
  return Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
}

async function digest(token) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(token))));
}

export function ownerId(request, env, url) {
  const hosted = url.hostname.endsWith('.chatgpt.site');
  const local = env.PROMO_LOCAL_AUTH === '1' && ['127.0.0.1', 'localhost'].includes(url.hostname);
  const owner = env.PROMO_ADMIN_EMAIL?.trim().toLowerCase();
  const identity = request.headers.get('oai-authenticated-user-id');
  const email = request.headers.get('oai-authenticated-user-email')?.trim().toLowerCase();
  return (hosted || local) && owner && owner === email && identity ? identity : null;
}

export function promoManager(request, env, url) {
  const owner = ownerId(request, env, url);
  if (owner) return { id: owner, hash: env.PROMO_ADMIN_PASSWORD_HASH, standalone: false };
  const hash = env.PROMO_PAGES_ACCESS_HASH;
  if (url.protocol !== 'https:' || url.hostname !== env.PROMO_PAGES_HOST) return null;
  if (!legacyAccessHash.test(hash ?? '') && !saltedPasswordHash.test(hash ?? '')) return null;
  // A new access key invalidates sessions issued under the previous key.
  const fingerprint = hash.split(':').at(-1).slice(0, 32);
  return { id: `pages-promo:${fingerprint}`, hash, standalone: true };
}

function tokenFrom(request, name = cookieName) {
  const pattern = new RegExp(`(?:^|;\\s*)${name}=([0-9a-f]{64})(?:;|$)`);
  return request.headers.get('cookie')?.match(pattern)?.[1];
}

function sessionCookie(url, token, duration, name = cookieName) {
  const secure = url.protocol === 'https:' ? '; Secure' : '';
  const path = name === deviceCookieName ? '/' : '/api/promo';
  return `${name}=${token}; Max-Age=${duration}; Path=${path}; HttpOnly; SameSite=Strict${secure}`;
}

function matchesHex(actual, expected) {
  let different = 0;
  for (let i = 0; i < actual.length; i++) different |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  return different === 0;
}

async function matchesPassword(password, configured) {
  if (typeof password !== 'string' || !password.length || password.length > 128 || !saltedPasswordHash.test(configured ?? '')) return false;
  const [salt, expected] = configured.split(':');
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const saltBytes = Uint8Array.from(salt.match(/../g), code => Number.parseInt(code, 16));
  const actual = hex(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: saltBytes, iterations: rounds }, key, 256)));
  return matchesHex(actual, expected);
}

async function validToken(request, env, owner, name) {
  const token = owner && tokenFrom(request, name);
  if (!token) return false;
  return Boolean(await env.DB.prepare('SELECT 1 FROM promo_sessions WHERE token_hash = ? AND owner_id = ? AND expires > ?')
    .bind(await digest(token), owner, Date.now()).first());
}

export function hasSession(request, env, owner) {
  return validToken(request, env, owner, cookieName);
}

export function hasPromoDevice(request, env, manager) {
  return validToken(request, env, manager.id + ':device', deviceCookieName);
}

export async function revokeSession(request, env, owner, url) {
  const token = tokenFrom(request);
  if (token && owner) await env.DB.prepare('DELETE FROM promo_sessions WHERE token_hash = ? AND owner_id = ?')
    .bind(await digest(token), owner).run();
  return sessionCookie(url, '', 0);
}

export async function startSession(request, env, manager, url) {
  const value = await request.json();
  const password = value?.password;
  if (value?.username !== (env.PROMO_ADMIN_USERNAME ?? 'admin')) return null;
  const usingRegisteredBrowser = manager.standalone && password === 'admin';
  if (usingRegisteredBrowser) {
    if (!await hasPromoDevice(request, env, manager)) return null;
  } else if (manager.standalone && legacyAccessHash.test(manager.hash)) {
    if (typeof password !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(password) || !matchesHex(await digest(password), manager.hash)) return null;
  } else if (!await matchesPassword(password, manager.hash)) return null;
  const owner = manager.id;
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const now = Date.now();
  const existing = tokenFrom(request);
  const statements = [env.DB.prepare('DELETE FROM promo_sessions WHERE expires <= ?').bind(now)];
  if (existing) statements.push(env.DB.prepare('DELETE FROM promo_sessions WHERE token_hash = ? AND owner_id = ?').bind(await digest(existing), owner));
  statements.push(env.DB.prepare('INSERT INTO promo_sessions (token_hash, owner_id, expires) VALUES (?, ?, ?)')
    .bind(await digest(token), owner, now + sessionAge * 1000));
  const cookies = [sessionCookie(url, token, sessionAge)];
  if (manager.standalone && !usingRegisteredBrowser && !await hasPromoDevice(request, env, manager)) {
    const device = hex(crypto.getRandomValues(new Uint8Array(32)));
    statements.push(env.DB.prepare('INSERT INTO promo_sessions (token_hash, owner_id, expires) VALUES (?, ?, ?)')
      .bind(await digest(device), owner + ':device', now + deviceAge * 1000));
    cookies.push(sessionCookie(url, device, deviceAge, deviceCookieName));
  }
  await env.DB.batch(statements);
  return cookies;
}
