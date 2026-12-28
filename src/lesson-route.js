import { tour } from './content.js';
import { islandById, topicName } from './islands.js';
import { $, escapeHtml, readLocal, storeLocal } from './ui.js';

const storageKey = 'scu-atlas-lesson-v1';
const choices = tour.slice(1);

export function lessonTopics(input) {
  if (!Array.isArray(input)) return [];
  return [...new Set(input.filter(id => choices.includes(id)))];
}

export function lessonLink(location, ids) {
  const url = new URL(location);
  // Carry the reading language only. Unrelated parameters can be private.
  url.search = url.searchParams.get('lang') === 'en' ? '?lang=en' : '';
  url.hash = 'lesson=' + lessonTopics(ids).join(',');
  return url.href;
}

export function lessonEditor({ dialog, ink, copy, start, shared }) {
  const ids = lessonTopics(shared ?? readLocal(storageKey, []));
  const title = id => escapeHtml(topicName(islandById.get(id), ink));
  dialog(shared ? '分享的課堂路線' : '課堂路線', `
    <p>從${title(tour[0])}出發，依序加入想討論的議題。${shared ? '開始導覽不會覆蓋自己的路線。' : '路線只儲存在這個瀏覽器。'}</p>
    <div id="lesson" class="stack-form">
      <ol class="lesson-stops"></ol>
      <label>新增議題<select aria-label="新增議題"></select></label>
      <div class="action-row">
        <button class="button primary" type="button" data-begin>開始課堂導覽</button>
        <button class="button secondary" type="button" data-link>複製路線網址</button>
      </div>
      <p role="status" class="visually-hidden"></p>
    </div>`);
  const editor = $('#lesson');
  const picker = $('select', editor);
  const list = $('ol', editor);
  function draw(message = '') {
    list.innerHTML = ids.map((id, i) => `<li><div><strong>${title(id)}</strong>
      <button class="plain" type="button" data-up="${i}" aria-label="將${title(id)}上移" ${i ? '' : 'disabled'}>上移</button>
      <button class="plain" type="button" data-remove="${i}" aria-label="移除${title(id)}">移除</button></div></li>`).join('');
    const remaining = choices.filter(id => !ids.includes(id));
    picker.innerHTML = `<option value="">${remaining.length ? '選擇議題' : '全部議題已加入'}</option>` +
      remaining.map(id => `<option value="${id}">${title(id)}</option>`).join('');
    picker.disabled = remaining.length === 0;
    $('[data-begin]', editor).disabled = $('[data-link]', editor).disabled = !ids.length;
    $('[role=status]', editor).textContent = message;
    if (message && !shared) storeLocal(storageKey, ids);
  }
  picker.onchange = () => {
    if (!choices.includes(picker.value) || ids.includes(picker.value)) return;
    ids.push(picker.value);
    draw('已加入第 ' + ids.length + ' 個議題');
    if (picker.disabled) $('[data-begin]', editor).focus();
  };
  list.onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    const { up, remove } = button.dataset;
    const i = Number(up ?? remove);
    if (remove !== undefined) ids.splice(i, 1);
    else if (i > 0) [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]];
    draw(remove !== undefined ? '已移除，剩下 ' + ids.length + ' 個議題' : '已上移至第 ' + i + ' 個議題');
    const target = remove !== undefined ? Math.min(ids.length - 1, i) : i - 1;
    ($(`[data-up="${target}"]:enabled`, list) ?? $(`[data-remove="${target}"]`, list) ?? picker).focus();
  };
  $('[data-link]', editor).onclick = () => {
    const page = new URL(location.href);
    if (document.documentElement.lang === 'en') page.searchParams.set('lang', 'en');
    copy(lessonLink(page, ids), '課堂路線網址已複製');
  };
  $('[data-begin]', editor).onclick = () => start([tour[0], ...ids]);
  draw();
}
