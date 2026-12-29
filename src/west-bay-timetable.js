import { english, t } from './language.js';
import { stations, lap, dwell } from './rail-data.js';
import { westDepartures, westNames } from './west-bay-service.js';

const train = stations.find(stop => stop.island === 'children');
const stopNames = westNames.map(name => t(name));
const duration = seconds => english ? seconds + ' s' : seconds + ' 秒';

// Keep the six rows in route order so the text under a reading cursor never
// changes direction when a bus leaves. Only the counters change each second.
export function westTimetable(state) {
  if (!Number.isFinite(state?.seconds)) return null;
  const { seconds, atStop, stop, next, remaining, paused } = state;
  const departures = westDepartures(seconds);
  const here = departures.find(call => call.stop === 1);
  const phase = ((seconds - train.arrival) % lap + lap) % lap;
  const wait = duration(Math.ceil(lap - phase));
  const transfer = phase < dwell ? t('列車停靠中') :
    english ? 'Train arrives in ' + wait : '列車還有 ' + wait + ' 到站';
  const destination = stopNames[here.terminal];
  const time = duration(here.wait);
  const arrival=here.boarding ? t('停靠中') :
    english ? 'Arrives in '+duration(here.eta) : duration(here.eta)+' 後到站';
  const status = atStop ?
    (english ? 'At ' + stopNames[stop] + ' · departs in ' : '停靠' + stopNames[stop] + '，發車倒數 ') :
    (english ? 'Next stop · ' + stopNames[next] + ' in ' : '下一站' + stopNames[next] + '，抵達倒數 ');
  const waiting=state.waiting?.[atStop?stop:next];
  const people=Number.isInteger(waiting)?
    (english?' · '+waiting+' waiting · '+state.onboard+' aboard':' · 候車 '+waiting+' 人 · 車上 '+state.onboard+' 人'):'';
  return {
    current: status + duration(remaining) + people,
    next: (paused ? t('地圖時間已暫停') + ' · ' : '') +
      (english ? 'From West Bay to ' + destination + ' in ' + time : '西灣往' + destination + '，' + time + ' 後發車') + ' · ' + arrival,
    transfer: t(train.name) + ' · ' + transfer,
    rows: departures.map(row => ({
      id: row.stop + '-' + row.terminal,
      time: (row.boarding ? t('停靠中') + ' · ' : '') + duration(row.wait)
    }))
  };
}
