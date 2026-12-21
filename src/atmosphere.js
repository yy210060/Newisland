import { Color, MathUtils } from 'three';
import { wetWeather } from './weather.js';

const blend = (from, to, amount) => new Color(from).lerp(new Color(to), amount);

// Evaluated once per clock minute. The same exposure and haze drive land and sea.
export function atmosphere(state, weather) {
  const wet = wetWeather(weather);
  const cloud = Math.max(wet ? .78 : 0, MathUtils.clamp((weather?.cloud ?? 25) / 100, 0, 1));
  const twilight = state.twilight;
  const dark = state.night ? 1 - twilight * .5 : twilight * .5;
  const morning = state.night ? state.phase > .5 : state.phase < .5;
  const warmth = twilight * (1 - cloud * .76);
  const mist = Math.max([45, 48].includes(weather?.code) ? 1 : wet ? .58 : 0,
    twilight * (morning ? .94 : .36));
  const horizon = blend('#b7e0ec', '#344c72', dark)
    .lerp(blend('#b1bec6', '#41516a', dark), cloud * .76)
    .lerp(new Color(morning ? '#ffcc97' : '#ff9864'), warmth);
  const zenith = blend('#469ed1', '#101c40', dark)
    .lerp(blend('#849eae', '#22344c', dark), cloud * .73)
    .lerp(new Color(morning ? '#9a9dd3' : '#835794'), warmth);
  return {
    wet, dark, warmth, mist, morning, horizon, zenith,
    direct: blend('#ffe6c0', '#adcbff', dark).lerp(new Color(morning ? '#ffb878' : '#ff914f'), warmth),
    ambient: blend('#fff7e9', '#adcaff', dark).lerp(new Color('#ffbaca'), warmth * .56),
    intensity: (2.95 - dark * 2.18) * (1 - cloud * .52),
    fill: 1.55 - dark * .32 + cloud * .35,
    // The visible sky uses a compressed orbit. Use a steeper sun for map shadows.
    slope: .43 + state.altitude * 1.12,
    fogNear: 42 - mist * 53,
    fogRange: 465 - mist * 263
  };
}
