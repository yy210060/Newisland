// Draw all work surfaces and hand-held objects with the same four instanced
// shapes as the cast. Station space stays fixed while actor space follows feet.
import {cycle,mix,pulse} from './activity-clock.js';

const paper='#fff4d4',cedar='#b7784a',slate='#263c52',leaf='#258179',gold='#f5b741';
const sides=[-1,1];
export function activityArt({put,ball,box,drum,ring,joint}){
  const B=(...args)=>put(box,...args),D=(...args)=>put(drum,...args);
  const O=(...args)=>put(ball,...args),R=(...args)=>put(ring,...args);
  function rod(color,a,b,d=.022){
    const [x,y,z]=a,dx=b[0]-x,dy=b[1]-y,dz=b[2]-z;
    D(color,x+dx/2,y+dy/2,z+dz/2,d,Math.hypot(dx,dy,dz),d,
      Math.atan2(Math.hypot(dx,dz),dy),Math.atan2(dx,dz));
  }
  function desk(h=.36,w=.67,z=.247,d=.315){
    B(cedar,0,h-.03,z,w,.058,d);
    B('#ffce82',0,h-.004,z,w+.002,.012,d+.002);
    for(const side of sides){
      B(slate,side*(w/2-.047),h/2-.025,z,.034,h-.05,.044);
      B(leaf,side*(w/2-.047),.017,z,.05,.035,d-.025);
    }
  }
  function seat(color=leaf){
    for(const s of sides){
      for(const z of [-.25,-.075])D(slate,.13*s,.085,z,.033,.17,.033);
      B(cedar,s*.13,.21,-.265,.032,.4,.034);
    }
    B(color,0,.148,-.164,.35,.046,.237);
    for(const y of [.302,.39])B(color,0,y,-.267,.356,.068,.034);
  }
  function book(h,z,t){
    B('#924456',0,h,z,.32,.023,.2);
    for(const s of sides){
      B(paper,.076*s,h+.02,z,.143,.026,.183,0,0,s*.1);
      for(let i=0;i<3;i++)B('#927965',.076*s,h+.036,z+.045-i*.04,.097,.006,.008);
    }
    const a=Math.PI*Math.min(1,cycle(t,9)/1.45);
    if(a<Math.PI)B('#fffdeb',.071*Math.cos(a),h+.04+.071*Math.sin(a),z,.142,.008,.171,0,0,a);
  }
  function mug(x,y,z){
    D(leaf,x,y,z,.08,.112,.08);
    D('#663d2e',x,y+.057,z,.068,.006,.068);
    R(paper,x+.04,y,z,.07,.08,.06);
  }
  const tools={B,D,O,R,rod,desk,seat,book,mug,joint};
  function fixture(p){
    const j=p.job;
    if(j.seat && !j.chair)seat(j.color);
    if(j.desk)desk(...j.desk);
    j.fixture?.(tools,p);
  }
  function pose(p,actor){
    const t=p.beat, sit=p.sit||0, here=p.work??1, wave=Math.sin(t*2.7);
    const hands={tilt:.04,look:.13*Math.sin(t*.7),L:[-.18,.3,.03],R:[.18,.3,.03]};
    const h=p.deskHeight??.408;
    const left=(...a)=>hands.L=a,right=(...a)=>hands.R=a;
    const point=(s=1)=>right(.18,.628+.039*wave,.31*s);
    const nod=()=>{hands.tilt=.12+.1*Math.sin(t*3.7);};
    switch(p.job?.carry?p.job.action:p.action){
      case 'walk':break;
      case 'farewell': {
        const lift = pulse(cycle(t + actor.departure,6),.3,3.7,.55);
        hands.look=.32*wave;
        hands.tilt=-.14*lift;
        left(-.141,.491,.106);
        right(.172+lift*(.068+.07*Math.sin(t*6.9)),.302+.478*lift,.059+.088*lift);
        break;
      }
      case 'listen':
      case 'answer':
      case 'hand':
      case 'stretch':
      case 'read':
      case 'write': {
        const reading=p.action==='read', writing=p.action==='write';
        const y=h+.025;
        const z=p.inside?.183:.158;
        hands.tilt=writing?.47:reading?.33:.08;
        hands.look=.058*wave;
        left(-.123,y,z);
        right(.12,y,z);
        if(reading){
          book(h,z+.018,t);
          const page=pulse(cycle(t,9),0,2.9,1.45);
          right(.125-.236*page,y+.039+.092*Math.sin(page*Math.PI),z);
        }else if(writing){
          if(actor.id==='scene-learning-island-3' && cycle(t,10)<2.8){
            const x=.063+.061*Math.sin(t*10);right(x,y+.015,z);
            B('#ef968b',x,h+.014,z,.065,.028,.048);
            break;
          }
          const x=.063+.044*Math.sin(t*4.5);
          right(x,y+.027,z+.018*wave);
          rod('#d55236',[x-.031,h,z+.043],[x+.031,y+.11,z-.034],.016);
        }else if(p.action==='hand'||p.action==='answer'){
          right(.239+.047*wave,.879,.018);nod();
        }else if(p.action==='stretch'){
          left(-.32,.72,.04);right(.32,.72,.04);
        }
        break;
      }
      case 'board':
        right(.211+.076*wave,.775+.058*Math.sin(5*t),.24);
        rod(paper,hands.R,[hands.R[0],hands.R[1]+.025,.32],.024);
        hands.look=wave*.25;break;
      case 'teach':
        point();hands.look=.45*Math.sin(.85*t);
        left(-.14,.46,.185);
        B('#195855',-.14,.47,.22,.198,.26,.047,-.22);
        B(paper,-.14,.47,.216,.176,.25,.058,-.22);break;
      case 'practice':{
        const dx=p.ball[0]-p.x,dz=p.ball[2]-p.z;
        const x=(dx*Math.cos(p.angle)-dz*Math.sin(p.angle))/actor.scale;
        const z=(dz*Math.cos(p.angle)+dx*Math.sin(p.angle))/actor.scale;
        const y=(p.ball[1]-p.y)/actor.scale;
        const f=p.throwing;
        right(mix(.255,.135,f),mix(.29+.35*Math.max(0,Math.min(y/.6,1)),.59+.28*f,f),.153+f*.137);
        left(-.155,.31+f*.48,.035+.24*f);
        hands.tilt=.18-.34*f;
        O('#ed7338',x,y,z,.19,.19,.19);
        for(const a of [0,Math.PI/2])R('#763523',x,y,z,.206,.206,.051,t*2.4,a);
        break;
      }
      case 'catch':left(-.115,.527,.248);right(.115,.527,.248);break;
      case 'watch':
        hands.look=.5*wave;right(.08,.49,.154);left(-.08,.495,.157);
        B(slate,-.058,.503,.146,.086,.047,.059);hands.tilt=.34;break;
      default:p.job?.perform?.(tools,{p,hands,left,right,point,nod,t,wave,sit,here,actor});
    }
    return hands;
  }
  return {fixture,pose};
}
