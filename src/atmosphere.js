import { Color, MathUtils, Vector4 } from 'three';
import { wetWeather } from './weather.js';

const blend = (from, to, amount) => new Color(from).lerp(new Color(to), amount);

// Evaluated once per clock minute. The same exposure and haze drive land and sea.
export function atmosphere(state, weather, season) {
  const wet = wetWeather(weather);
  const cloud = Math.max(wet ? .78 : 0, MathUtils.clamp((weather?.cloud ?? 25) / 100, 0, 1));
  const twilight = state.twilight;
  const dark = state.night ? 1 - twilight * .5 : twilight * .5;
  const morning = state.night ? state.phase > .5 : state.phase < .5;
  const autumn=season==='autumn'&&!morning;
  const summer=season==='summer'&&!state.night;
  const winter=season==='winter';
  const sunshine=summer?state.altitude*(1-cloud):0;
  const warmth = Math.min(1,twilight * (1 - cloud * .76)*(autumn?1.16:1));
  const mist = Math.max([45, 48].includes(weather?.code) ? 1 : wet ? .58 : 0,
    twilight * (morning ? .94 : .36));
  const horizon = blend('#b7e0ec', '#344c72', dark)
    .lerp(blend('#b1bec6', '#41516a', dark), cloud * .76)
    .lerp(new Color(morning ? '#ffcc97' : '#ff9864'), warmth);
  const zenith = blend('#469ed1', '#101c40', dark)
    .lerp(blend('#849eae', '#22344c', dark), cloud * .73)
    .lerp(new Color(morning ? '#9a9dd3' : '#835794'), warmth);
  // Preserve warm windows and lamp colours. Only skylight, haze and the
  // direct sun change, so winter still has a readable cool/warm contrast.
  const direct=blend('#fff1d7','#adcaff',dark);
  const ambient=blend('#e4f3ff','#98baff',dark);
  if(winter){
    ambient.lerp(new Color('#8dc4ef'),.17+.18*dark);
    horizon.lerp(blend('#ccdeee','#49628a',dark),.23);
    direct.lerp(new Color('#d5edff'),.14*(1-dark));
  }
  if(autumn)horizon.lerp(new Color('#ffbf61'),.39*warmth);
  if(sunshine)zenith.lerp(new Color('#279ddc'),.39*sunshine);
  return {
    season, wet, dark, warmth, mist, morning, horizon, zenith, rainRate: wet ? weather.rain ?? 0 : 0,
    direct: direct.lerp(new Color(morning?'#ffbf80':autumn?'#ff9e36':'#ff782e'),warmth),
    ambient: ambient.lerp(new Color('#b5a4dc'), warmth * .72),
    intensity: (3.05 - dark * 2.35 + warmth * .55 + .31*sunshine) * (1 - cloud * .52),
    fill: 1.34 - dark * .18 + cloud * .52,
    // The visible body has a shallow orbit. Project real solar elevation
    // onto the same XZ radius with a low sun limit for the miniature city.
    slope: state.night || state.elevation == null ? .30 + state.altitude * 1.12 :
      Math.cos(.069 + state.altitude*.214) * Math.tan(MathUtils.clamp(state.elevation,.29,1.515)),
    fogNear: 42 - mist * 53,
    fogRange: 465 - mist * 263
  };
}

// The real shadow camera and the low-cost district projection use the same
// bearing. Keep lighting updates on the sky clock, not in the animation loop.
export const streetSun = { value: new Vector4() };
export const windowHorizon = { value: new Color('#b7e0ec') };
export const windowZenith = { value: new Color('#469ed1') };
export const windowSun = { value: new Vector4(0, 0, 0, 0) };

export function applySunlight(air, direction, hemisphere, sun) {
  // Stretch the same contact samples at a low, clear sun. Bound the
  // projection on small islands, and retain the existing moonlit falloff.
  const golden = air.warmth * (1-air.dark);
  const reach = Math.min(1.55 + golden*1.27, 1 / air.slope);
  const clarity = air.wet ? .24 : MathUtils.clamp(air.intensity / 2.35, .24, 1);
  streetSun.value.set(direction.x * reach, direction.z * reach, clarity * (1 - air.dark * .72), air.dark);
  windowHorizon.value.copy(air.horizon);
  windowZenith.value.copy(air.zenith);
  windowSun.value.set(direction.x, direction.z, air.warmth, clarity * (1 - air.dark));
  hemisphere.groundColor.set('#9f9384').lerp(new Color('#6b718c'), air.dark)
    .lerp(new Color('#dc966e'), air.warmth * .7);
  sun.shadow.radius = 1.45 + (1 - clarity) * 2.1;
  sun.shadow.intensity = (.54 + .37 * clarity) * (1 - .28 * air.dark);
}
