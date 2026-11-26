import { newsArticle } from './historical-news.js';
import { figurePortrait } from './figure-photos.js';
import { archiveDetails, biographyArchive, eventArchive } from './history.js';
import { bridgeDesigns } from './bridge-references.js';
import { islands } from './islands.js';
import { content } from './content.js';
import { representatives } from './citizens.js';
import { places } from './places.js';
import { facilityReferences, landmarks } from './building-references.js';
import { escapeHtml as esc, externalLink } from './ui.js';

export function textArticle() {
  const topics = islands.map(island => `<li><a href="#text-${island.id}">${island.name}</a></li>`).join('');
  const sections = islands.map(island => `<section id="text-${island.id}" tabindex="-1">
    <h2 tabindex="0">${island.name}</h2><p tabindex="0">${esc(content[island.id].lead)}</p><p>${externalLink(landmarks[island.id], 'source-link')} ${esc(landmarks[island.id][2])}</p>
    ${newsArticle(island.id, false)}
    ${content[island.id].nodes.map(([type, title, body, source, date]) => `<div class="text-node"><h3>${esc(type)}｜${esc(title)}</h3>
      ${date ? `<p class="detail-meta">${esc(date)}</p>` : ''}<p>${esc(body)}</p>
      ${archiveDetails(type === '事件檔案' ? eventArchive[island.id] : null, source)}</div>`).join('')}
  </section>`).join('');
  return `<nav aria-label="純文字議題目錄"><ul>${topics}<li><a href="#text-people">代表人物</a></li><li><a href="#text-places">公共設施</a></li><li><a href="#text-bridges">特色橋梁</a></li></ul></nav>
    ${sections}
    <section id="text-people" tabindex="-1"><h2 tabindex="0">代表人物</h2>
      ${representatives.map(person => `<h3>${esc(person.name)}</h3>${figurePortrait(person)}<p>${esc(person.role)}。 ${esc(person.bio)}</p>${archiveDetails(biographyArchive[person.id], ['人物介紹來源', person.source], { person: true })}`).join('')}
    </section>
    <section id="text-places" tabindex="-1"><h2 tabindex="0">公共設施</h2>
      ${places.map(place => `<h3>${esc(place.name)}</h3><p>${esc(place.intro)}</p>${facilityReferences[place.id] ? externalLink(facilityReferences[place.id], 'source-link') + ' ' + esc(facilityReferences[place.id][2]) : place.source ? externalLink(['場景原型', place.source], 'source-link') : ''}`).join('')}
    </section>
    <section id="text-bridges" tabindex="-1"><h2 tabindex="0">特色橋梁</h2>
      ${Object.values(bridgeDesigns).map(item => `<h3>${esc(item.name)}</h3><p>${esc(item.form)}。 ${esc(item.note)}</p>${externalLink(['造型參考', item.url], 'source-link')}`).join('')}
    </section>`;
}
