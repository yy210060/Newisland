// All islands share the northern-hemisphere meteorological seasons. Taiwan
// observes UTC+8 year-round, independent of the visitor's local time zone.
const offset = 8 * 3600000;
const seasons = ['spring','summer','autumn','winter'];
export function taiwanSeason(date = new Date()) {
  const month = new Date(+date + offset).getUTCMonth() + 1;
  return seasons[Math.floor((month + 9) % 12 / 3)];
}

// A photo may borrow another season, but not its date or timetable.
export function viewingSeason(now,choice){
  return seasons.includes(choice)?choice:taiwanSeason(now);
}

// Uniform order is spring, summer, autumn, winter. A running session can
// cross a season boundary without moving any trees or rebuilding the land.
export const landSeason = { value: new Float32Array(4) };
export function updateLandSeason(now=Date.now(),choice) {
  const current=viewingSeason(now,choice);
  const index=seasons.indexOf(current);
  if(landSeason.value[index]!==1){
    landSeason.value.fill(0);
    landSeason.value[index]=1;
  }
  return current;
}
updateLandSeason();
