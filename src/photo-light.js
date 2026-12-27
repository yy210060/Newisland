// Use the local sunrise/sunset when known. Never pass a stale isDay flag into
// a simulated hour, or the supplied forecast could turn a night photo sunny.
export function exposure(now,forecast,time,sky) {
  const day = new Date(now + 8*3600000).toISOString().slice(0,10);
  const base = Date.parse(day+'T00:00:00+08:00');
  const eventTime = (clock,fallback) => {
    const match = clock?.startsWith(day) && /T(\d\d):(\d\d)/.exec(clock);
    return match ? Number(match[1])*60 + Number(match[2]) : fallback;
  };
  const times = {dawn:eventTime(forecast?.sunrise,365)+12, noon:720,
    dusk:eventTime(forecast?.sunset,1080)-12, night:1260};
  const presets = {
    clear:{cloud:3, code:0, rain:0}, cloud:{cloud:88, code:3, rain:0},
    rain:{cloud:100, code:63, rain:3}, fog:{cloud:64, code:45, rain:0}
  };
  const data = {...forecast,...presets[sky]};
  if(time!=='auto')delete data.isDay;
  return {data, timestamp:time==='auto' ? now : base+times[time]*60000};
}
