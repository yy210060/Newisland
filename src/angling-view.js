import {fishAtlas} from './fish-atlas.js';
import {angling,shoal} from './angling.js';

// The rod, line, float and fish share the same local coordinates. The line
// bends when slack and straightens as the angler takes up tension.
function harbor(site){
  const offshore=site.habitat==='offshore';
  const reef=site.habitat==='reef';
  const sand=site.habitat==='sand';
  const park=site.id==='angling-park';
  const village=site.id==='angling-village';
  return `<svg class="angling-bay" viewBox="0 0 640 235" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="bay-sky" x2="0" y2="1"><stop stop-color="#83d3df"/><stop offset="1" stop-color="#fff0bb"/></linearGradient>
      <linearGradient id="bay-tide" x2="0" y2="1"><stop stop-color="#4cbdb6"/><stop offset=".5" stop-color="#138b99"/><stop offset="1" stop-color="#0c5064"/></linearGradient>
      <linearGradient id="fish-scale" x2="0" y2="1"><stop stop-color="currentColor"/><stop offset="1" stop-color="#fff5d8"/></linearGradient>
    </defs>
    <path fill="url(#bay-sky)" d="M0 0H640V107H0Z"/>
    <circle cx="422" cy="57" r="32" fill="#fff3bc"/>
    <path fill="#fff9e0" opacity=".86" d="M0 35H130Q125 27 99 27Q86 3 58 23Q40 13 20 30H0 M453 45h123q-9-10-34-7-6-24-32-7-16-6-24 8-24 1-33 6"/>
    ${offshore?`<g stroke="#448d9e" stroke-width="2"><path d="M0 99q74-6 121 0m169-2h72m102 0h176"/></g>
      <g transform="translate(535 52)"><path fill="#fffcdb" d="M0 39L22 0V39Z"/><path fill="#e4754d" d="M25 34V7L42 34Z"/><path fill="#13526a" d="M-8 40H48L36 49H0Z"/></g>`:`    <path fill="#71aeac" d="M0 77L42 58 78 64 162 43 220 74 259 60 345 91 391 72 474 89 546 51 640 70V113H0"/>
    <path fill="#327c78" d="M0 49Q68 43 132 78L182 71 269 104H0M475 101L533 82Q569 69 640 61V111Z"/>
    <path fill="#185457" d="M467 106L490 91 554 82 586 69 640 80V110Z"/>
`}
    ${site.id==='angling'?`    <path fill="#fff1d5" d="M521 90l6-47h14l5 47Z"/><path fill="#bc5240" d="M525 57h18l1 10h-20ZM522 45h24v-5h-24ZM522 31l12-8 12 8Z"/>
    <path fill="#164555" d="M525 31h18v10h-18zM531 91v-9q3-6 6 0v9Z"/><path fill="#ffd579" d="M528 33h12v6h-12z"/>
`:''}
    ${village?`<g transform="translate(500 58)"><path fill="#fff7d5" d="M0 20h45v15H0zM54 7h60v23H54z"/>
      <path fill="#a54425" d="M-5 20l11-11h32l13 11zM48 7l14-14h45l14 14z"/>
      <path fill="#184848" d="M10 24h8v11h-8zM26 24h10v8H26zM65 12h12v9H65zM84 12h12v18H84z"/></g>`:''}
    ${park?`<path fill="#fad69a" d="M28 78Q120 12 212 94l-4 3Q120 32 30 82z"/><path d="M87 58v35m49-32v36m41-19v19" stroke="#f1c887" stroke-width="4"/>
      <g fill="#1d6749"><circle cx="535" cy="72" r="16"/><circle cx="564" cy="62" r="22"/><circle cx="594" cy="57" r="17"/></g>`:''}
    ${sand?`<path fill="#f8d99d" d="M0 89q37-18 78 0l188 12H0zM458 102q111-28 182-22v22z"/>
      <path fill="#8e552f" d="M564 89Q548 65 554 41L560 40Q553 65 572 89Z"/><path fill="#1e6255" d="M557 42Q529 24 514 47Q530 42 546 46Q524 51 526 69L552 48Q548 57 556 65L560 45Q582 50 585 62Q584 41 566 40Q585 35 598 47Q584 20 560 38Q553 16 529 23Q547 25 557 42Z"/>`:''}
    <path stroke="#195064" stroke-width="2" fill="none" d="M332 32q6-3 11 4 5-7 11-4m-44 10q6-3 10 3 4-6 10-3m109-24q4-3 8 2 4-4 8-2"/>
    <path fill="url(#bay-tide)" d="M0 101H640V235H0Z"/>
    <path fill="#fff1ab" opacity=".58" d="M373 104h94l-72 4 53 4-25 4 32 5-59 2 38-5-47-5 40-4Z"/>
    <g fill="none" stroke="#cdf9e4" stroke-width="2" stroke-linecap="round">
      ${Array.from({length:46},(_,i)=>'<path opacity="'+(.25+(i%4)*.1)+'" d="M'+(i*173%640)+' '+(106+i*i*13%119)+'q12 2 '+(14+i%7*6)+' 0"/>').join('')}
    </g>
    ${reef?`<path fill="#375b63" d="M0 138L66 130 118 152 145 182 188 192 200 235H0zM546 235L579 190 615 204 640 178V235z"/>
      <path fill="#688889" d="M0 138L66 130 118 152 65 170 0 161zM101 207L145 182 188 192 164 217zM547 235L579 190 586 213z"/>
      <path fill="none" stroke="#fff" stroke-width="3" d="M158 178q9 8 36 10l12 22m345 3q20-38 55-20"/>
      ${village?'':'<path fill="#ed8352" d="M529 75h52v16h-52z"/><path stroke="#fff" stroke-width="2" fill="none" d="M555 75v16m0-3a5 5 0 1 1 .1 0"/>'}`:
    offshore?`<path fill="#f6f2db" d="M0 129Q75 161 181 130L140 218H0Z"/><path fill="#ad432f" d="M0 201H147L140 218H0Z"/>
      <path d="M0 127Q75 159 181 128" fill="none" stroke="#073f55" stroke-width="8"/><g fill="#367184"><circle cx="52" cy="173" r="11"/><circle cx="96" cy="173" r="11"/></g>`:
    sand?`<path d="M0 134Q116 166 188 166T360 235H0Z" fill="#ebd094"/><path d="M0 133Q116 166 188 166T360 235" stroke="#fff" stroke-width="6" fill="none"/>
      <path d="M17 215l20-11m49-14 9-4m65 36 20-6m15-11 15-3" stroke="#be9460" stroke-width="4"/>`:
    `    <path fill="#44383a" d="M10 164h103v15H10zM31 175h14v53H31zm62 0h14v44H93z"/>
    <path fill="#bc744b" d="M0 142h89l48 24H0Z"/><path fill="#7a4936" d="M0 166h137v10H0z"/>
    <path d="M0 142h89l48 24H0M49 142l43 24m-85-24 36 24" fill="none" stroke="#edb573" stroke-width="3"/>
    <path d="M37 159V118m59 40v-38" fill="none" stroke="#79533a" stroke-width="15"/>
    <path d="M25 120q41 18 80 0" fill="none" stroke="#f4cd91" stroke-width="4"/>
`}
    <path id="rod" d="M81 160Q157 39 259 41" fill="none" stroke="#183844" stroke-linecap="round" stroke-width="5"/>
    <path d="M80 161l24-31" stroke="#e6a350" stroke-width="9" stroke-linecap="round"/>
    <circle cx="107" cy="139" r="10" fill="#132e38" stroke="#f6cd78" stroke-width="4"/>
    <path id="line" fill="none" stroke="#fff9d7" stroke-width="1.65"/>
    <g id="float"><ellipse cy="4" rx="28" ry="5" stroke="#dbfff2" fill="none" stroke-width="1.6"/>
      <path d="M0 4v-36" stroke="#263940" stroke-width="3"/><ellipse rx="7" ry="11" cy="-6" fill="#fff8df"/>
      <path d="M-7-6a7 11 0 0 1 14 0Z" fill="#ef5835"/><circle cy="-32" r="4" fill="#e8452c"/>
    </g>
    <g id="hooked"><path fill="currentColor" d="M27-1q7-10 20-11l-5 11 6 13q-13-2-21-11M-14-11q14-18 27-5l6 6"/>
      <path fill="url(#fish-scale)" stroke="#174657" stroke-width="1" d="M-31 0C-18-22 11-18 33 0 8 18-19 19-31 0Z"/>
      <path d="M-14-10q6 10 1 20M-4-10q3 6 0 13M5-10q3 6 0 13M15-7q3 5 0 9" fill="none" stroke="#134453" opacity=".58" stroke-width="2"/>
      <circle cx="-20" cy="-3" r="4" fill="#fff"/><circle cx="-21" cy="-3" r="2.5" fill="#132936"/>
    </g>
  </svg>`;
}

export function goFishing(root,english,reduced,site){
  const tr=(zh,en)=>english?en:zh;
  root.innerHTML='<div class="fish-play">'+harbor(site)+`<div class="fish-landing"></div>
    <div class="fish-console">
    <label><input type="checkbox" id="fish-calm"> ${tr('不限提竿時間','No time limit')}</label>
    <span id="fish-count"></span></div>
    <p role="status" id="fish-update"></p>
    <div id="fish-meter" hidden><span></span><meter min="0" max="100" low="0" high="76" optimum="46" aria-label="${tr('魚線張力','Line tension')}"></meter></div>
    <div class="fish-keys"><button type="button" id="fish-act"></button><button type="button" id="fish-loosen" hidden>${tr('放線','Give slack')}</button></div>
    <button id="fish-survey" type="button" hidden>${tr('水下觀察','Underwater survey')}</button></div>
    <button id="fish-book" type="button"></button>`;
  const $=s=>root.querySelector(s);
  const act=$('#fish-act'),slack=$('#fish-loosen'),calm=$('#fish-calm'),tip=$('#fish-update'),meter=$('#fish-meter');
  const rod=$('#rod'),line=$('#line'),float=$('#float'),catchArt=$('#hooked');
  const game=angling(Math.random,site.habitat);
  const atlas=fishAtlas(root,site,english);
  const bay=$('.angling-bay'),survey=$('#fish-survey');

  calm.checked=reduced;
  let stamp,frame,old,visible=true;
  function render(force){
    const {phase,elapsed,reason,reach,fish,load,pull,cm,released}=game.state();
    const still=reduced||calm.checked;
    const reeled=phase==='reeling',caught=phase==='caught',bite=phase==='bite';
    if(!force && old===phase && (still || !['casting','waiting','bite','reeling'].includes(phase)))return;
    if(old!==phase||force){
      old=phase;
      const species=shoal[fish];
      const name=english?species.en:species.name;
      let info=tr('拋竿後看浮標，等它沉下去再提竿。','Cast and watch the float. Set the hook when it dips.');
      if(released)info=tr('魚已放回海中。可以再試一次。','The fish is back in the sea. Ready for another cast.');
      if(phase==='waiting'||phase==='casting')info=tr('浮標還在水面，先等一下。','The float is still up. Wait for a bite.');
      if(bite)info=tr('浮標下沉了！現在提竿。','The float dipped! Set the hook now.');
      if(reeled)info=tr('收線會增加 '+pull+' 點張力。超過 100 會斷線，放線能減少 48 點，但魚會游遠一點。',
        'Reeling adds '+pull+' tension. Above 100 the line snaps. Give slack to lower it by 48, but the fish gains distance.');
      if(phase==='lost')info=reason==='snap'?tr('魚線斷了。下一次先放線降低張力。','The line snapped. Give slack before the next pull.'):
        reason==='early'?tr('提早了，浮標還沒沉下去。','Too soon. Wait for the float to dip.'):tr('魚已游走。勾選不限提竿時間，就能慢慢來。','The fish got away. Choose No time limit to take your time.');
      bay.toggleAttribute('hidden',caught);
      survey.hidden=site.habitat!=='reef'||!['ready','lost'].includes(phase);
      if(caught){
        const first=atlas.record(species,cm,site.id);
        atlas.showCatch(species);
        info=(first?tr('圖鑑新紀錄！','New entry! '):'')+name+' · '+cm+' cm　'+species.tip[Number(english)];
      }else if(phase==='ready')atlas.showCatch(null);
      meter.hidden=slack.hidden=!reeled;
      if(reeled){
        meter.querySelector('span').textContent=tr('張力 '+load+' / 100　距離 '+(reach/10).toFixed(1)+' 公尺','Tension '+load+' / 100　'+(reach/10).toFixed(1)+' m left');
        meter.querySelector('meter').value=load;
        info=meter.querySelector('span').textContent+' · '+info;
      }
      act.textContent=caught?tr('放回海中','Release'):reeled?tr('收線','Reel in'):
        ['ready','lost'].includes(phase)?tr('拋竿','Cast'):tr('提竿','Set hook');
      act.classList.toggle('biting',bite);
      tip.textContent=info;
      $('#fish-count').textContent=tr('已放流 '+released+' 尾',released+' released');
      catchArt.style.color=species.colour;
      if(caught)tip.scrollIntoView({block:'nearest'});
    }
    const u=phase==='casting'&&!still?Math.min(1,elapsed/.65):['lost','ready'].includes(phase)?0:1;
    const roll=still?0:Math.sin(elapsed*3.4);
    const x=234+u*(reeled?reach*2.38+11:caught?52:249+roll*3);
    const y=(u?156:123)+(bite?33:0)-(caught?55:0)-Math.sin(u*Math.PI)*108+roll*2;
    const ty=42+(reeled?load*.49:0);
    rod.setAttribute('d','M81 160Q157 19 259 '+ty);
    line.setAttribute('d','M259 '+ty+'Q'+((x+259)/2)+' '+((ty+y)/2+22-load*.21)+' '+x+' '+(y-(caught?0:16)));
    float.setAttribute('transform','translate('+x+','+y+')');
    float.style.display=caught?'none':'';
    catchArt.style.display=caught||reeled?'':'none';
    catchArt.setAttribute('transform','translate('+(x+(caught?67:31))+','+(y+(caught?0:19))+') rotate('+(caught?10:roll*9)+') scale('+(caught?2.16:1)+')');
  }
  function handle(slacken){
    game.act(slacken);
    if(calm.checked)game.tick(0,true);
    render(true);
  }
  act.onclick=()=>handle(false);
  slack.onclick=()=>handle(true);
  root.onkeydown=e=>{
    if(e.repeat && [' ','Enter'].includes(e.key))e.preventDefault();
  };
  function loop(time){
    if(!visible)return;
    if(!document.hidden && !atlas.open){
      game.tick(stamp?(time-stamp)/1000:0,calm.checked);
      render(false);
    }
    stamp=time;frame=requestAnimationFrame(loop);
  }
  render(true);
  frame=requestAnimationFrame(loop);
  return ()=>{visible=false;atlas.dispose();cancelAnimationFrame(frame);root.onkeydown=null;};
}
