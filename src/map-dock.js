import { $ } from './ui.js';

export function setupMapDock() {
  const panel = $('#tool-panel');
  const collapse = $('#collapse-tools');
  collapse.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    collapse.setAttribute('aria-expanded', String(!panel.hidden));
    collapse.setAttribute('aria-label', panel.hidden ? '更多地圖工具' : '收合地圖工具');
    collapse.title = collapse.getAttribute('aria-label');
  });
}
