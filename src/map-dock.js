import { $ } from './ui.js';

export function setupMapDock() {
  const panel = $('#tool-panel');
  const collapse = $('#collapse-tools');
  collapse.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    collapse.setAttribute('aria-expanded', String(!panel.hidden));
    collapse.setAttribute('aria-label', panel.hidden ? '更多地圖工具' : '收合地圖工具');
    collapse.title = collapse.getAttribute('aria-label');
  });
}

// The desktop shortcuts also form the compact disclosure. Keep just one
// focus order and return to its trigger when the compact sheet closes.
export function setupExploreDock(map) {
  const button=$('#explore-map'),menu=$('#explore-menu'),tools=$('#collapse-tools');
  const open=()=>button.getAttribute('aria-expanded')==='true';
  function close(focus=false) {
    if(!open())return;
    button.setAttribute('aria-expanded','false');
    if(focus)button.focus({preventScroll:true});
  }
  button.addEventListener('click',()=>{
    if(open())return close();
    if(tools.getAttribute('aria-expanded')==='true')tools.click();
    if(!$('#index').hidden)$('#index [data-action="close-detail"]').click();
    button.setAttribute('aria-expanded','true');
  });
  document.addEventListener('pointerdown',e=>{
    if(!menu.contains(e.target)&&!button.contains(e.target))close();
  },true);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&open()){
      e.preventDefault();
      close(true);
    }
  });
  map.addEventListener('click',e=>{
    if(menu.contains(e.target))close(true);
    else if(!button.contains(e.target))close();
  },true);
  document.addEventListener('focusin',e=>{
    if(!button.contains(e.target)&&!menu.contains(e.target))close();
  });
  new ResizeObserver(()=>{if(!button.offsetWidth)close();}).observe(button);
}
