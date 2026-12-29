import { english, t } from './language.js';
import { stations, lap, dwell } from './rail-data.js';
import { westDepartures, westNames, westBand, westServiceWindow } from './west-bay-service.js';

const train = stations.find(stop => stop.island === 'children');
const stopNames = westNames.map(name => t(name));
const duration = seconds => english ? seconds + ' s' : seconds + ' 秒';

// Keep the six rows in route order so the text under a reading cursor never
// changes direction when a bus leaves. Only the counters change each second.
export function westTimetable(state,now) {
  if (!Number.isFinite(state?.seconds)) return null;
  const { seconds, atStop, stop, next, remaining, paused } = state;
  const departures = westDepartures(seconds);
  const here = departures.find(call => call.stop === 1);
  const phase = ((seconds - train.arrival) % lap + lap) % lap;
  const wait = duration(Math.ceil(lap - phase));
  const transfer = phase < dwell ? t('列車停靠中') :
    english ? 'Train arrives in ' + wait : '列車還有 ' + wait + ' 到站';
  const transferTime = Number.isFinite(now) ? ' · ' +
    clock.format(Math.round(now+1000*((phase<dwell?dwell:lap)-phase))) +
    (phase<dwell ? english ? ' departure' : ' 發車' : english ? ' arrival' : ' 抵達') : '';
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
    service: serviceInfo(seconds,now,here.terminal),
    current: status + duration(remaining) + people,
    next: (paused ? t('地圖時間已暫停') + ' · ' : '') +
      (english ? 'From West Bay to ' + destination + ' in ' + time : '西灣往' + destination + '，' + time + ' 後發車') + ' · ' + arrival,
    transfer: t(train.name) + ' · ' + transfer + transferTime,
    rows: departures.map(row => ({
      id: row.stop + '-' + row.terminal,
      time: (row.boarding ? t('停靠中') + ' · ' : '') + duration(row.wait)
    }))
  };
}

const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Taipei',hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'});
const bands=english?
  {day:'Day service',morning:'Morning peak',evening:'Evening peak',night:'Night service'}:
  {day:'日班',morning:'早尖峰',evening:'晚尖峰',night:'夜班'};
function serviceInfo(seconds,now,terminal){
  const service=westServiceWindow(seconds,now);
  if(!service)return null;
  const route=service.routes.find(row=>row.terminal===terminal);
  const label=route.next===route.last?(english?'Last day bus':'日班末班'):
    route.next===route.night?(english?'First night bus':'夜班首班'):
    bands[westBand(route.next)];
  const departure=clock.format(route.next);
  return {
    status:english?'Taipei time · '+departure+' · '+label:'台北時間 '+departure+' 發車 · '+label,
    routes:service.routes.map(({terminal,last,night,morning})=>({
      terminal,
      text:english?'Last day bus '+clock.format(last)+' · First night bus '+clock.format(night)+' · Day service resumes '+clock.format(morning):
        '日班末班 '+clock.format(last)+' · 夜班首班 '+clock.format(night)+' · 清晨日班首班 '+clock.format(morning)
    }))
  };
}
