export function readableText(article) {
  const content = article.cloneNode(true);
  for (const element of content.querySelectorAll('nav, [aria-hidden="true"]')) element.remove();
  for (const element of content.querySelectorAll('br, hr')) element.replaceWith('\n');
  for (const block of content.querySelectorAll('section, h2, h3, h4, p, li, dt, dd, figcaption, summary')) {
    block.before('\n');
    block.after('\n');
  }
  return content.textContent.split('\n').map(line => line.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n\n');
}

export function addTextSelection(article) {
  const controls = document.createElement('details');
  controls.className = 'text-access text-selection';
  controls.innerHTML = `<summary>用鍵盤選取正文</summary>
    <p id="text-selection-help">可用方向鍵移動游標、Shift 加方向鍵選取部分內容，再用 Ctrl 或 ⌘ 加 C 複製。</p>
    <label for="selectable-text">純文字正文</label>
    <textarea id="selectable-text" rows="10" aria-readonly="true" inputmode="none" aria-describedby="text-selection-help" spellcheck="false"></textarea>
    <button class="button secondary" type="button">選取全文</button>`;
  article.before(controls);
  const text = controls.querySelector('textarea');
  let contents;
  function populate() {
    if (contents !== undefined) return;
    contents = readableText(article);
    text.value = contents;
    text.setSelectionRange(0, 0);
  }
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
  });
}
