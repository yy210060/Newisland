import {designedLook,lookTint} from './look-design.js';
import { outfits, representatives, residents, servicePeople } from './citizens.js';

const people = [...representatives, ...residents, ...servicePeople];
const order = new Map(people.map((person, index) => [person.id, index]));
const skinColors = ['#c58e66', '#dbab84', '#a77157', '#e7ba90', '#b6846c', '#7f5e4b'];
const hairColors = ['#443f3c', '#725943', '#a7947b', '#4e4c48'];
const hairShapes = [
  '45% 48% 18% 12%', '63% 41% 16% 22%', '30% 52% 24% 14%', '48% 28% 8% 20%',
  '45% 48% 35% 12%', '61% 41% 32% 11%', '37% 53% 10% 35%', '29% 32% 8% 15%'
];

export function residentAppearance(person, outfit = person.outfit) {
  const index = order.get(person.id) ?? 0;
  const design=designedLook(person);
  if(design){
    const style=['tousled','bob','curly','braids','buns','long','ponytail','spiky'].indexOf(design.hair);
    return {
      index,skin:lookTint('skin',design.skin),hair:lookTint('hairColor',design.hairColor),
      style:hairShapes[style]??hairShapes[0],shirt:lookTint('shirt',design.shirt),
      glasses:design.glasses!=='none',part:[0,1,5,6].includes(style),wheelchair:Boolean(person.usesWheelchair),
      design
    };
  }
  const uniform = person.kind === 'service' ? person.facility === 'fire' ? '#a4754f' : '#4e6c87' : null;
  return {
    index,
    skin: skinColors[index % skinColors.length],
    hair: uniform ? person.facility === 'fire' ? '#d1ad60' : '#435d79' : hairColors[index % hairColors.length],
    style: hairShapes[index % hairShapes.length],
    shirt: uniform ?? outfits[outfit]?.color ?? outfits[person.outfit]?.color ?? '#8ba99a',
    glasses: index % 5 === 1,
    part: index % 3 !== 0,
    wheelchair: Boolean(person.usesWheelchair)
  };
}
