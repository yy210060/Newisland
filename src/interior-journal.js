// One clipping per kind, in journal order. Routine shifts and other visits
// fill vacant space without displacing friends, outings or purchases.
export function journalCards(events) {
  const cards = new Map();
  for (const event of events) {
    if (event.kind==='excursion' && !cards.has(event.site)) cards.set(event.site,event);
    if (['friend','hobby','ride','trip','shop','visit','work'].includes(event.kind) &&
        !cards.has(event.kind)) cards.set(event.kind,event);
  }
  const priority = kind => kind==='excursion'?-1:kind==='work'?2:kind==='visit'?1:0;
  return [...cards.values()].sort((a,b)=>priority(a.kind)-priority(b.kind)).slice(0,5);
}

const paper='#fff5dc', ink='#25455b', gold='#efb646', sky='#9dd5de', red='#bc5341';
const dyes=['#418576','#a54955','#ca8335','#507a9a','#836085','#346875','#bf6044'];

// All pieces share the removable rear wall. The rail sits on the cap above
// the two windows, well behind the resident's display and souvenir cabinets.
export function journalWall(k, floor, z, events, wood, trim, tint) {
  const cards=journalCards(events);
  if (!cards.length) return;
  const width=cards.length*.74+.2;
  const frame=(y,dz,w,h,d,color)=>k.part('box',0,floor+y,z+dz,w,h,d,color,0,0,'timber');
  frame(1.655,0,width,.84,.085,wood);
  frame(1.66,.047,width-.09,.737,.016,'#946c49');
  for (const y of [1.282,2.036]) frame(y,.044,width+.027,.063,.131,trim);
  frame(1.955,.071,width-.07,.017,.02,paper);
  k.lamp(0,floor+2,z+.102,width-.095,.018,.019,'#ffe6b2');
  cards.forEach((event,index)=>{
    const x=(index-(cards.length-1)/2)*.74;
    const cy=floor+1.655+(index%2?.014:-.014);
    const box=(dx,dy,w,h,color,layer=0)=>k.part('box',x+dx,cy+dy,z+.11+.014*layer,w,h,.012,color);
    const disc=(dx,dy,w,h,color,layer=1)=>k.part('sphere',x+dx,cy+dy,z+.11+.014*layer,w,h,.019,color);
    const ring=(dx,dy,w,h,color)=>k.part('hoop',x+dx,cy+dy,z+.137,w,h,.085,color);
    k.part('box',x,cy,z+.084,.64,.57,.031,paper);
    box(0,.023,.572,.414,sky);
    box(-.123,-.233,.292,.019,'#92785c');
    box(.214,-.233,.105,.036,tint);
    k.part('box',x,cy+.283,z+.119,.058,.115,.061,gold,0,0,'timber');
    k.part('sphere',x,cy+.304,z+.153,.031,.031,.023,ink);
    const {kind,friend,mode,place,product}=event;
    if (kind==='excursion' && event.site==='qixing') {
      // A lit paper lantern and a cup of oolong under the eaves.
      box(0,.137,.568,.088,'#31735e',1);
      disc(-.154,.021,.117,.179,'#da4431',2);
      box(-.154,-.096,.022,.053,gold,3);
      ring(.18,-.047,.101,.101,paper);
      disc(.085,-.056,.195,.143,paper,3);
      disc(.085,-.003,.193,.042,'#985227',4);
      box(.085,-.134,.269,.023,ink,4);
    } else if (kind==='excursion' && event.site==='shamao') {
      for(const side of [-1,1])disc(.148*side,-.046,.245,.307,side<0?'#275751':'#537b61');
      box(0,-.015,.11,.289,paper,2);
      disc(0,-.135,.543,.094,'#31a3ab',3);
      disc(.021,-.113,.215,.047,paper,4);
    } else if (kind==='excursion' && event.site==='hehuan') {
      disc(.168,.116,.111,.111,gold);
      for(const [x,y] of [[-.127,-.049],[.055,-.091]])disc(x,y,.286,.397,'#5d7a80',2);
      box(-.126,.016,.118,.293,paper,3);
      box(-.126,-.046,.044,.107,ink,4);
      disc(.121,-.126,.29,.09,paper,4);
    } else if (kind==='excursion') {
      disc(.132,.098,.116,.116,gold);
      for(const [dx,dy,c] of [[.054,-.069,'#496865'],[-.127,-.083,'#2a5a48']])
        disc(dx,dy,.309,.209,c,2);
      box(.013,-.084,.32,.114,red,3);
      for(const x of [-.092,.012,.116])box(x,-.068,.071,.047,paper,4);
      box(.013,-.021,.349,.023,ink,5);
    } else if (kind==='friend') {
      for (const side of [-1,1]) {
        const u=side*.11;
        const shirt=side===-1?tint:dyes[parseInt(friend?.slice(-2),10)%dyes.length]??red;
        disc(u,-.092,.22,.172,shirt);
        disc(u,.076,.163,.179,ink);
        disc(u,.046,.137,.129,'#ffd4a2',2);
        for (const dx of [-.029,.029]) disc(u+dx,.054,.016,.022,ink,3);
      }
    } else if (kind==='ride') {
      if (mode==='plane') {
        disc(0,0,.459,.078,paper);
        box(-.026,.019,.092,.313,paper,2);
        box(-.189,.013,.052,.142,red,2);
      } else if (mode==='bike' || mode==='motorcycle') {
        for (const side of [-1,1]) ring(side*.153,-.074,.145,.145,ink);
        box(0,-.021,.315,mode==='bike'?.032:.084,red,3);
        box(.139,.014,.024,.146,ink,4);
        box(-.093,.073,.111,.025,ink,3);
      } else if (mode==='duck') {
        disc(0,-.07,.39,.17,gold);
        disc(.1,.062,.169,.17,gold,2);
        disc(.119,.083,.024,.024,ink,3);
        box(.198,.034,.078,.029,red,3);
      } else if (mode) {
        const rail=mode==='rail';
        box(0,.023,.438,.21,rail?paper:mode==='west-bus'?gold:tint,1);
        for(const u of [-.139,0,.139]) box(u,.051,.105,.085,ink,2);
        box(0,-.036,.437,.023,rail?red:paper,2);
        for(const u of [-.141,.141]) disc(u,-.091,.072,.072,ink,2);
        if(rail) box(0,-.137,.514,.014,ink,3);
      } else {
        box(0,.01,.431,.193,paper,1);
        box(-.107,.01,.05,.189,red,2);
        box(.066,.043,.192,.017,ink,2);
      }
    } else if (kind==='shop' || kind==='work') {
      const work=kind==='work';
      ring(0,.052,.16,.156,ink);
      box(0,-.043,work?.39:.31,.209,work?ink:dyes[product]??tint,3);
      if(work) box(0,-.043,.061,.036,gold,4);
      else if (product===1) {
        for(const side of [-1,1]) box(.051*side,-.05,.088,.096,paper,4);
      } else if(product===2) box(0,-.045,.173,.073,paper,4);
      else if(product===0) {
        disc(0,-.045,.136,.14,paper,4);
        box(0,-.085,.054,.062,ink,5);
      }
    } else if (kind==='trip' && place==='plaza') {
      for (const side of [-1,1]) {
        const u=.107*side, v=-.057*side;
        const bubble=side===1?ink:paper;
        disc(u,v,.268,.169,bubble,side===1?3:1);
        box(u*1.33,v-.071,.051,.087,bubble,side===1?3:1);
        for (const dot of [-1,0,1]) disc(u+dot*.057,v,.022,.022,gold,side===1?4:2);
      }
    } else if (kind==='trip' && place==='souvenir-shop') {
      disc(0,-.047,.227,.237,red);
      box(0,.08,.116,.113,red,2);
      box(0,.131,.157,.031,ink,3);
      for (const y of [-.053,-.003]) box(0,y,.222,.023,paper,3);
    } else if (kind==='hobby' && place==='court') {
      disc(0,0,.286,.286,'#e7883d');
      ring(0,0,.132,.282,ink);
      box(0,0,.276,.018,ink,3);
    } else if (kind==='hobby' && place==='wheel') {
      ring(0,.025,.294,.294,ink);
      for (let i=0;i<8;i++) disc(.146*Math.cos(i*Math.PI/4),.025+.146*Math.sin(i*Math.PI/4),.056,.056,i%2?gold:red,3);
    } else {
      // A pictorial emblem, not a photograph of an inferred destination.
      const water=['beach','harbor'].includes(place);
      disc(.144,.117,.125,.125,gold);
      box(0,-.122,.57,.121,water?'#317b9d':'#4f9376',1);
      if (kind==='visit') {
        box(-.067,.014,.233,.161,paper,2);
        box(-.067,.068,.263,.109,red,3);
        box(-.069,-.023,.059,.088,ink,3);
        disc(.109,-.088,.128,.119,tint,3);
        disc(.109,.001,.087,.087,ink,4);
      } else if (water) {
        for(const u of [-.12,.117]) box(u,-.114+u*.139,.143,.021,paper,2);
      } else {
        box(-.115,-.032,.032,.155,ink,2);
        disc(-.115,.067,.182,.178,tint,3);
      }
    }
  });
}
