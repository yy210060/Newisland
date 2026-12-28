const schedules = {
  hospital: [
    [0, 'arrive', '救護車進入醫院東側接送區'],
    [11_000, 'unload', '醫護人員接應，移動擔架床'],
    [26_000, 'handoff', '確認交接，檢查擔架床'],
    [39_000, 'reset', '推回擔架床，關閉車門'],
    [55_000, 'return', '救護車回到待命位置']
  ],
  police: [
    [0, 'desk', '值班與失物登記'],
    [12_000, 'patrol', '沿公共安全島巡邏'],
    [34_000, 'respond', '前往處理失物'],
    [43_000, 'assist', '核對失物並登記特徵'],
    [57_000, 'return', '帶回警察局保管']
  ],
  fire: [
    [0, 'standby', '檢查裝備與待命'],
    [18_000, 'outbound', '消防車出庫前往演練區'],
    [30_000, 'drill', '模擬演練，確認現場並回報'],
    [48_000, 'return', '消防車返隊並入庫']
  ]
};
const cycles = { hospital: 84_000, police: 70_000, fire: 79_000 };
const offsets = { hospital: 15_000, police: 7_000, fire: 11_000 };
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
  return { id, phase, label, offset:start/1000, startsAt: now - time + start, endsAt: now - time + end, step: Math.floor(elapsed / total) };
}
