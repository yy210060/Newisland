import {BoxGeometry,Color,InstancedMesh,Matrix4,MathUtils,MeshBasicMaterial,Sphere,Vector3} from 'three';
import {shuttleTimes} from './travel-schedule.js';

const {board,shop,leaveShop,airport}=shuttleTimes;
// Keep the scheduled stops unchanged. Board just before the doors begin to
// close, and do not show a passenger outside before the step is extended.
export const shuttleCrossing = {
  board: board-.72, shop: shop+.72, leaveShop: leaveShop-.72, airport: airport+.72
};
export function shuttleOpening(time){
  // Close before the turnaround in the shop layover and before moving.
  const margin=Math.max(Math.min(time-(board-5),board-time),Math.min(time-shop,shop+6-time),
    Math.min(time-(leaveShop-4),leaveShop-time),Math.min(time-airport,airport+6-time));
  return MathUtils.smoothstep(margin,.02,.54);
}

// The uploaded bus is a single painted shell. A recessed glazed pocket,
// a sliding leaf, the folding footboard and lights share one small batch.
export function shuttleDoors(bus) {
  const batch=new InstancedMesh(new BoxGeometry(),new MeshBasicMaterial({toneMapped:false}),10);
  batch.name='naha-shuttle-entrance';
  batch.userData.transport='shuttle';
  batch.boundingSphere=new Sphere(new Vector3(0,.25,0),1.14);
  bus.add(batch);
  const m=new Matrix4();
  function part(i,x,y,z,w,h,d,paint){
    batch.setMatrixAt(i,m.makeScale(w,h,d).setPosition(x,y,z));
    if(paint)batch.setColorAt(i,new Color(paint));
  }
  part(0,.248,.312,.74,.012,.416,.262,'#17282e');
  part(1,.255,.312,.74,.014,.393,.239,'#b5c6c8');
  part(2,.263,.373,.74,.01,.221,.209,'#24415a');
  part(3,.264,.178,.74,.011,.033,.236,'#298fa0');
  part(4,.25,.103,.74,.003,.028,.254,'#edd47d');
  part(5,.25,.531,.74,.016,.022,.254);
  for(const [i,x] of [-.155,.155].entries()) {
    part(6+i,x,.181,.994,.097,.046,.026);
    part(8+i,x,.207,-1.005,.057,.091,.024);
  }
  const bright=new Color('#fff2be'),idle=new Color('#adbfba'),stop=new Color('#ff523e'),tail=new Color('#972128');
  const amber=new Color('#ffbf38'),open=new Color('#5be7c6');
  let last,lastMode;
  return (time,reduced,night)=>{
    const fraction=shuttleOpening(time);
    const slide=reduced?Number(fraction>=.5):fraction;
    if(slide!==last) {
      const z=.74-.26*slide;
      part(1,.255,.312,z,.014,.393,.239);
      part(2,.263,.373,z,.01,.221,.209);
      part(3,.264,.178,z,.011,.033,.236);
      part(4,.25+.088*slide,.103,.74,.003+.176*slide,.028,.254);
      batch.instanceMatrix.needsUpdate=true;
      last=slide;
    }
    const braking=time>=shop-3 && time<shop+6 || time>=airport-3 && time<airport+6;
    const door=slide===1?2:slide>0?1:0;
    const mode=door+3*braking+6*night;
    if(lastMode===mode)return;
    batch.setColorAt(5,door===2?open:door?amber:idle);
    for(let i=0;i<2;i++){
      batch.setColorAt(6+i,night?bright:idle);
      batch.setColorAt(8+i,braking?stop:tail);
    }
    batch.instanceColor.needsUpdate=true;
    lastMode=mode;
  };
}
