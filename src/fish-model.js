import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {
  BufferGeometry,CatmullRomCurve3,Color,DataTexture,DoubleSide,Float32BufferAttribute,
  Group,LinearFilter,LinearMipmapLinearFilter,Mesh,MeshStandardMaterial,SphereGeometry,
  SRGBColorSpace,TubeGeometry,Vector3
} from 'three';

// Side profiles at successive stations from the snout to the caudal peduncle.
// Half depth, half width, eye radius, fork depth, dorsal and pelvic colours,
// back/flank/belly, outline and vertical offset of the spine, in model units.
const stations=[0,.04,.12,.24,.38,.54,.7,.85,.94,1];
const species={
  salmon:[.285,.187,.056,.338,0x596963,0xc69168,0x354e4b,0xc1cbbf,0xfff9e9,
    [.084,.398,.65,.876,1,.972,.809,.544,.401,.383],[.024,.019,.01,.014,.026,.022,.011,.002,0,0]],
  porgy:[.49,.22,.081,.53,0x314254,0x293443,0x283b52,0x869da7,0xeee6cf,
    [.06,.27,.60,.89,1,.96,.79,.47,.23,.20],[0,.02,.06,.08,.07,.04,.02,0,0,0]],
  mullet:[.29,.205,.069,.61,0x526d77,0xb7bdad,0x254452,0x9bb3b0,0xf4f2db,
    [.11,.44,.72,.93,1,.98,.83,.57,.42,.39],[.046,.056,.051,.032,.01,0,0,0,0,0]],
  terapon:[.37,.174,.083,.54,0xb89446,0xf9ca62,0x776d48,0xe0d3a0,0xffedd0,
    [.055,.34,.66,.91,1,.96,.77,.46,.30,.28],[-.01,.01,.033,.05,.04,.01,0,0,0,0]],
  milkfish:[.326,.17,.067,.79,0x244e66,0x869fa3,0x20586d,0xb2ced5,0xfff9e8,
    [.045,.30,.61,.87,.99,1,.84,.53,.27,.24],[-.016,0,.02,.025,.022,.018,.01,0,0,0]],
  grouper:[.43,.26,.074,.07,0x93602d,0xb97536,0x574934,0xb79e6c,0xf7e7b9,
    [.13,.38,.66,.88,1,.99,.84,.57,.39,.36],[-.05,-.04,.012,.054,.05,.03,.01,0,0,0]],
  clown:[.55,.235,.092,.045,0xff7914,0xf98c12,0xf65c0a,0xff8b12,0xffbd45,
    [.07,.34,.67,.93,1,.96,.74,.42,.24,.24],[0,.03,.054,.061,.06,.031,.01,0,0,0]],
  butterfly:[.696,.172,.071,.07,0xffc618,0xffb40c,0xf0b408,0xfff5bf,0xffd531,
    [.025,.13,.26,.68,.957,1,.88,.57,.19,.16],[-.062,-.044,.012,.04,.06,.04,.008,0,0,0]],
  rabbit:[.52,.174,.075,.44,0xaa9552,0xf4bd36,0x635b3c,0xaba274,0xf0d8ae,
    [.048,.22,.53,.85,.98,1,.86,.51,.25,.25],[0,.012,.046,.063,.06,.04,.01,0,0,0]],
  tuna:[.389,.292,.066,.87,0x163e60,0x688da4,0x062340,0x478eb6,0xf1f4e4,
    [.046,.26,.58,.9,1,.935,.713,.377,.145,.128],[-.027,0,.018,.024,.014,0,0,0,0,0]],
  mahi:[.349,.159,.058,.804,0x1462ae,0x68ad52,0x057d89,0x86c633,0xffd83e,
    [.098,.62,.93,1,.966,.89,.732,.49,.26,.235],[-.035,.044,.111,.098,.07,.044,.022,0,0,0]],
  bream:[.476,.195,.082,.54,0xc09d36,0xffb705,0x56696b,0xb7c3bb,0xf4edd7,
    [.06,.27,.64,.93,1,.94,.76,.45,.257,.22],[-.035,-.01,.05,.064,.052,.026,.012,0,0,0]],
  scad:[.331,.174,.095,.77,0x367272,0xf2cb50,0x0b515a,0xa1c9c0,0xfcf6df,
    [.065,.275,.594,.908,1,.93,.754,.418,.236,.22],[-.043,-.023,.01,.03,.03,.011,0,0,0,0]],
  seabream:[.502,.227,.082,.532,0xc9655f,0xe89988,0xc54f54,0xf6aea0,0xfff8e6,
    [.08,.297,.624,.921,1,.956,.735,.419,.232,.211],[-.022,.011,.048,.08,.09,.064,.025,.008,0,0]],
  mackerel:[.28,.209,.075,.811,0x426179,0x77959b,0x103871,0x649da5,0xfff8e1,
    [.063,.267,.588,.889,.997,1,.767,.424,.209,.185],[0,.007,.016,.014,.009,.006,0,0,0,0]],
  sergeant:[.568,.192,.096,.574,0x93823d,0xb1b6ae,0xf0b824,0xe8dfad,0xdce8e5,
    [.072,.32,.64,.904,1,.964,.788,.445,.242,.213],[-.03,-.01,.024,.054,.052,.017,-.006,-.001,0,0]],
  tang:[.579,.173,.071,.083,0x144ac2,0x114cc9,0x1246c6,0x1761f1,0x559bfb,
    [.036,.243,.508,.819,.973,.994,.851,.501,.217,.183],[-.099,-.056,.005,.042,.047,.047,.028,0,0,0]],
  trigger:[.519,.204,.07,.109,0xd1ccaa,0xf9edd7,0x836045,0xc9ac85,0xfff6e6,
    [.088,.194,.422,.704,.922,.99,.816,.438,.241,.228],[-.015,-.012,0,.013,.029,.012,0,0,0,0]],
  idol:[.643,.139,.071,.084,0xfffbdd,0xffcf16,0xf2e8b0,0xfff9e3,0xf4c921,
    [.049,.116,.163,.395,.891,1,.813,.365,.16,.139],[-.223,-.205,-.164,-.065,.009,.013,-.044,-.041,-.013,0]]
};
const clamp=v=>Math.min(Math.max(v,0),1);
const sq=v=>v*v;
const {sin,cos,PI,abs}=Math;
function interpolate(values,x){
  let i=0;
  while(i<stations.length-2 && x>stations[i+1])i++;
  const t=clamp((x-stations[i])/(stations[i+1]-stations[i]));
  const a=values[i],b=values[i+1];
  const slope=j=>j===0 || j===stations.length-1 ? values[i+1]-values[i] :
    (values[j+1]-values[j-1])*(stations[i+1]-stations[i])/(stations[j+1]-stations[j-1]);
  return a+t*(slope(i)*(1-t)**2+t*((3-2*t)*(b-a)+(t-1)*slope(i+1)));
}

// Paint in projected side coordinates so both flanks match, even where the
// trunk narrows. This works in a worker or in Node without a canvas.
function skin(id,back,flank,belly,depth,profile,spine){
  const w=512,h=256,bytes=new Uint8Array(4*w*h);
  const channel=(rgb,k)=>rgb>>((2-k)*8)&255;
  const dark=0x172432;
  const spot=(x,y,r)=>sq(x)+sq(y)<r*r;
  for(let i=0;i<w;i++){
    const u=i/(w-1),arch=sin(u*PI);
    // Fill the visible texels and a margin for mip filtering only.
    const half=interpolate(profile,u)*h/3;
    const center=h*(.5+interpolate(spine,u)/(3*depth));
    const bottom=Math.max(0,Math.floor(center-half)-12),end=Math.min(h,Math.ceil(center+half)+12);
    for(let j=bottom;j<end;j++){
      const offset=4*(j*w+i),v=(j/(h-1)-.5)*3;
      let ink=null,shade=1,wash=0;
      const bright=clamp(.22-v*1.03),deep=clamp(v*1.07);
      const line=v-.17*arch;
      switch(id){
        case 'salmon':{
          // Soft pink lateral flush and nine rounded parr marks, tapering
          // with the body towards the caudal peduncle.
          const lateral=v-.055*arch;
          wash=.66*Math.exp(-sq(lateral/(.111+.123*arch)))*clamp((u-.138)*15);
          const band=(u-.299+.006*sin(u*26)+lateral*.012)*12.2;
          const n=Math.round(band);
          const oval=sq((band-n)/(.304+.027*sin(n*7)))+
            sq((lateral-.043*cos(n*3))/(.195+.267*arch+.038*sin(n*5)));
          if(n>=0&&n<9&&oval<1.29){
            const opacity=clamp((1.29-oval)*1.87);
            shade*=1-.565*opacity;
            wash*=1-.76*opacity;
          }
          // Irregular pepper speckles sit above the lateral stripe.
          const row=Math.floor(v*6),x=u*23+.36*cos(row*11);
          const hash=sin(Math.floor(x)*43+row*107);
          if(u>.192&&v>.167&&hash>.395&&
            spot(x-Math.floor(x)-.5+.21*hash,(v*6-row-.5+.21*cos(hash*56))*.62,.114+.032*sin(hash*72)))ink=0x1d323c;
          break;
        }
        case 'porgy':
          if(u>.24)shade-=.23*Math.pow(abs(cos((u-.31)*PI*7)),10)*clamp(.6+v);
          if(u>.24)shade-=.12*Math.pow(abs(cos(line*PI*7)),12);
          break;
        case 'bream':
          if(u>.22 && abs(line)<.78 && sq(sin(line*PI*6))+sq(sin(u*PI*58))<.410)ink=0xc5902a;
          if(spot((u-.271)*6,v-.17,.075))ink=dark;
          break;
        case 'mullet':
          if(u>.237 && abs(line)<.82 && abs(sin((line+.03)*PI*4.9))<.31)shade*=.58;
          if(spot((u-.287)*6,v-.116,.135))ink=dark;
          break;
        case 'milkfish':
          if(abs(line)<.018 && u>.21)ink=0x496c75;
          if(abs(line-.04)<.012 && u>.21)ink=0xcde9e9;
          break;
        case 'terapon':{
          const bend=v+arch*.59;
          if(abs(bend-.21*(1-u*u))<.072 || abs(bend-.68)<.089 || abs(bend-1.18)<.089)ink=dark;
          break;
        }
        case 'grouper':{
          if(cos((u+v*.034+.027*cos(v*9+u*37))*10*PI)>.24)shade*=.753;
          const row=Math.floor(v*8),a=u*28+.2*sin(row*21);
          const hash=cos(row*81+Math.floor(a)*137);
          if(spot((a%1)-.5+.125*hash,(v*8-row)-.5+.17*sin(hash*154),.251+.09*sin(row+Math.floor(a)*4)))ink=0xaa411c;
          break;
        }
        case 'clown':{
          const bands=Math.min(abs(u-.244-.031*(1-v*v))-.051,
            abs(u-.562+.044*Math.exp(-v*v*14))-.06-.042*Math.exp(-v*v*20),
            abs(u-.885-.018*v)-.044);
          if(bands<.016)ink=bands<0?0xfff9ec:0x261b22;
          break;
        }
        case 'butterfly':{
          if(u>.264 && u<.867 && v<.75 && v>-.68)ink=abs(sin((u*3.35+abs(v-.37))*17))<.175?0x574a39:0xfffbe6;
          if(abs(u-.189-v*.045)<.055 || abs(u-.866+.055*(v*v))<.044)ink=dark;
          break;
        }
        case 'rabbit':{
          const x=u*32+.15*sin(v*48),y=v*14+.16*sin(u*104);
          if(sq(x-Math.round(x))+sq(y-Math.round(y))<.049)ink=0xd4eee7;
          if(spot((u-.819)*4,v-.428,.157))ink=0x403524;
          break;
        }
        case 'tuna':
          if(u>.25 && v<-.049 && v>-.81 && abs(sin((v/Math.max(.16,1-u*u)+.046)*17))<.49)ink=0x112b4d;
          break;
        case 'mahi':{
          const row=Math.floor(v*7),a=u*28+.23*sin(row*8);
          const hash=sin(row*87+Math.floor(a)*51);
          if(spot((a%1)-.5+.19*hash,(v*7-row)-.5+.22*cos(hash*185),.189+.10*cos(row+Math.floor(a)*7)))ink=0x14578b;
          break;
        }
        case 'seabream':{
          const x=u*19+.23*sin(v*11),y=(v-.26*arch)*6+.16*sin(u*74);
          const hash=cos(Math.round(x)*57+Math.round(y)*35);
          if(u>.23&&v>.04&&u<.82&&hash>-.28&&
             spot(x-Math.round(x)-.12*sin(hash*91),y-Math.round(y)+.13*cos(hash*38),.113+.045*hash))ink=0x2384c1;
          break;
        }
        case 'mackerel':{
          const undulation=sin(v*10+u*19)*1.137+v*(1.42+sin(u*32)*3.4)+sin(u*47)*.69;
          if(u>.215&&line>.01+.047*sin(u*53)&&sin(u*155+undulation)>.21)ink=0x0e3456;
          if(u>.235&&line<-.057&&line>-.72){
            const x=u*24+.25*cos(v*27),y=v*9+.24*sin(u*121);
            if(spot(x-Math.round(x),y-Math.round(y),.167+.089*sin(Math.round(x)*71+Math.round(y)*24)))ink=0x5c6064;
          }
          break;
        }
        case 'sergeant':{
          const bar=(u-.244+.011*v+.017*v*v)/.169;
          if(bar>-.39&&bar<4.39&&abs(bar-Math.round(bar))<.228+.032*v)ink=0x22303e;
          if(spot((u-.306)*4,v-.119,.063))ink=0x121c20;
          break;
        }
        case 'tang':{
          const center=.908*arch;
          const lower=.55*arch-.225-.36*Math.exp(-sq((u-.795)*6.4));
          const front=clamp((u-.30)*5.8);
          if(u>.147&&v<center+.086+u*.124&&
             v>center-.086-u*.124-front*front*(3-2*front)*(center-.086-u*.124-lower))ink=0x081835;
          if(spot((u-.592)*1.88,v-.476+(u-.592)*.24,.181))ink=0x1761ed;
          if(u>.861&&abs(v)<(u-.861)*1.5)ink=0xffd51a;
          break;
        }
        case 'trigger':{
          const face=(u-.341+.077*v);
          if(abs(face)<.047&&v>-.06)ink=abs(face)<.008||abs(face)>.036?0x176de5:0x2b2520;
          if(v>.619&&u>.194&&u<.358)ink=sin(face*159)>.055?0x17222b:0x2187f2;
          if(u<.357&&abs(v+u*.48)<.055)ink=0xeb8522;
          if(u<.095&&abs(v-.09)<.046)ink=0x2986df;
          const stripe=u-.134*v;
          if(u>.405 && u<.811 && v>-.12 && v<.254 && abs(u-.605)<.174-.295*abs(v-.08))ink=dark;
          if(stripe>.47&&stripe<.76&&v>.075&&v<.86&&(stripe<.596||stripe>.639))ink=dark;
          const r=u+.136*v;
          if(r>.448&&r<.708&&v<.095&&v>-.95+1.35*(r-.448))ink=sin(r*88)>.08?dark:0xfff6e6;
          if(u>.771&&v>-.16&&v<.205&&cos(v*47)>.14&&(v>-.095||u>.892))ink=dark;
          break;
        }
        case 'idol':{
          const cheek=u-.349+.059*v;
          if(cheek<-.089)ink=0xfffae1;
          if(abs(cheek)<.122||abs(u-.789+.066*sq(v))<.077)ink=0x141b23;
          if(u<.217 && v>-.296)ink=0x141b23;
          if(u>.064&&u<.20&&v>-.277&&v<-.243+.99*(u-.068))ink=0xffb817;
          if(u>.193&&u<.415&&v>.24&&abs(sin((v+u)*10))<.353)ink=0xf8f5e0;
          if(abs(Math.hypot((u-.366)*4,v+.23)-.115)<.026)ink=0xf9f5e2;
          if(u>.862)ink=0xfff7da;
          break;
        }
        case 'scad':{
          const ridge=v-.254/(1+Math.exp((u-.602)*48))+.066;
          if(abs(ridge)<.081)ink=abs(ridge)<.036?0xe2c642:0xf8efae;
          if(u>.55&&abs(ridge+.11)<.12&&cos(u*207)>.4)shade*=.73;
          if(spot((u-.251)*5,v-.434,.151))ink=dark;
          break;
        }
      }
      // Alternating scale rows and a pale lateral highlight.
      if(u>.23 && id!=='clown'&&id!=='butterfly'){
        shade+=.04*cos((v*19+cos(u*360+Math.floor(v*19)*PI)*.16)*PI*2);
        shade+=.11*Math.exp(-sq((line-.175)*13));
      }
      for(let k=0;k<3;k++){
        const base=ink??flank;
        const value=ink===null?channel(base,k)*(1-bright-deep)+bright*channel(belly,k)+deep*channel(back,k):channel(base,k);
        const hue=wash ? value+(channel(0xfc8275,k)-value)*wash : value;
        bytes[offset+k]=Math.min(255,Math.round(hue*shade));
      }
      bytes[offset+3]=255;
    }
  }
  const map=new DataTexture(bytes,w,h);
  map.colorSpace=SRGBColorSpace;
  map.magFilter=LinearFilter;map.minFilter=LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

function grid(cols,rows,point){
  const g=new BufferGeometry(),pos=[],uv=[],index=[],rgb=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const n=j*(cols+1)+i;
    const [p,u,v,c]=point(i/cols,j/rows);
    pos.push(p.x,p.y,p.z);
    if(c)rgb.push(c.r,c.g,c.b);
    else uv.push(u,v);
    if(i<cols && j<rows)index.push(n,n+cols+1,n+1,n+1,n+cols+1,n+cols+2);
  }
  g.setAttribute('position',new Float32BufferAttribute(pos,3));
  if(uv.length)g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  if(rgb.length)g.setAttribute('color',new Float32BufferAttribute(rgb,3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

const dorsal={
  salmon:[[.426,.608,.218,.236]],
  porgy:[[.255,.895,.246,.18,11]], bream:[[.27,.884,.224,.187,11]],
  mullet:[[.414,.54,.227,.102],[.674,.819,.174,.12]],
  scad:[[.285,.432,.203,.11],[.457,.859,.14,.12]],
  milkfish:[[.402,.624,.276,.127]],
  terapon:[[.248,.576,.222,.38,11],[.567,.82,.142,.59]],
  grouper:[[.249,.646,.148,.44,11],[.637,.863,.18,.55]],
  clown:[[.241,.566,.196,.48,9],[.535,.876,.23,.51]],
  butterfly:[[.312,.907,.206,.623,13]],
  rabbit:[[.197,.879,.204,.57,14]],
  tuna:[[.284,.455,.236,.12],[.606,.719,.164,.181]],
  mahi:[[.09,.947,.283,.151]],
  seabream:[[.245,.855,.226,.226,12]],
  mackerel:[[.288,.425,.19,.093],[.614,.739,.123,.176]],
  sergeant:[[.246,.627,.143,.346,13],[.615,.87,.237,.527]],
  tang:[[.236,.882,.197,.563,9]],
  trigger:[[.352,.441,.284,.078],[.591,.886,.247,.367]],
  idol:[[.354,.873,.182,.421]]
};
const tails={
  salmon:.338,
  porgy:.372,bream:.368,terapon:.333,mahi:.422,grouper:.326,butterfly:.312,
  tuna:.452,clown:.347,mullet:.339,milkfish:.423,rabbit:.351,scad:.394,
  seabream:.394,mackerel:.38,sergeant:.429,tang:.335,trigger:.279,idol:.352
};
const rootColour=0x27333a;
const orange=0xf4a42c;
const golden=0xffcc40;
const pale=0xfff6da;

export function createFishModel(id){
  if(!Object.hasOwn(species,id))throw new RangeError('Unknown fish model: '+id);
  const [depth,width,eye,fork,top,low,back,flank,belly,profile,spine]=species[id];
  const fish=new Group();
  fish.name='fish-'+id;
  const rounded=fork<.16;
  const length=rounded?2.286:2.226;
  const at=t=>-1.39+t*length;
  const axis=t=>interpolate(spine,t);
  const radius=t=>interpolate(profile,t);
  const high=(t,v)=>axis(t)+v*depth*radius(t);
  const thick=t=>width*radius(t)**.86*(1-.114*t);
  const side=(t,v,s,extra=0)=>new Vector3(at(t),high(t,v),s*(thick(t)*Math.sqrt(Math.max(0,1-v*v))+extra));
  const map=skin(id,back,flank,belly,depth,profile,spine);
  const body=grid(72,32,(t,f)=>{
    const y=high(t,cos(f*2*PI));
    const z=thick(t)*sin(f*2*PI);
    return [new Vector3(at(t),y,z),t,.5+y/(3*depth)];
  });
  // Join the ring normals at the top of the back.
  const normals=body.attributes.normal;
  for(let i=0;i<73;i++){
    const a=new Vector3().fromBufferAttribute(normals,i).add(new Vector3().fromBufferAttribute(normals,i+32*73)).normalize();
    for(const j of [i,i+32*73])normals.setXYZ(j,a.x,a.y,a.z);
  }
  const scales=new MeshStandardMaterial({map,roughness:.43,metalness:.15});
  scales.addEventListener('dispose',()=>map.dispose());
  const trunk=new Mesh(body,scales);
  trunk.name='flanks';
  fish.add(trunk);

  // Small parts are baked into one additional mesh. No skin or geometry
  // is kept between visits to the guide.
  const parts=[];
  function solid(g,hex){
    g.deleteAttribute('uv');
    const c=new Color(hex),data=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<data.length;i+=3)c.toArray(data,i);
    g.setAttribute('color',new Float32BufferAttribute(data,3));
    parts.push(g);
  }
  function oval(center,a,b,c,color){
    const g=new SphereGeometry(1,16,10);
    solid(g.scale(a,b,c).translate(center.x,center.y,center.z),color);
  }
  function stroke(path,r,color){
    const curve=new CatmullRomCurve3(path);
    solid(new TubeGeometry(curve,16,r,6,false),color);
  }
  oval(new Vector3(at(0),axis(0),0),.018,depth*radius(0)*1.1,thick(0)*1.03,flank);
  oval(new Vector3(at(1),axis(1),0),.043,depth*radius(1),thick(1),flank);

  const cheek=id==='idol' ? .38:id==='trigger' ? .366:id==='tang' ? .29:
    id==='butterfly' ? .315:id==='mahi' ? .214:.252;
  const eyeU=id==='idol' ? .296:id==='trigger' ? .305:id==='tang' ? .171:
    id==='butterfly' ? .201:id==='mahi' ? .093:id==='grouper' ? .167:.13;
  const jaw=id==='idol'||id==='trigger' ? .05:id==='grouper'||id==='salmon' ? .161:
    id==='tuna'||id==='mahi' ? .136:id==='butterfly' ? .049:.088;
  const eyeY=id==='trigger' ? .605:id==='sergeant' ? .422:
    id==='grouper' ? .462:id==='butterfly' ? .381:id==='mahi' ? .088:.283;
  for(const s of [-1,1]){
    // Eyes sit on the cheek rather than being cut through the head.
    const p=side(eyeU,eyeY,s);
    const socket=(size,d,offset,hex,x=0,y=0)=>{
      oval(new Vector3(p.x+x*eye,p.y+y*eye,p.z+offset*eye*s),eye*size,eye*size,eye*d,hex);
    };
    socket(1.12,.57,.024,0x1d2931);
    socket(.975,.51,.171,id==='clown'||id==='grouper'?orange:0xf7d694);
    socket(.732,.424,.386,0x09151c,-.066);
    socket(.185,.113,.791,0xffffff,-.3,.29);
    socket(.066,.041,.807,0xaedff5,.128,-.255);
    const lip=[side(0,-.058,s,.002),side(jaw*.412,-.224,s,.006),side(jaw*.812,-.346,s,.004),side(jaw,-.232,s,.002)];
    stroke(lip.map(v=>v.clone().add(new Vector3(0,-.009,0))),.009,belly);
    stroke(lip,.007,rootColour);
    const gill=[[cheek-.047,.61],[cheek-.004,.352],[cheek,.04],[cheek-.026,-.39],[cheek-.069,-.714]];
    stroke(gill.map(([u,y])=>side(u,y,s,.001)),.008,id==='clown'?0x7f390d:0x374746);
    stroke(gill.map(([u,y])=>side(u-.008,y,s,.002)),.0048,id==='clown'?0xffb338:pale);
    if(id!=='butterfly'&&id!=='idol')oval(side(eyeU*.466,.22,s),.012,.008,.009,0x353534);
  }
  stroke([side(0,-.058,-1),new Vector3(at(0)-.019,axis(0)-.005,0),side(0,-.058,1)],.007,rootColour);

  // A curved fan has a raised rib and a shaded membrane between rays.
  // Rays, bars and black edges use colours baked into the mesh, with no
  // additional transparency passes or textures.
  function fan(rays,col,position,ink=()=>null){
    const base=new Color(col),ivory=new Color(pale),black=new Color(0x151a1d);
    parts.push(grid(rays*3,11,(t,f)=>{
      const rib=cos(t*PI*2*rays);
      const point=position(t,f,rib);
      const pigment=ink(t,f);
      const c=pigment!==null?new Color(pigment):base.clone();
      c.lerp(black,.3*(1-f)**2).lerp(ivory,.056*(rib+1)).multiplyScalar(.93+rib*.117);
      return [point,0,0,c];
    }));
  }
  const tailHeight=tails[id];
  const tailBase=depth*radius(1);
  const tailColour=id==='idol'?0x151a23:id==='tang'?0xffdb13:id==='sergeant'?0xc2c9c3:
    id==='trigger'?0xe8bc63:id==='scad'||id==='mahi'||id==='butterfly'?golden:id==='bream'?0xe4b13e:top;
  fan(19,tailColour,(t,f,rib)=>{
    const a=t*2-1,k=abs(a);
    const extent=id==='tang'?1-.085*(1-k*k):rounded?1-.31*k**2.5:1-fork*(fork>.74 ? .84:.737)*(1-k**1.71);
    const edge=.506*extent+.004*rib;
    const origin=at(1)-.073;
    const sweep=rounded?0:(fork-.4)*.25*k*k*sin(PI*f);
    const x=origin+(at(1)+edge-origin)*f-sweep;
    const y=a*(tailBase*.775+(tailHeight-tailBase*.775)*f+sweep*.189);
    return new Vector3(x,y,.061*sin(f*PI*.82)+.0031*rib);
  },(t,f)=>{
    if(id==='seabream' && abs(t-.5)>.425&&f>.326)return t>.5?0x281827:0xfff7ed;
    if(id==='idol'&&f>.916)return 0xfffae6;
    if(id==='tang'&&abs(t-.5)>.363)return 0x111823;
    if(id==='terapon' && (abs(t-.5)<.081 || abs(f-.436)<.107 || abs(f-.827)<.08))return rootColour;
    if(id==='butterfly' && abs(f-.6)<.126)return rootColour;
    if(id==='grouper' && cos(t*76+sin(f*33))>.58&&sin(f*24)>.28)return 0xae4d24;
    if(id==='clown' && f>.85)return 0x1a191a;
    if(id==='bream' && t>.56)return 0x646854;
    if(id==='milkfish' && (f>.92 || abs(t-.5)>.446))return 0x12273d;
    return null;
  });

  // Dorsal spines and the anal fin follow the trunk instead of floating
  // above the fish when the dorsal outline changes between species.
  function sail(sign,[start,end,height,peak,spikes=0],colour){
    fan(spikes||11,colour,(t,f,rib)=>{
      const u=start+t*(end-start),a=t<=peak?t/peak:(1-t)/(1-peak);
      let rise=height*Math.pow(a,spikes ? .372:.766);
      if(id==='mahi'&&sign===1)rise=height*Math.pow(a,.228)*(.98-.45*t);
      if(spikes)rise*=.913+.087*rib;
      const base=high(u,sign*.925);
      const sweep=(sign>0 ? .174:.136)*Math.pow(a,.32);
      return new Vector3(at(u)+f*sweep,base+sign*(rise+depth*.075*radius(u))*f,.012*sin(PI*f)+rib*.002);
    },(t,f)=>{
      if(id==='tang'&&f>.83)return 0x142038;
      if(id==='trigger'&&sign>0&&start<.5)return 0x312836;
      if(id==='idol'&&t>.596&&t<.823)return 0x171e27;
      if(id==='sergeant'&&sign>0&&start>.5)return 0x475262;
      if(id==='clown' && f>.84)return 0x171a1d;
      if(id==='terapon' && sign>0 && (t>.192&&t<.859&&f>.346&&f<.94))return rootColour;
      if(id==='grouper' && cos(t*78+sin(f*21))>.4&&sin(f*19)>.21)return 0xb04516;
      if(id==='butterfly' && t>.764 && t<.89)return rootColour;
      return null;
    });
  }
  for(const spec of dorsal[id])sail(1,spec,top);
  if(id==='salmon'){
    // The small adipose fin between dorsal and tail has no hard rays.
    parts.push(grid(16,8,(t,f)=>{
      const u=.787+.071*t,round=Math.sqrt(4*t*(1-t));
      const point=new Vector3(at(u)+.052*f*round,high(u,.895)+(.065*round+.019)*f,0);
      return [point,0,0,new Color(top).lerp(new Color(0xa77258),f*f)];
    }));
  }
  if(id==='idol'){
    // The prolonged dorsal ray tapers to a fine, trailing white streamer.
    const ray=new CatmullRomCurve3([
      new Vector3(at(.356),high(.356,.95),0),new Vector3(-.31,.865,0),
      new Vector3(.05,.946,.028),new Vector3(.70,.772,.064),new Vector3(1.22,.785,-.01)
    ]);
    parts.push(grid(40,5,(t,f)=>{
      const p=ray.getPoint(t),thickness=.12*(1-t)**2+.006;
      p.y-=f*thickness;
      p.z+=sin(f*PI)*thickness*.141;
      return [p,0,0,new Color(f>.84?0xdbc9a0:0xfffdf1)];
    }));
  }
  const anal=id==='salmon'?[.692,.836,.179,.28]:
    id==='idol'?[.475,.874,.175,.586]:
    id==='trigger'?[.59,.891,.213,.443]:
    id==='tang'||id==='sergeant'?[.49,.874,.214,.548,7]:
    id==='mackerel'?[.63,.752,.114,.18]:
    id==='butterfly'||id==='rabbit'?[.456,.889,.201,.624,7]:
    id==='tuna'?[.68,.765,.145,.16]:
    id==='clown'||id==='grouper'?[.537,.848,.193,.641]:
    id==='mahi'||id==='scad'?[.49,.877,.104,.33]:[.611,.829,.162,.233];
  sail(-1,anal,low);
  if(id==='tuna'||id==='mackerel'){
    const count=id==='tuna'?7:5;
    for(const s of [-1,1])for(let i=0;i<count;i++){
      const u=.735+i*.245/count+(s===1?0:.027);
      const a=new Vector3(at(u),high(u,s*.81),0);
      const b=new Vector3(a.x+.045,a.y+s*(.084-i*.007),0);
      const c=new Vector3(a.x+.073,a.y+s*.003,0);
      const g=new BufferGeometry().setFromPoints([a,b,c]);
      g.setIndex([0,1,2]);g.computeVertexNormals();
      solid(g,id==='mackerel'?0x486065:i%2?0xeac965:0xa6a372);
    }
  }

  for(const s of [-1,1]){
    for(const pelvic of [true,false]){
      if(id==='trigger'&&pelvic)continue;
      const u0=pelvic ? (id==='idol' ? .423:id==='salmon' ? .548:.368):cheek+.019;
      const colour=pelvic?(id==='idol'?rootColour:low):
        id==='sergeant'||id==='trigger'||id==='idol'?0xe3dbb8:id==='porgy'?orange:id==='bream'?golden:
        id==='tuna'||id==='mahi'?0x155683:id==='clown'?0xff872c:id==='salmon'?0x977c57:top;
      fan(10,colour,(t,f,rib)=>{
        const start=side(u0-.016*t,pelvic?-.839-.122*t:.046-.269*t,s);
        const length=pelvic ? .31:id==='seabream' ? .533:id==='trigger' ? .274:
          id==='tuna'||id==='bream' ? .489:.406;
        const spread=sin(t*PI);
        const outline=rounded ? .73+.27*spread:1-t*.532+.144*spread;
        const x=start.x+f*length*outline;
        const y=start.y+f*(pelvic?-.109-.086*t:id==='salmon'?-.056-.144*t:.035-.212*t)-.039*sin(f*PI);
        const z=start.z+s*(f*(pelvic ? .103:.136)+sin(f*PI)*.043+.003*rib+.005);
        return new Vector3(x,y,z);
      },(t,f)=>id==='tang'&&f>.663&&!pelvic?0xffdb34:
        id==='idol'&&pelvic&&f>.89?pale:id==='clown'&&f>.85?0x231b1b:null);
    }
  }
  const details=new Mesh(mergeGeometries(parts),new MeshStandardMaterial({
    side:DoubleSide,vertexColors:true,roughness:.49,metalness:.078
  }));
  details.name='fins-and-features';
  fish.add(details);
  return fish;
}
