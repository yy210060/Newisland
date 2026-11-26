export const directForecast = 'https://api.open-meteo.com/v1/forecast?latitude=25.033&longitude=121.5654&current=temperature_2m,is_day,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone=Asia%2FTaipei&forecast_days=1';
const labels = new Map([
  [0, '晴朗'], [1, '晴時多雲'], [2, '多雲'], [3, '陰天'], [45, '霧'], [48, '凍霧'],
  [51, '毛毛雨'], [53, '毛毛雨'], [55, '毛毛雨'], [56, '凍雨'], [57, '凍雨'],
  [61, '小雨'], [63, '雨'], [65, '大雨'], [66, '凍雨'], [67, '強凍雨'], [71, '小雪'], [73, '雪'], [75, '大雪'],
  [77, '雪粒'], [80, '陣雨'], [81, '陣雨'], [82, '強陣雨'], [85, '陣雪'], [86, '強陣雪'],
  [95, '雷雨'], [96, '雷雨伴冰雹'], [99, '雷雨伴冰雹']
]);
export const weatherLabel = code => labels.get(code) ?? '天氣變化中';
export const wetWeather = weather => Boolean(weather?.rain > 0 || weather?.code >= 51 && weather.code !== 77);
export function parseWeather(data, at = Date.now()) {
  const current = data?.current, daily = data?.daily;
  if (!current || !Number.isFinite(current.temperature_2m)) throw new Error('missing_weather');
  return {
    city: '台北', source: 'Open-Meteo', sourceUrl: 'https://open-meteo.com/',
    temp: current.temperature_2m, code: current.weather_code, isDay: current.is_day === 1,
    modelTime: current.time, fetchedAt: at, rain: current.precipitation, cloud: current.cloud_cover,
    wind: current.wind_speed_10m, windDirection: current.wind_direction_10m, sunrise: daily?.sunrise?.[0], sunset: daily?.sunset?.[0], high: daily?.temperature_2m_max?.[0], low: daily?.temperature_2m_min?.[0]
  };
}
