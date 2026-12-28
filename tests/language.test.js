import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTranslator } from '../src/translator.js';
import ui from '../src/english-ui.json' with { type: 'json' };
import education from '../src/english-education.json' with { type: 'json' };
import { routeSummary, stations } from '../src/rail-data.js';
import { residents, animals } from '../src/citizens.js';
import { placesById } from '../src/places.js';
import { homeStyle, homeItem } from '../src/resident-home.js';

const dictionary = { ...ui, ...education };
const tr = makeTranslator(dictionary);
const noHan = input => assert.doesNotMatch(tr(input), /[\p{Script=Han}{}]/u, input);

test('all literal translations, including long articles, take priority over templates', () => {
  for (const [key, expected] of Object.entries(dictionary)) {
    if (!key.includes('{')) assert.equal(tr(key), expected, key);
  }
});

test('every dictionary template handles a multi-word first argument and reordering', () => {
  const example = text => text.replace(/\{(\d+)\}/g, (_, id) => ['Pilot One', '2', '3', '4', '5'][id]);
  for (const [key, expected] of Object.entries(dictionary)) {
    if (key.includes('{')) assert.equal(tr(example(key)), example(expected), key);
  }
});

test('literal punctuation and placeholder reuse are safe', () => {
  const t = makeTranslator({
    '測試(+) {0}/{1} # {0}': '{1} then {0}', '測試': 'Example',
    '{0} 標題': 'Title {0}', '頁面 {0} 標題': 'Page {0}',
    '頁面 預設 標題': 'Default'
  });
  assert.equal(t('測試(+) $1/測試 # $1'), 'Example then $1');
  assert.equal(t('測試(+) $1/測試 # $0'), '測試(+) $1/測試 # $0');
  assert.equal(t('頁面 測試 標題'), 'Page Example');
  assert.equal(t('頁面 預設 標題'), 'Default');
  assert.equal(t('constructor'), 'constructor');
  assert.equal(t('測試'.repeat(3000)), '測試'.repeat(3000));
});

test('keeps all surrounding whitespace and paragraph breaks, including blank lines', () => {
  assert.equal(tr('\n　司法正義島\t\r\n\n  想法廣場　'), '\n　Justice Island\t\r\n\n  Ideas Plaza　');
  assert.equal(tr('  \t\r\n'), '  \t\r\n');
  assert.equal(tr(''), '');
  assert.equal(tr(null), null);
});

test('avoids substitutions within unknown names and prose', () => {
  for (const user of ['小滿的貓', '貓先生', '林小滿', '霧與雪', '魚・青', '許婷、周婷', 'Alex 1 times']) {
    assert.equal(tr(user), user);
    assert.equal(tr(user + '的島幣帳本'), user + '’s coin ledger');
  }
  assert.equal(tr('明天到司法正義島看看吧。'), '明天到司法正義島看看吧。');
});

test('structured captions localize embedded labels and numbers', () => {
  assert.equal(tr('台北 24°'), 'Taipei 24°');
  assert.equal(tr('24°C · 多雲'), '24°C · Cloudy');
  assert.equal(tr('1 島幣'), '1 island coin');
  assert.equal(tr('98 島幣'), '98 island coins');
  assert.equal(tr('1分鐘'), '1 minute');
  assert.equal(tr('2小時'), '2 hours');
  assert.equal(tr('1 項'), '1 item');
  assert.equal(tr('台北 101 商場 2 樓 3 室'), 'Taipei 101 Mall, floor 2, room 3');
  assert.equal(tr('十一島導覽 第 2 / 11 站'), '11-island tour · Stop 2 of 11');
  assert.equal(tr('十一島導覽　第 2 / 11 站'), '11-island tour · Stop 2 of 11');
  assert.equal(tr('挑選商品　小石、藍岬 · 結帳　森竹'),
    'Choosing items · ' + tr('小石') + ', ' + tr('藍岬') + ' · Checking out · ' + tr('森竹'));
});

test('Taiwan-local timestamps preserve the original day, time and period', () => {
  assert.equal(tr('2026年12月27日 下午3:31'), 'December 27, 2026, 3:31 PM');
  assert.equal(tr('2026 年 1 月 03 日 上午12:03:09'), 'January 3, 2026, 12:03:09 AM');
  assert.equal(tr('2027年8月'), 'August 2027');
  assert.equal(tr('下午 5:12'), '5:12 PM');
  assert.equal(tr('2027-01-04 至 01-10'), '2027-01-04 to 01-10');
  assert.equal(tr('2026年13月35日'), '2026年13月35日');
});

test('every rail origin and destination, including the single-stop variant', () => {
  for (const from of stations) for (const to of stations) {
    const route = routeSummary(from, to);
    noHan(route);
    if (from === to) continue;
    assert.ok(tr(route).includes(tr(from.name)) && tr(route).includes(tr(to.name)));
    assert.doesNotMatch(tr(route), /\b1 stops\b/);
  }
});

test('all 50 resident profiles and 12 pets, including village homes', () => {
  for (const person of residents) {
    const { name, job, interest, home, floor, room } = person;
    const building = placesById.get(home).name;
    const item = homeItem(person);
    noHan(name);
    noHan(`喜歡${interest}，平日在${job.name}工作。`);
    noHan(`職業：${job.name}。住所：${building} ${floor + 1} 樓 ${room} 室。休閒偏好：${interest}。`);
    noHan(`${name}的房間，第 ${floor + 1} 樓 ${room} 室，陳列著${item}`);
    noHan(`${homeStyle(person).name}風格的家裡，展示櫃上放著${item}，床邊櫃留給旅行帶回的紀念品。`);
  }
  for (const pet of animals) {
    noHan(pet.name);
    noHan(`與${pet.name}一起生活。居民搭乘交通工具時，毛孩會在陸地等候。`);
  }
});

test('English teaching links carry the locale without unrelated query parameters',async()=>{
  const {lessonLink}=await import('../src/lesson-route.js');
  const link=new URL(lessonLink('https://example.org/?lang=en&other=discard',['gender','justice']));
  assert.equal(link.search,'?lang=en');
  assert.equal(link.hash,'#lesson=gender,justice');
});

test('every translation has a single authoritative entry',()=>{
  assert.equal(Object.keys(dictionary).length,Object.keys(ui).length+Object.keys(education).length);
});
