// The cutaway has its own coordinates. Outside, all residents keep their original addresses.
export const suiteSize = [6.8, 5.65];
export const bedX = -1.95;
export const roomDirection = person => person.room % 2 ? 1 : -1;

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

export function positionInSuite(state, now, view, point) {
  const travel = Math.min(7000, (state.endsAt - state.startsAt) * .30);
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
  // Walk through the central aisle, then across the foot of the bed.
  const distance = t * (2.47 - bedX + .59);
  const x = Math.max(bedX, Math.min(0, 2.47 - distance));
  const z = Math.max(.21, 2.68 - distance) - Math.max(0, distance - 2.47 + bedX);
  point.set(view.x + x * roomDirection(view.occupant), view.y + (state.phase === 'sleep' ? .18 : 0), view.z + z);
  return true;
}
