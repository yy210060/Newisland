import {classChanges} from './venue-clock.js';
import {staff} from './workshop.js';
import {terraces,treadHeight} from './terraces.js';
import {pulse,cycle,blend,mix} from './activity-clock.js';

function laptop({B,D,mug,joint},p){
  const a=-.66*pulse(cycle(p.beat,30),15,23);
  B('#364451',0,.377,.227,.32,.023,.183);
  for(let i=0;i<4;i++)B('#cedadd',0,.391,.265-i*.03,.25,.006,.012);
  joint(0,.392,.312,-.22,a);
  B('#354655',0,.109,0,.32,.216,.018);
  B('#8bd8df',0,.109,-.011,.293,.183,.006);
  for(let i=0;i<4;i++)B('#267779',-.032,.167-i*.029,-.016,.16-i*.021,.012,.005);
  joint(0,0,0);
  mug(.254,.419,.20);
  B('#914e39',-.30,.12,-.117,.131,.237,.209);
  D('#cfab67',-.30,.232,-.117,.103,.028,.142);
}
function discuss({B,book,rod},{p,hands,left,right,t,wave}){
  const share=pulse(cycle(t,30),15,23);
  hands.tilt=.32-.23*share;hands.look=-.22*share;
  if(p.job.action==='type'){
    left(-.08,.42+.009*Math.sin(t*10),.16);
    right(.078,.42+.009*Math.sin(t*11)+.12*share,.17+.12*share);
  }else{
    book(.368,.237,t);
    left(-.102,.419,.179);
    const x=.082+.035*wave;
    right(x,.439+share*.114,.157+.11*share);
    rod('#ce5336',hands.R,[x-.023,.396+share*.178,.205+.14*share]);
  }
}
export const campus=[
  {action:'read',seat:true,desk:[],angle:.32,period:160},
  {action:'type',path:[[-4.49,8.21],[-4.46,7.02],[-4.51,6.55]],angle:Math.PI/2,seat:true,desk:[.36,.75,.33,.512],fixture:laptop,perform:discuss,period:160},
  {action:'discuss',path:[[-3.69,8.21],[-3.83,7.25],[-3.6,6.45]],angle:-Math.PI/2,seat:true,perform:discuss,period:120}
];


// Students take the outer side of the stair. The centre line belongs to
// residents, and the opposite side leads to the accessible switchback.
const stairs=terraces.campus;
function classChange(p,actor,day){
  const hour=day?.hour??12;
  p.hidden=Boolean(day?.rain) || !classChanges.some(([start,end])=>hour>=start && hour<end);
  if(p.hidden || p.job.waiting)return;
  // Blend only at each actual riser. Between edges the feet stand on the
  // flat tread, in the same phase in either direction.
  const run=(stairs.bottom-.32-stairs.top)/stairs.steps;
  const edge=stairs.top+Math.round((p.z-stairs.top)/run)*run;
  p.y=mix(treadHeight(stairs,edge-.05),treadHeight(stairs,edge+.05),blend(p.z,edge-.071,edge+.071));
}

function meetClassmate({B},{p,hands,t,right,left}){
  const beat=cycle(t,32);
  const wave=p.job.waiting?pulse(beat,9,12):pulse(beat,10.7,13.7);
  const reading=p.job.waiting?pulse(beat,0,8)+pulse(beat,23,32):0;
  hands.tilt=.36*reading+.12*wave;
  hands.look=.12*Math.sin(t*.69);
  right(.2+.05*wave*Math.sin(t*7),.31+.41*wave,.052+.055*wave);
  if(p.job.waiting){
    const y=.39+.114*reading;
    left(-.14,y,.195);
    B('#812442',-.12,y,.199,.157,.19,.044,-.37);
    B('#ffe2a9',-.12,y+.032,.212,.122,.028,.008,-.37);
  }
}
export const campusStudents=[
  staff('soochow','student',-.79,7.11,-1.73,{
    action:'class-change',period:32,away:16,pace:.76,
    path:[[-.79,7.11],[-.79,stairs.door+.49]],look:Math.PI,break:'watch',
    update:classChange,perform:meetClassmate
  },1.14),
  staff('soochow','student',-1.57,6.975,1.4,{
    action:'class-change',waiting:true,update:classChange,perform:meetClassmate
  },1.1)
];
