// Keep stop badges and times on the same clocks as the actual vehicles.
// A shuttle between excursions is idle, unlike the always-running B1.
import {english,t} from './language.js';
import {westDepartures,westNames} from './west-bay-service.js';
import {shuttleTimes} from './travel-schedule.js';
import {busStops} from './okinawa.js';

// Keep the first image in the overview. As soon as a panel is large
// enough to read, refresh from the live clock (also after camera jumps).
export function legibleBoard(renderer,camera,height){
  return !camera?.isOrthographicCamera ||
    height*camera.projectionMatrix.elements[5]*renderer.domElement.height/2>=6;
}

export function westBoard(stop,seconds) {
  const {terminal,boarding,eta,wait}=westDepartures(seconds).find(row=>row.stop===stop);
  return {destination:westNames[terminal],phase:boarding?'depart':'arrive',seconds:boarding?wait:eta};
}

export function shuttleBoard(stop,time){
  const {board,shop,leaveShop,airport}=shuttleTimes;
  const destination=busStops[1-stop][2];
  const arrival=stop?shop:airport;
  const departure=stop?leaveShop:board;
  if(time!=null){
    if(time>=arrival && time<arrival+6)return {phase:'alight'};
    if(stop && time<shop)return {phase:'arrive',seconds:Math.ceil(shop-time)};
    if(time<departure)return {destination,phase:'depart',seconds:Math.ceil(departure-time)};
    if(!stop && time<airport)return {phase:'arrive',seconds:Math.ceil(airport-time)};
  }
  return {destination,phase:'idle'};
}

// Locally available wayfinding faces. A little more spacing between the
// square Chinese glyphs, tighter Roman titles and fixed-pitch LED clocks.
// Avoid downloading web fonts while a station is outside the viewport.
export function transitType(ctx,size,tracking=0,clock=false){
  const family=clock?'"DIN Alternate","Menlo","Consolas",monospace':
    '"Avenir Next Condensed","Arial Narrow","PingFang TC","Noto Sans CJK TC","Microsoft JhengHei",sans-serif';
  ctx.font='700 '+size+'px '+family;
  ctx.letterSpacing=tracking+'px';
}

// Draw the swept B and its speed lines once per route. The cut-out in
// each bowl uses the even-odd rule. The same cast badge fits both sizes.
const badges=new Map();
export function routePlate(ctx,route,top,width,height){
  const ink='#0b2736';
  ctx.fillStyle=route==='B2'?'#7ce2c7':'#ffca55';
  ctx.fillRect(0,top,width,height);
  ctx.fillStyle='#fff1b7';
  ctx.fillRect(0,top,width,2);
  ctx.fillStyle=ink;
  if(typeof Path2D==='undefined'){
    ctx.textAlign='center';
    transitType(ctx,height*.75);
    ctx.fillText(route,width/2,top+height*.52,width*.9);
    return;
  }
  if(!badges.has(route)){
    const mark='M4 22h13l-1 5H3Z M2 31h13l-1 5H1Z M0 40h13l-1 5H0Z '+
      'M15 54 23 12H43Q57 12 54 24Q53 30 47 32Q54 35 52 42Q50 54 36 54Z '+
      'M30 29H39Q43 29 44 24Q45 20 40 20H32Z M27 46H36Q41 46 42 41Q43 37 38 37H29Z ';
    const number=route==='B1'?'M58 21 73 12H82L74 54H63L69 25L59 31Z':
      'M59 24Q63 11 78 11Q95 11 91 25Q90 32 80 38L69 45H88L86 54H53L55 45L76 31Q82 27 81 23Q80 19 75 20Q71 20 69 26Z';
    badges.set(route,new Path2D(mark+number));
  }
  ctx.save();
  ctx.translate(0,top);
  ctx.scale(width/100,height/66);
  ctx.fill(badges.get(route),'evenodd');
  ctx.restore();
}

// One row occupies 512 × 128 atlas pixels. Keep the stop's full name above
// the live destination, with a stable, high-contrast time at the right.
export function drawBusBoard(ctx,top,route,name,{phase,destination,seconds}) {
  const amber='#ffcb56',mint='#86f5da',navy='#0c2636',cream='#fff9eb';
  ctx.fillStyle=navy;
  ctx.fillRect(0,top,512,128);
  ctx.fillStyle='#1c4554';
  ctx.fillRect(0,top,512,65);
  ctx.fillStyle='#5a7781';
  ctx.fillRect(0,top+65,512,2);
  ctx.textBaseline='middle';
  routePlate(ctx,route,top,98,65);
  ctx.textAlign='center';
  ctx.fillStyle=cream;
  transitType(ctx,english?34:43,english?.4:4);
  ctx.fillText(t(name),304,top+34,385);
  ctx.textAlign='left';
  ctx.fillStyle=phase==='depart'?amber:mint;
  transitType(ctx,english?30:35,english?.3:2);
  if(phase==='alight'||phase==='idle'){
    const idle=english?'Out of service':'待命中';
    const alight=english?'Arrived · Alight here':'已到站　請下車';
    ctx.fillText(phase==='alight'?alight:idle,15,top+98,480);
    return;
  }
  const arrival=english?'Arrives in':'到站倒數';
  const departure=english?'To ':'往 ';
  ctx.fillText(phase==='arrive'?arrival:departure+t(destination),15,top+98,328);
  const mins=String(Math.floor(seconds/60)).padStart(2,'0');
  const secs=String(seconds%60).padStart(2,'0');
  ctx.fillStyle='#061b27';
  ctx.fillRect(353,top+71,155,52);
  ctx.fillStyle=cream;
  ctx.textAlign='right';
  transitType(ctx,44,1,true);
  ctx.fillText(mins+':'+secs,498,top+98,143);
}
