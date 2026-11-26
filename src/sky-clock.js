const timeZone = 'Asia/Taipei';
const zone = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
const dateFormat = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));

function minutes(value, fallback, date) {
  if (typeof value !== 'string' || value.slice(0, 10) !== date) return fallback;
  const match = /T(\d\d):(\d\d)/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : fallback;
}

export function skyState(now, weather, manual = null) {
  const date = dateFormat.format(now);
  const [h, m, s] = zone.format(now).split(':').map(Number);
  const time = h * 60 + m + s / 60;
  const dawn = minutes(weather?.sunrise, 365, date);
  const dusk = minutes(weather?.sunset, 1080, date);
  const supplied = weather && !weather.sunrise && !weather.sunset && typeof weather.isDay === 'boolean' ? !weather.isDay : null;
  const naturalNight = time < dawn || time >= dusk;
  const night = manual ?? supplied ?? naturalNight;
  const twilight = manual === null ? clamp(1 - Math.min(Math.abs(time - dawn), Math.abs(time - dusk)) / 42) : 0;
  const phase = manual !== null && night !== naturalNight ? .52 : night ? clamp(((time - dusk + 1440) % 1440) / (1440 - dusk + dawn)) : clamp((time - dawn) / (dusk - dawn));
  return { night, twilight, phase, altitude: Math.sin(phase * Math.PI) };
}
