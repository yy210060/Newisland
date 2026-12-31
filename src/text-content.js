import {budgetText,policies} from './shift-context.js';
import {nearbyReading,readingAnchor,relatedCaseTitle} from './city-reading.js';
import {caseReading} from './rights-reading.js';
import {programStudy} from './program-study.js';
import {fieldTrip} from './field-trip.js';
import {cityObservations} from './city-observations.js';
import { sceneParagraphs } from './scene-descriptions.js';
import { weeklyIssueArticle } from './weekly-issue.js';
import { newsArticle } from './historical-news.js';
import { figurePortrait } from './figure-photos.js';
import { archiveDetails, biographyArchive, eventArchive } from './history.js';
import { bridgeDesigns } from './bridge-references.js';
import { transportLabels } from './facility-questions.js';
import { stations } from './rail-data.js';
import { walkNote } from './walk-notes.js';
import { islandById, groundById } from './islands.js';
import { content, tour } from './content.js';
import { representatives } from './citizens.js';
import { places } from './places.js';
import { facilityReferences, landmarks } from './building-references.js';
import { escapeHtml as esc, externalLink } from './ui.js';
import { textBlockAttributes as textBlock } from './text-selection.js';
import { contentNotice, facilityLearning, harborOverview, memorialCredits, nodeNotes, updatedNote, villageOverview, villageSource } from './editorial.js';
import { villageHomes } from './village-layout.js';
import { memorialId } from './memorial.js';

export function textArticle(english=false,exhibits='') {
  const islands = tour.map(id => islandById.get(id));
  const topics = islands.map(island => `<li><a href="#text-${island.id}">${island.name}</a></li>`).join('');
  const sections = islands.map(island => `<section id="text-${island.id}" tabindex="-1">
    <h2 ${textBlock}>${island.name}</h2>
    ${island.id === memorialId ? contentNotice(memorialId, '<a class="source-link" href="#text-expression">略過本展，前往言論自由島</a>', true) : ''}
    <p ${textBlock}>${esc(content[island.id].lead)}</p>${updatedNote(content[island.id].updated, true)}<p ${textBlock}>${externalLink(landmarks[island.id], 'source-link')} ${esc(landmarks[island.id][2])}</p>
    ${island.id === memorialId ? memorialCredits(content[island.id].scope, true) + '<p><a class="source-link" href="#text-figure-27">檔案閱覽館：閱讀雷震的生平</a></p>' : ''}
    ${island.id==='soochow'?programStudy({english,selectable:true}):caseReading(island.id,{english,selectable:true})}
    ${island.id==='labor'?budgetText(english):''}
    ${cityObservations[island.id] ? `<h3 ${textBlock}>${esc(cityObservations[island.id].title)}</h3><p ${textBlock}>${esc(cityObservations[island.id].text)}</p>` : ''}
    ${island.id === memorialId ? '' : weeklyIssueArticle(island.id, { selectable:true })}
    ${newsArticle(island.id, false)}
    ${content[island.id].nodes.map(([type, title, body, source, date, notes]) => `<div class="text-node"><h3${type === '生活情境' ? ` id="text-${island.id}-scenario"` : ''} ${textBlock}>${esc(type)}｜${esc(title)}</h3>
      ${date ? `<p class="detail-meta" ${textBlock}>${esc(date)}</p>` : ''}<p ${textBlock}>${esc(body)}</p>
      ${archiveDetails(type === '事件檔案' ? eventArchive[island.id] : null, source, { topic: island.id, selectable: true, subheading: 'h4' })}${nodeNotes(notes, true)}</div>`).join('')}
  </section>`).join('');
  return `<nav aria-label="純文字議題目錄"><ul>${topics}<li><a href="#text-observatory">世界人權觀測島</a></li><li><a href="#text-people">代表人物</a></li><li><a href="#text-places">公共設施</a></li><li><a href="#text-bridges">特色橋梁</a></li><li><a href="#text-transport">島上交通</a></li><li><a href="#text-trip">從校門出發</a></li><li><a href="#text-scenes">場景描述</a></li></ul></nav>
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
      <ul>${villageHomes.map(home => `<li><p ${textBlock}>${esc(home.name)}</p>${facilityLearning(home.id, true)}</li>`).join('')}</ul>
      ${externalLink(['竹富島傳統聚落的文化資產資料', villageSource], 'source-link')}
      ${places.filter(place => place.model !== 'village-home').map(place => {
        const topic=nearbyReading(place.id),target=readingAnchor(place.id);
        const policy=target.startsWith('text-policy-')&&policies[target.slice('text-policy-'.length)];
        const title=policy?policy.labels[Number(english)]:relatedCaseTitle(place.id,english)||islandById.get(topic)?.name;
        const link=target?`<a class="source-link" href="#${target}"><span>${english?'Read the source':'原始文件導讀'}</span> · <span>${esc(title)}</span></a>`:'';
        const reference = facilityReferences[place.id];
        const source = reference ? `<p ${textBlock}>${externalLink(reference, 'source-link')} ${esc(reference[2])}</p>`
          : place.source ? externalLink(['場景原型', place.source], 'source-link') : '';
        const harbor = place.id === 'naha-airport' ? `<h3 ${textBlock}>為什麼潮港海外島取材自沖繩？</h3><p ${textBlock}>${esc(harborOverview)}</p>` : '';
        return `${harbor}<h3 ${textBlock}${place.id==='naha-airport'?' id="text-transport-naha-airport"':''}>${esc(place.name)}</h3><p ${textBlock}>${esc(place.intro)}</p>${facilityLearning(place.id, true)}${link}${source}`;
      }).join('')}
      <h3 ${textBlock}>宣傳看板</h3>${facilityLearning('promo', true)}
    </section>
    <section id="text-bridges" tabindex="-1"><h2 ${textBlock}>特色橋梁</h2>
      ${Object.values(bridgeDesigns).map(item => `<h3 ${textBlock}>${esc(item.name)}</h3><p ${textBlock}>${esc(item.form)}。 ${esc(item.note)}</p>${externalLink(['造型參考', item.url], 'source-link')}`).join('')}
    </section>
    <section id="text-transport" tabindex="-1"><h2 ${textBlock}>島上交通</h2>
      <h3 ${textBlock}>${transportLabels.rail}</h3>${facilityLearning('rail', true)}
      <ul>${stations.map(station => `<li><p ${textBlock}>${esc(station.name)}</p>${facilityLearning('station-' + station.island, true)}</li>`).join('')}</ul>
      ${Object.entries(transportLabels).filter(([id]) => id !== 'rail' && id !== 'wheel').map(([id, label]) => {
        const note = facilityLearning(id, true);
        return note ? `<h3 ${textBlock} id="text-transport-${id}">${esc(label)}</h3>${note}` : '';
      }).join('')}
    </section>
    <section id="text-trip" tabindex="-1"><h2 ${textBlock}>從校門出發</h2>
      <p ${textBlock}>沿著校園、轉運中心和十處街景，練習辨認日常生活中的人權。每一站都可以直接前往相關議題。</p>
      <ol>${fieldTrip.map(({title,note,topic})=>`<li><h3 ${textBlock}>${esc(title)}</h3>
        <p ${textBlock}>${esc(note)}</p><a href="#text-${topic}">${esc(islandById.get(topic).name)}</a></li>`).join('')}</ol>
    </section>
    <section id="text-observatory" tabindex="-1"><h2 ${textBlock}>世界人權觀測島</h2>
      <div id="text-exhibitions" translate="no">${exhibits}</div>
    </section>
    <section id="text-scenes" tabindex="-1"><h2 ${textBlock}>場景描述</h2>
      <p ${textBlock}>可用標題逐處閱讀地標和人物動作。路上相遇的居民有時會彼此點頭，熟人空著手時也會揮手回禮。</p>
      <details><summary>沿路觀察</summary>
        ${[...groundById.keys(),'qixing'].filter(id=>walkNote(id)).map(id=>
          `<h3 ${textBlock}>${esc(groundById.get(id)?.name??'九份豎崎路')}</h3><p ${textBlock} data-walk-note="${id}">${esc(walkNote(id,english))}</p>`).join('')}
      </details>
      ${sceneParagraphs('', true)}
    </section>`;
}
