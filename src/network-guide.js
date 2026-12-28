import {stations} from './rail-data.js';
import {westNames,calls} from './west-bay-service.js';
import {shuttleTimes} from './travel-schedule.js';
import {duckLeg} from './duck-schedule.js';
import {t, english} from './language.js';
import {escapeHtml as esc} from './ui.js';

const rail=stations.map(s=>s.name);
const [campus,plaza,terminal,airport,shop,mall,home]=['東吳人權學程','想法廣場','遷徙共融候機室','潮港航空站','海陶工坊','台北 101 商場','晨光住宅大樓'];
const copy=(zh,en)=>english?en:zh;
export const corridors=[
  ['R',rail,'人權海岸線','#14665d'],['B1',westNames,copy('西岸生活線','West Coast Line'),'#964009'],
  ['F',[terminal,airport],copy('航班','Flight'),'#2c5598'],['B2',[airport,shop],copy('潮港接駁車','Tideport shuttle'),'#574190'],
  ['D',[campus,plaza],'黃色小鴨船','#86620b'],['M1',[home,mall],copy('機車大橋','Scooter bridge'),'#814463']
];
export const networkStops=[...new Set(corridors.flatMap(([,stops])=>stops))];
const edges=new Map(networkStops.map(name=>[name,[]]));
function connect(a,b,route,seconds,back=seconds){
  edges.get(a).push({from:a,to:b,route,seconds});
  if(back!==false)edges.get(b).push({from:b,to:a,route,seconds:back});
}
stations.forEach((s,i)=>connect(s.name,rail[(i+1)%rail.length],'R',s.travel,false));
for(let i=0;i<3;i++){
  const out=calls[i+1].arrive-calls[i].leave;
  connect(westNames[i],westNames[i+1],'B1',out);
}
connect(terminal,airport,'F',90);
connect(airport,shop,'B2',shuttleTimes.shop-shuttleTimes.board,shuttleTimes.airport-shuttleTimes.leaveShop);
connect(campus,plaza,'D',duckLeg);
connect(home,mall,'M1');
for(const [a,b] of [[westNames[1],'童年站'],[terminal,'港灣站'],[mall,'自由廣場站'],[home,'安居站'],[campus,'正義庭站']])connect(a,b,'walk');

// Track the simplest path by stop count. Do not treat the single-direction
// train as bidirectional or promise an arrival time for a walk or a queue.
export function networkRoute(from,to){
  const seen=new Set([from]),queue=[{at:from,steps:[]}];
  for(const {at,steps} of queue){
    if(at===to)return steps;
    for(const edge of edges.get(at)??[]){
      if(seen.has(edge.to))continue;
      seen.add(edge.to);
      queue.push({at:edge.to,steps:[...steps,edge]});
    }
  }
  return [];
}
const lineName=code=>code==='walk'?copy('步行','Walk'):code+' '+t(corridors.find(([key])=>key===code)[2]);
export function networkGuide(){
  const choice=selected=>networkStops.map((name,i)=>`<option value="${i}" ${name===selected?'selected':''}>${esc(t(name))}</option>`).join('');
  return `<div class="trip-choices" translate="no">
    <label>${copy('起點','From')}<select id="network-from">${choice(westNames[0])}</select></label>
    <label>${copy('終點','To')}<select id="network-to">${choice('平等花園站')}</select></label></div>
    <div id="network-result" translate="no" role="status" aria-atomic="true"></div>
    <p class="profile-note" translate="no">${copy('秒數為遊戲行駛時間，另計等候、停站及步行。路線圖由左至右排列，鐵路為單向環線。','Times are in-game travel seconds, excluding waiting, stops and walks. The coastal railway runs in one direction, in the order shown.')}</p>
    <div class="network-lines" translate="no">${corridors.map(([key,names,,color])=>`<section style="--route:${color}"><h3>${esc(lineName(key))}</h3><ol>${names.map(n=>`<li>${esc(t(n))}</li>`).join('')}</ol></section>`).join('')}</div>`;
}
export function bindNetwork(root){
  const [a,b]=root.querySelectorAll('.trip-choices select');
  const update=()=>{
    const steps=networkRoute(networkStops[a.value],networkStops[b.value]);
    const result=root.querySelector('#network-result');
    if(!steps.length){ result.textContent=copy('請選擇不同的起點與終點。','Choose two different stops.'); return; }
    result.innerHTML='<ol>'+steps.map(s=>{
      const bridge=s.route==='walk' && [s.from,s.to].includes('童年站');
      const note=bridge?copy(' · 雙電梯與跨軌廊橋',' · Two elevators and the covered bridge'):'';
      return `<li><strong>${esc(lineName(s.route))}</strong>　${esc(t(s.from))} → ${esc(t(s.to))}${s.seconds?' · '+s.seconds+copy(' 秒',' s'):note}</li>`;
    }).join('')+'</ol>';
  };
  for(const control of [a,b])control.addEventListener('change',update);
  update();
}
