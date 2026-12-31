import {gardenCat} from './pet-home.js';
import { t, english } from './language.js';
import { animals, residents } from './citizens.js';
import { $, escapeHtml as esc } from './ui.js';
import { icon } from './icons.js';
import { residentPortrait } from './resident-portraits.js';

const catalog = [...residents, ...animals];
const category = { resident: '居民', cat: '貓咪', dog: '狗狗' };
const endpoint = 'promo/claims';
const back = '<button type="button" class="button secondary" data-back>返回名單</button>';
const login = '<button type="button" class="button secondary" data-action="claims-manage" hidden>重新登入</button>';

export function claimManagement({ api, show, claimFields, refreshShared }) {
  const root = $('#dialog');
  let kind = '', filter = '', query = '';
  let claims = new Map(),policy;
  const label=(zh,en)=>english?en:zh;
  const permitted=id=>id!==gardenCat||policy?.open===true;

  function showError(area, error) {
    if (!area.isConnected) return;
    $('.form-status', area).textContent = error.message;
    if (error.status === 409) {
      const backButton = $('[data-back]', area);
      if (backButton) backButton.textContent = '重新整理名單';
    }
    if (error.status === 401 || error.status === 409) {
      if (error.status === 401) $('[data-action="claims-manage"]', area).hidden = false;
      for (const button of area.querySelectorAll('[type="submit"], [data-release]')) button.disabled = true;
    }
  }

  async function load(message = '') {
    show('認領名單管理', `<div id="claim-loading">
      <p class="form-status" role="status">${esc(message)} 正在讀取名單…</p>
      ${login}<button class="button secondary" data-retry>重新整理</button></div>`);
    const area = $('#claim-loading');
    $('[data-retry]', area).onclick = () => load(message);
    try {
      const { records, garden } = await api(endpoint);
      if (!area.isConnected || !root.open) return;
      policy=garden;
      claims = new Map(records.map(record => [record.id, record]));
      list(message);
    } catch (error) { showError(area, error); }
  }

  function list(message) {
    show('認領名單管理', `<div id="claim-list">
      <div class="action-row">
        <button type="button" class="button secondary" data-reload>重新整理</button>
        <button type="button" class="button secondary" data-promo="logout" data-value="claims">登出</button>
      </div>
      <div class="profile-note">
        <strong translate="no">${esc(claims.get(gardenCat)?.nickname||catalog.find(a=>a.id===gardenCat).name)} · ${gardenCat}</strong>
        <p>${!policy?.version?label('目前無法取得設定。','Setting unavailable.'):policy.open?label('開放領養','Open for adoption'):label('暫停領養','Adoptions closed')}
        · ${label('不影響既有認領或同住關係。','Existing profiles and companions are preserved.')}</p>
        <button type="button" class="button secondary" data-adoption ${policy?.version?'':'disabled'}>
          ${policy?.open?label('暫停領養','Close adoptions'):label('開放領養','Open for adoption')}</button>
        ${login}
      </div>
      <div class="stack-form">
        <label>搜尋原名、暱稱或編號<input type="search" value="${esc(query)}"></label>
        <div class="form-grid">
          <label>角色類別<select name="kind"><option value="">全部角色</option>
            ${Object.entries(category).map(([key, name]) => `<option value="${key}">${name}</option>`).join('')}</select></label>
          <label>認領狀態<select name="filter"><option value="">全部狀態</option>
            <option value="claimed">已認領</option><option value="manual">管理員登記</option><option value="free">未認領</option></select></label>
        </div>
      </div>
      <p class="form-status" role="status"></p>
      <div class="directory-list"></div></div>`);
    const area = $('#claim-list');
    const toggle=$('[data-adoption]',area);
    toggle.onclick=async()=>{
      const open=!policy.open;
      if(open&&!window.confirm(label('將她列回公開名冊，若未被認領就可領養。確定開放？','List her publicly and allow adoption when unclaimed?')))return;
      toggle.disabled=true;
      try{
        await api(endpoint+'/adoption','PUT',{open,version:policy.version});
        if(root.open&&area.isConnected)await load(label('已更新領養設定。','Adoption setting updated.'));
      }catch(error){showError(area,error);if(error.status!==409&&error.status!==401)toggle.disabled=false;}
    };
    const search = $('input', area), type = $('[name="kind"]', area), state = $('[name="filter"]', area);
    const rows = $('.directory-list', area);
    type.value = kind;
    state.value = filter;
    function render(notice = '') {
      kind = type.value;
      filter = state.value;
      query = search.value;
      const term = query.trim().toLowerCase();
      const matching = catalog.filter(item => {
        if (kind && item.kind !== kind) return false;
        const record = claims.get(item.id);
        if (filter==='free'&&!permitted(item.id))return false;
        if (filter === 'manual' && !record?.manual) return false;
        if ((filter === 'free' && record) || (filter === 'claimed' && !record)) return false;
        return [item.name, t(item.name), item.id, record?.nickname].some(value => value?.toLowerCase().includes(term));
      });
      $('.form-status', area).textContent = `${notice} 全部 ${catalog.length} 位中已認領 ${claims.size} 位，符合篩選 ${matching.length} 位。`;
      rows.innerHTML = matching.map(item => {
        const record = claims.get(item.id);
        const status = !record ? (permitted(item.id)?'未認領':label('暫停領養','Adoptions closed')) : record.manual ? '管理員登記' : '已認領';
        return `<button type="button" class="directory-row" data-claim="${item.id}" ${!record&&!permitted(item.id)?'disabled':''}>
          <span class="avatar-chip" aria-hidden="true" style="--avatar:${item.color ?? '#9eb2a0'}">${item.kind === 'resident'
            ? residentPortrait(item, record?.outfit) : t(category[item.kind])[0]}</span>
          <span><strong>${esc(item.name)}${record ? ' · ' + esc(record.nickname) : ''}</strong>
          <small>${category[item.kind]} · ${status} · ${item.id}</small></span>${icon('chevron', 16)}</button>`;
      }).join('') || '<p class="empty">找不到符合的角色。</p>';
    }
    $('[data-reload]', area).onclick = () => load();
    search.oninput = type.onchange = state.onchange = () => render();
    rows.onclick = event => {
      const id = event.target.closest('[data-claim]')?.dataset.claim;
      if (id) edit(catalog.find(item => item.id === id));
    };
    render(message);
  }

  function edit(item) {
    const record = claims.get(item.id);
    const targets = catalog.filter(other => other.kind === item.kind && permitted(other.id) && !claims.has(other.id));
    show(`${record ? '編輯認領' : '代為登記'} · ${item.name}`, `<form id="claim-admin-form" class="stack-form">
      <p class="profile-note">${!record || record.manual
        ? '代登資料會公開，僅管理員可修改。若要讓訪客自行管理，請保留空缺，由本人認領。'
        : '修改公開資料後，原認領者仍可在原瀏覽器編輯。'} </p>
      ${record && targets.length ? `<label>認領角色<select name="target"><option value="${item.id}">${esc(item.name)}（目前）</option>
        ${targets.map(other => `<option value="${other.id}">${esc(other.name)} · ${other.id}</option>`).join('')}</select></label>` : ''}
      ${claimFields(item, record)}
      <p class="form-status" role="status"></p>
      <div class="action-row">
        <button type="submit" class="button primary">${record ? '儲存更改' : '確認代為登記'}</button>
        ${record ? '<button type="button" class="button secondary plaza-delete" data-release>解除認領</button>' : ''}
        ${login}${back}
      </div></form>`);
    const form = $('#claim-admin-form');
    $('[data-back]', form).onclick = () => load();
    if (record) $('[data-release]', form).onclick = () => {
      show('確認解除認領', `<form id="release-admin-form">
        <p>將移除「${esc(item.name)}」的認領資料「${esc(record.nickname)}」與同住關係${permitted(item.id)?'，並開放重新認領':''}。此操作無法復原。</p>
        <p class="form-status" role="status"></p>
        <div class="action-row"><button class="button secondary" type="button" data-cancel>取消</button>
          <button class="button primary" type="submit">確認解除</button>${login}${back}</div></form>`);
      const release = $('#release-admin-form');
      $('[data-cancel]', release).onclick = () => {
        show('編輯認領 · ' + item.name, '');
        $('#dialog-body', root).append(form);
        $('[data-release]', form).focus();
      };
      $('[data-back]', release).onclick = () => load();
      release.onsubmit = event => {
        event.preventDefault();
        void save(release, 'DELETE', { id: item.id, version: record.version }, '已解除認領。');
      };
    };
    form.onsubmit = event => {
      event.preventDefault();
      const data = new FormData(form);
      const interests = data.getAll('interests');
      if (interests.length > 3) {
        $('.form-status', form).textContent = '請選擇最多三個關注議題。';
        return;
      }
      const target = data.get('target');
      if (target && target !== item.id) {
        const next = targets.find(other => other.id === target);
        if (!window.confirm(t(`將認領資料移到「${next.name}」。${permitted(item.id)?`並開放「${item.name}」重新認領。`:''}角色的帳本和行程不會移轉。確定更換？`))) return;
      }
      void save(form, record ? 'PUT' : 'POST', { ...Object.fromEntries(data), id: item.id, interests, version: record?.version }, '已儲存認領資料。');
    };
  }

  async function save(form, method, data, message) {
    const buttons = form.querySelectorAll('button');
    for (const button of buttons) button.disabled = true;
    $('.form-status', form).textContent = '正在更新名單…';
    try {
      await api(endpoint, method, data);
    } catch (error) {
      for (const button of buttons) button.disabled = false;
      showError(form, error);
      return;
    }
    void refreshShared();
    if (form.isConnected && root.open) await load(message);
  }
  return load();
}
