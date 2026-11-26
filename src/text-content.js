import { newsArticle } from './historical-news.js';
import { figurePortrait } from './figure-photos.js';
import { archiveDetails, biographyArchive, eventArchive } from './history.js';
import { bridgeDesigns } from './bridge-references.js';
import { facilityExhibits, transportLabels } from './facility-questions.js';
import { stations } from './rail-data.js';
import { islandById } from './islands.js';
import { content, tour } from './content.js';
import { representatives } from './citizens.js';
import { places } from './places.js';
import { facilityReferences, landmarks } from './building-references.js';
import { escapeHtml as esc, externalLink } from './ui.js';
import { textBlockAttributes as textBlock } from './text-selection.js';
import { contentNotice, facilityLearning, harborOverview, memorialCredits, nodeNotes, updatedNote, villageOverview, villageSource } from './editorial.js';
import { villageHomes } from './village-layout.js';
import { memorialId } from './memorial.js';

export function textArticle() {
  const islands = tour.map(id => islandById.get(id));
  const topics = islands.map(island => `<li><a href="#text-${island.id}">${island.name}</a></li>`).join('');
  const sections = islands.map(island => `<section id="text-${island.id}" tabindex="-1">
    <h2 ${textBlock}>${island.name}</h2>
    ${island.id === memorialId ? contentNotice(memorialId, '<a class="source-link" href="#text-expression">略過本展，前往言論自由島</a>', true) : ''}
    <p ${textBlock}>${esc(content[island.id].lead)}</p>${updatedNote(content[island.id].updated, true)}<p ${textBlock}>${externalLink(landmarks[island.id], 'source-link')} ${esc(landmarks[island.id][2])}</p>
    ${island.id === memorialId ? memorialCredits(content[island.id].scope, true) + '<p><a class="source-link" href="#text-figure-27">檔案閱覽館：閱讀雷震的生平</a></p>' : ''}
    ${island.id === memorialId ? ['memorial-courtyard', 'memorial-archive'].map(id =>
      `<h3 ${textBlock}>${esc(facilityExhibits[id].name)}</h3>${facilityLearning(id, true)}`).join('') : facilityLearning('landmark-' + island.id, true)}
    ${newsArticle(island.id, false)}
    ${content[island.id].nodes.map(([type, title, body, source, date, notes]) => `<div class="text-node"><h3 ${textBlock}>${esc(type)}｜${esc(title)}</h3>
      ${date ? `<p class="detail-meta" ${textBlock}>${esc(date)}</p>` : ''}<p ${textBlock}>${esc(body)}</p>
      ${archiveDetails(type === '事件檔案' ? eventArchive[island.id] : null, source, { selectable: true, subheading: 'h4' })}${nodeNotes(notes, true)}</div>`).join('')}
  </section>`).join('');
  return `<nav aria-label="純文字議題目錄"><ul>${topics}<li><a href="#text-people">代表人物</a></li><li><a href="#text-places">公共設施</a></li><li><a href="#text-bridges">特色橋梁</a></li><li><a href="#text-transport">島上交通</a></li></ul></nav>
    ${sections}
    <section id="text-people" tabindex="-1"><h2 ${textBlock}>代表人物</h2>
      ${representatives.map((person, index) => `<h3 id="text-${person.id}" ${textBlock}>${esc(person.name)}</h3>
        ${contentNotice(person.id, `<a class="source-link" href="#text-${representatives[index + 1]?.id ?? 'places'}">略過，前往下一節</a>`, true)}
        ${figurePortrait(person, { selectable: true })}
        <p ${textBlock}>${esc(person.role)}。 ${esc(person.bio)}</p>
        ${archiveDetails(biographyArchive[person.id], ['人物介紹來源', person.source], { person: true, selectable: true, subheading: 'h4' })}`).join('')}
    </section>
    <section id="text-places" tabindex="-1"><h2 ${textBlock}>公共設施</h2>
      <h3 ${textBlock}>紅瓦村島的十間民宅</h3><p ${textBlock}>${esc(villageOverview)}</p>
      ${villageHomes.map(home => `<h4 ${textBlock}>${esc(home.name)}</h4>${facilityLearning(home.id, true)}`).join('')}
      ${externalLink(['竹富島傳統聚落的文化資產資料', villageSource], 'source-link')}
      ${places.filter(place => place.model !== 'village-home').map(place => {
        const reference = facilityReferences[place.id];
        const source = reference ? `<p ${textBlock}>${externalLink(reference, 'source-link')} ${esc(reference[2])}</p>`
          : place.source ? externalLink(['場景原型', place.source], 'source-link') : '';
        const harbor = place.id === 'naha-airport' ? `<h3 ${textBlock}>為什麼潮港海外島取材自沖繩？</h3><p ${textBlock}>${esc(harborOverview)}</p>` : '';
        return `${harbor}<h3 ${textBlock}>${esc(place.name)}</h3><p ${textBlock}>${esc(place.intro)}</p>${facilityLearning(place.id, true)}${source}`;
      }).join('')}
      ${Object.entries(facilityExhibits).filter(([, exhibit]) => exhibit.action).map(([id, exhibit]) =>
        `<h3 ${textBlock}>${esc(exhibit.name)}</h3>${facilityLearning(id, true)}`).join('')}
    </section>
    <section id="text-bridges" tabindex="-1"><h2 ${textBlock}>特色橋梁</h2>
      ${Object.entries(bridgeDesigns).map(([id, item]) => `<h3 ${textBlock}>${esc(item.name)}</h3><p ${textBlock}>${esc(item.form)}。 ${esc(item.note)}</p>${facilityLearning('bridge-' + id, true)}${externalLink(['造型參考', item.url], 'source-link')}`).join('')}
    </section>
    <section id="text-transport" tabindex="-1"><h2 ${textBlock}>島上交通</h2>
      <h3 ${textBlock}>${transportLabels.rail}</h3>${facilityLearning('rail', true)}
      ${stations.map(station => `<h4 ${textBlock}>${esc(station.name)}</h4>${facilityLearning('station-' + station.island, true)}`).join('')}
      <h4 ${textBlock}>穿山隧道</h4>${facilityLearning('rail-tunnel', true)}
      ${Object.entries(transportLabels).filter(([id]) => id !== 'rail' && id !== 'wheel').map(([id, label]) =>
        `<h3 ${textBlock}>${esc(label)}</h3>${facilityLearning(id, true)}`).join('')}
    </section>`;
}
