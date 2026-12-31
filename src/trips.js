export const modeLabels = {
  ground: '地面移動', motorcycle: '騎機車', bike: '騎單車', rail: '搭乘列車', plane: '搭乘飛機', duck: '搭乘黃色小鴨船',
  cable:'搭乘烏來纜車', forest:'搭乘阿里山林鐵',
  'air-taxi': '搭乘觀景接駁機', 'west-bus': '搭乘 B1 西岸生活線', shuttle: '搭乘潮港接駁車', wheel: '搭乘摩天輪', 'fire-truck': '搭乘消防車'
};

export function surfaceMode({ distance, usesWheelchair, wet, rainGear }) {
  return distance >= 22 && !usesWheelchair && !(wet && rainGear !== 'coat') ? 'bike' : 'ground';
}

const models=[
  {id:'scooter',name:'速克達',color:'#22a693'},
  {id:'classic',name:'復古檔車',color:'#385d96'},
  {id:'sport',name:'運動檔車',color:'#db422f'}
];
// The shared bikes stay on the one arterial. Some residents prefer
// walking. Rain and wheelchair travel retain the separate promenade.
export function commuterBike(person,wet) {
  if(person.kind!=='resident'||person.usesWheelchair||wet)return null;
  const number=Number(person.id.split('-')[1]);
  return number%3===0?null:models[Math.floor(number/2)%3];
}
