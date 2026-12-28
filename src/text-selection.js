export const textBlockAttributes = 'tabindex="0" data-text-block';

export function readableText(article) {
  const content = article.cloneNode(true);
  for (const element of content.querySelectorAll('nav, .portrait-listen, [aria-hidden="true"]')) element.remove();
  for (const element of content.querySelectorAll('br, hr')) element.replaceWith('\n');
  for (const block of content.querySelectorAll('section, h2, h3, h4, p, li, dt, dd, figcaption, summary')) {
    block.before('\n');
    block.after('\n');
  }
  return content.textContent.split('\n').map(line => line.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n\n');
}

export function addTextSelection(article) {
  const instructions = document.createElement('p');
  instructions.className = 'profile-note';
  instructions.textContent = '用 Tab 移到正文，按 Enter 選取目前段落，再用 Ctrl 或 ⌘ 加 C 複製。可從目錄直接跳到各章。';
  const status = document.createElement('span');
  status.className = 'visually-hidden';
  status.setAttribute('role', 'status');
  let announcement;
  function announce(message) {
    // Empty the live region before repeating the same confirmation on a
    // different paragraph. Preserve the selection and the keyboard focus.
    clearTimeout(announcement);
    status.textContent = '';
    announcement = setTimeout(() => { status.textContent = message; }, 80);
  }
  article.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        !event.target.matches('[data-text-block]')) return;
    const selection = window.getSelection();
    if (!selection) return;
    event.preventDefault();
    const range = document.createRange();
    range.selectNodeContents(event.target);
    selection.removeAllRanges();
    selection.addRange(range);
    event.target.scrollIntoView({ block: 'nearest' });
    announce('已選取目前段落。');
  });
  const controls = document.createElement('details');
  controls.className = 'text-access text-selection';
  controls.innerHTML = `<summary>用鍵盤選取正文</summary>
    <p id="text-selection-help">可用方向鍵移動游標、Shift 加方向鍵選取部分內容，再用 Ctrl 或 ⌘ 加 C 複製。</p>
    <label for="selectable-text">純文字正文</label>
    <textarea id="selectable-text" rows="10" aria-readonly="true" inputmode="none" aria-describedby="text-selection-help" spellcheck="false"></textarea>
    <button class="button secondary" type="button">選取全文</button>`;
  article.before(instructions, status, controls);
  const text = controls.querySelector('textarea');
  let contents;
  function populate() {
    if (contents !== undefined) return;
    const previous = text.value;
    const { selectionStart: start, selectionEnd: end, scrollTop } = text;
    const selected = previous.slice(start, end);
    contents = readableText(article);
    if (contents === previous) return;
    text.value = contents;
    if (previous && selected === previous) text.setSelectionRange(0, contents.length);
    else {
      const match = selected && contents.includes(selected) ? contents.indexOf(selected) : start;
      text.setSelectionRange(match, match + selected.length);
    }
    text.scrollTop = scrollTop;
  }
  article.ownerDocument.addEventListener('weekly-issues-updated', () => {
    contents = undefined;
    // Dynamic article headings and copy are localized in the same DOM batch.
    // Let the translated text settle before refreshing an open selection.
    if (controls.open) queueMicrotask(populate);
  });
  controls.addEventListener('toggle', () => { if (controls.open) populate(); });
  text.addEventListener('focus', populate);
  // A native readonly textarea prevents caret navigation in Chromium.
  text.addEventListener('beforeinput', event => event.preventDefault());
  text.addEventListener('input', () => {
    if (text.value !== contents) text.value = contents;
  });
  controls.querySelector('button').addEventListener('click', () => {
    text.focus();
    text.select();
    announce('已選取全文。');
  });
}
