import { readLocal } from './ui.js';

export const accessSettingsKey = 'scu-atlas-access-v1';
const legacySettingsKey = 'hr-a11y-v1';
const readingSizes = new Map([['normal', 1], ['large', 1.25], ['extra', 1.5], ['max', 2]]);

export function readAccessSettings() {
  return { ...readLocal(legacySettingsKey, {}), ...readLocal(accessSettingsKey, {}) };
}

export function applyReadingPreferences({ size, contrast }) {
  const root = document.documentElement;
  const scale = String(readingSizes.get(size) ?? 1);
  const sizeChanged = root.style.getPropertyValue('--reading-scale') !== scale;
  root.style.setProperty('--reading-scale', scale);
  root.toggleAttribute('data-enlarged-text', scale !== '1');
  root.classList.toggle('high-contrast', Boolean(contrast));
  document.body.classList.toggle('high-contrast', Boolean(contrast));
  return sizeChanged;
}

export function readingSizeOptions(size) {
  return Array.from(readingSizes, ([value, scale]) =>
    `<option value="${value}" ${size === value ? 'selected' : ''}>${scale * 100}%</option>`).join('');
}

export function readingPreferenceFields({ size, contrast }) {
  return `<label class="checkbox"><input name="contrast" type="checkbox" ${contrast ? 'checked' : ''}> 高對比配色</label>
    <label>閱讀字級<select name="size">${readingSizeOptions(size)}</select></label>`;
}

export function watchReadingPreferences(refresh) {
  window.addEventListener('storage', ({ key }) => {
    if (key === null || key === accessSettingsKey || key === legacySettingsKey) refresh(readAccessSettings());
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) refresh(readAccessSettings());
  });
}
