import {goFishing} from './angling-view.js';
import {fishingSites} from './fishing-sites.js';
import {fishAtlas} from './fish-atlas.js';
import {fieldLesson,roomLesson} from './field-lessons.js';
import './field-activities.css';

// Native focus containment keeps movement keys off the street while a
// visitor reads or fishes. Keeping this inside the map also supports fullscreen.
export function fieldActivities(parent,english=false,interior=false,practice){
  const tr=(zh,en)=>english?en:zh;
  const panel=document.createElement('dialog');
  panel.className='walk-activity';
  panel.setAttribute('aria-labelledby','field-title');
  panel.innerHTML=`<header><div><small></small><h2 id="field-title"></h2></div>
    <button type="button" class="field-back">${interior?tr('返回室內','Back to room'):tr('返回漫遊','Back to walk')}</button></header><div class="field-body"></div>`;
  const body=panel.querySelector('.field-body'),title=panel.querySelector('h2');
  const close=panel.querySelector('.field-back');
  let cleanup;
  function clear(){
    cleanup?.();
    cleanup=null;
    panel.classList.remove('walk-dialogue');
    body.replaceChildren();
  }
  close.onclick=()=>panel.close();
  panel.addEventListener('close',()=>{if(!panel.open){clear();if(interior)panel.remove();}});
  panel.addEventListener('keydown',e=>e.stopPropagation());
  parent.append(panel);
  function start(hint,heading){
    clear();
    title.textContent=heading;
    panel.querySelector('small').textContent=hint;
  }
  function display(){
    if(!panel.open)panel.showModal();
    else close.focus({preventScroll:true});
    panel.scrollTop=body.scrollTop=0;
  }
  function talk({title,hint,render}){
    start(hint,title);
    panel.classList.add('walk-dialogue');
    const dispose=render(body);
    if(typeof dispose==='function')cleanup=dispose;
    display();
  }
  function study(id){
    const page=fieldLesson(id,english);
    if(!page)return;
    start(tr('人權研讀　／　情境練習','FIELD NOTES   /   CASE STUDY'),page.title);
    const add=(type,value,cls)=>{
      const element=document.createElement(type);
      if(cls)element.className=cls;
      element.textContent=value;
      body.append(element);
      return element;
    };
    add('p',page.concept,'field-concept');
    const source=add('a',page.source+' ↗','field-source');
    source.href=page.url;
    source.target='_blank';source.rel='noopener noreferrer';
    add('h3',page.question);
    const group=add('div','','field-answers');
    const explanation=add('p','','field-explanation');
    explanation.setAttribute('role','status');
    explanation.hidden=true;
    const again=add('button',tr('回到現場','Return to the scene'),'field-continue');
    const caseId={disability:'bus',access:'bus',education:'classroom',children:'classroom',
      soochow:'soochow',gender:'gender',migration:'migration',indigenous:'indigenous',expression:'expression',
      justice:'court',housing:'housing',labor:'labor',
      health:'hospital',privacy:'hospital',environment:'environment'}[id];
    if(caseId&&practice){
      const follow=add('button',tr('試試相關的生活抉擇','Try a related situation'),'field-continue');
      follow.type='button';follow.onclick=()=>practice(caseId);
    }
    again.type='button';again.hidden=true;again.onclick=()=>panel.close();
    page.choices.forEach(({text,why},index)=>{
      const button=document.createElement('button');
      button.type='button';
      button.textContent=String.fromCharCode(65+index)+'　'+text;
      button.setAttribute('aria-pressed','false');
      button.onclick=()=>{
        for(const b of group.children)b.setAttribute('aria-pressed',String(b===button));
        const correct=index===page.answer;
        explanation.hidden=false;
        explanation.dataset.correct=String(correct);
        explanation.textContent=(correct?tr('答對了。','Correct. '):tr('再想一想。','Try again. '))+why;
        again.hidden=!correct;
        explanation.scrollIntoView({block:'nearest'});
      };
      group.append(button);
    });
    display();
  }
  function fish(reduced,site=fishingSites[0]){
    start(tr('臺灣沿海　／　釣起再放流','COASTAL TAIWAN   /   CATCH AND RELEASE'),english?site.en:site.name);
    cleanup=goFishing(body,english,reduced,site);
    display();
  }
  function book(){
    start(tr('海岸觀察　／　個人收藏','COASTAL LIFE   /   MY RECORDS'),tr('臺灣魚類圖鑑','Taiwan fish guide'));
    const atlas=fishAtlas(body,null,english);
    cleanup=()=>atlas.dispose();
    display();
    atlas.browse();
  }
  function dispose(){
    if(panel.open)panel.close();
    clear();
    panel.remove();
  }
  return {study,fish,book,talk,dispose,get open(){return panel.open;}};
}


export function studyRoom(parent,roomId,english){
  const topic=roomLesson(roomId);
  if(topic)fieldActivities(parent,english,true).study(topic);
}
