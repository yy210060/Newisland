import { t } from './language.js';
import { mainMapIslands, topicName } from './islands.js';
import { memorialId } from './memorial.js';

const artWidth = 2172, artHeight = 724;
const aspect = artWidth / artHeight;
const panelNames = ['west', 'center', 'east'];
const points = {
  soochow: [1116, 380], gender: [926, 175], justice: [1273, 190], migration: [1604, 224],
  disability: [429, 599], children: [467, 286], expression: [558, 385], labor: [186, 462],
  indigenous: [1341, 614], housing: [859, 552], environment: [238, 221],
  [memorialId]: [1627, 365], plaza: [749, 267], observatory: [1880, 335]
};
// Forecourt, stone bridge, market lane, school promenade, and the lower harbor quay.
const routes = [
  [[1015, 411], [1112, 413], [1209, 410]],
  [[1006, 508], [1024, 475], [1058, 450], [1100, 435], [1116, 414]],
  [[67, 578], [131, 533], [194, 490], [245, 443], [318, 406]],
  [[378, 317], [467, 323], [553, 321], [620, 308]],
  [[1837, 606], [1921, 610], [1993, 602], [2061, 576], [2095, 548]]
].map(path => {
  const lengths = path.slice(1).map(([x, y], i) => Math.hypot(x - path[i][0], y - path[i][1]));
  return { path, lengths, total: lengths.reduce((sum, length) => sum + length, 0) };
});

function walk({ path, lengths, total }, travel) {
  const phase = travel % (2 * total);
  let distance = phase > total ? 2 * total - phase : phase;
  let index = 0;
  while (index < lengths.length - 1 && distance > lengths[index]) {
    distance -= lengths[index++];
  }
  const [x, y] = path[index], [endX, endY] = path[index + 1];
  const progress = distance / lengths[index];
  return { x: x + (endX - x) * progress, y: y + (endY - y) * progress,
    facing: Math.sign(endX - x) * (phase > total ? -1 : 1) || 1 };
}

export function createInkMap(view, { onReset, onPlaza, onObservatory }) {
  view.innerHTML = `
    <div class="ink-stage" style="--ink-aspect:${aspect}">
      <div class="ink-panels" aria-hidden="true"></div>
      <div class="ink-walkers" aria-hidden="true"></div>
      <div class="ink-pins"></div>
    </div>
    <p class="ink-status profile-note" role="status">${t('正在展開山水長卷…')}</p>`;
  const stage = view.querySelector('.ink-stage');
  const status = view.querySelector('.ink-status');
  const panels = view.querySelector('.ink-panels');
  let remaining = panelNames.length, failed = false;
  function panelFinished() {
    if (--remaining > 0) return;
    status.hidden = !failed;
    status.textContent = t('長卷插畫暫時無法載入。仍可選擇篇章，或從篇章索引探索。');
    view.toggleAttribute('data-art-unavailable', failed);
  }
  for (const panel of panelNames) {
    const art = new Image();
    art.alt = '';
    art.draggable = false;
    art.decoding = 'async';
    art.addEventListener('load', panelFinished, { once: true });
    art.addEventListener('error', () => { failed = true; panelFinished(); }, { once: true });
    art.src = '/art/ink-scroll/' + panel + '.webp';
    panels.append(art);
  }

  const pins = new Map();
  const pinGroup = view.querySelector('.ink-pins');
  const pinVisibility = new IntersectionObserver(entries => {
    for (const entry of entries) entry.target.toggleAttribute('data-edge-clipped', entry.intersectionRatio < .98);
  }, { root: view, threshold: .98 });
  for (const island of [...mainMapIslands,{id:'observatory',name:'萬國人權館'}]) {
    const [x, y] = points[island.id];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ink-pin';
    button.textContent = t(topicName(island, true));
    button.dataset.inkIsland = island.id;
    button.style.left = x / artWidth * 100 + '%';
    button.style.top = y / artHeight * 100 + '%';
    if (island.id === 'plaza') button.addEventListener('click', onPlaza);
    else if(island.id==='observatory')button.addEventListener('click',onObservatory);
    else button.dataset.island = island.id;
    pinGroup.append(button);
    pins.set(island.id, button);
    pinVisibility.observe(button);
  }
  pinGroup.addEventListener('focusin', ({ target: pin }) => {
    if (!pin.hasAttribute('data-edge-clipped')) return;
    const label = pin.getBoundingClientRect();
    const frame = view.getBoundingClientRect();
    view.scrollLeft += (label.left + label.width / 2) - (frame.left + frame.width / 2);
  });

  const walkerLayer = view.querySelector('.ink-walkers');
  const walkers = routes.flatMap((route, lane) => [0, 1].map(index => {
    const body = document.createElement('span');
    body.className = 'ink-walker';
    const figure = document.createElement('span');
    figure.style.backgroundPositionY = (lane + index) % 3 * 50 + '%';
    body.append(figure);
    walkerLayer.append(body);
    return { body, figure, route, start: route.total * (index ? .68 : .18) + lane * 9,
      speed: 13 + index * 2, pose: index * 3 + lane };
  }));
  let time = 0, previous = 0, frame = 0;
  function paint() {
    for (const { body, figure, route, start, speed, pose } of walkers) {
      const distance = start + time * speed;
      const { x, y, facing } = walk(route, distance);
      body.style.left = x / artWidth * 100 + '%';
      body.style.top = y / artHeight * 100 + '%';
      figure.style.transform = `scaleX(${facing})`;
      figure.style.backgroundPositionX = ((Math.floor(distance / 2.2) + pose) % 8 / 7 * 100) + '%';
    }
  }
  function tick(now) {
    time += previous ? Math.min(.065, (now - previous) / 1000) : 0;
    previous = now;
    paint();
    frame = requestAnimationFrame(tick);
  }
  paint();

  let target = 'soochow', padding = 0, reduced = false;
  function align(smooth = false) {
    if (!view.clientWidth || !points[target]) return;
    const x = points[target][0] / artWidth * stage.clientWidth;
    const available = Math.max(view.clientWidth / 2, view.clientWidth - padding);
    view.scrollTo({ left: x - available / 2, behavior: smooth && !reduced ? 'smooth' : 'instant' });
  }
  new ResizeObserver(() => align()).observe(view);

  function pan(direction, smooth) {
    view.scrollBy({ left: direction * view.clientWidth * .66, behavior: smooth && !reduced ? 'smooth' : 'instant' });
  }
  view.addEventListener('keydown', event => {
    if (event.target !== view || event.altKey || event.ctrlKey || event.metaKey) return;
    const direction = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    if (!direction && event.key !== 'Home') return;
    event.preventDefault();
    if (direction) pan(direction, false);
    else onReset();
  });
  let drag;
  view.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0 || event.target.closest('button')) return;
    drag = { id: event.pointerId, x: event.clientX, left: view.scrollLeft };
  });
  view.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    if (event.buttons !== 1) { drag = null; return; }
    const delta = event.clientX - drag.x;
    if (!view.hasPointerCapture(event.pointerId) && Math.abs(delta) < 5) return;
    view.setPointerCapture(event.pointerId);
    view.scrollLeft = drag.left - delta;
    view.classList.add('is-dragging');
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    view.addEventListener(type, () => {
      drag = null;
      view.classList.remove('is-dragging');
    });
  }
  return {
    focus(id, { right = 0, smooth = false } = {}) {
      const pin = pins.get(id);
      if (!pin) return;
      target = id;
      padding = right;
      pinGroup.querySelector('[aria-current]')?.removeAttribute('aria-current');
      if (id !== 'plaza') pin.setAttribute('aria-current', 'true');
      align(smooth);
    },
    reset() {
      target = 'soochow';
      padding = 0;
      pinGroup.querySelector('[aria-current]')?.removeAttribute('aria-current');
      align();
    },
    pan,
    pinKeyboard(enabled) {
      for (const pin of pins.values()) pin.tabIndex = enabled ? 0 : -1;
    },
    animate(running, reduce = false) {
      // 'scroll-behavior: auto' does not interrupt a smooth scroll that was
      // already sent to the browser before the device preference changed.
      if (reduce && !reduced) view.scrollTo({ left: view.scrollLeft, behavior: 'instant' });
      reduced = reduce;
      running = running && !reduced;
      if (running && !frame) frame = requestAnimationFrame(tick);
      else if (!running && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
        previous = 0;
      }
      view.toggleAttribute('data-ink-animated', running);
    }
  };
}
