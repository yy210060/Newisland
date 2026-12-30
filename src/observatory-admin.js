import { english } from './language.js';
import { escapeHtml as esc } from './ui.js';
import { stories } from './observatory-stories.js';
import { fields, hosts, sourceCount, topics, validateEdition } from './observatory-rules.js';
import { resolveEntry, resetCatalog } from './observatory-catalog.js';

const tr = (zh, en) => english ? en : zh;
const locale = tr('zh', 'en');
const states = {
  active: tr('展出中','On view'),
  archive: tr('歷屆展覽','Public archive'),
  hidden: tr('已下架','Unlisted')
};
const categories = [
  tr('公民自由','Civil liberties'), tr('人道危機','Humanitarian crises'), tr('性別平等','Gender equality'),
  tr('勞動權益','Labor rights'), tr('環境權益','Environmental rights')
];
const labels = {
  title:tr('標題','Title'), lead:tr('事件事實','Facts'), context:tr('背景與觀點','Context and responses'),
  rights:tr('人權與公約','Human rights and treaties'), question:tr('思考題','Discussion question'),
  action:tr('行動練習','Activity')
};
const changes = {
  edit:tr('編輯','Edit'), recommend:tr('設為推薦','Feature'), archive:tr('封存供回顧','Archive publicly'),
  hide:tr('下架','Unlist'), publish:tr('重新上架','Republish')
};
const heading = tr('觀測島展覽管理','Exhibition management');
const option = (id, text) => `<option value="${esc(id)}">${esc(text)}</option>`;
const endpoint = '/observatory';

export async function manageExhibitions({dialog, request, root, login}) {
  let index, filter = 'active';
  const alive = el => el.isConnected && root.open;

  function show(title, body) {
    dialog(title, `<div id="exhibition-admin" translate="no">${body}
      <p class="form-status" tabindex="-1" role="status"></p>
      <button type="button" class="button secondary" data-reload hidden>${tr('重新整理','Refresh')}</button>
    </div>`, true);
    const area = root.querySelector('#exhibition-admin');
    area.querySelector('[data-reload]').onclick = load;
    return area;
  }
  function fail(area, error) {
    if (!alive(area)) return;
    if (error.status === 401) return login();
    const status = area.querySelector('.form-status');
    status.textContent = english
      ? (error.status === 409 ? 'Another editor saved changes. Refresh before editing again.' :
         'Check the text, date and source URLs, or refresh and try again.')
      : error.message;
    status.focus();
    area.querySelector('[data-reload]').hidden = false;
  }
  async function load() {
    const area = show(heading, `<p>${tr('正在讀取展覽…','Loading exhibitions…')}</p>`);
    try {
      index = await request(endpoint);
      if (alive(area)) list();
    } catch (error) { fail(area, error); }
  }
  async function save(area, change) {
    if (!alive(area) || area.hasAttribute('aria-busy')) return;
    area.setAttribute('aria-busy', 'true');
    try {
      index = await request(endpoint, 'PUT', {...change,version:index.version});
      resetCatalog();
      if (!alive(area)) return;
      if (['publish','create'].includes(change.action)) filter = 'active';
      list(tr('展覽已更新。','Exhibitions updated.'));
    } catch (error) { fail(area, error); }
    finally { area.removeAttribute('aria-busy'); }
  }

  function list(message = '') {
    const rows = index.entries.filter(r => r.state === filter);
    const area = show(heading,`
      <div class="action-row">
        <button type="button" data-new class="button primary">${tr('新增專題','New exhibition')}</button>
        <button type="button" class="button secondary" data-promo="materials">${tr('宣傳素材管理','Media management')}</button>
        <button type="button" class="button secondary" data-promo="logout" data-value="observatory">${tr('登出','Sign out')}</button>
      </div>
      <p role="status">${esc(message)}</p>
      <div class="stack-form"><label>${tr('展覽狀態','Status')}<select data-filter>
        ${Object.entries(states).map(([id, text]) => option(id,text)).join('')}
      </select></label></div>
      <p class="profile-note">${tr('每個地區展出一篇。封存後仍可公開回顧，下架後從展覽與回顧中移除。','Each region shows one exhibition. Archived stories remain public. Unlisting removes a story from both views.')}</p>
      ${rows.length ? rows.map((row,i) => {
        const entry = resolveEntry(row);
        const {name, title} = entry[locale];
        const featured = filter === 'active' && entry.id === index.recommended;
        const controls = ['edit'];
        if (filter === 'active') {
          if (!featured) controls.push('recommend');
          if (rows.length > 1) controls.push('archive','hide');
        } else controls.push('publish', filter === 'archive' ? 'hide' : 'archive');
        return `<section class="text-node" data-index="${i}">
          <h3>${featured ? tr('本期推薦 · ','Featured · ') : ''}${esc(name)} · ${esc(title)}</h3>
          <time>${esc(entry.date)}</time>
          <div class="action-row">${controls.map(op => `<button type="button" class="button secondary"
            data-exhibit-action="${op}" aria-label="${changes[op]} ${esc(title)}">${changes[op]}</button>`).join('')}</div>
        </section>`;
      }).join('') : `<p>${tr('這裡目前沒有展覽。','No exhibitions here.')}</p>`}`);
    const selector = area.querySelector('[data-filter]');
    selector.value = filter;
    selector.onchange = () => {
      filter = selector.value;
      list();
      root.querySelector('[data-filter]').focus();
    };
    area.querySelector('[data-new]').onclick = () => edit();
    area.onclick = event => {
      const button = event.target.closest('[data-exhibit-action]');
      if (!button || area.hasAttribute('aria-busy')) return;
      const row = rows[Number(button.closest('[data-index]').dataset.index)];
      const action = button.dataset.exhibitAction;
      if (action === 'edit') return edit(row);
      if (action === 'publish' && !window.confirm(tr('重新上架後，同地區現有展覽將移到歷屆展覽。繼續嗎？',
        'Republishing archives any current exhibition from the same region. Continue?'))) return;
      void save(area, {action,key:row.key});
    };
  }

  function edit(row) {
    const entry = row ? resolveEntry(row) : null;
    const area = show(row ? tr('編輯專題','Edit exhibition') : tr('新增專題','New exhibition'), `
      <form class="stack-form">
        <label>${tr('展區','Region')}<select name="region" ${entry ? 'disabled' : ''}>
          ${stories.map(s => option(s.id,s[locale].name)).join('')}
        </select></label>
        <label>${tr('議題','Topic')}<select name="category">
          ${topics.map((id,i) => option(id,categories[i])).join('')}
        </select></label>
        <label>${tr('主要來源日期','Lead source date')}<input name="date" type="date" required></label>
        ${['zh','en'].map(lang => `<fieldset class="stack-form">
          <legend>${lang === 'zh' ? '繁體中文' : 'English'}</legend>
          ${Object.entries(fields).map(([key,max]) => `<label>${labels[key]}<textarea
            name="${lang}-${key}" lang="${lang === 'zh' ? 'zh-TW' : 'en'}" required maxlength="${max}"
            rows="${key==='title'?2:4}">${esc(entry?.[lang][key])}</textarea></label>`).join('')}
        </fieldset>`).join('')}
        <details><summary>${tr('允許的 HTTPS 來源','Allowed HTTPS sources')}</summary>
          <p>${hosts.join(' · ')}</p></details>
        <div data-sources class="stack-form"></div>
        <button class="button secondary" type="button" data-add>${tr('增加來源','Add source')}</button>
        <p class="profile-note">${entry ? tr('儲存後維持原展覽狀態。','Saving keeps the current publication status.') :
          tr('發布後，該地區原有展覽將保存於歷屆展覽。','Publishing archives the current story for this region.')}</p>
        <div class="action-row">
          <button type="submit" class="button primary">${entry ? tr('儲存更改','Save changes') : tr('發布新專題','Publish exhibition')}</button>
          <button type="button" class="button secondary" data-cancel>${tr('取消','Cancel')}</button>
        </div>
      </form>`);
    const form = area.querySelector('form');
    const add = form.querySelector('[data-add]');
    const sources = form.querySelector('[data-sources]');
    function addSource(source) {
      const group = document.createElement('fieldset');
      group.className = 'stack-form';
      group.innerHTML = `<legend>${tr('來源','Source')}</legend>
        <label>${tr('出版單位與日期','Publisher and date')}<input name="label" required maxlength="200" value="${esc(source?.label)}"></label>
        <label>${tr('原文連結','Direct link')}<input name="url" type="url" required maxlength="1024" value="${esc(source?.url)}"></label>
        ${sources.childElementCount ? `<button type="button" class="button secondary">${tr('移除此來源','Remove source')}</button>` : ''}`;
      const remove = group.querySelector('button');
      if (remove) remove.onclick = () => { group.remove(); add.hidden = false; add.focus(); };
      sources.append(group);
      add.hidden = sources.childElementCount >= sourceCount;
      if (!source) group.querySelector('input').focus();
    }
    (entry?.sources ?? [{}]).forEach(addSource);
    add.onclick = () => addSource();
    const control = name => form.elements.namedItem(name);
    control('region').value = entry?.id ?? index.recommended;
    control('category').value = entry?.category ?? topics[0];
    control('date').value = entry?.date ?? '';
    form.querySelector('[data-cancel]').onclick = () => list();
    form.onsubmit = event => {
      event.preventDefault();
      const draft = {
        category:control('category').value, date:control('date').value,
        sources:Array.from(sources.children, group => ({
          label:group.querySelector('[name="label"]').value, url:group.querySelector('[name="url"]').value
        }))
      };
      for (const lang of ['zh','en']) draft[lang] = Object.fromEntries(
        Object.keys(fields).map(key => [key,control(lang+'-'+key).value]));
      try {
        const edition = validateEdition(draft);
        void save(area, row ? {action:'edit', key:row.key, edition} : {action:'create', id:control('region').value, edition});
      } catch (error) { fail(area, error); }
    };
  }

  await load();
}
