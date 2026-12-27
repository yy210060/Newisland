// The feeds are editorial data, not markup. Unknown chapters (including
// transitional justice) and URLs outside these article routes are ineligible.
export const topicIds = Object.freeze(['soochow','gender','justice','migration','disability',
  'children','expression','labor','indigenous','housing','environment']);
export const maxEditions = topicIds.length + 2;
const day = 86400000;
const monday = Date.parse('2026-01-05T00:00:00+08:00');
export const taipeiDate = time => new Date(+time + 8 * 3600000).toISOString().slice(0,10);
export const nextIssueTime = (now = Date.now()) =>
  monday + (Math.floor((now - monday) / (7 * day)) + 1) * 7 * day;
export const weekStart = (now = Date.now()) => taipeiDate(nextIssueTime(now) - 7 * day);

const sources = new Map([
  ['中央通訊社', /^https:\/\/www\.cna\.com\.tw\/news\/[a-z]+\/(\d{8})\d{4}\.aspx$/],
  ['公視新聞網', /^https:\/\/news\.pts\.org\.tw\/article\/\d+$/],
  ['東吳校訊', /^https:\/\/web-ch\.scu\.edu\.tw\/epaper\/news\/\d+\/\d+$/],
  ['東吳大學', /^https:\/\/news\.scu\.edu\.tw\/news\/\d+$/]
]);

const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
const plain = (text, limit) => typeof text === 'string' && text.trim().length >= 2 &&
  text.length <= limit && !/[\u0000-\u001f\u007f<>\u202a-\u202e\u2066-\u2069]/u.test(text);

export function isStory(item, asOfDay = taipeiDate(Date.now())) {
  if (!item || !validDate(item.published) || item.published > asOfDay ||
      !plain(item.title,160) || !plain(item.summary,320) || !plain(item.url,200)) return false;
  const match = sources.get(item.publisher)?.exec(item.url);
  return Boolean(match && (!match[1] || match[1] === item.published.replaceAll('-','')));
}

function report({title, summary, published, publisher, url}) {
  return {title, summary, published, publisher, url};
}

// Select separately for each chapter. A late edition or a missing report
// never reclocks an old article or displaces a newer, verified selection.
export function newsForWeek(data, now = Date.now()) {
  const selected = {};
  if (!Array.isArray(data?.editions) || data.editions.length > maxEditions || !Number.isFinite(+now)) return selected;
  const current = weekStart(now);
  for (const edition of data.editions) {
    if (!validDate(edition?.week) || edition.week > current || !edition.items) continue;
    const start = Date.parse(edition.week);
    if (new Date(start).getUTCDay() !== 1) continue;
    const limit = taipeiDate(Math.min(+now,start+6*day));
    for (const id of topicIds) {
      const item = edition.items[id];
      if (selected[id]?.week >= edition.week || !isStory(item,limit)) continue;
      const related = item.related;
      selected[id] = {week:edition.week, ...report(item)};
      if (isStory(related,limit) && related.published < item.published && related.url !== item.url) {
        selected[id].related = report(related);
      }
    }
  }
  return selected;
}
