import {source,fishRecords,findFish,fishStars} from './fish-index.js';
import {fishShape} from './fish-shapes.js';
import './fish-library.css';

const PAGE=18;

export function fishLibrary(root,english,journal,seeModel,portraits){
  const tr=(zh,en)=>english?en:zh;
  const favourites=fishStars();
  const dialog=root.closest('dialog');
  const number=n=>n.toLocaleString('en-US');
  const count=number(fishRecords.length);
  const lang=english?'en-us':'zh-hant';
  const url=id=>'https://taicol.tw/'+lang+'/taxon/'+id;
  const native=tr('原生','Native');
  const status={native,invasive:tr('外來入侵','Invasive alien'),naturalized:tr('外來歸化','Naturalised'),
    cultured:tr('人為栽培或飼養','Cultivated or captive')};
  const redList={NEN:'瀕危',NCR:'極危',NVU:'易危',NNT:'接近受脅',NLC:'暫無危機',DD:'資料缺乏',RE:'區域滅絕',EX:'滅絕'};
  const redListEn={NEN:'Endangered',NCR:'Critically endangered',NVU:'Vulnerable',NNT:'Near threatened',
    NLC:'Least concern',DD:'Data deficient',RE:'Regionally extinct',EX:'Extinct'};
  const waters={m:tr('海水','Marine'),f:tr('淡水','Freshwater'),b:tr('半鹹水','Brackish')};
  const habitat=s=>Object.keys(waters).filter(k=>s.includes(k)).map(k=>waters[k]).join(' · ');
  const taxon=(a,b)=>english?b+(a?' · '+a:''):[a,b].filter(Boolean).join(' · ');
  const label=f=>english?f.model?.en||f.latin:f.zh||f.latin;
  function create(parent,tag,value,cls){
    const node=document.createElement(tag);
    if(value)node.textContent=value;
    if(cls)node.className=cls;
    parent.append(node);
    return node;
  }
  function link(parent,name,href){
    const a=create(parent,'a',name+' ↗','field-source');
    a.href=href;a.target='_blank';a.rel='noopener noreferrer';
  }
  function button(parent,text,fn,cls){
    const b=create(parent,'button',text,cls);
    b.type='button';b.onclick=fn;
    return b;
  }
  function input(parent,tag,prompt){
    const el=create(parent,tag);
    el.setAttribute('aria-label',prompt);
    return el;
  }
  root.replaceChildren();
  root.translate=false;
  const index=create(root,'div',null,'fish-search');
  const intro=create(index,'div',null,'fish-intro');
  create(intro,'b',tr('全臺 '+count+' 種','Taiwan · '+count+' species'));
  const sourceInfo=create(intro,'details');
  create(sourceInfo,'summary','TaiCOL · '+source.date);
  const credit=create(sourceInfo,'div');
  create(credit,'p',tr('依中央研究院生物多樣性研究中心「臺灣物種名錄」整理。採在臺有紀錄的有效種名，亞種併列。圖像含 3D 模型側照與分類群體型示意，僅供認識外形。',
    'Adapted from TaiCOL, Biodiversity Research Center, Academia Sinica. Accepted species recorded in Taiwan, with subspecies grouped under their species. Images show 3D models or general body plans for illustration only.'));
  create(credit,'p',tr('含外來種、區域滅絕及有化石紀錄的魚類。有化石紀錄的物種也可能現存。未註明的水域或保育資料不代表不存在或可以捕捉。',
    'Includes introduced, regionally extinct and fossil records. A fossil record does not imply extinction. Missing habitat or protection data does not imply absence or permission to catch fish.'));
  link(credit,tr('資料來源與授權','Source and attribution'),source.policy);
  link(credit,'CC BY 4.0',source.license);
  const filters=create(index,'div',null,'fish-filters');
  const prompt=tr('搜尋魚名、別名、學名或科名','Search by name, synonym or family');
  const search=input(filters,'input',prompt);
  search.type='search';search.placeholder=prompt;search.id='fish-search';search.autocomplete='off';
  const water=input(filters,'select',tr('水域','Habitat'));
  water.id='fish-water';
  water.add(new Option(tr('所有水域','All waters'),''));
  for(const [id,name] of Object.entries(waters))water.add(new Option(name,id));
  const filter=input(filters,'select',tr('分類篩選','Filter records'));
  filter.id='fish-filter';
  for(const [id,name] of [
    ['',tr('所有類別','All records')],['stars',tr('我的書籤','Bookmarks')],['model',tr('有 3D 模型','3D models')],
    ['seen',tr('遊戲中遇見','Seen in game')],['native',native],['endemic',tr('臺灣特有種或亞種','Endemic species or subspecies')],
    ['alien',tr('外來或飼養','Introduced or captive')],['protected',tr('有保育註記','Protection listed')],
    ['fossil',tr('有化石紀錄','Fossil record')],['unflagged',tr('無化石標記','No fossil flag')],
    ...Object.entries(source.classes).map(([id,[name]])=>['group:'+id,english?id:name])
  ])filter.add(new Option(name,id));
  const pager=create(index,'div',null,'fish-pager');
  const total=create(pager,'span');
  total.setAttribute('role','status');
  const prev=button(pager,'‹',()=>move(-1));
  prev.setAttribute('aria-label',tr('上一頁','Previous page'));
  const select=input(pager,'select',tr('頁碼','Page'));
  const next=button(pager,'›',()=>move(1));
  next.setAttribute('aria-label',tr('下一頁','Next page'));
  const grid=create(index,'div',null,'fish-results');
  const note=create(index,'p',tr('3D 圖片為模型側照，其餘插圖為分類群的體型示意。書籤儲存在這個瀏覽器，與遊戲遇見紀錄分開。','3D images show the models. Other illustrations show group body plans. Bookmarks stay in this browser, separate from game encounters.'),'fish-footnote');
  const detail=create(root,'div',null,'species-page');
  detail.hidden=true;
  let list=[],page=0,scrollTop=0;
  function update(keepPage=false){
    list=findFish({query:search.value,water:water.value,filter:filter.value,stars:favourites.stars,caught:id=>journal.entry(id)});
    if(keepPage!==true)page=0;
    render();
  }
  function move(n){
    page+=n;
    render();
    if(document.activeElement===document.body||prev.disabled&&n<0||next.disabled&&n>0)select.focus({preventScroll:true});
  }
  function illustration(f){
    if(f.model&&portraits[f.model.id]){
      const img=document.createElement('img');
      img.src=portraits[f.model.id];
      img.alt='';
      return img;
    }
    if(f.fossil)return null;
    return fishShape(f.family,f.order,f.latin.split(' ')[0]);
  }
  function render(){
    const pages=Math.ceil(list.length/PAGE);
    page=Math.max(0,Math.min(page,pages-1));
    const start=page*PAGE,end=Math.min(list.length,start+PAGE);
    const score=number(list.length);
    total.textContent=(list.length?(start+1)+'–'+end+' / ':'')+tr(score+' 種',score+' species');
    for(const el of [select,prev,next])el.hidden=pages<=1;
    if(select.options.length!==pages){
      select.replaceChildren();
      for(let i=0;i<pages;i++)select.add(new Option(tr('第 '+(i+1)+' 頁','Page '+(i+1)),i));
    }
    select.value=String(page);
    prev.disabled=!page;next.disabled=page+1>=pages;
    grid.replaceChildren();
    if(!list.length){
      const msg=filter.value==='stars'&&!favourites.stars.size?tr('在魚種資料頁選「加入書籤」，就能在這裡找到牠。','Bookmark a species to find it here.'):
        tr('這組條件查無魚種。可以試試別名或科名。','No matches. Try a common name or family.');
      create(grid,'p',msg);
      button(grid,tr('清除篩選','Clear filters'),()=>{search.value=filter.value=water.value='';update();search.focus();});
    }
    for(const f of list.slice(start,end)){
      const card=button(grid,'',()=>view(f),'fish-card');
      card.dataset.taxon=f.id;
      const graphic=create(card,'span',null,'fish-sketch');
      const shape=illustration(f);
      if(typeof shape==='string')graphic.innerHTML=shape;
      else if(shape)graphic.append(shape);
      else create(graphic,'span',f.fossil?tr('有化石紀錄','Fossil record'):english?f.family:f.familyZh||f.family,'fish-fallback');
      if(f.model)create(graphic,'span','3D','fish-3d');
      if(favourites.stars.has(f.id))create(graphic,'span','★','fish-star').setAttribute('aria-label',tr('已加書籤','Bookmarked'));
      create(card,'strong',label(f));
      if(label(f)!==f.latin)create(card,'i',f.latin).lang='la';
      else if(f.zh)create(card,'span',f.zh).lang='zh-Hant';
      if(f.fossil&&shape)create(card,'span',tr('有化石紀錄','Fossil record'));
    }
    note.hidden=!list.length;
  }
  function restore(f){
    update(true);
    detail.hidden=true;index.hidden=false;
    const target=grid.querySelector('[data-taxon="'+f.id+'"]')??search;
    target.focus({preventScroll:true});
    dialog.scrollTop=scrollTop;
  }
  function view(f){
    scrollTop=dialog.scrollTop;
    index.hidden=true;
    detail.replaceChildren();detail.hidden=false;
    const bar=create(detail,'div',null,'fish-actions');
    const back=button(bar,tr('‹ 回名錄','‹ Results'),()=>restore(f));
    const star=button(bar,'',()=>{favourites.toggle(f.id);mark();});
    const heading=create(detail,'h3',label(f));
    heading.tabIndex=-1;
    const subtitle=create(detail,'p');
    create(subtitle,'i',f.latin).lang='la';
    create(subtitle,'span',' '+f.author);
    const shape=illustration(f);
    if(shape){
      const fig=create(detail,'figure');
      const g=create(fig,'div',null,'fish-sketch');
      if(typeof shape==='string'){
        g.innerHTML=shape;
        create(fig,'figcaption',tr('分類群體型示意，實際斑紋和體色因物種而異。','Group body plan. Patterns and colours vary by species.'));
      }else g.append(shape);
    }
    if(f.model){
      button(detail,tr('轉動 3D 模型與查看釣點','Explore 3D model and sites'),()=>seeModel(f.model),'fish-jump');
      create(detail,'p',f.model.tip[Number(english)]);
      create(detail,'p',f.model.habitat[Number(english)]);
    }
    const list=create(detail,'dl');
    const row=(zh,en,value)=>{
      if(!value)return;
      create(list,'dt',tr(zh,en));
      create(list,'dd',value);
    };
    if(english&&f.zh)row('中文名稱','Chinese name',f.zh);
    row('別名','Other names',f.aliases.replaceAll(',','、'));
    row('綱','Class',taxon(f.groupZh,f.group));
    row('目','Order',taxon(f.orderZh,f.order));
    row('科','Family',taxon(f.familyZh,f.family));
    row('水域','Habitat',habitat(f.water)||tr('種級未標註','Unspecified at species level'));
    row('來源','Origin',f.endemic?tr('臺灣特有種','Endemic to Taiwan'):status[f.origin]);
    row('保育等級','Protection',f.protectedLevel);
    if(f.red)row('臺灣紅皮書','Taiwan Red List',f.red+' · '+(english?redListEn:redList)[f.red]);
    if(f.fossil)row('化石紀錄','Fossil record',tr('有化石紀錄，不能據此判定是否仍在臺灣生活。','Recorded as a fossil. This alone does not establish current presence or extinction.'));
    for(const [id,latin,zh,,author,endemic,level,water] of f.lower){
      create(detail,'h4',tr('在臺亞種','Taiwan subspecies')+' · '+(zh||latin));
      create(detail,'p',latin+' '+author);
      create(detail,'p',[habitat(water),endemic?tr('臺灣特有亞種','Endemic subspecies'):'',level?tr('保育等級 ','Protection ')+level:''].filter(Boolean).join(' · '));
      link(detail,tr('亞種資料','Subspecies record'),url(id));
    }
    link(detail,tr('臺灣物種名錄原文','TaiCOL species record'),url(f.id));
    const saved=create(detail,'p',null,'fish-footnote');
    saved.setAttribute('role','status');
    function mark(){
      const yes=favourites.stars.has(f.id);
      star.setAttribute('aria-pressed',String(yes));
      star.textContent=yes?tr('★ 已加書籤','★ Saved'):tr('☆ 加入書籤','☆ Bookmark');
      saved.textContent=favourites.saved?tr('書籤只存於這個瀏覽器。','Bookmarks stay in this browser.'):tr('無法儲存，書籤僅保留至網頁關閉。','Storage unavailable. Bookmarks last for this page only.');
    }
    mark();
    back.focus({preventScroll:true});
    dialog.scrollTop=0;
  }
  search.oninput=water.onchange=filter.onchange=update;
  select.onchange=()=>{page=Number(select.value);render();};
  update();
  return {refresh(){if(!index.hidden)update(true);}};
}
