const schedules = {
  police: [
    [0, 'desk', '值班與失物登記'],
    [12_000, 'patrol', '沿公共安全島巡邏'],
    [34_000, 'respond', '前往處理失物'],
    [43_000, 'assist', '確認特徵並協助領回物品'],
    [57_000, 'return', '回到警察局']
  ],
  fire: [
    [0, 'standby', '檢查裝備與待命'],
    [18_000, 'outbound', '消防車出庫前往演練區'],
    [30_000, 'drill', '模擬演練，確認現場並回報'],
    [48_000, 'return', '消防車返隊並入庫']
  ]
};
const cycles = { police: 70_000, fire: 79_000 };
const offsets = { police: 7_000, fire: 11_000 };
export const civicServices = Object.keys(schedules);

export function serviceState(id, epoch, now) {
  const schedule = schedules[id];
  if (!schedule) return null;
  const total = cycles[id];
  const elapsed = Math.max(0, now - epoch) + offsets[id];
  const time = elapsed % total;
  const index = schedule.findLastIndex(([start]) => start <= time);
  const [start, phase, label] = schedule[index];
  const end = schedule[index + 1]?.[0] ?? total;
  return { id, phase, label, startsAt: now - time + start, endsAt: now - time + end, step: Math.floor(elapsed / total) };
}
