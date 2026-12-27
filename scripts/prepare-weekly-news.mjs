// The editor supplies a map of newly verified articles, never generated cases.
// Leave a missing topic at its actual last selection date. Keep a full base
// and all issues still needed to recover the current and upcoming selections.
import { readFile, writeFile, rename, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { maxEditions, nextIssueTime, weekStart, taipeiDate, topicIds, isStory, newsForWeek } from '../src/news-format.js';

export function prepareEdition(feed, items, now = Date.now()) {
  const week = weekStart(nextIssueTime(now));
  const previous = newsForWeek(feed,now);
  if (feed.editions.some(e=>e.week >= week)) throw Error('目標週次已有稿件，請勿覆寫。');
  if (!Object.keys(items).length) throw Error('沒有已查核的新報導。');
  const used = new Set(feed.editions.flatMap(e=>Object.values(e.items).flatMap(s=>[s.url,s.related?.url])));
  const fresh = {};
  for (const [id, item] of Object.entries(items)) {
    if (!topicIds.includes(id) || !isStory(item,taipeiDate(now)) || used.has(item.url) ||
        Object.keys(item).some(k=>!['title','summary','publisher','published','url'].includes(k))) {
      throw Error(id+' 的稿件重複或資料有誤。');
    }
    used.add(item.url);
    const old = previous[id];
    if (!old || old.published > item.published) throw Error(id+' 的報導早於現有選讀。');
    fresh[id] = {...item};
    if (old.published < item.published) {
      const {week:oldWeek,related,...source}=old;
      fresh[id].related = source;
    } else if (old.related) fresh[id].related=old.related;
  }
  const editions = [...feed.editions].sort((a,b)=>a.week.localeCompare(b.week));
  const needed = new Set([editions[0].week,...Object.values(previous).map(s=>s.week)]);
  while (editions.length >= maxEditions) {
    const i = editions.findIndex(e=>!needed.has(e.week));
    if(i<0)throw Error('無法保留所有正在展示的新聞。');
    editions.splice(i,1);
  }
  return {editions:[...editions,{week,items:fresh}]};
}

if (process.argv[1]===fileURLToPath(import.meta.url)) {
  const path = fileURLToPath(new URL('../content/weekly-news.json',import.meta.url));
  const pending = path+'.pending';
  if (!process.argv[2]) throw Error('請指定已核對原文的新聞 JSON。');
  const next = prepareEdition(JSON.parse(await readFile(path)),JSON.parse(await readFile(process.argv[2])));
  try {
    await writeFile(pending,JSON.stringify(next,null,2)+'\n');
    execFileSync(process.execPath,[fileURLToPath(new URL('./check-weekly-news.mjs',import.meta.url)),pending],{stdio:'inherit'});
    await rename(pending,path);
  } finally { await rm(pending,{force:true}); }
}
