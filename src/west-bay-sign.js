import {fitSignLight} from './sign-light.js';
import {CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace} from 'three';
import {english, t} from './language.js';
import {routePlate,transitType} from './bus-displays.js';
import {stops,bayShift} from './west-bay.js';
import {westDepartures} from './west-bay-service.js';

export function westBaySign(group) {
  if (typeof document === 'undefined') return () => {};
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 180;
  const ctx = canvas.getContext('2d', {alpha:false});
  if (!ctx) return () => {};

  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  const sign = new Mesh(new PlaneGeometry(4.35,1.02),new MeshBasicMaterial({map,toneMapped:false}));
  sign.position.set(-67.95,3.51,30.77).add(bayShift);
  sign.rotation.x = -.18;
  fitSignLight(sign,stops[1].name,'transit');
  sign.name = 'west-bay-departures';
  sign.userData.transport = 'west-bay';
  group.add(sign);

  const navy = '#0c2432', amber = '#ffca54', white = '#fff8e8';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#173e4b';
  ctx.fillRect(0,0,768,90);
  routePlate(ctx,'B1',0,124,88);
  ctx.textAlign = 'left';
  ctx.fillStyle = white;
  transitType(ctx,english?34:56,english?.4:5);
  ctx.fillText(t(stops[1].name),142,46,378);
  ctx.fillStyle = '#72949c';
  ctx.fillRect(530,14,3,61);

  // Changes only on the shared service clock's whole seconds, including
  // the exact departure when the next direction replaces the open call.
  let last,lastWaiting,second=0,waiting=0;
  // Skip text layout and texture uploads if this sign is outside the view.
  sign.onBeforeRender = () => {
    if (second===last && waiting===lastWaiting) return;
    last = second;
    lastWaiting=waiting;
    ctx.fillStyle = '#173e4b';
    ctx.fillRect(535,0,233,90);
    ctx.fillStyle = white;
    transitType(ctx,english?35:40,english?.5:2);
    ctx.fillText(english ? waiting+' waiting' : '候車 '+waiting+' 人',545,47,206);
    const {terminal,boarding,wait:departure,eta}=westDepartures(second).find(call=>call.stop===1);
    const wait=boarding?departure:eta;
    const mm = String(Math.floor(wait/60)).padStart(2,'0');
    const ss = String(wait%60).padStart(2,'0');
    ctx.fillStyle = navy;
    ctx.fillRect(0,90,768,90);
    ctx.fillStyle = '#72949c';
    ctx.fillRect(0,88,768,3);
    ctx.fillStyle = '#061b27';
    ctx.fillRect(574,97,187,76);
    ctx.fillStyle = white;
    transitType(ctx,english?33:49,english?.4:2);
    ctx.fillText((english ? 'To ' : '往 ')+t(stops[terminal].name),16,137,383);
    ctx.fillStyle = boarding ? amber : '#80f4d7';
    transitType(ctx,english?28:35,1);
    ctx.fillText(boarding ? (english ? 'Departs in' : '發車倒數') :
      (english ? 'Arrives in' : '到站倒數'),414,137,148);
    transitType(ctx,54,1,true);
    ctx.fillText(mm+':'+ss,586,137,166);
    map.needsUpdate = true;
  };
  return (seconds,count=0) => { second = Math.floor(seconds); waiting=count; };
}
