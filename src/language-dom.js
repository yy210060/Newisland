// Text and accessible descriptions only. Form values, URLs, IDs, shortcuts,
// focus, listeners, and the original DOM structure stay intact.
const labels = [
  'title', 'alt', 'placeholder', 'label', 'aria-label', 'aria-description',
  'aria-roledescription', 'aria-valuetext', 'aria-braillelabel', 'aria-brailleroledescription'
];
const metadata = [
  'meta[name="description"]', 'meta[name="application-name"]', 'meta[name="keywords"]',
  ...['title', 'description', 'image:alt', 'site_name'].flatMap(field => [
    'meta[property="og:' + field + '"]', 'meta[name="twitter:' + field + '"]'
  ])
].join(',');
const skip = [
  'script', 'style', 'template', 'noscript', '[data-language]', '#language-toggle',
  '[translate="no" i]', '[contenteditable]:not([contenteditable="false" i])',
  'article[data-post] > header > strong', 'article[data-post] > p',
  'li[data-reply] > strong', 'li[data-reply] > p',
  '.promo-admin-list li strong', '#promo-youtube-select option'
].join(',');
const boundaries = ['translate', 'data-language', 'data-original', 'contenteditable'];

// Return the literal substring and its position. Never pass an author name,
// a private field, or an administrator's media title to the translator.
// Templates can mark mixed content with data-original on the direct parent.
// Mark a whole author-supplied field with translate="no" instead.
function originalPart(el, value, attr) {
  const original = el.getAttribute('data-original');
  if (original) {
    const index = value.indexOf(original);
    if (index >= 0) return [index, original];
  }
  if (attr === 'alt' && el.id === 'promo-thumb' &&
      !/^\/guide\/(?:campus|atlas|plaza)\.webp$/.test(el.getAttribute('src') ?? '')) return [0, value];

  let match;
  if (attr === 'title' && el.matches('iframe')) match = value.match(/^((?:看板上的 )?YouTube 影片：)([\s\S]+)$/);
  else if (attr === 'aria-label' && el.matches('[data-promo="delete"]')) match = value.match(/^(刪除 )([\s\S]+)$/);
  else if (!attr) {
    if (el.id === 'announcement') match = value.match(/^(宣傳輪播切換至「)([\s\S]+)」$/);
    else if (el.matches('#claim-list [data-claim] strong')) match = value.match(/^(.*? · )([\s\S]+)$/);
    else if (el.matches('#release-admin-form p')) match = value.match(/^(將移除「.*?」的認領資料「)([\s\S]+)」與同住關係，/);
    else if (el.matches('.profile-note')) match = value.match(/^(造型願望　)([\s\S]+)$/);
  }
  if (match) return [match[1].length, match[2]];
}

function localize(translate, el, value, attr) {
  const part = originalPart(el, value, attr);
  if (!part) return translate(value);
  const [index, literal] = part;
  if (literal === value) return value;
  // Use a collision-free token. Restore the exact literal, even '$&', markup
  // or the Chinese name of an existing exhibit. Never re-parse it as HTML.
  let token = '\uE000';
  while (value.includes(token)) token += '\uE001';
  const result = translate(value.slice(0, index) + token + value.slice(index + literal.length));
  return typeof result === 'string' && result.includes(token)
    ? result.replace(token, () => literal) : value;
}

export function translatePage(translate) {
  const root = document.documentElement;
  root.lang = 'en';
  const emitted = new WeakMap();

  function update(node, el, attr) {
    if (!node) return;
    const value = node.nodeValue;
    if (!value || !/\p{Script=Han}/u.test(value) || emitted.get(node) === value) return;
    const next = localize(translate, el, value, attr);
    if (typeof next !== 'string' || value === next) return;
    // Own mutations may still contain Han characters in protected fragments.
    if (/\p{Script=Han}/u.test(next)) emitted.set(node, next);
    node.nodeValue = next;
  }

  function attribute(el, name) {
    if (name === 'content' && !el.matches(metadata)) return;
    update(el.getAttributeNode(name), el, name);
  }

  function walk(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const parent = node.parentElement;
      if (parent && parent.localName !== 'textarea') update(node, parent);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE || node.matches(skip)) return;
    if (node.hasAttributes()) {
      for (const name of labels) if (node.hasAttribute(name)) attribute(node, name);
      if (node.localName === 'meta') attribute(node, 'content');
    }
    if (node.localName !== 'textarea') for (const child of node.childNodes) walk(child);
  }

  // The map animates via style and transform attributes. Ignore those entirely.
  // Process inserted roots once, even when a dialog renders in several steps.
  const observer = new MutationObserver(records => {
    const added = new Set();
    for (const record of records) {
      const { target, type, attributeName } = record;
      if (type === 'childList') {
        for (const child of record.addedNodes) added.add(child);
      } else if (type === 'characterData' || boundaries.includes(attributeName)) {
        added.add(target);
      } else if (target.isConnected && !target.closest(skip)) attribute(target, attributeName);
    }
    for (const node of added) {
      if (!node.isConnected || node.parentElement?.closest(skip)) continue;
      let parent = node.parentElement;
      while (parent && !added.has(parent)) parent = parent.parentElement;
      if (!parent) walk(node);
    }
  });
  walk(root);
  observer.observe(root, {
    childList: true, characterData: true, subtree: true,
    attributes: true, attributeFilter: [...labels, 'content', ...boundaries]
  });
  return observer;
}
