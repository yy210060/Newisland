// Only the English edition loads the dictionaries and observes new UI text.
// An explicit share link takes precedence over a remembered preference.
const storageKey='atlas-language';
function selectedLanguage() {
  if(typeof window==='undefined') return 'zh-TW';
  const requested=new URLSearchParams(window.location.search).get('lang');
  if(requested==='en' || requested==='zh-TW'){
    try{window.localStorage.setItem(storageKey,requested);}catch{}
    return requested;
  }
  try{return window.localStorage.getItem(storageKey);}catch{return 'zh-TW';}
}
export const english=selectedLanguage()==='en';
let translate=text=>text;
export function t(text){return translate(text);}
if(english){
  const [{default:ui},{default:education},{makeTranslator},{translatePage}]=await Promise.all([
    import('./english-ui.json'),import('./english-education.json'),
    import('./translator.js'),import('./language-dom.js')
  ]);
  translate=makeTranslator({...ui,...education});
  translatePage(t);
}

if(typeof document!=='undefined'){
  const switches=document.querySelectorAll('a[data-language]');
  const target=english?'zh-TW':'en';
  const refresh=()=>{
    const url=new URL(window.location.href);
    url.searchParams.set('lang',target);
    for(const link of switches){
      link.href=url.href;
      link.lang=link.hreflang=link.dataset.language=target;
      link.textContent=english?'繁體中文':'English';
    }
  };
  refresh();
  window.addEventListener('hashchange',refresh);
  // The lesson editor may change the hash via replaceState.
  for(const link of switches)link.addEventListener('click',refresh);
  if(english){
    for(const link of document.querySelectorAll('.brand,#skip-text,.return-home,.site-footer a[href^="/art/"],.text-header a[href="/#map"]')){
      const url=new URL(link.href);
      url.searchParams.set('lang','en');
      link.href=url.href;
    }
  }
}
