import edition from '../content/weekly-news.json' with { type:'json' };
import { newsForWeek, nextIssueTime, weekStart, topicIds, taipeiDate } from './news-format.js';
import { textBlockAttributes } from './text-selection.js';
import { escapeHtml as esc, externalLink } from './ui.js';

export { nextIssueTime };
const cacheKey = 'scu-atlas-news-v1';
let remote;
function selectNews(now) {
  const fallback = newsForWeek(edition, now);
  for (const [id, story] of Object.entries(newsForWeek(remote, now))) {
    if (!fallback[id] || story.week >= fallback[id].week) fallback[id] = story;
  }
  return fallback;
}
export function weeklyIssue(id, now = Date.now()) {
  return topicIds.includes(id) ? selectNews(now)[id] ?? null : null;
}

function range(week) {
  const end = taipeiDate(Date.parse(week) + 6 * 86400000);
  return week + ' 至 ' + (week.slice(0,4) === end.slice(0,4) ? end.slice(5) : end);
}

function report(item, attr, related) {
  const label = related ? '延伸報導' : '閱讀原文';
  return `<p class="news-byline"${attr}><span data-field="publisher">${esc(item.publisher)}</span> · <time data-field="published" datetime="${item.published}">${item.published}</time> 刊登</p>
    <p class="news-summary"${attr}>${esc(item.summary)}</p>
    <p class="news-sources">${externalLink([label+' · '+item.publisher,item.url],'source-link')}</p>`;
}

export function weeklyIssueArticle(id, {now = Date.now(), selectable = false} = {}) {
  const item = weeklyIssue(id, now);
  if (!item) return '';
  const attr = selectable ? ' ' + textBlockAttributes : '';
  return `<article class="weekly-issue" data-weekly-issue="${id}" data-week-start="${item.week}" aria-label="每週新聞選讀">
    <p class="news-edition"${attr}><strong>新聞選讀</strong> <span>${range(item.week)}</span></p>
    <h3${attr}>${esc(item.title)}</h3>
    ${report(item,attr,false)}
    <details${!item.related ? ' hidden' : selectable ? ' open' : ''}><summary>延伸閱讀</summary>
      ${item.related ? '<h4'+attr+'>'+esc(item.related.title)+'</h4>'+report(item.related,attr,true) : ''}
    </details>
  </article>`;
}

// Preserve focused paragraphs, links and an open disclosure when an edition
// changes. Links and dates are updated together with the visible text.
function refreshArticle(article, item) {
  const primary = article.querySelector('a');
  if (article.dataset.weekStart === item.week && primary.href === item.url &&
      article.querySelector('h3').textContent === item.title &&
      article.querySelector('.news-summary').textContent === item.summary &&
      article.querySelector('time').dateTime === item.published &&
      article.querySelector('details a')?.href === item.related?.url &&
      article.querySelector('details h4')?.textContent === item.related?.title &&
      article.querySelector('details .news-summary')?.textContent === item.related?.summary) return false;
  const heading = article.querySelector('h3');
  const attr = heading.hasAttribute('data-text-block') ? ' ' + textBlockAttributes : '';
  article.dataset.weekStart = item.week;
  article.querySelector('.news-edition span').textContent = range(item.week);
  function apply(parent, record, secondary) {
    parent.querySelector(secondary ? 'h4' : 'h3').textContent = record.title;
    parent.querySelector('[data-field="publisher"]').textContent = record.publisher;
    const date = parent.querySelector('[data-field="published"]');
    date.dateTime = date.textContent = record.published;
    parent.querySelector('.news-summary').textContent = record.summary;
    const a = parent.querySelector('a');
    a.href = record.url;
    a.firstChild.nodeValue = (secondary ? '延伸報導' : '閱讀原文')+' · '+record.publisher+' ';
  }
  apply(article,item,false);
  const details = article.querySelector('details');
  if (item.related) {
    if (!details.querySelector('h4')) details.insertAdjacentHTML('beforeend','<h4'+attr+'></h4>'+report(item.related,attr,true));
    // Make new material reachable with Tab in the text atlas while respecting
    // a reader who explicitly collapsed a previously available story.
    if (details.hidden && heading.hasAttribute('data-text-block')) details.open = true;
    details.hidden = false;
    apply(details,item.related,true);
  } else if (!details.hidden) {
    if (details.contains(article.ownerDocument.activeElement)) primary.focus({preventScroll:true});
    details.replaceChildren(details.querySelector('summary'));
    details.open = false;
    details.hidden = true;
  }
  return true;
}

export function watchWeeklyIssues(doc = document) {
  const view = doc.defaultView;
  let timer, stopped = false, pending = false, due = 0;
  try { remote = JSON.parse(view.localStorage.getItem(cacheKey)); } catch { /* Offline or no storage */ }

  function paint(now) {
    const selected = selectNews(now);
    let changed = false;
    for (const article of doc.querySelectorAll('[data-weekly-issue]')) {
      const item = selected[article.dataset.weeklyIssue];
      if (item && refreshArticle(article,item)) changed = true;
    }
    if (changed) doc.dispatchEvent(new Event('weekly-issues-updated'));
  }

  async function refresh() {
    if (stopped || pending || doc.hidden || !doc.querySelector('[data-weekly-issue]')) return;
    const now = Date.now();
    paint(now);
    if (now < due) return;
    pending = true;
    view.clearTimeout(timer);
    const week = weekStart(now);
    let current = false;
    try {
      const response = await view.fetch('/api/weekly-news', { signal:AbortSignal.timeout(8000) });
      if (!response.ok) throw Error();
      const feed = await response.json();
      if (stopped) return;
      const reports = newsForWeek(feed, now);
      const previous = selectNews(now);
      for (const id of topicIds) {
        if (reports[id] && (!previous[id] || reports[id].week >= previous[id].week)) previous[id] = reports[id];
      }
      if (Object.keys(reports).length) {
        // Compact the last valid story for each chapter to survive offline visits.
        const byWeek = new Map();
        for (const [id,{week,...story}] of Object.entries(previous)) {
          if (!byWeek.has(week)) byWeek.set(week,{});
          byWeek.get(week)[id] = story;
        }
        remote = {editions:[...byWeek].map(([week,items])=>({week,items}))};
        paint(now);
        current = Object.values(reports).some(story=>story.week === week);
        try { view.localStorage.setItem(cacheKey,JSON.stringify(remote)); } catch { /* Private browsing */ }
      }
    } catch { /* Source unavailable. Keep the last verified date and link. */ }
    finally {
      pending = false;
      if (!stopped) {
        due = Math.min(nextIssueTime(now), now + (current ? 86400000 : 3600000));
        timer = view.setTimeout(refresh, Math.max(1,due-Date.now()));
      }
    }
  }
  void refresh();
  doc.addEventListener('visibilitychange',refresh);
  view.addEventListener('pageshow',refresh);
  function stop() {
    stopped=true;
    view.clearTimeout(timer);
    doc.removeEventListener('visibilitychange',refresh);
    view.removeEventListener('pageshow',refresh);
  }
  return {refresh,stop};
}
