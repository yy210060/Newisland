import {designedLook} from './look-design.js';
const hairStyles = ['tousled', 'bob', 'curly', 'braids', 'buns', 'long', 'ponytail', 'spiky'];
const faces = ['sunny', 'cheeky', 'dreamy', 'scamp'];

export function cozyLook(person, index) {
  const design=designedLook(person);
  if(design)return {
    body:design.body,face:design.face,hair:design.hair,bottom:design.bottom,shoes:design.shoes,
    top:design.top==='cardigan'?'sweater':design.top==='jersey'?'tshirt':design.top,
    accessory:null,design
  };
  const staff = person.kind === 'service' || person.kind === 'staff';
  const representative = person.kind === 'representative';
  return {
    body: ['classic', 'slim', 'chubby'][index % 3],
    face: faces[(index + Math.floor(index / 7)) % faces.length],
    hair: staff ? 'bob' : hairStyles[index % hairStyles.length],
    top: person.job?.at === 'market' ? 'chef' : staff || representative || index % 3 === 1 ? 'sweater' : 'tshirt',
    bottom: staff || index % 5 === 2 ? 'cargo' : index % 7 === 4 ? 'skirt' : 'pants',
    shoes: staff || index % 6 === 0 ? 'boots' : 'sneakers',
    accessory: staff ? 'hat_beanie' : index % 5 === 1 ? 'face_glasses' :
      representative && index % 7 === 0 ? 'face_beard' : null
  };
}
