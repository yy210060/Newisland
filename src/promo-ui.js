import { english, t } from './language.js';
import { $, announce, escapeHtml as esc, readLocal, storeLocal } from './ui.js';
import { youtubeWatchUrl } from './youtube.js';

const defaultPromos = [
  { id: 'guide-campus', title: '東吳人權學程', poster: '/guide/campus.webp', seconds: 8 },
  { id: 'guide-atlas', title: '探索人權群島', poster: '/guide/atlas.webp', seconds: 8 },
  { id: 'guide-plaza', title: '想法廣場', poster: '/guide/plaza.webp', seconds: 8 }
];

const channelNames = { carousel: '頁面輪播', screen: '島上大螢幕' };
const carouselClosedKey = 'scu-atlas-promo-carousel-closed';

function rotation(render, canAdvance, timed = entry => entry.kind !== 'video') {
  let items = [], current = -1, remaining = 0, timer, started, finished = false;
  const failed = new Set();
  const key = item => item && item.id + ':' + (item.version ?? '');
  const item = () => items[current];
  const usableCount = () => items.filter(entry => !failed.has(key(entry))).length;

  function pause() {
    clearTimeout(timer);
    if (started !== undefined) remaining = Math.max(0, remaining - (performance.now() - started));
    started = undefined;
  }
  function schedule() {
    pause();
    if (document.hidden || !canAdvance() || usableCount() < 2) return;
    if (finished) {
      step(1);
    } else if (item() && timed(item())) {
      started = performance.now();
      timer = setTimeout(() => step(1), Math.max(1, remaining));
    }
  }
  function paint() { render(item(), usableCount()); }
  function select(index) {
    pause();
    current = index;
    remaining = (item()?.seconds || 8) * 1000;
    finished = false;
  }
  function find(start, direction) {
    for (let i = 0; i < items.length; i++) {
      const index = ((start + i * direction) % items.length + items.length) % items.length;
      if (!failed.has(key(items[index]))) return index;
    }
    return -1;
  }
  function step(direction) {
    const next = find(current + direction, direction);
    if (next !== current) {
      select(next);
      paint();
    }
    schedule();
  }
  return {
    load(next) {
      const previous = key(item()), position = Math.max(0, current);
      items = next;
      const known = new Set(items.map(key));
      for (const missing of failed) if (!known.has(missing)) failed.delete(missing);
      const same = items.findIndex(entry => key(entry) === previous && !failed.has(previous));
      if (same >= 0) current = same;
      else select(find(Math.min(position, items.length - 1), 1));
      paint();
      schedule();
    },
    finish(entry) {
      if (!entry || key(entry) !== key(item())) return;
      finished = true;
      schedule();
    },
    fail(entry = item()) {
      if (!entry || key(entry) !== key(item())) return;
      failed.add(key(entry));
      step(1);
    },
    item, paint, step, schedule
  };
}

export function promoApp({ scene, dialog, goToScreen, autoplay, openPlazaManagement, openClaimManagement }) {
  let canSignIn = false, canManage = false, channel = 'carousel';
  let deviceAuthorized;
  let videos = [], youtubeInView = false, screenKey;
  let held = false, hovered = false, focused = false;
  let thumbnailRevision = 0;
  let retryAt = 0;
  const root = $('#dialog'), strip = $('#promo-strip'), thumb = $('#promo-thumb');
  const close = $('#promo-close'), reopen = $('#promo-reopen'), tools = $('#collapse-tools');
  // A model or cutaway borrows the space without changing the visitor's
  // preference. Keep the remaining time on the current slide while away.
  let inDetail = false, userClosed = false;
  const playScreen = () => !inDetail && autoplay();
  function setCarouselClosed(closed) {
    userClosed = closed;
    strip.hidden = inDetail || closed;
    reopen.hidden = inDetail || !closed;
  }
  setCarouselClosed(readLocal(carouselClosedKey, false) === true);
  const arrows = [...strip.querySelectorAll('[data-promo]')];
  const carousel = rotation((current, count) => {
    if (strip.hidden) return;
    const src = current?.poster || current?.src || null;
    thumb.alt = current?.title ?? '';
    if (thumb.getAttribute('src') !== src) {
      const revision = ++thumbnailRevision;
      thumb.hidden = true;
      if (src) {
        thumb.src = src;
        void thumb.decode().then(() => {
          if (revision !== thumbnailRevision) return;
          thumb.hidden = false;
          carousel.schedule();
        }, () => {
          if (revision === thumbnailRevision) carousel.fail();
        });
      } else {
        thumb.removeAttribute('src');
      }
    }
    for (const arrow of arrows) arrow.hidden = count < 2;
  }, () => !strip.hidden && !thumb.hidden && !held && !hovered && !focused && autoplay());
  const screen = rotation((current, count) => {
    const key = current && `${current.id}:${current.version}`;
    if (key !== screenKey) {
      youtubeInView = false;
      screenKey = key;
    }
    scene()?.setPromotion(current ?? null, {
      playing: playScreen() && !document.hidden,
      loop: count < 2,
      onEnd: () => screen.finish(current),
      onError: () => { if (!current?.youtubeId || count > 1) screen.fail(current); },
      onVisible: visible => { youtubeInView = visible; screen.schedule(); }
    });
  }, playScreen, item => item.youtubeId ? !youtubeInView : item.kind !== 'video');

  function paint() {
    carousel.paint();
    screen.paint();
  }

  function url(path) { return '/api/promo' + path; }

  async function request(path = '', method = 'GET', body, headers = {}) {
    const raw = body instanceof FormData || body instanceof Blob;
    const options = { method, headers };
    if (body !== undefined) {
      options.body = raw ? body : JSON.stringify(body);
      if (!raw) options.headers = { 'content-type': 'application/json', ...headers };
    }
    const response = await fetch(url(path), options);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (data.code === 'daily-limit' && Number.isFinite(data.retryAt)) retryAt = data.retryAt;
      const error = new Error(data.error ?? '宣傳看板暫時無法連線。');
      error.status = response.status;
      throw error;
    }
    return data;
  }

  async function reload() {
    const data = await request();
    canSignIn = data.canSignIn;
    canManage = data.canManage;
    deviceAuthorized = data.deviceAuthorized;
    carousel.load(data.items?.length ? data.items : defaultPromos);
    const screenItems = data.screenItems ?? [];
    videos = screenItems.filter(item => item.youtubeId || item.kind === 'video');
    for (const button of document.querySelectorAll('[data-action="promo-watch"]')) button.hidden = !videos.length;
    screen.load(screenItems);
  }

  function clearViewer() {
    const player = $('#promo-youtube-player', root);
    if (player instanceof HTMLVideoElement) {
      player.pause();
      player.removeAttribute('src');
      player.load();
    }
    player?.remove();
  }

  function watch() {
    if (!videos.length) return;
    // Keep the list stable if the administrator updates it during playback.
    const playlist = videos;
    const start = Math.max(0, playlist.indexOf(screen.item()));
    dialog('宣傳看板影片', `<div class="promo-youtube">
      ${playlist.length > 1 ? `<label>選擇影片 <select id="promo-youtube-select">${playlist.map((item, index) =>
        `<option value="${index}">${esc(item.title)}</option>`).join('')}</select></label>` : ''}
      <a id="promo-youtube-link" target="_blank" rel="noopener noreferrer">在 YouTube 開啟影片</a>
    </div>`);
    const link = $('#promo-youtube-link', root);
    function select({ title, youtubeId, src }) {
      clearViewer();
      // This viewer is also available when the billboard cannot autoplay.
      // Only an explicit play command on the native controls starts playback.
      const player = document.createElement(youtubeId ? 'iframe' : 'video');
      player.id = 'promo-youtube-player';
      player.translate = false;
      link.hidden = !youtubeId;
      if (youtubeId) {
        player.allow = 'encrypted-media; fullscreen; picture-in-picture';
        player.allowFullscreen = true;
        player.referrerPolicy = 'strict-origin-when-cross-origin';
        player.title = t('YouTube 影片：') + title;
        player.src = `https://www.youtube-nocookie.com/embed/${youtubeId}?playsinline=1&hl=${english ? 'en' : 'zh-TW'}`;
        link.href = youtubeWatchUrl(youtubeId);
      } else {
        player.controls = true;
        player.playsInline = true;
        player.preload = 'metadata';
        player.setAttribute('aria-label', title || t('宣傳看板影片'));
        player.src = src;
      }
      link.before(player);
    }
    const picker = $('#promo-youtube-select', root);
    if (picker) {
      picker.value = String(start);
      picker.addEventListener('change', () => select(playlist[Number(picker.value)]));
    }
    select(playlist[start]);
  }

  const sectionTitles = { promo: '宣傳素材管理', plaza: '想法廣場留言管理', claims: '認領名單管理',
    observatory: english ? 'Exhibition management' : '觀測島展覽管理' };

  async function openManagement(section = 'promo') {
    dialog(sectionTitles[section],
      '<p id="promo-entry-status" role="status">正在確認管理權限…</p>');
    const status = $('#promo-entry-status');
    try {
      await reload();
      if (!root.open || !status.isConnected) return;
      if (!canSignIn) {
        status.textContent = section === 'promo' ? '只有島嶼管理者可以登入管理宣傳素材。' : '只有管理員可以登入此功能。';
        return;
      }
      await showManagement(section);
    } catch (error) {
      if (status.isConnected) status.textContent = error.message;
    }
  }

  function showManagement(section) {
    if (!canManage) return signIn(section);
    if (section === 'observatory') return exhibitions();
    if (section === 'claims') return openClaimManagement();
    return section === 'plaza' ? openPlazaManagement() : manage();
  }

  async function exhibitions() {
    dialog(sectionTitles.observatory, '<p class="form-status" role="status">正在讀取清單…</p>');
    const status = $('#dialog-body .form-status');
    try {
      const {manageExhibitions} = await import('./observatory-admin.js');
      if (status.isConnected && root.open) {
        await manageExhibitions({dialog, request, root, login: () => { canManage = false; signIn('observatory'); }});
      }
    } catch (error) {
      if (status.isConnected) status.textContent = error.message;
    }
  }

  function signIn(section = 'promo') {
    const title = english && section === 'observatory' ? 'Sign in to manage exhibitions' : '登入' + sectionTitles[section];
    dialog(title, `<form class="stack-form" id="promo-login" data-section="${section}">
      ${deviceAuthorized === false ? '<p class="profile-note">第一次請使用專用密碼登入，授權這個瀏覽器。下次即可用 admin 當密碼。</p>' : ''}
      <label>帳號<input name="username" required autocomplete="username" maxlength="80"></label>
      <label>密碼<input name="password" type="password" required autocomplete="current-password" maxlength="128"></label>
      <p class="form-status" role="status"></p>
      <div class="action-row"><button type="submit" class="button primary">登入</button>
        ${section === 'plaza' ? '<button type="button" class="button secondary" data-community="open-plaza">返回想法廣場</button>'
          : '<button type="button" class="button secondary" data-promo="back">返回地圖</button>'}</div>
    </form>`);
  }

  async function logIn(form) {
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      const { username, password } = form.elements;
      const data = await request('/login', 'POST', { username: username.value, password: password.value });
      canManage = true;
      deviceAuthorized = data.deviceAuthorized;
      form.reset();
      if (form.isConnected && root.open) await showManagement(form.dataset.section);
    } catch (error) {
      $('.form-status', form).textContent = error.message;
      form.elements.password.select();
    } finally { submit.disabled = false; }
  }

  async function logOut(trigger) {
    const status = $('#dialog-body .form-status');
    try {
      await request('/logout', 'POST');
      canManage = false;
      if (trigger.isConnected && root.open) signIn(trigger.dataset.value);
    } catch (error) {
      if (status) status.textContent = error.message;
    }
  }

  async function manage() {
    if (!canManage) { signIn(); return; }
    dialog('宣傳素材管理', `<div id="promo-manage">
      <div class="action-row" role="group" aria-label="播放位置">
        ${Object.entries(channelNames).map(([key, name]) => `<button type="button" class="button ${key === channel ? 'primary' : 'secondary'}" data-promo="channel" data-value="${key}" aria-pressed="${key === channel}">${name}</button>`).join('')}
      </div>
      <p class="form-status" role="status">正在讀取清單…</p>
      <div id="promo-editor"></div><ul class="promo-admin-list"></ul>
      <div class="action-row"><button type="button" class="button secondary" data-promo="back">返回地圖</button>
        <button type="button" class="button secondary" data-promo="exhibitions">${english ? 'Manage exhibitions' : '管理觀測島展覽'}</button>
        <button type="button" class="button secondary" data-action="claims-manage">管理認領名單</button>
        <button type="button" class="button secondary" data-action="plaza-manage">管理想法廣場留言</button>
        <button type="button" class="button secondary" data-promo="logout">登出</button></div></div>`);
    const area = $('#promo-manage');
    try {
      const data = await request('/manage?channel=' + channel);
      if (!area.isConnected) return;
      const list = $('.promo-admin-list', area);
      list.innerHTML = data.items.map((entry, index) => `<li>${entry.kind === 'image'
        ? `<img src="${esc(entry.poster ?? entry.src)}" alt="" loading="lazy">`
        : '<span class="promo-video-preview" aria-hidden="true">影片</span>'}<div>
        <strong>${esc(entry.title)}</strong><small>${entry.youtubeId ? 'YouTube 影片' : entry.kind === 'video' ? '影片' : '海報'} · ${entry.source === 'link' ? '連結' : '檔案'} · ${entry.enabled ? '播放中' : '已停用'}</small>
        <div class="action-row">
        <button class="plain" type="button" data-promo="up" data-item="${entry.id}" ${index === 0 ? 'disabled' : ''}>↑ 上移</button>
        <button class="plain" type="button" data-promo="down" data-item="${entry.id}" ${index === data.items.length - 1 ? 'disabled' : ''}>↓ 下移</button>
        <button class="plain" type="button" data-promo="enable" data-item="${entry.id}" data-value="${!entry.enabled}">${entry.enabled ? '停用' : '啟用'}</button>
        <button class="plain" type="button" data-promo="replace" data-item="${entry.id}" data-version="${esc(entry.version)}" data-title="${esc(entry.title)}">${channel === 'carousel' ? '更換圖片' : '更換圖片或影片'}</button>
        <button class="plain promo-delete" type="button" data-promo="delete" data-item="${entry.id}" data-version="${esc(entry.version)}" aria-label="刪除 ${esc(entry.title)}">刪除</button></div></div></li>`).join('');
      $('.form-status', area).textContent = data.items.length ? '' : '清單目前沒有素材。';
      edit();
    } catch (error) {
      if (error.status === 401 && area.isConnected) { canManage = false; signIn(); }
      else $('.form-status', area).textContent = error.message;
    }
  }

  function edit(id = '', title = '', version = '') {
    const imageTypes = 'image/jpeg,image/png,image/webp';
    const allowedTypes = channel === 'screen' ? imageTypes + ',video/mp4' : imageTypes;
    $('#promo-editor').innerHTML = `<form class="stack-form" id="promo-form" data-item="${id}" data-version="${esc(version)}">
      <label>素材標題<input name="title" required maxlength="80" value="${esc(title)}"></label>
      <label>素材來源<select name="sourceType"><option value="file">上傳檔案</option><option value="link">貼上連結</option></select></label>
      <label id="promo-file-field">選擇檔案<input name="asset" required type="file" accept="${allowedTypes}"></label>
      <div id="promo-link-fields" class="stack-form" hidden>
        <label>素材網址<input name="source" type="url" placeholder="https://" maxlength="4096"></label>
        <label>素材類型<select name="kind"><option value="image">圖片</option>
          ${channel === 'screen' ? '<option value="video">MP4 影片</option><option value="youtube">YouTube 影片</option>' : ''}</select></label>
      </div>
      <progress class="promo-upload-progress" aria-label="影片上傳進度" value="0" max="100" hidden></progress>
      <div class="action-row"><button type="submit" class="button primary">${id ? '儲存替換' : '加入素材'}</button>
      <button type="button" class="button secondary" data-promo="cancel-upload" hidden>取消上傳</button>
      ${id ? '<button type="button" class="button secondary" data-promo="cancel">取消替換</button>' : ''}</div>
      <p role="status" class="form-status"></p></form>`;
    const form = $('#promo-form');
    form.elements.sourceType.onchange = () => {
      const linked = form.elements.sourceType.value === 'link';
      $('#promo-file-field').hidden = linked;
      $('#promo-link-fields').hidden = !linked;
      form.elements.asset.required = !linked;
      form.elements.source.required = linked;
    };
  }

  function isVideo(file) {
    return Boolean(file && (file.type === 'video/mp4' || file.name.toLowerCase().endsWith('.mp4')));
  }

  // The same part number replaces a failed or unacknowledged part on R2.
  async function retry(operation) {
    for (let attempt = 0; ; attempt++) {
      try { return await operation(); }
      catch (error) {
        if (attempt === 2 || error.status && error.status < 500) throw error;
        await new Promise(resolve => setTimeout(resolve, 350 * (attempt + 1)));
      }
    }
  }

  const uploads = new WeakMap();
  async function saveVideo(form, title, file, status) {
    let task = uploads.get(form);
    if (task && (task.file !== file || task.title !== title)) {
      await request(task.path, 'DELETE').catch(() => {});
      uploads.delete(form);
      task = null;
    }
    if (!task) {
      const data = await request('/manage/uploads', 'POST', {
        title, channel, size: file.size, item: form.dataset.item, version: form.dataset.version
      });
      task = { path: '/manage/uploads/' + data.upload, partSize: data.partSize, file, title, next: 1 };
      uploads.set(form, task);
    }
    const progress = $('.promo-upload-progress', form);
    progress.hidden = false;
    const cancel = $('[data-promo="cancel-upload"]', form);
    cancel.hidden = false;
    const updateProgress = () => {
      progress.value = Math.floor(Math.min(file.size, (task.next - 1) * task.partSize) / file.size * 100);
      status.textContent = '正在上傳影片… ' + progress.value + '%';
    };
    updateProgress();
    while (!task.cancelled && (task.next - 1) * task.partSize < file.size) {
      const number = task.next;
      const from = (number - 1) * task.partSize;
      const part = file.slice(from, from + task.partSize);
      await retry(() => task.cancelled ? undefined : request(task.path + '/parts/' + number, 'PUT', part));
      if (task.cancelled) return false;
      task.next++;
      updateProgress();
    }
    if (task.cancelled) return false;
    cancel.hidden = true;
    status.textContent = '正在合併影片並更新播放清單…';
    await retry(() => request(task.path + '/complete', 'POST'));
    uploads.delete(form);
    return true;
  }

  async function cancelUpload(form) {
    const task = uploads.get(form);
    if (!task) return;
    task.cancelled = true;
    try {
      await request(task.path, 'DELETE');
      uploads.delete(form);
      $('.promo-upload-progress', form).hidden = true;
      $('[data-promo="cancel-upload"]', form).hidden = true;
      $('.form-status', form).textContent = '已取消上傳。';
    } catch (error) {
      $('.form-status', form).textContent = error.message;
    }
  }

  async function save(form) {
    const status = $('.form-status', form), submit = form.querySelector('[type="submit"]');
    const data = new FormData(form), file = form.elements.asset.files[0];
    const title = form.elements.title.value.trim();
    const location = channel;
    const editing = form.dataset.item;
    const path = '/manage' + (editing ? '/' + editing : '');
    submit.disabled = true;
    status.textContent = '正在儲存素材…';
    try {
      if (data.get('sourceType') === 'link') {
        await request(path, 'POST', { title, channel: location, source: data.get('source'), kind: data.get('kind') });
      } else if (isVideo(file)) {
        if (!await saveVideo(form, title, file, status)) return;
      } else {
        data.delete('sourceType');
        data.delete('source');
        data.delete('kind');
        data.set('channel', location);
        await request(path, 'POST', data);
      }
      await reload();
      if (form.isConnected && root.open) await manage();
    } catch (error) {
      if (error.status === 401 && form.isConnected) { canManage = false; signIn(); }
      else if (!uploads.get(form)?.cancelled && form.isConnected) status.textContent = uploads.has(form) && (!error.status || error.status >= 500)
        ? error.message + ' 可再按「加入素材」或「儲存替換」繼續。' : error.message;
    } finally { submit.disabled = false; }
  }

  function confirmDelete(button) {
    const area = button.parentElement;
    if (area.querySelector('[data-promo="confirm-delete"]')) return;
    const confirm = document.createElement('button');
    const cancel = document.createElement('button');
    confirm.type = cancel.type = 'button';
    confirm.className = cancel.className = 'plain';
    confirm.textContent = '確認刪除';
    cancel.textContent = '取消';
    confirm.classList.add('promo-delete');
    confirm.dataset.promo = 'confirm-delete';
    confirm.dataset.item = button.dataset.item;
    confirm.dataset.version = button.dataset.version;
    cancel.addEventListener('click', () => { confirm.remove(); cancel.remove(); button.hidden = false; button.focus(); }, { once: true });
    button.hidden = true;
    area.append(confirm, cancel);
    confirm.focus();
  }

  async function remove(button) {
    const area = $('#promo-manage');
    button.disabled = true;
    try {
      await request('/manage/' + button.dataset.item, 'DELETE', undefined, { 'if-match': button.dataset.version });
      await reload();
      if (area.isConnected && root.open) await manage();
    } catch (error) {
      if (error.status === 401 && area.isConnected) { canManage = false; signIn(); }
      else if (area.isConnected) $('.form-status', area).textContent = error.message;
    } finally { button.disabled = false; }
  }

  async function modify(action, item, button) {
    const content = action === 'enable' ? { enabled: button.dataset.value === 'true' } : { move: action };
    const area = $('#promo-manage');
    button.disabled = true;
    try {
      await request('/manage/' + item, 'PATCH', content);
      await reload();
      if (area.isConnected && root.open) await manage();
    } catch (error) {
      if (error.status === 401 && area.isConnected) { canManage = false; signIn(); }
      else $('.form-status', area).textContent = error.message;
    }
    finally { button.disabled = false; }
  }

  root.addEventListener('submit', event => {
    if (event.target.id === 'promo-login') {
      event.preventDefault();
      void logIn(event.target);
    } else if (event.target.id === 'promo-form') {
      event.preventDefault();
      void save(event.target);
    }
  });
  function handleControl(event) {
    const button = event.target.closest('[data-promo]');
    if (!button) return;
    const { promo, item: id, title } = button.dataset;
    switch (promo) {
      case 'exhibitions': void showManagement('observatory'); break;
      case 'materials': void showManagement('promo'); break;
      case 'channel':
        if (button.dataset.value !== channel) {
          channel = button.dataset.value;
          void manage();
          $('[data-promo="channel"][aria-pressed="true"]', root)?.focus();
        }
        break;
      case 'logout': void logOut(button); break;
      case 'replace': edit(id, title, button.dataset.version); $('#promo-form [name="title"]').focus(); break;
      case 'cancel': {
        const form = $('#promo-form');
        if (uploads.has(form)) void cancelUpload(form);
        edit();
        break;
      }
      case 'cancel-upload': void cancelUpload(button.form); break;
      case 'delete': confirmDelete(button); break;
      case 'confirm-delete': void remove(button); break;
      case 'back': root.close(); break;
      case 'up': case 'down': case 'enable': void modify(promo, id, button); break;
    }
  }
  root.addEventListener('click', handleControl);
  root.addEventListener('close', () => {
    if (!root.open) clearViewer();
  });
  close.addEventListener('click', () => {
    setCarouselClosed(true);
    storeLocal(carouselClosedKey, true);
    hovered = focused = false;
    carousel.schedule();
    tools.focus({ preventScroll: true });
    announce('已關閉宣傳輪播，可從地圖工具重新顯示。');
  });
  reopen.addEventListener('click', () => {
    setCarouselClosed(false);
    storeLocal(carouselClosedKey, false);
    carousel.paint();
    carousel.schedule();
    (getComputedStyle(strip).visibility === 'visible' ? close : tools).focus({ preventScroll: true });
    announce('已顯示宣傳輪播。');
  });
  function advanceCarousel(direction) {
    held = true;
    carousel.step(direction);
    if (thumb.alt) announce(`宣傳輪播切換至「${thumb.alt}」`);
  }
  strip.addEventListener('click', event => {
    const button = event.target.closest('[data-promo]');
    if (button) advanceCarousel(button.dataset.promo === 'previous' ? -1 : 1);
  });
  strip.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
    event.preventDefault();
    advanceCarousel(event.key === 'ArrowLeft' ? -1 : 1);
  });
  strip.addEventListener('mouseenter', () => { hovered = true; carousel.schedule(); });
  strip.addEventListener('mouseleave', () => { hovered = false; carousel.schedule(); });
  strip.addEventListener('focusin', () => { focused = true; carousel.schedule(); });
  strip.addEventListener('focusout', event => {
    if (strip.contains(event.relatedTarget)) return;
    focused = false;
    carousel.schedule();
  });
  function schedule() { carousel.schedule(); screen.schedule(); }
  document.addEventListener('visibilitychange', () => { screen.paint(); schedule(); });
  return {
    goToScreen, openManagement, paint, watch,
    get hasVideo() { return videos.length > 0; },
    setDetailView(active) {
      if (active === inDetail) return;
      inDetail = active;
      if (active) held = hovered = focused = false;
      setCarouselClosed(userClosed);
      paint();
      schedule();
    },
    start() {
      void reload().catch(() => {
        if (thumbnailRevision === 0) carousel.load(defaultPromos);
      });
      setInterval(() => { if (!document.hidden && Date.now() >= retryAt) void reload().catch(() => {}); }, 45_000);
    },
    updateMotion() { paint(); schedule(); }
  };
}
