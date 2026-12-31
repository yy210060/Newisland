import {stories} from './observatory-stories.js';
import {escapeHtml as esc,externalLink} from './ui.js';
import {textBlockAttributes} from './text-selection.js';

// The references below apply only to the built-in text and source order.
// An admin may replace an exhibition without changing its region or date.
const notes={
  hk:['kr','港府公報首段及聯合國人權高專聲明前六段。兩方都提到刑期，對保障表達自由的看法不同。要求釋放的聲明不能證明當事人已獲釋。',
    'Compare the opening of the government release with the first six paragraphs of the UN statement. Both give the sentence but assess freedom of expression differently. A call for release does not establish that it occurred.'],
  kr:['hk','憲法法院 2024Hun-Na8 號案。對照封鎖國會的認定與末段主文。這份彈劾裁判處理總統職務，刑事責任須另查刑事判決。',
    'In 2024Hun-Na8, compare the court’s findings on access to the Assembly with its final holding. This impeachment decision concerns removal from office. Criminal liability requires separate evidence.'],
  ua:['ps','監測團公報中搜尋「elevators」，核對停電如何影響行動不便者。文中的九樓路線是供討論的假設，沒有指涉特定住戶。',
    'Search the monitoring update for “elevators” to check the effect on people with limited mobility. The ninth-floor route is a teaching exercise, not an individual case.'],
  ps:['ua','在兒基會通報中找「Sheikh Radwan」。抽水機運作數量只描述該滯洪池在通報當時的情況，無法代表整個加薩的排水能力。',
    'Find “Sheikh Radwan” in the UNICEF release. The pump count describes that basin at the time of reporting. It cannot establish drainage capacity across Gaza.'],
  ir:['jp','聯合國 A/HRC/61/60 第 107 至 115 段。第 115 段的「至少」是調查團記錄的下限，未提供全國總數。',
    'Read paragraphs 107–115 of UN document A/HRC/61/60. “At least” in paragraph 115 gives a documented minimum. A national total is unknown.'],
  mm:['kr','聯合國 A/81/302 第 19 段，跨第 6、7 頁。分別找出鎮區數與政黨數。投票涵蓋多少地方，無法告訴我們有多少人能自由投票。',
    'See paragraph 19 across pages 6–7 of A/81/302. Identify the townships and parties separately. Geographic coverage cannot establish how many people could vote freely.'],
  jp:['ir','在厚生勞動省的「技能実習生」欄核對受檢家數，再讀末段的選案方式。勞檢會鎖定疑似違規者，不宜用這個比例估算全國狀況。',
    'Use the first inspection group, technical interns, and check how sites were chosen in the closing paragraphs. Inspections target suspected violations, so the rate cannot be extrapolated nationwide.'],
  tw:['mm','環境部新聞稿的與談重點第一、二項分別記錄部落與青年參與建議。若要確認建議是否落實，還得查後續決策文件。',
    'The first two discussion points in the ministry release record proposals about Indigenous and youth participation. Check subsequent decisions for evidence of implementation.']
};
export function evidence(story,en){
  const original=stories.find(row=>row.id===story.id);
  if(!original||original.date!==story.date||original.sources.length!==story.sources.length||
    !original.sources.every((s,i)=>s.url===story.sources[i].url&&s.label===story.sources[i].label)||
    !Object.entries(en?original.en:original.zh).every(([key,value])=>story[key]===value))return '';
  return notes[story.id][en?2:1];
}

const sourceNames=new Map([
  ['香港特區政府','HKSAR Government'],['中文','Chinese'],['後續報導 / Follow-up','Follow-up'],
  ['聯合國伊朗事實調查團','UN fact-finding mission on Iran'],['聯合國秘書長報告','UN Secretary-General’s report'],
  ['日本厚生勞動省','Japan'],['日本語','Japanese'],['臺灣環境部','Taiwan'],
  ['南韓憲法法院','South Korea'],['聯合國烏克蘭人權監測團','Ukraine'],
  ...['聯合國人權高專','中央社','公民與政治權利國際公約','南韓政府網','經濟社會文化權利國際公約',
    '聯合國兒童基金會','兒童權利公約','世界人權宣言','氣候變遷因應法'].map(name=>[name,''])
]);
export function sourceLink({label,url},en){
  // Use the existing English half of bilingual citations. Do not alter user-supplied titles.
  const name=en&&stories.some(s=>s.sources.some(row=>row.url===url&&row.label===label))
    ?label.split(' · ').map(part=>sourceNames.get(part)??part).filter(Boolean).join(' · '):label;
  return externalLink([name,url],'source-link');
}

export function recordRead(el,{id,key=id,title,name}){
  el.dispatchEvent(new CustomEvent('observatory:read',{bubbles:true,detail:{id,key,title,name}}));
}

export function pairing(a,b,en,text){
  const tr=(zh,eng)=>en?eng:zh;
  const attr=text?' '+textBlockAttributes:'';
  const warning=[a,b].some(s=>s.category==='conflict')?
    '<p class="profile-note"'+attr+'>'+tr('本組含武裝衝突或流離失所的報導，可更換地區。','This pair covers conflict or displacement. You can change regions.')+'</p>':'';
  function article(s){
    const guide=evidence(s,en);
    const refs=guide?s.sources.slice(0,s.id==='hk'||s.id==='kr'?2:1):s.sources;
    return '<section><h4'+attr+'>'+esc(s.name)+' · '+esc(s.title)+'</h4>'+
      '<p class="detail-meta"'+attr+'>'+tr('主要資料日期','Primary source date')+' · '+esc(s.date)+'</p>'+
      '<p'+attr+'>'+esc(s.lead)+'</p><p'+attr+'>'+esc(s.rights)+'</p>'+
      (guide?'<p class="geo-proof"'+attr+'>'+esc(guide)+'</p>':'')+
      '<ul>'+refs.map(ref=>'<li>'+sourceLink(ref,en)+'</li>').join('')+'</ul></section>';
  }
  const prompt=a.category===b.category?
    tr('兩地的權利保障在哪一步受阻？請各引用一項原文證據，指出還需要什麼資料。','Where does protection break down in each region? Cite one piece of evidence per case and identify a gap.') :
    tr('誰的權利受到影響？比較兩份資料的作者與目的，找出各自能支持的一項判斷。','Whose rights are affected? Compare the authors and purposes, then identify one conclusion each source supports.');
  return warning+'<p'+attr+'>'+prompt+'</p><div class="geo-columns">'+article(a)+article(b)+'</div>';
}

export function compareRegions(container,items,current,en,text=false){
  const tr=(zh,eng)=>en?eng:zh;
  const pick=items.find(s=>s.id===notes[current.id]?.[0])??items.find(s=>s!==current);
  const controls=(key,label,selected)=>'<label>'+label+' <select '+key+'>'+
    items.map(s=>'<option value="'+esc(s.id)+'"'+(s===selected?' selected':'')+'>'+esc(s.name)+'</option>').join('')+'</select></label>';
  container.innerHTML='<div class="geo-choice">'+controls('data-left',tr('地區一','Region 1'),current)+
    controls('data-peer',tr('地區二','Region 2'),pick)+'</div><div data-pair></div>';
  const fields=[...container.querySelectorAll('select')];
  const update=()=>{
    const [a,b]=fields.map((field,i)=>{
      for(const option of field.options)option.disabled=option.value===fields[1-i].value;
      return items.find(s=>s.id===field.value);
    });
    container.querySelector('[data-pair]').innerHTML=pairing(a,b,en,text);
  };
  for(const field of fields)field.onchange=update;
  update();
}
