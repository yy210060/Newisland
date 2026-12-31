import {t} from './language.js';
import {facilityCases,facilityQuestions} from './facility-questions.js';
import {externalLink,escapeHtml as esc} from './ui.js';

export function venueSource(id,english){
  const link=([label,url])=>externalLink([t(label),url],'source-link');
  if(Object.hasOwn(facilityCases,id)){
    const event=facilityCases[id];
    return `<p class="detail-meta">${esc(t(event.context))}</p>
      <p>${esc(t(event.summary))}</p>${event.sources.map(link).join(' ')}`;
  }
  const rights={
    court:['兒童有休息、休閒、遊戲及參與適齡娛樂活動的權利。','Children have the right to rest, leisure, play and recreation suited to their age.'],
    wheel:['身心障礙者有權在與他人平等的基礎上參與休閒與體育活動，並能進入相關場所。','People with disabilities have the right to participate in recreation and sports on an equal basis and to access these venues.']
  };
  return '<p>'+rights[id][Number(english)]+'</p>'+link(facilityQuestions[id][2]);
}
