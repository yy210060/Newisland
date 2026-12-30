import {glyphIcon,studioShell} from './studio-shell.js';
import {suiteView} from './suite-view.js';
import {defaultRoom,findPlacement,maxFurnishings,movePlacement,removePlacement,roomError,roomY,snapPlacement} from './suite-layout.js';
import {categories,palettes,furnishings,furnishingById} from './furnishings.js';
import {visitRoom} from './suite-visit.js';
import {withHomeGoods} from './suite-load.js';
export {resolveRoom} from './suite-load.js';

export function roomStudio(options){
  const {person,room,en,apply,name,night}=options;
  const t=(a,b)=>en?b:a,editing=!!apply;
  const initial=room??withHomeGoods(defaultRoom(person),person.decor);
  const ui=studioShell({kind:editing?'room':'visit',en,apply,initial,
    title:editing?t('自由布置房間','Room studio'):name,subtitle:editing?t('東吳人權島　／　住居','SOOCHOW   /   HOME'):t('到家坐坐','VISITING'),
    saveLabel:editing?t('儲存房間','Save room'):t('離開房間','Leave')});
  const {tools,tabs,list,get,say}=ui;
  const title=o=>en?o.en:o.name;
  const item=i=>ui.state.items[i],info=i=>furnishingById.get(item(i)?.id);
  let selected=-1,tab='themes',category='seat',query='',visitor;
  const labels={shape:t('這件物品不適用。','Unsupported item.'),limit:t('房間最多 48 件家具。','Room limit is 48 pieces.'),
    bounds:t('請將家具放在房間內。','Keep furniture inside the room.'),
    wall:t('請留出窗戶，改放其他牆面。','Try another wall, clear of the window.'),
    support:t('請選擇放得下物品的桌面。','Select a larger surface.'),
    overlap:t('家具重疊了，請換個位置。','Items overlap. Try a different spot.'),
    entry:t('請保持門口暢通。','Keep the entrance clear.'),
    path:t('這裡會擋住動線，請留出通道。','This would block access. Leave a clear path.')};
  let viewer;
  try{
    viewer=suiteView(ui,{editing,night,onSelect(i,point){
      if(!editing)return visitor?.go(i,point);
      if(i>=0){select(i);say(t('拖曳家具或使用方向鍵微調。','Drag, or use the arrows to adjust.'));}
      else if(selected>=0&&point)moveTo(point.x,point.z);
    },onDrop(next,i){
      selected=i;
      if(!change(next,i)){select(i);return;}
      select(i);
    }});
    viewer.show(initial,-1);
  }catch(error){ui.close();throw error;}
  tools.innerHTML=`<button data-yaw="-1" aria-label="${t('向左轉','Turn left')}">↶</button>
    <button data-yaw="1" aria-label="${t('向右轉','Turn right')}">↷</button>
    <button data-plan></button><button data-zoom></button><button data-night></button>`;
  function control(key,label,symbol){
    const b=get('[data-'+key+']');
    b.title=label;b.setAttribute('aria-label',label);
    b.innerHTML=glyphIcon(symbol)+'<span>'+label+'</span>';
  }
  const planLabel=top=>control('plan',top?t('立體','3D'):t('俯視','Top'),top?'cube':'plan');
  const zoomLabel=zoom=>control('zoom',zoom?t('全室','Fit'):t('拉近','Zoom'),zoom?'fit':'zoom');
  const nightLabel=()=>control('night',viewer.night?t('白天','Day'):t('夜晚','Night'),viewer.night?'sun':'moon');
  planLabel(false);zoomLabel(false);nightLabel();
  tools.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.hasAttribute('data-yaw')){viewer.rotate(+b.dataset.yaw*.28);planLabel(false);}
    if(b.hasAttribute('data-plan'))planLabel(viewer.plan());
    if(b.hasAttribute('data-zoom'))zoomLabel(viewer.zoom());
    if(b.hasAttribute('data-night')){viewer.lighting();nightLabel();}
  };
  if(!editing){
    visitor=visitRoom(ui,viewer,options);
    return ui;
  }
  const tabLabels={themes:t('風格','Style'),catalog:t('家具','Furniture'),edit:t('擺放','Place'),finish:t('材質','Finish')};
  tabs.innerHTML=`<div class="studio-switch">${Object.entries(tabLabels).map(([k,v])=>`<button data-tab="${k}">${v}</button>`).join('')}</div>
    <div class="studio-row studio-filter" hidden><select data-category aria-label="${t('家具類別','Category')}">
      ${Object.entries(categories).map(([k,v])=>`<option value="${k}">${title(v)}</option>`).join('')}</select>
      <input type="search" data-query placeholder="${t('搜尋全部 306 件','Search 306 items')}" aria-label="${t('搜尋家具','Find furniture')}"></div>`;
  function change(next,i=selected,feedback){
    const error=roomError(next);
    if(error){say(labels[error]??labels.shape,true);return false;}
    ui.set(next);selected=i;viewer.show(next,i);
    say(feedback??(i<0?t('已更新房間','Updated room'):title(info(i))+' · '+(item(i).on==null?t('已放置','Placed'):t('已放在桌面','Placed on surface'))));
    return true;
  }
  function select(i){
    selected=i;viewer.mark(i);
    tab='edit';page();
  }
  function moveTo(x,z){
    if(!item(selected))return;
    const next=snapPlacement(ui.state,selected,x,z);
    if(change(movePlacement(ui.state,selected,next)))positionLabel();
  }
  function positionLabel(){
    const p=item(selected);
    if(p&&get('[data-coords]'))get('[data-coords]').textContent=`X ${p.x.toFixed(2)}　Z ${p.z.toFixed(2)}　${p.r*90}°`;
  }
  function shift(dx,dz){
    const p=item(selected);if(!p)return;
    const step=get('[data-fine]')?.checked?.025:.12;
    if(info(selected).mount==='wall'){
      if(dz){
        const next={...p,y:roomY(ui.state,selected)-dz*step};
        if(change(movePlacement(ui.state,selected,next)))positionLabel();
      }else moveTo(p.x+(p.r?0:dx*step),p.z+(p.r?dx*step:0));
    }else moveTo(p.x+dx*step,p.z+dz*step);
  }
  function rotate(){
    const p=item(selected);if(!p)return;
    const wall=info(selected).mount==='wall';
    let r=(p.r+1)%4;
    if(wall&&r===2)r=3;
    const draft=movePlacement(ui.state,selected,{...p,r});
    const next=snapPlacement(draft,selected,wall?0:p.x,wall?0:p.z);
    if(change(movePlacement(ui.state,selected,next)))positionLabel();
  }
  function catalog(){
    const rows=furnishings.filter(f=>query?(f.en+' '+f.name).toLowerCase().includes(query.toLowerCase()):category===f.category);
    list.innerHTML=`<p class="studio-caption">${ui.state.items.length} / ${maxFurnishings}　·　${t('點選加入房間','Select to add')}</p>
      <div class="studio-cards">${rows.map(f=>{
        const n=furnishings.indexOf(f);
        return `<button data-add="${f.id}"><i style="background-position:${n%18/17*100}% ${Math.floor(n/18)/16}%"></i>${title(f)}</button>`;
      }).join('')||t('找不到符合的家具。','No matches.')}</div>`;
  }
  function swatch(k,label,color){
    return `<label class="studio-paint">${label}<input type="color" data-color="${k}" value="${color}"></label>`;
  }
  function editor(){
    const f=info(selected),p=item(selected);
    list.innerHTML=`<label class="studio-choice">${t('房間物品','Room items')} · ${ui.state.items.length}
      <select data-select><option value="-1">${t('選一件家具','Choose an item')}</option>
      ${ui.state.items.map((entry,i)=>`<option value="${i}">${i+1} · ${title(info(i))}${entry.on!=null?' / '+title(info(entry.on)):''}</option>`).join('')}</select></label>`;
    get('[data-select]').value=String(selected);
    if(!f)return;
    const keys=[['0,-1','↑',t('向上','Move up')],['-1,0','←',t('向左','Move left')],['1,0','→',t('向右','Move right')],['0,1','↓',t('向下','Move down')]];
    list.insertAdjacentHTML('beforeend',`<div class="studio-nudge">
        ${keys.map(([k,a,l])=>`<button data-shift="${k}" aria-label="${l}">${a}</button>`).join('')}
        <button data-rotate aria-label="${t('旋轉','Rotate')}">↻</button></div>
      <div class="studio-row"><label><input type="checkbox" data-fine>${t('精細移動','Fine steps')}</label>
      <output data-coords></output></div>
      ${swatch('item',t('物件配色','Accent colour'),p.color??palettes.find(o=>o.id===ui.state.theme).accent)}
      <div class="studio-row"><button data-duplicate>${t('複製','Duplicate')}</button>
      <button data-remove>${ui.state.items.some(v=>v.on===selected)?t('連同桌面物品移除','Remove with contents'):t('移除','Remove')}</button></div>`);
    positionLabel();
  }
  function page(){
    for(const b of tabs.querySelectorAll('[data-tab]'))b.setAttribute('aria-pressed',String(tab===b.dataset.tab));
    get('.studio-filter').hidden=tab!=='catalog';
    list.scrollTop=0;
    if(tab==='themes'){
      list.innerHTML=`<p class="studio-caption">${t('套用整間配置，隨時可以復原。','Apply a complete layout. Undo anytime.')}</p>
        <div class="studio-themes">${palettes.map(p=>`<button data-theme="${p.id}" aria-pressed="${p.id===ui.state.theme&&ui.state.items.length>0}"><i style="background:linear-gradient(115deg,${p.wall} 33%,${p.floor} 33% 64%,${p.accent} 64% 85%,${p.wood} 85%)"></i>${title(p)}</button>`).join('')}</div>
        <p><button data-empty>${t('從空房間開始','Start with an empty room')}</button></p>`;
    }else if(tab==='catalog')catalog();
    else if(tab==='edit')editor();
    else list.innerHTML=`<h3>${t('空間配色','Room colours')}</h3>
      ${Object.values(person.decor??{}).some(Boolean)?'<button data-goods>'+t('套用家居選物配色與擺飾','Apply shop colours & decor')+'</button>':''}
      ${['wall','floor','curtain','light'].map((k,i)=>swatch(k,t(['牆面','地板','窗簾','燈光'],['Walls','Floor','Curtains','Light'])[i],ui.state[k])).join('')}
      <label class="studio-choice">${t('燈光亮度','Brightness')} <output>${ui.state.brightness}%</output>
        <input type="range" min="0" max="100" step="1" data-level value="${ui.state.brightness}"></label>`;
  }
  function add(id,copy){
    if(ui.state.items.length>=maxFurnishings){say(labels.limit,true);return;}
    const parent=info(selected)?.surface?selected:undefined;
    const p=findPlacement(ui.state,id,parent)??(parent!==undefined&&findPlacement(ui.state,id));
    if(!p){say(t('空間不足。可先移除家具或選一張有空位的桌子。','No space. Remove an item or select a free surface.'),true);return;}
    if(copy&&item(selected)?.color)p.color=item(selected).color;
    if(change({...ui.state,items:[...ui.state.items,p]},ui.state.items.length))select(selected);
  }
  tabs.onclick=e=>{
    const value=e.target.closest('[data-tab]')?.dataset.tab;
    if(!value)return;
    tab=value;page();
  };
  get('[data-category]').value=category;
  get('[data-category]').onchange=e=>{category=e.target.value;query=get('[data-query]').value='';catalog();};
  get('[data-query]').oninput=e=>{query=e.target.value.trim();catalog();};
  list.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    const d=b.dataset;
    if('empty' in d){
      if(change({...ui.state,items:[]},-1,t('空房間預覽，建議先放一張床。','Empty room preview. Try placing a bed first.'))){
        tab='catalog';category='bed';query='';
        get('[data-category]').value=category;get('[data-query]').value='';
        page();get('[data-category]').focus();
      }
    }
    if('goods' in d){
      if(change(withHomeGoods(ui.state,person.decor),-1,t('已套用配色，空間足夠時會加入對應擺飾。','Applied colours and matching decor where space allows.')))page();
      get('[data-goods]')?.focus({preventScroll:true});
    }
    if(d.theme){
      if(change(defaultRoom(person,d.theme),-1))page();
      get('[data-theme="'+d.theme+'"]')?.focus({preventScroll:true});
    }
    if(d.add)add(d.add);
    if(d.shift)shift(...d.shift.split(',').map(Number));
    if('rotate' in d)rotate();
    if('duplicate' in d)add(item(selected).id,true);
    if('remove' in d&&change(removePlacement(ui.state,selected),-1)){page();get('[data-select]').focus();}
  };
  list.oninput=e=>{
    if(e.target.hasAttribute('data-level'))list.querySelector('output').textContent=e.target.value+'%';
  };
  list.onchange=e=>{
    const d=e.target.dataset,value=e.target.value;
    if('select' in d){select(+value);get('[data-select]').focus();}
    if('color' in d){
      if(d.color==='item')change(movePlacement(ui.state,selected,{...item(selected),color:value}));
      else change({...ui.state,[d.color]:value});
    }
    if('level' in d)change({...ui.state,brightness:+value});
  };
  ui.el.addEventListener('keydown',e=>{
    if(e.target.matches('select,input')||!item(selected)||tab!=='edit')return;
    const direction={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
    if(direction){e.preventDefault();shift(...direction);}
  });
  ui.restore=()=>{
    if(!item(selected))selected=-1;
    viewer.show(ui.state,selected);page();say(t('已更新配置。','Layout updated.'));
  };
  page();
  say(room?t('拖曳家具移動，或點選後用方向鍵調整。','Drag furniture or select it and use the arrows.'):
    t('這是新配置預覽。只有按下儲存才會更換原房間。','Preview only. Your original room stays until you save.'));
  return ui;
}
