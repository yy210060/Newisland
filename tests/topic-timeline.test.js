import test from 'node:test';
import assert from 'node:assert/strict';
import { archiveDetails, eventArchive, biographyArchive } from '../src/history.js';
import { memorialId } from '../src/memorial.js';
import { content, tour } from '../src/content.js';
import { figuresById } from '../src/citizens.js';
import { textArticle } from '../src/text-content.js';
import { escapeHtml as esc } from '../src/ui.js';

const topics = tour.slice(1);
const article = textArticle();
const timeline = topic => archiveDetails(eventArchive[topic], content[topic].nodes[0][3], { topic });
const rows = topic => {
  const [, events,, periods] = eventArchive[topic];
  return periods ? periods.flatMap(([, dates]) => dates) : events;
};

test('every historical record appears in a native disclosure and in the expanded, selectable text edition', () => {
  assert.equal(topics.length, 11);
  for (const topic of topics) {
    const html = timeline(topic);
    const details = [...html.matchAll(/<details(?: open)?><summary>(.+?)<\/summary><p>(.+?)<\/p><\/details>/g)];
    const section = article.split('id="text-' + topic + '"')[1].split('</section>')[0];
    assert.equal(details.length, rows(topic).length, topic);
    assert.doesNotMatch(section, /topic-timeline|<button/);
    assert.match(section, /<h4 class="archive-label" tabindex="0" data-text-block>對照閱讀<\/h4>/);
    for (const [index, [date, note, source]] of rows(topic).entries()) {
      const [, label, body] = details[index];
      assert.ok(label.includes(esc(date)), topic + date);
      assert.match(label, /<\/strong> .+/, topic + date);
      assert.ok(body.includes(esc(note)));
      if (source) assert.ok(body.includes(esc(source[1])));
      assert.ok(section.includes('<li tabindex="0" data-text-block>' + label + '。' + body + '</li>'));
    }
  }
});

test('each timeline links a biography from the same topic and its own life scenario, in both views', () => {
  for (const topic of topics) {
    const html = timeline(topic);
    const id = html.match(/data-figure="(figure-\d+)"/)?.[1];
    const figure = figuresById.get(id);
    assert.equal(figure?.island, topic);
    const index = Number(html.match(/data-node="(\d+)"/)?.[1]);
    const [type, title] = content[topic].nodes[index];
    assert.equal(type, '生活情境');
    assert.ok(html.includes(esc(title)));
    for (const anchor of [id, topic + '-scenario']) {
      assert.ok(article.includes('href="#text-' + anchor + '"'));
      assert.equal(article.split('id="text-' + anchor + '"').length, 2);
    }
    const biography = archiveDetails(biographyArchive[id], null, { person: true });
    assert.doesNotMatch(biography, /timeline-profile|<details/);
  }
});

test('the memorial keeps its three periods, notice and bypass before the history links', () => {
  const html = timeline(memorialId);
  assert.equal(html.match(/<ol class="archive-timeline topic-timeline">/g).length, 3);
  assert.match(html, /data-figure="figure-27"/);
  assert.doesNotMatch(html, /進度|解鎖|獎勵|收藏|data-action="save"/);
  const section = article.split('id="text-' + memorialId + '"')[1].split('</section>')[0];
  const firstDate = section.indexOf('1947.02.27');
  for (const text of ['內容提醒', '略過本展']) {
    assert.ok(section.indexOf(text) >= 0 && section.indexOf(text) < firstDate);
  }
});

test('the text edition exposes the supplementary portrait transcript to Tab after the warning and skip link', () => {
  const section = article.split('id="text-figure-22"')[1].split('id="text-figure-23"')[0];
  const supplement = section.indexOf('<details open><summary>補充資料');
  const skip = section.indexOf('略過，前往下一節');
  assert.ok(skip > 0 && skip < supplement);
  assert.ok(section.indexOf('id="atlas-portrait-description-figure-22" tabindex="0" data-text-block') > supplement);
});
