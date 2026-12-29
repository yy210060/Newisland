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

// One row occupies 512 × 128 atlas pixels. Keep the stop's full name above
// the live destination, with a stable, high-contrast time at the right.
export function drawBusBoard(ctx,top,route,name,{phase,destination,seconds}) {
  const amber='#ffcb56',mint='#86f5da',navy='#0c2636',cream='#fff9eb';
  ctx.fillStyle=navy;
  ctx.fillRect(0,top,512,128);
  ctx.fillStyle='#1c4554';
  ctx.fillRect(0,top,512,66);
  ctx.fillStyle=amber;
  ctx.fillRect(0,top,99,66);
  ctx.textBaseline='middle';
  ctx.textAlign='center';
  ctx.fillStyle=navy;
  ctx.font='bold 50px sans-serif';
  ctx.fillText(route,50,top+35);
  ctx.fillStyle=cream;
  ctx.font='bold 43px sans-serif';
  ctx.fillText(t(name),304,top+35,385);
  ctx.textAlign='left';
  ctx.fillStyle=phase==='depart'?amber:mint;
  ctx.font='bold 35px sans-serif';
  if(phase==='alight'||phase==='idle'){
    const idle=english?'Out of service':'待命中';
    const alight=english?'Arrived · Alight here':'已到站　請下車';
    ctx.fillText(phase==='alight'?alight:idle,15,top+98,480);
    return;
  }
  const arrival=english?'Arrives in':'到站倒數';
  const departure=english?'To ':'往 ';
  ctx.fillText(phase==='arrive'?arrival:departure+t(destination),15,top+98,333);
  const mins=String(Math.floor(seconds/60)).padStart(2,'0');
  const secs=String(seconds%60).padStart(2,'0');
  ctx.fillStyle=cream;
  ctx.textAlign='right';
  ctx.font='bold 44px monospace';
  ctx.fillText(mins+':'+secs,498,top+98,143);
}
