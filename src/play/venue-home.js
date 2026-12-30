import {PointLight} from 'three';
import {residents} from '../citizens.js';
import {stage,part,wrap,clamp,cream,timber,honey,ink,green,red,gold,sky,plant,windowPane} from './venue-set.js';
import {art,batch} from './art.js';

const themes=[
  ['#478783','#f1bc67','#236061','#f2dabc'],
  ['#da866a','#e7be84','#894e4f','#f7e4c9'],
  ['#8183ad','#d1bedc','#535993','#cdd0de']
];
const valid=n=>Number.isInteger(n)&&n>=0&&n<themes.length?n:0;
export function home(ctx){
  const v=stage(ctx),{a,text:t}=v;
  // A demonstration belongs to the resident. It must not redecorate the
  // viewer's own room or change the outfit they have chosen.
  const profile=ctx.auto?{...ctx.profile,home:{...ctx.profile.home}}:ctx.profile;
  const h=profile.home??={};
  const extras=art(ctx.group);
  h.wall=valid(h.wall);h.seat=valid(h.seat);h.sheet=valid(h.sheet);
  h.lamp??=true;
  const friends=(ctx.profile.friends||[]).map(id=>residents.find(p=>p.id===id)).filter(Boolean);
  if(!friends.length&&ctx.auto)friends.push(residents[1]);
  const names=[t('門','Door'),t('燈','Light'),t('沙發與電視','Sofa & TV'),t('床','Bed'),
    t('書桌','Desk'),t('衣櫥','Wardrobe'),t('家具','Decor'),t('邀請朋友','Invite a friend')];
  const points=[[-.72,-1.61],[-1.95,-1.76],[.84,-.09],[-1.88,.34],[2.94,-1.04],[-3,-1.61],[.11,1.56],[.31,-1.78]];
  const books=[t('世界人權宣言第1條：人人生而自由，在尊嚴和權利上一律平等。','UDHR 1 · All are born free and equal in dignity and rights.'),
    t('世界人權宣言第24條保障休息和休閒的權利。','UDHR 24 · Everyone has the right to rest and leisure.'),
    t('世界人權宣言第26條保障受教育的權利。','UDHR 26 · Everyone has the right to education.')];
  v.room();
  const wall=extras.box(0,1.83,-3.074,8.23,3.61,.04,'#e3ca9e');
  windowPane(a,2.95,2.15,-3,1.64,1.72,ctx.weather?.night);
  // Woven curtains, a little framed hill print and the view through the door.
  a.box(2.95,3.11,-2.82,1.99,.07,.09,timber);
  for(const side of [-1,1])for(let k=0;k<3;k++)
    a.cyl(2.95+side*(.68+k*.106),2.16,-2.76,.076,1.84,k===1?'#b4533d':'#d57b55');
  a.box(1,2.79,-2.97,1.67,.89,.1,timber);
  a.box(1,2.79,-2.89,1.54,.78,.06,'#ebad72');
  a.ball(1.29,2.93,-2.855,.141,cream).scale.z=.022;
  for(let i=0;i<4;i++)a.ball(.56+i*.29,2.54,-2.84+i*.014,.24,i%2?green:'#386264').scale.set(.323,.14+(i%3)*.062,.026);
  a.box(-.76,1.02,-3,1.36,2.04,.15,ink);
  a.box(-.76,1.05,-2.918,1.24,1.96,.012,'#387687');
  for(let i=0;i<5;i++){
    const x=-1.23+i*.225;
    a.box(x,.37,-2.91,.21,.74+i%3*.31,.01,i%2?ink:'#225660');
    for(let k=0;k<3;k++)a.box(x,.24+.166*k,-2.902,.08,.065,.008,k%2?sky:gold);
  }
  a.box(-.76,2.097,-2.946,1.49,.118,.18,timber);
  for(const x of [-1.44,-.08])a.box(x,1.02,-2.945,.08,2.06,.16,timber);
  const door=part(ctx.group,'front-door',-1.4,0,-2.88),d=art(door);
  d.box(.64,1,0,1.26,2,.09,timber);
  for(const y of [.55,1.47])d.box(.64,y,.052,1.02,.73,.043,honey);
  d.ball(1.04,1,.15,.075,gold);batch(door);
  // Lamp with a local warm pool on the wall and floor.
  a.cyl(-1.95,.87,-2.54,.051,1.74,ink);
  a.cyl(-1.95,.09,-2.54,.28,.152,timber);
  for(const y of [1.577,2.005])a.cyl(-1.95,y,-2.54,.371,.029,timber);
  const shade=extras.cyl(-1.95,1.79,-2.54,.364,.4,'#d3ba88');
  const bulb=new PointLight('#ffba66',0,5,1.6);
  bulb.position.set(-1.95,1.49,-2.48);ctx.group.add(bulb);
  // Wardrobe, bed and overstitched quilt.
  a.box(-3.08,1.1,-2.53,1.49,2.2,.78,timber);
  a.box(-3.08,2.22,-2.53,1.61,.095,.864,honey);
  for(let i=0;i<2;i++){
    a.box(-3.39,2.38+.215*i,-2.52,.69,.196,.51,i?green:'#d67855');
    a.box(-3.39,2.38+.215*i,-2.256,.24,.061,.02,cream);
  }
  for(const x of [-3.45,-2.71]){
    for(const y of [.46,1.7])a.box(x,y,-2.052,.55,.52,.031,'#d59657');
    a.box(x,1.12,-2.11,.67,2.04,.091,honey);
    a.ball(x,1,-2.004,.064,ink);
  }
  for(const x of [-3.71,-2.29])for(const z of [-.17,2.348])a.box(x,.205,z,.148,.39,.147,timber);
  a.box(-3,.325,1.1,1.64,.32,2.66,timber);
  a.box(-3,.654,-.18,1.65,.82,.16,timber);
  a.box(-3,.814,-.082,1.45,.325,.06,honey);
  a.box(-3,.321,2.435,1.52,.176,.038,honey);
  a.box(-3,.55,1.1,1.62,.19,2.54,cream);
  a.box(-3,.74,.12,1.27,.2,.53,cream);
  const quilt=extras.box(-3,.67,1.49,1.66,.14,1.73,'#ddba85');
  for(let i=0;i<6;i++)a.box(-3,.746,.79+i*.281,1.61,.013,.028,cream);
  for(const x of [-3.62,-2.38])a.box(x,.75,1.508,.028,.014,1.69,cream);
  a.box(-3,.748,.71,1.64,.078,.17,'#f7efdb');
  // TV cabinet, speakers and an animated sunset on the screen.
  a.box(1.01,.38,-2.63,1.91,.76,.71,timber);
  a.box(1,1.48,-2.77,1.87,1.23,.16,ink);
  for(const x of [.56,1.46]){
    a.box(x,.388,-2.258,.82,.579,.044,honey);
    a.box(x,.528,-2.179,.2,.064,.09,timber);
  }
  a.box(1.01,.807,-2.62,1.99,.071,.78,honey);
  a.box(1,1.483,-2.677,1.72,1.08,.02,'#182230');
  a.ball(1.85,.895,-2.675,.023,red);
  const screen=part(ctx.group,'tv-programme',1,1.48,-2.65),tv=art(screen);
  tv.box(0,0,0,1.72,1.07,.08,'#fac58f');
  tv.box(0,-.28,.054,1.72,.52,.024,green);
  const sun=tv.ball(0,.15,.07,.15,gold);
  const sofa=extras.box(1.09,.49,.91,1.95,.8,.29,'#427e88');
  a.box(1.09,.18,.6,1.97,.29,.72,timber);
  for(const x of [.69,1.49]){
    a.box(x,.336,.549,.779,.112,.648,honey);
    a.box(x,.477,1.057,.756,.6,.023,'#52857a');
    a.ball(x,.476,1.09,.047,cream);
  }
  a.box(1.09,.851,.918,1.93,.056,.295,cream);
  for(const x of [.18,1.99])a.box(x,.48,.58,.18,.36,.9,timber);
  const carpet=extras.cyl(.96,.027,-.53,1.48,.05,'#b06548',36);
  carpet.scale.z=.96;
  for(let i=0;i<28;i++){
    const f=i*Math.PI/14;
    a.box(.96+1.32*Math.cos(f),.057,-.53+1.276*Math.sin(f),.111,.008,.11,cream,f+.784);
  }
  for(const x of [2.43,3.65])a.box(x,.4,-2.46,.099,.79,.78,timber);
  a.box(3.04,.812,-2.46,1.56,.09,.83,honey);
  for(const x of [2.81,3.18])a.box(x,.888,-2.46,.35,.052,.46,cream);
  for(let j=0;j<4;j++)for(const x of [2.81,3.18])a.box(x,.919,-2.6+j*.082,.24,.008,.017,timber);
  a.cyl(3.53,.979,-2.578,.119,.245,green);
  for(let i=-1;i<=1;i++)a.cyl(3.53+i*.05,1.135+i*.021,-2.58,.02,.23,i===0?red:gold).rotation.z=i*.14;
  a.box(3.01,.185,-1.64,.541,.37,.54,timber);
  a.box(3.01,.376,-1.64,.634,.067,.636,green);
  for(const [x,z,w,d] of [[3.02,-2.42,2,1.36],[3.02,-1.64,.93,.95],[1.01,-2.56,2.46,1.46],[-3.08,-2.55,1.96,1.35],
    [-2.99,1.16,2.25,3.36],[-1.95,-2.54,1,.93],[1.08,.68,2.48,1.35],[3.49,2.31,.74,.61],[-1.36,2.36,.71,.68]])v.shadow(x,z,w,d);
  v.shadow(1.08,.63,2.29,1.25,.061);
  plant(a,3.49,2.31);plant(a,-1.36,2.36);
  const marker=v.cursor();
  const choices=['wall','sheet','seat'];
  const categories=[t('牆面','Wall'),t('床被','Quilt'),t('沙發與地毯','Sofa and rug')];
  let targetKey,route=[];
  let item=0,book=0,theme=0,friend=0,guest,arrival=0,pose='idle',x=0,z=1.72,autoStep=0;
  door.rotation.y=h.open?-1.39:0;
  const visit=[0,1,2,3,4,5,6,7];
  v.done();
  return {aim(view,focus,aspect,first){
    if(!first)return v.aim(view,focus,aspect,false);
    const d=Math.max(3.11,2.12/Math.max(.38,aspect));
    view.fov=51;
    const sofa=item===2;
    view.position.set(x+(sofa ? .48:.32)*d,1.08+.66*d,z+(sofa ? .959:.77)*d);
    focus.set(x,sofa?1.073:.93,z-(sofa?1.219:.39));
  },step(dt,input){
    const s=v.init(dt,input);
    const prev=item;
    if(!ctx.auto)item=wrap(item+(s.turn||s.forward),names.length);
    const invoke=s.action||ctx.auto&&s.age>2.55;
    if(ctx.auto&&autoStep<visit.length&&s.age>.86)item=visit[autoStep];
    if(prev!==item)pose='idle';
    if(s.alt){
      if(item===6)theme=wrap(theme+1,3);
      else if(item===7&&friends.length)friend=wrap(friend+1,friends.length);
      else if(item===4)book=wrap(book+1,books.length);
      else {item=wrap(item+1,names.length);pose='idle';}
    }
    if(invoke){
      if(item===0)h.open=!h.open;
      if(item===1)h.lamp=!h.lamp;
      if(item===2){h.tv=!h.tv;pose=h.tv?'sit':'idle';}
      if(item===3)pose=pose==='sleep'?'idle':'sleep';
      if(item===4)pose=pose==='sit'?'idle':'sit';
      if(item===5)profile.outfit=wrap((profile.outfit||0)+1,6);
      if(item===6){const key=choices[theme];h[key]=wrap(h[key]+1,3);}
      if(item===7){
        if(friends.length){guest=guest===friends[friend]?null:friends[friend];if(guest){h.open=true;arrival=s.time;}}
        else v.note(t('先在街上結交朋友，就能邀請來訪','Make a friend on the street before inviting them over.'),2);
      }
      autoStep++;v.change();
    }
    if(s.submit||ctx.auto&&autoStep===visit.length&&s.age>2.2){
      ctx.finish(t('享受自在的居家時光','A quiet evening at home'));return;
    }
    const [tx,tz]=points[item];
    // Route via the aisle beside the sofa and leave furniture at the same side
    // as on entry, even when the player quickly changes the selected object.
    const key=item+'-'+pose;
    if(key!==targetKey){
      targetKey=key;route=[];
      if(x<-2.09&&z>-.37)route.push(points[3]);
      if(x>-.1&&x<2.24&&z>.04&&z<1.31)route.push(points[2]);
      if(z>1.31)route.push([-.86,1.49]);
      if(z>1.31||item===6)route.push([-.86,-.33]);
      if(item===6)route.push([-.86,1.49]);
      if(item===5||item===1)route.push([-1.96,-1.01]);
      if(item===3)route.push(points[3]);
      route.push(pose==='sleep'?[-3,.675]:pose==='sit'?[tx,item===2 ? .53:-1.64]:[tx,tz]);
    }
    const [px,pz]=route[0];
    const d=Math.hypot(px-x,pz-z),u=Math.min(1,dt*6/(d||1));
    x+=(px-x)*u;z+=(pz-z)*u;
    const ready=d<.09&&route.length===1;
    if(d<.09&&route.length>1)route.shift();
    const sleeping=ready&&pose==='sleep';
    marker.position.set(tx,.07,tz);
    marker.visible=!sleeping&&pose!=='sit';
    door.rotation.y+=clamp((h.open?-1.39:0)-door.rotation.y,-dt*4,dt*4);
    bulb.intensity=h.lamp?4.3:0;shade.material.emissive.set(h.lamp?'#d69136':'#000000');
    wall.material.color.set(themes[h.wall][3]);quilt.material.color.set(themes[h.sheet][0]);
    sofa.material.color.set(themes[h.seat][2]);carpet.material.color.set(themes[h.seat][1]);
    screen.visible=!!h.tv;
    if(!ctx.reduced)sun.position.x=.58*Math.sin(s.time*.53);
    ctx.actor(0,x,sleeping ? .782:ready&&pose==='sit' ? .115:0,z,sleeping?0:ready?Math.PI:Math.atan2(px-x,pz-z),ready?pose:'walk',1,{outfit:profile.outfit||0});
    if(guest){
      const u=clamp((s.time-arrival)*.57,0,1);
      ctx.actor(1,-.55+2.12*u,u===1 ? .115:0,-2.38+2.91*u,u<1 ? .64:Math.PI,u<1?'walk':'sit',1,guest.id);
    }
    const detail=[h.open?t('關門','Close'):t('開門','Open'),h.lamp?t('關燈','Off'):t('開燈','On'),
      h.tv?t('關電視','TV off'):t('坐下看電視','Watch TV'),pose==='sleep'?t('起床','Wake'):t('休息','Sleep'),
      t('閱讀 B 翻頁','Read B page'),t('換裝','Change')+' '+((profile.outfit||0)+1)+'/6',
      categories[theme]+t(' B 換項',' B type'),(friends[friend]?.name||t('尚無朋友','No friends'))+(guest?t(' 送客',' Bye'):t(' B 換人',' B next'))][item];
    v.say(item===4&&pose==='sit'?books[book]:'← → '+names[item]+' · A '+detail+t(' J 離家',' · J leave'));
  }};
}
