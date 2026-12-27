import {BoxGeometry, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute,
  Group, Mesh, MeshStandardMaterial, TorusGeometry, Vector3} from 'three';

export const pierHeight = 1.685;

// Local to the south quay of 海灣漁港. Bake all of the planks, piles and
// hardware into a single opaque batch, independent of the moving cast.
export function makeFishingPier() {
  const group=new Group();
  group.name='harbor-fishing-pier';
  const positions=[],colors=[],indices=[];
  const block=new BoxGeometry(),pile=new CylinderGeometry(.5,.5,1,12);
  const tyre=new TorusGeometry(.36,.14,8,24);
  const v=new Vector3(),tint=new Color();
  function part(geometry,paint,x,y,z,w,h,d,pitch=0) {
    const offset=positions.length/3;
    const {position}=geometry.attributes;
    const cos=Math.cos(pitch),sin=Math.sin(pitch);
    tint.set(paint);
    for(let i=0;i<position.count;i++) {
      v.fromBufferAttribute(position,i);
      positions.push(x+w*v.x,y+h*v.y*cos-d*v.z*sin,z+h*v.y*sin+d*v.z*cos);
      colors.push(tint.r,tint.g,tint.b);
    }
    for(const i of geometry.index.array)indices.push(i+offset);
  }
  const top=pierHeight;
  const wood=['#a9734a','#be8c5a','#b68052','#b48053','#c79765'];
  const steel='#415358',rope='#e3bd7c';
  // The two short landward boards follow the concave lip, keeping the
  // public circular footpath clear. Dark backing is visible in the seams.
  for(let i=0;i<8;i++) {
    const left=i===0 ? .12 : i===1 ? -.19 : -1.66;
    const width=.86-left,x=left+width/2,z=3.46+i*.2;
    part(block,'#543b33',x,top-.054,z,width-.02,.1,.2);
    part(block,wood[i%wood.length],x,top-.028,z,width,.056,.19);
    for(const end of [left+.107,.753]) {
      part(pile,steel,end,top+.001,z,.021,.004,.021);
    }
  }

  // Timber stringers with tarred lower ends, crossbeams and diagonal knees.
  for(const x of [-1.52,-.52,.72]) {
    const back=x>.5 ? 3.43 : 3.80;
    part(block,'#734a34',x,top-.16,(back+4.95)/2,.129,.16,4.95-back);
    for(const z of [back+.05,4.82]) {
      part(pile,'#81573b',x,.71,z,.158,1.79,.158);
      part(pile,'#424940',x,-.37,z,.17,.52,.17);
      for(const y of [-.09,1.22])part(pile,steel,x,y,z,.174,.055,.174);
    }
    part(block,'#846044',x,1.154,4.58,.083,.78,.105,-.79);
  }
  for(const z of [4.01,4.82])part(block,'#654432',-.4,top-.269,z,2.45,.114,.12);

  // Rope rail on the east side only. The front edge stays open for the rod.
  for(const z of [3.48,4.82]) {
    part(pile,'#805334',.72,top+.158,z,.143,.372,.143);
    part(pile,'#25676c',.72,top+.34,z,.16,.064,.16);
    for(let j=0;j<3;j++)part(pile,rope,.72,top+.211+j*.027,z,.166,.023,.166);
  }
  const sag=t=>top+.24-.51*t*(1-t);
  for(let i=0;i<10;i++) {
    const a=sag(i/10),b=sag((i+1)/10);
    part(pile,rope,.72,(a+b)/2,3.48+(i+.5)*.134,.029,Math.hypot(.134,b-a)+.004,.029,
      Math.atan2(.134,b-a));
  }
  // Hanging rubber fenders below the working surface.
  for(const x of [-1.28,.45]) {
    part(tyre,'#27373e',x,1.23,5.014,.52,.52,.52);
    for(const dx of [-.06,.06]){
      part(pile,rope,x+dx,1.48,5.052,.022,.26,.022);
      part(pile,rope,x+dx,1.60,4.997,.022,.129,.022,1.57);
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const deck=new Mesh(geometry,new MeshStandardMaterial({vertexColors:true,roughness:.85}));
  deck.castShadow=deck.receiveShadow=true;
  group.add(deck);
  return group;
}
