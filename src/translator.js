// Localize authored UI strings only. The DOM layer decides which fields belong
// to the site and which contain visitors' own names, messages or uploads.
const slot = /\{(\d+)\}/g;
const normalized = s => s.trim().replace(/\s+/gu, ' ');
const months = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];
const units = {
  項: 'item', 座島嶼: 'island', 島幣: 'island coin', 次: 'time', 秒: 'second',
  分鐘: 'minute', 小時: 'hour', 天: 'day', 站: 'stop', 個議題: 'topic'
};

function dateOrMeasure(text) {
  // zh-TW date/time from Intl.DateTimeFormat. Never parse an island time as
  // a browser-local Date, which could shift it to another day or time zone.
  const date = /^(?:(\d{4})\s*年\s*)?(\d{1,2})\s*月\s*(\d{1,2})\s*日(?:\s*(上午|下午)?\s*(\d\d?:\d\d(?::\d\d)?))?$/.exec(text);
  if (date && months[date[2] - 1] && date[3] > 0 && date[3] <= 31) {
    const [, year, month, day, period, time] = date;
    return months[month - 1] + ' ' + Number(day) + (year ? ', ' + year : '')
      + (time ? ', ' + time : '') + (period ? period === '上午' ? ' AM' : ' PM' : '');
  }
  const month = /^(\d{4})\s*年(?:\s*(\d{1,2})\s*月)?$/.exec(text);
  if (month && !month[2]) return month[1];
  if (month && months[month[2] - 1]) return months[month[2] - 1] + ' ' + month[1];
  const clock = /^(上午|下午)\s*(\d\d?:\d\d(?::\d\d)?)$/.exec(text);
  if (clock) return clock[2] + (clock[1] === '上午' ? ' AM' : ' PM');
  const measure = /^([+-]?[\d,]+(?:\.\d+)?)\s*(項|座島嶼|島幣|次|秒|分鐘|小時|天|站|個議題)$/.exec(text);
  if (measure) return measure[1] + ' ' + units[measure[2]] + (Math.abs(Number(measure[1])) === 1 ? '' : 's');
}

// Match literal separators, not a series of wildcard regex captures. Failed
// matches on long text thus take a bounded number of scans, even for forms
// containing repeated spaces, many numbers or several identical delimiters.
function template(key, output) {
  const pieces = key.split(/\{(\d+)\}/);
  const first = pieces[0], last = pieces.at(-1);
  const specificity = pieces.reduce((n, s, i) => i % 2 ? n : n + s.length, 0);
  if (!specificity || pieces.some((piece, i) => i > 0 && i < pieces.length - 1 && i % 2 === 0 && !piece)) return;
  return {
    specificity, output,
    match(text) {
      if (!text.startsWith(first) || !text.endsWith(last)) return;
      let start = first.length;
      const end = text.length - last.length;
      const captures = Object.create(null);
      for (let i = 1; i < pieces.length; i += 2) {
        const id = pieces[i], separator = pieces[i + 1];
        let stop = i + 2 === pieces.length ? end : text.indexOf(separator, start + 1);
        // A building name may itself contain spaces. In “{name} {floor} 樓”
        // the last token before 樓 is the floor number.
        if (separator === ' ' && pieces[i + 3]?.startsWith(' 樓')) {
          const floor = text.indexOf(pieces[i + 3], start + 1);
          stop = text.lastIndexOf(' ', floor - 1);
        }
        if (stop <= start || stop > end) return;
        const value = text.slice(start, stop);
        if (separator.startsWith(' 樓') && pieces[i - 1] === ' ' && !/^\d+$/.test(value)) return;
        if (captures[id] !== undefined && captures[id] !== value) return;
        captures[id] = value;
        start = stop + separator.length;
      }
      return captures;
    }
  };
}

// Apply number agreement to the template before placing any names into it.
function agree(output, values) {
  return output.replace(/\{(\d+)\} (island coins|items|islands|coins|times|topics|seconds|stops|characters)\b/g,
    (match, id) => values[id] === '1' ? match.slice(0, -1) : match);
}

export function makeTranslator(dict) {
  const literal = new Map(), patterns = [];
  for (const [raw, translation] of Object.entries(dict)) {
    const key = raw.trim();
    if (!key || typeof translation !== 'string') continue;
    if (key.search(slot) !== -1) {
      const pattern = template(key, translation);
      if (pattern) {
        patterns.push(pattern);
        // Accessible names can flatten full-width spaces in caption prefixes.
        if (key.includes('　') && !key.startsWith('{')) patterns.push(template(normalized(key), translation));
      }
    } else {
      literal.set(key, translation);
      const compact = normalized(key);
      if (compact !== key && !literal.has(compact)) literal.set(compact, translation);
    }
  }
  // Match a full sentence before its suffix, e.g. a purchase confirmation
  // before the shorter clothing-change label embedded in it.
  patterns.sort((a, b) => b.specificity - a.specificity);

  function phrase(input, depth = 0) {
    const direct = literal.get(input) ?? (!/[\r\n]/.test(input) ? literal.get(normalized(input)) : undefined);
    if (direct !== undefined) return direct;
    if (depth > 6 || input.length > 2048) return input;
    if (/[\r\n]/.test(input)) return input.split(/(\r\n?|\n)/).map(part => translate(part, depth + 1)).join('');
    for (const pattern of patterns) {
      const values = pattern.match(input);
      if (!values) continue;
      return agree(pattern.output, values).replace(slot, (token, id) =>
        values[id] === undefined ? token : translate(values[id], depth + 1));
    }
    const formatted = dateOrMeasure(input);
    if (formatted) return formatted;

    // Only split on delimiters that the app uses for structured UI. Never
    // replace a short word like 站 or a resident's name inside free prose.
    for (const [divider, joiner] of [[/ +[·・] +/, ' · '], [/　+/, ' · '],
      [/ *、 */, ', '], [/ *｜ */, ' · '], [/ +× +/, ' × ']]) {
      const parts = input.split(divider);
      if (parts.length < 2) continue;
      const pieces = parts.map(part => translate(part, depth + 1));
      return pieces.some((part, i) => part !== parts[i]) ? pieces.join(joiner) : input;
    }
    return input;
  }

  function translate(text, depth = 0) {
    if (typeof text !== 'string') return text;
    const key = text.trim();
    if (!key) return text;
    const result = phrase(key, depth);
    if (result === key) return text;
    const offset = text.indexOf(key);
    return text.slice(0, offset) + result + text.slice(offset + key.length);
  }
  return text => translate(text);
}
