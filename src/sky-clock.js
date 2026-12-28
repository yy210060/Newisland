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
  return { night, twilight, phase, altitude: Math.sin(phase * Math.PI), ...taipeiBearing(date,phase,night,twilight) };
}

// North is -Z. Anchor the astronomical day to observed local sunrise and
// sunset, so the almanac, photo presets and weather clock share one horizon.
export function taipeiBearing(date, phase, night, twilight) {
  const lat = 25.04 * Math.PI / 180;
  const day = 1 + (Date.parse(date) - Date.parse(date.slice(0,4) + '-01-01')) / 86400000;
  const gamma = 2 * Math.PI * (day - 1) / 365.2422;
  const dec = .006918 - .399912*Math.cos(gamma) + .070257*Math.sin(gamma)
    - .006758*Math.cos(2*gamma) + .000907*Math.sin(2*gamma)
    - .002697*Math.cos(3*gamma) + .00148*Math.sin(3*gamma);
  const edge = Math.acos(-Math.tan(lat)*Math.tan(dec));
  const hour = (night ? (phase < .5 ? 1 : -1) : 2*phase - 1) * edge;
  const x = -Math.cos(dec) * Math.sin(hour);
  const z = Math.sin(lat)*Math.cos(dec)*Math.cos(hour) - Math.cos(lat)*Math.sin(dec);
  const elevation = Math.asin(clamp(Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(hour),-1,1));
  let azimuth = Math.atan2(x, -z);
  // The illustrated moon retains its own orbit. Blend over the shortest arc.
  if (night) {
    const moon = -.226 + (phase-.5)*1.55;
    azimuth = moon + twilight * Math.atan2(Math.sin(azimuth-moon),Math.cos(azimuth-moon));
  }
  return {azimuth,elevation};
}
