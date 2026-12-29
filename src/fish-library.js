import {species} from './fish-species.js';
import './fish-library.css';

// One card opens the same 3D specimen used at the fishing sites.
export function fishLibrary(root,english,journal,stars,seeModel,portraits){
  root.replaceChildren();
  root.translate=false;
  const intro=document.createElement('p');
  intro.className='fish-intro';
  const heading=document.createElement('strong'),score=document.createElement('span');
  heading.textContent=english?'From reefs to mountain streams':'從珊瑚礁到高山溪流';
  intro.append(heading,score);
  const grid=document.createElement('div');
  grid.className='fish-results';
  root.append(intro,grid);
  const cards=species.map(f=>{
    const card=document.createElement('button');
    card.type='button';
    card.className='fish-card';
    card.dataset.fish=f.id;
    card.onclick=()=>seeModel(f);
    const art=document.createElement('span');
    art.className='fish-sketch';
    if(portraits[f.id]){
      const image=new Image();
      image.alt='';
      image.src=portraits[f.id];
      art.append(image);
    }else art.textContent=f.scientific;
    const name=document.createElement('strong'),region=document.createElement('span');
    name.textContent=english?f.en:f.name;
    region.textContent=f.region[Number(english)];
    const stamp=document.createElement('span');
    stamp.className='fish-stamp';
    art.append(stamp);
    card.append(art,name,region);
    grid.append(card);
    return ()=>{
      const seen=!!journal.entry(f.id),saved=stars.stars.has(f.bookmark);
      stamp.hidden=!seen&&!saved;
      stamp.textContent=(seen?'✓':'')+(saved?'★':'');
      const state=[seen&&(english?'Recorded':'已收藏'),saved&&(english?'Bookmarked':'已加書籤')].filter(Boolean);
      card.setAttribute('aria-label',[name.textContent,region.textContent,...state].join(' · '));
    };
  });
  function refresh(){
    score.textContent=(english?'Recorded ':'已收藏 ')+journal.count+' / '+species.length;
    for(const update of cards)update();
  }
  refresh();
  return {refresh};
}
