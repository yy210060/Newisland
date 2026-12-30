import {residentsById} from './citizens.js';

// The cutaway has its own coordinates. Outside, all residents keep their original addresses.
export const suiteSize = [10.4, 5.65];
export const bedX = -1.95;
export const roomDirection = person => person.roomDesign || person.room % 2 ? 1 : -1;

const displays = {
  park: '野餐籃', school: '彩色筆筒', beach: '帆船模型', garden: '精裝書',
  market: '夜市餐車模型', airport: '客機模型', lookout: '山景盆栽', court: '籃球',
  hospital: '急救箱', harbor: '漁船模型', wheel: '摩天輪模型', fire: '消防車模型',
  'village-hall': '精裝書', 'village-garden': '香草盆栽', 'village-store': '陶製茶具',
  'village-workshop': '自行車模型'
};
export function homeItem(person) {
  return person.interest === '游泳' ? '游泳圈' : displays[person.hobby];
}

export function positionInSuite(state, now, view, point, travel = Math.min(7000, (state.endsAt - state.startsAt) * .30)) {
  if(view.suite?.position)return view.suite.position(state,now,view,point,travel);
  view.activity = homeActivity(state,now);
  if (view.activity) {
    const {action,x,z} = view.activity;
    point.set(view.x + x*roomDirection(view.occupant),view.y+(action === 'sleep' ? .18 : 0),view.z+z);
    return true;
  }
  let t;
  switch (state.phase) {
    case 'sleep': t = 1; break;
    case 'commute-work': t = 1 - (now - state.startsAt) / travel; break;
    case 'commute-home': t = 1 - (state.endsAt - now) / travel; break;
    case 'duck-outing': t = 1 - (state.outing?.until - now) / 6300; break;
    case 'okinawa': {
      const elapsed = now - state.tripStart;
      t = elapsed < 8000 ? 1 - elapsed / 8000 : (elapsed - 465000) / 7000;
      break;
    }
    default: return false;
  }
  if (!(t >= 0 && t <= 1)) return false;
  if (state.phase==='commute-home' || state.phase==='duck-outing' || state.phase==='okinawa' && now-state.tripStart>8000) {
    point.set(view.x,view.y,view.z+2.68-2.47*t);
    return true;
  }
  // Walk through the central aisle, then across the foot of the bed.
  const distance = t * (2.47 - bedX + .59);
  const x = Math.max(bedX, Math.min(0, 2.47 - distance));
  const z = Math.max(.21, 2.68 - distance) - Math.max(0, distance - 2.47 + bedX);
  point.set(view.x + x * roomDirection(view.occupant), view.y + (state.phase === 'sleep' ? .18 : 0), view.z + z);
  return true;
}

const styles = [
  { name:'和風', wood:'#ad754f', wall:'#efe0bb', floor:'#ceba86', trim:'#5e4132' },
  { name:'北歐', wood:'#d4af80', wall:'#e1ece9', floor:'#dac4a4', trim:'#8bada9' },
  { name:'工業', wood:'#956449', wall:'#b9b6b0', floor:'#948f89', trim:'#35434b' },
  { name:'自然木質', wood:'#c59362', wall:'#d3dfbf', floor:'#bd966f', trim:'#4e7959' }
];
export const homeStyle = person => styles[Number(person.id.slice(-2)) % styles.length];
export const homeLabels = { meal:'用餐', read:'在沙發閱讀', collect:'整理展示櫃', plant:'照顧盆栽', computer:'使用電腦', walk:'在家走動', sleep:'就寢', change:'換上居家服' };

// Split an existing stay locally. Neither the work shift nor the ledger clock changes.
export function homeActivity(state, now) {
  if (!state || state.phase !== 'sleep' || !Number.isFinite(state.startsAt) || now >= state.endsAt) return null;
  const duration = state.endsAt - state.startsAt;
  let elapsed = now - state.startsAt;
  const count = duration >= 56000 ? 3 : duration >= 34000 ? 2 : 1;
  const span = (duration * .68 - 1200) / count;
  const index = Number(state.id.slice(-2));
  if (elapsed < 0) return null;
  if (elapsed < 1200) return { action:'change', x:0, z:.21 };
  elapsed -= 1200;
  const slot = Math.floor(elapsed / span);
  if (slot >= count) {
    const t = (elapsed - count * span) / 3000;
    if (t >= 1) return { action:'sleep', x:bedX, z:-.38 };
    return { action:'walk', ...along([[0,.21],[bedX,.21],[bedX,-.38]], t) };
  }
  const action = ['meal','read','collect'][(slot + (count===3 ? 0 : Math.floor(state.startsAt/480000)+index)) % 3];
  const side = index % 4 < 2;
  const path = action === 'meal' ? [[0,.21],[0,2.38],[1.71,2.38]] :
    action === 'collect' ? [[0,.21],[0,-1.56],[.32,-1.56]] :
    side ? [[0,.21],[-2.68,.21],[-2.68,1.34]] :
      [[0,.21],[0,1.94],[-1.51,1.94]];
  const phase = elapsed / span - slot;
  const edge=Math.min(phase,1-phase);
  // The existing desk has a monitor or a planter depending on the job.
  // Approach its chair laterally, leaving the central aisle and bed clear.
  if(action==='collect' && span>=14000){
    const person=residentsById.get(state.id);
    const site=person?.job.at;
    const work=['market','village-store','village-garden'].includes(site)?'plant':
      ['campus','office','hospital','tower','village-hall'].includes(site)?'computer':null;
    if(work && !person.usesWheelchair){
      if(edge<.24)return {action:'walk',...along(path,edge/.24)};
      const gesture=.5+.5*Math.sin(elapsed*.006);
      if(edge<.316)return {action:'collect',x:.32,z:-1.56,angle:Math.PI,sit:0,gesture};
      if(edge<.422)return {action:'walk',...along([[.32,-1.56],[2.21,-1.48]],(edge-.316)/.106)};
      return {action:work,x:2.21,z:-1.48,angle:Math.PI,gesture,sit:Math.min(1,(edge-.422)*span/510)};
    }
  }
  const t=edge/.31;
  if (t < 1) return { action:'walk', ...along(path,t) };
  const [x,z] = path.at(-1);
  return { action, x, z,
    ...(action==='meal'?{mealTime:(phase-.37)*span*.001,mealSpan:.26*span*.001}:{}),
    angle: action==='read' && side ? Math.PI/2 : Math.PI,
    sit:Math.min(1,(t-1)*5), gesture:Math.sin((elapsed-slot*span)*.003)*.5+.5 };
}

function along(path,t) {
  const lengths = path.slice(1).map(([x,z],i)=>Math.hypot(x-path[i][0],z-path[i][1]));
  let remaining = Math.max(0,t)*lengths.reduce((a,b)=>a+b,0);
  for (const [i,length] of lengths.entries()) {
    if (remaining<=length || i===lengths.length-1) {
      const [x,z] = path[i];
      return {x:x+(path[i+1][0]-x)*remaining/length,z:z+(path[i+1][1]-z)*remaining/length};
    }
    remaining-=length;
  }
}
