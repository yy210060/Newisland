// All islands share the northern-hemisphere meteorological seasons. Taiwan
// observes UTC+8 year-round, independent of the visitor's local time zone.
const offset = 8 * 3600000;
const seasons = ['spring','summer','autumn','winter'];
export function taiwanSeason(date = new Date()) {
  const month = new Date(+date + offset).getUTCMonth() + 1;
  return seasons[Math.floor((month + 9) % 12 / 3)];
}

// Uniform order is spring, summer, autumn, winter. A running session can
// cross a season boundary without moving any trees or rebuilding the land.
export const landSeason = { value: new Float32Array(4) };
let lastDay;
export function updateLandSeason(now = Date.now()) {
  const day = Math.floor((+now + offset) / 86400000);
  if (day === lastDay) return;
  lastDay = day;
  const current = taiwanSeason(now);
  landSeason.value.fill(0);
  landSeason.value[seasons.indexOf(current)] = 1;
}
updateLandSeason();
