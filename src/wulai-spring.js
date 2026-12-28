// North of the aerial tramway, the station's open side leads to a suspended
// timber footbridge. Both abutments meet the existing mountain tram platform.
const left=-3.84, right=5.52, crossingZ=-1.98;
const span=right-left;
const copper='#b85233',beamRed='#8a4233', pine='#31514d', brass='#e0a354';
export const bath={x:6.315,y:8.708,z:.035};

export function springBridge(k,{box,beam,station,clear,support,platform,fence}){
  const plank=(x,y,z,w,h,d,c,finish='timber')=>box(k,x,y,z,w,h,d,c,finish);
  const board=(u,offset=0)=>[left+span*u,station-.78*u*(1-u)+offset,crossingZ];
  const tiers=40;
  for(let i=0;i<tiers;i++){
    const [x,y,z]=board((i+.5)/tiers,-.056);
    plank(x,y,z,span/tiers-.005,.112,1.02,i%3?'#b97a49':'#cc9358');
  }
  clear((left+right)/2,crossingZ,span+.48,1.91);
  for(const s of [-1,1]){
    const z=crossingZ+s*.493;
    const edge=(u,h)=>{const [x,y]=board(u,h);return [x,y,z]};
    const wire=u=>[left+span*u,station+1.965-5.44*u*(1-u),z];
    for(let i=0;i<20;i++){
      const a=i/20,b=(i+1)/20;
      beam(wire(a),wire(b),.043,pine);
      beam(edge(a,.537),edge(b,.537),.058,'#e0ad77');
      beam(edge(a,.236),edge(b,.236),.021,pine);
      beam(edge(a,-.128),edge(b,-.128),.087,beamRed,.135);
      if(i===0)continue;
      beam(edge(a,-.16),wire(a),.031,pine);
      if(i%4===2)k.lamp(left+span*a,edge(a,.46)[1],z,.061,.078,.061,'#ffdd88');
    }
    for(const x of [left,right]){
      const h=station+2.01;
      plank(x,station+.929,z,.151,2.258,.154,copper);
      plank(x,station+.072,z,.206,.253,.216,beamRed);
      plank(x,h,z,.209,.093,.221,brass,'metal');
      k.lamp(x,h-.205,z,.172,.166,.179,'#ffca70');
      beam([x,station+1.38,z],[x,station+1.814,z-s*.281],.057,beamRed);
    }
  }
  for(const x of [left,right]){
    plank(x,station+1.858,crossingZ,.212,.129,1.351,beamRed);
    plank(x,station+1.943,crossingZ,.213,.05,1.426,copper);
  }

  // Stilted timber rooms, deep eaves and river-facing screens. The hot
  // spring is set apart on the south terrace, away from the bridge axis.
  const floor=station;
  platform(right,8.04,-3.29,.76,floor);
  fence(5.57,-3.23,5.57,-2.58,floor,1);
  fence(5.57,-1.39,5.57,.707,floor,3);
  fence(5.57,.707,7.99,.707,floor,3);
  fence(7.99,.707,7.99,-.77,floor,2);
  for(const z of [-3.19,.654]){
    support(6.71,z,floor-.203,.168);
    beam([5.65,floor-2.49,z],[6.70,floor-.24,z],.099,beamRed);
    beam([5.65,floor-.24,z],[6.70,floor-1.49,z],.099,beamRed);
  }
  for(const s of [-1,1])beam([5.65,floor-2.69,-1.26+s*1.902],[5.65,floor-.28,-1.26-s*1.902],.112,beamRed);
  plank(7.25,floor+.82,-1.98,1.435,1.632,2.43,'#a86a41');
  for(let i=0;i<4;i++){
    const z=-2.865+i*.588;
    plank(6.515,floor+.776,z,.07,1.421,.511,'#f7d397');
    k.lamp(6.474,floor+.776,z,.022,1.356,.466,'#ffd290');
    for(let j=0;j<3;j++)plank(6.451,floor+.383+j*.405,z,.039,.033,.514,beamRed);
    plank(6.446,floor+.749,z,.048,1.424,.032,pine);
    plank(6.458,floor+.166,z,.038,.234,.514,beamRed);
  }
  for(const s of [-1,1]){
    const z=-1.98+s*1.215;
    plank(7.25,floor+.95,z,.973,.617,.062,pine,'glass');
    k.lamp(7.25,floor+.95,z+s*.038,.907,.545,.021,'#ffd08c');
    for(const u of [-.33,-.11,.11,.33])plank(7.25+u,floor+.957,z+s*.053,.031,.646,.04,beamRed);
    plank(7.25,floor+.611,z+s*.045,1.128,.076,.145,brass);
    plank(5.976,floor+.814,z,.096,1.666,.097,beamRed);
    plank(5.976,floor+1.42,z,.187,.104,.183,brass);
    k.lamp(5.976,floor+1.267,z,.133,.217,.132,'#ffbf6b');
  }
  const roofX=6.971;
  k.part('roof',roofX,floor+1.887,-1.98,2.56,.721,2.988,'#334c4c',0,0,'roof');
  for(const s of [-1,1]){
    const eave=roofX+1.23*s;
    plank(eave,floor+1.561,-1.98,.106,.071,3.054,copper);
    for(let j=0;j<=10;j++)
      beam([roofX,floor+2.232,-3.44+j*.292],[eave,floor+1.612,-3.44+j*.292],.042,'#587470');
  }
  plank(roofX,floor+2.233,-1.98,.106,.142,3.147,pine);
  for(const s of [-1,1]){
    plank(bath.x,floor+.126,bath.z+s*.426,1.22,.252,.128,'#716956','stone');
    plank(bath.x+s*.546,floor+.126,bath.z,.125,.252,.722,'#917b5d','stone');
    plank(bath.x,floor+.261,bath.z+s*.426,1.228,.045,.142,'#e0a764');
  }
  plank(bath.x,bath.y-.031,bath.z,.968,.062,.725,'#68bab2','glass');
  for(let i=0;i<7;i++)plank(7.804,floor+.456,-.49+.169*i,.062,.914,.102,i%2?copper:beamRed);
  plank(7.471,floor+.198,-.062,.431,.39,1.04,'#9a7a58');
  for(let i=0;i<5;i++)plank(7.30+.082*i,floor+.419,-.062,.078,.051,1.15,'#e0aa76');
}
