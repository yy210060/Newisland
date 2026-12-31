import {angling,shoal} from './angling.js';
import {fishJournal,reefSurvey} from './fish-journal.js';
import {fishingSites} from './fishing-sites.js';
import {shoreCast} from './shore-cast.js';
import './shore-fishing.css';

// The map owns the camera, renderer, clock and avatar. Only the controls
// live in the DOM. Reading the optional field guide suspends the bite clock.
export function goFishing({tray,walker,scene,activities,english,site,button,leave}){
  const tr=(zh,en)=>english?en:zh;
  const reduced=scene.walkReduced;
  const game=angling(Math.random,site.habitat);
  const rig=shoreCast(scene.playWorld.scene,walker,site);
  const hud=document.createElement('section');
  hud.id='shore-fishing';hud.setAttribute('aria-label',tr('岸邊釣魚','Shore fishing'));
  hud.innerHTML=`
    <div class="shore-tools">
      <button type="button" id="fish-exit" aria-keyshortcuts="Escape"><span aria-hidden="true">‹</span> ${tr('收竿','Leave')}</button>
      <button type="button" id="fish-zoom" aria-keyshortcuts="V" aria-pressed="false">${tr('看浮標','Float view')}</button>
      <button type="button" id="fish-book" aria-haspopup="dialog" aria-keyshortcuts="B">${tr('魚類圖鑑','Fish guide')}</button>
    </div>
    <div class="shore-strip">
      <div class="shore-info">
        <strong id="fish-place"></strong>
        <p id="fish-update" role="status" aria-atomic="true"></p>
        <div id="fish-meter" hidden>
          <meter min="0" max="100" low="0" high="76" optimum="46" aria-label="${tr('魚線張力','Line tension')}"></meter>
        </div>
      </div>
      <div class="shore-actions">
        <label><input type="checkbox" id="fish-calm">${tr('不限時','No timer')}</label>
        <span id="fish-count"></span>
        <button id="fish-survey" type="button" hidden>${tr('水下觀察','Observe')}</button>
        <button id="fish-loosen" type="button" aria-keyshortcuts="Q" hidden>${tr('放線','Slack')}</button>
        <button id="fish-act" type="button" aria-keyshortcuts="E Space"></button>
      </div>
    </div>`;
  const get=id=>hud.querySelector('#fish-'+id);
  const act=get('act'),slack=get('loosen'),calm=get('calm'),tip=get('update'),meter=get('meter');
  const survey=get('survey'),zoom=get('zoom'),book=get('book');
  const events=new AbortController();
  let previous,observing,first=false,closeView=false,disposed=false;
  get('place').textContent=english?site.en:site.name;
  calm.checked=reduced;
  calm.title=tr('浮標下沉後，不限制提竿時間','No time limit after a bite');
  calm.setAttribute('aria-label',calm.title);
  function record(fish,cm){
    // The guide may have recorded a creek sighting since the previous cast.
    const journal=fishJournal(shoal,fishingSites);
    first=journal.record(fish.id,cm,site.id);
  }
  function read(){
    const state=game.state();
    if(observing)state.phase='survey';
    return state;
  }
  function render(state,force=false){
    const {phase,reason,fish,load,pull,reach,released,cm}=state;
    if(previous===phase&&!force)return;
    const caught=phase==='caught',reeling=phase==='reeling',bite=phase==='bite',ready=phase==='ready'||phase==='lost';
    if(caught&&previous!==phase)record(shoal[fish],cm);
    previous=phase;
    let message=tr('拋竿後，等浮標沉下再提竿。','Cast, then set the hook when the float dips.');
    if(released)message=tr('魚已放回海裡，可以再拋竿。','Fish released. Ready for another cast.');
    if(phase==='casting'||phase==='waiting')message=tr('等魚上鉤，留意紅色浮標。','Watch the red float for a bite.');
    if(bite)message=tr('浮標下沉了！現在提竿。','The float dipped! Set the hook now.');
    if(phase==='lost')message=reason==='snap'?tr('魚線斷了。張力將超過 100 時先放線。','Line snapped. Give slack before tension exceeds 100.'):
      reason==='early'?tr('提早了，等浮標下沉再提竿。','Too early. Wait for the float to dip.'):tr('魚游走了。勾選「不限時」就能慢慢來。','Missed the bite. Try “No timer”.');
    if(caught||observing){
      const f=observing??shoal[fish];
      message=(first?tr('圖鑑新紀錄！','New entry! '):'')+(english?f.en:f.name)+
        (caught?' · '+cm+' cm':'')+'　'+f.tip[Number(english)];
    }
    if(reeling){
      const distance=(reach/10).toFixed(1);
      message=tr('張力 '+load+'/100 · 剩 '+distance+' 公尺 · 收線 +'+pull,'Tension '+load+'/100 · '+distance+' m left · Reel +'+pull);
      message+=load+pull>100?tr('，請先放線！',' · Give slack first!'):tr('，放線 −48',' · Slack −48');
      meter.querySelector('meter').value=load;
    }
    tip.textContent=message;
    hud.dataset.phase=phase;
    meter.hidden=slack.hidden=!reeling;
    survey.hidden=site.habitat!=='reef'||!ready;
    act.textContent=observing?tr('結束觀察','Done'):caught?tr('放回海中','Release'):reeling?tr('收線','Reel in'):
      ready?tr('拋竿','Cast'):tr('提竿','Set hook');
    act.classList.toggle('biting',bite);
    get('count').textContent=tr('放流 '+released+' 尾',released+' released');
    get('count').hidden=!released||!ready||!survey.hidden;
    zoom.hidden=!['waiting','bite','reeling'].includes(phase);
    if(zoom.hidden&&closeView)setZoom(false);
    if(hud.contains(document.activeElement)&&document.activeElement.hidden)act.focus({preventScroll:true});
  }
  function setZoom(value){
    closeView=value;
    zoom.setAttribute('aria-pressed',String(value));
    zoom.textContent=value?tr('看岸邊','Shore view'):tr('看浮標','Float view');
    scene.redrawStreet();
  }
  function handle(loosen=false){
    if(activities.open||disposed)return;
    if(observing){observing=null;first=false;}
    else game.act(loosen);
    if(reduced)game.tick(0,true);
    render(read(),true);scene.redrawStreet();
  }
  function openBook(){
    const state=read();
    activities.book({fromShore:true,fish:observing??(state.phase==='caught'?shoal[state.fish]:null)});
  }
  function end(restore=true){
    if(disposed)return;
    disposed=true;events.abort();
    walker.play=null;walker.playOpen=false;
    walker.fishingShore?.casting(false);
    walker.setPose(null);rig.dispose();hud.remove();
    tray.classList.remove('shore-active');
    scene.redrawStreet();
    if(restore){if(leave)leave();else button.focus({preventScroll:true});}
  }
  const controller={
    usesStreetAvatar:true,
    get paused(){
      return activities.open||reduced&&previous!=='waiting'&&previous!=='casting'&&!(previous==='bite'&&!calm.checked);
    },
    step(dt){
      if(activities.open||disposed)return;
      if(!observing)game.tick(dt,calm.checked&&previous!=='casting');
      const state=read();
      render(state);
      rig.update(state,observing??shoal[state.fish],dt,reduced);
    },
    aim(view,focus,aspect){rig.aim(view,focus,aspect,closeView);},
    afterDraw(){},
    dispose(){end(false);}
  };
  act.onclick=()=>handle();
  slack.onclick=()=>handle(true);
  calm.onchange=()=>scene.redrawStreet();
  survey.onclick=()=>{
    observing=shoal.find(f=>f.id===reefSurvey[0]);
    record(observing,observing.length+Math.floor(Math.random()*(observing.span??9)));
    render(read(),true);act.focus({preventScroll:true});scene.redrawStreet();
  };
  get('exit').onclick=()=>end();
  zoom.onclick=()=>setZoom(!closeView);
  book.onclick=openBook;
  window.addEventListener('keydown',event=>{
    if(activities.open||event.altKey||event.ctrlKey||event.metaKey||event.isComposing)return;
    const key=event.key.toLowerCase();
    if(key!=='escape'&&!hud.contains(event.target))return;
    if(!['escape','e','q','b','v',' ','enter'].includes(key))return;
    if((key===' '||key==='enter')&&hud.contains(event.target)){
      if(event.repeat)event.preventDefault();
      return;
    }
    event.stopImmediatePropagation();event.preventDefault();
    if(event.repeat)return;
    if(key==='escape')end();
    else if(key==='b')openBook();
    else if(key==='v'){if(!zoom.hidden)setZoom(!closeView);}
    else if(key==='q'){if(!slack.hidden)handle(true);}
    else handle();
  },{capture:true,signal:events.signal});
  walker.playOpen=true;walker.play=controller;
  walker.fishingShore?.casting(true);
  walker.setPose('fish',.234,rig.heading);
  tray.append(hud);tray.classList.add('shore-active');
  render(read());
  act.focus({preventScroll:true});scene.redrawStreet();
  return controller;
}
