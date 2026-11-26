import { islandById } from './islands.js';
import { memorialId, memorialNotice, memorialSetting, memorialSources } from './memorial.js';
import { textBlockAttributes } from './text-selection.js';
import { escapeHtml as esc, externalLink } from './ui.js';

const block = selectable => selectable ? ' ' + textBlockAttributes : '';

export function editorialLinks(sources) {
  return (sources ?? []).map(source => externalLink(source, 'source-link')).join(' ');
}

export function topicLinks(ids, selectable = false) {
  return (ids ?? []).map(id => {
    const name = esc(islandById.get(id)?.name);
    return selectable ? `<a class="source-link" href="#text-${id}">${name}</a>`
      : `<button type="button" class="plain" data-island="${id}">${name}</button>`;
  }).join(' ');
}

export function nodeNotes(notes, selectable = false) {
  if (!notes) return '';
  const items = notes.items?.map(item => `<li${block(selectable)}>${esc(item)}</li>`).join('');
  const links = [editorialLinks(notes.sources), topicLinks(notes.topics, selectable)].filter(Boolean).join(' ');
  return `${items ? `<ul>${items}</ul>` : ''}${links ? `<p class="detail-meta">${links}</p>` : ''}`;
}

export function updatedNote(date, selectable = false) {
  return date ? `<p class="detail-meta"${block(selectable)}>資料更新日期 <time datetime="${esc(date)}">${esc(date)}</time></p>` : '';
}

export const villageOverview = '紅瓦村島是取材自竹富島的虛構聚落。白砂巷道旁可見紅瓦屋頂、低矮的石牆和庭院植栽。村內十間民宅各有兩間臥室。';
export const villageSource = 'https://kunishitei.bunka.go.jp/bsys/maindetails/103/41';

export const harborOverview = '潮港海外島取材自沖繩那霸。從琉球王國的歷史到跨海移居的故事，這些港口街區讓人看見人的移動如何改變語言、工作與社區生活。島上的設施與人物活動是教學情境。';

const learning = {
  court: ['尖峰時段怎麼分配場地，才能讓不同年齡、經驗和能力的人都能上場？請先看看共用半場的入口和候場空間。', ['children'], ['《兒童權利公約》第 31 條', 'https://www.ohchr.org/en/instruments-mechanisms/instruments/convention-rights-child']],
  wheel: ['從排隊、登乘到緊急撤離，輪椅使用者在哪一步可能遇到障礙？看看入口和車廂的高差，再想一項能讓更多人自主參與的改法。', ['disability'], ['《身心障礙者權利公約》第 30 條', 'https://www.un.org/development/desa/disabilities/convention-on-the-rights-of-persons-with-disabilities/article-30-participation-in-cultural-life-recreation-leisure-and-sport.html']],
  'naha-airport': ['沖繩縣公文書館記錄了移居夏威夷、南美等地的歷史。從航空站想想，離開故鄉的人到新地方後，會需要哪些語言、工作與家庭支持？', ['migration'], ['沖繩縣公文書館：土地與移民', 'https://www.archives.pref.okinawa.jp/event_information/past_exhibitions/6246']],
  kokusai: ['走過商街時，留意交通指引、店家招牌和求助資訊。如果你剛抵達、看不懂本地文字，哪些圖示或多語資訊能幫你找到路？', ['migration']],
  shureimon: ['守禮門讓人從建築認識琉球王國。1879 年，日本政府廢除琉球藩並設置沖繩縣。對照公文書，想想制度改變如何影響地方的身分與文化。', [], ['沖繩縣公文書館：沖繩縣設置', 'https://www.archives.pref.okinawa.jp/news/that_day/4631']]
};

export function facilityLearning(id, selectable = false) {
  const entry = learning[id];
  if (!entry) return '';
  const [body, topics, source] = entry;
  const links = [topicLinks(topics, selectable), source ? editorialLinks([source]) : ''].filter(Boolean).join(' ');
  return `<p${block(selectable)}>${esc(body)}</p>${links ? `<p class="detail-meta">${links}</p>` : ''}`;
}

export function contentNotice(subject, skip, selectable = false) {
  const text = subject === memorialId ? memorialNotice : subject === 'figure-22' ? '以下生平記述涉及自焚。' : '';
  if (!text) return '';
  return `<aside class="profile-note content-notice" aria-label="內容提醒">
    <p id="${selectable ? 'text-' : ''}notice-${subject}"${block(selectable)}><strong>內容提醒</strong>　${esc(text)}你可以稍後再讀。</p>
    <p${block(selectable)}>如需情緒支持，可撥 <a href="tel:+8861925">1925</a> 安心專線，24 小時免費服務。 ${externalLink(['衛生福利部安心專線', 'https://www.mohw.gov.tw/cp-16-19209-1.html'], 'source-link')}</p>
    ${skip}
  </aside>`;
}

export function memorialCredits(scope, selectable = false) {
  return `<p class="profile-note"${block(selectable)}>${esc(memorialSetting)}</p>
    <p${block(selectable)}>${esc(scope)}</p>
    <p class="detail-meta">${topicLinks(['indigenous'], selectable)} ${editorialLinks([memorialSources.indigenous])}</p>`;
}
