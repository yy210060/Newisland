import {officialProgram} from './content.js';
import {rightsCases} from './rights-cases.js';
import {memorialId} from './memorial.js';
import {escapeHtml as esc,externalLink} from './ui.js';

// Editorial prompts stay outside message fields. No automatic quoting and
// no interaction with the notebook, private drafts or moderation endpoint.
export function discussionSource(id,english){
  const tr=(zh,en)=>english?en:zh;
  if(id==='soochow')return '<p>'+externalLink([tr('東吳人權學程的教育目標','Soochow programme objectives'),officialProgram[1]])+'</p>';
  if(id===memorialId)return '<p>'+tr('本議題涉及國家暴力及喪親。請尊重當事人的隱私與意願。','This topic covers state violence and bereavement. Respect privacy and consent.')+'</p>';
  if(!Object.hasOwn(rightsCases,id))return '';
  const item=rightsCases[id],copy=item[english?'en':'zh'];
  return `<p><strong>${tr('討論引導','For discussion')}</strong> · ${esc(copy.question)}</p>
    <details><summary>${tr('查看原始文件與閱讀界線','Check the original and its limits')}</summary>
    <p>${item.date} · ${esc(copy.publisher)}</p>
    ${externalLink([copy.document,item.url],'source-link')}
    <p>${esc(copy.fact)}</p><p>${esc(copy.scope)}</p></details>`;
}
