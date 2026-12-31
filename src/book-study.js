import {study,saveNote,noteTopics,setHistory} from './study-notes.js';
import {label as L} from './field-records.js';
import {english,t} from './language.js';
import {externalLink} from './ui.js';
import {rightsCases} from './rights-cases.js';

export function notebook(book,{initialTopic,topic,openObservatory,entryFor}){
  const panel=book.querySelector('[data-study-book]');
  panel.innerHTML=`<h3>${L('我的提問與筆記','My questions and notes')}</h3>
    <form class="stack-form">
      <label>${L('筆記主題','Notebook topic')} <select name="subject"></select></label>
      <label>${L('哪些事有證據？我還想知道什麼？','What is documented? What would I like to know?')}
        <textarea maxlength="800" rows="3" name="reflection" aria-describedby="study-privacy"></textarea></label>
      <p id="study-privacy" class="profile-note">${L('只存在這個瀏覽器，不會公開或匯出。共用裝置上的其他人可能看得到。','Saved in this browser only. Never posted or exported. Others on this device may see it.')}</p>
      <div class="action-row">
        <button type="submit" class="button primary" data-note-save>${L('儲存筆記','Save note')}</button>
        <button type="button" class="button secondary" data-note-delete>${L('刪除此篇','Delete note')}</button>
      </div>
      <p class="form-status" role="status"></p>
    </form>
    <h3>${L('最近閱讀','Recently read')}</h3>
    <label class="checkbox"><input type="checkbox" data-study-history> ${L('在此瀏覽器記住最近 30 份文件、人物介紹及世界展覽。取消勾選就會清除這些紀錄。','Remember up to 30 documents, profiles and exhibitions on this device. Uncheck to erase this history.')}</label>
    <div data-study-list></div>`;
  const get=s=>panel.querySelector(s),form=get('form');
  const {subject,reflection}=form.elements,status=get('[role=status]'),remove=get('[data-note-delete]');
  const toggle=get('[data-study-history]'),list=get('[data-study-list]');
  const failed=L('此瀏覽器未能儲存變更，請先複製筆記。','Could not save in this browser. Copy your notes first.');
  const erase=remove.textContent;
  let selected=noteTopics.includes(initialTopic)?initialTopic:noteTopics[0],original;
  function load(){
    const {notes}=study();
    subject.replaceChildren(...noteTopics.map(id=>new Option((id==='world'?L('世界人權觀測','World exhibitions'):topic(id))+
      (notes[id]?L('（有筆記）',' (note)'):''),id,false,id===selected)));
    reflection.value=original=notes[selected]??'';
    remove.disabled=!original;
    remove.textContent=erase;
  }
  load();
  subject.onchange=()=>{
    if(original!==reflection.value&&!confirm(L('尚未儲存，確定捨棄這次編輯？','Discard your unsaved changes?'))){
      subject.value=selected;
      return;
    }
    selected=subject.value;
    status.textContent='';
    load();
  };
  reflection.oninput=()=>{status.textContent='';remove.textContent=erase;};
  function save(value){
    if(!saveNote(selected,value)){status.textContent=failed;return;}
    load();
    status.textContent=value?L('已存在此瀏覽器。','Saved in this browser.'):L('已刪除此篇。','Note deleted.');
  }
  form.onsubmit=e=>{
    e.preventDefault();
    if(reflection.value.trim())save(reflection.value);
    else status.textContent=L('請先輸入筆記。','Write a note first.');
  };
  remove.onclick=()=>{
    if(remove.textContent===erase){remove.textContent=L('再次按下確認刪除','Press again to delete');return;}
    save('');
    reflection.focus();
  };
  function history(){
    const {recent,enabled}=study();
    toggle.checked=enabled;
    list.replaceChildren();
    if(!enabled)return;
    if(!recent.length){list.textContent=L('開啟一份文件，稍後可以回來接著讀。','Open a document to find it here later.');return;}
    for(const {type,id,key} of recent){
      const p=document.createElement('p'),button=document.createElement('button');
      button.type='button';
      button.className='plain';
      if(type==='case'){
        const item=rightsCases[id],copy=item[english?'en':'zh'];
        button.dataset.island=id;
        button.dataset.revisit='';
        button.textContent=copy.title;
        p.innerHTML=externalLink([copy.document,item.url]);
      }else if(type==='figure'){
        const {entry}=entryFor(id);
        if(!entry)continue;
        button.dataset.community='person';
        button.dataset.value=id;
        button.textContent=t(entry.name);
      }else{
        button.textContent=L('世界展覽','Exhibition')+' · '+id.toUpperCase();
        button.onclick=()=>openObservatory(id,key);
        import('./observatory-catalog.js').then(({catalog})=>catalog(english)).then(({items,archives})=>{
          const story=[...items,...archives].find(s=>s.id===id&&s.key===key);
          if(story)button.textContent=story.name+' · '+story.title;
        }).catch(()=>{});
      }
      p.prepend(button);
      list.append(p);
    }
  }
  toggle.onchange=()=>{
    const ok=setHistory(toggle.checked);
    history();
    status.textContent=ok?'':failed;
  };
  history();
  if(initialTopic)reflection.focus();
}
