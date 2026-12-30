import { badge } from './enamel.js';

// At map scale a single silhouette reads better than a second line of text.
// The public names stay in text nodes. Only these static drawings become HTML.
const special = { soochow: 'gate', plaza: 'duck', observatory: 'globe' };
// Simple die-cut silhouettes, tinted with the same colour as their district.
// Crowded views keep the tiny map key instead of shrinking the illustration.
const topics = {
  gender: '<circle cx="8" cy="8" r="7"/><path d="M4.5 6.1h7m-7 3.8h7" stroke-width="1.9"/>',
  justice: '<path d="M8 1v13M4 14h8M2 4h12M1 9l2-5 2 5m6 0 2-5 2 5" fill="none" stroke="#fff1c6"/><path d="M0 9h6a3 3 0 0 1-6 0m10 0h6a3 3 0 0 1-6 0" stroke="none"/>',
  migration: '<path d="M1 2q4 0 7 5 2-4 7-4-4 3-5 6l4 5-6-2-5 3 3-6z"/><path d="m5 6 3 3 4-3" fill="none" stroke="#fff6d6"/>',
  disability: '<circle cx="8" cy="3" r="2.2" stroke="none"/><path d="M2 6q6 2 12 0M8 7v3m-3 4 3-5 3 5" fill="none" stroke="var(--pin)" stroke-width="2.5"/>',
  children: '<path d="M7 11q4 6 8 1" fill="none" stroke="#ffefc1"/><path d="m1 4 8-3 4 6-6 5z"/><path d="m1 4 12 3-4-6-2 11" fill="#fff2c7" stroke-width=".9"/>',
  expression: '<path d="M4 2h8a3 3 0 0 1 3 3v4a3 3 0 0 1-3 3H8l-5 3v-3Q1 11 1 9V5a3 3 0 0 1 3-3z"/><path d="M5 6h6M5 9h3"/>',
  labor: '<path d="M2 11q0-8 6-8t6 8z"/><path d="M1 11h14v2H1zM6 8V2h4v6" fill="#ffdb88"/>',
  indigenous: '<circle cx="11" cy="4" r="3" fill="#ffe09a"/><path d="M1 13 6 3l4 6 2-2 3 6z"/><path d="m3 13 4-5 3 5" fill="#fff1c8"/>',
  housing: '<path d="M1 8 8 1l7 7h-2v6H3V8z"/><path d="M6 14V9h4v5" fill="#fff5d9"/>',
  environment: '<path d="M3 12Q0 4 14 1q0 14-11 11Z"/><path d="M1 15 10 6m-4 4V7" fill="none"/>',
  'transitional-justice': '<path d="M2 3h11v12H2z"/><path d="M5 1h9v12H5z" fill="#fff4d7"/><path d="M7 4h5M7 7h5m-5 3h3"/>'
};
const models = {
  school: 'book', hospital: 'health', fire: 'flame', police: 'shield',
  market: 'stall', tower: 'tower', office: 'tower', park: 'tree', court: 'ball',
  lookout: 'boat', airport: 'plane', housing: 'room', wheel: 'wheel',
  harbor: 'anchor', beach: 'beach', 'naha-airport': 'plane', kokusai: 'stall',
  makishi: 'stall', 'souvenir-shop': 'stall', shureimon: 'gate', yanbaru: 'boat',
  'village-home': 'room', 'village-store': 'stall', 'village-hall': 'gate',
  'village-workshop': 'work', 'village-garden': 'tree',
  'west-bay': 'train', promo: 'notice', 'red-tile-village': 'room', bridge: 'bridge'
};
const drawings = {
  health: '<path fill="#e85a40" d="M6 1.5h4V6h4.5v4H10v4.5H6V10H1.5V6H6z"/>',
  shield: '<path fill="#75add8" d="M8 1l6 2v4q0 4-6 8-6-4-6-8V3z"/><path d="M8 5v5M5.5 7.5h5" stroke="#fff" stroke-width="2"/>',
  flame: '<path fill="#ff713c" d="M7 1q5 2 4 7l2-2q4 9-5 9T4 6l1 2q3-3 2-7z"/><path fill="#ffe28b" d="M8 9q5 6 0 6T8 9z"/>',
  plane: '<path fill="#8bd1d9" d="M9 7l6 3v2L9 10v3l2 1v1l-3-1-3 1v-1l2-1v-3l-6 2v-2l6-3V3q1-4 2 0z"/>',
  tree: '<path d="M8 10v5M5 15h6"/><path fill="#70b592" d="M8 1l5 6h-2l3 5H2l3-5H3z"/>',
  tower: '<path fill="#7bc0bf" d="M5 14 3 4h10l-2 10zM3 14h10M8 1v3M4 7h8M5 10h6"/>',
  stall: '<path fill="#ffe29b" d="M3 6h10v8H3z"/><path fill="#e66d44" d="M3 2h10l2 5q-1 2-4 0-3 2-6 0-3 2-4 0z"/><path d="M6 11h4"/>',
  wheel: '<circle cx="8" cy="7" r="6" fill="#80c7cf"/><path d="M4 3l8 8M4 11l8-8M2 7h12M8 1v6M3 15l5-8 5 8"/>',
  ball: '<circle cx="8" cy="8" r="6.5" fill="#f6a552"/><path d="M3 3l10 10M3 13 13 3M8 1q-1 8 7 7M8 15q1-8-7-7"/>',
  beach: '<path fill="#f39644" d="M2 6q4-9 13 3z"/><path d="M8 8l-2 5M1 14q2-2 5 0t5 0 4 0"/>',
  anchor: '<path d="M8 5v9M1 9q7 10 14 0M5 7h6M1 11V9h2m10 0h2v2"/><circle cx="8" cy="3" r="2" fill="#f7c561"/>',
  work: '<path fill="#df9048" d="M2 5h12v9H2z"/><path d="M6 5V3h4v2M2 9h12M8 8v3"/>',
  notice: '<path fill="#ed8d4d" d="M1 6h4l9-4v11l-9-3H1zM4 10l1 4h2l-1-4"/>',
  bridge: '<path d="M1 11h14M4 3v11M12 3v11M1 9l3-5q4 9 8 0l3 5" stroke-width="1.6"/>'
};

export function islandMark(id) {
  if (special[id]) return badge(special[id], 16);
  const dot = '<span class="pin-dot" aria-hidden="true"></span>';
  if (!topics[id]) return dot;
  return '<svg class="topic-mark" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false" fill="var(--pin)" stroke="#10353c" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.15">' +
    topics[id] + '</svg>' + dot;
}

export function placeMark(place) {
  const symbol = place.range ? 'boat' : models[place.model ?? place.id];
  if (!symbol) return '';
  return drawings[symbol]
    ? '<svg class="site-mark" width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.3">' + drawings[symbol] + '</svg>'
    : badge(symbol, 14);
}
