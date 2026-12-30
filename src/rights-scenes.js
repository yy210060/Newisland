import {observationPlots} from './city-observations.js';
import {ateliers} from './district-ateliers.js';
import {english} from './language.js';

const navy='#254150',iron='#44616a',milk='#fff1cc',honey='#ffc44a',teal='#168b85',
  oak='#a76942',red='#db5347',glass='#467b90',paper='#fff7e4',dark='#293440';
const sides=[-1,1];
const floor=1.65;

// Details join the district's static batches and existing night-light pass.
// Each plot includes eaves, seats and approach space, not a paved plinth.
export function buildRightsScene(k,island) {
  const bounds=observationPlots[island.id];
  if(!bounds)return null;
  const [x,z,w,d]=bounds;
  const labels=[];
  function part(shape,c,u,y,v,a,b,e,tilt=0,finish='paint') {
    k.part(shape,x+u,floor+y,z+v,a,b,e,c,0,tilt,finish);
  }
  const box=(...args)=>part('box',...args);
  const soft=(...args)=>part('cushion',...args);
  const drum=(...args)=>part('cylinder',...args);
  const rail=(u,v,h,c=iron,r=.057)=>box(c,u,h/2-.012,v,r,h+.024,r);
  const lamp=(u,y,v,a,b,e,c='#ffe2a9')=>k.lamp(x+u,floor+y,z+v,a,b,e,c);
  const sign=(u,y,v,a,b,lines,c=navy)=>{
    box(c,u,y,v,a,b,.034);
    labels.push({x:x+u,y:floor+y,z:z+v+.024,width:a,height:b,text:lines,color:c,foreground:paper});
  };
  function bench(u,v,length,c=oak) {
    for(const s of sides) {
      box(iron,u+s*length*.36,.142,v,.05,.306,.205);
      box(c,u,.318,v+s*.072,length,.06,.132,0,'timber');
    }
  }
  function canopy(u,v,width,depth,height,color) {
    for(const s of sides)rail(u+s*(width/2-.09),v-depth*.32,height);
    box(color,u,height,v,width,.09,depth,0,'roof');
    box(milk,u,height-.059,v+depth*.48,width,.052,.055);
    lamp(u,height-.053,v+.038,width*.69,.029,.063);
  }
  function counter(u,v,width,c) {
    for(const s of sides)box(c,u+s*(width/2-.06),.278,v,.069,.581,.325);
    box(milk,u,.6,v,width,.061,.403);
    box(navy,u+.24,.665,v,.215,.037,.13);
    box(glass,u+.24,.754,v-.04,.222,.142,.027,-.12);
    for(let i=0;i<3;i++)box([teal,honey,paper][i],u-.233+i*.033,.645+i*.014,v,.215,.012,.174);
  }
  switch(island.id){
    case 'gender': {
      // A through-route between shielded bollards keeps both ends visible.
      for(const u of [-.89,0,.89])for(const s of sides) {
        const v=s*.586;
        rail(u,v,.315,navy,.094);
        lamp(u,.321,v,.109,.068,.102);
        box(iron,u,.376,v,.135,.034,.121);
      }
      for(let i=-4;i<=4;i++)box(milk,i*.218,.011,.418,.166,.018,.039);
      bench(-.336,-.548,.837);
      box('#266e7b',.48,.716,-.609,.49,1.482,.177);
      sign(.48,1.236,-.496,.506,.225,['SOS']);
      box(milk,.48,.791,-.509,.361,.491,.05);
      for(let i=0;i<4;i++)box(navy,.48,.944-i*.039,-.47,.186,.015,.029);
      drum(red,.48,.697,-.456,.123,.069,.123,Math.PI/2);
      lamp(.48,1.491,-.569,.53,.058,.214);
      break;
    }
    case 'justice': {
      canopy(0,-.125,1.987,.945,1.634,'#5372a4');
      for(const s of sides) {
        box('#acc7c8',s*.844,.801,-.112,.048,1.283,.684);
        box(navy,s*.844,1.44,-.112,.068,.036,.708);
      }
      counter(0,-.113,1.592,navy);
      sign(0,1.421,.328,1.43,.302,[english?'Legal advice':'法律諮詢']);
      bench(-.495,.521,.462);
      break;
    }
    case 'migration': {
      canopy(0,-.175,2.638,.936,1.717,'#208d7e');
      counter(0,-.13,1.95,teal);
      for(const s of sides) {
        const c=s<0?'#8f4528':'#24675d';
        box(c,s*.631,1.48,.278,1.21,.352,.053);
        sign(s*.631,1.48,.328,1.18,.316,
          s<0?['Trợ giúp',english?'Help desk':'移工服務']:['Bantuan',english?'Interpreter':'通譯'],c);
        box('#d7dec3',s*1.181,.639,-.153,.184,1.293,.223);
        for(let j=0;j<3;j++)box([red,honey,glass][j],s*1.181,.653+j*.179,-.028,.153,.159,.053,-.16);
      }
      bench(-.52,.521,.637);
      break;
    }
    case 'disability': {
      boardingBay({box,soft,drum,sign,lamp});
      break;
    }
    case 'children': {
      // A hopscotch ribbon leaves room on the right for rolling or walking.
      const colors=['#e96948','#19928c','#ebb027','#6177b0'];
      for(let i=0;i<7;i++){
        const v=(i-3)*.389;
        for(const s of i%2?[0]:sides) {
          const u=-.3+s*.191;
          box(paper,u,.012,v,.37,.019,.367);
          box(colors[i%4],u,.027,v,.310,.017,.305);
          for(let j=0;j<1+i%3;j++)box(paper,u+.067*(j-.5*(i%3)),.041,v,.041,.018,.136);
        }
      }
      for(const s of sides)for(const u of [-.882,.88]) {
        const v=s*1.486;
        drum(teal,u,.185,v,.154,.387,.154);
        drum(honey,u,.261,v,.163,.067,.163);
        lamp(u,.384,v,.095,.039,.098);
      }
      break;
    }
    case 'expression': {
      canopy(-.248,-.292,1.507,.83,1.66,'#924b57');
      box(oak,-.253,.749,-.569,1.296,1.419,.099);
      for(let j=0;j<3;j++) {
        const y=.218+j*.36;
        box(milk,-.254,y,-.433,1.335,.053,.286);
        for(let n=0;n<9;n++){
          const h=.179+.046*((j+n*2)%3);
          box([red,teal,honey,glass,paper][(j+n)%5],-.785+n*.132,y+.025+h/2,-.422,.122,h,.152);
        }
      }
      sign(-.24,1.851,-.17,1.266,.30,[english?'Indie books':'獨立書店']);
      box(oak,.629,.348,.301,.417,.688,.306);
      box(navy,.629,.706,.301,.513,.064,.372,.117);
      box(iron,.772,.837,.193,.023,.261,.023,-.28);
      soft(dark,.772,.991,.239,.066,.068,.171);
      break;
    }
    case 'labor': {
      canopy(0,-.173,1.874,.708,1.46,'#c47c39');
      sign(0,1.639,-.131,1.343,.286,[english?'Courier rest':'外送休息站']);
      bench(-.318,-.221,1.021);
      part('canopy',honey,-.559,.457,-.21,.348,.263,.279);
      box(navy,-.559,.462,-.075,.29,.089,.034);
      box(teal,.521,.289,-.215,.476,.61,.439);
      box(milk,.521,.625,-.21,.497,.061,.46);
      drum(glass,.553,.759,-.014,.146,.225,.146);
      drum(navy,.553,.897,-.014,.099,.053,.099);
      soft('#d35838',.461,.201,.306,.476,.413,.361);
      box(milk,.461,.272,.306,.486,.054,.376);
      break;
    }
    case 'indigenous': {
      // A topographic model, without borrowed ceremonial or clan imagery.
      for(const u of [-.476,.476])box(oak,u,.288,0,.144,.597,.502);
      box(oak,0,.596,0,1.579,.078,.732);
      box('#89aa60',0,.655,0,1.515,.058,.677);
      for(let n=-2;n<=2;n++){
        box('#57bacc',n*.291,.694,.047*Math.sin(n),.294,.023,.094);
        const h=.16+.047*Math.cos(n*2);
        part('canopy','#518170',n*.26,.684,-.162,.263,h,.24);
      }
      for(const u of [.155,.302,.45])box(milk,u,.736,.214,.126,.107,.12);
      for(const s of sides){
        bench(s*1.057,0,.362);
        bench(-.212,s*.602,.716);
      }
      break;
    }
    case 'housing': {
      for(const side of sides)rail(side*.856,-.442,1.348);
      box(oak,0,1.323,-.442,1.825,.049,.052);
      for(const [i,c] of [teal,milk,honey,red].entries()){
        const a=(i-1.5)*.39;
        box(c,a,1.162,-.402,.323,.344,.049);
        for(const sign of sides)box(oak,a+sign*.11,1.326,-.374,.026,.08,.045);
      }
      soft(paper,-.529,.409,-.14,.626,.848,.552);
      for(const [i,tint] of [iron,milk,glass].entries()) {
        const size=.445-i*.063;
        drum(tint,-.529,.374,.152+i*.027,size,.057,size,Math.PI/2);
      }
      box(iron,-.529,.741,.154,.471,.069,.051);
      for(const u of [.065,.695])rail(u,-.225,.63);
      box(oak,.378,.642,-.129,.804,.06,.432);
      for(let j=0;j<3;j++)soft([teal,honey,milk][j],.31,.713+j*.066,-.152,.362,.071,.257);
      bench(.604,.337,.414);
      break;
    }
    case 'environment': {
      for(const u of [-.817,.242]) for(const v of [-.46,.343])
        rail(u,v,1.44-.206*v);
      box(iron,-.268,1.438,-.069,1.441,.095,1.244,.203,'roof');
      for(let i=0;i<4;i++)for(let j=0;j<3;j++){
        const v=-.464+.38*j;
        box((i+j)%2?'#264a73':'#325781',-.776+i*.339,1.493-.206*v,v,.321,.046,.371,.203);
      }
      box('#9ebac5',-.072,1.302,.557,1.84,.113,.128);
      box(iron,.774,1.146,.472,.079,.347,.209);
      drum(teal,.735,.494,.174,.559,.994,.559);
      for(const y of [.06,.936])drum(navy,.735,y,.174,.592,.088,.592);
      box(milk,.735,.544,.462,.051,.547,.043);
      box(iron,.735,.196,.519,.044,.064,.241);
      box(honey,.735,.265,.628,.117,.044,.05);
      break;
    }
  }
  return {local:[x,z],size:[w,d],labels};
}

// Stationary teaching exhibit. Keep the tactile route flush with the
// existing demonstration entrance and connect to an open low-floor door.
function boardingBay({box,soft,drum,sign,lamp}) {
  const blue='#2175a7';
  box(navy,.538,.113,-.858,2.636,.071,.947);
  box(milk,.538,.689,-1.278,2.633,1.033,.076);
  soft(milk,.538,1.238,-.861,2.687,.135,.996);
  soft('#accbd6',.837,1.327,-.845,.952,.094,.657);
  for(let i=0;i<5;i++)box(iron,.525+.15*i,1.38,-.845,.052,.02,.428);
  for(const u of [-.334,1.414]){
    drum(dark,u,.206,-.444,.404,.19,.404,Math.PI/2);
    drum('#bfc9c2',u,.206,-.325,.237,.073,.237,Math.PI/2);
    drum(iron,u,.206,-.287,.116,.039,.116,Math.PI/2);
  }
  // Open doorway centred on the boarding ramp between both axles.
  for(const [u,width] of [[-.396,.765],[1.335,1.046]]) {
    box(milk,u,.705,-.461,width,1.031,.115);
    box(blue,u,.416,-.399,width,.224,.042);
    box(glass,u,.878,-.395,width-.073,.469,.057,0,'glass');
    box(navy,u,.878,-.352,.043,.47,.032);
  }
  for(const u of [-.741,1.828]){
    box(milk,u,.466,-.85,.097,.627,.863);
    box(glass,u,.977,-.85,.098,.427,.852,0,'glass');
    lamp(u,.563,-.395,.087,.064,.088);
  }
  for(const u of [-.013,.817]) {
    box(navy,u,.676,-.385,.042,1.074,.124);
    box(honey,u,.689,-.498,.037,.913,.042);
  }
  for(const u of [.182,.587]){
    box(blue,u,.39,-1.089,.331,.395,.129);
    box(blue,u,.249,-.992,.331,.094,.29);
  }
  sign(.401,1.105,-.368,.806,.174,[english?'Low floor':'低底盤']);
  lamp(.401,1.196,-.545,.737,.029,.109);
  const slope=Math.atan2(.128,1.395);
  const run=Math.hypot(1.395,.128);
  box('#95adb7',.401,.0685,.309,.776,.029,run,slope);
  for(const s of sides)box(honey,.401+s*.36,.0935,.309,.059,.026,run,slope);
  // Follow the entrance's three ribs to the first warning field, then
  // turn east. A second dot field marks the foot of the ramp.
  const sill=ateliers.disability[1]+.779-observationPlots.disability[1];
  const turn=.65;
  for(const n of [-1,0,1]) {
    box(honey,-1.46+n*.126,.015,(sill+turn)/2,.073,.027,turn-sill);
    box(honey,-.807,.015,.861+n*.126,.946,.027,.073);
  }
  for(const u of [-1.46,-.155])for(const i of [-1,0,1])for(const j of [-1,0,1])
    drum(honey,u+.126*i,.021,.861+j*.126,.083,.03,.083);
}
