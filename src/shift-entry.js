export function shiftEntry(english,wage){
  return `<details class="shift-choice" translate="no" data-shift="${wage??''}">
    <summary>${english?'One shift, one evening · Try a budget':'一班薪水能做什麼？生活試算'}</summary>
    <div data-shift-body></div>
  </details>`;
}

export async function mountShift(entry,english){
  const host=entry.querySelector('[data-shift-body]');
  if(!entry.open||host.firstChild)return;
  host.textContent=english?'Loading…':'載入試算中…';
  try{
    const {openBudget}=await import('./shift-ui.js');
    if(host.isConnected)openBudget(host,english,Number(entry.dataset.shift));
  }catch{
    const a=document.createElement('a');
    a.href='/text.html'+(english?'?lang=en':'')+'#text-labor';
    a.textContent=english?'Read the worked example':'閱讀純文字試算範例';
    host.replaceChildren(a);
  }
}
