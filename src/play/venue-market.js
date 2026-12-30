import {art} from './art.js';
import {stage,part,wrap,clamp,cream,timber,honey,ink,green,red,gold,sky,plant,windowPane} from './venue-set.js';

function coffeeBar(a,xs){
  const [mill,drip,foam]=xs;
  a.cyl(mill,1.29,-.38,.25,.48,ink);
  a.cyl(mill,1.64,-.38,.29,.27,'#653823');
  for(let i=0;i<8;i++)a.ball(mill+.17*Math.sin(i),1.8,-.38+.17*Math.cos(i),.076,timber);
  a.box(mill,1.32,-.125,.27,.12,.06,gold);
  a.box(drip,1.4,-.55,.91,.78,.53,green);
  a.box(drip,1.73,-.24,.94,.17,.3,honey);
  for(const side of [-1,1]){
    a.cyl(drip+side*.22,1.55,-.19,.07,.16,ink);
    a.cyl(drip+side*.22,1.15,-.19,.11,.23,cream);
    a.ball(drip+side*.22,1.71,-.085,.063,red);
  }
  a.cyl(foam,1.21,-.34,.25,.34,cream);
  a.cyl(foam,1.39,-.34,.216,.015,timber);
  for(const s of [-1,1])a.ball(foam+s*.067,1.399,-.34,.096,cream).scale.y=.02;
  a.box(foam+.26,1.24,-.34,.16,.13,.06,cream);
}

export function market(ctx){
  const v=stage(ctx),{a,text:t}=v;
  const cafe=ctx.id==='cafe',shop=ctx.id==='shop';
  const options=cafe?[t('磨豆','Grind'),t('沖泡','Brew'),t('拉花','Foam')]:
    shop?[t('帆布袋','Tote')+' $20',t('果醬','Jam')+' $35',t('茶包','Tea')+' $45']:
    [t('番茄','Tomato'),t('青蔬','Greens'),t('雞蛋','Egg')];
  const xs=[-2.73,-.93,.93,2.73];
  v.room(cafe?'#789f8e':shop?'#839ca6':'#d98863');
  windowPane(a,-2.56,2.04,-3,2,1.7,ctx.weather?.night);
  a.label(t(cafe?'山嵐咖啡':shop?'海港市集':'海風食堂',cafe?'HILL COFFEE':shop?'BAY MARKET':'SEA KITCHEN'),.69,2.67,-2.92,3.46,.55,ink,cream);
  for(const x of [-2.7,2.93]){
    a.bar([x,3.5,-1.36],[x,2.97,-1.36],.025,ink);
    a.cyl(x,2.97,-1.36,.23,.18,honey);
    a.ball(x,2.85,-1.36,.104,gold);
  }
  plant(a,-3.52,1.88);plant(a,3.47,-2.64,.4);
  for(const x of [-2.46,-1.39]){
    a.cyl(x,.24,1.9,.09,.44,timber);
    a.cyl(x,.51,1.9,.33,.105,honey);
  }
  // Raised, continuous service aisle behind the counter. Place the tall
  // equipment off the operator's centre line to keep their hands and face visible.
  a.box(0,.185,-1.975,7.4,.37,1.94,timber);
  a.box(0,.365,-1.97,7.4,.07,1.9,honey);
  for(const z of [-1.25,-2.44])a.box(0,.405,z,7.38,.012,.047,timber);
  a.box(.688,1.688,-2.705,3.442,.126,.505,honey);
  for(let i=0;i<7;i++){
    const x=-.656+i*.459;
    a.cyl(x,1.891,-2.71,.128,.292,[cream,red,green][i%3]);
    a.cyl(x,2.049,-2.71,.141,.043,timber);
    a.box(x,1.898,-2.58,.12,.09,.011,honey);
  }
  for(const x of [-2.46,-1.39])v.shadow(x,1.9,.797,.643);
  v.shadow(0,-.41,8.12,1.98);
  v.shadow(-3.52,1.88,.7,.71);
  v.shadow(3.47,-2.1,.7,.71,.405);
  a.box(0,.49,-.47,7.24,.97,1.16,cafe?'#305852':shop?'#4c5172':'#b45238');
  for(let x=-3.4;x<=3.5;x+=.3)a.box(x,.51,.12,.1,.86,.05,timber);
  a.box(0,1,-.47,7.39,.11,1.28,cream);
  a.box(0,.147,.146,7.27,.071,.079,honey);
  for(let i=0;i<3;i++){
    const x=3.39-i*.65,z=1.3+i*.525;
    a.cyl(x,.012,z,.284,.023,cream,20);
    a.cyl(x,.028,z,.197,.014,green,20);
  }
  a.box(xs[3],1.15,-.52,.64,.18,.49,ink);
  a.box(xs[3],1.36,-.62,.59,.32,.12,ink);
  a.box(xs[3],1.36,-.55,.49,.22,.02,sky);
  if(cafe)coffeeBar(a,[xs[0]-.27,xs[1]-.329,xs[2]-.21]);
  else for(let i=0;i<3;i++){
    const x=xs[i],color=(shop?[honey,red,green]:[red,green,cream])[i];
    a.box(x,1.12,-.37,1.3,.15,.68,timber);
    for(let k=0;k<4;k++){
      const px=x+(k-1.5)*.279;
      if(shop){
        a.box(px,1.4,-.35,.23,.42,.22,color);
        a.box(px,1.34,-.236,.17,.12,.02,cream);
        a.box(px,1.63,-.35,.23,.046,.23,honey);
      }else{
        a.ball(px,1.31,-.33,.139,color).scale.y=i ? .189 : .135;
        if(i===0)a.ball(px,1.452,-.33,.046,green);
      }
    }
  }
  v.labels([...options,shop?t('結帳','Pay'):t('出餐','Serve')],xs,.206,.81,1.51);
  const cursor=art(ctx.group).box(0,0,0,1.47,.065,.068,gold),tray=part(ctx.group,'order-tray'),dish=art(tray);
  dish.cyl(0,0,0,.32,.05,honey);
  dish.cyl(0,.12,0,.17,.22,cream);
  dish.cyl(0,.24,0,.16,.02,cafe?timber:green);
  const meter=part(ctx.group,'pour-meter'),g=art(meter);
  g.box(0,0,0,1.52,.16,.06,ink);
  g.box(.3,0,.04,.39,.15,.03,'#87e5a0');
  const dial=g.ball(0,0,.1,.085,gold);
  const recipes=cafe?[[0,1,2],[0,1],[0,1,2]]:shop?[[0,2],[1,0],[1,2]]:[[0,2],[2,1],[1,0,2]];
  let order=0,items=0,choice=0,x=xs[0],pour=false,change=0,done=false,progress=0;
  v.done();
  return {aim:v.aim,step(dt,input){
    const s=v.init(dt,input),list=recipes[order],ready=items===list.length;
    const required=ready?3:list[items];
    const price=shop?100-list.reduce((n,i)=>n+[20,35,45][i],0):0;
    if(done){
      if(s.age>1.2){
        if(order===2){ctx.finish(t('三位客人都收到訂單了','All three orders delivered'),3);return;}
        order++;items=0;done=false;change=0;choice=0;v.change();return;
      }
    }else if(pour){
      progress=ctx.reduced?clamp(progress+.1*s.turn,0,1):.5-.5*Math.cos(s.age*2.7);
      if(s.alt)pour=false;
      else if(s.action||ctx.auto&&(ctx.reduced||progress>.66)){
        if(ctx.auto || progress>.57&&progress<.83){items++;pour=false;v.note(t('完成！','Nice!'),.45);}
        else v.note(t('再試一次，在綠區按 A','Try again. Press A on green.'),.6);
      }
      v.say(options[choice]+t('・在綠區按 A',' · A on green')+(ctx.reduced?t(' 左右調整',' ← → adjust'):''));
    }else{
      const pay=shop&&ready&&choice===3;
      if(ctx.auto){choice=required;change=price;}
      else if(pay&&!s.alt)change=wrap(change+5*(s.turn||s.forward),105);
      else choice=wrap(choice+(s.turn||s.forward||+s.alt),4);
      const label=ready ? shop?t('收 $100，找零 ','Paid $100. Change ')+'$'+change+t(' ← →',' ← →'):t('送餐','Serve') :
        t('請取用 ','Use ')+options[required];
      v.say((order+1)+'/3 · '+label+t(' ・ A 操作 B 換站',' · A use B next'));
      if(s.action||s.submit||ctx.auto&&s.age>1.48){
        if(choice!==required)v.note(t('依客人的要求選擇正確工作台','Choose the requested station.'));
        else if(ready){
          if(shop && change!==price)v.note(t('確認兩件商品的總價再找零','Check the total and change.'));
          else {done=true;v.say(t('謝謝，收到囉！','Thank you!'));}
        }else if(cafe){pour=true;progress=0;}
        else {items++;if(items===list.length)choice=3;}
        v.change();
      }
    }
    x+=clamp(xs[choice]-x,-dt*5,dt*5);
    cursor.position.set(xs[choice],.57,.218);
    meter.position.set(xs[choice],2.25,-.3);meter.visible=pour;dial.position.x=(progress-.5)*1.5;
    tray.visible=items>0;tray.position.set(x+.31,1.13,done ? .189 : -.914);
    const moving=Math.abs(x-xs[choice])>.07;
    ctx.actor(0,x,.401,-1.858,moving?Math.sign(xs[choice]-x)*Math.PI/2:0,moving?'walk':pour?'reach':items?'carry':'idle');
    ctx.actor(1,3.39,0,1.3,-2.84,done?'cheer':'idle');
    ctx.actor(2,2.736,0,1.825,2.68,'idle');
    ctx.actor(3,-2.46,.217,1.9,Math.PI,'sit');
  }};
}
