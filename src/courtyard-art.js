// Work within the plots already cleared by the street planner. Horizontal
// coordinates are fractions of the lot. Vertical distances are scene units.
const ivory='#f1dfb6', brass='#cb984e', blue='#345565', oak='#875537';
export function courtyardArt(kind,{part,box,column,width,depth}) {
  const disc=(u,y,v,s,h,paint,mat='stone')=>part('cylinder',u,y,v,s/width,h,s/depth,paint,mat);
  const round=(u,y,v,s,paint)=>part('sphere',u,y,v,s/width,s,s/depth,paint);
  switch(kind) {
    case 'campus-court': {
      // A brick clock lantern with a copper cap and four corner piers.
      const u=-.082,v=-.17;
      box(u,1.08,v,.224,2.13,.32,'#aa5842','brick');
      for(const h of [.24,1.33,2.16,2.29])box(u,h,v,.258,.095,.378,ivory,'stone');
      for(const side of [-1,1]){
        box(u+side*.094,.81,v+.166,.028,1.23,.038,'#d6b18a','stone');
        box(u+side*.11,1.75,v,.014,.6,.22,blue,'glass');
      }
      part('cylinder',u,1.75,v+.168,.153,.083,.257,brass,'metal',0,Math.PI/2);
      part('cylinder',u,1.75,v+.19,.133,.043,.222,ivory,'stone',0,Math.PI/2);
      box(u,1.85,v+.202,.009,.216,.018,blue);
      box(u+.019,1.75,v+.203,.044,.04,.016,blue);
      for(let j=0;j<12;j++){
        const a=j*Math.PI/6;
        box(u+Math.cos(a)*.055,1.75+Math.sin(a)*.22,v+.204,.007,.033,.01,oak);
      }
      part('roof',u,2.54,v,.31,.47,.45,'#447675','roof');
      box(u,2.87,v,.016,.27,.026,brass,'metal');
      round(u,3.02,v,.13,brass);
      break;
    }
    case 'equality': {
      const colors=['#ce5672','#ed8b4b','#f4c95c','#4ca98b','#4f94b4','#9664b4'];
      for(let i=1;i<6;i++){
        const h=1.21+.55*Math.sin((i-.5)*Math.PI/5);
        box(-.438+i*.146,h,-.09,.112,.032,.51,colors[i],'glass');
        box(-.438+i*.146,h-.035,.149,.115,.05,.018,ivory,'metal');
      }
      for(const side of [-1,1])for(let i=0;i<4;i++)round(side*.365,.31+i*.21,.18,.08,colors[i+1]);
      break;
    }
    case 'justice': {
      for(const u of [-.32,.12])for(const h of [.16,.25,1.51,1.58])disc(u,h,-.34,.255,.075,ivory);
      for(const u of [-.19,.19]) {
        disc(u,.117,.256,.53,.114,'#a4a29b');
        disc(u,.184,.256,.45,.042,'#508b99','glass');
        disc(u,.29,.256,.12,.18,ivory);
        disc(u,.397,.256,.26,.043,'#cab58d');
        round(u,.456,.256,.106,'#87bdc7');
      }
      break;
    }
    case 'migration': {
      for(const [i,u] of [-.365,-.12,.115].entries()){
        box(u,.55,-.29,.195,1.015,.10,'#93634e','timber');
        box(u,.85,-.22,.153,.33,.045,'#7bb6b9','glass');
        box(u,.587,-.166,.21,.077,.16,ivory,'timber');
        for(const s of [-1,1])box(u+s*.055,.724,-.152,.053,.20,.043,['#b8423b','#427572','#ce8b31'][i]);
        for(let j=0;j<5;j++)box(u+(j-2)*.04,1.29,.033,.04,.126,.051,j%2?ivory:['#be5743','#307773','#4f7494'][i],'fabric');
      }
      for(const [i,u] of [-.03,.055,.141].entries()){
        const h=.33+i*.083;
        box(u,h/2+.10,.335,.076,h,.094,[blue,'#c9854c','#4b9289'][i],'linen');
        for(const s of [-1,1]){
          box(u+.021*s,h+.16,.336,.004,.129,.012,blue,'metal');
          round(u+.022*s,.101,.355,.084,blue);
        }
        box(u,h+.227,.336,.05,.024,.015,blue);
      }
      break;
    }
    case 'access': {
      // Chimes of different lengths at seated reach. Keep the full ramp clear.
      for(const u of [.31,.438])column(u,1.42,-.235,blue);
      box(.374,1.4,-.235,.16,.093,.065,oak,'timber');
      for(let i=0;i<5;i++){
        const u=.324+i*.025;
        disc(u,1.22,-.235,.022,.34,blue,'metal');
        disc(u,.829+i*.042,-.235,.077,.61-i*.072,['#308994','#db983c','#cd6647','#86479c','#316e90'][i],'metal');
        round(u,.433,-.235,.059,brass);
      }
      break;
    }
    case 'play': {
      // An elevated lookout over the climbing net.
      const u=-.295;
      part('column',u,.80,.004,.108,1.62,.17,oak,'timber');
      box(u,1.46,0,.31,.132,.37,'#bc884d','timber');
      for(const side of [-1,1]){
        box(u+side*.12,1.89,0,.027,.79,.31,'#46a89d','timber');
        box(u+side*.08,1.89,.15,.059,.82,.045,'#e79c4d','timber');
      }
      box(u,1.68,.159,.22,.21,.025,ivory);
      part('roof',u,2.44,0,.344,.62,.435,'#ce5443','roof');
      for(let i=0;i<4;i++)part('canopy',u+(i%2?1:-1)*.095,2.2+i*.20,-.209,.213,.705,.26,i%2?'#658951':'#8db156','foliage');
      for(let i=0;i<6;i++)box(u, .21+i*.22,.36-i*.03,.113,.05,.05,i%2?oak:ivory,'timber');
      for(const side of [-1,1])part('box',u+side*.06,.754,.28,.012,1.50,.027,blue,'metal',0,-.35);
      break;
    }
    case 'expression':
      disc(0,.49,.023,.073,.81,blue,'metal');
      disc(0,.128,.023,.37,.09,blue,'metal');
      part('box',0,.829,.023,.162,.081,.11,oak,'timber',0,-.25);
      part('box',0,.877,.024,.107,.019,.094,ivory,'paint',0,-.25);
      part('column',-.052,1.005,.01,.008,.36,.011,blue,'metal',0,-.49);
      round(-.052,1.163,-.023,.107,blue);
      for(const side of [-1,1]) {
        box(side*.377,.49,.083,.099,.86,.15,blue,'metal');
        for(const h of [.36,.668])part('cylinder',side*.377,h,.16,.070,.05,.106,'#233f46','metal',0,Math.PI/2);
      }
      break;
    case 'labor': {
      // A belt-driven press with a spoked flywheel on its outer bearing.
      box(.01,.33,-.07,.185,.52,.13,'#345856','metal');
      box(.01,.84,.023,.13,.48,.083,'#5c7b72','metal');
      const u=.105,v=.157;
      part('hoop',u,.964,v,.162,.692,.205,'#bf5b39','metal');
      for(let i=0;i<8;i++) {
        const a=i*Math.PI/4;
        for(let j=1;j<=3;j++)round(u+.021*j*Math.cos(a),.964+.087*j*Math.sin(a),v,.062,brass);
      }
      round(u,.964,v,.143,'#c95639');
      break;
    }
    case 'indigenous': {
      // A contemporary circular meeting shelter. No borrowed tribal symbols.
      for(let i=0;i<14;i++){
        const a=2*Math.PI*i/14;
        const u=Math.cos(a)*.411,v=Math.sin(a)*.388-.03;
        part('column',u,1.401,v,.025,.178,.031,oak,'timber');
        if(i%2===0)box(u,1.29,v,.053,.095,.04,'#e9ab66','timber',-a);
      }
      disc(0,.233,.02,.274,.344,oak,'timber');
      disc(0,.432,.02,1.08,.117,'#b78355','timber');
      for(let i=-1;i<=1;i++)box(i*.048,.50,.02,.039,.022,.088,i===0?'#8ca9a7':ivory);
      break;
    }
    case 'housing': {
      for(let i=0;i<6;i++){
        const u=-.38+i*.119;
        box(u,1.11,-.185,.005,.685,.01,oak);
        for(let j=0;j<3;j++)round(u+(j%2?.014:-.012),1.285-j*.178,-.18,.11,j===1?'#e76e4b':'#d3af56');
      }
      for(const u of [-.225,-.123,-.023]){
        disc(u,.745,.22,.26,.16,'#b66a43','brick');
        round(u,.881,.22,.205,'#97b960');
      }
      break;
    }
    case 'environment': {
      for(const u of [-.19,.13])column(u,1.49,-.317,blue);
      for(let j=0;j<6;j++){
        const u=-.225+j*.078;
        part('box',u,1.57,-.283,.076,.072,.332,'#acb9b0','metal',0,.19);
        for(let i=-1;i<=1;i++)part('box',u,1.608-i*.057,-.283+i*.106,.066,.022,.10,'#265877','glass',0,.19);
      }
      for(let i=0;i<5;i++){
        const u=-.291+i*.11;
        disc(u,.29,.301,.032,.475,'#568458');
        disc(u,.541,.301,.068,.17,'#9c643b');
      }
      break;
    }
  }
}
