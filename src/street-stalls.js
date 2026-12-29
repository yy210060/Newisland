import { Group } from 'three';
import { blend,cycle } from './activity-clock.js';
import { ateliers } from './district-ateliers.js';
import { groundById } from './islands.js';

export const marketHours=[[5.5,11.5],[7,19]];
export const demonstration={period:40,away:16,start:8,end:18};
function locate(island){
  const ground=groundById.get(island),[x,z]=ateliers[island];
  return [x+ground.x,z+ground.z];
}

// The visitor reaches the tactile warning field in the middle of each
// excursion. Time the opening from the shared duty clock, including pauses.
export function demoOpening(hour,time,still){
  const {period,away,start,end}=demonstration;
  if(hour<start||hour>=end)return 0;
  if(still)return 1;
  const t=cycle(time,period);
  return 1-blend(Math.min(t,period-t),away/2-2.1,away/2-.84);
}

export function streetStalls(group,parts,box,opening){
  const [mx,mz]=locate('migration'),[dx,dz]=locate('disability');
  const stalls=marketHours.map(([start,end],index)=>{
    const shutter=new Group(), awning=new Group();
    const x=mx+(index?1:-1)*.94;
    shutter.name='market-shutter-'+index;
    awning.name='market-awning-'+index;
    shutter.position.set(x,3.23,mz-.166);
    awning.position.set(x,3.256,mz-.141);
    group.add(shutter,awning);
    parts(shutter,box,'metal',Array.from({length:15},(_,i)=>[
      0,-.0525-i*.105,0,1.78,.103,.05,i===14?'#445769':'#9da9a7'
    ]));
    parts(awning,box,'linen',Array.from({length:11},(_,i)=>{
      const tint=i%2 ? '#ffedc2' : index ? '#c6553e' : '#237875';
      return [[(i-5)*.167,0,.646,.167,.061,1.292,tint],[(i-5)*.167,-.063,1.273,.167,.118,.041,tint]];
    }).flat());
    return {shutter,awning,start,end};
  });

  const doors=[-1,1].map(side=>{
    const door=new Group();
    door.name='tactile-door-'+side;
    door.position.set(dx,1.687,dz-.222);
    group.add(door);
    parts(door,box,'glass',[[0,.805,0,.737,1.607,.044,'#669cac']]);
    parts(door,box,'metal',[
      [0,.774,.026,.742,.067,.025,'#f9bc38'],[0,.693,.026,.742,.031,.025,'#25324b'],
      [-side*.358,.8,.01,.032,1.597,.079,'#273943'],[0,.022,.005,.732,.062,.065,'#3e555c']
    ]);
    return {door,side};
  });

  return (ms,wet,time,still,season)=>{
    const shade=season==='summer'?opening(ms,8.5,17.5):0;
    for(const {shutter,awning,start,end} of stalls){
      const open=opening(ms,start,end);
      shutter.scale.y=1-.964*open;
      awning.scale.z=.03+open*(wet?.968:.331+.637*shade);
    }
    const gap=demoOpening((ms/3600000+8)%24,time,still);
    for(const {door,side} of doors)door.position.x=dx+side*(.376+.723*gap);
  };
}
