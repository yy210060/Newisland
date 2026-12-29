// Original, schematic plates. These are body plans, not taxonomic keys.
// Only known taxa are mapped; don't infer appearance from a common name.
const families={
  dragon:'Stomiidae',
  angler:'Oneirodidae Gigantactinidae Diceratiidae Melanocetidae Himantolophidae Ceratiidae',
  frog:'Antennariidae Chaunacidae',
  bat:'Ogcocephalidae',
  box:'Ostraciidae',
  robin:'Triglidae Peristediidae',
  hatchet:'Sternoptychidae',
  hag:'Myxinidae',
  whale:'Rhincodontidae',
  hammer:'Sphyrnidae',
  shark:'Carcharhinidae Triakidae Hemigaleidae Lamnidae Alopiidae Odontaspididae Mitsukurinidae Pseudocarchariidae Megachasmidae Cetorhinidae Hexanchidae Squalidae Centrophoridae Dalatiidae Etmopteridae Scyliorhinidae Pentanchidae Heterodontidae Somniosidae',
  ray:'Dasyatidae Myliobatidae Gymnuridae Mobulidae Rajidae Aetobatidae Arhynchobatidae Urolophidae Plesiobatidae Potamotrygonidae Rhinopteridae Hexatrygonidae Anacanthobatidae',
  eel:'Anguillidae Muraenidae Congridae Ophichthidae Muraenesocidae Synaphobranchidae Moringuidae Carapidae Nemichthyidae Chlopsidae Nettastomatidae Colocongridae Derichthyidae Serrivomeridae Eurypharyngidae',
  tuna:'Scombridae',
  pipe:'Syngnathidae Aulostomidae Fistulariidae Solenostomidae',
  puffer:'Tetraodontidae Diodontidae',
  flat:'Pleuronectidae Soleidae Bothidae Paralichthyidae Cynoglossidae Psettodidae Samaridae Achiridae Citharidae Poecilopsettidae',
  carp:'Cyprinidae Acheilognathidae Xenocyprididae Leuciscidae Danionidae Gobionidae Tanichthyidae',
  butterfly:'Chaetodontidae Pomacanthidae',
  goby:'Gobiidae Oxudercidae Eleotridae Butidae Rhyacichthyidae Microdesmidae Odontobutidae Ptereleotridae Kraemeriidae Schindleriidae Xenisthmidae',
  catfish:'Siluridae Bagridae Pangasiidae Ariidae Plotosidae Clariidae Ictaluridae Sisoridae Amblycipitidae Loricariidae Akysidae',
  salmon:'Salmonidae',
  wrasse:'Labridae Scaridae Odacidae Malacanthidae',
  grouper:'Serranidae Epinephelidae',
  flying:'Exocoetidae',
  marlin:'Istiophoridae Xiphiidae',
  anchovy:'Engraulidae',
  ribbon:'Trichiuridae Trachipteridae Regalecidae Lophotidae',
  soldier:'Holocentridae Priacanthidae Berycidae Diretmidae Trachichthyidae',
  herring:'Clupeidae Dussumieriidae Albulidae Spratelloididae Pristigasteridae Dorosomatidae Alosidae Chirocentridae Osmeridae Argentinidae Atherinidae Atherinopsidae',
  jack:'Carangidae Trachinotidae Naucratidae Scombroididae Lactariidae',
  surgeon:'Acanthuridae Siganidae',
  snapper:'Lutjanidae Anthiadidae Lethrinidae Nemipteridae Caesionidae Scolopsidae',
  bream:'Sparidae Gerreidae Kyphosidae Scorpididae Dichistiidae Monodactylidae Ephippidae Terapontidae Haemulidae Leiognathidae Bramidae Stromateidae Nomeidae Caproidae Acanthopagridae',
  goat:'Mullidae',
  damsel:'Pomacentridae',
  cardinal:'Apogonidae Ambassidae Acropomatidae Epigonidae Synagropidae',
  trigger:'Balistidae Monacanthidae Triacanthidae Triacanthodidae',
  blenny:'Blenniidae Labrisomidae Tripterygiidae Clinidae Chaenopsidae Stichaeidae Pholidae Opistognathidae',
  lantern:'Myctophidae Alepocephalidae Neoscopelidae Gonostomatidae Phosichthyidae',
  needle:'Belonidae Scomberesocidae Hemiramphidae Zenarchopteridae',
  loach:'Cobitidae Balitoridae Gastromyzontidae Nemacheilidae Botiidae',
  rock:'Scorpaenidae Cirrhitidae Sebastidae Synanceiidae Sebastolobidae Tetrarogidae Setarchidae Hexagrammidae',
  perch:'Teraponidae Sciaenidae Percidae Pempheridae Ostracoberycidae Scombropidae Centrarchidae Cichlidae Centropomidae Lateolabracidae Latidae Channidae Pinguipedidae Moronidae Oplegnathidae Girellidae Kuhliidae Dinopercidae Percichthyidae Mugilidae Grammatidae Pseudochromidae Glaucosomatidae Chandidae Melamphaidae Malakichthyidae Grammistidae Labracoglossidae Plesiopidae Anabantidae Osphronemidae Polynemidae Percophidae',
  lizard:'Synodontidae Harpadontidae Aulopidae Sphyraenidae Paralepididae Gempylidae Chlorophthalmidae Saurichthyidae Bathysauridae',
  cod:'Moridae Gadidae Bregmacerotidae Merlucciidae Phycidae Lotidae Ophidiidae Bythitidae',
  rattail:'Macrouridae Bathygadidae',
  minnow:'Poeciliidae Fundulidae Aplocheilidae Adrianichthyidae Cyprinodontidae Notocheiridae',
  flathead:'Platycephalidae Bembridae Plectrogeniidae Hoplichthyidae Callionymidae Dactyloptenidae Draconettidae'
};
const orders={
  shark:'Carcharhiniformes Squaliformes Lamniformes Heterodontiformes',
  eel:'Anguilliformes Synbranchiformes',
  ray:'Rajiformes',
  flat:'Pleuronectiformes',
  catfish:'Siluriformes',
  herring:'Clupeiformes',
  salmon:'Salmoniformes',

  lantern:'Myctophiformes',
  minnow:'Cyprinodontiformes',

  carp:'Cypriniformes'
};
const genera={
  horse:'Hippocampus',
  lion:'Pterois Dendrochirus Parapterois Pteropterus',
  hammer:'Sphyrna Eusphyra',
  whale:'Rhincodon',
  marlin:'Istiophorus Makaira Kajikia Xiphias',
  pipe:'Syngnathus Hippichthys',
  eel:'Anguilla Gymnothorax',
  grouper:'Epinephelus Cephalopholis',
  tuna:'Thunnus Katsuwonus',
  flying:'Exocoetus',
  puffer:'Takifugu Arothron Lagocephalus',
  ray:'Dasyatis Neotrygon'
};
function lookup(groups){
  const items=new Map();
  for(const [type,names] of Object.entries(groups)){
    for(const name of names.split(' '))items.set(name.toLowerCase(),type);
  }
  return value=>typeof value==='string'?items.get(value.trim().toLowerCase()):null;
}
const byFamily=lookup(families),byOrder=lookup(orders),byGenus=lookup(genera);

// Tints run from the back through the lateral line to the belly and fins.
const colours={
  blue:['153d5b','4c91aa','e7f6f6','417993'],
  sea:['124d52','5ca9a0','f8ecd6','e59350'],
  silver:['32566a','93b2bf','fff5d8','648492'],
  gold:['795122','e9ae4e','fff1bf','cb6533'],
  red:['73342a','e47855','ffe2b3','c45043'],
  sand:['544532','b39562','fff2c5','936545'],
  lemon:['bd6910','f8c62c','fff6b5','ef9225'],
  dusk:['163049','477082','aeccce','253e65'],
  violet:['312d58','7a79ba','d1ebe6','f1b84b']
};
const line=(d,c='#183748',w=1.5,o=1)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" opacity="${o}"/>`;
const form=(d,c='url(#skin)',w=1.4)=>`<path d="${d}" fill="${c}" stroke="#213b48" stroke-width="${w}"/>`;
const dot=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const eye=(x,y,r=7)=>dot(x,y,r+1.4,'#162f3d')+dot(x,y,r,'#ffdb83')+dot(x,y,r*.73,'#132b38')+dot(x-r*.3,y-r*.31,r*.23,'#fffce1');
const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const fin=(d,c='url(#fin)')=>form(d,c,1.15)+form(d,'url(#rays)',0);
const repeat=(n,step,x,y,d,c,w)=>many(n,i=>`<g transform="translate(${x+i*step} ${y})">${line(d,c,w,.86)}</g>`);
const freckles=(n,x0,y0,w,h,c,r=3)=>many(n,i=>dot(x0+((i*139+(i*i*29%137))%w),y0+((i*47+(i*i*17%71))%h),r+(i%3)*.55,c));
const tint=(d,c,o)=>`<path d="${d}" fill="${c}" opacity="${o}"/>`;

function body(d,marks='',scales=true){
  return `<defs><clipPath id="clip"><path d="${d}"/></clipPath></defs>`+form(d)+
    `<g clip-path="url(#clip)">`+(scales?form(d,'url(#scales)',0):'')+marks+
    tint('M0 33Q260 20 495 57L495 75Q286 57 0 84Z','#fff',.09)+'</g>'+line(d,'#274555',1.3);
}

function plate(type,palette,art){
  const [dark,mid,pale,accent]=colours[palette];
  const defs=`<defs>
    <linearGradient id="skin" x2="0" y2="1">
      <stop stop-color="#${dark}"/><stop offset=".43" stop-color="#${mid}"/>
      <stop offset=".88" stop-color="#${pale}"/><stop offset="1" stop-color="#${mid}"/>
    </linearGradient>
    <linearGradient id="fin" x2=".32" y2="1">
      <stop stop-color="#${dark}"/><stop offset=".54" stop-color="#${accent}"/>
      <stop offset="1" stop-color="#${pale}"/>
    </linearGradient>
    <pattern id="scales" width="13" height="10" patternUnits="userSpaceOnUse">
      <path d="M1-1q8 6 0 12M8-6q8 6 0 12M8 4q8 6 0 12" fill="none" stroke="#fff" stroke-opacity=".23"/>
    </pattern>
    <pattern id="rays" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
      <path stroke="#fff" stroke-opacity=".32" stroke-width="1.25" d="M2 0v6"/>
    </pattern>
  </defs>`;
  // Keep paint servers local when more than one illustrated card is present.
  const prefix='fsh'+(++serial)+'-';
  const inside=(defs+art).replace(/(id="|url\(#)(clip|skin|fin|scales|rays)/g,'$1'+prefix+'$2');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" viewBox="0 0 560 180" focusable="false" aria-hidden="true" data-shape="${type}" stroke-linejoin="round" stroke-linecap="round">${inside}</svg>`;
}
let serial=0;

// Shared landmarks use a 390-unit snout-to-tail base. Depth, mouth,
// peduncle, caudal lobes and fins vary independently.
const plans={
  //             tint     depth   tail half-height, fork depth, horizontal size
  bream:       ['silver',  66, 55, 51,.80],
  perch:       ['sea',     54, 47, 21,.86],
  carp:        ['gold',    56, 54, 49,.93],
  salmon:      ['silver',  41, 43, 28,1],
  snapper:     ['red',     54, 55, 37,.88],
  grouper:     ['sand',    58, 43, -8,.88],
  tuna:        ['blue',    46, 74, 69,1],
  jack:        ['blue',    52, 60, 60,.96],
  wrasse:      ['sea',     45, 36,  6,.86],
  soldier:     ['red',     61, 55, 56,.79],
  cardinal:    ['red',     64, 53, 34,.72],
  damsel:      ['violet',  66, 56, 41,.65],
  surgeon:     ['violet',  67, 64, 31,.67],
  catfish:     ['silver',  37, 48, 43,.97],
  flathead:    ['sand',    26, 31, 12,1.08],
  goat:        ['red',     40, 46, 48,.95],
  flying:      ['blue',    32, 49, 49,1],
  minnow:      ['sea',     41, 50, -6,.9],
  herring:     ['silver',  35, 47, 53,1.02],
  anchovy:     ['blue',    28, 38, 43,1.06],
  goby:        ['sand',    34, 33, -9,.94],
  loach:       ['sand',    26, 28, 10,1.04],
  blenny:      ['sea',     34, 31, -4,.91],
  lizard:      ['sand',    26, 33, 26,1.07],
  lantern:     ['dusk',    39, 38, 36,.92],
  cod:         ['sand',    37, 39,  8,1.04],
  rock:        ['red',     52, 47,-10,.79],
  lion:        ['red',     47, 48, -7,.69]
};
function fusiform(k){
  const [palette,h,t,f,s]=plans[k];
  const low=['goby','blenny','lizard','loach','flathead'].includes(k);
  const big=['grouper','lizard','rock','lion','flathead','catfish','anchovy'].includes(k);
  const huge=['cardinal','soldier','lantern'].includes(k);
  const eyeY=91-h*(low?.59:.38),snout=low?94:101,base=low?15:10;
  const gold='#f7c253',ink='#163c4e',light='#fff3cd',red='#8e382a';
  const tail=k==='tuna'?fin('M388 85Q441 69 467 16Q429 90 467 164Q441 110 388 95Z'):fin(`M391 79Q435 ${93-t*.77} 473 ${90-t}Q${473-f*2} 90 473 ${90+t+(k==='flying'?25:0)}Q437 ${89+t*.74} 391 103L356 90Z`,
    ['jack','surgeon','goat'].includes(k)?gold:'url(#fin)');
  const back=90-h,belly=90+h;
  let fins='',mark='',extra='',pect='';
  const spikes=['rock','lion','perch','snapper','grouper','bream','soldier'].includes(k);
  const stripes=(n,start,step,width,c)=>repeat(n,step,start,0,'M0 10Q-25 83 6 173',c,width);
  if(k==='tuna'||k==='jack'){
    fins=fin('M137 53Q157 24 182 14L185 35L226 54ZM252 60Q278 33 325 25Q292 47 313 75Z')+
      fin('M252 120Q281 145 324 154Q292 132 313 106Z');
    if(k==='tuna'){
      mark=repeat(7,22,156,86,'M0 8Q-4 18 7 39',ink,3);
      fins+=many(7,i=>form(`M${303+12*i} ${65+2*i}l16 -8 -4 12z`,gold,1)+form(`M${303+12*i} ${116-2*i}l16 8 -4-12z`,gold,1));
    }else mark=dot(110,77,7,ink)+repeat(22,6,252,83,'M0 0l-2 13',gold,2);
    pect=fin('M119 91Q160 76 266 79Q161 110 125 105Z');
  }else if(k==='lion'){
    fins=many(13,i=>{
      const x=90+i*18;
      return form(`M${x} 59l${i*4-16} ${-52+Math.abs(i-4)*3}l${24-i*4} 55Z`,i%2?'#d4744b':red);
    });
    pect=many(10,i=>fin(`M114 94L${148+i*20} ${171-i*i*.55}L${166+i*20} ${165-i*i*.55}Z`,i%2?'#f1b48b':red));
  }else if(spikes){
    fins=fin(`M106 ${back+16}`+many(12,i=>`L${120+i*13} ${Math.max(6,back-19+Math.abs(i-4)*3)}l2 11`)+`Q285 ${back-5} 333 47L318 79Z`);
  }else if(['blenny','cod','wrasse','surgeon','carp','damsel'].includes(k)){
    fins=fin(`M98 ${back+13}Q120 ${back-20} 163 ${back-14}C228 ${back-8} 326 ${back+8} 352 65L317 83Z`);
  }else if(['goby','flathead','cardinal','goat'].includes(k)){
    fins=fin(`M100 61Q119 ${back-18} 156 ${back-15}Q166 ${back-3} 192 62ZM201 57Q204 ${back-10} 242 ${back-6}Q306 51 339 76Z`);
  }else{
    const x=k==='minnow'||k==='flying'?261:170;
    fins=fin(`M${x} ${back+18}q35 -56 72 -44q-10 15 34 51Z`);
  }
  if(['salmon','catfish','lantern','lizard'].includes(k))fins+=fin('M308 70q32 -36 42 -15l-4 18z');
  fins+=fin(`M226 ${belly-17}Q268 ${Math.min(173,belly+29)} 343 ${Math.min(167,belly+12)}L323 106Z`)+
    fin(`M116 ${belly-10}Q143 ${Math.min(176,belly+33)} 183 ${Math.min(171,belly+23)}L149 ${belly-13}Z`);
  if(k==='salmon')mark=line('M45 90Q183 80 367 91','#cd7575',14,.72)+freckles(63,52,40,266,42,'#193d4a',1.5);
  if(k==='lion')mark=stripes(15,32,24,10,light)+stripes(8,22,48,10,red);
  if(k==='soldier'||k==='goat')mark=many(5,i=>line(`M83 ${61+i*12}Q205 ${49+i*18} 404 ${83+i*3}`,light,3,.83));
  if(k==='cardinal')mark=many(3,i=>line(`M2 ${51+i*27}Q160 ${21+i*53} 413 ${71+i*21}`,red,9,.97))+dot(364,91,10,ink);
  if(k==='surgeon')mark=stripes(2,67,275,19,'#232e4b')+line('M335 95l31-5',light,6);
  if(k==='wrasse')mark=many(9,i=>line(`M6 ${42+i*10}q36 -5 60 0t66 -1t66 0t66 0t66 0t66 0`,'#f4896d',3,.92))+dot(187,62,10,ink);
  if(['grouper','rock','flathead','blenny'].includes(k))mark=stripes(6,86,50,21,'#62483b')+freckles(95,28,28,373,132,k==='blenny'?'#9ce7e5':'#d89150',2.8);
  if(['goby','loach','lizard','perch','damsel'].includes(k))mark=many(7,i=>tint(`M${73+i*43} 30q19 56 3 80q30-4 28-70Z`,ink,.58))+
    freckles(32,60,43,270,32,light,1.6);
  if(['herring','anchovy','minnow','flying'].includes(k))mark=line('M68 91Q219 86 404 91',light,9,.83);
  if(k==='lizard'||k==='catfish')mark+=line('M95 89Q216 85 400 93',ink,6,.7);
  if(k==='lantern')mark=many(22,i=>dot(48+i*13,100+20*Math.sin(i/22*Math.PI),2.6,'#cffefd'));
  if(k==='goat'||k==='cod')extra=line('M43 110q5 25 -28 41M49 111q9 21 -8 45',red,2.2);
  if(k==='catfish'||k==='loach')extra=many(3,i=>line(`M${6+i*6} 103q${5+i*8} 49 ${48+i*60} ${54-i*16}`,ink,2));
  if(k==='flying')pect=fin('M105 86Q157 48 382 10Q349 82 226 105L109 101Z','#83c1d1')+many(9,i=>line(`M108 92L${371-i*i*2.4} ${20+i*11}`,ink,1,.64));
  const outline=`M1 ${snout}Q${low?6:25} ${back+(low?0:12)} 105 ${back+2}C208 ${back-12} 310 ${90-base} 402 ${90-base}Q392 90 404 ${90+base}C302 ${90+base} 207 ${belly+9} 101 ${belly-2}Q33 ${belly-4} 1 ${snout}Z`;
  const gills=line(`M91 ${back+12}Q137 ${91-h*.2} 88 ${belly-7}`,ink,2.4,.78)+line(`M87 ${back+15}Q128 89 85 ${belly-8}`,light,1.7,.85);
  const torso=body(outline,mark,!['catfish','tuna','flathead','lizard','anchovy'].includes(k))+
    line('M110 83Q214 67 396 90',light,1.3,.65)+gills+eye(low?52:53,eyeY,huge?13:low?6:8)+
    line(`M3 ${snout}q${big?37:13} 9 ${big?78:33} ${big?-12:-3}`,'#1e3039',2.3)+
    (pect||fin(`M110 92Q135 89 191 ${92+h*.63}Q148 ${104+h*.71} 112 105Z`));
  return plate(k,palette,`<g transform="translate(${280-238*s} 0) scale(${s} 1)">${tail+fins+torso+extra}</g>`);
}

function specialized(k){
  const gold='#f5b940',ink='#173745',pale='#fff1c6';
  if(k==='dragon'||k==='hag'){
    const jaws=k==='dragon';
    return plate(k,jaws?'dusk':'sand',
      (jaws?fin('M335 80Q372 44 399 48L390 87M344 101L402 133L384 97M450 82L518 59L492 95L515 131L453 100Z'):
        fin('M330 97Q391 133 469 74Q546 56 512 95Q468 149 395 138Z'))+
      body(jaws?'M43 66L59 51Q102 33 149 60Q246 76 468 83L470 102Q309 121 127 121L60 121L34 103L95 96Z':
        'M23 95Q46 69 251 81Q358 86 403 110Q447 119 511 78Q463 137 407 133Q313 109 221 109Q22 129 23 95Z',
        jaws?many(31,i=>dot(118+i*11,112-i*.29,2.6,'#8bfbf6')):'',false)+
      (jaws?eye(82,66,8)+repeat(6,7,48,72,'M0 0l4 17 1-13',pale,2)+
        repeat(7,7,44,103,'M0 0l3-16 3 14',pale,2)+line('M60 116Q132 160 33 159',ink,1.7)+dot(34,159,5,'#6bbdae'):
        many(4,i=>line(`M26 96q${-21+i*6} ${i*29-49} 13 ${i*22-29}`,ink,2))+repeat(6,6,91,96,'M0 0l1 4',ink,2)));
  }
  if(k==='angler'||k==='frog'){
    const deep=k==='angler';
    return plate(k,deep?'dusk':'gold',
      fin('M321 90L397 61Q437 92 403 131L321 107Z M222 62Q301 1 321 62L352 88Z')+
      line('M217 51Q167-28 129 47',ink,3)+dot(129,49,8,deep?'#34b6c3':'#bb452d')+dot(130,48,4,pale)+
      body('M139 130L158 89Q168 42 229 44Q291 42 322 78L370 89L362 105Q325 104 314 129C282 164 163 172 139 130Z',
        freckles(86,130,39,174,141,deep?'#203245':'#a4562a',3),false)+eye(204,72,8)+
      form('M144 125Q158 80 184 78L180 102Q166 113 202 119Q174 139 144 125Z','#482830')+
      (deep?repeat(6,7,153,122,'M0 0l2 -14 4 10',pale,1.8):'')+
      fin('M229 93Q266 95 282 153L304 155L261 164Q231 134 229 110Z'));
  }
  if(k==='robin'||k==='bat'){
    const wings=k==='robin';
    return plate(k,wings?'red':'sand',
      fin('M388 76L486 54L469 94L486 129L384 105Z')+
      (wings?fin('M133 59L180 13L221 60L234 26L372 73L308 93Z'):'')+
      body('M59 104Q89 43 177 42Q203 44 280 67Q332 81 426 80L426 102L238 121Q132 151 59 104Z',
        freckles(55,85,40,284,78,'#a45636',3))+
      eye(135,64,8)+line('M62 104l49-9M166 60l-8 41',ink,2)+
      (wings?fin('M162 95Q247 75 338 116Q302 182 211 151L160 108Z','#23687d')+
        many(6,i=>line(`M166 102L${328-i*19} ${124+i*6}`,'#67cecf',2.1)):
        fin('M176 100Q257 109 262 151L228 152L241 162L210 161L163 115Z'))+
      repeat(3,12,148,119,'M0 0q-4 20 -38 32',ink,2.2));
  }
  if(k==='box'||k==='hatchet'){
    const box=k==='box';
    return plate(k,box?'lemon':'silver',
      fin('M341 81L435 49Q473 93 437 132L343 105Z M270 82L330 18L317 84Z M263 103L321 153L307 96Z')+
      body(box?'M110 103L157 49Q169 40 211 39L280 43L342 80L379 83L379 100L276 135L176 137L112 117Z':
        'M105 49L134 65L221 63L251 42L278 78L379 84L380 100Q264 100 237 147L160 153L116 115L116 79Z',
        box?freckles(88,130,37,191,109,'#684120',3.5):repeat(11,8,151,72,'M0 0l19 77','#627d85',2))+
      (box?line('M118 109l16 1M127 88L307 100L337 81',ink,1):many(11,i=>dot(157+i*7,136,2.8,pale)))+
      eye(box?162:142,box?59:77,box?9:13)+fin('M205 91L255 88L231 111L206 100Z'));
  }
  if(['shark','hammer','whale'].includes(k)){
    const hammer=k==='hammer',large=k==='whale';
    return plate(k,large?'dusk':'silver',
      form('M161 63L229 10Q216 52 269 65M318 64L349 41Q353 59 376 68M289 116l59 21 -11-31M351 103l42 18 -11-22','url(#fin)')+
      body('M29 96Q58 63 151 57Q231 46 392 78L426 80Q461 64 514 12Q502 52 469 84L453 93L483 148Q450 144 423 101C328 106 194 137 108 116L50 106Z',
        (large?freckles(150,33,48,413,85,pale,1.9):'')+tint('M20 98Q165 81 214 105Q326 110 451 91L415 152H18Z','#f8f3db',.88),false)+
      form('M146 99Q171 134 247 161L197 105','url(#fin)')+
      repeat(5,8,95,73,'M0 0q-6 14 3 25',ink,2)+
      line('M38 100q16 9 46 0',ink,2.5)+
      (hammer?form('M88 70L59 76Q47 17 28 36L16 135Q36 162 65 106L86 104')+eye(34,122):eye(65,84,4.6)));
  }
  if(k==='ray'){
    return plate(k,'dusk',
      line('M282 103Q350 98 381 135T530 95',ink,3)+
      body('M125 14Q184 44 238 61Q318 58 350 97Q315 130 238 125Q170 154 129 168Q173 127 139 114L92 91L136 74Q158 55 125 14Z',
        freckles(65,152,36,150,114,'#94ccce',2.5),false)+
      line('M159 73Q211 38 306 90M159 111Q235 148 306 94M202 91Q307 102 335 96','#9ec2c5',2)+
      eye(155,79,4)+eye(155,105,4)+dot(166,78,4,'#243c48')+dot(166,106,4,'#243c48'));
  }
  if(k==='eel'||k==='rattail'){
    const tail=k==='rattail';
    return plate(k,tail?'dusk':'sea',
      fin(tail?'M84 66L140 20L162 77L220 59Q255 29 348 74L489 97L314 105L237 150L118 122Z':
        'M110 73Q150 16 240 63Q341 129 410 61Q473 10 522 71L484 93Q415 100 380 139Q293 167 196 98Z')+
      body(tail?'M33 111Q45 42 126 57C230 55 314 103 525 94Q427 107 284 111Q91 158 33 111Z':
        'M25 93Q100 13 243 81Q333 132 398 83Q451 35 526 73Q454 59 407 101Q338 163 221 118Q135 91 56 109Z','',false)+
      eye(74,tail?90:77,tail?11:5)+line('M34 99q25 10 56-11',ink,2.6)+line('M108 74q10 14 2 24',ink,2)+
      (tail?fin('M128 89l77 29 -54 2Z'):''));
  }
  if(k==='pipe'||k==='needle'||k==='marlin'){
    const bill=k==='marlin',tube=k==='pipe';
    const face=tube?'M24 85L91 81L108 69Q158 67 191 75L446 87L448 98Q387 98 131 106L90 95L24 95Z':
      bill?'M18 78L113 83Q231 28 368 78L446 84L446 99Q205 136 115 97L36 91L123 88Z':
        'M18 87L118 80Q235 61 446 86L446 98Q219 121 117 97L18 97Z';
    return plate(k,tube?'gold':'blue',
      fin(bill?'M426 87L514 20Q438 90 517 157L424 97Z':tube?'M437 88Q504 50 533 85Q508 118 442 97Z':'M433 86L523 50L488 90L529 130L436 98Z')+
      fin(bill?'M145 80Q174 2 288 18Q350 21 371 81M302 108L381 144L344 99Z':tube?'M173 78Q208 29 276 79Z':'M364 83Q396 54 431 60L422 88M337 104L416 125L403 94Z')+
      body(face,tube?repeat(33,10,134,57,'M0 0l5 51','#8a5534',1.6):line('M116 91L452 93',pale,2),false)+
      eye(tube?111:137,tube?83:86,5.8)+line('M25 91L121 91',ink,1.4)+
      fin(bill?'M173 91L258 141L186 104Z':'M151 87L190 112L156 102Z'));
  }
  if(k==='horse'){
    return plate(k,'gold',
      fin('M296 62Q341 51 327 101L294 94Z')+
      body('M210 56L245 40Q246 27 263 24L266 9L276 15L290 6L288 24Q323 44 298 77Q296 95 280 116Q269 145 302 153Q325 159 326 143Q325 132 315 134Q303 138 313 145Q306 149 305 139Q309 123 328 133Q349 164 301 169Q255 165 252 121Q222 96 270 60Q265 47 255 56L217 69Z',
        repeat(9,12,225,20,'M0 0l25 140','#964518',2),false)+
      line('M276 30Q303 48 274 82T267 138M250 84l46 8M244 98l48 7M250 111l30 7M255 123l23 5M260 137l18 2',pale,2.5)+
      eye(261,37,6)+line('M212 62l16-5',ink,1.7)+fin('M270 54Q280 71 296 55L275 47Z'));
  }
  if(k==='ribbon'){
    return plate(k,'silver',
      fin('M77 72L82 21L88 65L95 30L105 65Q180 22 298 72Q396 125 536 69Q459 138 271 103L119 88Z')+
      body('M22 95L69 70Q185 40 290 86Q397 135 541 69Q445 145 306 118Q188 87 52 111Z',
        line('M74 86Q195 61 289 99Q397 134 477 101',pale,4),false)+
      eye(69,85,6)+line('M25 98l60-2M84 73q19 10 10 28',ink,1.9));
  }
  if(k==='flat'){
    return plate(k,'sand',
      fin('M369 75L481 55Q504 94 481 135L376 104Z')+
      fin('M75 87Q161 -38 380 52L427 91Q384 164 245 166Q127 179 75 87Z')+
      body('M72 94Q178 -8 392 77L423 81L423 106Q181 200 72 94Z',
        freckles(115,87,21,331,142,'#614334',3.3)+freckles(105,95,27,317,126,'#fbe6ba',1.7))+
      line('M140 84Q190 54 244 92L413 96',pale,2)+eye(114,83,7)+eye(129,68,7)+
      line('M79 98Q110 110 114 98M130 90Q164 111 146 123',ink,2)+fin('M161 96Q188 72 217 94L173 103Z'));
  }
  if(k==='puffer'){
    return plate(k,'sea',
      fin('M342 83L471 46Q499 79 483 133L350 101ZM290 55L340 16L360 78ZM298 126L345 156L358 98Z')+
      body('M79 91Q86 33 164 34Q237 22 352 76L399 83V103Q326 105 272 136Q146 171 79 108L89 102Z',
        freckles(120,84,22,299,81,'#19504d',2.4)+freckles(80,98,34,252,51,pale,1.5),false)+
      line('M85 101l20-1M150 77q18 7 9 31',ink,2.3)+eye(124,72,11)+fin('M167 88Q240 72 214 123Q171 113 167 99Z',gold));
  }
  if(k==='butterfly'||k==='trigger'){
    const spotted=k==='butterfly';
    return plate(k,spotted?'lemon':'sea',
      fin('M345 79L424 51Q448 83 424 130L348 103Z',gold)+
      fin(spotted?'M200 52Q266 -8 363 23L387 74L346 89L383 142Q308 184 203 137Z':
        'M210 51L228 8L244 52Q351 -2 389 66L341 92L383 146Q306 161 235 135Z')+
      body('M125 105L154 90Q188 32 237 30Q318 18 375 79L398 82L397 105Q302 178 212 137L150 110Z',
        spotted?stripesButterfly():repeat(7,19,220,44,'M30 0L0 81',pale,3))+
      line('M125 104l22-2M210 60q28 27 3 62',ink,2)+eye(188,76,8)+fin('M229 88Q284 76 291 106L236 105Z',gold));
  }
}

function stripesButterfly(){
  return repeat(9,13,202,24,'M12 0L56 52L6 121','#fdf1bf',6)+
    line('M185 25Q178 90 206 146M327 8Q356 67 350 157','#28334a',24)+dot(312,51,13,'#fff5de')+dot(312,51,10,'#233441');
}

export function fishShape(family,order,genus){
  const type=byGenus(genus)??byFamily(family)??byOrder(order);
  if(!type)return null;
  return plans[type]?fusiform(type):specialized(type)??null;
}
