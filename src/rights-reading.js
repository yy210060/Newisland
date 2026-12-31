import {lab} from './rights-lab.js';
import {rightsCases} from './rights-cases.js';
import {memorialId} from './memorial.js';
import {escapeHtml as esc,externalLink} from './ui.js';
import {textBlockAttributes} from './text-selection.js';

// Each case separates the source from the editorial exercise. The plain
// edition contains every reading and citation, even with JavaScript disabled.
export function caseReading(id,{english=false,selectable=false,place=false}={}){
  if(!Object.hasOwn(rightsCases,id)||place&&id===memorialId)return '';
  const item=rightsCases[id],lang=english?'en':'zh',story=item[lang];
  const t=(zh,en)=>english?en:zh;
  const block=selectable?' '+textBlockAttributes:'';
  const lines=story.lenses.map(lens=>{
    const body='<p'+block+'>'+esc(lens.text)+'</p>';
    return selectable?'<h4'+block+'>'+esc(lens.title)+'</h4>'+body:
      '<details class="case-lens"><summary>'+esc(lens.title)+'</summary>'+body+'</details>';
  }).join('');
  const source=externalLink([story.document,item.url],'source-link');
  const extra=item.related?' '+externalLink([item.related[lang],item.related.url],'source-link'):'';
  const reference=place?'':selectable?' id="text-'+id+'-source" tabindex="-1"':' id="case-'+id+'"';
  const title=esc(story.title);
  const heading=t('原始文件導讀','Read the source');
  const facts=`
    <p class="case-date"${block}><time datetime="${item.date}">${item.date}</time> · ${esc(story.publisher)}</p>
    <p${block}>${esc(story.fact)}</p>
    <div class="case-docs">${source}${extra}</div>
    <p class="case-limit"${block}><strong>${t('閱讀界線','Limits of the source')}</strong>　${esc(story.scope)}</p>`;
  // The full discussion lives in the topic. At a venue, show just the source
  // and its limits without opening a second copy of the exercise.
  if(place)return `<article class="case-reading" translate="no" data-case="${id}">
    <details class="case-entry"><summary>${title}</summary>${facts}</details></article>`;
  const body=`${facts}
    <p class="case-question"${block}><strong>${t('本站導讀','Reading prompt')}</strong>　${esc(story.question)}</p>
    ${lines}
    ${selectable||id===memorialId?'':`<div class="action-row"><button type="button" class="button secondary" data-action="field-book" data-note-topic="${id}" aria-haspopup="dialog">${t('寫私人筆記','Write a private note')}</button>
      <button type="button" class="button secondary" data-action="plaza" data-discuss="${id}" aria-haspopup="dialog">${t('到廣場討論','Discuss in the plaza')}</button></div>`}`;
  return `<article class="case-reading" translate="no" data-case="${id}"${reference}>
    ${selectable?`<h3${block}>${heading} · ${title}</h3>${body}`:
      `<h3>${heading}</h3><details class="case-entry"><summary>${title}</summary>${body}</details>`}
    ${lab(id,english,selectable)}
  </article>`;
}
