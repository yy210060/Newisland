// Personal workbench, separate from the collectible case and the bedside
// souvenir cabinet. All parts use the room's existing material batches.
const ink='#29465a', paper='#faf0d1', steel='#7a999c', gold='#eda847', teal='#328a87';
export function workbench(p,person,tint){
  const x=4.145,z=2.192,h=.894;
  const book=(x,y,z,paint)=>{
    p.box(x,y+.045,z,.475,.058,.328,paper);
    for(const dy of [.01,.08])p.box(x,y+dy,z,.489,.015,.344,paint);
    p.box(x-.237,y+.047,z,.025,.078,.339,paint);
  };
  const flask=(x,paint)=>{
    p.round(x,h+.179,z,.165,.358,paint,'metal');
    p.round(x,h+.34,z,.17,.043,ink,'metal');
    p.round(x,h+.399,z,.132,.084,paper);
  };
  switch(person.hobby) {
    case 'school': case 'garden': case 'village-hall': {
      // An open spread, bookmark, pencil and illustrated notes.
      for (const side of [-1,1]){
        p.box(x+side*.166,h+.019,z,.327,.035,.443,tint);
        p.box(x+side*.165,h+.052,z,.31,.033,.407,paper);
        for(let i=0;i<4;i++)p.box(x+side*.165,h+.072,z-.084+i*.049,
          i===3?.129:.209,.006,.012,side===1?ink:steel);
      }
      p.box(x+.054,h+.08,z-.14,.041,.009,.268,gold);
      p.round(4.67,h+.118,z-.12,.19,.235,teal);
      for(let i=0;i<3;i++)p.round(4.61+.055*i,h+.301-i*.035,z-.13,.033,.222,[ink,tint,gold][i]);
      book(4.65,h,z+.193,person.hobby==='school'?teal:ink);
      break;
    }
    case 'airport': case 'lookout': case 'wheel': {
      p.detail(x,h+.195,z,.538,.345,.237,ink);
      p.box(x,h+.348,z,.521,.043,.232,steel,'metal');
      p.detail(x,h+.389,z,.201,.106,.129,ink);
      p.round(x-.175,h+.391,z,.085,.051,tint);
      for(const [i,diameter] of [.271,.24,.205,.163,.105].entries())
        p.round(x,h+.19,z+.124+.038*i,diameter,.052,[steel,ink,steel,ink,teal][i],'metal',Math.PI/2);
      book(4.675,h,z,tint);
      book(4.645,h+.09,z-.038,teal);
      p.box(4.67,h+.191,z,.214,.018,.245,paper);
      p.box(4.67,h+.203,z-.019,.185,.008,.17,person.hobby==='lookout'?teal:'#72b7d1');
      break;
    }
    case 'market': case 'park': case 'village-store': case 'village-garden': {
      // Two terracotta pots and a tray of hand-grown seedlings.
      for(const [i,colour] of ['#c2714d',tint].entries()){
        const u=x-.12+i*.395;
        p.round(u,h+.132,z,.331,.262,colour,'stone');
        p.round(u,h+.244,z,.369,.06,paper,'stone');
        p.round(u,h+.278,z,.31,.034,'#674936');
        for(let j=0;j<5;j++){
          const a=j*Math.PI*2/5;
          p.leaf(u+.083*Math.sin(a),h+.38+i*.06,z+.083*Math.cos(a),.115,.118,.296,
            ['#559960','#7fa544','#4b8254'][j%3],a,.56);
        }
        p.soft(u,h+.5+i*.06,z,.11,.128,.111,i?gold:paper);
      }
      if(person.hobby==='village-store'){
        for(const dz of [-.142,.142]){
          p.round(4.805,h+.077,z+dz,.199,.154,paper,'stone');
          p.round(4.805,h+.155,z+dz,.161,.005,'#ac6c30');
        }
      }else if(person.hobby==='village-garden'){
        p.round(4.781,h+.117,z,.247,.234,tint);
        p.round(4.781,h+.264,z,.089,.077,ink);
        p.box(4.781,h+.31,z,.201,.038,.057,teal);
      }else flask(4.77,person.hobby==='market'?gold:teal);
      break;
    }
    case 'hospital': case 'fire': case 'village-workshop': {
      p.detail(x,h+.165,z,.594,.32,.353,person.hobby==='fire'?'#c55342':tint);
      p.box(x,h+.225,z,.606,.043,.361,ink);
      p.box(x,h+.397,z,.269,.041,.06,ink);
      for(const side of [-1,1]){
        p.box(x+side*.118,h+.36,z,.041,.114,.06,ink);
        p.box(x+side*.199,h+.216,z+.187,.056,.102,.025,gold,'metal');
      }
      if(person.hobby!=='village-workshop')for(const w of [.052,.164])
        p.box(x,h+.129,z+.184,w,.216-w,.012,paper);
      if(person.hobby==='village-workshop'){
        p.detail(4.772,h+.035,z,.298,.07,.244,steel,'metal');
        p.round(4.772,h+.259,z,.087,.412,gold);
        p.round(4.772,h+.477,z,.044,.103,steel,'metal');
        p.detail(4.772,h+.532,z,.216,.054,.071,ink);
      }else flask(4.714,person.hobby==='hospital'?teal:steel);
      break;
    }
    default: {
      // Strapped kit bag and its towel for swimming, rowing or practice.
      const fabric=person.interest==='游泳'?teal:person.hobby==='court'?'#cc6846':ink;
      p.soft(x,h+.215,z,.596,.423,.386,fabric);
      for (const side of [-1,1]){
        p.soft(x+side*.245,h+.177,z,.199,.313,.329,tint);
        p.soft(x+side*.13,h+.232,z,.051,.452,.39,paper);
      }
      p.soft(x,h+.442,z,.3,.055,.094,paper);
      p.soft(x,h+.176,z+.192,.297,.164,.054,steel);
      if(person.interest==='游泳'){
        for(const dx of [-.081,.081])p.round(x+dx,h+.19,z+.237,.112,.034,teal,'metal',Math.PI/2);
        p.box(x,h+.19,z+.221,.063,.026,.034,paper);
      }
      for(let i=0;i<3;i++)p.soft(4.731,h+.056+.11*i,z,.358,.112,.411,i===1?tint:paper);
    }
  }
}

// Only witnessed trips leave a miniature on the bookcase. No inferred
// holidays and no new storage. The diary already validates local records.
export function travelMiniatures(p,events){
  const sites=new Set(events.filter(e=>e.kind==='excursion').map(e=>e.site));
  const h=1.3415,z=-.822;
  if(sites.has('qixing')){
    p.round(2.477,h+.04,z,.349,.08,ink);
    p.round(2.477,h+.253,z,.245,.397,gold);
    for(let i=0;i<5;i++)p.round(2.477,h+.118+i*.063,z,.272+.058*Math.sin(i*.785),.054,'#cf5138');
    p.round(2.477,h+.463,z,.172,.049,ink);
  }
  if(sites.has('tashan')){
    p.round(2.962,h+.041,z,.349,.082,steel);
    for(const [i,x] of [2.893,3.019].entries()){
      p.round(x,h+.168,z,.046,.19,'#784f36');
      for(let j=0;j<3;j++)p.leaf(x,h+.222+.103*j+i*.049,z,.223-j*.05,.215,.23-j*.05,
        i?'#699553':'#306956',0,0);
    }
  }
}

export function petCorner(p,kind,tint,wood){
  if(!kind)return;
  // Rear bolsters leave the entire approach and the curled sleeping pose clear.
  p.soft(-4.12,.241,2.48,1.037,.297,.169,tint);
  if(kind!=='cat'){
    p.soft(-4.12,.181,2.225,.834,.089,.284,paper);
    return;
  }
  // A sisal post, two offset perches and a suspended felt ball; the post
  // stays outside the bowl and the cat's short walk from its cushion.
  p.detail(-4.754,.074,.985,.579,.134,.372,wood,'timber');
  p.round(-4.784,.76,.969,.148,1.267,'#ceb383');
  for(let i=0;i<8;i++)p.round(-4.784,.171+i*.059,.969,.157,.022,'#a28558');
  p.detail(-4.622,.745,.943,.593,.082,.571,wood,'timber');
  p.soft(-4.603,.825,.893,.591,.089,.558,paper);
  p.detail(-4.716,1.355,.852,.642,.083,.609,wood,'timber');
  p.soft(-4.716,1.43,.852,.622,.102,.59,tint);
  for(const side of [-1,1])p.soft(-4.716+side*.279,1.512,.852,.086,.137,.578,tint);
  p.round(-4.472,1.154,.641,.019,.335,paper);
  p.soft(-4.472,1.006,.641,.146,.158,.146,gold);
}
