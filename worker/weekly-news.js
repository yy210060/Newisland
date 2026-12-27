import { newsForWeek, nextIssueTime } from '../src/news-format.js';

const source = 'https://raw.githubusercontent.com/yy210060/Newisland/main/content/weekly-news.json';

// One public file, no access token, cookies, visitor input, ledger or D1.
// Do not expose future issues or proxy arbitrary HTML from upstream.
export async function weeklyNewsResponse(now = Date.now(), requestFeed = fetch) {
  try {
    const response = await requestFeed(source, {
      headers: { Accept: 'application/json, text/plain' },
      cf: { cacheEverything: true, cacheTtl: 300 },
      redirect: 'manual', signal: AbortSignal.timeout(5500)
    });
    if (!response.ok || Number(response.headers.get('content-length')) > 192000) throw Error();
    const text = await response.text();
    if (text.length > 192000) throw Error();
    const current = newsForWeek(JSON.parse(text), now);
    if (!Object.keys(current).length) throw Error();
    const groups = new Map();
    for (const [id, {week, ...item}] of Object.entries(current)) {
      if (!groups.has(week)) groups.set(week, {});
      groups.get(week)[id] = item;
    }
    const seconds = Math.min(3600, Math.floor((nextIssueTime(now)-now)/1000));
    return Response.json({editions:[...groups].map(([week,items])=>({week,items}))}, {
      headers: {'cache-control':'public, max-age='+seconds+', must-revalidate', 'x-content-type-options':'nosniff'}
    });
  } catch {
    return Response.json({error:'暫時無法更新新聞，保留已核對的報導。'}, {
      status:503, headers:{'cache-control':'no-store'}
    });
  }
}
