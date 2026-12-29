import {MathUtils} from 'three';
import {cabinPrint} from './cabin-print.js';

// The bedroom opens into a wider playroom on the west, away from the street.
// The heights refer to the same floor as the cushion and the water tray.
export function buildCatRoom({block,disc,ring,oval,chunk,motif,panel}){
  const teal='#166260',oak='#ae6944',honey='#e39748',cream='#fff0c5',pine='#f5c884',
    gold='#f8b83d',clay='#be5642',rose='#e8735d',blue='#359e93',ice='#bde4df';
  // Keep the entire west wing within the surveyed space between the
  // footway and the bed. The inside corner stays open to the play mat.
  function west(mesh){
    mesh.scale.set(.79,1,.84);
    mesh.position.set(-.249,0,.317);
    return mesh;
  }
  // Continue the cedar floor across both arms of the L, with no coplanar faces.
  block(teal,-1.843,-.034,1.015,1.274,.124,1.89);
  block(oak,-1.843,.019,1.015,1.314,.053,1.93);
  for(let i=0;i<11;i++)block(['#d7a063','#cb8b54','#dea668'][i%3],-1.843,.048,
    .05+1.93*(i+.5)/11,1.314,.033,1.93/11-.005);
  // Hooded litter tray in the far corner with a lip, open entrance and
  // scooped litter texture. Leave the entire side aisle unobstructed.
  const bx=-1.94;
  block(teal,bx,.138,.55,.918,.15,.84);
  block('#dfbe8b',bx,.216,.55,.83,.028,.764);
  for(let i=1;i<=26;i++)
    oval(i%3?'#f1d79b':'#cfad82',bx+.35*Math.sin(i*4),.228,.55+.31*Math.cos(i*7),.034,.01,.025,0,6);
  block(ice,bx,.464,.166,.87,.56,.07);
  for(const s of [-1,1]){
    block(ice,bx+.412*s,.469,.55,.073,.567,.79);
    block(blue,bx+.365*s,.469,.944,.146,.564,.036);
  }
  block(blue,bx,.718,.944,.618,.066,.036);
  block(cream,bx,.757,.556,.948,.088,.91);
  for(let j=-2;j<=2;j++)block(teal,bx+j*.052,.802,.55,.019,.006,.184);
  block(rose,bx,.08,1.103,.716,.031,.24);

  // Sisal climbing tree with two offset platforms and a suspended canvas bed.
  for(const [x,height,z] of [[-2.335,1.16,1.492],[-1.338,.86,1.566]]){
    disc(oak,x,.119,z,.161,.168,.11);
    disc('#dcaa65',x,.14+height/2,z,.084,.084,height);
    for(let i=0;i<12;i++)ring(i%2?cream:pine,x,.202+i*.043,z,.085,.012);
    disc(teal,x,height,z,.19,.19,.036);
    disc(cream,x+.061,height+.026,z,.19,.209,.041);
  }
  disc(oak,-1.114,.292,1.252,.228,.226,.067);
  disc(blue,-1.114,.336,1.252,.236,.24,.047);
  disc(honey,-1.114,.19,1.252,.066,.071,.22);
  for(let i=0;i<=16;i++){
    const u=(i-8)/8;
    const x=-1.84+u*.49,y=.56+.215*u*u;
    block(i%4===0?cream:rose,x,y,1.575,.075,.045,.554,0,0,.72*u);
    oval(clay,x,y,1.85,.045,.035,.029,0,6);
  }
  west(chunk('garden-climbing-tree'));
  // A woven play mat, a fabric fish and a soft rabbit by the pillow.
  oval('#ffa351',.16,.141,1.5,.17,.067,.076);
  for(const s of [-1,1])oval(rose,.34,.14,1.50+.045*s,.078,.057,.042,s*.37);
  oval(teal,.067,.164,1.557,.014,.015,.01);
  const fish=chunk('garden-fish');
  oval(cream,.864,.242,1.147,.134,.182,.12);
  oval(cream,.864,.477,1.15,.17,.155,.136,0,16);
  for(const s of [-1,1]){
    oval(cream,.864+s*.085,.693,1.15,.057,.16,.053,-s*.19);
    oval('#ffac9d',.864+s*.088,.715,1.192,.03,.106,.022,-s*.19);
    oval(teal,.864+s*.071,.493,1.27,.016,.023,.014);
    oval(cream,.864+s*.091,.14,1.243,.07,.055,.055);
  }
  oval(rose,.864,.453,1.281,.022,.017,.012);
  ring(blue,.864,.355,1.143,.113,.034);
  oval(teal,.017,.066,1.456,.75,.014,.415,0,32);
  for(let i=0;i<4;i++)ring(i%2?blue:cream,.017,.08,1.456,.64-i*.065,.011,.51);
  chunk('garden-playroom');

  // Back wall, shelf and cat-sized opening. A separate service window
  // keeps the water tray in reach from the outside.
  block(pine,-.746,.784,-.857,.817,1.44,.07);
  for(let i=0;i<9;i++)block(i%2?cream:'#f6dfaa',-1.1+.084*i,.781,-.816,.081,1.426,.021);
  block(teal,-.33,.794,-.858,.072,1.48,.078);
  block(teal,.491,.8,-.856,.064,1.47,.076);
  block(honey,.082,1.27,-.86,.776,.47,.07);
  block(teal,.082,1.031,-.86,.81,.071,.094);
  block(cream,.817,1.255,-.86,.6,.489,.054);
  block(teal,.817,1.013,-.86,.609,.06,.078);
  block(teal,.817,.119,-.86,.609,.092,.078);
  block(oak,-.777,1.13,-.744,.68,.054,.161);
  for(let i=0;i<6;i++){
    const h=.164+(i*7%4)*.026;
    block([rose,blue,teal,clay][i%4],-1.03+.065*i,1.155+h/2,-.74,.058,h,.109);
    block(cream,-1.03+.065*i,1.21,-.681,.058,.014,.008);
  }
  motif(-.523,1.258,-.702,.093);
  block(teal,0,1.55,-.839,2.37,.119,.077);
  block(gold,0,1.496,-.84,2.37,.019,.084);
  const back=chunk('garden-back');
  // Window behind the climbing tree.
  block(blue,-1.818,.42,.091,1.332,.731,.067);
  panel(-1.818,1.157,.091,1.301,.754);
  block(oak,-1.812,.81,.115,1.321,.051,.131);
  const window=west(chunk('garden-window'));
  block(teal,-1.68,1.153,.443,.962,.531,.042);
  block(honey,-1.68,1.153,.467,.923,.486,.018);
  const frame=chunk('garden-picture');
  const picture=cabinPrint();
  if(picture)frame.add(picture);
  // The round door medallion uses the supplied back-view design.
  block(blue,0,-.471,0,.758,.943,.047);
  for(let i=0;i<9;i++)block(i%2?teal:'#247576',0,-.096*i-.074,.027,.743,.08,.014);
  const door=chunk('garden-door');
  const ink='#251d21',yellow='#ffd124',white='#fff9ed';
  oval(ink,0,0,0,.301,.301,.019,0,32);
  oval(yellow,0,0,.012,.282,.282,.019,0,32);
  for(const s of [-1,1]){
    oval(ink,s*.112,.121,.034,.069,.069,.018,0,20);
    oval(white,s*.059,-.045,.038,.06,.044,.012);
    oval(ink,s*.095,-.14,.039,.025,.074,.014,s*.54);
    oval(white,s*.124,-.203,.043,.034,.028,.017,s*.51);
  }
  oval(ink,0,-.106,.045,.062,.079,.016);
  oval(ink,0,.037,.056,.119,.119,.019,0,28);
  oval('#d70f32',0,-.218,.046,.075,.066,.018);
  const badge=chunk('garden-medallion');
  door.add(badge);
  badge.position.set(0,-.46,.041);
  door.position.set(.083,1.015,-.858);
  function windowWall(x,z,w){
    block(teal,x,.21,z,w,.314,.071);
    block(pine,x,1.419,z,w,.202,.075);
    panel(x,.836,z,w,.96);
    block(honey,x,.37,z,w,.057,.117);
  }
  // Bake the posts and eaves into their own wall's cutaway. Leaving a
  // separate beam in the floor mesh obscures the cushion in side views.
  function sideWall(width,post){
    windowWall(0,0,width);
    block(teal,post,.824,-.02,.094,1.52,.091);
    block('#194349',post,.204,-.02,.138,.28,.135);
    block(gold,post,.333,-.02,.156,.035,.15);
    block(teal,0,1.552,-.02,width,.109,.096);
    for(const end of [-1,1])block(blue,post+end*.2,1.361,-.02,.55,.066,.079,0,0,end*.80);
  }
  windowWall(-.53,1.947,3.345);
  motif(.901,1.409,1.994,.135);
  const front=chunk('garden-front');
  sideWall(2.778,.845);
  const right=chunk('garden-east');
  right.position.set(1.145,0,.535);
  right.rotation.y=Math.PI/2;
  windowWall(0,0,1.57);
  const left=chunk('garden-west');
  left.position.set(-2.191,0,1.168);
  left.rotation.y=-Math.PI/2;
  sideWall(1.23,-.072);
  const corner=chunk('garden-corner');
  corner.position.set(-1.145,0,-.238);
  corner.rotation.y=-Math.PI/2;
  return {
    show(view){
      front.visible=view.z>-.08;
      back.visible=frame.visible=window.visible=door.visible=view.z<.08;
      left.visible=corner.visible=view.x<.20;
      right.visible=view.x>-.20;
    },
    play(action){
      const tap=action?.play ? Math.max(0,Math.sin(action.elapsed*6))*action.play : 0;
      fish.position.z=.064*tap;
      fish.position.y=.018*tap;
    },
    door(action){
      const t=action?.elapsed;
      const lap=action?.lap;
      const outside=lap==null?0:MathUtils.smoothstep(Math.min(lap,action.lapEnd-lap),2.65,3.42);
      door.scale.y=action?.name==='veranda'?
        1-.96*(1-outside)*(MathUtils.smoothstep(t,0,1.15)-MathUtils.smoothstep(t,7.4,8.38)
          +MathUtils.smoothstep(t,37.58,38.68)-MathUtils.smoothstep(t,43.31,44.79)):1;
      badge.visible=door.scale.y>.8;
    }
  };
}
