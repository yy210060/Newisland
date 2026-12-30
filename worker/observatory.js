// Store just curator changes and publication state. The eight base stories,
// coordinates and 3D scenes stay in the lazy viewer bundle.
import { regions, validateEdition } from '../src/observatory-rules.js';

const path = 'observatory/catalog-v1.json';
export const editionLimit = 20 * 1024;
const json = (data, status = 200) => Response.json(data, {
  status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }
});
const reject = (error, status = 400) => json({ error }, status);
const conflict = () => reject('展覽已更新。請重新整理後再編輯。', 409);

function initial() {
  return {recommended:'hk', entries:regions.map(id => ({key:id, id, state:'active'}))};
}

function publish(data, entry) {
  if (entry.state === 'active') return;
  for (const other of data.entries) {
    if (other.id === entry.id && other.state === 'active') other.state = 'archive';
  }
  entry.state = 'active';
}

function mutate(data, input) {
  const {action, key, id, edition} = input;
  const entry = data.entries.find(row => row.key === key);
  if (action === 'create') {
    if (!regions.includes(id)) return reject('找不到指定的展區。');
    const next = {id, key:crypto.randomUUID(), edition:validateEdition(edition)};
    data.entries.unshift(next);
    publish(data, next);
  } else {
    if (!entry) return reject('展覽不存在。', 404);
    switch (action) {
      case 'recommend':
        if (entry.state !== 'active') return reject('推薦展覽必須正在展出。');
        data.recommended = entry.id;
        break;
      case 'edit': entry.edition = validateEdition(edition); break;
      case 'archive': entry.state = 'archive'; break;
      case 'hide': entry.state = 'hidden'; break;
      case 'publish': publish(data, entry); break;
      default: return reject('請確認操作。');
    }
  }
  const current = data.entries.filter(row => row.state === 'active');
  if (!current.length) return reject('請至少保留一項展出中的專題。');
  if (!current.some(row => row.id === data.recommended)) data.recommended = current[0].id;
}

export async function observatory(request, bucket, admin = false) {
  if (request.method !== 'GET' && (!admin || request.method !== 'PUT')) return reject('不支援此操作。', 405);
  if (!bucket && admin) return reject('展覽儲存服務暫時無法連線。', 503);
  const object = await bucket?.get(path);
  const version = object?.etag ?? 'initial';
  const data = object ? await object.json() : initial();
  if (!admin) {
    const visible = state => data.entries.filter(entry => entry.state === state)
      .map(({key,id,edition}) => ({key,id,edition}));
    return json({recommended:data.recommended, items:visible('active'), archives:visible('archive')});
  }
  if (request.method === 'GET') return json({...data, version});
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return reject('請提交 JSON 格式。',415);
  const input = await request.arrayBuffer();
  if (input.byteLength > editionLimit) return reject('展覽文字與來源超過 20 KB。',413);
  const changes = JSON.parse(new TextDecoder().decode(input));
  if (changes?.version !== version) return conflict();
  try {
    const invalid = mutate(data, changes);
    if (invalid) return invalid;
  } catch (error) { return reject(error.message); }

  // Use conditional writes even on first creation. Two tabs can read the
  // same version before either one has finished saving.
  const saved = await bucket.put(path, JSON.stringify(data), {
    onlyIf: object ? {etagMatches:version} : {etagDoesNotMatch:'*'},
    httpMetadata: {contentType:'application/json'}
  });
  return saved ? json({...data, version:saved.etag}) : conflict();
}
