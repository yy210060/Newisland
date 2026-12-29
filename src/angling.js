import {species as shoal} from './fish-species.js';
import {habitatPools,reefSurvey} from './fish-journal.js';
export {shoal};

// Play on a local clock. No wall-time deadlines, resident data or rewards.
// The float has to dip before the hook can set. Once hooked, each decision
// advances the fish by one stroke, so there is no key-repeat advantage.
export function angling(random=Math.random,habitat){
  const pool=habitatPools[habitat]??shoal.map(f=>f.id).filter(id=>!reefSurvey.includes(id));
  let phase='ready',elapsed=0,wait,fish=0,reach=0,load=0,pull=0,cm=0,reason='',released=0;
  function outcome(next,why=''){phase=next;elapsed=0;reason=why;}
  function strike(){pull=shoal[fish].pull+(random()<.45?13:0);}
  function cast(){
    const roll=random();
    fish=shoal.findIndex(f=>f.id===pool[Math.floor(roll*pool.length)]);
    cm=shoal[fish].length+Math.floor(random()*(shoal[fish].span??9));
    wait=1.5+random()*3;
    reach=100;
    load=pull=0;
    outcome('casting');
  }
  function tick(dt,relaxed){
    elapsed+=Math.min(Math.max(dt,0),.2);
    if(phase==='casting'&&(relaxed||elapsed>=.65))outcome('waiting');
    if(phase==='waiting'&&elapsed>=wait)outcome('bite');
    if(phase==='bite'&&!relaxed&&elapsed>3.6)outcome('lost','late');
  }
  function act(slack=false){
    if(slack && phase!=='reeling')return;
    switch(phase){
      case 'lost':case 'ready':cast();break;
      case 'casting':case 'waiting':outcome('lost','early');break;
      case 'bite':load=21;strike();outcome('reeling');break;
      case 'reeling':
        if(slack){
          load=Math.max(0,load-48);
          reach=Math.min(100,reach+7);
        }else{
          load+=pull;
          if(load>100){outcome('lost','snap');break;}
          reach=Math.max(0,reach-(pull<32?28:22));
          if(!reach){outcome('caught');break;}
        }
        strike();
        break;
      case 'caught':
        released++;
        outcome('ready');
        break;
    }
  }
  function state(){return {phase,elapsed,fish,reach,load,pull,cm,reason,released};}
  return {tick,act,state};
}
