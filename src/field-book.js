import {notebook} from './book-study.js';
import {t,english} from './language.js';
import {escapeHtml as esc} from './ui.js';
import {records,clearNotes,label as L,readAlbum,removePrint} from './field-records.js';
import './field-book.css';

const title=L('人權探索手冊','Human rights notebook');
const section=(name,content)=>'<section><h3>'+name+'</h3>'+content+'</section>';
const empty=tip=>'<p class="profile-note">'+tip+'</p>';
const chips=html=>'<div class="field-links">'+html+'</div>';
function printBook(book){
  const page=book.cloneNode(true);
  for(const item of page.querySelectorAll('[data-private],[data-skip-print]'))item.remove();
  for(const button of page.querySelectorAll('button')){
    const span=document.createElement('span');
    span.textContent=button.textContent;
    button.replaceWith(span);
  }
  const markup='<!doctype html><html lang="'+(english?'en':'zh-Hant-TW')+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+title+'</title>'+
    '<style>body{font:17px/1.65 system-ui;background:#fffdf7;color:#103945;max-width:54rem;margin:3rem auto;padding:0 5%}h1,h2{font-family:serif}h2{border-top:1px solid #9ab7b1;padding-top:1em}span{margin-right:1em}figure{display:inline-block;width:44%;margin:1%}img{max-width:100%}section,figure{break-inside:avoid}a{color:#175a66}</style><h1>'+title+'</h1>'+
    page.innerHTML.replaceAll('<h3>','<h2>').replaceAll('</h3>','</h2>')+'</html>';
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([markup],{type:'text/html;charset=utf-8'}));
  link.download='Soochow-'+new Date().toISOString().slice(0,10)+'.html';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),60000);
}
export function openBook(options){
  const {dialog,visited,saved,mine,route,topic,entryFor}=options;
  const {pins,stops,reading}=records();
  function row(id){
    const {entry,kind}=entryFor(id);
    if(!entry)return '';
    return '<button type="button" data-community="'+kind+'" data-value="'+esc(id)+'">'+esc(t(entry.name))+'</button>';
  }
  const island=id=>'<button type="button" data-island="'+esc(id)+'">'+esc(topic(id))+'</button>';
  const trail=route.map(id=>esc(topic(id))).join(' → ');
  const photos=L('照片','Photos');
  const people=mine.map(person=>'<button type="button" data-community="journal" data-value="'+esc(person.id)+'">'+esc(person.name)+'</button>').join('');
  dialog(title,`<div id="field-book" translate="no">
    <p class="profile-note" data-skip-print>${L('這本手冊只存在此瀏覽器。照片保留最近 12 張預覽，原圖另存於下載位置。','Stored in this browser only. The latest 12 previews stay here. Full images are downloaded separately.')}</p>
    <section data-private data-study-book></section>
    ${section(L('我的路線','My route'),(trail?'<p>'+trail+'</p>':'')+'<button type="button" data-action="lesson" data-skip-print class="button secondary">'+L('編排課堂路線','Plan a route')+'</button>')}
    ${section(L('去過的地方','Places visited'),stops.length?chips(stops.map(row).join('')):empty(L('選擇「去現場看看」或進入室內即可留下紀錄。','Visit a place or step inside to record a stop.')))}
    ${section(L('建築與人物書籤','Buildings and people'),pins.length?chips(pins.map(row).join('')):empty(L('在設施或人物介紹按「收進手冊」。','Choose Bookmark in a place or profile.')))}
    ${section(L('讀過的議題','Topics opened'),visited.size?chips([...visited].map(island).join('')):empty(L('從議題索引開始閱讀。','Open a topic in the index to start.')))}
    ${saved.size?section(L('收藏的議題','Saved topics'),chips([...saved].map(island).join(''))):''}
    ${section(L('開啟過的新聞原文','News links opened'),reading.length?reading.map(item=>'<p><a rel="noopener noreferrer" target="_blank" href="'+esc(item.url)+'">'+esc(item.title)+'</a><br>'+esc(item.publisher)+' · '+esc(item.published)+'</p>').join(''):empty(L('在新聞選讀開啟原文後，連結會保留在這裡。','Open an original article from Weekly news to keep its link.')))}
    ${section(photos,'<div class="field-photos" role="status" aria-busy="true"></div>')}
    <div data-private>${section(L('認領居民的生活手記','My residents’ journals'),people?chips(people):empty(L('認領居民後可從這裡查看生活紀錄。','Claim a resident to view their journal here.')))}</div>
    <div class="action-row" data-skip-print>
      <button class="button primary" type="button" data-book-print disabled>${L('下載紀念冊','Download keepsake')}</button>
      <button class="button secondary" type="button" data-book-clear>${L('清除地點、書籤和新聞','Clear places, bookmarks and news')}</button>
    </div>
    <p data-skip-print class="profile-note">${L('匯出為可離線閱讀的 HTML，含照片與路線，不含居民生活手記。','An offline HTML file with photos and routes. Private resident journals are excluded.')}</p>
  </div>`,true);
  const book=document.getElementById('field-book');
  notebook(book,options);
  const exportButton=book.querySelector('[data-book-print]');
  const gallery=book.querySelector('.field-photos');
  function none(){gallery.textContent=L('拍下第一張風景，照片會出現在這裡。','Take a photo to start your album.');}
  readAlbum().then(images=>{
    if(!book.isConnected)return;
    for(const item of images.reverse()){
      if(!Number.isSafeInteger(item.id)||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(item.src))continue;
      const name=esc(t(item.where))+' · '+new Date(item.date).toLocaleDateString(english?'en-GB':'zh-TW');
      gallery.insertAdjacentHTML('beforeend','<figure><img src="'+item.src+'" alt="'+name+'"><figcaption>'+name+'</figcaption><button type="button" data-skip-print data-remove="'+item.id+'" aria-label="'+L('刪除','Delete')+' '+name+'">'+L('刪除','Delete')+'</button></figure>');
    }
    if(!gallery.childElementCount)none();
  }).catch(()=>{gallery.textContent=L('此瀏覽器無法讀取相簿，仍可直接下載照片。','Album storage unavailable. Direct downloads still work.');})
  .finally(()=>{gallery.removeAttribute('aria-busy');exportButton.disabled=false;});
  exportButton.onclick=()=>printBook(book);
  gallery.addEventListener('click',async e=>{
    const button=e.target.closest('[data-remove]');
    if(!button)return;
    try{
      await removePrint(+button.dataset.remove);
      button.closest('figure').remove();
      if(!gallery.childElementCount)none();
      (gallery.querySelector('button')??exportButton).focus();
    }catch{button.textContent=L('重試','Retry');}
  });
  book.querySelector('[data-book-clear]').onclick=e=>{
    if(!e.target.hasAttribute('data-confirm')){
      e.target.dataset.confirm='';
      e.target.textContent=L('再按一次確認清除','Press again to confirm');
      return;
    }
    clearNotes();
    openBook(options);
  };
}
