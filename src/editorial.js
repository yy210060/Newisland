import { islandById, topicName } from './islands.js';
import { facilityCases, facilityQuestions } from './facility-questions.js';
import { memorialId, memorialNotice, memorialSetting, memorialChapterSetting, memorialSources } from './memorial.js';
import { textBlockAttributes } from './text-selection.js';
import { escapeHtml as esc, externalLink } from './ui.js';

const block = selectable => selectable ? ' ' + textBlockAttributes : '';

export function editorialLinks(sources) {
  return (sources ?? []).map(source => externalLink(source, 'source-link')).join(' ');
}

export function topicLinks(ids, selectable = false, chapters = false) {
  return (ids ?? []).map(id => {
    const name = esc(topicName(islandById.get(id), chapters));
    return selectable ? `<a class="source-link" href="#text-${id}">${name}</a>`
      : `<button type="button" class="plain" data-island="${id}">${name}</button>`;
  }).join(' ');
}

export function nodeNotes(notes, selectable = false, chapters = false) {
  if (!notes) return '';
  const items = notes.items?.map(item => `<li${block(selectable)}>${esc(item)}</li>`).join('');
  const links = [editorialLinks(notes.sources), topicLinks(notes.topics, selectable, chapters)].filter(Boolean).join(' ');
  return `${items ? `<ul>${items}</ul>` : ''}${links ? `<p class="detail-meta">${links}</p>` : ''}`;
}

export function updatedNote(date, selectable = false) {
  return date ? `<p class="detail-meta"${block(selectable)}>資料更新日期 <time datetime="${esc(date)}">${esc(date)}</time></p>` : '';
}

export const villageOverview = '紅瓦村島是取材自竹富島的虛構聚落。白砂巷道旁可見紅瓦屋頂、低矮的石牆和庭院植栽。村內十間民宅各有兩間臥室。';
export const villageSource = 'https://kunishitei.bunka.go.jp/bsys/maindetails/103/41';

export function villageHomeSummary(home, reference, english = false) {
  const rooms = esc(home.rooms);
  const label = english ? `Village home · ${rooms} private suites, one per resident`
    : `${esc(home.type)} · ${rooms} 間獨立套房，每人一間`;
  const source = externalLink([english ? 'Taketomi Island, Okinawa' : reference[0], reference[1]], 'source-link');
  const story = english
    ? `Red Tile Village is a fictional settlement inspired by ${source}. Look for Ryukyuan red tiles, low coral stone walls and white-sand lanes.`
    : `紅瓦村是取材自${source}的虛構聚落。沿途可以看到${esc(reference[2])}。`;
  return `<p class="detail-meta" translate="no">${label}</p>
    <details class="scene-reading" translate="no"><summary>${english ? 'What inspired the village?' : '紅瓦村的建築原型'}</summary>
      <p>${story}</p>
    </details>`;
}

export const harborOverview = '潮港海外島取材自沖繩那霸。從琉球王國的歷史到跨海移居的故事，這些港口街區讓人看見人的移動如何改變語言、工作與社區生活。島上的設施與人物活動是教學情境。';

export function facilityLearning(id, selectable = false, chapters = false) {
  const study = facilityCases[id];
  if (study) {
    const links = [topicLinks(study.topics, selectable, chapters), editorialLinks(study.sources)].filter(Boolean).join(' ');
    return `<div class="facility-learning" data-rights-case="${esc(id)}">
      <p${block(selectable)}><strong>真實案例</strong>　${esc(study.title)}</p>
      <p class="detail-meta"${block(selectable)}>${esc(study.context)}</p>
      <p${block(selectable)}>${esc(study.summary)}</p>
      <p class="detail-meta">${links}</p>
    </div>`;
  }
  const entry = facilityQuestions[id];
  if (!entry) return '';
  const [body, topics, source] = entry;
  const links = [topicLinks(topics, selectable, chapters), source ? editorialLinks([source]) : ''].filter(Boolean).join(' ');
  return `<div class="facility-learning" data-rights-question="${esc(id)}"><p${block(selectable)}><strong>人權提問</strong>　${esc(body)}</p>${links ? `<p class="detail-meta">${links}</p>` : ''}</div>`;
}

export function contentNotice(subject, skip, selectable = false) {
  const text = subject === memorialId ? memorialNotice : subject === 'figure-22' ? '以下生平記述涉及自焚。' : '';
  if (!text) return '';
  return `<div class="profile-note content-notice" role="note" aria-label="內容提醒">
    <p id="${selectable ? 'text-' : ''}notice-${subject}"${block(selectable)}><strong>內容提醒</strong>　${esc(text)}你可以稍後再讀。</p>
    <p${block(selectable)}>如需情緒支持，可撥 <a href="tel:1925">1925</a> 安心專線，24 小時免費服務。 ${externalLink(['衛生福利部安心專線', 'https://www.mohw.gov.tw/cp-16-19209-1.html'], 'source-link')}</p>
    ${skip}
  </div>`;
}

export function memorialCredits(scope, selectable = false, chapters = false) {
  const originalTopic = islandById.get('indigenous');
  const readingScope = chapters ? scope.replace(originalTopic.name, topicName(originalTopic, true)) : scope;
  return `<p class="profile-note"${block(selectable)}>${esc(chapters ? memorialChapterSetting : memorialSetting)}</p>
    <p${block(selectable)}>${esc(readingScope)}</p>
    <p class="detail-meta">${topicLinks(['indigenous'], selectable, chapters)} ${editorialLinks([memorialSources.indigenous])}</p>`;
}
