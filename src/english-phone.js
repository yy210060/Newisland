import { $ } from './ui.js';

// A short landscape viewport is still a phone. A narrow mouse window isn't.
export const phoneQuery = '(pointer: coarse) and (max-width: 650px), (pointer: coarse) and (max-width: 960px) and (max-height: 540px)';

export function setupEnglishPhone(updateLabels) {
  const media = matchMedia(phoneQuery);
  const root = document.documentElement;
  const header = $('.header-inner');
  const nav = $('.main-nav');
  const program = $('.program-link');
  const programName = program.lastChild.nodeValue;
  const promo = $('.header-actions .promo-entry');
  const restorePromo = promo.nextElementSibling;
  const menu = document.createElement('button');
  menu.type = 'button';
  menu.id = 'phone-menu';
  menu.className = 'button';
  menu.textContent = 'Menu';
  menu.setAttribute('aria-controls', nav.id);
  menu.setAttribute('aria-expanded', 'false');
  function close() {
    if (menu.getAttribute('aria-expanded') !== 'true') return;
    if (nav.contains(document.activeElement)) menu.focus({preventScroll:true});
    menu.setAttribute('aria-expanded', 'false');
  }
  menu.addEventListener('click', () => {
    if (menu.getAttribute('aria-expanded') === 'true') close();
    else menu.setAttribute('aria-expanded', 'true');
  });
  // Close before the delegated handler opens a dialog so focus can return
  // to its visible trigger after dismissal.
  header.addEventListener('click', event => {
    if (nav.contains(event.target)) close();
  });
  header.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      event.preventDefault();
      event.stopPropagation();
      close();
      menu.focus();
    }
  });
  function outside(event) {
    if (!header.contains(event.target)) close();
  }
  const panel = $('#tool-panel');
  const toggle = $('#collapse-tools');
  const quick = document.createElement('div');
  quick.className = 'phone-settings';
  const settings = ['weather', 'night', 'sound'].map(action => ({
    control: $('[data-action="' + action + '"]'),
    slot: document.createComment(action)
  }));
  function closeTools(event) {
    if (!panel.hidden && !$('#tool-dock').contains(event.target) && !event.target.closest('dialog')) toggle.click();
  }
  function sync() {
    close();
    root.toggleAttribute('data-en-phone', media.matches);
    if (media.matches) {
      program.lastChild.nodeValue = 'Program';
      program.setAttribute('aria-label', programName);
      nav.before(menu);
      nav.append(promo);
      // Reparent the live buttons, retaining playback state and listeners.
      for (const {control, slot} of settings) {
        control.replaceWith(slot);
        quick.append(control);
      }
      panel.prepend(quick);
      document.addEventListener('pointerdown', closeTools);
      document.addEventListener('pointerdown', outside);
      document.addEventListener('focusin', outside);
    } else if (menu.isConnected) {
      program.lastChild.nodeValue = programName;
      program.removeAttribute('aria-label');
      restorePromo.before(promo);
      for (const {control, slot} of settings) slot.replaceWith(control);
      quick.remove();
      document.removeEventListener('pointerdown', closeTools);
      menu.remove();
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    }
  }
  media.addEventListener('change', () => {
    sync();
    updateLabels();
  });
  sync();
}
