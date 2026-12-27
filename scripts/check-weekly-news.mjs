import { readFile } from 'node:fs/promises';
import * as http from 'node:http';
import { parseArgs } from 'node:util';
import { islandById } from '../src/islands.js';
import { isStory, maxEditions, taipeiDate, topicIds, weekStart } from '../src/news-format.js';

const usage = '用法　node scripts/check-weekly-news.mjs [content/weekly-news.json] [--links]';
const object = value => value && typeof value === 'object' && !Array.isArray(value);
const topic = id => islandById.has(id) ? `${islandById.get(id).name} (${id})` : id;

function validate(data) {
  if (!Array.isArray(data?.editions) || !data.editions.length) throw Error('至少要有一期 editions。');
  if (data.editions.length > maxEditions) throw Error(`最多保留 ${maxEditions} 期，請先整併較早的報導，並確認首期完整。`);
  const today = taipeiDate(Date.now());
  const weeks = new Map(), links = new Map(), current = new Map(), errors = [];
  for (const [i, edition] of data.editions.entries()) {
    const week = edition?.week;
    const date = typeof week === 'string' ? Date.parse(week) : NaN;
    if (!Number.isFinite(date) || weekStart(date) !== week) {
      errors.push(`第 ${i + 1} 筆 week 須為台灣週一日期 YYYY-MM-DD`);
    } else if (weeks.has(week)) errors.push(`${week} 週次重複`);
    else if (!object(edition.items)) errors.push(`${week} 缺少 items 物件`);
    else weeks.set(week, edition.items);
  }
  for (const [index, week] of [...weeks.keys()].sort().entries()) {
    const items = weeks.get(week);
    const sunday = taipeiDate(Date.parse(week) + 6 * 86400000);
    const asOf = today < sunday ? today : sunday;
    const missing = topicIds.filter(id => !Object.hasOwn(items, id));
    if (!index && missing.length) errors.push(`${week} 首期缺少 ${missing.map(topic).join('、')}`);
    console.log(`${week}　列入 ${topicIds.length - missing.length} 題` +
      (index && missing.length ? `，沿用 ${missing.map(topic).join('、')}` : ''));
    for (const [id, item] of Object.entries(items)) {
      const label = `${week} ${topic(id)}`;
      if (!topicIds.includes(id)) {
        errors.push(`${label} 不屬於每週新聞主題`);
        continue;
      }
      const articles = [];
      const check = (story, role) => {
        const where = `${label} ${role}`;
        if (!object(story) || !isStory(story, asOf)) {
          const missing = ['title', 'publisher', 'url', 'published', 'summary'].filter(field =>
            typeof story?.[field] !== 'string' || !story[field].trim());
          const detail = missing.length ? '欄位缺漏或格式不符 ' + missing.join('、')
            : `請核對媒體與原文網址、發布日期（最晚 ${asOf}）及標題與摘要的格式`;
          errors.push(`${where}　${detail}`);
          return;
        }
        articles.push({ key: story.url, where });
        if (!links.has(story.url)) links.set(story.url, new Set());
        links.get(story.url).add(`${topic(id)} ${role}`);
      };
      check(item, '主報導');
      if (object(item) && Object.hasOwn(item, 'related')) {
        check(item.related, '延伸報導');
        if (item.related?.published >= item.published) errors.push(`${label} 延伸報導須早於主報導`);
        if (object(item.related) && Object.hasOwn(item.related, 'related')) errors.push(`${label} 延伸報導不可再嵌套 related`);
      }
      current.set(id, articles);
    }
    // A partial edition can still collide with a story carried over on another topic.
    const seen = new Map();
    for (const articles of current.values()) for (const { key, where } of articles) {
      if (seen.has(key)) errors.push(`${week} 同週報導重複　${seen.get(key)}、${where}　${key}`);
      else seen.set(key, where);
    }
  }
  if (errors.length) throw Error(errors.join('\n'));
  console.log(`資料檢查通過，共 ${weeks.size} 期、${topicIds.length} 個主題、${links.size} 個原文網址。`);
  return links;
}

async function probe(url) {
  try {
    // Some newsrooms reject HEAD. Read only the opening HTML to spot challenge pages.
    const response = await fetch(url, { signal: AbortSignal.timeout(9000), headers: { accept: 'text/html,*/*;q=0.8' } });
    const { status } = response;
    const reader = response.body?.getReader();
    let opening = '';
    try {
      const decoder = new TextDecoder();
      while (reader && response.ok && opening.length < 16384 && !/<\/title>/i.test(opening)) {
        const { done, value } = await reader.read();
        if (done) break;
        opening += decoder.decode(value, { stream: true });
      }
    } finally {
      await reader?.cancel();
    }
    if ([401, 403, 429].includes(status) || response.headers.get('cf-mitigated') === 'challenge' ||
        /<title[^>]*>\s*(Just a moment|Access denied|Attention Required|Captcha|人機驗證)/i.test(opening)) {
      return ['可能被擋／限流', status];
    }
    if (status === 404 || status === 410) return ['確認失效', status];
    if (!response.ok || !opening || /<title[^>]*>[^<]*(404|not found|找不到頁面|網頁不存在)/i.test(opening) ||
        (response.redirected && new URL(response.url).pathname === '/')) {
      return ['需人工複查', status];
    }
    return ['可連線', status];
  } catch (error) {
    return ['需人工複查', error.name === 'TimeoutError' ? '逾時' : '連線失敗'];
  }
}

async function checkLinks(links) {
  // Use the caller's configured network proxy on Node versions that support it.
  http.setGlobalProxyFromEnv?.();
  const urls = [...links.keys()];
  const counts = new Map();
  for (let i = 0; i < urls.length; i += 4) {
    const batch = urls.slice(i, i + 4);
    const results = await Promise.all(batch.map(probe));
    for (const [j, [category, status]] of results.entries()) {
      const url = batch[j];
      counts.set(category, (counts.get(category) ?? 0) + 1);
      console.log(`[${category} ${status}] ${[...links.get(url)].join('、')}　${url}`);
    }
  }
  console.log([...counts].map(([label, count]) => `${label} ${count} 筆`).join('，'));
  if (counts.has('確認失效')) process.exitCode = 1;
}

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true, options: { links: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } }
  });
  if (positionals.length > 1) throw Error(usage);
  if (values.help) console.log(usage, '\n預設只檢查本機資料。加上 --links 才會連線檢查原文。');
  else {
    const path = positionals[0] ?? new URL('../content/weekly-news.json', import.meta.url);
    const links = validate(JSON.parse(await readFile(path, 'utf8')));
    if (values.links) await checkLinks(links);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
