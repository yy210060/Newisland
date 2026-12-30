import './studio.css';

const glyph={
  room:'M3 10 12 3l9 7v10H3z M9 20v-7h6v7',
  style:'M4 20v-2c0-7 16-7 16 0v2z M16 7a4 4 0 1 0-8 0 4 4 0 1 0 8 0',
  close:'M6 6l12 12m0-12L6 18',back:'M10 6l-6 5 6 5 M4 11h10a6 6 0 0 1 6 6',
  next:'M14 6l6 5-6 5 M20 11H10a6 6 0 0 0-6 6',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  moon:'M20 15a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z',
  plan:'M3 3h18v18H3z M3 12h7m4 0h7 M12 3v6m0 6v6',
  cube:'M12 2 2 7v10l10 5 10-5V7z M2 7l10 5 10-5 M12 12v10',
  zoom:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6 M10 7v6 M7 10h6',
  fit:'M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6',
  rotate:'M5 6v5h5M5 11a7.5 7.5 0 1 1 2 6',
  check:'M4 12l5 5L20 6'
};
export const glyphIcon=name=>`<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="${glyph[name]}"/></svg>`;
export const tool=(id,label,symbol)=>`<button type="button" class="studio-icon" data-ui="${id}" aria-label="${label}" title="${label}">${glyphIcon(symbol)}</button>`;

export function studioShell({title,subtitle,kind,en,saveLabel,initial,apply,onClose}){
  const t=(a,b)=>en?b:a;
  const el=document.createElement('dialog');
  el.className='island-studio studio-'+kind;
  el.setAttribute('translate','no');
  el.setAttribute('aria-labelledby','studio-heading');
  const editing=!!apply;
  el.innerHTML=`<header class="studio-head">
    <span class="studio-emblem">${glyphIcon(kind==='style'?'style':'room')}</span>
    <div><small></small><h2 id="studio-heading"></h2></div>
    ${editing?tool('undo',t('復原','Undo'),'back')+tool('redo',t('重做','Redo'),'next'):''}
    ${tool('close',t('離開','Close'),'close')}
  </header>
  <div class="studio-main">
    <div class="studio-stage"><div class="studio-view"></div><div class="studio-tools"></div></div>
    <div class="studio-panel"><div class="studio-tabs"></div><div class="studio-list" tabindex="0"></div></div>
  </div>
  <footer class="studio-foot"><p role="status" aria-live="polite"></p>
    <button class="studio-commit" type="button">${glyphIcon('check')}<span></span></button></footer>
  <div class="studio-confirm" hidden><p>${t('還有尚未儲存的變更。','You have unsaved changes.')}</p>
    <button type="button" data-ui="resume">${t('繼續編輯','Keep editing')}</button>
    <button type="button" data-ui="discard">${t('捨棄並離開','Discard changes')}</button>
  </div>`;
  const get=s=>el.querySelector(s),find=id=>get('[data-ui="'+id+'"]');
  get('small').textContent=subtitle;
  get('h2').textContent=title;
  const save=get('.studio-commit'),notice=get('.studio-foot p'),confirm=get('.studio-confirm');
  save.querySelector('span').textContent=saveLabel??t('返回','Back');
  const history=[initial];
  let step=0,saving=false,done=false;
  const actions=new AbortController();
  const api={el,get,find,t,signal:actions.signal,view:get('.studio-view'),tools:get('.studio-tools'),
    tabs:get('.studio-tabs'),list:get('.studio-list'),save,
    get state(){return history[step];},
    say(message,warning=false){
      notice.textContent=message;notice.classList.toggle('warn',warning);
    },
    set(state){
      if(saving||JSON.stringify(state)===JSON.stringify(api.state))return;
      history.splice(step+1);
      history.push(state);
      if(history.length>60)history.shift();
      step=history.length-1;
      sync();
    },
    close
  };
  function sync(){
    if(!editing)return;
    find('undo').disabled=!step;
    find('redo').disabled=step===history.length-1;
  }
  function undo(amount){
    if(saving||!editing||step+amount<0||step+amount>=history.length)return;
    step+=amount;sync();api.restore?.();
  }
  if(editing){find('undo').onclick=()=>undo(-1);find('redo').onclick=()=>undo(1);}
  function ask(open){
    confirm.hidden=!open;
    for(const selector of ['header','.studio-main','footer'])get(selector).inert=open;
    find(open?'resume':'close').focus();
  }
  function exit(){
    if(saving)return;
    if(!confirm.hidden)return ask(false);
    if(editing&&JSON.stringify(api.state)!==JSON.stringify(initial))ask(true);
    else close();
  }
  function close(){
    if(done)return;
    done=true;actions.abort();
    delete document.documentElement.dataset.islandStudio;
    el.close();el.remove();onClose?.();
  }
  find('close').onclick=exit;
  find('resume').onclick=()=>ask(false);find('discard').onclick=close;
  el.oncancel=e=>{e.preventDefault();exit();};
  el.onclose=close;
  save.onclick=async()=>{
    if(!editing)return close();
    if(saving)return;
    saving=save.disabled=true;
    get('.studio-main').inert=true;
    try{
      api.say(t('正在套用設計…','Applying design…'));
      await apply(api.state);
      close();
    }catch(err){api.say(err.message,true);}
    finally{saving=save.disabled=false;get('.studio-main').inert=false;}
  };
  window.addEventListener('keydown',e=>{
    if(!el.open)return;
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();exit();return;}
    if(!confirm.hidden)return;
    if(editing&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!e.target.matches('input')){
      e.preventDefault();undo(e.shiftKey?1:-1);
    }
  },{capture:true,signal:actions.signal});
  // Remain inside the active fullscreen root. In street view, clicking
  // outside the map would otherwise tear down the current walk.
  (document.fullscreenElement??document.querySelector('#map')??document.body).append(el);
  sync();el.showModal();document.documentElement.dataset.islandStudio=kind;find('close').focus();
  return api;
}
