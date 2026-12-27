import { stationReferences } from './building-references.js';

const stationNames = {
  migration: '港灣', justice: '正義庭', expression: '自由廣場', housing: '安居', indigenous: '土地之聲',
  labor: '夜市', children: '童年', disability: '共融公園', gender: '平等花園'
};
const railOrder = ['expression', 'housing', 'indigenous', 'labor', 'children', 'disability', 'gender', 'migration', 'justice'];
const stopTurns = [.003, .103, .187, .348, .434, .514, .604, .752, .897];
export const dwell = 3.5;
let arrival = 0;
export const stations = railOrder.map((id, i) => {
  const travel = id === 'indigenous' ? 26 : 13;
  const station = { island: id, name: stationNames[id] + '站', turn: stopTurns[i], arrival, travel, reference: stationReferences[i] };
  arrival += dwell + travel;
  return station;
});
export const lap = arrival;

export function routeSummary(from,to) {
  const count = (stations.indexOf(to)-stations.indexOf(from)+stations.length)%stations.length;
  if(!count)return '起點和終點相同，請選擇另一站。';
  const seconds = Math.round((to.arrival-from.arrival+lap)%lap - dwell);
  const path=Array.from({length:count},(_,i)=>stations[(stations.indexOf(from)+i+1)%stations.length].name);
  return '從'+from.name+'發車後約 '+seconds+' 秒，搭乘 '+count+' 站。沿途停靠'+path.join('、')+'。';
}
