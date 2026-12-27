import {pulse,cycle} from './activity-clock.js';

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
