import {inscription} from './walk-sign.js';
import {signFitting} from './sign-light.js';
import {t} from './language.js';

// All trim uses the same instance batches as the room. A flush sill
// bridges the pavement gap without putting posts in the walking lane.
export function entranceFinish(room,group,kit,box,trim){
  const {place,w,d,half,dx,floor}=room;
  const front=d/2,span=half*2;
  const village=place.model.startsWith('village-');
  const fabric=['market','village-store','souvenir-shop'].includes(place.model);
  const shade=village?'#9a4d37':fabric?'#207771':trim;
  const brass='#cfab6b',stone='#e4d7be',iron='#425253';
  const cover=fabric?.65:village?.44:.55;
  const width=Math.min(span+.45,w-2*Math.abs(dx)+.14);
  box(dx,1.931,front+cover/2,width,.065,cover,shade,village?'timber':'metal');
  for(let i=0;i<9;i++){
    const x=dx+width*((i+.5)/9-.5);
    if(fabric){
      const col=i%2?shade:stone;
      box(x,1.976,front+cover/2,width/9,.027,cover,col);
      box(x,1.916,front+cover,width/9,.133,.034,col);
    }else if(village)box(x,1.984,front+cover/2,.068,.064,cover+.06,'#b75c40');
    else box(x,1.887,front+cover/2,.026,.028,cover-.03,brass,'metal');
  }
  box(dx,1.838,front+cover,width+.03,.034,.055,brass,'metal');
  box(dx,1.713,front+cover,span+.14,.217,.049,iron,'metal');
  inscription(group,dx,floor+1.713,front+cover+.028,span+.097,.204,t(place.name),'',place.model);
  const fitting=signFitting(place.name,place.model);
  const paint='#'+fitting.spill.getHexString();
  kit.lamp(dx,floor+1.859,front+cover*.49,span*.76,.018,.052,paint);
  // Reuse metalwork and lamp instance batches. The blade stays wholly
  // above the fascia, away from the automatic leaves and walking space.
  if(village || place.model==='school' || place.model==='souvenir-shop'){
    for(const side of [-1,1]){
      const x=dx+side*span*.29;
      box(x,1.881,front+cover+.057,.026,.026,.14,brass,'metal');
      box(x,1.86,front+cover+.118,.158,.047,.075,iron,'metal');
      kit.lamp(x,floor+1.831,front+cover+.118,.123,.012,.06,paint);
    }
  }else if (place.model==='market') {
    for(let i=0;i<11;i++)kit.lamp(dx+span*(i/10-.5),floor+1.838,front+cover+.046,.036,.033,.029,paint);
  }else {
    kit.lamp(dx,floor+1.594,front+cover+.007,span*.94,.013,.025,paint);
  }
  for(const side of [-1,1]){
    const x=dx+side*(half+.047);
    box(x,.823,front+.112,.039,1.646,.055,brass,'metal');
    box(x,.147,front+.096,.105,.294,.112,stone,'stone');
    box(x,1.536,front+.102,.094,.101,.185,shade,'metal');
    const jamb=dx+side*half, length=Math.abs(side*w/2-jamb);
    if(length<.46)continue;
    const centre=(jamb+side*w/2)/2;
    box(centre,.187,front+.079,length-.12,.374,.061,village?'#7e5b48':'#a6a398','stone');
    const bays=Math.ceil(length/.46);
    for(let n=1;n<bays;n++)box(jamb+side*n*length/bays,.185,front+.112,.009,.36,.009,iron,'metal');
    box(centre,.389,front+.091,length-.1,.035,.103,stone,'stone');
  }
  // Brass inset guides and a narrow slotted rain channel at the drip line.
  const z=front+.312;
  box(dx,.024,z,span,.011,.072,iron,'metal');
  for(let i=0;i<17;i++)box(dx+span*((i+.5)/17-.5),.031,z,.018,.005,.064,'#b8b7aa','metal');
  for(const offset of [.075,.166])box(dx,.025,front+offset,span-.045,.009,.014,brass,'metal');
}
