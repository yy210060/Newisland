import {offerReading} from '../city-reading.js';
import {catalog,nearbyGame} from './catalog.js';
import {session,prepareSession} from './session.js';
import {passport} from './passport.js';
import {lineup,interests} from './neighbours.js';
import {kits} from './actors.js';
import {device} from './input.js';
import {residentsById} from '../citizens.js';
import {fishingSites} from './shores.js';
import './ui.css';

const glyphs={
  field:'M4 10a8 8 0 1 0 16 0 8 8 0 1 0-16 0 M12 6l4 3-1 4H9L8 9z M12 6V2 M16 9l4-1 M8 9 4 8 M9 13l-2 3m8-3 2 3',
  outdoor:'M2 13q3-4 7 0t7 0q3-3 6-1 M2 18q3-4 7 0t7 0q3-3 6-1 M5 9a5 5 0 0 1 10 0',
  town:'M2 11 12 3l10 8 M5 9v12h14V9 M10 21v-7h4v7',
  work:'M4 7h16v13H4z M9 7V4h6v3 M4 12h16 M12 11v3',
  travel:'M4 17V6q0-3 8-3t8 3v11H4z M4 11h16 M7 14h1m8 0h1 M8 17l-3 4m11-4 3 4 M7 20h10',
  bag:'M5 20V9a7 7 0 1 1 14 0v11z M8 20v-7h8v7 M10 7h4',
  close:'M6 6l12 12M6 18 18 6',back:'M10 5l-7 7 7 7M3 12h18',next:'M9 6l6 6-6 6',
  view:'M2 12Q12-3 22 12 12 27 2 12z M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  pause:'M8 5v14M16 5v14',go:'M6 4v16l13-8z'
};
function icon(id){
  const el=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const path=document.createElementNS(el.namespaceURI,'path');
  path.setAttribute('d',glyphs[id]);el.setAttribute('viewBox','0 0 24 24');el.setAttribute('aria-hidden','true');
  el.append(path);return el;
}
function make(parent,tag,cls,text){
  const el=document.createElement(tag);el.className=cls;
  if(text!=null)el.textContent=text;
  parent.append(el);return el;
}
function btn(parent,text,fn,cls='',symbol){
  const el=make(parent,'button',cls,text);el.type='button';
  if(fn)el.addEventListener('click',fn);
  if(symbol)el.prepend(icon(symbol));
  return el;
}
function tool(parent,text,fn,symbol){
  const el=btn(parent,'',fn,'play-icon',symbol);
  el.title=text;el.setAttribute('aria-label',text);return el;
}
const focus=el=>el.focus({preventScroll:true});
export function bindPlay({tray,walker,scene,en,button,leave,fish}){
  const t=(zh,eng)=>en?eng:zh;
  const {items,sections}=catalog(en),byId=id=>items.find(g=>g.id===id);
  const root=make(tray,'section','play-root'),world=scene.playWorld;
  root.id='play-root';root.hidden=true;root.tabIndex=-1;
  root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');
  let book,profile,selected,category,recommend,guest,game,mode,loading=0,panel,bindings;
  const signal=new AbortController();
  const touch=matchMedia('(pointer:coarse)').matches;
  const keyNames=touch?['A','B','J']:[t('空白鍵','Space'),'E','J'];
  const playTitle=t('島上活動','Island activities');
  const returnTitle=leave?t('回到地圖','Back to map'):t('回到漫遊','Back to walk');
  function stop(){
    loading++;
    bindings?.abort();bindings=null;
    if(!game)return;
    walker.play=null;game.dispose();game=null;
    book.save();scene.redrawStreet();
  }
  function close(){
    stop();root.hidden=true;root.replaceChildren();tray.classList.remove('play-open');
    walker.playOpen=false;scene.redrawStreet();
    if(signal.signal.aborted)return;
    if(leave)leave();else focus(button);
  }
  function sheet(title,back,small=false){
    root.setAttribute('aria-label',title);
    root.className='play-root play-menu';
    root.replaceChildren();focus(root);
    panel=make(root,'div','play-sheet'+(small?' play-narrow':''));
    const top=make(panel,'div','play-head');
    if(back)tool(top,t('上一頁','Back'),back,'back');
    else top.append(icon('field'));
    make(top,'h2','',title);
    tool(top,returnTitle,close,'close');
    return make(panel,'div','play-content');
  }
  function menu(which=category){
    stop();category=which;
    const content=sheet(playTitle);
    const tabs=make(content,'div','play-tabs');
    for(const sec of [...sections,{id:'bag',title:t('隨身簿','Journal')}]){
      const tab=btn(tabs,sec.title,()=>{
        menu(sec.id);focus(root.querySelector('[aria-pressed=true]'));
      },'',sec.id);
      tab.dataset.tab=sec.id;tab.setAttribute('aria-pressed',String(category===sec.id));
    }
    if(which==='bag'){journal(content);return;}
    const weather=world.weather();
    const time=weather.rain?t('雨天','Rain'):weather.night?t('夜間','Night'):t('日間','Day');
    make(content,'p','play-caption',time+' · '+(weather.rain?t('雨天推薦咖啡吧與共學教室','Try the café or classroom in rain'):t('選擇活動，結束後回到原地','Choose an activity. Return to this spot afterwards.')));
    const list=make(content,'div','play-list');
    const games=items.filter(g=>g.section===category);
    if(fish&&category==='outdoor'){
      const shore=btn(list,'',fishingMenu,'play-tile');
      shore.dataset.game='fishing';
      make(shore,'strong','',t('岸邊釣魚','Go fishing'));
      shore.append(icon('outdoor'));
    }
    if(games.includes(recommend))games.unshift(...games.splice(games.indexOf(recommend),1));
    for(const entry of games){
      const b=btn(list,'',()=>details(entry),'play-tile');
      b.dataset.game=entry.id;
      const info=make(b,'span','');
      make(info,'strong','',entry.title);
      const record=profile.records[entry.id];
      if(entry===recommend){
        b.classList.add('play-featured');
        make(info,'small','',t('現在推薦','Suggested'));
      }
      else if(record)make(info,'small','',t('體驗 ','Visits ')+record.visits);
      b.append(icon('next'));
    }
  }
  function fishingMenu(){
    const content=sheet(t('選擇釣點','Choose a fishing spot'),()=>menu('outdoor'));
    const list=make(content,'div','play-list');
    for(const site of fishingSites){
      const b=btn(list,en?site.en:site.name,()=>fish(site.id),'play-tile','outdoor');
      b.dataset.spot=site.id;
    }
  }
  function check(parent,title,key){
    const label=make(parent,'label','play-check'),check=make(label,'input','');
    check.type='checkbox';check.checked=!!profile[key];
    check.onchange=()=>{profile[key]=check.checked;book.save();};
    label.append(title);
  }
  function journal(content){
    const records=Object.entries(profile.records).filter(([id])=>byId(id));
    make(content,'h3','',t('我的活動紀錄','My activities'));
    make(content,'p','',book.local?t('僅儲存在這個瀏覽器，不會更動居民的認領資料。','Saved on this browser only. Resident profiles stay unchanged.'):t('瀏覽器無法儲存，紀錄只保留到關閉頁面。','Storage unavailable. Progress lasts until the page closes.'));
    check(content,t('放慢遊戲節奏','Slower pace'),'slow');check(content,t('使用運動輪椅','Use sports wheelchair'),'chair');
    const colors=en?['Lagoon','Coral','Violet','Gold','Ocean','Rose']:['湖水綠','珊瑚橘','紫羅蘭','向日黃','海洋藍','玫瑰紅'];
    const outfit=make(content,'h3','');
    const palette=make(content,'div','play-palette');
    function dress(){
      outfit.textContent=t('運動服','Sports kit')+' · '+colors[profile.outfit];
      [...palette.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(profile.outfit===i)));
    }
    kits.forEach((color,i)=>{
      const swatch=btn(palette,'',()=>{profile.outfit=i;dress();book.save();});
      swatch.title=colors[i];swatch.setAttribute('aria-label',colors[i]);
      const shirt=make(swatch,'span','play-shirt');
      shirt.style.setProperty('--kit','#'+color.toString(16).padStart(6,'0'));
    });
    dress();
    const names=profile.friends.map(id=>residentsById.get(id)?.name).filter(Boolean);
    for(const [title,list] of [[t('一起活動過的居民','People met'),names],[t('使用過的裝備','Equipment used'),profile.bag.map(id=>({
      football:t('足球','Football'),basketball:t('籃球','Basketball'),volleyball:t('排球','Volleyball'),badminton:t('羽球拍','Racket'),
      track:t('接力棒','Baton'),surf:t('衝浪板','Surfboard'),swim:t('泳鏡','Goggles'),frisbee:t('飛盤','Disc'),skate:t('滑板','Skateboard'),
      lookout:t('望遠鏡','Binoculars'),bike:t('自行車','Bicycle'),scooter:t('機車安全帽','Helmet')
    })[id]).filter(Boolean)]]){
      make(content,'h3','',title);
      make(content,'p','',list.join(' · ')||t('完成活動後會在這裡記錄。','Finish an activity to add a record.'));
    }
    for(const [id,r] of records)btn(content,byId(id).title+' × '+r.visits+' · '+t('最佳 ','Best ')+r.best,()=>details(byId(id)),'play-record');
  }
  function rules(area){
    make(area,'p','play-hint',selected.hint);
    make(area,'p','play-caption',touch?t('左手控制方向，右手操作。可用兩指同時控制。','Steer on the left and use actions on the right. Two fingers work together.'):t('方向鍵或 WASD 移動 · V 換視角 · P 暫停','Arrows or WASD to move · V camera · P pause'));
    make(area,'p','play-caption',selected.actions.map((action,i)=>keyNames[i]+' '+action).join('　'));
    check(area,t('放慢遊戲節奏','Slower pace'),'slow');
  }
  function details(entry){
    selected=entry;
    const area=sheet(entry.title,()=>menu(),true);
    const name=residentsById.get(walker.avatar?.id)?.name??t('訪客','Guest');
    make(area,'p','play-caption',t('上場角色 · ','Playing as · ')+name);
    rules(area);
    const residents=lineup(entry.id,Date.now(),null,walker.avatar?.id);
    for(const id of [...profile.friends,guest]){
      if(id!==walker.avatar?.id&&!residents.some(p=>p.id===id)&&residentsById.has(id))residents.push(residentsById.get(id));
    }
    if(entry.engine==='field'||entry.id==='frisbee'||entry.id==='wheel'){
      const partner=make(area,'p','play-caption');
      function suggest(){
        const person=residents.find(p=>p.id===guest)??residents[0];
        const hobby=interests(person).slice(0,2).map(id=>byId(id)?.title).join(' · ');
        partner.textContent=person.name+t(' 喜歡',' enjoys ')+hobby;
      }
      suggest();
      const invite=make(area,'label','play-invite',t('邀請同行','Invite'));
      const select=make(invite,'select','');
      select.add(new Option(t('依興趣配對','Match by interest'),''));
      for(const p of residents)select.add(new Option(p.name,p.id));
      select.value=guest||'';select.onchange=()=>{guest=select.value;suggest();};
    }
    const row=make(area,'div','play-row');
    btn(row,t('上場','Play'),()=>start('play'),'main','go').dataset.start='play';
    if(entry.engine==='field')btn(row,t('練習','Practice'),()=>start('practice')).dataset.start='practice';
    btn(row,t('看居民示範','Watch'),()=>start('watch')).dataset.start='watch';
  }
  function pause(){
    if(!game||game.ended)return;
    game.paused=true;bindings?.abort();
    const area=sheet(selected.title,()=>menu(),true);
    rules(area);
    const row=make(area,'div','play-row');
    btn(row,t('繼續','Resume'),hud,'main','go').dataset.resume='yes';
    btn(row,t('重新開始','Restart'),()=>start(mode));
    offerReading(area,selected.id,en,'activity');
  }
  function results(text,partner,watch){
    queueMicrotask(()=>{
      if(!game?.ended)return;
      bindings?.abort();book.save();
      const area=sheet(selected.title,()=>menu(),true);
      make(area,'h3','',text);
      if(!watch&&partner&&selected.engine==='field')make(area,'p','',t('一起上場的居民','Played with')+' · '+partner.name);
      make(area,'p','',selected.note);
      const row=make(area,'div','play-row');
      btn(row,watch?t('換我試試','My turn'):t('再玩一次','Replay'),()=>start('play'),'main','go');
      btn(row,t('其他活動','Activities'),()=>menu());
      offerReading(area,selected.id,en,'activity');
    });
  }
  let message='',output,reader,lastSpoken=0;
  let gauge;
  function meter(fraction,label,aim=false){
    if(!gauge || !Number.isFinite(fraction))return;
    const n=Math.round(Math.max(0,Math.min(1,fraction))*100);
    if(gauge.value===n && gauge.label===label)return;
    const {row,name,readout,fill}=gauge;
    if(gauge.label!==label){
      row.classList.toggle('play-aim',aim);
      name.textContent=label;
      row.setAttribute('aria-label',label);
      gauge.label=label;
    }
    row.hidden=false;
    row.setAttribute('aria-valuenow',n);
    readout.textContent=n+'%';
    fill.style.transform='scaleX('+n/100+')';
    gauge.value=n;
  }
  function status(text){
    message=touch?text:text.replace(/\bA(?= |[\u3400-\u9fff])/g,t('空白鍵','Space')).replace(/\bB(?= |[\u3400-\u9fff])/g,'E');
    if(output&&output.textContent!==message)output.textContent=message;
    // Keep a rapidly changing race clock out of the speech queue.
    if(reader&&reader.isConnected&&performance.now()-lastSpoken>1800){
      reader.textContent=message;lastSpoken=performance.now();
    }
  }
  async function start(nextMode){
    stop();mode=nextMode;message='';output=null;gauge=null;
    const token=loading;
    const area=sheet(selected.title,()=>details(selected),true);
    const progress=make(area,'p','',t('準備場地中…','Preparing the venue…'));
    try{
      const engine=await prepareSession(selected,world);
      if(token!==loading||root.hidden||!progress.isConnected)return;
      game=session({entry:selected,engine,mode,profile,world,guest,walker,en,reduced:scene.walkReduced,status,meter,result:results,
        notify:ok=>{if(!ok&&token===loading)status(t('照片無法儲存','Photo unavailable'));}});
      walker.play=game;
      hud();scene.redrawStreet();
    }catch(error){
      console.error('Activity could not start',selected.id,error);
      if(token===loading){stop();details(selected);make(panel.querySelector('.play-content'),'p','',t('場地暫時無法開啟，請再試一次。','Venue unavailable. Please retry.'));}
    }
  }
  function hud(){
    bindings?.abort();bindings=new AbortController();
    game.paused=false;
    root.className='play-root play-live';root.replaceChildren();focus(root);
    const pan=make(root,'div','play-pan');pan.setAttribute('aria-hidden','true');
    const bar=make(root,'div','play-gamebar');
    tool(bar,t('活動列表','Activities'),()=>menu(),'back').dataset.list='yes';
    const info=make(bar,'div','play-info');
    make(info,'strong','',selected.title+(mode==='watch'?' · '+game.roster[0].name:''));
    output=make(info,'span','',message||selected.hint);reader=make(info,'span','visually-hidden');reader.setAttribute('role','status');
    const row=make(info,'div','play-gauge');
    row.hidden=true;
    row.setAttribute('role','meter');
    row.setAttribute('aria-valuemin','0');row.setAttribute('aria-valuemax','100');
    gauge={row,name:make(row,'span',''),fill:make(make(row,'i',''),'i',''),readout:make(row,'b','')};
    lastSpoken=0;
    function view(){game.toggle();focus(root);}
    tool(bar,t('切換視角','Camera'),view,'view');
    tool(bar,t('暫停與玩法','Pause and help'),pause,'pause');
    tool(bar,returnTitle,close,'close').dataset.quit='yes';
    if(mode==='watch'){
      btn(root,t('換我試試','My turn'),()=>start('play'),'play-join main','go').dataset.join='yes';
    }else{
      const controls=make(root,'div','play-controls');
      const pad=make(controls,'div','play-pad');
      for(const [key,arrow,label] of [['up','↑',t('前進','Forward')],['left','←',t('向左','Left')],['right','→',t('向右','Right')],['down','↓',t('後退','Back')]]){
        const b=btn(pad,arrow);b.dataset.press=key;b.setAttribute('aria-label',label);
      }
      make(pad,'i','');
      const actions=make(controls,'div','play-keys');
      selected.actions.forEach((name,i)=>{
        const key=['a','b','jump'][i];
        const b=btn(actions,'',null,i===0?'main':'');
        b.dataset.press=key;make(b,'b','',keyNames[i]);b.append(name);
        b.setAttribute('aria-keyshortcuts',['Space','E','J'][i]);
      });
    }
    device(root,game.input,bindings.signal,view,pause);
  }
  window.addEventListener('keydown',e=>{
    if(root.hidden||!walker.playOpen)return;
    if(e.key==='Escape'){
      e.preventDefault();e.stopImmediatePropagation();
      if(game&&!game.paused&&!game.ended)pause();else close();
    }
    if(e.key==='Tab'){
      const all=[...root.querySelectorAll('button,select,input,summary,a[href]')].filter(el=>el.getClientRects().length);
      if(document.activeElement===root||!root.contains(document.activeElement)||document.activeElement===(e.shiftKey?all[0]:all.at(-1))){
        e.preventDefault();focus(e.shiftKey?all.at(-1):all[0]);
      }
    }
  },{capture:true,signal:signal.signal});
  window.addEventListener('blur',()=>{if(game&&!game.paused&&!game.ended)pause();},{signal:signal.signal});
  return {
    async open(door,id){
      walker.playOpen=true;
      tray.classList.add('play-open');root.hidden=false;
      sheet(playTitle);
      book=await passport();profile=book.profile;
      if(root.hidden||!root.isConnected)return;
      if(leave){
        const entry=byId(id);
        category=entry?.section??'field';
        if(id==='fishing')return fishingMenu();
        return entry?details(entry):menu();
      }
      recommend=byId(nearbyGame(door,walker,world.weather()));
      menu(recommend.section);
    },
    dispose(){
      signal.abort();if(!root.hidden)close();root.remove();
    }
  };
}
