// Static labels for facility dialogs. Keep game engines and scene imports
// out of the map's initial bundle, even on devices that never play.
const venues={
  school:['football','track','volleyball','badminton'],
  court:['basketball','angling-court'],
  beach:['surf','swim','shells','angling-beach'],
  park:['frisbee','yoga','skate','angling-park'],
  harbor:['angling'],'village-store':['angling-village'],'naha-airport':['angling-offshore'],
  wheel:['wheel'],cinema:['cinema'],lookout:['lookout']
};
const names={
  football:['踢足球','Football'],track:['跑接力','Relay'],volleyball:['打排球','Volleyball'],
  badminton:['打羽球','Badminton'],basketball:['打籃球','Basketball'],swim:['游泳','Swim'],
  surf:['衝浪','Surf'],shells:['淨灘','Beach cleanup'],frisbee:['飛盤','Flying disc'],
  skate:['滑板','Skateboard'],yoga:['伸展','Yoga'],angling:['岸邊釣魚','Go fishing'],
  wheel:['搭摩天輪','Ride'],cinema:['看電影','Watch a film'],lookout:['用望遠鏡','Use binoculars']
};

export function sportsActions(place,en){
  const entries=venues[place];
  if(!Array.isArray(entries))return '';
  const buttons=entries.map((id,i)=>{
    const name=names[id.split('-')[0]][en?1:0];
    return `<button type="button" class="button ${i?'secondary':'primary'}" data-sports="${id}">${name}</button>`;
  });
  return `<div class="action-row" role="group" aria-label="${en?'Activities':'立即體驗'}">${buttons.join('')}</div>`;
}
