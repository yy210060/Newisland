import {
  BufferGeometry,Color,CylinderGeometry,Euler,Float32BufferAttribute,Group,
  Mesh,MeshStandardMaterial,Quaternion,SphereGeometry,Vector3
} from 'three';
import {furnishingById,palettes} from './furnishings.js';

// The catalogue holds no meshes. Only objects actually in a room are built.
// Batch each item's solids into a single indexed, vertex-coloured surface.
// Authors use a normalized cabinet (x,z = ±.5, y = 0…1), with +z as front.
const tau=2*Math.PI,half=Math.PI/2,sides=[-1,1];
const ink='#283646',gold='#d9a04d',ivory='#ffefd2',white='#fffafa',teal='#418d92',
  cherry='#c84e42',lemon='#f7cb52',green='#719653',clay='#b65a41',sea='#436f98',
  metal='#80959f',leaf='#388255',page='#efdaac',soil='#54352a',sky='#98d6dc',rose='#e59087';
const paints=[cherry,gold,teal,sea,ivory,green,rose,ink];
const sphere=new SphereGeometry(.5,9,6);
const drum=new CylinderGeometry(.5,.5,1,12);
const bell=new CylinderGeometry(.27,.5,1,12);
const peak=new CylinderGeometry(0,.5,1,10);
const stick=new CylinderGeometry(.5,.5,1,6);
const axis=new Vector3(0,1,0);
const owners=new WeakMap();

function workshop(item,palette,color,on){
  const pos=[],tints=[],index=[];
  const {variant:n,w:width,d:depth,h:height}=item;
  const {curtain,accent}=palette;
  const c=color||accent;
  const tint=new Color();
  const mix=(a,b,u)=>'#'+new Color(a).lerp(new Color(b),u).getHexString();
  const wood=color?mix(palette.wood,color,.72):palette.wood;
  const deep=mix(c,ink,.48),soft=mix(c,white,.44),trim=mix(wood,ink,.44);
  const tones=[c,ivory,deep,gold,cherry,teal,wood,soft];
  const swatch=i=>tones[(n+i)%tones.length];
  const point=new Vector3(),angle=new Euler(),q=new Quaternion(),v=new Vector3();
  function vertex(x,y,z,X,Y,Z){
    point.set(x,y,z).applyQuaternion(q);
    pos.push(X+point.x,Y+point.y,Z+point.z);
    const ao=.82+.18*Math.min(1,Y+point.y+.02);
    tints.push(tint.r*ao,tint.g*ao,tint.b*ao);
  }
  function box(x,y,z,w,h,d,paint,roll=0,yaw=0,pitch=0){
    tint.set(paint);q.setFromEuler(angle.set(pitch,yaw,roll));
    const start=pos.length/3;
    const r=.16*Math.min(w,h,d);
    for(let layer=0;layer<4;layer++){
      const edge=layer===0||layer===3;
      const a=w/2-(edge?r*.58:0),b=d/2-(edge?r*.58:0);
      const e=edge?r*.59:r,Y=(h/2-(edge?0:r))*(layer<2?-1:1);
      for(const [X,Z] of [[a,b-e],[a-e,b],[-a+e,b],[-a,b-e],[-a,-b+e],[-a+e,-b],[a-e,-b],[a,-b+e]])
        vertex(X,Y,Z,x,y,z);
      if(layer){
        const base=start+(layer-1)*8;
        for(let i=0;i<8;i++){
          const a=base+i,b=base+(i+1)%8;
          index.push(a,a+8,b,b,a+8,b+8);
        }
      }
    }
    for(let i=1;i<7;i++)index.push(start,start+i,start+i+1,start+24,start+i+25,start+i+24);
  }
  function solid(shape,x,y,z,w,h,d,paint){
    tint.set(paint);
    const base=pos.length/3,a=shape.attributes.position.array;
    for(let i=0;i<a.length;i+=3)vertex(a[i]*w,a[i+1]*h,a[i+2]*d,x,y,z);
    for(const i of shape.index.array)index.push(base+i);
  }
  function make(shape){
    return (x,y,z,w,h,d,paint,roll=0,yaw=0,pitch=0)=>{
      q.setFromEuler(angle.set(pitch,yaw,roll));
      solid(shape,x,y,z,w,h,d,paint);
    };
  }
  const oval=make(sphere),disc=make(drum),cone=make(bell),tip=make(peak);
  const face=(x,y,z,w,h,d,paint)=>disc(x,y,z,w,d,h,paint,0,0,half);
  function rod(x,y,z,a,b,g,r,paint){
    v.set(a-x,b-y,g-z);
    const length=v.length();
    if(length<1e-6)return;
    q.setFromUnitVectors(axis,v.normalize());
    solid(stick,(x+a)/2,(y+b)/2,(z+g)/2,r,length,r,paint);
  }
  function legs(h,paint=wood,slant=0,r=.065,x=.41,z=.39){
    for(const i of sides)for(const j of sides){
      rod((x+slant)*i,0,(z+slant)*j,x*i,h,z*j,r,paint);
    }
  }
  function wheel(x,y,z,s,paint=ink){
    face(x,y,z,s,s,.08,paint);
    face(x,y,z+.045,s*.63,s*.63,.025,metal);
    face(x,y,z+.063,s*.24,s*.24,.028,gold);
  }
  function stars(x,y,z,r,count=5){
    for(let j=0;j<count;j++){
      const a=j*tau/count;
      oval(x+r*Math.cos(a),y+r*Math.sin(a),z,r*1.42,r*.82,.09,c,a);
    }
    face(x,y,z+.05,r,r,.05,lemon);
  }
  function books(x,y,z,w,h,d,count=7){
    for(let i=0;i<count;i++){
      const height=h*(.69+((n+3*i)%7)*.05),u=x-w/2+(i+.5)*w/count;
      box(u,y+height/2,z,.91*w/count,height,d,swatch(i));
      box(u,y+height*.73,z+d*.505,.74*w/count,.024,d*.034,ivory);
    }
  }
  function planks(x,y,z,w,h,d,paint,count=6){
    for(let i=0;i<count;i++){
      box(x,y,z-d/2+d*(i+.5)/count,w,h,.985*d/count,i%2?paint:mix(paint,ink,.09));
    }
  }
  function textile(x,y,z,w,h,d,paint){
    box(x,y,z,w,h*.84,d,paint);
    oval(x,y,z,w*.98,h,d*.98,paint);
  }
  function cabinet(){
    switch(item.category){
      case 'bed': return bed();
      case 'seat': return seat();
      case 'storage': return storage();
      case 'table': return table();
      case 'lamp': return lamp();
      case 'appliance': return appliance();
      case 'plant': return plant();
      case 'wall': return artwork();
      case 'object': return household();
      case 'hobby': return hobby();
      case 'pet': return pet();
    }
  }
  cabinet();
  // A stain affects the full piece, including recipes without upholstery.
  // Retain contrast on small highlights, markings and dark hardware.
  if(color){
    tint.set(color);
    for(let i=0;i<tints.length;i+=3){
      const amount=Math.min(.26,(tints[i]+tints[i+1]+tints[i+2])*.27);
      tints[i]+=(tint.r-tints[i])*amount;
      tints[i+1]+=(tint.g-tints[i+1])*amount;
      tints[i+2]+=(tint.b-tints[i+2])*amount;
    }
  }
  const geometry=new BufferGeometry();
  geometry.setIndex(index);
  geometry.setAttribute('position',new Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new Float32BufferAttribute(tints,3));
  geometry.computeBoundingBox();
  const {min,max}=geometry.boundingBox;
  // Retain the measured footprint as an upper bound, even for angled legs.
  const span=item.surface?max.y-min.y:Math.max(1,max.y)-Math.min(0,min.y);
  const sx=width/Math.max(1,2*max.x,-2*min.x),sz=depth/Math.max(1,2*max.z,-2*min.z);
  geometry.translate(0,-min.y,0);
  geometry.scale(sx,height/span,sz);
  geometry.computeVertexNormals();
  return geometry;
  function bed(){
    const top=item.seat/height,leg=top*.32;
    const base=n===5?ink:wood;
    if(n===7)planks(0,.066,0,.99,.132,.99,wood,9);
    else {
      legs(leg,base,0,.064,.434,.427);
      box(0,leg*1.43,0,.98,leg*.92,1,base);
      if(n===13)for(const i of sides){
        box(i*.24,leg,.485,.46,leg*1.52,.026,trim);
        box(i*.24,leg,.499,.128,.019,.026,gold);
      }
    }
    textile(0,.78*top,0,.946,.44*top,.949,ivory);
    // At night roll the duvet back toward the foot of the bed.
    const end=on?.165:-.212;
    const length=.481-end;
    textile(0,top*1.045,end+length/2,.976,.147*top,length,c);
    box(0,top*1.078,end,.965,.124*top,.081,soft);
    if([1,7,8,13,16].includes(n)){
      for(let i=0;i<5;i++)box(0,top*1.122,.287+i*.037,.976,.009,.014,i%2?ivory:deep);
    }else if(n===4||n===11){
      for(let j=0;j<3;j++)for(let i=0;i<4;i++){
        box((i-1.5)*.238,top*1.119,end+length*(j+.5)/3,.218,.016,length*.274,n===4?soft:swatch(i+2*j));
      }
    }else{
      for(const i of sides)box(.377*i,top*1.121,end+length*.55,.035,.01,length*.88,n===10?sky:ivory);
    }
    const single=n===7||n===13||n===15;
    for(const i of single?[0]:sides){
      textile(.227*i,top*1.16,-.333,single?.61:.422,.28*top,.19,white);
      box(.227*i,top*1.297,-.333,single?.60:.415,.01,.033,soft);
    }
    if(n===7)return;
    const HB=(n===16||n===15)?.47:1;
    if([3,12].includes(n)){
      for(let i=-2;i<=2;i++)oval(i*.157,.596,-.447,.35,.795-Math.abs(i)*.084,.093,soft);
      if(n===12)for(const i of sides)oval(i*.221,.848,-.463,.155,.32,.07,c,-.18*i);
    }else if([4,2,10,11,14].includes(n)){
      box(0,.638*HB,-.455,.984,.719*HB,.082,deep);
      for(let i=0;i<(n===2?3:5);i++){
        const count=n===2?3:5;
        textile((i+.5)*.93/count-.465,.68*HB,-.407,.893/count,.561*HB,.046,n===11?swatch(i):c);
        if(n===4||n===14)face((i-2)*.186,.798,-.381,.037,.059,.02,gold);
      }
      if(n===10)box(0,.972,-.396,.935,.019,.017,sky);
    }else{
      for(const i of sides){
        box(i*.44,.499*HB,-.448,.06,.998*HB,.072,base);
        box(0,(.685+i*.25)*HB,-.448,.916,.046*HB,.068,base);
        if(n===5)oval(i*.44,.945,-.448,.108,.113,.104,gold);
      }
      const count=n===1?9:n===5?6:4;
      for(let i=0;i<count;i++){
        box(.785*((i+.5)/count-.5),.686*HB,-.448,.035,.511*HB,.038,base,n===9?(i%2?.24:-.24):0);
      }
      if(n===6)for(let i=-1;i<=1;i++)box(0,.702+i*.115,-.448,.865,.023,.03,trim);
    }
    if(n===15||n===16){
      for(const i of sides)for(const j of sides)box(.455*i,.5,.45*j,.049,1,.054,base);
      box(0,.966,0,.95,.029,.95,n===15?wood:curtain);
      if(n===15){
        for(let i=-1;i<=1;i++)box(i*.271,.862,-.34,.259,.177,.236,swatch(i+4));
        for(let i=0;i<5;i++)box(.402,.24+i*.14,.455,.189,.014,.03,trim);
      }else for(const i of sides){
        box(.444*i,.642,-.402,.101,.613,.155,curtain);
        box(.444*i,.602,-.402,.112,.043,.165,gold);
      }
    }
  }
  function seat(){
    const level=item.seat/height;
    if(n>=24){
      if(n===24){
        for(let i=0;i<3;i++)rod(.419*Math.cos(tau*i/3),0,.419*Math.sin(tau*i/3),.211*Math.cos(tau*i/3),.85,.211*Math.sin(tau*i/3),.105,wood);
        disc(0,.89,0,1,.22,1,wood);
      }else{
        disc(0,.484,0,.911,.944,.911,c);
        disc(0,.45,0,.936,.056,.936,soft);
        oval(0,.889,0,.998,.222,.998,c);
        disc(0,.993,0,.088,.011,.088,gold);
      }
      return;
    }
    if(n===22||n===23){
      const count=n===22?3:8;
      for(let i=0;i<count;i++){
        const angle=i*tau/count;
        oval(.228*Math.sin(angle),.291,-.229*Math.cos(angle),.503,.593,.51,i%2?soft:c);
      }
      oval(0,.631,-.285,.751,.719,.36,c);
      oval(0,.363,.115,.688,.17,.676,soft);
      return;
    }
    const metalLeg=[4,5,10,15,16,18,19].includes(n);
    const rails=metalLeg?(n===4?gold:ink):wood;
    if([16,18,19].includes(n)){
      disc(0,level*.45,0,.131,level*.76,.129,ink);
      for(let i=0;i<5;i++){
        const x=.36*Math.cos(tau*i/5),z=.36*Math.sin(tau*i/5);
        rod(0,.111,0,x,.056,z,.064,ink);
        oval(x,.06,z,.121,.119,.124,metal);
      }
    }else{
      legs(level*.83,rails,n===2||n===13?.06:0,n<=12?.048:.081,.385,.351);
      if(n===20)for(const s of sides)for(let i=-2;i<=2;i++){
        box(s*.386,.025+i*i*.014,.183*i,.086,.045,.198,wood,0,0,-.12*i);
      }
    }
    const plain=[7,9,13,14,17,20].includes(n);
    box(0,level*.711,0,.949,level*.231,.881,rails);
    const count=n<=12?(n===3||n===11?3:n===8?4:2):1;
    for(let i=0;i<count;i++){
      const X=.842*((i+.5)/count-.5);
      const fill=n===11?swatch(i):n===8&&i%2?ivory:c;
      textile(X,level*.913,.033,.83/count,.196*level,.85,plain?wood:fill);
      if(plain||n===6||n===15)continue;
      if([3,12].includes(n))oval(X,.655,-.332,.944/count,.687,.301,fill);
      else textile(X,n===19?.643:.662,-.338,.846/count,n===19?.647:.614,.231,fill);
      if([4,5,21].includes(n))for(const j of sides)face(X+j*.098,.756,-.213,.024,.035,.033,gold);
    }
    if(plain||n===6||n===15){
      for(const s of sides)box(s*.42,.68,-.388,.053,.628,.062,rails);
      box(0,.932,-.39,.906,.093,.083,rails);
      if(n===14)for(const s of sides)rod(-.419,s*.221+.666,-.39,.419,-s*.221+.666,-.39,.055,wood);
      else if(n===17||n===7)for(let j=0;j<3;j++)box(0,.557+.128*j,-.40,.89,.066,.059,wood);
      else for(let j=0;j<7;j++)box((j-3)*.113,.685,-.391,.038,.482,.033,rails);
    }
    if(n<=12||n>=19)for(const s of sides){
      const board=[1,6,7,9,20].includes(n);
      box(s*.451,.492,0,.084,.356,.897,board?wood:n===10?deep:c);
      box(s*.451,.682,0,.098,.067,.889,board?wood:n===10?sky:soft);
      if([2,8,11,12].includes(n))textile(s*.324,.606,-.149,.205,.398,.219,s===1?ivory:soft);
    }
    if(n===19)for(const s of sides)box(s*.301,.733,-.253,.085,.451,.171,ink,.17*s);
    if(n===6)for(let j=0;j<7;j++)box(0,.511+.055*j,-.398,.797,.026,.021,page);
    if(n===5)for(let j=0;j<11;j++)face((j-5)*.086,.306,.448,.018,.036,.023,gold);
    if(n===10||n===19)box(0,.857,-.20,.33,.045,.046,n===10?sky:deep);
    if(n===18)oval(0,.88,-.295,.834,.236,.163,soft);
  }
  function table(){
    const legsColor=[4,5,8,10,14,17].includes(n)?ink:wood;
    const slab=n>=19?.53:.925;
    if(n===8||n===14||n===17){
      disc(0,.054,0,.54,.107,.72,n===17?gold:deep);
      cone(0,.494,0,.238,.84,.385,n===17?gold:wood);
    }else if(n===3||n===10){
      for(const s of sides)for(const j of sides)rod(s*.368,.01,j*.408,s*.368,.898,-j*(n===3?.118:.39),.064,legsColor);
      box(0,.407,0,.765,.104,.062,legsColor);
    }else if(n===18){
      box(0,.076,0,.959,.143,.985,wood);box(0,.45,-.445,.953,.838,.107,wood);
    }else legs(slab,legsColor,n===1||n===9?.059:0,.071,.39,.373);
    if(n===11)box(0,.908,0,1,.137,1,wood);
    else if(n===7||n===15)planks(0,slab,0,.997,.145,1,wood,n===15?10:4);
    else if(n===14||n===17)disc(0,slab,0,.993,.15,1,n===14?wood:ivory);
    else box(0,slab,0,1,n>=19?.072:.15,1,n===5?sky:n===4?deep:n===9?rose:n===12?c:wood);
    if(n===2||n===16||n>=19){
      for(const s of sides){
        const Y=n>=19?.429:.726;
        box(s*.225,Y,0,.436,n>=19?.127:.244,.884,n===16?c:wood);
        box(s*.225,Y,.458,.098,.035,.044,gold);
      }
    }
    if(n===4)box(0,.887,.495,.871,.027,.021,c);
    if(n===5)for(const s of sides)box(s*.388,.714,0,.045,.246,.811,metal);
    if(n===6)for(let i=0;i<8;i++)box((i-3.5)*.092,.682,-.338,.049,.37,.047,page);
    if(n===11)for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++)box(i*.193,.991,.315*j,.18,.018,.299,(i+j)%2?c:ivory);
    if(n===13)box(0,.29,0,.894,.071,.873,trim);
    if(n>=19){
      const glass=on?'#e2fbff':'#a5cad2';
      if(n===19){
        face(0,.777,-.394,.53,.446,.099,gold);face(0,.777,-.341,.49,.405,.04,glass);
      }else{
        box(0,.778,-.373,.767,.433,.071,trim);
        box(0,.778,-.32,.62,.396,.043,glass);
        for(const s of sides)for(let i=0;i<5;i++)oval(.343*s,.613+i*.084,-.31,.046,.046,.088,on?lemon:white);
      }
    }
  }
  function storage(){
    const rack=n===3||n===6||n===7||n===11||n===21||n===22||n===25;
    const cabinet=n<=3||n===5||n===8||n===13||n===15||n===23||n===24;
    const rails=n===11||n===16||n===21||n===23?metal:wood;
    const low=n===24||n===25?.034:.105;
    if(n!==24&&n!==25){
      legs(.156,rails,n===10?.034:0,.06,.412,.383);
      if(n===21)for(const s of sides)for(const j of sides)oval(s*.411,.049,j*.38,.117,.094,.12,ink);
    }
    if(!rack)box(0,.523,-.441,.922,.846,.059,trim);
    for(const s of sides)box(s*.46,.532,0,.057,.874,rack?.147:.973,rails,n===6?.052*s:0);
    for(const y of [low,.966])box(0,y,0,.996,.068,1,rails);
    if(n<=3){
      if(n!==3&&!on)for(const s of sides){
        box(.216*s,.522,.44,.419,.847,.086,n===1?c:wood);
        if(n===2)for(let i=0;i<10;i++)box(s*.216,.177+.077*i,.485,.369,.039,.034,trim);
        box(.052*s,.52,.49,.025,.153,.047,gold);
      }else{
        rod(-.449,.86,0,.449,.86,0,.037,metal);
        for(let i=0;i<5;i++){
          const x=(i-2)*.163+(on&&n===3?(i<2?-.027:.038):0);
          box(x,.529,0,.133,.431,.604,swatch(i));
          box(x,.726,0,.135,.081,.817,swatch(i));
          box(x,.793,0,.023,.109,.041,gold);
        }
      }
    }else if(n>=4&&n<=8){
      const rows=n===7?3:n===6?4:5;
      for(let j=0;j<rows;j++){
        const y=.134+j*.819/rows;
        if(j)box(0,y-.017,0,.948,.026,n===6?.9-.113*j:.949,wood);
        if(n===5)box(0,y+.069,0,.037,.164,.867,trim);
        if(n===7)for(let i=-1;i<=1;i++)box(.27*i,y+.104,.143,.215,.206,.125,swatch(i+j+2),0,0,-.28);
        else books(0,y,.041,.838,.706/rows,n===6?.389:.603,4+(j+n)%3);
      }
      if(n===8)for(const s of sides)box(.221*s,.535,.42,.031,.848,.055,trim);
    }else if(n>=17&&n<=20){
      box(0,.5,0,.949,.789,.966,n===18?wood:c);
      if(n===18||n===20)for(let i=0;i<4;i++)box(0,.217+i*.181,.488,.941,.114,.032,n===18?trim:ink);
      if(n===20)for(const s of sides)box(.38*s,.519,.486,.051,.826,.038,metal);
      if(n===17)for(const s of sides)box(.331*s,.492,.489,.063,.887,.035,gold);
      box(0,.732,.479,.226,.093,.058,n===19?ink:gold);
    }else if(cabinet||[10,12,16].includes(n)){
      const rows=n===13?4:n===23||n===24?1:n===12?3:n===10||n===15?2:5;
      const cols=n===13?4:n===16||n===12?1:2;
      for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
        const x=((i+.5)/cols-.5)*.85,y=.136+(j+.5)*.789/rows;
        box(x,y,.428,.819/cols,.733/rows,.114,n===10?page:n===23?metal:n===16?c:wood);
        box(x,y,.497,n===13?.05:.154,n===23?.091:.041,.036,n===16?metal:gold);
      }
      if(n===23)for(const s of sides)for(let i=0;i<4;i++)box(s*.214,.828-.036*i,.489,.241,.014,.017,ink);
      if(n===10)for(let i=0;i<9;i++)box((i-4)*.091,.521,.49,.027,.782,.018,trim);
    }else{
      const rows=n===22?4:n===21?3:n===25?1:2;
      for(let j=0;j<rows;j++){
        const y=low+.036+j*(.922-low)/rows;
        if(j)box(0,y-.033,0,.899,.048,.941,rails);
        if(n===14)books(0,y,0,.845,.342,.84,8);
        if(n===9||n===25)for(let i=-1;i<=1;i++){
          cone(.261*i,y+.102,0,.158,.184,.374,swatch(j+i+2));
          disc(.261*i,y+.192,0,.195,.046,.379,gold);
        }
      }
      if(n===9)box(0,.51,.403,.035,.856,.049,trim);
    }
  }
  function lamp(){
    const bulb=on?'#fff6af':ivory;
    const shade=on?mix(c,lemon,.67):c;
    if(n===1)for(let i=0;i<3;i++)rod(.398*Math.cos(tau*i/3),0,.398*Math.sin(tau*i/3),0,.759,0,.057,wood);
    if(n===2||n===7){
      disc(0,.063,0,.816,.125,.82,ink);
      rod(.24,.083,0,-.265,.58,0,.061,ink);rod(-.265,.58,0,.22,.828,0,.056,gold);
      oval(-.265,.58,0,.156,.106,.187,gold);
      cone(.214,.809,0,.582,.353,.609,shade,.57);
      oval(.313,.66,0,.307,.204,.319,bulb);return;
    }
    if(n===3||n===5){
      disc(0,.045,0,.694,.09,.699,trim);
      disc(0,.431,0,.082,.819,.079,gold);
      rod(-.27,.811,0,.27,.811,0,.061,gold);
      if(n===3)for(const i of sides)oval(.251*i,.833,0,.443,.223,.467,bulb);
      else {oval(0,.834,0,.975,.333,.769,on?leaf:deep);oval(0,.718,0,.559,.144,.413,bulb);}
      return;
    }
    if(n===4||n===10||n===12){
      const rail=n===12?ink:wood;
      box(0,.471,0,.735,.818,.744,bulb);
      for(const y of [.05,.894])box(0,y,0,.99,.101,.999,rail);
      for(const s of sides)for(const j of sides)box(s*.367,.456,j*.367,.055,.885,.067,rail);
      if(n===4)for(let j=1;j<5;j++)box(0,.165*j,0,.839,.022,.838,trim);
      if(n===12)face(0,.876,0,.241,.234,.093,gold);
      return;
    }
    if(n>=21){
      box(0,.495,-.416,.44,.618,.149,trim);
      if(n===21){
        face(0,.5,.018,.988,.831,.545,gold);face(0,.5,.287,.844,.718,.139,bulb);
        for(const s of sides)box(.18*s,.5,.383,.039,.647,.062,ink);
      }else if(n===22){
        for(const s of sides){
          rod(0,.126,-.27,s*.303,.393,.045,.088,gold);
          disc(s*.303,.58,.06,.14,.416,.34,ivory);
          oval(s*.303,.882,.064,.151,.201,.354,on?lemon:rose);
        }
      }else if(n===23){
        box(0,.5,-.134,.644,.644,.381,gold,.785);
        box(0,.5,.164,.514,.514,.316,bulb,.785);
      }else if(n===24){
        oval(0,.52,0,.9,.787,.92,shade);
        for(const y of [.104,.916])disc(0,y,0,.372,.108,.685,gold);
      }else{
        box(0,.5,0,.852,.887,.543,bulb);
        for(let j=-2;j<=2;j++)box(.182*j,.5,.324,.075,.977,.191,trim);
      }
      return;
    }
    if(n>=15){
      disc(0,.961,0,.189,.078,.19,metal);
      disc(0,.722,0,.021,.488,.022,ink);
      if(n===19||n===20){
        const count=n===19?3:6;
        for(let i=0;i<count;i++){
          const u=.326*Math.cos(i*tau/count),z=.326*Math.sin(i*tau/count);
          rod(0,.55,0,u,.391,z,.046,gold);
          if(n===19)cone(u,.287,z,.321,.331,.322,shade);
          else disc(u,.296,z,.081,.325,.074,ivory);
          oval(u,n===19?.116:.482,z,.177,.174,.179,bulb);
        }
        return;
      }
    }else if(n!==1){
      disc(0,.066,0,.694,.13,.699,n===13?gold:wood);
      cone(0,.325,0,n===9?.45:.278,.558,n===9?.45:.278,n===6?ivory:gold);
    }
    const center=n>=15?.339:n===1?.841:.699;
    if(n===6){
      oval(0,.732,0,.985,.53,.977,shade);disc(0,.617,0,.879,.046,.866,bulb);
    }else if(n===9||n===11||n===13||n===14||n===17){
      oval(0,center,0,.797,.571,.799,n===14?rose:bulb);
      if(n===11)for(const s of sides){
        oval(s*.258,.887,0,.307,.226,.298,shade);
        face(s*.118,.687,.378,.056,.064,.064,ink);
      }
      if(n===13)cone(0,.926,0,.351,.144,.355,gold);
      if(n===14)for(const s of sides)oval(s*.255,.514,0,.389,.471,.488,shade);
      if(n===17)disc(0,.342,0,.996,.045,.991,gold,.33);
    }else{
      const span=n===1?.306:.515;
      cone(0,center,0,.95,span,.953,n===15?gold:n===16?page:shade);
      oval(0,center-span*.411,0,.355,.159,.356,bulb);
      if(n===8||n===16)for(let j=0;j<4;j++)disc(0,center+(j-1.5)*.119,0,.893-.11*j,.028,.893-.11*j,wood);
      if(n===18)for(let i=0;i<3;i++)disc(0,.226+i*.143,0,.889-.22*i,.134,.884-.22*i,ivory);
    }
  }
  function monitor(x,y,z,w,h){
    box(x,y,z,w,h,.176,ink);
    box(x,y,z+.092,w*.884,h*.861,.039,on?sky:deep);
    if(on){
      box(x,y+.23*h,z+.117,.721*w,.21*h,.022,sea);
      for(let j=0;j<3;j++)box(x+w*(-.273+j*.21),y-.13*h,z+.12,w*.164,h*.327,.03,swatch(j));
    }
    face(x+w*.328,y-.452*h,z+.093,.021,.024,.028,on?green:cherry);
  }
  function appliance(){
    if(n<=4){
      if(n===2){
        box(0,.445,0,.983,.785,.879,wood);
        monitor(-.084,.439,.359,.745,.669);
        for(const y of [.329,.61])face(.367,y,.441,.121,.181,.11,ink);
        for(const s of sides)rod(.165,.761,0,-.292*s,.991,0,.023,metal);
        return;
      }
      if(n!==4){
        disc(0,.036,0,.54,.071,.558,metal);
        box(0,.198,0,.082,.328,.147,metal);
      }
      monitor(0,n===4?.531:.606,n===4?-.206:0,n===3?.829:.985,n===3?.692:n===1?.788:.856);
      if(n===1)for(const s of sides)box(s*.36,.114,.126,.056,.205,.593,ink,s*.37);
      else{
        box(0,.084,.214,n===4?.985:.8,.078,.55,ink);
        for(let i=0;i<4;i++)box(0,.129,.113+i*.081,.674,.023,.043,metal);
        if(n===3)oval(.448,.072,.275,.098,.131,.243,c);
      }
    }else if(n<=6){
      const shell=n===5?c:metal;
      box(0,.497,-.056,.958,.99,.863,shell);
      box(0,.497,.381,.842,.911,.059,on?white:ink);
      if(on){
        for(let i=1;i<=4;i++){
          box(0,i*.187,.406,.812,.018,.151,sky);
          for(const s of sides)disc(s*.216,i*.187+.066,.422,.123,.117,.115,swatch(i+(s===1?2:0)));
        }
        box(-.445,.52,.394,.061,.941,.198,shell);
      }else if(n===5){
        for(const [y,h] of [[.342,.668],[.84,.306]]){
          box(0,y,.428,.941,h,.115,c);
          box(.308,y,.489,.081,.158,.043,gold);
        }
      }else for(const s of sides){
        box(.241*s,.495,.428,.469,.975,.118,metal);
        box(.097*s,.551,.477,.036,.362,.053,ink);
      }
    }else if(n<=10){
      disc(0,.053,0,.941,.104,.959,ink);
      if(n===9||n===10){
        oval(0,.459,0,.786,.691,.791,c);
        disc(0,.774,0,.716,.104,.698,metal);
        disc(0,.889,0,.217,.128,.22,ink);
        if(n===9){
          cone(-.32,.694,0,.261,.329,.314,metal,.692);
          oval(.39,.517,0,.194,.395,.166,trim);
        }else box(0,.44,.394,.45,.18,.087,ivory);
      }else{
        box(0,.501,-.287,.813,.88,.413,n===7?c:ink);
        box(0,.77,.015,.804,.32,.742,metal);
        face(.103,.788,.395,.121,.131,.06,on?leaf:cherry);
        cone(0,.59,.138,.262,.184,.251,ink);
        if(n===8)oval(0,.277,.171,.595,.329,.58,deep);
        else disc(0,.268,.214,.389,.318,.366,ivory);
        if(on)disc(0,.496,.207,.036,.289,.035,soil);
      }
    }else if(n<=13){
      box(0,n===13?.147:.499,0,.974,n===13?.293:.984,.894,c);
      if(n===13){
        for(const s of sides)disc(s*.231,.346,0,.422,.098,.744,on?cherry:ink);
        cone(-.228,.673,0,.365,.515,.526,metal);
      }else{
        monitor(-.089,.5,.377,.711,.706);
        for(const y of [.301,.678])face(.364,y,.449,.121,.159,.081,metal);
        if(n===12)box(-.099,.788,.486,.594,.089,.079,gold);
      }
    }else if(n<=17){
      box(0,.486,0,.889,.961,.888,n===17?ivory:c);
      if(n===14){
        face(0,.454,.431,.678,.415,.071,metal);face(0,.454,.469,.504,.314,.058,deep);
      }else if(n===15)disc(0,.959,0,.721,.076,.638,ink);
      else if(n===16){
        box(0,.517,.425,.641,.326,.056,deep);
        for(const s of sides)box(.123*s,.613,.471,.121,.099,.066,s===1?sea:cherry);
      }else for(let i=0;i<8;i++)box(0,.613-i*.052,.44,.738,.024,.056,metal);
      box(0,.878,.453,.737,.093,.059,ink);face(.249,.877,.489,.068,.034,.022,on?leaf:ivory);
    }else if(n===18||n===22){
      disc(0,.045,0,.693,.089,.669,trim);disc(0,.372,0,.087,.656,.093,metal);
      const y=n===18?.726:.584,h=n===18?.536:.807;
      face(0,y,0,.967,h,.326,deep);
      for(let i=0;i<4;i++){
        const a=i*tau/4+(on?.78:.15);
        oval(.223*Math.cos(a),y+h*.223*Math.sin(a),.17,.437*h,.177,.113,c,a);
      }
      face(0,y,.249,.159,.115,.056,gold);
    }else if(n===19||n===20){
      box(0,.437,0,.996,.838,.863,n===19?c:wood);
      for(const s of sides)wheel(s*.283,.429,.409,.335);
      box(0,.603,.441,.206,.165,.071,on?sky:ink);
      if(n===19)rod(.294,.799,0,-.347,.989,0,.029,metal);
      else box(0,.287,.447,.227,.047,.069,ink);
    }else if(n===21){
      box(0,.152,0,.991,.308,.972,wood);
      disc(-.109,.34,.018,.688,.081,.717,ink);
      disc(-.109,.38,.018,.16,.048,.198,c);
      rod(.37,.462,-.375,.113,.413,.249,.065,metal);
    }else if(n===23){
      box(0,.409,0,.949,.769,.897,c);
      wheel(.179,.423,.437,.419);face(.179,.423,.496,.262,.276,.026,on?lemon:ink);
      for(let j=0;j<4;j++)box(-.226,.263+.089*j,.449,.27,.049,.039,deep);
    }else if(n===24){
      textile(0,.548,0,.998,.904,.945,ivory);
      for(let j=0;j<3;j++)box(0,.135+.081*j,.432,.837,.043,.089,metal);
      box(.36,.535,.425,.104,.101,.128,c);
    }else{
      box(0,.5,-.4,.97,.902,.15,on?sky:sea);
      for(const y of [.06,.94])box(0,y,0,.99,.109,.981,ink);
      for(const s of sides)for(const j of sides)box(.468*s,.5,.415*j,.059,.797,.069,metal);
      for(let j=0;j<6;j++)oval(-.36+j*.14,.208,-.065,.092,.283+j%3*.079,.178,j%2?leaf:green,j%2?.32:-.23);
      for(let j=0;j<3;j++){
        const x=(j-1)*.216+(on?.038:-.041),y=.509+.091*j;
        oval(x,y,.167,.219,.142,.131,swatch(j+2));
        oval(x-.127,y,.167,.061,.146,.049,gold);
        face(x+.059,y+.015,.236,.029,.037,.028,ink);
      }
    }
  }
  function plant(){
    const tall=n<=6,pot=tall?.263:n===30?.184:.359;
    const w=tall?.554:.721;
    cone(0,pot*.469,0,w,pot*.938,w,n%3===0?clay:c,Math.PI);
    disc(0,pot*.874,0,w*1.08,pot*.216,w*1.08,n%2?trim:ivory);
    disc(0,pot,0,w*.952,.036,w*.952,soil);
    const foliage=n===28?cherry:n===4?green:n===9?'#7cb84c':leaf;
    if(n===6||n===12||n===13){
      if(n===13){
        oval(0,.589,0,.687,.52,.696,leaf);
        for(let i=0;i<6;i++){
          const a=i*tau/6;oval(.19*Math.sin(a),.59,.198*Math.cos(a),.344,.528,.375,green);
        }
        stars(.019,.875,.08,.086);
      }else{
        oval(0,.578,0,.292,.828,.277,green);
        for(const s of sides){
          if(n===6)rod(0,.439,0,s*.313,.496,0,.152,leaf);
          oval(s*(n===6?.317:.199),.657+s*.056,0,.194,.387,.196,leaf,-s*(n===6?.027:.56));
        }
      }
    }else if(n===10||n===14||n===15||n===5){
      for(let i=0;i<9;i++){
        const a=i*tau/9,r=n===14?.238:n===5?.236:.162;
        const h=n===14?.456:.605+.063*(i%3);
        oval(r*Math.cos(a),pot+h*.337,r*Math.sin(a),n===15?.103:.174,h,.115,i%2?green:leaf,n===14?1.15:.27,-a);
      }
    }else if(n===11){
      for(let i=0;i<4;i++)for(let j=0;j<4;j++){
        disc((i-1.5)*.126,pot+(.12+.014*i)*(j+.5),0,.112,.114+.014*i,.124,j%2?green:leaf);
        oval((i-1.5)*.149,pot+.11*(j+.52),.077,.106,.241,.128,green,.69);
      }
    }else if(n>=20&&n<=26){
      const count=n===22?3:n===24?5:n===25?6:4;
      const petals=[rose,cherry,ivory,lemon,'#b277ab','#7395da',cherry][n-20];
      for(let j=0;j<count;j++){
        const a=j*tau/count,x=Math.cos(a)*.243,z=Math.sin(a)*.213,y=.765+Math.sin(j*2)*.094;
        rod(0,pot,0,x,y,z,.035,leaf);
        oval(x*.735,.547,z,.144,.275,.082,green,x*2);
        if(n===21||n===26)oval(x,y,z,.222,n===21?.266:.182,.186,petals,n===21?0:.61);
        else for(let i=0;i<(n===24?8:5);i++){
          const b=i*tau/(n===24?8:5),r=n===20?.043:n===25?.055:.087;
          oval(x+r*Math.cos(b),y+r*Math.sin(b),z,r*1.33,r*1.021,.092,petals,b);
        }
        oval(x,y,z+.05,.081,.075,.043,n===22?soil:lemon);
      }
    }else{
      const tree=[2,4,27,28].includes(n),tender=n>16&&n<20;
      if(tree)rod(.101,pot,0,-.067,.941,0,.074,wood);
      const count=n===1?8:n===3?11:8+n%5;
      for(let i=0;i<count;i++){
        const a=i*2.4+n*.19,r=.178+.106*(i%3)/2;
        const x=r*Math.cos(a),z=r*Math.sin(a);
        const y=n===3?.798:pot+.081+(.884-pot)*i/count;
        rod(tree?.078:0,tree?y-.076:pot,0,x,y,z,.022,tree?trim:leaf);
        const blade=n===19||n===3?.066:n===1?.32:n===30?.176:tender?.111:.221;
        const len=n===3?.443:n===30?.116:n===29?.399:n===4?.16:.249;
        oval(x,y,z,blade,len,blade*.47,i%3||n===28?foliage:green,n===16?.214:.814,-a,.3);
        if(n===7&&i>count-4)oval(x,y+.056,z,.159,.211,.088,white,-.33);
        if(n===27||n===28)oval(x,y+.072,z,.261,.094,.192,i%2?foliage:n===28?rose:green);
      }
    }
    if(on)for(let i=0;i<4;i++)oval(-.35+i*.217,.814+i%2*.126,.343,.065,.151,.066,sky,.207);
  }
  function printArt(){
    box(0,.5,-.258,1,1,.484,trim);
    box(0,.5,.075,.917,.912,.259,ivory);
    if([1,2,3,5,7,8,9].includes(n)){
      const dark=n===5||n===9;
      box(0,.5,.2,.842,.846,.143,dark?deep:soft);
      face(n%2?.238:-.231,.73,.301,.144,.204,.041,n===2||dark?ivory:lemon);
      box(0,.246,.309,.839,.328,.04,n===2?white:c);
      for(let i=-1;i<=1;i++){
        const x=i*.247;
        if(n===2||n===9)tip(x,.492,.34,.21,.478-i*.095,.054,green);
        if(n===8)box(x,.202+.066*i,.341,.187,.024,.077,ivory);
        if(n===1||n===3)tip(x,n===1?.431:.387,.368,.342,n===1?.295+.182*(i===0?1:0):.233+.148*(1-i),.119,swatch(i+3));
      }
      if(n===7){
        tip(0,.47,.347,.782,.692,.064,sea);tip(0,.735,.398,.202,.179,.047,white);
      }else if(n===5){
        for(let i=0;i<7;i++){
          const h=.19+(.127*i)%.481;
          box((i-3)*.114,.127+h/2,.352,.109,h,.042,ink);
          for(let j=0;j<3;j++)box((i-3)*.114,.158+j*h*.319,.394,.04,.041,.04,lemon);
        }
      }else if(n===9){
        box(.082,.288,.403,.364,.254,.055,wood);
        tip(.082,.495,.429,.429,.216,.051,cherry);box(.072,.259,.465,.098,.115,.036,lemon);
      }else if(n===8){
        box(.084,.344,.386,.396,.079,.039,wood);tip(.091,.546,.434,.356,.353,.047,white);
      }
    }else if(n===4){
      for(let i=-2;i<=2;i++){
        face(.169*i,.5,.268,.147,.222,.067,gold);
        if(i)face(.204*i,.5,.36,.145,.222,.052,ivory);
      }
    }else if(n===6){
      for(const i of sides)for(const j of sides){
        box(i*.212,.5+.21*j,.279,.392,.391,.051,teal);
        stars(i*.212,.5+.21*j,.347,.102,4);
      }
    }else if(n===10){
      box(0,.507,.269,.857,.845,.059,ink);
      for(let i=-3;i<=3;i++)for(let j=-2;j<=2;j++){
        if((i**2+j**2)%3)box(i*.1,.5+j*.161,.356,.068,.092,.05,swatch(i+j+8));
      }
    }else if(n===11){
      face(-.16,.601,.251,.426,.591,.058,rose);
      box(.116,.372,.319,.317,.355,.048,leaf,.47);
      box(.248,.626,.394,.061,.536,.049,ink,-.23);
    }else{
      for(let i=0;i<4;i++)face(0,.49,.295+i*.039,.777-i*.16,.756-i*.185,.068,[rose,lemon,sky,ivory][i]);
      box(0,.315,.458,.839,.393,.056,ivory);
    }
  }
  function artwork(){
    if(n<=12)return printArt();
    if(n<=15){
      if(n===13)for(const a of [-.237,.171]){
        face(0,.5,a,a<0?.979:.796,a<0?.877:.711,.492,a<0?wood:on?white:sky);
      }else{
        for(const i of [0,1]){
          const color=i?on?white:sky:n===14?wood:gold;
          box(0,n===14?.5:.372,i*.341-.181,.996-.112*i,n===14?.994-.118*i:.723-.087*i,.334,color);
          if(n===15)face(0,.666,i*.349-.179,.989-.106*i,.661-.092*i,.324,color);
        }
      }
      box(.21,.594,.452,.044,.28,.059,white,-.303);
    }else if(n<=19){
      const y=n===16||n===17?.5:.58;
      if(n===17)box(0,y,-.191,.958,.807,.712,c);
      else face(0,y,-.135,.969,.74,.642,n===16?gold:wood);
      face(0,y,.213,.798,.62,.075,ivory);
      for(let i=0;i<12;i++){
        const a=i*tau/12;box(.34*Math.sin(a),y+.271*Math.cos(a),.303,.029,.048,.087,ink,-a);
      }
      rod(0,y,.381,.163,y+.087,.381,.045,ink);rod(0,y,.381,-.138,y+.203,.381,.021,gold);
      if(n===18)tip(0,.873,-.047,.997,.251,.84,wood);
      if(n>17){
        box(0,.194,.064,.023,.283,.243,trim);face(0,.067,.111,.161,.121,.546,gold);
      }
    }else if(n<=25){
      box(0,.493,-.274,.997,.951,.39,n===22?wood:c);
      if(n===22)for(const s of sides)box(.474*s,.51,.046,.047,.914,.447,wood);
      if(n===21)for(const y of [.417,.861])rod(-.463,y,-.032,.468,y,-.032,.025,trim);
      if(n===23||n===24)for(let i=-3;i<=3;i++)for(let j=-1;j<=1;j++)face(i*.13,.5+j*.274,-.039,.046,.054,.115,ink);
      if(n===24){
        for(let i=-2;i<=2;i++){
          box(i*.181,.411,.099,.05,.398,.417,metal);box(i*.181,.269,.213,.074,.215,.416,swatch(i+2));
          box(i*.181,.618,.151,i%2?.146:.076,.085,.22,ink);
        }
      }else for(let i=-1;i<=1;i++)for(const j of sides){
        const x=.294*i,y=.5+j*.206;
        if(n===25)face(x,y,.113,.216,.276,.45,swatch(i+3*j+4));
        else{
          box(x,y,.009,.231,.323,.108,ivory,n===21?i*.142:0);
          box(x,y+.019,.121,.184,.204,.111,swatch(i+2*j+4));
          face(x,y+.141,.234,.037,.048,.197,gold);
        }
      }
    }else if(n===31){
      for(let j=0;j<2;j++)for(let i=-2;i<=2;i++){
        const x=.183*i,y=.757+.02*i*i-.518*j;
        box(x,y+.091,-.046,.206,.019,.123,ink,.192*i);
        tip(x,y,0,.197,.198,.358,swatch(i+2+3*j),Math.PI);
      }
    }else if(n===32){
      for(let i=-4;i<=4;i++){
        const a=i*.296;
        rod(0,.187,-.056,.465*Math.sin(a),.194+.674*Math.cos(a),.042,.109,swatch(i+4));
      }
      face(0,.233,.195,.13,.13,.284,gold);
    }else if(n<=33){
      box(0,.489,-.191,.793,.919,.481,n===33?cherry:page);
      for(const y of [.042,.958])box(0,y,.037,.997,.084,.69,wood);
      if(n===29){
        oval(0,.363,.146,.39,.391,.266,ink);face(0,.637,.244,.407,.371,.308,ink);
        for(const s of sides)tip(.119*s,.82,.265,.123,.159,.245,ink);
        rod(.132,.25,.143,.272,.444,.143,.058,ink);
      }else if(n===26){
        for(let j=0;j<4;j++){
          box(.041*(j%2),.734-.139*j,.16,.252-.026*j,.048,.171,ink,.153*j);
          box(.035,.7-.139*j,.21,.034,.121,.123,ink,-.24*j);
        }
        box(.247,.216,.161,.111,.104,.143,cherry);
      }else if(n===30){
        rod(-.176,.202,.169,.187,.829,.164,.021,trim);
        for(let i=0;i<5;i++)oval(-.122+i*.059+(i%2?.074:-.072),.345+i*.102,.197,.137,.187,.097,leaf,i%2?-.72:.68);
      }else if(n===33){
        box(0,.506,.161,.464,.465,.119,gold,.786);
        for(let i=-1;i<=1;i++)box(0,.503+i*.106,.281,.244,.048,.078,cherry);
        for(const i of sides)box(.093*i,.502,.277,.037,.251,.069,cherry);
      }else for(let i=-2;i<=2;i++){
        if(n===27)box(i*.141,.551,.095,.069,.795-Math.abs(i)*.111,.277,i%2?ivory:wood);
        else box(0,.494+.144*i,.147,.261-Math.abs(i)*.055,.26-Math.abs(i)*.055,.09,swatch(i+3),.785);
      }
    }else{
      box(0,.977,-.079,1,.046,.494,wood);
      if(n===34){
        for(const s of sides)for(let i=0;i<7;i++){
          const width=on?.025:.071;
          textile((.477-i*width)*s,.501,i%2?.087:-.15,width*1.34,.996,.56,i%2?soft:c);
        }
      }else for(let j=0;j<15;j++)box(0,.909-j*(on?.012:.062),0,.976,on?.014:.068,.681,j%2?wood:page,0,0,on?.008:.028);
    }
  }
  function household(){
    const pot=(x,y,z,r,h,a)=>cone(x,y,z,r,h,r,a,Math.PI);
    if(n<=5){
      const count=n===2?2:1;
      for(let j=0;j<count;j++){
        const x=n===2?j*.469-.237:0,r=n===2?.464:n===3?.549:.736,y=n===3?.481:.844;
        if(n===4){
          oval(0,.406,0,.78,.744,.81,c);
          cone(-.337,.523,0,.199,.394,.226,c,.79);disc(0,.799,0,.483,.102,.479,soft);
          oval(0,.916,0,.13,.147,.133,gold);
        }else{
          pot(x,y/2,0,r,y,n===5?sky:c);
          disc(x,y,0,r*.859,.036,r*.862,n===5?teal:soil);
          if(n===3)pot(0,.744,0,.726,.478,ivory);
          if(n===1||n===2)disc(x,y*.794,0,r*.897,.071,r*.897,gold);
        }
        if(n!==2&&n!==5)face(.331,.451,0,.309,.395,.156,deep);
      }
    }else if(n===6||n===24){
      if(n===24)box(0,.413,0,.957,.756,.628,wood);
      else for(const s of sides){
        oval(.269*s,.837,0,.357,.275,.65,cherry);rod(.23*s,.26,0,.301*s,0,0,.087,ink);
      }
      face(0,.474,.007,.76,.781,.655,c);face(0,.474,.349,.61,.626,.09,ivory);
      rod(0,.47,.432,0,.699,.432,.033,ink);rod(0,.47,.432,.174,.361,.432,.04,ink);
    }else if(n===7){
      box(0,.5,.286,.977,.994,.294,wood);box(0,.509,.477,.847,.872,.044,sky);
      tip(.118,.343,.491,.572,.477,.011,c);rod(0,.648,.199,0,0,-.393,.126,trim);
    }else if(n===8||n===30){
      if(n===8)oval(0,.261,0,.622,.525,.66,c);else box(0,.061,0,.986,.122,.386,wood);
      for(let i=-1;i<=1;i++)rod(0,.127,0,i*.295,.887+i*.099,i*.184,.038,n===8?wood:ink);
    }else if(n===9||n===28){
      disc(0,.08,0,.715,.154,.713,gold);
      if(n===28)cone(0,.364,0,.278,.546,.291,gold);
      disc(0,n===9?.444:.705,0,n===9?.568:.198,n===9?.672:.251,n===9?.571:.198,ivory);
      oval(0,.904,0,.135,.193,.162,lemon);
    }else if(n===10){
      for(let j=-3;j<=3;j++)oval(j*.091,.199,0,.25,.396,.898,swatch(j+3),0,j*.281);
    }else if(n===11||n===12||n===13||n===14||n===17){
      pot(0,.296,0,.929,.564,n===12?wood:c);
      if(n===11){
        disc(0,.587,0,.81,.048,.816,gold);
        for(let j=0;j<4;j++)oval((j-2)*.121,.633,0,.132,.074,.236,swatch(j));
      }else if(n===14||n===17){
        disc(0,.666,0,.716,.428,.718,n===14?clay:lemon);
        if(n===14)disc(0,.908,0,.837,.141,.827,c);
        else face(.372,.554,0,.245,.512,.176,metal);
      }else for(let j=0;j<5;j++)oval(.266*Math.sin(j*tau/5),.62+(j%2)*.112,.226*Math.cos(j*tau/5),.312,.419,n===12?.46:.33,n===12?page:paints[j],0,j);
    }else if(n===15||n===16||n===18){
      box(0,.159,0,.992,.308,.949,n===18?ink:wood);
      if(n===18)for(const i of sides)box(.418*i,.313,0,.036,.351,.996,ink);
      if(n===15)for(let j=-1;j<=1;j++){
        rod(.235*j,.37,-.144,j*.235,.369,.426,.074,metal);oval(.235*j,.388,-.266,.109+j*.039,.128,.291,metal);
      }else for(const s of sides)for(const i of sides){
        textile(.243*s,.413,i*.216,.356,.294,.343,ivory);
        box(.243*s,.587,i*.216,.328,.096,.326,n===16?rose:s===1?(i===1?green:lemon):cherry);
      }
    }else if(n===19){
      disc(0,.341,0,.884,.651,.886,page);disc(0,.677,0,.907,.138,.905,white);
      for(let j=0;j<5;j++)oval(.303*Math.sin(j*tau/5),.832,.324*Math.cos(j*tau/5),.166,.253,.201,cherry);
    }else if(n===20){
      for(const s of sides){cone(s*.237,.396,0,.441,.751,.62,s===1?ivory:wood);disc(s*.237,.821,0,.289,.178,.366,metal);}
    }else if(n===21){
      box(0,.233,0,.871,.463,.898,c);disc(0,.474,.178,.445,.068,.515,ink);
      box(0,.691,-.116,.841,.146,.28,deep);
      for(const s of sides)oval(.371*s,.602,-.125,.25,.341,.393,ink);
    }else if(n===22){
      box(0,.303,0,.969,.612,.934,c);box(0,.621,0,.618,.045,.342,ink);
      for(const s of sides)box(s*.138,.787,0,.244,.447,.122,white,s*.223);
    }else if(n===23){
      oval(0,.326,0,.789,.675,.776,c);disc(0,.709,0,.316,.521,.324,c);disc(0,.977,0,.453,.05,.452,gold);
    }else if(n===25){
      for(const s of sides){
        disc(0,.5+s*.45,0,.877,.093,.88,wood);
        tip(0,.5+s*.188,0,.54,.394,.565,gold,s===1?Math.PI:0);
        disc(s*.365,.494,0,.055,.893,.055,metal);
      }
    }else if(n===26){
      disc(0,.407,0,.365,.81,.468,c);cone(0,.822,0,.734,.354,.792,ink,Math.PI);
    }else if(n===27){
      cone(0,.229,0,.93,.468,.85,metal);face(0,.58,0,.619,.512,.364,c);
    }else if(n===29){
      disc(0,.14,0,.721,.281,.758,c);oval(0,.606,0,.807,.782,.825,sky);
      tip(0,.514,.316,.266,.378,.253,leaf);
    }else if(n===31)for(let j=0;j<4;j++)textile(0,.089+j*.189,0,.962,.178,.848,swatch(j));
    else if(n===32||n===33||n===39||n===40){
      pot(0,.318,0,.841,.631,c);
      if(n===32)face(0,.673,0,.493,.496,.116,wood);
      if(n===33)for(let i=0;i<6;i++)disc(0,.112+i*.091,0,.544+i*.061,.047,.55+i*.061,wood);
      if(n===39)for(let j=-1;j<=1;j++)rod(0,.163,0,j*.314,.972,.05*j,.089,swatch(j+2));
      if(n===40){disc(0,.691,0,.887,.12,.891,metal);box(0,.073,.281,.257,.114,.345,ink);}
    }else if(n===34)oval(0,.294,0,.988,.579,.978,c);
    else if(n===35)textile(0,.306,0,.931,.61,.91,c);
    else if(n===36)for(const s of sides)face(.215*s,.256,0,.452,.511,.94,c);
    else if(n===37||n===38)for(const s of sides){
      box(s*.224,.167,0,.385,.314,.975,n===37?soft:wood);
      if(n===37)oval(s*.221,.399,-.185,.382,.382,.588,c);
      else for(const j of sides)rod(s*.224,.581,-.227,s*.224+j*.163,.287,.231,.083,c);
    }else if(n<=46){
      if(n===43||n===46){
        disc(0,.391,0,.812,.714,.97,c);
        for(let j=0;j<(n===43?12:8);j++){
          const a=j*tau/(n===43?12:8);disc(.325*Math.sin(a),.478,.329*Math.cos(a),.34,.826,.327,n===43?c:soft);
        }
      }else{
        box(0,.254,0,.992,.507,.993,c);
        for(let i=-3;i<=3;i++){
          if(n===41)box(.13*i,.626,0,.091,.321,.193,ivory,0,.629);
          if(n===42||n===44)box(.132*i,.603,0,.067,.17,.966,n===42?ivory:wood,0,n===42?.126:0);
          if(n===45)for(let j=-2;j<=2;j++)if((i+j)%2)box(.137*i,.619,.187*j,.131,.219,.183,ivory);
        }
      }
    }else if(n===47){
      disc(0,.274,0,.591,.54,.597,c);
      for(let i=-2;i<=2;i++)rod(0,.092,0,i*.153,.876+i*.044,i*.039,.063,swatch(i+2));
    }else if(n===48){
      disc(0,.309,0,.555,.618,.743,c);rod(.089,.233,0,.476,.825,0,.163,metal);face(-.152,.698,0,.447,.498,.217,ink);
    }else{
      box(0,.264,0,.939,.528,.907,wood);
      if(n===49)for(let i=-1;i<=1;i++)disc(i*.255,.653,0,.211,.38,.393,swatch(i+1));
      else for(let i=-1;i<=1;i++)box(0,.599,.253*i,.754,.68-i*.213,.084,i===0?ivory:c);
    }
  }
  function camera(y=0){
    box(0,y+.266,0,.81,.435,.549,ink);
    box(0,y+.473,0,.819,.071,.55,metal);
    box(0,y+.541,0,.288,.106,.314,ink);
    wheel(.088,y+.251,.32,.345);face(.087,y+.252,.408,.154,.148,.081,teal);
  }
  function hobby(){
    if(n===1){
      oval(0,.4,0,.989,.224,.223,ivory);
      box(0,.415,0,.19,.057,.995,c,0,.101);
      tip(-.354,.559,0,.192,.385,.112,c,.308);
      for(let i=0;i<6;i++)face((i-2)*.102,.442,.088,.033,.052,.056,ink);
    }else if(n===2||n===3){
      cone(0,.14,0,.986,.248,.691,wood,Math.PI);
      box(0,.27,0,.969,.038,.663,ivory);
      box(0,.601,0,.032,.701,.076,trim);
      if(n===2){
        tip(.17,.59,0,.29,.614,.091,c,.397);
        tip(-.209,.541,0,.343,.453,.089,ivory,-.404);
      }else{
        box(-.197,.438,0,.345,.358,.535,c);
        box(-.197,.5,.273,.274,.109,.037,sky);
        rod(.31,.297,0,.359,.83,0,.036,gold);rod(.359,.795,0,0,.856,0,.024,ink);
      }
    }else if(n===4){
      for(const s of sides)rod(.375*s,0,.282*s,0,.483,0,.057,metal);
      for(let i=0;i<8;i++){
        const a=i*tau/8,x=.377*Math.cos(a),y=.504+.377*Math.sin(a);
        rod(0,.502,0,x,y,0,.024,wood);box(x,y,0,.134,.133,.412,swatch(i));
      }
    }else if(n===5||n===7){
      box(0,.353,0,.962,.396,.738,n===5?cherry:c);
      for(const s of sides)wheel(s*.299,.147,.378,.243);
      if(n===5){
        box(.283,.635,0,.328,.383,.737,cherry);
        box(.283,.689,.386,.27,.181,.036,sky);
        for(const s of sides)box(-.161,.64,.148*s,.546,.047,.037,metal);
      }else{
        for(const s of sides)box(s*.363,.753,0,.041,.391,.065,wood);
        for(let i=-3;i<=3;i++)box(.137*i,.936,0,.132,.121,.926,i%2?cherry:ivory);
      }
    }else if(n===6){
      for(const s of sides){wheel(.268*s,.264,0,.461);rod(.269*s,.267,.085,.051*s,.577,.086,.048,c);}
      rod(-.269,.267,.11,0,.265,.11,.049,gold);rod(.261,.738,.109,0,.265,.116,.044,ink);
      rod(-.107,.606,.081,.20,.571,.081,.034,c);box(-.117,.647,0,.189,.066,.207,ink);
    }else if(n===8){
      disc(0,.077,0,.968,.154,.938,wood);
      for(let i=-1;i<2;i++)tip(i*.222,.494-i*.041,.044*i,.477,.694-i*.086,.678,i%2?green:leaf);
    }else if(n===9||n===33){
      for(let j=0;j<3;j++)rod(.412*Math.cos(j*tau/3),0,.424*Math.sin(j*tau/3),0,.595,0,.053,trim);
      if(n===9)rod(-.414,.479,0,.377,.872,0,.224,metal);
      else camera(.408);
    }else if(n===10)camera(-.03);
    else if(n===13)books(0,0,0,.935,.988,.838,7);
    else if(n===14){
      disc(0,.051,0,.624,.097,.551,wood);
      oval(0,.581,0,.798,.775,.844,sea);rod(-.145,0,0,.159,.981,0,.033,gold);
      for(let i=-1;i<2;i++)oval(.204*i,.59+.147*i,.324,.238,.322,.181,green,-.369);
    }else if(n<=15){
      const count=n===15?3:n===12?2:1;
      for(let i=0;i<count;i++){
        const x=n===12?i*.467-.233:0,y=n===15?i*.211:0,w=n===12?.416:.921;
        box(x,y+.094,0,w,.159,.858,page);
        for(const h of [.031,.184])box(x,y+h,0,w+.032,.058,.927,swatch(i));
        if(n===12)for(let j=-2;j<=2;j++)box(x,.219,j*.13,.306,.033,.04,ink);
      }
      if(n===11)box(0,.233,0,.463,.061,.305,gold);
    }else if(n<=20){
      if(n===19){
        for(let i=-2;i<=2;i++)oval(i*.167,.532,0,.246,.798-.021*i*i,.444,wood,.209*i);
        oval(0,.287,.113,.785,.524,.493,trim);
      }else{
        oval(0,.494,0,.996,.987,.996,n===17?clay:n===20?c:ivory);
        if(n===16)for(let i=0;i<6;i++)oval(.321*Math.sin(i*tau/6),.486+.329*Math.cos(i*tau/6),.303,.228,.216,.23,ink);
        if(n===17||n===18)for(let j=0;j<(n===17?4:3);j++)disc(0,.499,0,1,.039,1,n===17?ink:sea,n===17?j*.783:j*1.048,0,j*.121);
        if(n===20)for(let i=-1;i<=1;i++)face(i*.12,.618+.081*(i%2),.458,.085,.092,.074,ink);
      }
    }else if(n===21||n===22){
      box(0,.059,0,.989,.112,.99,wood);
      for(let i=0;i<6;i++)for(let j=0;j<6;j++){
        if((i+j)%2)box((i-2.5)*.153,.129,(j-2.5)*.154,.149,.037,.149,ivory);
        if((j===0||j===5)&&i%2)cone((i-2.5)*.153,.235,(j-2.5)*.154,.122,n===21?.186:.325,.122,j?ink:c);
      }
    }else if(n===23){
      textile(0,.263,0,.983,.449,.472,c);box(0,.268,.251,.607,.36,.062,ink);
      for(const s of sides)face(.389*s,.32,.223,.092,.093,.063,ivory);
    }else if(n===24){
      box(0,.249,0,.926,.491,.842,wood);
      for(const s of sides)for(const j of sides){
        box(.353*s,.492,.32*j,.255,.529,.241,page);tip(.352*s,.84,.32*j,.32,.32,.335,c);
      }
    }else if(n===25){
      disc(0,.091,0,.552,.182,.723,wood);
      disc(0,.393,0,.121,.488,.18,gold);
      for(const s of sides)face(.308*s,.677,0,.334,.316,.099,gold);
      cone(0,.698,0,.729,.569,.707,lemon,Math.PI);
    }else if(n<=28){
      const body=n===27?deep:n===28?wood:c;
      oval(0,.215,0,.837,.411,.337,body);
      oval(0,.382,0,.572,.291,.31,body);
      box(0,.681,0,.103,.566,.141,trim);
      face(0,.314,.142,.23,.118,.091,ink);
      for(let i=-1;i<2;i++)rod(.037*i,.182,.216,.037*i,.945,.085,.012,ivory);
      if(n===27)for(const s of sides)tip(s*.239,.448,0,.211,.202,.237,deep);
      if(n===28)rod(.298,.047,.212,.453,.944,.211,.029,wood);
    }else if(n===29){
      for(const s of sides)rod(.443*s,0,.173,0,.96,.06,.055,wood);
      rod(0,.965,.049,0,.012,-.379,.078,trim);
      box(0,.591,.169,.793,.484,.106,ivory);face(.112,.66,.257,.287,.146,.048,c);
      tip(-.114,.476,.257,.413,.193,.067,leaf);
    }else if(n===30){
      oval(0,.497,0,.661,.994,.181,c,-.093);
      box(0,.494,.093,.052,.889,.067,ivory,-.093);
    }else if(n===31){
      disc(0,.166,0,.763,.326,.716,wood);
      for(let i=-1;i<2;i++){
        rod(.132*i,.167,0,.418*i,.998,0,.036,ink);wheel(.193*i,.394,.06,.139,c);
      }
    }else if(n===32){
      textile(0,.497,0,.52,.989,.122,wood);
      box(0,.499,.054,.439,.721,.024,c);
      for(const s of sides)for(const j of sides)oval(.239*s,.49+.31*j,.113,.14,.078,.152,ink);
    }else{
      if(n===34)box(0,.486,-.207,.966,.977,.55,trim);
      else for(const s of sides)rod(.331*s,0,0,-.311*s,.569,0,.063,metal);
      box(0,.565,.132,.994,.101,.688,ink);
      for(let i=0;i<18;i++){
        box((i-8.5)*.05,.633,.245,.048,.056,.468,ivory);
        if(i%3)box((i-8.5)*.05-.02,.67,.093,.023,.026,.271,ink);
      }
    }
  }
  function pet(){
    if(n===1||n===5||n===7||n===8){
      if(n===1)oval(0,.489,0,.982,.974,.974,c);
      if(n===5)tip(0,.5,0,.996,.984,.984,c);
      if(n>=7){
        box(0,.438,0,.926,.861,.848,n===7?ivory:c);
        if(n===8)face(0,.865,0,.361,.271,.156,ink);
      }
      face(0,.369,n===5?.289:.407,.572,.551,.158,deep);
      if(n===8)for(let j=-2;j<=2;j++)box(.096*j,.375,.491,.028,.453,.023,metal);
      if(n===1)for(const s of sides)tip(s*.249,.843,.077,.214,.253,.176,c);
    }else if(n===2||n===3||n===4){
      const tint=n===3?wood:c;
      oval(0,.169,0,.964,.337,.917,tint);
      for(let i=0;i<9;i++){
        const a=i*tau/9;oval(.339*Math.sin(a),.27,-.338*Math.cos(a),.296,.379,.312,tint);
      }
      oval(0,.251,0,.577,.309,.579,soft);
      if(n===3)for(const s of sides)face(.371*s,.407,0,.211,.354,.187,wood);
      if(n===4)for(const s of sides)rod(s*.323,0,0,s*.445,.933,0,.069,wood);
    }else if(n===6){
      for(const s of sides)for(const j of sides)wheel(.313*s,.145,.299*j,.222);
      box(0,.452,0,.924,.391,.684,c);oval(-.219,.666,0,.584,.636,.707,soft);
      rod(-.363,.459,0,-.448,.943,0,.045,ink);
    }else if(n<=12){
      const count=n===9?2:1;
      box(0,.064,0,.922,.11,.742,wood);
      for(let j=0;j<count;j++){
        const x=(j-(count-1)/2)*.433;
        cone(x,.295,.125,.812/count,.357,.685,c);
        disc(x,.478,.125,.504/count,.034,.376,n===9&&j?wood:sky);
      }
      if(n===11)disc(0,.684,.119,.176,.407,.197,white);
      if(n===12)box(0,.618,-.207,.664,.736,.506,ivory);
    }else if(n===13||n===14){
      oval(0,.467,0,.781,.867,.757,c);
      if(n===13)for(let j=0;j<5;j++)disc(0,.481,0,.794,.046,.801,soft,j*.628,0,.366);
      else for(const s of sides){
        face(.213*s,.731,.156,.281,.366,.164,rose);
        face(.121*s,.512,.347,.091,.096,.064,ink);
      }
    }else if(n===15){
      rod(-.441,.062,0,.312,.912,0,.052,wood);
      for(const s of sides)oval(.299+s*.078,.838,.092,.113,.345,.291,c,s*.56);
    }else if(n===16){
      box(0,.123,0,.991,.243,.862,wood);
      for(let i=-3;i<=3;i++)box(i*.122,.281,0,.075,.074,.823,page);
      for(let j=-1;j<=1;j++)oval(.131*j,.341,-.181,.097,.093,.122,c);
    }else{
      box(0,.033,0,.961,.064,.941,wood);
      if(n===20){
        for(let i=0;i<4;i++)box(0,.126+i*.216,.36-i*.229,.837,.068,.257,c);
        for(const s of sides)rod(s*.377,0,.39,s*.377,.78,-.352,.077,wood);
      }else{
        disc(0,.471,0,.196,.857,.23,page);
        if(n===19)for(let i=0;i<8;i++)disc(0,.131+i*.097,0,.221,.047,.251,wood);
        else for(const s of sides)box(.117*s,.399+.181*s,0,.697,.043,.627,c);
        if(n===17){
          box(0,.773,0,.699,.321,.711,c);face(0,.749,.331,.306,.188,.135,deep);
          tip(0,.938,0,.85,.143,.889,wood);
        }else oval(0,.884,0,.69,.119,.676,c);
      }
    }
    if(on)oval(.29,.101,.348,.131,.19,.132,cherry);
  }
}

function apply(group,active){
  const state=owners.get(group);
  if(!state||state.active===active)return;
  const {item,palette,color}=state;
  const geometry=workshop(item,palette,color,active);
  if(!state.mesh){
    const material=new MeshStandardMaterial({vertexColors:true,roughness:.74,metalness:.045});
    state.mesh=new Mesh(geometry,material);
    state.mesh.castShadow=state.mesh.receiveShadow=true;
    state.mesh.name='cabinetry';
    group.add(state.mesh);
  }else{
    state.mesh.geometry.dispose();
    state.mesh.geometry=geometry;
  }
  state.active=active;
  state.mesh.material.emissive.set(active&&item.action==='light'?'#69491b':'#000000');
}

export function furnitureModel(item,palette=palettes[0],color){
  if(typeof item==='string')item=furnishingById.get(item);
  if(typeof palette==='string')palette=palettes.find(p=>p.id===palette)??palettes[0];
  const group=new Group();
  group.name='furniture-'+item.id;
  owners.set(group,{item,palette,color});
  apply(group,false);
  return group;
}
export function setFurnitureState(group,active){
  apply(group,!!active);
}
export function disposeFurniture(group){
  const state=owners.get(group);
  if(!state)return;
  state.mesh.geometry.dispose();state.mesh.material.dispose();
  owners.delete(group);
  group.removeFromParent();group.clear();
}
