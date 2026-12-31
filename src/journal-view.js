import { ridgePlaces } from './ridge-catalog.js';
import { residentsById } from './citizens.js';
import { placesById } from './places.js';
import { products } from './life-data.js';
import { modeLabels } from './trips.js';
import { escapeHtml as esc } from './ui.js';

const activities = {
  excursion:'與鄰居出遊', work:'工作時段', shop:'到店購物', hobby:'休閒活動', friend:'與好友碰面',
  visit:'到家拜訪', ride:'搭乘交通工具', trip:'外出走訪'
};

// The journal is a window on observed events, not an extrapolation from the
// timetable. Count IDs before translating labels or resolving public aliases.
export function journalMarkup(events, residentName, formatter, t) {
  const note = '<p class="profile-note">' + t('只記錄這台裝置觀察到的模擬生活。統計以此瀏覽器保留的最近 48 筆為限，不會上傳。若停用瀏覽器儲存功能，手記只保留到本頁關閉或重新整理。') + '</p>';
  if (!events.length) return note + '<p>' + t('目前沒有手記。可以跟著居民走，等他們開始新活動後再來看看。') + '</p>';
  const visits = new Map(), rides = new Map(), encounters = new Map(), guests = new Map();
  const count = (map,id) => map.set(id,(map.get(id) ?? 0) + 1);
  const placeName = id => t(placesById.get(id).name);
  const friendName = id => residentName(residentsById.get(id));
  const rideName = id => t(modeLabels[id]);
  for (const e of events) {
    if (['shop','work','hobby','trip'].includes(e.kind) && placesById.has(e.place)) count(visits,e.place);
    if (e.kind === 'visit' && residentsById.has(e.friend)) count(guests,e.friend);
    if (e.kind === 'ride' && Object.hasOwn(modeLabels,e.mode)) count(rides,e.mode);
    if ((e.kind === 'friend' || e.kind === 'excursion') && residentsById.has(e.friend)) count(encounters,e.friend);
  }
  const times = n => esc(t(n + ' 次'));
  const row = (name,n) => '<div><dt><bdi>' + esc(name) + '</bdi></dt><dd>' + times(n) + '</dd></div>';
  const ranking = (title,map,label,limit) => {
    const rows = [...map].sort((a,b)=>b[1]-a[1]).slice(0,limit).map(([id,n])=>row(label(id),n));
    return rows.length ? '<h3>' + t(title) + '</h3><dl>' + rows.join('') + '</dl>' : '';
  };
  const entries = events.slice(0,8).map(e=>{
    const parts = e.kind==='ride' && Object.hasOwn(modeLabels,e.mode) ? [] : [t(e.kind==='excursion' && e.solo?'山城小旅行':activities[e.kind])];
    if (e.kind==='excursion' && Object.hasOwn(ridgePlaces,e.site)) parts.push(t(ridgePlaces[e.site][e.stop??0]));
    if (placesById.has(e.place)) parts.push(placeName(e.place));
    if (Object.hasOwn(modeLabels,e.mode)) parts.push(rideName(e.mode));
    if (residentsById.has(e.friend)) parts.push(friendName(e.friend));
    if (Number.isInteger(e.product) && products[e.product]) parts.push(t(products[e.product].name));
    if (e.festival) parts.push(t(e.festival));
    const date = new Date(e.at);
    const text = parts.map(part=>'<bdi>'+esc(part)+'</bdi>').join(' · ');
    return `<li><time datetime="${date.toISOString()}">${esc(formatter.format(date))}</time>${text}</li>`;
  });
  return `${note}<div class="journal-view" translate="no">
    ${ranking('常去的地方（前 3 名）',visits,placeName,3)}
    ${ranking('通勤與交通',rides,rideName)}
    ${ranking(activities.friend,encounters,friendName)}
    ${ranking(activities.visit,guests,friendName)}
    <h3>${t('最近活動（台北時間）')}</h3><ol>${entries.join('')}</ol>
  </div>`;
}
