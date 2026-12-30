import { stories } from './observatory-stories.js';
import { validateEdition } from './observatory-rules.js';

export function resolveEntry(entry) {
  const base = stories.find(item => item.id === entry.id);
  if (!base || typeof entry.key !== 'string' || !/^[a-z0-9-]{2,36}$/.test(entry.key)) throw new Error('Unknown exhibition');
  if (!entry.edition) return {...base, key:entry.key};
  const edition = validateEdition(entry.edition);
  return {...base, ...edition, key:entry.key,
    zh:{...base.zh, ...edition.zh}, en:{...base.en, ...edition.en}};
}

function resolveIndex(data) {
  const items = data.items.map(resolveEntry);
  if (!items.some(row => row.id === data.recommended)) throw new Error('Missing featured exhibition');
  return {recommended:data.recommended, items, archives:data.archives.map(resolveEntry)};
}

let snapshot, refreshAt = 0;
async function read() {
  try {
    const response = await fetch('/api/observatory', {credentials:'omit', signal:AbortSignal.timeout(5000)});
    if (response.ok) return resolveIndex(await response.json());
  } catch { /* The map is also available in static previews and offline. */ }
  return {recommended:'hk', items:stories.map(row => ({...row, key:row.id})), archives:[]};
}

export async function catalog(english = false) {
  // Both language views and simultaneous map controls share one request.
  if (!snapshot || Date.now() >= refreshAt) {
    refreshAt = Date.now() + 300_000;
    snapshot = read();
  }
  const {recommended, items, archives} = await snapshot;
  const local = ({zh, en, ...rest}) => ({...rest, ...(english ? en : zh)});
  return {recommended, items:items.map(local), archives:archives.map(local)};
}

export function resetCatalog() {
  snapshot = undefined;
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('observatory:change'));
}
