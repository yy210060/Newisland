import { badge } from './enamel.js';

const paths = {
  globe:'<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.25" ry="9.5"/><path d="M3 9h18M3 15h18"/>',
  camera: '<path d="m4 7 3 0 2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="4"/>',
  discover: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2.6 5.4L8 16l2.6-5.4Z"/>',
  binocular: '<path d="M2 15 5 6h4l2 9m2 0 2-9h4l3 9M10 11h4M6 4h2m8 0h2"/><circle cx="6.5" cy="16" r="4.5"/><circle cx="17.5" cy="16" r="4.5"/>',
  walk: '<circle cx="14" cy="4" r="2"/><path d="m6 13 1-4 5-1 4 4 3 .5M12 8l-2 7-1 4-4 2m6-9 5 5 1 5"/>',
  routes: '<circle cx="6" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M9 6h8a3 3 0 0 1 0 6H7a3 3 0 0 0 0 6h8"/>',
  map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4M16 3a4 4 0 0 1 0 8"/><circle cx="9" cy="7" r="4"/>',
  message: '<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l1.5-4A8.5 8.5 0 1 1 21 11.5Z"/><path d="M8 11h.01m4 0h.01m4 0h.01"/>',
  access: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="7" r="1"/><path d="m7 10 5 2 5-2m-5 2v3m-3 3 3-3 3 3"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="3"/>',
  play: '<path d="m8 5 12 7-12 7V5Z" fill="currentColor" stroke-width="0"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19m0-14-1.5 1.5m-11 11L5 19"/>',
  moon: '<path d="M20.8 14.1A8.8 8.8 0 1 1 9.9 3.2a7 7 0 0 0 10.9 10.9Z"/>',
  speaker: '<path d="M3 9h4l5-4v14l-5-4H3V9Zm13 0a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/>',
  silent: '<path d="M3 9h4l5-4v14l-5-4H3V9Zm13 1 5 5m0-5-5 5"/>',
  navigation: '<path d="m12 3 6 17-6-4-6 4 6-17Z" fill="currentColor" stroke-width="0"/>',
  mouse: '<rect x="7" y="3" width="10" height="18" rx="5"/><path d="M12 7v3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  maximize: '<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/>',
  minimize: '<path d="M4 8h4V4m12 4h-4V4M4 16h4v4m12-4h-4v4"/>',
  focus: '<path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3"/><circle cx="12" cy="12" r="3"/>',
  book: '<path d="M4 19a2 2 0 0 1 2-2h14M6 3h14v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm3 4h7m-7 4h5"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  chevron: '<path d="m9 18 6-6-6-6"/>',
  external: '<path d="M13 5h6v6m0-6-8 8m6 0v6H5V7h6"/>',
  bookmark: '<path d="M6 4h12v16l-6-4-6 4V4Z"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  check: '<path d="m5 12 5 5L20 7"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Zm9 9-9 5-9-5m18 4-9 5-9-5"/>',
  train: '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14m-7-8v8m-4 6-3 4m11-4 3 4m-10-7h.01m6 0h.01"/>',
  settings: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.5" fill="var(--control-fill, currentColor)"/><circle cx="15" cy="17" r="2.5" fill="var(--control-fill, currentColor)"/>',
  share: '<path d="M12 15V3m-4 4 4-4 4 4M5 12v8h14v-8"/>',
  home: '<path d="m3 10 9-7 9 7v10H3V10Zm6 10v-7h6v7"/>',
  cloud: '<path d="M7 18a4 4 0 1 1 .8-7.9 5 5 0 0 1 9.5 1.7A3 3 0 1 1 18 18H7Z"/>',
  anchor: '<circle cx="12" cy="5" r="2"/><path d="M12 7v14m-8-7a8 8 0 0 0 16 0m-12-3h8m-12 3v3m16-3v3"/>',
  keyboard: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h.01m4 0h.01m4 0h.01m3 0h.01M7 14h10"/>'
};
export const icon = (name, size = 20) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] ?? ''}</svg>`;
export function installIcons(root = document) {
  for (const el of root.querySelectorAll('[data-icon]')) {
    const name = el.dataset.icon;
    el.innerHTML = name.startsWith('enamel-') ? badge(name.slice(7)) : icon(name);
  }
}
