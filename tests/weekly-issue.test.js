import assert from 'node:assert/strict';
import test from 'node:test';
import { content } from '../src/content.js';
import { regularIslands } from '../src/islands.js';
import { memorialId } from '../src/memorial.js';
import { nextIssueTime, weeklyIssue, weeklyIssueArticle, watchWeeklyIssues } from '../src/weekly-issue.js';

const week = 7 * 86400000;
const monday = Date.parse('2026-12-28T00:00:00+08:00');

test('Taipei schedule rolls over at Monday midnight, including year boundaries and leap years', () => {
  for (const [date, start, end] of [
    ['2026-12-27T15:59:59.999Z', '2026-12-21', '2026-12-27'],
    ['2026-12-27T16:00:00.000Z', '2026-12-28', '2027-01-03'],
    ['2027-01-01T05:00:00.000Z', '2026-12-28', '2027-01-03'],
    ['2028-02-29T23:59:59+08:00', '2028-02-28', '2028-03-05'],
    ['2024-12-31T20:00:00+08:00', '2024-12-30', '2025-01-05']
  ]) {
    const now = new Date(date);
    const entry = weeklyIssue('soochow', now);
    assert.equal(entry.start, start);
    assert.equal(entry.end, end);
    assert.equal(nextIssueTime(now), Date.parse(start + 'T00:00:00+08:00') + week);
    assert.deepEqual(weeklyIssue('soochow', nextIssueTime(now) - 1), entry);
    assert.notEqual(weeklyIssue('soochow', nextIssueTime(now)).title, entry.title);
  }
});

test('each of eleven eligible chapters gets 54 distinct cases, questions and actions with existing sources', () => {
  assert.equal(regularIslands.length, 11);
  for (const { id } of regularIslands) {
    const cases = Array.from({ length: 54 }, (_, i) => weeklyIssue(id, monday + i * week));
    for (const field of ['title', 'scenario', 'question', 'action']) {
      assert.equal(new Set(cases.map(item => item[field])).size, 54, id + ' ' + field);
    }
    for (const { title, scenario, question, action, source } of cases) {
      assert.ok(title && scenario.includes(title), id);
      assert.match(question, /？$/u);
      assert.match(action, /。$/u);
      assert.doesNotMatch(scenario + question + action, /[○△]|undefined|轉型正義|即時新聞/u);
      assert.ok(content[id].nodes.some(node => node[3] === source && source?.[1]?.startsWith('https://')));
    }
    assert.equal(weeklyIssue(id, monday + 54 * week).title, cases[0].title);
  }
});

test('weekly exercises never enter memorial material, place pages or unrecognized keys', () => {
  for (const id of [memorialId, 'plaza', 'airport', '__proto__', 'constructor', 'toString', null, undefined]) {
    assert.equal(weeklyIssue(id, monday), null);
    assert.equal(weeklyIssueArticle(id), '');
  }
});

test('both views include the same exercise, with keyboard-selectable blocks in the text edition', () => {
  for (const { id } of regularIslands) {
    const item = weeklyIssue(id, monday);
    const standard = weeklyIssueArticle(id, { now: monday });
    const text = weeklyIssueArticle(id, { now: monday, selectable: true, heading: 'h4' });
    for (const html of [standard, text]) {
      for (const field of ['title', 'scenario', 'question', 'action', 'start', 'end']) {
        assert.ok(html.includes(item[field]), id + ' ' + field);
      }
      assert.match(html, /模擬情境/u);
      assert.match(html, /class="source-link" href="https:\/\//u);
      assert.ok(html.includes('data-weekly-issue="' + id + '"'));
    }
    assert.doesNotMatch(standard, /tabindex/u);
    assert.match(standard, /<h3>/u);
    assert.match(text, /<h4 tabindex="0" data-text-block>/u);
    assert.equal((text.match(/tabindex="0" data-text-block/gu) ?? []).length, 5);
  }
});

test('the watcher fills text slots, updates existing fields in place, resumes and disconnects', t => {
  t.mock.method(Date, 'now', () => now);
  let now = monday - 1;
  const doc = new EventTarget();
  const pending = new Map();
  const view = doc.defaultView = new EventTarget();
  view.setTimeout = (fn, ms) => { pending.set(fn, ms); return fn; };
  view.clearTimeout = fn => pending.delete(fn);
  const slots = ['soochow', memorialId].map(weeklySlot => ({
    dataset: { weeklySlot }, innerHTML: '', querySelector() { return this.innerHTML; }
  }));
  const fields = ['start', 'end', 'title', 'scenario', 'question', 'action'].map(weeklyField => ({
    dataset: { weeklyField }, localName: ['start','end'].includes(weeklyField) ? 'time' : 'span'
  }));
  const article = { dataset: { weeklyIssue: 'gender' }, querySelectorAll: () => fields };
  doc.querySelectorAll = selector => selector === '[data-weekly-slot]' ? slots : [article];
  let updated = 0;
  doc.addEventListener('weekly-issues-updated', () => updated++);
  const stop = watchWeeklyIssues(doc);
  assert.match(slots[0].innerHTML, /data-text-block/u);
  assert.equal(slots[1].innerHTML, '');
  assert.equal(fields[0].dateTime, '2026-12-21');
  assert.deepEqual([...pending.values()], [1]);
  now = monday;
  pending.keys().next().value();
  assert.equal(fields[0].dateTime, '2026-12-28');
  for (const field of fields) {
    assert.equal(field.textContent, weeklyIssue('gender', now)[field.dataset.weeklyField]);
  }
  assert.deepEqual([...pending.values()], [week]);
  now += week * 2;
  doc.hidden = true;
  doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(updated, 2);
  doc.hidden = false;
  doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(fields[0].dateTime, '2027-01-11');
  view.dispatchEvent(new Event('pageshow'));
  assert.equal(updated, 3);
  assert.equal(pending.size, 1);
  stop();
  now += week;
  view.dispatchEvent(new Event('pageshow'));
  assert.equal(pending.size, 0);
  assert.equal(updated, 3);
});

test('the static text document reserves weekly slots without freezing dates or replacing the archives', async () => {
  const { textArticle } = await import('../src/text-content.js');
  const html = textArticle();
  const reserved = [...html.matchAll(/data-weekly-slot="([^"]+)"/gu)].map(m => m[1]);
  assert.deepEqual(reserved.sort(), regularIslands.map(({ id }) => id).sort());
  assert.doesNotMatch(html, /data-weekly-issue|data-week-start/u);
  const memorial = html.split('id="text-' + memorialId + '"')[1].split('</section>')[0];
  assert.doesNotMatch(memorial, /data-weekly-slot/u);
  assert.match(memorial, /重大歷史新聞/u);
});
