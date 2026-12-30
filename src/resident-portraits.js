import {lookTint} from './look-design.js';
import { residentAppearance } from './resident-appearance.js';
import { guestResident } from './guest-resident-looks.js';

export function residentPortrait(person, outfit, full = false) {
  const guest = guestResident(person);
  if (guest) {
    const portrait = guest.model + (full ? '-full' : '-portrait');
    return `<span class="resident-art${full ? ' resident-full' : ''}" aria-hidden="true"><img src="/art/${portrait}.webp"
      alt="" style="display:block;width:100%;height:100%;object-fit:cover" decoding="async"></span>`;
  }
  const appearance=residentAppearance(person,outfit);
  if(appearance.design)return drawnPortrait(appearance,full);
  const { skin, hair, style, shirt, glasses, part, wheelchair } = appearance;
  return `<span class="resident-art ${full ? 'resident-full' : ''}${glasses ? ' resident-glasses' : ''}${part ? ' resident-parted' : ''}${wheelchair ? ' resident-wheelchair' : ''}"
    style="--skin:${skin};--hair:${hair};--hair-shape:${style};--shirt:${shirt}" aria-hidden="true">
    <i class="resident-feet"></i><i class="resident-shirt"></i><i class="resident-face"></i><i class="resident-hair"></i><i class="resident-part"></i></span>`;
}

// Tiny, self-contained directory thumbnails use the same chosen parts and
// colours as the 3D figure. A long list does not need a canvas per person.
function drawnPortrait({design:d,skin,hair,shirt,wheelchair},full){
  const trim=lookTint('accent',d.accent),eyes=lookTint('eyes',d.eyes);
  const text=[];
  const oval=(x,y,w,h,c)=>text.push(`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${c}"/>`);
  const path=(p,c)=>text.push(`<path d="${p}" fill="${c}"/>`);
  const sides=[-1,1];
  const width=d.body==='slim'?17:d.body==='chubby'?23:20;
  if(d.hair==='long'||d.hair==='bob')oval(50,48,34,d.hair==='long'?41:32,hair);
  if(d.hair==='ponytail')oval(78,53,15,24,hair);
  if(d.hair==='braids')for(const s of sides)for(let i=0;i<4;i++)oval(50+s*31,49+8*i,7-i,8,hair);
  if(full){
    for(const s of sides){
      oval(50+s*11,114,9,18,lookTint('pants',d.pants));
      oval(50+s*11,130,10,d.shoes==='boots'?8:6,lookTint('shoeColor',d.shoeColor));
      if(wheelchair)oval(50+s*26,109,6,22,'#384656');
    }
    if(d.bottom==='skirt')path('M32 98H68L78 116H22Z',lookTint('pants',d.pants));
  }
  for(const side of sides){
    oval(50+side*width,88,7,15,shirt);
    oval(50+side*width,101,6,6,skin);
  }
  path(`M${50-width} 103V86Q${50-width} 65 50 65Q${50+width} 65 ${50+width} 86V103Z`,shirt);
  if(d.bag==='pack')for(const s of sides)oval(50+s*11,84,3,14,'#824733');
  if(d.bag==='satchel'||d.bag==='camera')path('M62 71L66 75L36 98L32 93Z','#744232');
  if(d.top==='cardigan')path('M48 71H52V102H48Z',trim);
  oval(50,47,34,28,skin);
  if(d.hair!=='shaved'){
    path('M17 52Q8 12 50 13Q89 12 83 52L73 35L65 39L58 33L39 40L32 36L25 42Z',hair);
    if(d.hair==='buns')for(const x of [24,76])oval(x,22,15,15,hair);
    if(d.hair==='curly')for(let i=0;i<7;i++)oval(17+11*i,22+1.5*(i-3)**2,10,10,hair);
    if(d.hair==='spiky')path('M19 28L13 11L31 17L38 3L49 14L67 3L66 17L84 9L80 34Z',hair);
  }
  for(const s of sides){
    if(d.face==='cheeky')path(`M${45+s*13} 55q5 -11 10 0q-5 -5 -10 0`,eyes);
    else{
      oval(50+13*s,52,3.6,4.8,eyes);
      oval(51+13*s,50,1.3,1.4,'white');
    }
    if(d.earrings!=='none')oval(50+33*s,59,d.earrings==='hoop'?4:3,d.earrings==='hoop'?5:3,d.earrings==='hoop'?'#d78d2d':'#fffaf0');
    if(d.face==='dreamy')for(const i of [-1,0,1])oval(50+s*(17+i*4),60-Math.abs(i),.95,.95,'#91624a');
    if(d.glasses!=='none')text.push(`<circle cx="${50+13*s}" cy="52" r="10" fill="${d.glasses==='shades'?'#293e54':'none'}" stroke="${d.glasses==='gold'?'#b17628':'#2d303a'}" stroke-width="2.2"/>`);
  }
  if(d.beard==='full')path('M19 51Q52 83 81 51Q82 74 50 80Q18 73 19 51',hair);
  if(d.glasses!=='none')path('M46 50H54V52H46Z','#49404a');
  path(d.face==='scamp'?'M46 62Q52 64 57 60Q55 67 46 62':'M44 62Q50 66 56 62Q51 71 44 62','#712f37');
  if(d.hat==='bow'){oval(67,23,11,7,trim);oval(83,23,11,7,trim);oval(75,23,5,5,'#fff5d6');}
  else if(d.hat!=='none'){
    oval(50,23,35,17,trim);
    if(d.hat==='cap')oval(61,34,31,5,trim);
    if(d.hat==='bucket')path('M14 26H86L97 38H3Z',trim);
    if(d.hat==='beret')oval(35,10,11,5,trim);
    if(d.hat==='beanie'){oval(50,9,8,8,trim);path('M16 31H84V37H16Z','#fff4d9');}
  }
  return `<span class="resident-art${full?' resident-full':''}" aria-hidden="true"><svg width="100%" height="100%" viewBox="${full?'-8 0 116 140':'0 0 100 100'}">${text.join('')}</svg></span>`;
}
