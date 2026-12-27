import { content } from './content.js';
import { memorialId } from './memorial.js';
import { weeklyBank } from './weekly-issue-bank.js';
import { textBlockAttributes } from './text-selection.js';
import { escapeHtml as esc, externalLink } from './ui.js';

// A continuous cycle, independent of the browser's timezone and ISO week
// numbers. A calendar year can touch 54 different Monday–Sunday weeks.
const origin = Date.parse('2026-01-05T00:00:00+08:00');
const day = 86400000;
const week = 7 * day;
const indexAt = now => Math.floor((now - origin) / week);
const taipeiDate = time => new Date(time + 8 * 3600000).toISOString().slice(0, 10);
export const nextIssueTime = (now = Date.now()) => origin + (indexAt(now) + 1) * week;

export function weeklyIssue(id, now = Date.now()) {
  if (id === memorialId || typeof id !== 'string' || !Object.hasOwn(weeklyBank, id) || !Number.isFinite(+now)) return null;
  const lessons = weeklyBank[id];
  const cycle = lessons.length * (lessons[0].length - 3);
  const slot = ((indexAt(now) % cycle) + cycle) % cycle;
  const [situation, prompt, exercise, ...examples] = lessons[slot % lessons.length];
  const [place, title] = examples[Math.floor(slot / lessons.length)];
  const fill = text => text.replaceAll('○', place).replaceAll('△', title);
  const monday = nextIssueTime(now) - week;
  const reading = id === 'soochow' ? '教育與研究' : '權利概念';
  const source = content[id].nodes.find(([type]) => type === reading)[3];
  return {
    id, title, scenario: fill(situation), question: fill(prompt), action: fill(exercise), source,
    start: taipeiDate(monday), end: taipeiDate(monday + 6 * day)
  };
}

export function weeklyIssueArticle(id, { now = Date.now(), selectable = false, heading = 'h3' } = {}) {
  const entry = weeklyIssue(id, now);
  if (!entry) return '';
  const h = ['h2', 'h3', 'h4'].includes(heading) ? heading : 'h3';
  const attr = selectable ? ' ' + textBlockAttributes : '';
  const { start, end, title, scenario, question, action, source } = entry;
  return `<article class="weekly-issue" data-weekly-issue="${esc(id)}" data-week-start="${start}">
    <${h}${attr}>本週議題｜<span data-weekly-field="title">${esc(title)}</span></${h}>
    <p class="detail-meta"${attr}><time data-weekly-field="start" datetime="${start}">${start}</time> 至 <time data-weekly-field="end" datetime="${end}">${end}</time> · 模擬情境</p>
    <p${attr}><span data-weekly-field="scenario">${esc(scenario)}</span></p>
    <p${attr}><strong>想一想</strong>　<span data-weekly-field="question">${esc(question)}</span></p>
    <p${attr}><strong>動手做</strong>　<span data-weekly-field="action">${esc(action)}</span></p>
    <p class="news-sources">${externalLink(source, 'source-link')}</p>
  </article>`;
}

// The text edition is pre-rendered and contains only empty weekly slots.
// On Monday update the existing nodes so the focused link or paragraph
// stays in place. A backgrounded or restored page may miss its timer.
export function watchWeeklyIssues(doc = document) {
  const view = doc.defaultView;
  let timer;
  function refresh() {
    const now = Date.now();
    let changed = false;
    for (const slot of doc.querySelectorAll('[data-weekly-slot]')) {
      if (slot.querySelector('[data-weekly-issue]')) continue;
      const html = weeklyIssueArticle(slot.dataset.weeklySlot, { now, selectable: true });
      if (!html) continue;
      slot.innerHTML = html;
      changed = true;
    }
    for (const article of doc.querySelectorAll('[data-weekly-issue]')) {
      const item = weeklyIssue(article.dataset.weeklyIssue, now);
      if (!item || item.start === article.dataset.weekStart) continue;
      for (const field of article.querySelectorAll('[data-weekly-field]')) {
        const value = item[field.dataset.weeklyField];
        field.textContent = value;
        if (field.localName === 'time') field.dateTime = value;
      }
      article.dataset.weekStart = item.start;
      changed = true;
    }
    if (changed) doc.dispatchEvent(new Event('weekly-issues-updated'));
    view.clearTimeout(timer);
    timer = view.setTimeout(refresh, Math.max(1, nextIssueTime(now) - Date.now()));
  }
  const resume = () => { if (!doc.hidden) refresh(); };
  refresh();
  doc.addEventListener('visibilitychange', resume);
  view.addEventListener('pageshow', resume);
  return () => {
    view.clearTimeout(timer);
    doc.removeEventListener('visibilitychange', resume);
    view.removeEventListener('pageshow', resume);
  };
}
