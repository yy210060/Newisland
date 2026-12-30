import {art,batch} from './art.js';
import {stage,part,wrap,clamp,cream,timber,honey,ink,green,red,gold,sky} from './venue-set.js';

function railcar(parent){
  const g=part(parent,'forest-express'),a=art(g);
  for(let i=-1;i<=1;i++){
    const x=i*1.22;
    a.box(x,.32,0,1.16,.48,.46,red);
    a.box(x,.59,0,1.2,.09,.5,cream);
    a.box(x,.24,.236,1.16,.052,.018,honey);
    for(const dx of [-.37,-.12,.12,.37])a.box(x+dx,.4,.239,.166,.18,.02,gold);
    for(const dx of [-.36,.36])a.ball(x+dx,.1,.15,.122,ink);
  }
  a.ball(1.815,.34,.08,.08,gold);batch(g);
  return g;
}
function dolphin(parent){
  const g=part(parent,'dolphin'),a=art(g);
  a.ball(0,0,0,.32,'#527795').scale.set(.64,.307,.32);
  a.ball(.1,-.105,.015,.22,'#c2dedd').scale.set(.48,.19,.28);
  a.ball(.59,-.01,0,.098,'#5986a0').scale.set(.23,.083,.098);
  a.ball(.396,.063,.24,.036,ink);
  const dorsal=a.ball(-.13,.272,0,.12,'#355d7c');
  dorsal.scale.set(.114,.212,.048);dorsal.rotation.z=.47;
  a.ball(-.579,-.015,0,.16,'#527795').scale.set(.338,.122,.122);
  a.ball(.408,.071,.269,.012,cream);
  for(const side of [-1,1]){
    const fin=a.ball(-.92,-.014+side*.081,side*.128,.12,'#4e7493');
    fin.scale.set(.116,.086,.237);fin.rotation.set(-.42,side*-.61,.22);
    a.ball(.05,-.16,side*.27,.102,'#345874').scale.set(.088,.163,.06);
  }
  batch(g);
  return g;
}
export function cinema(ctx){
  const v=stage(ctx),{a,text:t}=v;
  const shows=[t('午場・海灣旅伴','Noon · Bay friends'),t('晚場・山林來信','Night · Forest mail')];
  v.room('#482939','#452940');
  a.box(0,.035,.4,8,.065,5.73,'#542438');
  a.box(0,1.99,-2.72,6.6,3.22,.1,'#0f1b2a');
  const films=shows.map((_,i)=>{
    const bg=part(ctx.group,'screen-'+i,0,2,-2.63),f=art(bg);
    f.box(0,0,0,6.29,2.98,.04,i?'#20395c':'#dfa071');
    for(let j=0;j<16;j++){
      const x=2.87*Math.cos(j*7.36),y=.83+.461*Math.sin(j*4.19);
      if(i)f.ball(x,y,.026,j%3?.017:.028,cream);
      else f.box(x,y,.026,.18+j%3*.12,.037,.01,'#ffc395');
    }
    f.ball(1.37,.78,.034,.435,i?'#faeac5':gold).scale.z=.05;
    for(let j=0;j<7;j++){
      const mountain=f.ball(-2.4+j*.78,-.32,.09,.69,i?'#235658':'#53667f');
      mountain.scale.set(.667,.57+(j%3)*.26,.09);
      mountain.rotation.z=.27;
      if(i)for(const s of [-1,1]){
        const x=-2.4+j*.78+.23*s;
        f.box(x,.06,.18,.033,.55,.034,timber);
        for(let k=0;k<4;k++)f.box(x,.215+k*.12+.18*Math.cos(j),.19,.43-k*.107,.117,.035,'#27574a');
      }
    }
    f.box(0,-.99,.19,6.28,.98,.1,i?'#23443f':'#246f8d');
    if(i){
      f.box(0,-.47,.22,6.26,.15,.06,honey);
      for(let j=0;j<14;j++)f.box(-3+j*.45,-.94,.22,.105,.88,.08,timber);
    }else for(let j=0;j<24;j++)f.box(-2.77+.525*(j%12),-.685-.39*Math.floor(j/12)+.121*Math.cos(2*j),.258,.38,.037,.02,j%12===8?gold:sky);
    batch(bg);
    const actor=i?railcar(bg):dolphin(bg);
    actor.scale.set(i ? .57:1,i ? .68:1,.15);
    return {bg,actor};
  });
  for(const side of [-1,1]){
    for(let i=0;i<5;i++)a.cyl(side*(3.32+i*.16),1.82,-2.48,.13,3.6,i%2?'#a2354b':'#7e2547');
    for(let i=0;i<4;i++)a.box(side*3.83,.14,i*1.15-.7,.13,.03,.25,gold);
  }
  for(const x of [-3.1,3.1])a.box(x,.075,.47,.037,.011,5.36,honey);
  for(let j=0;j<2;j++)for(let i=-2;i<=2;i++){
    const x=i*1.25,z=j*1.52+.27;
    a.box(x,.23,z,.88,.28,.75,'#872e40');
    a.box(x,.355,z,.84,.12,.69,'#ce5553');
    a.box(x,.474,z+.38,.9,.621,.18,'#9b3348');
    a.bar([x-.445,.785,z+.38],[x+.445,.785,z+.38],.086,'#ce5553');
    a.box(x,.47,z+.474,.773,.388,.018,'#7e2547');
    a.ball(x,.48,z+.498,.052,honey);
    v.shadow(x,z,1.18,1.22,.075,.37);
    for(const side of [-1,1])a.box(x+side*.48,.42,z,.11,.19,.69,timber);
  }
  const marker=v.cursor(),goldSeat=art(marker);
  goldSeat.box(0,.384,.413,.845,.117,.162,gold);
  goldSeat.box(0,.056,.52,.733,.063,.044,gold);
  let film=0,seat=2,watch=false,elapsed=0;
  v.done();
  return {
    step(dt,input){
      const s=v.init(dt,input);
      if(!watch){
        seat=wrap(seat+s.turn,5);
        if(s.alt||s.forward)film=1-film;
        if(ctx.auto)film=ctx.weather?.night?1:0;
        if(s.action||s.submit||ctx.auto&&s.age>2){watch=true;v.change();}
      }else if(s.alt&&!ctx.auto){watch=false;elapsed=0;v.change();}
      if(watch)elapsed+=dt;
      marker.visible=!watch;marker.position.set((seat-2)*1.25,.40,.25);
      const u=watch?elapsed/14:.5;
      films.forEach(({bg,actor},i)=>{
        bg.visible=i===film;
        actor.position.set((u-.5)*(i?3.77:4.3),i?-.37:-.49+.98*Math.abs(Math.sin(u*Math.PI*3)),.45);
        if(!i)actor.rotation.z=.48*Math.cos(u*Math.PI*6);
      });
      ctx.actor(0,(seat-2)*1.25,.07,.24,Math.PI,'sit');
      for(let i=0;i<4;i++)ctx.actor(i+1,(i<2?i-2:i-1)*1.25,.07,1.78,Math.PI,'sit');
      v.say(shows[film]+' · '+(watch?t('放映中 ','Playing ')+Math.ceil(Math.max(0,14-elapsed))+'s':t('座 ','Seat ')+(seat+1)+t(' 左右選座 B 換場 A 播放',' ← → seat · B show · A play')));
      if(elapsed>=14)ctx.finish(t('散場・','End credits · ')+shows[film]);
    },
    aim(view,focus,aspect,first){
      if(!watch&&!first)return v.aim(view,focus,aspect,false);
      const d=Math.max(4.03,6.82/Math.max(.38,aspect));
      view.position.set((seat-2)*.23,2+.38*d,d-2.46);view.fov=52;
      focus.set(0,1.95,-2.51);
    }
  };
}

export function lookout(ctx){
  const v=stage(ctx),{a,text:t}=v;
  a.box(0,-.19,0,7.2,.38,3.46,timber);
  for(let i=-7;i<=7;i++)a.box(i*.48,.012,0,.46,.03,3.46,honey);
  for(let i=-4;i<=4;i++)a.cyl(i*.84,.46,-1.53,.05,.94,ink);
  a.box(0,.96,-1.53,7.1,.12,.12,timber);
  a.box(0,-2.49,-16,64,1,52,'#3c99ae');
  for(let i=0;i<46;i++)a.box(12*Math.sin(i*4.86),-1.98,-5-i%12,.35+.2*(i%3),.03,.047,'#70c7c5');
  for(let i=0;i<25;i++){
    const x=19*Math.sin(i*6.819),y=4.1+4.61*Math.cos(i*5.83);
    a.ball(x,y,-27,.47,i%2?'#fab386':'#ffc994').scale.set(1.06+.67*(i%3),.058+i%3*.066,.3);
  }
  for(let i=0;i<27;i++)a.box(7-i*.21+.63*Math.sin(6.79*i),-1.971,-17+i*.64,.67+.376*(i%3),.035,.102,i%3?gold:cream);
  a.ball(8,5.15,-23,1.55,gold);
  for(let i=0;i<11;i++){
    const z=i%2?-23:-20;
    const hill=a.ball(-15+3*i,-2,z,3.5,i%2?'#356d73':'#55958e');
    hill.scale.y=2.8+i%3*.81;hill.rotation.z=.46*Math.sin(i);
    for(let j=0;j<6;j++){
      const x=-15+3*i-1.55+j*.56,y=-.25+.671*(j%3);
      a.cyl(x,y-.773,z+2.37,.046,2.85,timber);
      a.ball(x,y+.61,z+2.37,.57,j%2?'#346e5f':'#468167').scale.y=.806;
    }
  }
  for(let i=0;i<4;i++){
    const z=-10-1.25*i;
    a.box(-6,-1.2+i*.46,z,5.6,1.7+i*.917,2.8,'#497458');
    for(let n=0;n<5;n++){
      const y=-1.84+i*.532+(n%2)*.281;
      a.ball(-8.21+n*1.131,y,z+1.243,.655,n%2?'#42685d':'#537565');
      a.ball(-3.19,y+.08,z-1.2+n*.51,.596,n%2?'#38715a':'#477e59');
    }
    for(let j=0;j<4;j++){
      const x=-8.05+j*1.35+(i%2)*.22,y=.11+i*.91;
      a.box(x,y,z,1.23,1.07,1.37,i%2?cream:honey);
      for(const k of [-1,1]){
        a.box(x+k*.325,y+.646,z,.731,.107,1.59,i%2?'#843e37':timber).rotation.z=-k*.314;
        a.box(x+k*.526,y-.02,z+.697,.062,1.054,.069,timber);
      }
      a.box(x,y+.73,z,1.168,.183,1.334,i%2?cream:honey);
      a.box(x,y-.44,z+.816,1.3,.068,.379,timber);
      a.box(x,y-.19,z+.989,1.3,.044,.045,timber);
      for(let n=-2;n<=2;n++)a.box(x+n*.286,y-.31,z+.989,.042,.245,.045,timber);
      for(const k of [-1,1])a.box(x+k*.27,y,z+.69,.32,.49,.07,gold);
      a.ball(x+.51,y+.17,z+.86,.143,red);
      for(const side of [-1,1])a.box(x+.278*side,y+.061,z+.74,.028,.472,.011,timber);
      a.box(x,y+.014,z+.74,.937,.028,.011,timber);
      a.cyl(x+.51,y+.405,z+.86,.02,.201,timber);
      a.cyl(x+.51,y+.019,z+.86,.043,.102,gold);
    }
  }
  a.box(0,1.56,-15.8,10,.2,.9,timber);
  for(let i=-4;i<=4;i++){
    a.cyl(i*1.15,-.19,-15.8,.135,3.5,ink);
    if(i<4)for(const side of [-1,1])a.bar([i*1.15,.59+side*.71,-15.8],[(i+1)*1.15,.59-side*.71,-15.8],.041,timber);
  }
  const train=railcar(ctx.group),fish=dolphin(ctx.group);
  const scope=part(ctx.group,'telescope',0,1.17,-1.15);
  a.cyl(0,.58,-1.15,.085,1.18,ink);
  const lens=art(scope);
  lens.bar([0,0,.32],[0,0,-.48],.127,honey);
  lens.bar([0,0,-.31],[0,0,-.54],.17,ink);
  const goals=[t('海豚','Dolphin'),t('九份山城','Jiufen'),t('森林鐵路','Forest rail'),t('夕陽','Sunset')];
  let x=0,y=0,zoom=false,goal=0,caught=0,ok=false,dist=8;
  const photos=new Set();
  v.done();
  return {
    step(dt,input={}){
      const s=v.init(dt,input),time=ctx.reduced?1:s.time;
      train.position.set(Math.sin(time*.4)*3.1,1.66,-15.8);
      fish.position.set(1.65*Math.sin(time*.52),-1.7+.64*Math.abs(Math.sin(time*1.33)),-6);
      fish.rotation.z=.38*Math.cos(time*2.66);
      if(s.alt&&!ctx.auto)goal=wrap(goal+1,4);
      if(s.action)zoom=!zoom;
      const p=[fish.position,{x:-6,y:1.7,z:-11},train.position,{x:8,y:5.15,z:-23}][goal];
      dist=Math.hypot(p.x,p.z+1.15);
      const tx=Math.atan2(p.x,-p.z-1.15),ty=Math.atan2(p.y-1.3,dist);
      if(ctx.auto){x+=(tx-x)*dt*4;y+=(ty-y)*dt*4;zoom=true;}
      else{
        x=clamp(x+(input.x||0)*dt*.74+(input.lookX||0),-.96,.96);
        y=clamp(y+(input.z||0)*dt*.63+(input.lookY||0),-.73,.57);
      }
      scope.rotation.set(y,-x,0,'YXZ');
      const rx=tx-x,ry=ty-y;
      ok=Math.hypot(rx,ry)<.115;
      const cue=ok?t('對準了！J 拍照','J · Take photo'):Math.abs(rx)>Math.abs(ry)?rx<0?'←':'→':ry<0?'↓':'↑';
      if(s.submit || ctx.auto && ok && s.age>2.5){
        if(!ctx.auto)ctx.snapshot?.();
        if(ok){
          photos.add(goal);caught=photos.size;
          v.note(t('已捕捉・','Framed · ')+goals[goal]);
          if(caught===4){ctx.finish(t('觀景台四景攝影完成','Four hilltop views captured'),4);return;}
          while(photos.has(goal))goal=wrap(goal+1,4);
          v.change();
        }else v.note(t('照片已拍。再靠近目標中心試試','Photo taken. Center the subject to score.'));
      }
      ctx.actor(0,0,.03,-.56,Math.PI-x,'reach');
      ctx.actor(1,-2,.03,-.76,Math.PI,'idle');ctx.actor(2,2,.03,-.66,Math.PI,'wave');
      v.say(caught+'/4 · '+goals[goal]+' '+cue+t(' A 望遠鏡 B 換景',' · A zoom · B subject'));
    },
    aim(view,focus,aspect,first){
      const f=zoom||first;
      view.fov=f?Math.max(32,23/Math.max(.39,aspect)):58;
      view.position.set(0,f?1.3:3.074,f?-1.76:1.63);
      focus.set(dist*Math.sin(x),1.3+dist*Math.tan(y),-1.15-dist*Math.cos(x));
    }
  };
}
