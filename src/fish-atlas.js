import {species} from './fish-species.js';
import {fishJournal,reefSurvey,habitatPools} from './fish-journal.js';
import {fishingSites} from './fishing-sites.js';

export function fishAtlas(root,site,english){
  const tr=(zh,en)=>english?en:zh;
  const journal=fishJournal(species,fishingSites);
  const name=f=>english?f.en:f.name;
  const open=root.querySelector('#fish-book'),play=root.querySelector('.fish-play');
  const page=document.createElement('section');
  page.className='fish-atlas';
  page.hidden=true;
  page.innerHTML=`<div class="atlas-switch">
    <button type="button" id="fish-directory">${tr('全臺名錄','All species')}</button>
    <button type="button" id="fish-models">${tr('釣魚與觀察','In game')} · ${species.length}</button>
    </div>
    <div class="fish-directory" hidden></div>
    <div class="fish-game">
    <div class="fish-index"><label for="fish-species">${tr('臺灣魚類圖鑑','Taiwan fish guide')}</label>
    <select id="fish-species"></select></div>
    <article><div class="fish-plate"><canvas role="img"></canvas><span class="fish-number"></span>
    <span class="fish-tag"></span><p class="fish-offline" hidden></p></div>
    <div class="fish-tools">
      <button type="button" data-spin="-1" aria-label="${tr('向左旋轉','Rotate left')}">↶</button>
      <button type="button" data-spin="0">${tr('回正','Reset')}</button>
      <button type="button" data-spin="1" aria-label="${tr('向右旋轉','Rotate right')}">↷</button>
      <button type="button" data-spin="top">${tr('俯視','Top view')}</button>
    </div>
    <h3></h3><i lang="la"></i>
    <p class="fish-detail"></p><p class="fish-range"></p>
    <p class="fish-log"></p>
    <a class="field-source" target="_blank" rel="noopener noreferrer">${tr('臺灣魚類資料庫原文 ↗','Fish Database of Taiwan ↗')}</a>
    </article>
    <p class="fish-storage"></p>
    </div><button class="field-continue" type="button"></button>`;
  root.append(page);
  const section=page.querySelector('.fish-game'),library=page.querySelector('.fish-directory');
  const all=page.querySelector('#fish-directory'),game=page.querySelector('#fish-models');
  const find=s=>section.querySelector(s),canvas=find('canvas'),choose=find('select'),back=page.querySelector('.field-continue');
  const plate=find('.fish-plate'),tools=find('.fish-tools');
  let preview,loading,closed=false,current,previous;
  function count(){
    const score=journal.count+' / '+species.length;
    if(open)open.textContent=tr('臺灣魚類圖鑑','Taiwan fish guide')+' · '+score;
    find('label').textContent=tr('已收藏 ','Recorded ')+score;
    choose.replaceChildren(...species.map(f=>new Option((journal.entry(f.id)?'✓ ':'')+name(f),f.id)));
  }
  count();
  function show3d(id){
    if(preview){preview.set(id);return;}
    if(loading)return;
    loading=import('./fish-preview.js').then(({fishPreview})=>{
      if(closed)return;
      preview=fishPreview(canvas);
      preview.set(current.id);
      tools.hidden=false;
    }).catch(()=>{
      if(closed)return;
      const msg=plate.querySelector('.fish-offline');
      msg.hidden=false;
      msg.textContent=tr('目前無法顯示 3D，仍可閱讀辨識特徵。','3D unavailable. Identification notes are still available.');
      tools.hidden=canvas.hidden=true;
    });
  }
  function display(id){
    current=species.find(f=>f.id===id);
    const i=Number(english),entry=journal.entry(id);
    const observation=reefSurvey.includes(id);
    choose.value=id;
    const text=(selector,value)=>{find(selector).textContent=value;};
    plate.querySelector('.fish-number').textContent='No. '+String(species.indexOf(current)+1).padStart(2,'0');
    plate.querySelector('.fish-tag').textContent=entry?tr('已收藏','Recorded'):tr('尚未記錄','Not recorded');
    text('h3',name(current));
    text('i',current.scientific);
    text('.fish-detail',current.tip[i]);
    text('.fish-range',current.habitat[i]);
    find('a').href=current.url;
    const where=fishingSites.filter(s=>observation?s.habitat==='reef':habitatPools[s.habitat].includes(id)).map(name);
    let log=(observation?tr('在水下觀察，無須下鉤。','Underwater observation only. '):'')+
      tr('可在這些釣點遇見　','Find in game at ')+where.join(tr('、',', '));
    if(entry){
      const date=new Date(entry.date).toLocaleDateString(english?'en-GB':'zh-TW');
      const at=name(fishingSites.find(s=>s.id===entry.site));
      log=tr('遇見 '+entry.count+' 次　最大紀錄 ','Seen '+entry.count+' · Largest ')+entry.cm+' cm'+
        tr('　最近一次 ',' · Last seen ')+date+' · '+at+'\n'+log;
    }
    text('.fish-log',log);
    text('.fish-storage',journal.saved?tr('收藏只存於此瀏覽器。出現地點和體長為遊戲設定。','Saved in this browser only. Locations and lengths are simulated.'):
      tr('瀏覽器無法儲存，紀錄暫留在本頁。','Browser storage unavailable. Records last for this page only.'));
    canvas.setAttribute('aria-label',name(current)+' · '+current.tip[i]);
    plate.dataset.fish=id;
    show3d(id);
  }
  tools.hidden=true;
  for(const btn of tools.children)btn.onclick=()=>{
    const n=btn.dataset.spin;
    if(n==='top'){preview?.turn(0);preview?.turn(0,1.38);}
    else preview?.turn(Number(n)*Math.PI/5);
  };
  choose.onchange=()=>display(choose.value);
  let directory,pending;
  function switchPane(browseAll){
    game.setAttribute('aria-pressed',String(!browseAll));
    all.setAttribute('aria-pressed',String(browseAll));
    library.hidden=!browseAll;
    section.hidden=browseAll;
    page.closest('dialog').scrollTop=0;
  }
  function showModel(f){
    switchPane(false);
    display(f);
    choose.focus({preventScroll:true});
  }
  function showLibrary(){
    switchPane(true);
    all.focus({preventScroll:true});
    if(directory){directory.refresh();return;}
    if(pending)return;
    library.setAttribute('aria-busy','true');
    library.textContent=tr('正在開啟魚類名錄…','Opening the species directory…');
    pending=Promise.all([
      import('./fish-library.js'),
      import('../content/fish-portraits.json',{with:{type:'json'}}).then(m=>m.default).catch(()=>({}))
    ]).then(([{fishLibrary},portraits])=>{
      if(!closed)directory=fishLibrary(library,english,journal,f=>showModel(f.id),portraits);
    }).catch(()=>{
      if(closed)return;
      library.textContent=tr('名錄載入失敗，請重試。','Could not load the directory. ');
      const retry=document.createElement('button');
      retry.type='button';retry.textContent=tr('重試','Retry');
      retry.onclick=showLibrary;library.append(retry);
    }).finally(()=>{pending=null;library.removeAttribute('aria-busy');});
  }
  all.onclick=showLibrary;
  game.onclick=()=>showModel((current??species.find(f=>journal.entry(f.id))??species[0]).id);
  function show(f,trigger){
    previous=trigger;
    if(play)play.hidden=open.hidden=true;
    find('article').prepend(plate);
    tools.hidden=!preview;
    page.hidden=false;
    if(f)showModel(f.id);
    else showLibrary();
    back.hidden=!play;
    back.textContent=tr('返回釣點','Back to fishing');
    back.onclick=()=>{
      page.hidden=true;play.hidden=open.hidden=false;
      if(landed)showCatch(landed);
      previous.focus();
    };
    page.closest('dialog').scrollTop=0;
  }
  let landed;
  function showCatch(f){
    landed=f;
    if(!f){find('article').prepend(plate);return;}
    root.querySelector('.fish-landing').append(plate);
    display(f.id);
  }
  function browse(){show(site?(landed??current??species.find(f=>journal.entry(f.id))??species[0]):null,open);}
  if(open)open.onclick=browse;
  const survey=root.querySelector('#fish-survey');
  if(site?.habitat==='reef'){
    survey.hidden=false;
    let cursor=0;
    survey.onclick=()=>{
      const id=reefSurvey.find(s=>!journal.entry(s))??reefSurvey[cursor];
      const f=species.find(f=>f.id===id);
      cursor=(reefSurvey.indexOf(id)+1)%reefSurvey.length;
      record(f,f.length+Math.floor(Math.random()*(f.span??9)));
      show(f,survey);
    };
  }
  function record(f,cm){
    current=f;
    const first=journal.record(f.id,cm,site.id);
    count();
    return first;
  }
  return {record,browse,showCatch,get open(){return !page.hidden;},
    dispose(){closed=true;preview?.dispose();}};
}
