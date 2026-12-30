// Architectural miniatures, not reconstructions of reported incidents. Units
// are local to the raised semicircle. Its flat edge is at Z=0 and Y=0.
import * as T from 'three';
import {stories} from './observatory-stories.js';

const ivory='#f3e6cd',ink='#263e50',gold='#f5b848',red='#ac4639',glass='#458797';
const circle=Math.PI*2;
function ground({put},colour){
  put(new T.CylinderGeometry(11.19,11.19,.08,48,1,false,Math.PI,Math.PI),0,.04,0,1,1,1,colour,-Math.PI*.5);
}
function tree({bush,post},x,z,h=1.62){
  post(x,.089,z,h*.643,.024,h*.54,'#526e4e');
  post(x,h*.35,z,.15,h*.61,.15,'#79543d');
  bush(x,h*.74,z,h*.48,h*.6,h*.48,'#33715f',true);
  bush(x-h*.09,h*.85,z+h*.07,h*.36,h*.44,h*.37,'#81a855',true);
}
// Each strip alternates occupied and dark windows. Brass mullions remain
// visible at night without spawning individual light sources.
function windows({block,lamp},x,y,z,n,step,w,h,c=ivory,trim=true){
  for(let i=0;i<n;i++){
    const u=x+step*(i-(n-1)/2);
    if(trim)block(u,y,z,w+.09,h+.09,.092,c);
    if((i+Math.round(y*3))%4===0)block(u,y,z+.035,w,h,.058,'#214959');
    else lamp(u,y,z+.035,w,h,.058,i%3?'#ffcb7e':'#9ce6ec');
  }
}
const hill=new T.SphereGeometry(.5,16,6,0,circle,0,Math.PI*.5);
function ridge({put},peaks){
  for(const [x,z,w,h,d] of peaks){
    put(hill,x,.072,z,w,h*2,d,'#3f7964');
    put(hill,x+.18,.072,z+.6,w*.86,h*1.87,d*.77,'#598762');
  }
}
function hongKong(k){
  const {block,lamp,arc,put,post}=k;
  ground(k,'#228a9b');
  ridge(k,[[-4.5,-7.1,5,3.5,3.8],[-1.13,-8,6.52,5.22,5.24],[2.32,-7.31,6.15,4.1,4.9],[5.5,-6.3,4.4,2.87,3.1]]);
  // Victoria Peak's saucer-shaped crown.
  block(-1,5.23,-8,.69,.47,.47,ivory);
  put(new T.CylinderGeometry(.92,.59,.35,16),-1,5.56,-8,1,1,.72,'#d2dbe1');
  block(0,.24,-4.72,16.87,.42,2.55,'#b6ad99');
  block(0,.25,-3.37,17.29,.4,.29,ink);
  lamp(0,.435,-3.203,17.25,.064,.054);
  const tower=(x,z,w,h,d,c,lit,count=2)=>{
    block(x,.34+h*.5,z,w,h,d,c);
    block(x,h+.36,z,w+.06,.106,d+.06,'#91adad');
    const rows=Math.floor(h/.42);
    for(let row=1;row<rows;row++){
      const s=w/(count+.39);
      for(let j=0;j<count;j++){
        const u=x+(j-(count-1)*.5)*s;
        const window=(row*5+j*7+Math.floor(x))%4===0?block:lamp;
        window(u,.39+row*.42,z+d*.5,s*.81,.204,.056,window===block?'#356175':lit);
      }
    }
    for(const side of [-1,1])block(x+side*w*.485,h/2+.34,z+d/2,.051,h,.074,'#cedde5');
  };
  tower(-7.6,-4.5,.83,3.32,.9,'#395773','#ef7e95');
  tower(-6.48,-5.55,1.08,5.48,1.16,'#577890','#b4def8');
  tower(-5.74,-4.25,.85,2.12,.8,'#728885','#ffc780');
  tower(-2.66,-5.56,1.25,4.52,.98,'#316478','#9ecbdc');
  tower(-1.8,-4.23,1,3.09,1,'#947080','#fccd8c');
  tower(-.48,-5.65,.93,2.8,.88,'#57879c','#b9e8da');
  tower(.65,-4.42,.88,3.69,.69,'#556499','#acdeed');
  tower(1.78,-5.08,.97,3.32,1.06,'#375672','#fd9688');
  tower(3.03,-4.79,1.16,4.42,1.28,'#467e86','#ffdc7b');
  tower(6.83,-5.32,1.36,4.75,1.28,'#786384','#f897a8');
  tower(7.83,-4.47,.76,2.63,.93,'#4e7c88','#ffdc8a');
  // The diagonal trusses and paired antennae identify the Bank of China.
  block(-4.45,3.71,-5.4,1.62,6.77,1.52,'#235072');
  block(-4.88,7.41,-5.4,.76,.94,1.52,'#467ba0');
  block(-4.45,7.54,-4.61,1.966,.094,.108,ivory,0,0,-.59);
  for(const u of [-5.16,-4.64]){
    post(u,8.39,-5.14,.078,1.55,.078,ivory);
    lamp(u,9.17,-5.14,.079,.124,.079,'#f55742');
  }
  for(const v of [-1,1]){
    lamp(-4.45+.802*v,3.69,-4.615,.068,6.8,.064,'#95f4ff');
    for(let i=0;i<3;i++)lamp(-4.45,1.55+i*2.2,-4.558,.084,2.68,.056,'#c6f3ff',0,0,v*.625);
  }
  // Two International Finance Centre tapers into paired silver fins.
  for(const v of [-2,-1,0,1,2]){
    const h=8.1-.26*v*v;
    block(4.93+.38*v,h*.5+.4,-5.61,.385,h,1.44-.17*Math.abs(v),'#35617a');
    lamp(4.93+.38*v,h*.5+.4,-4.865-.084*Math.abs(v),.116,h,.044,'#95ced8');
    block(4.93+.38*v+.16,h*.5+.4,-4.86-.084*Math.abs(v),.052,h,.062,'#acc7cc');
    block(4.93+.38*v,h+.44,-5.61,.385,.114,1.45-.17*Math.abs(v),ivory);
  }
  block(4.93,.89,-4.28,3,.95,1.04,ivory);
  windows(k,4.93,.9,-3.75,8,.35,.23,.47);
  // Harbour observation wheel and its white spokes.
  arc(-7,2.14,-3.42,1.29,.092,.096,0,circle,'#ef6455',true,32,Math.PI/2);
  for(let i=0;i<12;i++){
    const a=i*circle/12;
    if(i<6)block(-7,2.14,-3.46,.04,2.64,.04,ivory,0,0,-a);
    block(-7+1.29*Math.sin(a),2.14+1.29*Math.cos(a),-3.32,.23,.21,.19,ivory);
  }
  for(const s of [-1,1])block(-7+s*.33,1.28,-3.3,.13,1.82,.14,ivory,0,0,s*.342);
  for(let i=0;i<23;i++){
    const x=(i*7.34)%19-9.5,z=-.24-(i*1.13)%2.78;
    if(Math.abs(x)>2.9&&Math.abs(x)<6.65)continue;
    lamp(x,.097,z,.28+i%3*.3,.02,.08,i%4?'#72cccc':'#ffbd57');
  }
  for(const side of [-1,1])for(let i=0;i<9;i++){
    const x=side*(.42+i*1.12);
    lamp(x,.103,-2.82,.42,.029,.082,i%2?'#7fbbbe':'#fba55c');
    lamp(x+.28,.103,-2.52,.23,.029,.065,i%2?'#7fbbbe':'#fba55c');
  }
}
// Leave room for the moving pair to travel either way along the quay.
export function victoriaHarbour({block,lamp,post,put}){
  block(-4.95,.267,-1.69,3.36,.33,.91,'#1c5148');
  block(-4.95,.473,-1.69,3.56,.093,.98,ivory);
  for(const sign of [-1,1]){
    put(new T.CylinderGeometry(.56,.39,.415,3),-4.95+sign*1.576,.289,-1.69,1,.92,1,'#286453',sign*Math.PI/2);
    lamp(-4.95+sign*1.67,.536,-1.7,.086,.125,.085);
  }
  block(-4.95,.787,-1.69,2.88,.59,.84,'#38655b');
  windows({block,lamp},-4.95,.82,-1.248,8,.34,.238,.29);
  block(-4.95,1.16,-1.69,3.13,.14,.95,ivory);
  post(-4.95,1.37,-1.69,.3,.3,.3,'#346544');
  block(4.32,.26,-1.536,3.07,.38,1.04,'#54342a');
  block(4.32,.486,-1.536,3.33,.083,1.14,'#c08339');
  for(const sign of [-1,1]){
    put(new T.CylinderGeometry(.624,.437,.48,3),4.32+sign*1.546,.321,-1.536,1,1,1,'#744728',sign*Math.PI/2);
  }
  lamp(4.32,.482,-.984,3.22,.043,.043,'#f8b258');
  for(const [x,h,w] of [[3.13,1.52,.85],[4.11,2.36,1.16],[5.42,1.89,1.03]]){
    post(x,.46+h*.5,-1.48,.074,h+.24,.074,'#573225');
    for(let i=0;i<7;i++){
      const width=w*(.893-i*.054);
      lamp(x+width*.36,.594+(i+.5)*h/8,-1.47-.088*Math.sin(i*.47),
        width,h/7.22,.055,i%2?'#ff4a2d':'#ed291a',.24,0,i*.037);
      block(x+width*.36,.594+i*h/8,-1.42-.088*Math.sin(i*.47),
        width,.016,.037,'#872311',.24,0,i*.037);
    }
  }
}

function seoul(k){
  const {block,put,post,lamp}=k;
  ground(k,'#729660');
  ridge(k,[[-4.85,-7.48,4.93,2.67,3.6],[1.26,-8.13,7.54,3.45,4.1],[5.45,-6.61,5.52,2.36,3]]);
  block(0,.165,-4.99,13.2,.18,4.33,'#bfa889');
  block(0,1.91,-5.33,11.9,3.22,3.3,glass);
  for(let i=0;i<4;i++)windows(k,0,.71+i*.74,-3.66,19,.6,.425,.498,'#b6b8ad');
  for(let i=0;i<18;i++){
    const u=(i-8.5)*.743;
    block(u,2.21,-3.13,.225,3.39,.32,ivory);
    block(u,.58,-3.13,.31,.21,.43,'#bdad9c');
    block(u,3.73,-3.13,.29,.2,.39,gold);
  }
  block(0,.439,-5.17,13.39,.28,4.63,ivory);
  block(0,3.884,-5.12,13.67,.216,4.85,ivory);
  block(0,4.18,-5.12,13.48,.41,4.6,'#d7cdb9');
  lamp(0,4.16,-2.792,13.32,.078,.086);
  block(0,4.457,-5.12,13.58,.155,4.71,ivory);
  post(0,4.641,-5.15,4.66,.208,4.66,'#475e5c');
  put(new T.SphereGeometry(2.33,32,12,0,circle,0,Math.PI/2),0,4.72,-5.15,1,.85,1,'#45947d');
  for(let i=0;i<18;i++){
    const angle=i*circle/18;
    for(let j=0;j<7;j++){
      const a=(j+.5)*Math.PI/14,r=2.336*Math.sin(a);
      block(r*Math.sin(angle),4.72+1.98*Math.cos(a),-5.15+r*Math.cos(angle),.038,.56,.037,'#9ec8ac',angle,-(Math.PI/2-a));
    }
  }
  post(0,6.746,-5.15,.247,.157,.247,gold);
  for(let i=0;i<4;i++)block(0,.14+i*.097,-1.24-i*.46,5.7-i*.14,.13,.47,'#d9c9b1');
  for(const s of [-1,1]){
    block(s*5.04,.207,-2,3.25,.27,1.23,'#387965');
    for(let i=0;i<3;i++)tree(k,s*(7.18+i*.71),-1.47-i*1.82,1.97+i*.51);
  }
  block(0,.104,-.526,19.18,.049,.83,'#3195a9');
  for(let i=0;i<16;i++)lamp(i*1.15-8.6,.139,-.54+.22*Math.sin(i),.67,.033,.054,'#b3e4de');
}

function kyiv(k){
  const {block,arc,lamp,post}=k;
  ground(k,'#91887d');
  block(0,.2,-5.01,14.76,.31,5.27,'#cbbb9e');
  for(const s of [-1,1]){
    block(s*4.88,1.93,-5.16,4.77,3.1,3.7,'#bc916e');
    for(let i=0;i<3;i++)windows(k,4.88*s,.89+i*.958,-3.304,6,.71,.446,.623);
    block(s*4.88,3.6,-5.16,5,.24,3.94,ivory);
    for(let i=0;i<3;i++)block(s*4.88,3.86+.166*i,-5.16,4.82,.19,3.7-i*.86,'#44737b');
    for(const dx of [.26,4.49])block(s*(2.5+dx),2.01,-3.254,.2,3.38,.29,ivory);
    tree(k,s*8.14,-4.06,2.77);
    tree(k,s*8.54,-2.96,2.08);
  }
  block(0,3.31,-5.04,5.06,6.19,4.64,'#d3a977');
  block(0,3.36,-2.65,4.61,6.05,.19,ivory);
  block(0,6.57,-5,5.38,.31,4.97,ivory);
  block(0,6.78,-5,5.19,.124,4.81,'#456471');
  block(0,2.12,-2.5,3.85,3.74,.18,glass);
  post(0,3.96,-2.5,3.85,.21,3.85,glass,0,Math.PI/2);
  arc(0,3.96,-2.37,1.94,.23,.145,Math.PI/2,Math.PI,'#9a7445',false,24,Math.PI/2);
  for(const s of [-1,1])block(s*1.93,2.09,-2.368,.149,3.75,.2,'#9a7445');
  for(let i=-4;i<=4;i++){
    const v=.416*i,h=3.5+Math.sqrt(1.908**2-v*v);
    lamp(v,.36+h/2,-2.347,.247,h,.073,i%3?'#aee7ec':'#ffd266');
  }
  post(0,4.47,-2.23,1.3,.177,1.3,ink,0,Math.PI/2);
  post(0,4.47,-2.111,1.083,.087,1.083,ivory,0,Math.PI/2);
  block(.104,4.68,-2.047,.058,.44,.052,ink,0,0,-.46);
  block(-.16,4.49,-2.04,.37,.067,.05,ink,0,0,-.134);
  for(const z of [-.54,-1.32]){
    block(0,.136,z,19.1,.097,.114,ink);
  }
  for(const s of [-1,1]){
    const x=s*5.19;
    block(x,.95,-.943,7.28,1.381,1.21,'#265fa4');
    block(x,.83,-.33,7.24,.19,.059,'#f4c54d');
    block(x,1.702,-.94,7.3,.151,1.263,'#c3cfca');
    for(let i=-3;i<=3;i++)lamp(x+i*.84,1.26,-.323,.58,.444,.052);
    for(const dx of [-3.2,3.2]){
      block(x+dx,1.04,-.316,.46,1.196,.061,'#174483');
      post(x+dx,.315,-.52,.415,.255,.417,ink,0,Math.PI*.5);
    }
  }
}

function gaza(k){
  const {block,lamp,post,put}=k;
  ground(k,'#dfb980');
  function tent(x,z,w,d,c){
    block(x,.93,z,w,1.65,d,'#d1c2a9');
    for(const sign of [-1,1]){
      block(x+sign*w*.25,2.17,z,w*.59,.114,d+.25,c,0,0,-sign*.44);
      block(x+sign*w*.47,1.1,z,.11,1.93,d+.14,c);
      block(x+sign*w*.308,1.24,z+d*.5,.66,2.22,.069,c,0,0,-sign*.073);
    }
    const roof=new T.CylinderGeometry(.5,.5,1,3);
    put(roof,x,2.05,z,w*1.18,d,1.26,c,0,Math.PI/2);
    block(x,.91,z+d*.5,.95,1.67,.044,'#47545c');
    lamp(x,1.77,z+d*.5+.104,.81,.154,.074);
    block(x,.446,z+d*.5-.11,w,.25,.373,'#987658');
    block(x,2.739,z,.102,.124,d+.31,'#5989b6');
  }
  for(const x of [-4,0,4])tent(x,-6.73,3.62,2.89,ivory);
  tent(-4.76,-2.92,4.43,3.31,'#90cadd');
  tent(.12,-2.92,4.42,3.31,'#f9e9cb');
  for(const [x,z] of [[4.48,-3.68],[6.89,-4.35]]){
    for(const s of [-1,1]){
      for(const v of [-1,1])post(x+.731*s,1.11,z+.731*v,.155,2.08,.155,ink);
      block(x,1.16,z+s*.721,.085,2.33,.113,ink,0,0,s*.676);
    }
    block(x,2.2,z,2.12,.196,2.12,ivory);
    post(x,3.35,z,2.02,2.146,2.02,'#3b85ad');
    post(x,4.511,z,2.08,.18,2.08,'#285881');
    for(let j=0;j<3;j++)post(x,2.682+j*.673,z,2.1,.106,2.1,'#65c3cc');
  }
  for(const [u,v] of [[-8.27,-3.35],[5.74,-1.06],[7.766,-1.42]]){
    for(let i=0;i<5;i++){
      const x=u+(i%2-.5)*.82,z=v-.2*Math.floor(i/2),y=.44+Math.floor(i/2)*.74;
      block(x,y,z,.797,.706,.8,'#be8755');
      block(x,y,z,.083,.729,.811,ivory);
      block(x-.178,y+.103,z+.401,.139,.196,.01,ivory);
    }
  }
  for(const x of [-8.25,7.69]){
    post(x,1.79,-5.32,.264,3.48,.264,'#946f42');
    for(let j=0;j<7;j++){
      const a=circle*j/7;
      block(x+Math.sin(a)*.57,3.55,-5.32+Math.cos(a)*.57,.46,.148,1.51,j%2?'#478459':'#729851',a,.29);
    }
  }
}

function tehran(k){
  const {block,lamp,put,post}=k;
  ground(k,'#799462');
  ridge(k,[[-4.6,-7.64,5.09,3.22,3.63],[0,-8.59,6.87,4.49,4.09],[4.33,-7.45,4.76,3.5,3.81]]);
  block(0,.146,-4.5,4.72,.14,8.83,'#d8bf97');
  for(const s of [-1,1]){
    block(4.63*s,2.08,-5.81,4.67,4.01,2.81,'#cf9461');
    block(4.63*s,4.18,-5.81,4.99,.238,3.14,ivory);
    for(let i=0;i<4;i++)windows(k,s*4.63,.69+.924*i,-4.4,7,.62,.41,.54);
    for(let i=0;i<6;i++)block(s*4.63,1+i*.549,-4.33,4.69,.099,.127,'#c79b74');
    for(let i=0;i<5;i++){
      const h=1.32+.246*(i%3);
      put(new T.SphereGeometry(.451,10,8),s*(7.155+.404*i),h,-5.64+i,1,h*2.19,1,'#2f6759');
    }
    // Twin folded-concrete portals of the university.
    for(const side of [-1,1]){
      const x=(a)=>s*2.98+side*.29+side*2.22*a*a;
      const y=(a)=>.16+3.54*a-.33*a*a+.18*side*a*s;
      for(let i=0;i<12;i++){
        const a=i/12,b=(i+1)/12,dx=x(b)-x(a),dy=y(b)-y(a);
        block(.5*(x(a)+x(b)),.5*(y(a)+y(b)),-2.64,
          .36-.183*a,Math.hypot(dx,dy)+.045,1.12+.74*a,ivory,0,0,-Math.atan2(dx,dy));
      }
    }
    post(s*2.98,.594,-2.63,1.334,1.09,1.334,'#a88966');
    for(const x of [5.39,6.6,7.82])tree(k,s*x,-1.14,x*.28);
    block(s*2.77,.39,-1.31,.852,.611,.776,'#478da6');
    lamp(s*2.77,.748,-1.31,.717,.086,.659);
  }
}

function yangon(k){
  const {put,post,bush,block,lamp}=k;
  ground(k,'#bb9663');
  const metal='#dda135';
  function spire(x,z,w,h){
    for(let j=0;j<5;j++){
      const d=w*(1-j*.099);
      post(x,h*(j+.5)*.069,z,d,h*.072,d,j%2?gold:metal);
    }
    const bell=new T.LatheGeometry([[.322,.32],[.304,.38],[.229,.428],[.167,.489],[.133,.562],
      [.104,.611],[.134,.664],[.069,.71],[.015,.93]].map(([u,v])=>new T.Vector2(u*w,v*h)),24);
    put(bell,x,0,z,1,1,1,'#efb338');
    for(let i=0;i<4;i++)post(x,h*(.685+i*.051),z,w*(.208-.034*i),.075,w*(.208-.034*i),gold);
    post(x,h*.926,z,.067,h*.164,.067,metal);
    lamp(x,h*1.013,z,.158,.167,.158);
  }
  for(let i=0;i<3;i++)block(0,.16+i*.175,-5.118,12.47-.59*i,.173,6.34-i*.52,i%2?ivory:'#ba8360');
  spire(0,-5.51,6.76,9.31);
  for(const s of [-1,1]){
    spire(s*4.31,-6.25,3.23,5.16);
    spire(s*3.67,-3.28,2.44,4.03);
    for(let j=0;j<2;j++){
      const x=s*(5.92+j*1.85),z=-2.798-j*.56;
      block(x,1.02,z,1.58,1.93,2.25,ivory);
      windows(k,x,1.121,z+1.11,2,.64,.447,1.31);
      for(let i=0;i<3;i++){
        put(new T.CylinderGeometry(.514,.88,1,4),x,2.034+i*.401,z,1.966-i*.389,.484,2.325-i*.252,i%2?metal:red,.785);
      }
      post(x,3.36,z,.119,.533,.119,gold);
    }
    for(let i=0;i<3;i++)bush(s*(5.63+i*1.54),.605,-.855,1.7,1.39,1.29,'#488767',true);
    tree(k,s*7.39,-5.41,3.41);
  }
  for(let i=0;i<7;i++)block(0,.126+i*.069,-.273-.268*i,5.972-i*.25,.087,.279,ivory);
}

function japan(k){
  const {block,post,put,lamp}=k;
  ground(k,'#a9afa9');
  for(const x of [-6.3,-4.91]){
    const h=x===-6.3?6.94:7.86;
    for(let i=0;i<7;i++){
      put(new T.CylinderGeometry(.431-.029*i,.46-.029*i,1,16),x,h*(i+.5)/7,-6.72,1,h/7,1,i%2?ivory:red);
    }
    post(x,h,-6.72,.638,.193,.638,ink);
    lamp(x,h+.13,-6.72,.115,.14,.11,'#ff7262');
  }
  block(0,1.57,-5.26,11.82,3.01,4.94,'#a97857');
  for(let i=0;i<6;i++){
    const x=(i-2.5)*1.92;
    block(x,2.75,-5.26,1.846,.807,4.968,'#5091a0');
    block(x,3.632,-5.26,2.26,.135,5.21,'#465973',0,0,.51);
    lamp(x+.879,3.612,-5.26,.117,1.056,4.57,'#b0e2e1');
    block(x+.9,3.393,-2.78,.09,1.573,.175,ivory);
    block(x,.966,-2.741,1.55,1.65,.105,i===1||i===4?ink:'#c7bb9e');
    windows(k,x,2.336,-2.72,3,.55,.377,.719);
  }
  for(const s of [-1,1]){
    post(s*7.336,1.944,-4.29,2.366,3.688,2.366,'#b2beb6');
    post(s*7.336,3.798,-4.29,2.473,.216,2.473,'#457474');
    for(let i=0;i<3;i++)post(s*7.336,.664+i*1.243,-4.29,2.419,.095,2.419,ivory);
    for(let i=0;i<3;i++){
      const x=s*(3.691+i*2.46);
      block(x,.649,-1.124,2.228,1.117,1.44,[red,'#267487','#da8d44'][i]);
      for(let j=0;j<10;j++)block(x-.994+j*.22,.644,-.398,.059,1.049,.072,'#82756a');
      block(x+.725,.829,-.351,.334,.311,.043,ivory);
    }
  }
  for(let i=0;i<4;i++)block(0,.123,-.498-i*.633,.166,.063,.288,'#ffcb55');
}

function taipei(k){
  const {block,lamp,post}=k;
  ground(k,'#72934d');
  block(0,.102,-5.162,14.78,.058,4.09,'#c9b99d');
  block(0,.125,-1.63,6.37,.076,3.096,'#c6c0aa');
  for(const s of [-1,1]){
    for(const [x,w,h,d] of [[3.595,4.761,3.55,2.38],[6.29,1.751,4.43,2.993]]){
      const z=-5.139;
      block(x*s,.16+h/2,z,w,h,d,'#b04c39');
      for(let i=0;i<4;i++){
        const y=.633+i*h*.244;
        block(x*s,y-.411,z,w+.098,.124,d+.135,ivory);
        windows(k,x*s,y,z+d*.5,Math.round(w/.558),.546,.266,.489);
      }
      block(x*s,h+.232,z,w+.189,.263,d+.275,ivory);
      block(x*s,h+.524,z,w+.039,.35,d+.104,'#454748');
      for(let i=0;i<Math.floor(w/.71);i++)block(s*(x-w*.5+.45+i*.718),h+.718,z+d*.45,.344,.336,.415,ivory);
    }
    for(let i=0;i<5;i++)tree(k,s*(3.769+i*1.236),-1.7-.163*i,1.04+(i%3)*.334);
    for(let i=0;i<2;i++)tree(k,8.62*s,-4.86+i*1.36,3.184);
  }
  block(0,4.02,-5.044,2.71,7.871,3.56,'#bf513a');
  for(let i=0;i<9;i++){
    const y=.529+i*.872;
    block(0,y-.365,-5.044,2.797,.151,3.69,ivory);
    windows(k,0,y,-3.219,4,.61,.34,.532);
  }
  for(const s of [-1,1])block(1.304*s,4.059,-3.226,.164,7.768,.231,ivory);
  for(let i=0;i<4;i++)block(0,8.028+.217*i,-5.044,3-i*.237,.237,3.713-.312*i,i%2?ink:ivory);
  post(0,9.23,-5.044,.061,1.15,.061,ink);
  block(0,1.27,-2.89,3.32,2.28,.666,ivory);
  for(let i=-1;i<=1;i++){
    block(i,1.115,-2.509,.639,1.93,.162,ink);
    post(i,1.967,-2.515,.636,.162,.636,ink,0,Math.PI/2);
    lamp(i,2.34,-2.531,.413,.12,.152);
  }
}

const architecture={hk:hongKong,kr:seoul,ua:kyiv,ps:gaza,ir:tehran,mm:yangon,jp:japan,tw:taipei};
// Use the exact same coordinates as the geographic selector.
export const pavilions=Object.fromEntries(stories.map(({id,lat,lon})=>
  [id,{id,lat,lon,build:architecture[id]}]));
