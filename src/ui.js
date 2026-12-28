export const $ = (selector, root = document) => root.querySelector(selector);

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => entities[char]);

export function readLocal(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}

export function storeLocal(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); }
  catch { /* Storage can be disabled by the browser. */ }
}

export function externalLink([label, url], className = '') {
  return `<a class="${className}" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)} <span aria-hidden="true">↗</span></a>`;
}

export function announce(message) {
  // A modal dialog makes the background, including its live region, inert.
  const live = $('#dialog[open] #dialog-announcement') ?? $('#announcement');
  live.textContent = message;
}

export function updatePressed(button, on) {
  button.setAttribute('aria-pressed', String(on));
  button.classList.toggle('active', on);
}
