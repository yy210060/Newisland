const cookieName = '__atlas_promo';
const sessionAge = 8 * 60 * 60;
const rounds = 100_000;
const encoder = new TextEncoder();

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

function tokenFrom(request) {
  return request.headers.get('cookie')?.match(/(?:^|;\s*)__atlas_promo=([0-9a-f]{64})(?:;|$)/)?.[1];
}

function sessionCookie(url, token, duration) {
  const secure = url.protocol === 'https:' ? '; Secure' : '';
  return `${cookieName}=${token}; Max-Age=${duration}; Path=/api/promo; HttpOnly; SameSite=Strict${secure}`;
}

async function matchesPassword(password, configured) {
  if (typeof password !== 'string' || !password.length || password.length > 128 || !/^[0-9a-f]{32}:[0-9a-f]{64}$/.test(configured ?? '')) return false;
  const [salt, expected] = configured.split(':');
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const saltBytes = Uint8Array.from(salt.match(/../g), code => Number.parseInt(code, 16));
  const actual = hex(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: saltBytes, iterations: rounds }, key, 256)));
  let different = 0;
  for (let i = 0; i < actual.length; i++) different |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  return different === 0;
}

export async function hasSession(request, env, owner) {
  const token = owner && tokenFrom(request);
  if (!token) return false;
  return Boolean(await env.DB.prepare('SELECT 1 FROM promo_sessions WHERE token_hash = ? AND owner_id = ? AND expires > ?')
    .bind(await digest(token), owner, Date.now()).first());
}

export async function revokeSession(request, env, owner, url) {
  const token = tokenFrom(request);
  if (token && owner) await env.DB.prepare('DELETE FROM promo_sessions WHERE token_hash = ? AND owner_id = ?')
    .bind(await digest(token), owner).run();
  return sessionCookie(url, '', 0);
}

export async function startSession(request, env, owner, url) {
  const value = await request.json();
  const passwordOk = await matchesPassword(value?.password, env.PROMO_ADMIN_PASSWORD_HASH);
  if (!passwordOk || value?.username !== (env.PROMO_ADMIN_USERNAME ?? 'admin')) return null;
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const now = Date.now();
  const existing = tokenFrom(request);
  const statements = [env.DB.prepare('DELETE FROM promo_sessions WHERE expires <= ?').bind(now)];
  if (existing) statements.push(env.DB.prepare('DELETE FROM promo_sessions WHERE token_hash = ? AND owner_id = ?').bind(await digest(existing), owner));
  statements.push(env.DB.prepare('INSERT INTO promo_sessions (token_hash, owner_id, expires) VALUES (?, ?, ?)')
    .bind(await digest(token), owner, now + sessionAge * 1000));
  await env.DB.batch(statements);
  return sessionCookie(url, token, sessionAge);
}
