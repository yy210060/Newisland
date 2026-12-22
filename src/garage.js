// Shared by the shop and the server. Only the server determines the charge.
export const motorcycles = [
  {id:'scooter', name:'海風速克達', price:68, color:'#24a493', detail:'薄荷綠車殼、低踏板，直立騎姿。'},
  {id:'classic', name:'港灣復古檔車', price:94, color:'#385d96', detail:'圓頭燈、鋼絲輪圈與棕色長座墊。'},
  {id:'sport', name:'潮紅運動檔車', price:116, color:'#db422f', detail:'紅色整流罩、金色前叉，前傾騎姿。'}
].map(item=>({...item,shop:'tower',slot:'motorcycle'}));
export const motorcycle = id=>motorcycles.find(item=>item.id===id);
export const currentMotor = garage=>garage?.owned?.includes(garage.selected) ? motorcycle(garage.selected) : null;

// Both terminals use the same stable slot order, independent of who is online.
export function eligible(person) {
  return person?.kind==='resident' && !person.usesWheelchair &&
    ['villa','villa-east'].includes(person.home) && ['market','office','tower'].includes(person.job.at);
}
