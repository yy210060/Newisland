import {BoxGeometry,BufferAttribute,Color,CylinderGeometry,ExtrudeGeometry,Shape,SphereGeometry} from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const ink='#20394b',slate='#456477',brass='#e7aa4c',paper='#fff1ce',red='#e75b42';
const jade='#158881',mint='#89dfbe',sky='#52b3d3',plum='#9d5483',wood='#994832';
const gold='#ffd976',white='#fffbed',olive='#60814a',steel='#a9bcc5';
const sides=[-1,1],halfPi=Math.PI/2;

// Enamel miniatures, facing +Z. The single shared front button has a lit
// rim at night. No point lights or textures, only two draws per visible pose.
export function exhibitGeometry(id,on){
  const body=[],lamps=[],tint=new Color();
  function add(shape,c,x,y,z,roll=0,tilt=0,lit=false){
    const g=shape.index?shape.toNonIndexed():shape;
    g.deleteAttribute('uv');
    const rgb=new Float32Array(g.attributes.position.count*3);
    tint.set(c);
    for(let i=0;i<rgb.length;i+=3)tint.toArray(rgb,i);
    g.setAttribute('color',new BufferAttribute(rgb,3));
    g.rotateX(tilt).rotateZ(roll).translate(x,y,z);
    (lit?lamps:body).push(g);
  }
  function box(c,x,y,z,w,h,d,a=0,lit=false){
    add(new BoxGeometry(w,h,d),c,x,y,z,a,0,lit);
  }
  function shell(c,x,y,z,w,h,d,r=.03,a=0){
    add(new RoundedBoxGeometry(w,h,d,1,r),c,x,y,z,a);
  }
  function disc(c,x,y,z,r,d=.025,lit=false){
    add(new CylinderGeometry(r,r,d,r>.15?32:16),c,x,y,z,0,halfPi,lit);
  }
  function post(c,x,y,z,r,h,top=r){
    add(new CylinderGeometry(top,r,h,14),c,x,y,z);
  }
  function bead(c,x,y,z,r){
    add(new SphereGeometry(r,12,8),c,x,y,z);
  }
  function bar(c,x,y,x2,y2,z,w=.025,d=w){
    box(c,(x+x2)/2,(y+y2)/2,z,Math.hypot(x2-x,y2-y),w,d,Math.atan2(y2-y,x2-x));
  }
  function hand(c,x,y,z,a,length,w){
    bar(c,x,y,x+Math.sin(a)*length,y+Math.cos(a)*length,z,w);
  }

  // A weighted shoe, split bronze legs and a tactile control on the fascia.
  shell(ink,0,.046,0,.83,.136,.47,.034);
  shell(brass,0,.126,0,.75,.038,.40,.016);
  for(const s of sides){
    bar(slate,s*.225,.13,s*.325,.53,0,.102,.17);
    bar(brass,s*.225,.13,s*.325,.53,.089,.032,.014);
  }
  shell(ink,0,.546,0,1.11,.144,.51,.043);
  shell(brass,0,.636,0,1.09,.039,.48,.017);
  disc(ink,0,.536,.225,.098,.056);
  disc(on?mint:gold,0,.536,.255,.076,.016,true);
  disc(on?jade:red,0,.536,.268,.049,.02);
  for(const s of sides)disc(brass,s*.46,.55,.248,.018,.018);

  switch(id){
    case 'soochow':{
      // A linen-bound volume opens flat across the reading stand.
      for(const s of sides)bar(wood,s*.32,.654,0,.84,-.065,.062,.085);
      if(on){
        for(const s of sides){
          const a=s*.12;
          shell(jade,s*.243,1.128,-.026,.50,.614,.11,.021,a);
          shell(paper,s*.228,1.131,.045,.452,.545,.067,.014,a);
          for(let i=0;i<5;i++)box(i?slate:wood,s*.226,1.30-.072*i,.084,i===4?.21:.31,i?.012:.027,.01,a);
        }
        box(red,.106,1.242,.099,.054,.34,.017);
      }else{
        shell(jade,0,1.126,0,.59,.676,.174,.029);
        post(ink,-.251,1.126,0,.061,.677);
        box(brass,-.166,1.126,.09,.012,.654,.015);
        disc(brass,.046,1.194,.099,.132);
        disc(paper,.046,1.194,.113,.099);
        for(const x of [.02,.072])box(jade,x,1.194,.128,.040,.091,.014);
        box(paper,.046,.975,.093,.216,.023,.014);
        box(red,.13,.783,.018,.065,.103,.018);
      }
      break;
    }
    case 'gender':{
      // The same two posts carry the same work badges; only the pay differs.
      for(const s of sides){
        const x=s*.245,c=s<0?plum:jade,n=on?5:s<0?3:6;
        post(ink,x,.691,0,.190,.071);
        for(let i=0;i<n;i++){
          post(i%2?brass:gold,x,.757+i*.07,0,.163,.062);
          box(wood,x+.05,.757+i*.07,.156,.011,.034,.009);
        }
        const top=.729+n*.07;
        post(c,x,top+.081,0,.163,.166,.104);
        bead(paper,x,top+.237,0,.096);
        box(white,x,top+.088,.141,.104,.065,.02);
        box(ink,x,top+.088,.155,.07,.013,.01);
      }
      break;
    }
    case 'justice':{
      post(ink,0,.716,0,.171,.129,.105);
      post(brass,0,1.075,-.027,.039,.676);
      bead(brass,0,1.45,-.027,.056);
      const dy=on?0:.113;
      bar(ink,-.39,1.31-dy,.39,1.31+dy,.023,.054,.071);
      disc(brass,0,1.31,.063,.078,.034);
      for(const s of sides){
        const x=s*.346,y=1.31+s*dy*.887;
        for(const u of sides)bar(brass,x,y,x+u*.165,y-.352,.014,.014);
        post(jade,x,y-.397,.014,.093,.087,.177);
        post(brass,x,y-.352,.014,.182,.026);
        bead(red,x,y,.023,.034);
      }
      break;
    }
    case 'migration':{
      // The interpreter connects two speech channels.
      shell(ink,0,1.049,-.089,.743,.796,.15,.047);
      shell(slate,0,1.088,-.008,.66,.621,.039,.018);
      disc(brass,0,.721,.001,.034);
      for(const s of sides){
        const x=s*.195,y=1.083-s*.15;
        if(s===1&&!on)continue;
        shell(s<0?paper:mint,x,y,.045,.562,.24,.072,.036);
        box(s<0?paper:mint,x+s*.133,y-.11,.048,.102,.101,.048,.785);
        for(let i=-2;i<=2;i++)box(s<0?ink:jade,x+i*.063,y,.088,.028,[.065,.123,.17,.08,.102][i+2],.018,0,on);
      }
      break;
    }
    case 'disability':{
      // Side view of the threshold and the hinged ramp.
      shell(jade,.347,.765,0,.356,.232,.378,.02);
      shell(ink,.366,1.136,-.026,.346,.529,.19,.028);
      box(mint,.35,1.181,.079,.238,.30,.032);
      disc(brass,.435,1.075,.105,.023);
      const endX=on?-.491:.169,endY=on?.685:1.541;
      bar(brass,.169,.881,endX,endY,.008,.043,.343);
      for(let i=1;i<8;i++)box(ink,.169+(endX-.169)*i/8,.881+(endY-.881)*i/8,.182,.015,.036,.011,on?.289:halfPi);
      // A large rear wheel, a small caster and an angled backrest.
      const x=on?-.044:-.376,y=on?.968:.78,axle=y-(on?.024:.055);
      disc(ink,x,y,.194,.122,.044);
      disc(white,x,y,.220,.086);
      disc(sky,x,y,.236,.046);
      disc(ink,x+.177,axle,.202,.045);
      bar(sky,x-.046,y+.043,x+.135,y+.043,.156,.031);
      bar(sky,x-.046,y+.043,x-.101,y+.224,.156,.031);
      bar(sky,x+.135,y+.043,x+.177,axle,.156,.025);
      break;
    }
    case 'children':{
      post(jade,-.227,.794,0,.138,.277,.094);
      bead('#e8a173',-.227,1.041,0,.123);
      bead(wood,-.262,1.113,-.018,.118);
      disc(ink,-.158,1.065,.104,.014);
      bar(jade,-.149,.886,-.013,.979,0,.05);
      bead('#e8a173',-.014,.979,0,.04);
      post(ink,.256,.678,0,.148,.043);
      post(slate,.256,.799,0,.034,.228);
      const h=on?1.028:1.421;
      post(brass,.256,(h+.864)/2,0,.022,h-.864);
      bar(ink,.256,h,.025,h,0,.056);
      disc(brass,.256,h,.017,.043);
      bead(ink,.029,h,0,.08);
      disc(on?mint:red,.029,h,.073,.026,.016,true);
      break;
    }
    case 'expression':{
      const a=on?.82:-.82;
      hand(steel,0,1.194,-.101,a,.46,.021);
      bead(red,Math.sin(a)*.46,1.194+Math.cos(a)*.46,-.101,.033);
      shell(red,0,.937,0,.932,.561,.356,.057);
      disc(ink,-.213,.934,.174,.199,.054);
      disc(slate,-.213,.934,.203,.161);
      for(let j=-2;j<=2;j++)box(ink,-.213,.934+j*.054,.223,.298-Math.abs(j)*.032,.019,.021);
      shell(ink,.212,1.051,.181,.378,.154,.049,.015);
      for(let i=-3;i<=3;i++)box(white,.212+i*.043,1.074,.209,.008,i%2?.025:.042,.011);
      box(gold,.212+(on?.115:-.115),1.049,.222,.021,.118,.018,0,true);
      for(const x of [.116,.313]){
        disc(ink,x,.826,.189,.074,.076);
        disc(brass,x,.826,.228,.056);
        hand(ink,x,.826,.249,a,.046,.012);
      }
      break;
    }
    case 'labor':{
      const y=1.054;
      for(const s of sides)post(slate,.189*s,.75,0,.042,.19);
      disc(ink,0,y,0,.36,.236);
      disc(brass,0,y,.112,.333,.045);
      disc(paper,0,y,.14,.303,.022);
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6;
        box(ink,.261*Math.sin(a),y+.261*Math.cos(a),.158,.021,.048,.018,-a);
      }
      hand(ink,0,y,.183,on?Math.PI:-halfPi,.166,.043);
      hand(red,0,y,.214,0,.237,.023);
      disc(ink,0,y,.236,.034);
      shell(on?jade:red,.369,.829,.104,.178,.337,.097,.018);
      box(ink,.369,.984,.113,.131,.041,.061);
      box(paper,.369,on?1.152:1.032,.117,.109,on?.304:.073,.016);
      if(on)for(let i=0;i<3;i++)box(jade,.37,1.23-i*.056,.13,.076,.016,.009);
      break;
    }
    case 'indigenous':{
      // A schematic relief map, not a depiction of any named community.
      shell(ink,0,1.066,-.116,.987,.817,.151,.036);
      box(mint,0,1.066,-.019,.897,.735,.053);
      for(const s of sides){
        const x=.264*s,y=1.066+.126*s;
        for(let i=0;i<3;i++)disc([olive,jade,paper][i],x,y,.028+i*.035,.184-i*.061,.039);
      }
      bar(sky,-.106,1.43,.087,1.041,.026,.056);
      bar(sky,.087,1.041,-.081,.706,.026,.056);
      if(on){
        for(let i=0;i<=9;i++)disc(gold,-.281+i*.062,1.223-i*.033+.052*Math.sin(i*.61),.126,.019);
        for(const s of sides){
          const x=s*.283,y=1.061-.182*s;
          box(paper,x,y,.123,.154,.132,.075);
          box(wood,x,y-.027,.164,.041,.078,.013);
          for(const u of sides)bar(wood,x,y+.138,x+u*.104,y+.049,.121,.038,.115);
        }
      }
      break;
    }
    case 'housing':{
      shell(paper,0,.899,0,.722,.491,.374,.026);
      for(const s of sides){
        bar(red,0,1.421,s*.456,1.109,0,.087,.469);
        box(ink,s*.227,.949,.192,.189,.196,.028);
        box(on?gold:slate,s*.227,.949,.211,.152,.159,.017,0,on);
        box(ink,s*.227,.949,.223,.015,.165,.011);
        box(ink,s*.227,.949,.223,.153,.015,.011);
        const shade=on?1.049:.929;
        box(wood,s*.227,(shade+1.068)/2,.238,.204,1.068-shade,.019);
        box(jade,s*.227,shade,.246,.213,.027,.033);
      }
      const gable=new Shape();
      gable.moveTo(-.356,0);
      gable.lineTo(0,.259);
      gable.lineTo(.356,0);
      add(new ExtrudeGeometry(gable,{depth:.36,bevelEnabled:false}),wood,0,1.12,-.18);
      disc(ink,0,1.222,.188,.061);
      disc(on?gold:slate,0,1.222,.204,.042,.018,on);
      box(jade,0,.827,.201,.164,.334,.045);
      disc(brass,.047,.824,.229,.018);
      break;
    }
    case 'environment':{
      const x=-.121,y=1.156;
      post(slate,x,.92,-.031,.063,.531,.022);
      for(let i=0;i<3;i++){
        const a=i*2*Math.PI/3+(on?1.048:0);
        hand(jade,x,y,.042,a,.358,.063);
        box(paper,x+.19*Math.sin(a),y+.19*Math.cos(a),.05,.091,.168,.068,-a);
      }
      disc(brass,x,y,.08,.073,.099);
      for(let i=0;i<3;i++){
        const h=.734+i*.058;
        post(ink,.169+i*.124,(.655+h)*.5,.07,.022,h-.655);
        disc(on?gold:steel,.169+i*.124,h,.078,.048,.069,on);
      }
      break;
    }
  }
  const count=list=>list.reduce((sum,g)=>sum+g.attributes.position.count,0);
  const geometry=mergeGeometries([...body,...lamps]);
  const offset=count(body);
  geometry.addGroup(0,offset,0);
  geometry.addGroup(offset,count(lamps),1);
  return geometry;
}
