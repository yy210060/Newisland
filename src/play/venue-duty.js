import {art,batch} from './art.js';
import {stage,part,wrap,clamp,cream,timber,honey,ink,green,red,gold,sky,plant,windowPane,bookcase} from './venue-set.js';

function cases(t){
  return {
    classroom:{
      names:[t('隱私權','Privacy'),t('教育權','Education'),t('表意權','Voice')],
      tasks:[t('校方不公開學生住址，保障哪種權利？','Which right protects students’ home addresses?'),
        t('校規修訂前請同學發言','Students speak before school rules change'),
        t('提供免費基礎教育','Free primary school for every child')],
      facts:[t('兒權公約第16條保障兒童的隱私','CRC art. 16 protects children’s privacy.'),
        t('兒權公約第12條保障兒童表達意見的權利','CRC art. 12 protects children’s right to be heard.'),
        t('兒權公約第28條承認兒童受教育的權利','CRC art. 28 recognises a child’s right to education.')],
      order:[0,2,1]
    },
    library:{
      names:[t('雙語繪本','Bilingual'),t('有聲書','Audiobook'),t('大字書','Large print')],
      tasks:[t('通勤時想聽故事','Stories to listen to on my commute'),t('一般的印刷字太小，想找大一點的','Ordinary print is too small for me'),t('和孩子一起用兩種語言讀故事','Read with my child in two languages')],
      order:[1,2,0]
    },
    police:{
      names:[t('私下核對','Verify in private'),t('安排口譯','Interpreter'),t('安靜空間','Quiet room')],
      tasks:[t('聽不懂失物登記的說明','I cannot understand the lost property form'),t('認領時不想公開念出個資','I want my ID checked discreetly'),t('這裡太吵，我很難說明經過','Too noisy to explain what happened')],
      facts:[t('使用當事人能理解的語言協助溝通','Communicate in a language the person understands.'),
        t('只在私下核對必要的認領資訊','Check only necessary information in private.'),
        t('先確認對方願意，再移到安靜處','Ask first before moving to a quieter space.')],
      order:[1,0,2]
    },
    hospital:{
      names:[t('口譯','Interpreter'),t('無階通道','Ramp'),t('文字叫號','Screen')],
      tasks:[t('我聽不到叫號，想自己確認順序','I cannot hear my number. I want to check it myself.'),
        t('我需要用母語和醫師溝通','Help me speak to the doctor in my own language.'),
        t('我推著嬰兒車，怎麼去一樓診間？','How can I get this stroller to the clinic?')],
      facts:[t('叫號畫面只顯示號碼，避免公布病名','Display numbers, keeping medical information private.'),
        t('先詢問需要什麼語言，尊重就診隱私','Ask which language is needed and protect privacy.'),
        t('確認斜坡通道暢通，讓訪客自行通行','Keep the ramp clear for independent access.')],
      order:[2,0,1]
    }
  };
}
export function service(ctx){
  const v=stage(ctx),{a,text:t}=v;
  const classroom=ctx.id==='classroom',library=ctx.id==='library',police=ctx.id==='police';
  const game=cases(t)[ctx.id],xs=[-2.4,0,2.4];
  v.room(classroom?'#c5bc87':library?'#c9af8f':police?'#617f95':'#a8cec5');
  const table=(x,z,w)=>{
    for(const side of [-1,1])a.box(x+side*(.5*w-.17),.376,z,.14,.75,.536,timber);
    a.box(x,.629,z,w-.18,.359,.53,timber);
    a.box(x,.84,z,w,.1,.69,honey);
    v.shadow(x,z,w+.55,1.186);
  };
  if(classroom){
    a.box(0,2,-2.95,7.53,2.45,.19,timber);
    a.box(0,2,-2.83,7.36,2.27,.12,'#295550');
    a.label(t('兒童權利公約','Rights of the Child'),0,2.62,-2.73,4.3,.45,'#295550',cream);
    for(const x of xs){
      a.box(x,2.088,-2.737,.042,.278,.036,cream);
      for(const side of [-1,1])a.box(x+side*.079,1.984,-2.735,.037,.191,.034,cream).rotation.z=side*-.859;
    }
    a.box(0,2.208,-2.736,4.81,.028,.04,cream);
    a.box(0,.804,-2.713,7.41,.073,.386,honey);
    for(let j=0;j<3;j++)a.box(-2.99+.39*j,.88,-2.677,.292,.073,.082,j%2?cream:gold);
    for(const x of xs){
      table(x,1.2,1.6);
      a.box(x,.234,1.9,.63,.322,.571,green);
      a.box(x,.497,2.123,.66,.477,.074,green);
      for(const side of [-1,1])a.box(x+side*.228,.127,1.9,.079,.252,.493,timber);
      v.shadow(x,1.921,1,.858);
      a.box(x,.918,1.21,.56,.04,.35,cream,.2);
      a.box(x+.411,.927,1.167,.043,.046,.264,green,-.316);
    }
  }else if(library){
    for(const x of xs){
      bookcase(a,x,-2.49,5);
      a.box(x,2.559,-2.486,2.036,.086,.555,honey);
      v.shadow(x,-2.45,2.348,1.184);
    }
    table(0,1,3.1);
    a.box(.3,.93,1,.51,.12,.34,green,.22);
  }else{
    windowPane(a,-2.65,2.1,-3,1.68,1.47,ctx.weather?.night);
    windowPane(a,2.65,2.1,-3,1.68,1.47,ctx.weather?.night);
    table(0,.44,7.45);
    a.box(0,.263,.49,7.19,.436,.426,timber);
    a.box(0,.139,.726,7.23,.108,.104,honey);
    for(let k=0;k<24;k++)a.box(-3.415+k*.297,.313,.718,.048,.283,.075,honey);
    a.box(0,.12,-1.27,7.447,.24,2.71,honey);
    a.box(0,.249,-1.27,7.31,.024,2.51,police?'#5a6d81':'#628478');
    if(police){
      a.label(t('失物招領','Lost & found'),0,2.68,-2.86,2.62,.6,ink,cream);
      for(const i of [0,2]){
        const x=xs[i]-.328,color=i?timber:'#215b93';
        a.box(x,1.24,.37,.72,.64,.39,color);
        for(const dx of [-.26,.26])a.bar([x+dx,1.37,.36],[x+dx,1.76,.36],.036,ink);
        a.box(x,1.77,.36,.57,.07,.07,ink);
        if(!i)a.box(x,1.18,.59,.53,.29,.1,sky);
      }
      a.cyl(-.335,1.38,.31,.05,.99,timber);
      for(let i=0;i<6;i++)a.ball(-.335,1.04+i*.087,.31,.08+i*.025,red);
      a.ball(-.335,1.84,.31,.081,honey);
    }else{
      a.box(0,2.79,-2.96,1,.34,.12,green);a.box(0,2.79,-2.95,.34,1,.12,green);
      a.box(-2.4,1.09,.39,.81,.41,.16,green);
      a.label('文 / A',-2.4,1.12,.49,.73,.31,green,cream);
      a.box(0,1.06,.39,.89,.32,.56,sky).rotation.x=.36;
      a.box(2.4,1.22,.39,.89,.58,.21,ink);a.label('027',2.4,1.23,.52,.74,.42,ink,gold);
    }
  }
  v.labels(game.names,xs,library?-2.13:classroom?-2.70:.816,library?2.86:classroom?1.59:.68,2.05);
  for(const side of [-1,1]){
    plant(a,side*3.5,1.9);
    v.shadow(side*3.5,1.9,.81,.713);
  }
  const pin=art(ctx.group).box(0,0,0,1.872,.064,.055,gold),book=art(ctx.group).box(0,1,0,.44,.31,.09,red);
  book.visible=library;
  let choice=1,task=0,x=0,success=false;
  v.done();
  return {aim:v.aim,step(dt,input){
    const s=v.init(dt,input);
    const correct=game.order[task];
    if(!success)choice=ctx.auto?correct:wrap(choice+(s.turn||s.forward||+s.alt),3);
    const label=ctx.auto||success?'':t('・A 確認',' · A');
    x+=clamp(xs[choice]-x,-dt*5,dt*5);
    pin.position.set(xs[choice],classroom ? 1.356 : library ? 2.651:.443,library?-2.119:classroom?-2.674:.821);
    book.position.set(x,.79,-1.893);
    const arrived=Math.abs(xs[choice]-x)<.05;
    ctx.actor(0,x,classroom||library?0:.261,library?-1.51:classroom?-.88:-1.287,!arrived?Math.sign(xs[choice]-x)*Math.PI/2:library?Math.PI:0,!arrived?'walk':success?'reach':library?'carry':'idle');
    for(let i=0;i<3;i++){
      const z=classroom?1.87:library?1.78:2.18;
      const X=classroom?xs[i]:i===task?0:(i===((task+1)%3)?-2.08:2.08);
      ctx.actor(i+1,X,classroom ? .112:0,z,Math.PI,classroom?'sit':i===task?(success?'cheer':'wave'):'idle');
    }
    if(success){
      v.say(game.facts?.[task]??t('完成！','Done!'));
      if(s.age>(game.facts?3.4:1.35)){
        if(task===2){ctx.finish(t('三項任務完成','Three tasks completed'),3);return;}
        task++;success=false;v.change();
      }
    }else{
      v.say(game.tasks[task]+' · '+game.names[choice]+label);
      if(s.action||s.submit||ctx.auto&&s.age>1.94){
        if(choice===correct){success=true;v.change();}
        else v.note(t('再想想，左右選擇，A 確認','Try another. Choose ← → and press A.'));
      }
    }
  }};
}

function vehicle(parent,plane){
  const g=part(parent,plane?'airliner':'fire-engine'),a=art(g);
  if(plane){
    a.ball(0,.56,0,.35,cream).scale.z=1.64;
    a.box(0,.48,.2,3.28,.08,.59,sky);
    for(const side of [-1,1]){
      a.box(side*1.615,.566,.193,.055,.187,.517,side===1?green:red);
      a.bar([side*.352,.566,-.676],[side*.241,.573,.849],.045,green);
      for(let j=0;j<8;j++)a.ball(side*(.332-.004*Math.abs(j-3)**2),.679,-.66+j*.172,.049,ink);
      a.box(side*.092,.856,1.286,.028,.201,.294,cream);
      a.bar([side*.89,.36,-.429],[side*.89,.36,-.467],.149,sky);
      a.ball(side*.89,.36,-.47,.064,ink);
    }
    a.box(0,.54,1.25,1.34,.08,.34,sky);
    a.box(0,.82,1.25,.18,.66,.39,green);
    a.ball(0,.68,-1.23,.19,ink).scale.x=.235;
    for(const x of [-.89,.89])a.bar([x,.36,.35],[x,.36,-.42],.177,ink);
  }else{
    a.box(0,.61,0,1.3,.85,2.14,red);
    a.box(0,1.24,-.65,1.28,.51,.83,red);
    a.box(0,1.26,-1.08,1.12,.33,.04,sky);
    a.box(0,1.53,-.61,.92,.12,.16,gold);
    a.box(0,.63,1.09,.75,.58,.09,cream);
    a.box(0,.29,1.088,1.32,.121,.166,ink);
    for(let j=0;j<5;j++)a.box(0,.431+j*.097,1.141,.719,.026,.025,'#627589');
    for(const side of [-1,1]){
      a.box(side*.635,1.253,-.656,.059,.321,.661,sky);
      a.box(side*.652,.822,.421,.046,.363,1.104,cream);
      for(let j=0;j<5;j++)a.box(side*.681,.817,.032+j*.201,.022,.273,.021,'#6e8394');
      a.box(side*.651,.568,.025,.04,.093,2.046,gold);
      a.box(side*.534,.674,1.084,.156,.171,.031,gold);
      a.box(side*.556,1.534,-.606,.182,.138,.186,'#607bca');
    }
    for(const x of [-.45,.45]){
      a.box(x,1.12,.4,.066,.08,1.3,ink);
      a.ball(x,.74,-1.08,.11,gold);
    }
    for(let i=0;i<6;i++)a.box(0,1.13,-.16+i*.22,.86,.055,.06,honey);
  }
  for(const i of [-1,1])for(const k of [-1,1])
    a.bar([i*(plane ? .24:.59),.21,k*.62],[i*(plane ? .36:.72),.21,k*.62],.2,ink);
  batch(g);return g;
}

export function duty(ctx){
  const v=stage(ctx),{a,text:t}=v,fire=ctx.id==='fire';
  a.box(0,-.14,0,10,.28,12,'#67777d');
  for(const x of [-1.9,1.9]){
    a.box(x,.02,0,.09,.025,11.4,cream);
    for(let z=-5;z<6;z+=2)a.box(x*1.32,.06,z,.46,.12,.45,gold);
  }
  for(let i=0;i<8;i++)a.box(0,.021,-4+i*1.24,.1,.02,.66,gold);
  a.box(0,.03,-2.46,3.86,.034,.15,cream);
  a.box(0,1.49,-5.79,9.91,3,1,fire?'#c79069':'#497586');
  for(let i=-3;i<=3;i++)a.box(i*1.36,1.62,-5.25,1.17,1.26,.09,sky);
  a.label(fire?t('消防演練場','Fire drill'):t('停機坪 03','Apron 03'),0,2.59,-5.18,3.8,.55,ink,cream);
  a.box(0,3.032,-5.71,10.25,.166,1.32,ink);
  a.box(0,.769,-5.219,9.95,.092,.092,honey);
  for(let i=-3;i<=3;i++){
    a.box(i*1.36,1.604,-5.193,.058,1.219,.053,ink);
    a.box(i*1.36,1.777,-5.193,1.15,.058,.046,ink);
  }
  for(const side of [-1,1]){
    a.box(side*3.68,.13,2,1.5,.26,5,green);
    for(let k=0;k<6;k++)a.box(side*3.68,.27,.123+k*.679,1.04,.017,.076,'#74ae93');
    for(const z of [-3.5,4.86]){
      const x=side*4.539;
      a.cyl(x,1.295,z,.06,2.59,ink);
      a.cyl(x,.297,z,.156,.597,ink);
      a.box(x-side*.243,2.607,z,.644,.116,.321,ink);
      a.box(x-side*.298,2.548,z,.42,.069,.278,cream);
    }
    for(const z of [-1.637,1.525,4.28]){
      const x=side*2.498;
      a.box(x,.088,z,.447,.137,.445,ink);
      for(let k=0;k<4;k++)a.cyl(x,.194+k*.115,z,.166-k*.033,.131,k===2?cream:'#e47542');
      v.shadow(x,z,.693,.631);
    }
    for(let j=0;j<4;j++){
      const x=side*(.471+j*.38);
      a.box(x,.023,2.192,.2,.03,.749,cream);
    }
  }
  v.shadow(0,-5.096,10,1.085);
  for(const x of [-3.68,3.68])v.shadow(x,1.95,2.11,5.68);
  const truck=vehicle(ctx.group,!fire);
  const dynamic=art(ctx.group);
  const nozzles=fire?Array.from({length:16},()=>dynamic.ball(0,0,0,.086,sky)):[];
  const cargo=fire?[]:Array.from({length:3},()=>dynamic.box(0,0,0,.52,.48,.49,honey));
  const wands=fire?[]:[-1,1].map(side=>dynamic.box(side*.32,1.12,-3.08,.064,.56,.064,gold));
  const marks=[-2.21,0,2.21],meters=marks.map(x=>{
    a.cyl(x,.16,-4.2,.44,.32,ink);
    a.cyl(x,.231,-4.2,.451,.071,fire?red:gold);
    v.shadow(x,-4.2,1.26,1.21);
    return dynamic.ball(x,.79,-4.2,.46,fire?'#f06425':gold);
  });
  const flames=fire?marks.map(x=>[-1,1].map(side=>dynamic.ball(x+side*.258,.77,-3.963,.194,side>0?gold:'#ffa037'))):[];
  const pin=v.cursor(),helmet=dynamic.cyl(0,0,0,.23,.14,gold);
  const stripe=dynamic.box(0,0,0,.37,.08,.278,gold);
  const hose=fire?dynamic.bar([0,0,0],[0,1,0],.042,'#ffb455'):null;
  const roll=[-1,1].map(side=>dynamic.cyl(side*3.6,.282,2.63,.53,.035,gold));
  let x=0,z=3.8,phase=0,direction=0;
  const levels=[1,1,1];
  v.done();
  return {
    aim(view,focus,aspect,first){
      if(first&&phase<3){
        const q=phase<2?z:-2.16;
        const d=Math.max(6.05,(phase<2?4.16:6.95)/Math.max(.36,aspect));
        view.position.set(x*.45,.81*d,q+.74*d);view.fov=54;
        focus.set(x*.35,.58,q-(phase<2?1.43:.44));
        return;
      }
      const d=Math.max(11.685,12.7/Math.max(.38,aspect));
      view.position.set(.07*d,.71*d,.81*d);view.fov=53;
      focus.set(0,.45,0);
    },
    step(dt,input={}){
      const s=v.init(dt,input);
      const use=s.action||s.submit||ctx.auto&&s.age>1.3;
      const advance=()=>{phase++;v.change();};
      if(!phase){
        v.say(fire?t('A 穿戴消防裝備，登車出勤','A · Gear up and board'):t('A 穿反光背心、舉起引導棒','A · Put on safety vest and pick up wands'));
        if(use)advance();
      }else if(phase===1){
        // Keep the wing tips clear of the cones and stop short of the marshaller.
        const lane=fire?1.2:.59;
        x=clamp(x+(ctx.auto?-x:input.x||0)*dt*2,-lane,lane);
        z=clamp(z-(ctx.auto?1:input.z||0)*dt*1.8,fire?-1.259:-.73,4.2);
        v.say(t('↑ 前進，停在白線前，A 確認','↑ Approach the stop line. Press A when aligned.'));
        if(use&&z<-.59&&z>=-1.45&&Math.abs(x)<.57)advance();
        else if(use&&!ctx.auto)v.note(t('對準中央，車頭停在白線前','Center the vehicle just before the white line.'));
      }else if(phase===2){
        const next=levels.findIndex(n=>n>0);
        if(ctx.auto)direction+=clamp(marks[next]-direction,-dt*3,dt*3);
        else direction=clamp(direction+(input.x||0)*dt*2.98,-2.78,2.78);
        const index=marks.findIndex(m=>Math.abs(m-direction)<.56);
        if((ctx.auto||input.heldA||s.action)&&index>=0)levels[index]=Math.max(0,levels[index]-dt*1.28);
        v.say((fire?t('左右瞄準，長按 A 噴水','Aim ← → · hold A to spray'):t('左右對準貨位，長按 A 裝載','Line up cargo ← → · hold A to load'))+' '+levels.filter(n=>!n).length+'/3');
        if(levels.every(n=>!n))advance();
      }else{
        v.say(fire?t('人員疏散中，抵達綠區後按 A 點名','A · Check everyone is in the safe area'):t('A 確認裝載完畢，收回引導棒','A · Complete the manifest and stow the wands'));
        if(use&&s.age>1.25){ctx.finish(fire?t('消防演練完成，兩人平安抵達','Fire drill complete. Both people safe.'):t('班機停靠與裝載完成','Aircraft parked and loaded'),3);return;}
      }
      truck.position.set(x,0,z);
      const px=fire?(phase<2?1.16:x-1.075):0,pz=fire?(phase<2?z:z-.64):-3.1;
      const seated=(!ctx.auto?ctx.profile.chair:ctx.roster?.[0]?.usesWheelchair) ? .13:0;
      helmet.position.set(px,1.295-seated,pz);helmet.visible=!!phase&&(!fire||phase!==1);
      stripe.visible=helmet.visible;stripe.position.set(px,.766-seated,pz);
      if(hose){
        hose.visible=phase===2;
        hose.position.set(px,.778-seated,pz-.464);
        hose.rotation.x=-1.353;
      }
      if(!fire||phase!==1)ctx.actor(0,px,0,pz,fire?Math.PI:0,!phase?'idle':phase<=2?'reach':'cheer',1,phase?{outfit:fire?1:3}:undefined);
      for(let i=0;i<2;i++){
        const u=phase===3?clamp(s.age*.85,0,1):0;
        roll[i].visible=phase===3;
        ctx.actor(i+1,(i*2-1)*3.6,.26,-.42+u*3.05,0,u>0&&u<1?'run':u?'wave':'idle');
      }
      pin.position.set(direction,.329,-4.13);pin.visible=phase===2;
      marks.forEach((m,i)=>{
        const mesh=meters[i];
        mesh.visible=fire&&phase>=2&&levels[i]>0;
        mesh.scale.y=(fire ? .86:.42)*levels[i];
        mesh.position.y=.29+mesh.scale.y;
        if(fire)flames[i].forEach((tongue,k)=>{
          tongue.visible=mesh.visible;
          tongue.scale.y=(.465+.121*(ctx.reduced?1:Math.sin(s.time*5.3+k+i*2.165)))*levels[i];
          tongue.position.y=.314+tongue.scale.y;
          tongue.rotation.z=k?.26:-.27;
        });
      });
      wands.forEach((m,i)=>{
        m.visible=phase===1;
        const angle=(i?-1:1)*(.598+(ctx.reduced?0:.331*Math.sin(4*s.time)));
        m.rotation.z=angle;
        m.position.set((i?1:-1)*.207-Math.sin(angle)*.232,.735-seated+Math.cos(angle)*.232,-2.794);
      });
      cargo.forEach((m,i)=>{
        const u=levels[i];
        m.visible=phase===2&&u>0;
        m.position.set(marks[i]*u+x*(1-u),.62+.41*(1-u)+1.479*Math.sin(u*Math.PI),-4.2*u+z*(1-u));
      });
      nozzles.forEach((m,i)=>{
        m.visible=phase===2&&!!(ctx.auto||input.heldA||s.action);
        const u=ctx.reduced?i/16:(i/16+s.time*1.7)%1;
        m.position.set(px+(direction-px)*u,.877-seated+1.56*u*(1-u)-(.317-seated)*u,pz-.853+(-3.347-pz)*u);
      });
    }
  };
}
