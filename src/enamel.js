// Each illustration lives once in the page. Repeated map pins only need a
// <use> reference, and the button text remains its accessible name.
export function badge(name, size = 24) {
  if (!/^[a-z-]+$/.test(name) || !Number.isFinite(size)) return '';
  return `<svg class="enamel-icon" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><use href="#enamel-${name}"/></svg>`;
}
