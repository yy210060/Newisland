// Setbacks are island-local. These plots are outside the protected footpaths,
// bridge landings, transfer ramps, station forecourts and existing workshops.
// Reserve the full area (including the movable canopy) before placing trees.
export const ateliers={
  soochow:[9.55,-2.45,4.56,3.13],
  gender:[4.115,-2.685,3.6,2.46],
  justice:[4.4,-2.22,1.97,2.66],
  migration:[3.85,3.21,3.96,2.54],
  disability:[2.185,-5.01,3.11,1.93],
  children:[3.85,-.12,3.28,2.11],
  expression:[-2.48,-3.24,3.14,2.05],
  labor:[-.64,-3.21,4.76,3.04],
  indigenous:[-3.06,4.28,3.48,2.17],
  housing:[-1.335,-4.38,3.93,1.96],
  environment:[1.95,-3.92,3.43,2.21],
  'transitional-justice':[2.68,1.51,1.32,1.22]
};

const stone='#c9bfa9',ivory='#ffebc4',oak='#975c3d',pine='#46593f',brass='#d99839';
const slate='#354751',blue='#427ab0',coral='#bf4c44',jade='#228780',azure='#88bdc8';
const sides=[-1,1],rainbow=['#d84859','#ef7c34','#f6c83a','#4aa46a','#398ace','#8a57a7'];

export function addAtelier(k,id){
  if(!ateliers[id])return null;
  const [x,z,w,d]=ateliers[id];
  const labels=[];
  // Use the surrounding streetscape batches. Sloping lots get individual
  // footings or vertical brick courses rather than a rectangular paving slab.
  const part=(shape,c,u,y,v,a,b,r,angle=0,tilt=0,surface='paint')=>
    k.part(shape,x+u,1.65+y,z+v,a,b,r,c,angle,tilt,surface);
  const B=(...args)=>part('box',...args);
  const O=(...args)=>part('canopy',...args);
  const post=(c,u,h,v,r=.061)=>B(c,u,h/2-.02,v,r,h+.04,r);
  const disc=(c,u,y,v,r,h)=>part('column',c,u,y,v,r,h,r);
  const light=(u,y,v,a=.24,b=.044,r=.04,tint='#ffdfa3')=>k.lamp(x+u,1.65+y,z+v,a,b,r,tint);
  const lettering=(u,y,v,a,h,text,color)=>{
    B(color,u,y,v,a,h,.05);
    labels.push({x:x+u,y:1.65+y,z:z+v+.029,width:a,height:h,text,color});
  };
  const leaf=(u,y,v,c)=>O(c,u,y,v,.35,.29,.31);
  const boxTree=(u,v,h)=>{
    disc('#ac7150',u,.14,v,.48,.28);
    post(oak,u,h,v,.085);
    for(const i of [-1,0,1])O(i===0?'#779f43':'#548251',u+i*.17,h-.29*i*i,v+i*.08,.58,.69,.53);
  };
  const slats=(u,y,v,a,h,n,c)=>{
    for(let i=0;i<n;i++)B(c,u+a*((i+.5)/n-.5),y,v,a/n*.63,h,.047);
  };
  switch(id){
    case 'soochow':{
      // Open-air book exchange and coffee bar in the eastern campus court.
      for(const s of sides){
        boxTree(s*1.77,1.16,1.48);
        B('#995340',s*1.67,.81,-1.09,.29,1.74,.48,0,0,'brick');
        B(stone,s*1.67,1.71,-1.09,.34,.09,.53);
      }
      B('#4c655d',0,1.81,-.98,3.87,.16,.93);
      for(let i=0;i<12;i++)B('#be9a65',(i-5.5)*.31,1.91,-.98,.049,.054,.94);
      B('#754832',-.88,.83,-1.29,1.44,1.68,.16);
      for(let j=0;j<4;j++){
        B(oak,-.88,.23+j*.36,-1.11,1.49,.063,.37);
        for(let i=0;i<12;i++){
          const h=.174+(j*17+i*11)%9*.013;
          B([jade,brass,ivory,blue,coral][(i+3*j)%5],-1.51+i*.113,.26+j*.36+h/2,-1.076,.103,h,.211);
        }
      }
      light(-.84,1.72,-.68,1.29);
      B(jade,.85,.79,-1.23,1.42,1.51,.16);
      B(oak,.86,.29,-.82,1.53,.57,.50);
      B(ivory,.86,.59,-.82,1.61,.062,.57);
      for(let i=0;i<5;i++)disc(i%2?coral:ivory,.34+i*.127,.708,-.847,.102,.17);
      B(slate,1.27,.79,-.86,.46,.346,.31);
      B(brass,1.27,.87,-.693,.37,.052,.04);
      lettering(.845,1.28,-1.111,1.06,.382,['CAFÉ'],'#25554e');
      break;
    }
    case 'gender':{
      // A pair of waves made of faceted coloured glass, with a flower border.
      for(const s of sides){
        for(let i=0;i<12;i++){
          const a=(i-5.5)/5.5;
          const u=a*1.48,v=s*(.23+.22*Math.cos(a*3.4));
          const h=1.59+.53*s*Math.sin(a*3.10);
          B(rainbow[Math.floor(i/2)],u,h/2,v,.227,h,.083,0,0,'glass');
          B(ivory,u,h+.018,v,.241,.042,.096);
          light(u,h-.041,v+.045,.203,.034,.024);
        }
        for(let i=0;i<9;i++){
          const u=(i-4)*.361,v=s*.90;
          const y=.34+.13*Math.cos(u*1.9+s*.62);
          disc('#917763',u,y/2,v,.372,y);
          leaf(u,y+.09,v,pine);
          O(i%2?'#ffd26c':'#fe847e',u,y+.204,v,.24,.135,.23);
        }
      }
      break;
    }
    case 'justice':{
      // Stone reflecting basin and an open bronze law book, facing the forecourt.
      for(const [h,r,tint] of [[.155,1.75,'#8c8c8e'],[.346,1.60,stone],[.422,1.42,'#66a7b9']])
        part('cylinder',tint,0,h,0,r,h<.3?.35:.124,r);
      disc('#526377',0,.62,0,.35,.35);
      for(const s of sides){
        const u=s*.345;
        B('#60413a',u,1.131,0,.673,.92,.14,s*.22,.141);
        B(ivory,u,1.133,.044,.632,.863,.102,s*.22,.141);
        for(let i=0;i<7;i++)B(i?oak:brass,u,1.423-i*.096,.173-i*.0135,i===0?.243:.432,i?.016:.046,.026,s*.22,.141);
        light(u,.636,.121,.312,.056,.074);
      }
      B(brass,0,1.124,.083,.06,.896,.055,0,.141);
      break;
    }
    case 'migration':{
      // Adjacent Vietnamese and Indonesian kiosks with individual shop signs.
      for(const s of sides){
        const u=s*.94,paint=s<0?jade:coral;
        for(const e of sides)post(oak,u+e*.828,1.59,-.67,.12);
        B('#72503e',u,.75,-1.033,1.77,1.51,.19);
        B(paint,u,.27,-.541,1.64,.56,.59);
        slats(u,.27,-.231,1.56,.44,12,ivory);
        B(stone,u,.568,-.521,1.763,.072,.63);
        for(let j=0;j<5;j++){
          const q=u+(j-2)*.245;
          if(s<0)O('#efb559',q,.691,-.48,.167,.151,.434,.081);
          else {
            disc(j%2?ivory:'#bd9161',q,.729,-.46,.183,.253);
            disc(oak,q,.872,-.46,.196,.046);
          }
        }
        B(paint,u,1.64,-.625,1.864,.105,.985);
        lettering(u,1.307,-.499,1.246,.363,s<0?['BÁNH MÌ']:['KOPI'],'#3d372e');
        light(u,1.57,-.375,1.26);
      }
      break;
    }
    case 'disability':{
      // Open barrier-free demonstration entrance. The split door is animated
      // separately. The guide strip has a contrasting warning field at the sill.
      for(const s of sides){
        B('#336695',1.11*s,.831,-.43,.714,1.77,.13);
        B(azure,1.11*s,.94,-.34,.566,1.07,.047,0,0,'glass');
        B('#f1b936',1.11*s,.804,-.304,.68,.083,.028);
      }
      B(slate,0,1.75,-.4,2.987,.156,.656);
      light(0,1.66,-.213,1.63);
      for(let i=-3;i<=3;i++)for(let j=0;j<3;j++)disc('#ebb642',i*.125,.029,-.13+j*.114,.086,.047);
      for(let i=-1;i<=1;i++)B('#f7c849',i*.126,.026,.479,.078,.047,.60);
      break;
    }
    case 'children':{
      // Colour-block rubber tiles and a three-dimensional sunrise mural.
      B('#88b8c6',0,.753,-.74,3.106,1.56,.154);
      part('column','#ffcb36',-.69,1.084,-.622,.657,.097,.657,0,Math.PI/2);
      for(let i=-3;i<=3;i++){
        const h=.52+.27*Math.cos(i*1.35);
        B(i%2?'#288070':'#569571',i*.414,h/2,-.585,.417,h,.105);
        O(ivory,.6+i*.14,1.157+.074*Math.cos(i*1.43),-.59,.314,.217,.173);
      }
      for(let i=0;i<6;i++)for(let j=0;j<3;j++)
        B([jade,'#ec9061','#efb93b','#dc7771'][((i+j*3)%4)],(i-2.5)*.51,.016,.26+(j-1)*.462,.501,.044,.454);
      for(let i=0;i<5;i++){
        const h=.122+.059*(i%3);
        disc(i%2?blue:'#ea665b',i*.478-1,h/2+.039,.192+Math.sin(i*2)*.32,.36,h);
      }
      light(0,1.536,-.694,2.94);
      break;
    }
    case 'expression':{
      // Raised radio studio with acoustical fins, an interview table and mast.
      B('#885446',0,.49,-.31,2.92,1.036,1.21,0,0,'brick');
      B('#234355',0,1.647,-.806,2.9,1.35,.151);
      for(const s of sides){
        B('#4b5c65',1.337*s,1.65,-.305,.188,1.344,1.227);
        B('#6a9dab',1.215*s,1.589,-.268,.055,1.087,1.016,0,0,'glass');
        disc(coral,.468*s,1.17,-.3,.351,.321);
        post(slate,.36*s,1.75,.063,.039);
        O('#222635',.36*s,1.771,.057,.105,.213,.138);
      }
      B(oak,0,1.396,.055,1.62,.079,.41);
      B('#5c5263',0,2.335,-.27,2.997,.177,1.37);
      light(0,2.235,-.026,2.25);
      lettering(0,2.329,.431,1.187,.296,['ON AIR'],'#961d32');
      post(slate,1.18,3.49,-.455,.056);
      for(let i=0;i<3;i++)B(ivory,1.18,2.941+i*.185,-.455,.578-i*.075,.035,.043);
      light(1.18,3.51,-.455,.083,.092,.083,'#ff675c');
      break;
    }
    case 'labor':{
      // Sawtooth clerestory, two glazed loading bays and a gantry hoist.
      B('#a5573d',-.92,.744,-.29,2.495,1.55,1.93,0,0,'brick');
      for(const u of [-1.506,-.348]){
        B(slate,u,1.215,.703,.839,.539,.067);
        for(let i=-1;i<=1;i++)B(azure,u+i*.253,1.21,.75,.216,.434,.029,0,0,'glass');
        part('roof','#605748',u,1.884,-.301,1.29,.78,2.13,0,0,'roof');
      }
      for(const s of sides){
        const u=1.302+s*.854;
        post('#dc922c',u,2.413,.477,.172);
        B('#4b565e',u,.381,.477,.404,.82,.534);
      }
      B(brass,1.3,2.414,.48,1.983,.247,.303);
      for(let i=0;i<6;i++)B(slate,.537+i*.308,2.415,.644,.112,.185,.028);
      B(slate,1.2,2.211,.477,.423,.157,.307);
      for(const s of sides)B(slate,1.2+s*.074,1.852,.477,.023,.747,.023);
      B('#b0733f',1.2,1.213,.477,.774,.552,.61);
      for(const s of sides)B(ivory,1.2+s*.249,1.207,.477,.048,.576,.655);
      light(1.27,2.263,.664,.974);
      break;
    }
    case 'indigenous':{
      // A material study of stacked slate construction in Paiwan homes.
      // Omit lineage, clan and ceremonial emblems from the model.
      for(let i=0;i<10;i++){
        const color=['#676769','#979594','#777476'][i%3];
        for(const s of sides)B(color,.932*s,.061+i*.129,-.158,1.159,.124,1.367,0,0,'stone');
        B(color,0,.061+i*.129,-.748,.801,.124,.187);
      }
      B(oak,0,.588,-.454,.686,1.172,.142);
      slats(0,.588,-.342,.66,1.155,6,'#774532');
      B('#8a7458',0,1.261,.438,.904,.137,.161);
      for(const s of sides)for(let i=0;i<7;i++){
        B(i%2?'#464f58':'#5f6367',0,1.701-i*.060,-.123+s*(.069+i*.12),3.192,.084,.16,0,s*.451,'stone');
      }
      B('#3a454f',0,1.773,-.123,3.222,.102,.135);
      for(const u of [-1.151,-.605,.921,1.285])disc(stone,u,.095,.783,.274,.183);
      light(0,1.175,.378,.584,.035,.07,'#f3c189');
      break;
    }
    case 'housing':{
      // A planted roof shared by two staggered row houses.
      for(const s of sides){
        const u=.851*s,h=s<0?2.285:1.494;
        B(s<0?'#c57a5f':'#c7a77b',u,h/2-.012,-.137,1.581,h,1.349,0,0,'brick');
        B(stone,u,h,-.137,1.678,.131,1.474);
        for(let i=0;i<(s<0?2:1);i++){
          const y=h-.49-i*.855;
          B('#47727c',u,y,.563,1.173,.573,.062,0,0,'glass');
          for(const j of [-1,0,1])B(ivory,u+j*.488,y,.612,.031,.562,.063);
          B('#754832',u,y-.286,.644,1.218,.11,.322);
          light(u+.241,y,.598,.385,.423,.014);
        }
        for(let i=-2;i<=2;i++){
          B(oak,u+i*.263,h+.164,-.226,.239,.203,.607);
          O(i%2?pine:'#81a956',u+i*.263,h+.334,-.226,.255,.377,.501);
        }
      }
      break;
    }
    case 'environment':{
      // Reed beds, a floating oxygen probe and a solar-powered staff gauge.
      part('cylinder','#61716b',0,.072,.022,3.072,.174,1.878);
      part('cylinder','#4495a0',0,.162,.022,2.926,.024,1.745,0,0,'glass');
      for(let i=0;i<17;i++){
        const a=i*1.622,u=1.118*Math.cos(a),v=.627*Math.sin(a);
        if(u>0 && v>-.38)continue;
        const h=.41+(i%5)*.085;
        post('#748b3b',u,h,v,.043);
        O('#b9703c',u,h,v,.081,.217,.081);
        O('#678c40',u+.111,.318,v,.057,.408,.08,0,.422);
      }
      disc('#f5a52d',.408,.226,.206,.407,.126);
      disc(ivory,.408,.366,.206,.136,.16);
      post(slate,1.261,1.57,-.41,.077);
      B(blue,1.261,1.584,-.423,.781,.079,.573,0,.344,'glass');
      for(let i=-2;i<=2;i++)B(ivory,1.261+i*.147,1.633,-.423,.014,.017,.575,0,.344);
      for(let i=0;i<7;i++)B(i%2?coral:ivory,1.266,.378+.121*i,-.36,.123,.12,.038);
      light(1.27,1.354,-.321,.092,.063,.06,'#ffe4b1');
      break;
    }
    case 'transitional-justice':{
      // A low, uninscribed memorial, without figures, motion or sound.
      for(const s of sides)B('#737e79',s*.224,.329,-.17,.411,.709,.161,0,0,'stone');
      B('#aca89c',0,.073,.017,1.095,.173,.688,0,0,'stone');
      B('#999988',0,.158,.018,.952,.067,.585);
      for(const s of sides){
        leaf(s*.327,.205,.145,'#405d49');
        O('#f3eee1',s*.327,.32,.145,.127,.101,.127);
      }
      light(0,.203,.026,.044,.031,.203,'#eedfbc');
      break;
    }
  }
  return {local:[x,z],size:[w,d],labels};
}
