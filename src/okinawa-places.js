import { okinawa } from './islands.js';

const sources = {
  naha: 'https://visitokinawajapan.com/destinations/okinawa-main-island/southern-okinawa-main-island/naha/',
  gate: 'https://oki-park.jp/shurijo/en/info/6466/6469',
  ceramics: 'https://visitokinawajapan.com/travel-inspiration/visiting-tsuboya-yachimun-street/',
  mountain: 'https://visitokinawajapan.com/destinations/okinawa-main-island/northern-okinawa-main-island/yanbaru/'
};

export const okinawaPlaces = [
  { id: 'naha-airport', name: '潮港航空站', type: '潮港・飛行', model: 'naha-airport', local: [-7, 9.85], size: [7.6, 2.3], color: '#81a7a2', intro: '來自遷徙共融候機島的班機在南側降落，旅人從航廈轉搭接駁車。', source: 'https://www.naha-airport.co.jp/' },
  { id: 'kokusai', name: '風帆商街', type: '潮港・街區', model: 'kokusai', local: [-9.8, -.3], size: [7.75, 3.4], color: '#c29272', intro: '參考沖繩國際通沿街商店與騎樓，居民可以從路旁觀察城市街景。', source: sources.naha },
  { id: 'makishi', name: '港埠公設市場', type: '潮港・市場', model: 'makishi', local: [3.9, -.35], size: [5.8, 4.8], color: '#c3a06b', intro: '以第一牧志公設市場為原型，連接生鮮、熟食與地方飲食。旅程接駁車會經過市場街區。', source: sources.naha },
  { id: 'souvenir-shop', name: '海陶工坊', type: '潮港・手作', model: 'souvenir-shop', local: [7.95, 4.7], size: [3.4, 2.55], color: '#c09368', intro: '以壺屋燒與沖繩手工藝為靈感。居民依旅程與預算挑選紀念品，搭機返家後陳列在自己的房間。', source: sources.ceramics, interior: true },
  { id: 'shureimon', name: '迎風牌樓', type: '潮港・歷史', model: 'shureimon', local: [10.35, -8.3], size: [5.1, 2.55], color: '#b36a52', intro: '參考沖繩首里城守禮門的朱紅木構、兩重屋頂與題額。門名所說的「守禮」來自琉球王國的歷史。', source: sources.gate },
  { id: 'yanbaru', name: '北丘觀景台', type: '潮港・地景', model: 'yanbaru', local: [-8, -14], size: [5.65, 4.6], color: '#9fb57e', intro: '北丘取材自沖繩北部的山原森林。沿西坡的木階或斜行升降平台登上山頂，紅瓦亭外的弧形木台朝南。從這裡可以望見環山公路、港埠市場和海邊的跑道。', source: sources.mountain }
].map(place => ({ ...place, island: okinawa.id }));
