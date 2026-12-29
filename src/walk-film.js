// Original silent short. Each shot has a complete caption and can be
// inspected as a still. No video fetch, soundtrack or background timer.
const shots=[
  ['夕陽下，末班車駛近。候車的人靠著輪椅等在站牌旁。','At sunset the last bus arrives. A wheelchair user waits by the stop.'],
  ['車門打開了。路緣比車門低一階，輪椅還無法上車。','The door opens. The bus floor is a step above the kerb.'],
  ['司機放下斜坡板，讓出入口連到人行道。','The driver lowers a ramp to bridge the gap to the pavement.'],
  ['乘客沿斜坡上車，停在輪椅席。','The passenger rolls up the ramp into the wheelchair space.'],
  ['車門關上，兩個人一起向山城出發。','The doors close. Driver and passenger set off for the hills.']
];

export function screenFilm(body,english,reduced){
  const tr=(zh,en)=>english?en:zh;
  const stage=document.createElement('div');
  stage.className='film-stage';
  stage.innerHTML=`<svg viewBox="0 0 520 218" aria-hidden="true" focusable="false">
    <rect width="520" height="218" fill="#ffce97"/>
    <circle cx="401" cy="58" r="31" fill="#fff4c3"/>
    <path d="M0 67L83 31 158 89 213 59 360 99 506 44 520 67V202H0Z" fill="#a77976"/>
    <path d="M0 104L120 85 199 126 380 81 520 108V197H0Z" fill="#42696b"/>
    <path d="M0 183H520V218H0Z" fill="#2a434c"/>
    <path d="M0 171H174V191H0Z" fill="#f6d5b4"/>
    <path d="M44 68V174" stroke="#304255" stroke-width="7"/>
    <circle cx="44" cy="62" r="20" fill="#fef0db" stroke="#9d503b" stroke-width="6"/>
    <g data-bus>
      <rect x="160" y="47" width="296" height="129" rx="14" fill="#fff3da"/>
      <path d="M160 115H456V163H160Z" fill="#1b766a"/>
      <rect x="171" y="59" width="275" height="63" rx="6" fill="#193c4c"/>
      <path d="M256 61V120M324 61V120M390 61V120" stroke="#84ada6" stroke-width="5"/>
      <circle cx="419" cy="94" r="12" fill="#f5b676"/>
      <path d="M404 120Q416 89 431 120" fill="#89bbc5"/>
      <circle cx="281" cy="175" r="23" fill="#152e3b"/><circle cx="281" cy="175" r="11" fill="#a9bcbc"/>
      <circle cx="419" cy="175" r="23" fill="#152e3b"/><circle cx="419" cy="175" r="11" fill="#a9bcbc"/>
      <rect data-door x="166" y="66" width="80" height="88" fill="#213e4b"/>
      <path data-ramp d="M104 171L165 154H246" fill="none" stroke="#ffca52" stroke-width="7"/>
    </g>
    <g data-person>
      <circle cy="-16" r="15" fill="#183143" stroke="#fef8ce" stroke-width="4"/>
      <path d="M-12 -41L-5 -18H25L29 -6H35" fill="none" stroke="#1d3558" stroke-width="7"/>
      <circle cy="-54" r="10" fill="#f7b183"/>
      <path d="M-4 -42V-24H19" fill="none" stroke="#f47046" stroke-width="13" stroke-linejoin="round"/>
      <path d="M-4 -40L7 -30H18" fill="none" stroke="#fbe0c9" stroke-width="5"/>
    </g>
  </svg><p aria-live="polite"></p><div></div>`;
  body.append(stage);
  const controls=stage.lastElementChild;
  const part=name=>stage.querySelector('[data-'+name+']');
  let timer,index=0;
  function control(text,fn){
    const b=document.createElement('button');
    b.type='button';b.textContent=text;b.onclick=fn;controls.append(b);
    return b;
  }
  const prev=control(tr('上一幕','Previous'),()=>{pause();show(index-1);});
  const play=control('',()=>timer?pause():run());
  const next=control(tr('下一幕','Next'),()=>{pause();show(index+1);});
  function pause(){
    clearInterval(timer);timer=null;
    play.textContent=index===shots.length-1?tr('重播','Replay'):tr('播放','Play');
  }
  function show(i){
    index=i;
    stage.querySelector('p').textContent=(i+1)+' / '+shots.length+'　'+tr(...shots[i]);
    prev.disabled=i===0;next.disabled=i===shots.length-1;
    part('door').style.opacity=i===0||i===4?0:1;
    part('ramp').style.opacity=i===2||i===3?1:0;
    const offset=i===0?142:i===4?266:0;
    part('bus').style.transform='translateX('+offset+'px)';
    part('person').style.transform=i<3?'translate(84px,170px)':'translate('+(197+offset)+'px,150px)';
    if(!timer||next.disabled)pause();
  }
  function run(){
    if(next.disabled)show(0);
    play.textContent=tr('暫停','Pause');
    timer=setInterval(()=>show(index+1),3700);
  }
  if(!reduced)stage.classList.add('moving');
  show(0);
  if(!reduced)run();
  return pause;
}
