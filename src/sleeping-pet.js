import { CatmullRomCurve3, Group, Mesh, MeshStandardMaterial, SphereGeometry, TubeGeometry, Vector3 } from 'three';
import { petAppearance } from './pet-appearance.js';

const oval = new SphereGeometry(1,24,16);
const finishes = new Map();
function fur(color) {
  if (!finishes.has(color)) finishes.set(color,new MeshStandardMaterial({color,roughness:.95}));
  return finishes.get(color);
}

// A tucked head, folded paws and a tail wrapped around the flank, in mat coordinates.
export function curledPet(pet) {
  const root = new Group(), chest = new Group();
  root.name = 'sleeping-'+pet.id;
  root.userData.animal = pet;
  root.add(chest);
  const cat = pet.kind==='cat', coat = petAppearance(pet);
  const base = coat.coat, cream = coat.pale ?? '#f6dfbe', dark = coat.extremities ?? '#634637';
  function add(parent,geo,color,x,y,z) {
    const part = new Mesh(geo,fur(color));
    part.position.set(x,y,z);
    part.castShadow = true;
    parent.add(part);
    return part;
  }
  function puff(parent,color,x,y,z,a,b,c) {
    const mesh = add(parent,oval,color,x,y,z);
    mesh.scale.set(a,b,c);
    return mesh;
  }
  function arc(parent,color,path,r) {
    const curve = new CatmullRomCurve3(path.map(p=>new Vector3(...p)));
    return add(parent,new TubeGeometry(curve,22,r,9,false),color,0,0,0);
  }
  puff(chest,base,0,.208,-.084,.451,.218,.371);
  puff(chest,base,-.24,.176,.054,.216,.163,.25);
  puff(chest,base,.213,.189,.035,.232,.175,.264);
  for (const x of [-.14,.015]) puff(root,cream,x,.067,.29,.095,.069,.124);
  const head = new Group();
  chest.add(head);
  head.position.set(.111,.232,.181);
  head.rotation.set(-.31,-.54,.13);
  puff(head,base,0,.016,0,.255,.217,.218);
  for(const side of [-1,1]) {
    if(cat) {
      const ear = puff(head,base,side*.158,.175,-.009,.078,.143,.068);
      ear.rotation.z = -side*.39;
      puff(head,'#db9289',side*.169,.208,.025,.047,.081,.04).rotation.z = ear.rotation.z;
    } else {
      puff(head,dark,side*.214,.031,-.016,.092,.195,.142).rotation.z=side*.31;
    }
    arc(head,'#30292a',[[side*.047,.046,.212],[side*.098,.024,.205],[side*.151,.045,.17]],.011);
    puff(head,cream,side*.047,-.048,.18,.094,.077,cat?.058:.111);
  }
  puff(head,cat?'#b16b65':'#31282a',0,-.018,cat?.238:.282,.042,.027,.027);
  if(cat) {
    for (let n=0;n<3;n++) puff(chest,dark,-.21+n*.097,.404,-.139,.025,.017,.102);
  } else puff(chest,cream,-.155,.384,-.146,.131,.036,.122);
  const tail = arc(root,base,[[-.32,.15,-.1],[-.407,.119,.106],[-.3,.091,.324],[-.114,.09,.428],[.081,.092,.433]],cat?.069:.087);
  puff(root,cream,.087,.095,.432,.098,.074,.077);
  root.userData.breathe = seconds => {
    const wave = Math.sin(seconds*(cat?2.21:1.86));
    chest.scale.y = 1+.024*wave;
    head.position.y = .232+.004*wave;
    tail.rotation.x = .018*wave;
  };
  return root;
}
