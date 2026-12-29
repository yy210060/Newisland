import {MathUtils,Vector3} from 'three';
import {groundById} from './islands.js';
import {scenicViews} from './scenic-views.js';
import {placesById} from './places.js';
import {towerCenter,towerTop} from './tower-layout.js';
import {railFrame} from './rail-geometry.js';

export const scenes=[
  {title:'晨曦中的東吳人權學程',en:'Dawn at Soochow',time:'dawn',duration:7,scale:3.2},
  {title:'人權海岸線',en:'Human Rights Coastal Line',time:'noon',duration:7,scale:3.6},
  {title:'兒童權利島的街角',en:'Children’s Rights Island',time:'noon',duration:6,scale:4.2},
  {title:'台北 101',en:'Taipei 101',time:'noon',duration:6,scale:3.2},
  {title:'海風摩天輪',en:'Sea Breeze Ferris Wheel',time:'noon',duration:6,scale:3.8},
  {title:'九份茶樓',en:'Jiufen Tea House',time:'noon',duration:6,scale:4.2},
  {title:'阿里山森林鐵路',en:'Alishan Forest Railway',time:'noon',duration:6,scale:4.2},
  {title:'人權海灘的夕照',en:'Sunset at Human Rights Beach',time:'dusk',duration:7,scale:3.2},
  {title:'群島夜色',en:'The Islands by Night',time:'night',duration:9,scale:1}
];

const campus=groundById.get('soochow'),street=groundById.get('children');
const beach=groundById.get('beach-island');
const wheel=placesById.get('wheel'),park=groundById.get(wheel.island);
const tower=placesById.get('tower'),mall=groundById.get(tower.island);
const [tx,tz]=towerCenter(...tower.local,tower.size[1]);
const forward=new Vector3(),outside=new Vector3(),up=new Vector3(0,1,0);

// Camera on the seaward side. Flatten the track tangent on the approach to
// the raised shipping channel so the horizon never banks with the front car.
function coastalShot(train,t,portrait,ratio,eye,focus){
  if(train){
    train.updateWorldMatrix(true,false);
    focus.setFromMatrixPosition(train.matrixWorld);
    forward.set(0,0,1).transformDirection(train.matrixWorld);
  }else{
    const rail=railFrame(.025+.044*t);
    focus.copy(rail.position);
    forward.copy(rail.forward);
  }
  forward.setY(0).normalize();
  outside.crossVectors(up,forward);
  const behind=1.54-1.02*portrait;
  focus.y+=.56;
  focus.addScaledVector(forward,-behind);
  const yaw=.73-.36*t;
  const reach=(7.5-1.31*t)*Math.max(1,.62/ratio);
  eye.copy(focus).addScaledVector(forward,reach*Math.sin(yaw))
    .addScaledVector(outside,reach*Math.cos(yaw));
  const rise=reach*(.36+.17*t);
  eye.y+=rise;
  // Keep the near plane just outside the cabin hull, even when the
  // platform canopy or a passing bridge crosses the camera path.
  const distance=Math.hypot(reach,rise);
  const support=reach*((behind+1.26)*Math.sin(yaw)+.46*Math.cos(yaw))+.6*rise;
  return distance-support/distance-.21;
}

// Absolute progress lets a paused frame, a seek or a resize recover the
// same shot. All dolly motion is local to one scene, never between islands.
export function showcaseShot(index,progress,aspect,train,view,focus,sky){
  const ratio=Number.isFinite(aspect)&&aspect>0?aspect:1;
  const portrait=1-MathUtils.smoothstep(ratio,.47,1.52);
  const t=MathUtils.smoothstep(progress,0,1),s=t*2-1;
  const eye=view.position;
  let fov,near=.11;
  if(index===0){
    // Approach through open water south of campus, between the two bridges.
    eye.set(campus.x-4.4+6.3*t,2.21+3.93*t,campus.z+26-13.25*t+1.74*portrait);
    // As the camera rises, lower the aim through the arch to the entrance
    // steps. A constant upper-floor target crosses the curved lintel.
    focus.set(campus.x+.94-1.04*t,3.83-1.10*t,campus.z+1.88);
    fov=42+5*t+24*portrait;
  }else if(index===1){
    near=coastalShot(train,t,portrait,ratio,eye,focus);
    fov=42+19*portrait;
  }else if(index===2){
    eye.set(street.x+3.86-3.27*t,4.95-.54*t,street.z+8.74-.42*t+portrait);
    focus.set(street.x+1.39+.53*t,3.13+.25*t,street.z+.37);
    fov=49+22*portrait;
  }else if(index===3){
    // Travel past the glass face while rising from the podium to the spire.
    const arc=.72-1.14*t,radius=(26.5-2.1*t)*Math.max(1,.39/ratio);
    focus.set(mall.x+tx,towerTop*.54+.56*s,mall.z+tz);
    eye.set(focus.x+radius*Math.sin(arc),6.63+12.75*t,focus.z+radius*Math.cos(arc));
    fov=55+2*portrait;
  }else if(index===4){
    // The wheel turns in the XY plane. Frame the perimeter, not just the hub.
    fov=47+20*portrait;
    const radius=Math.max(8.19,3.61/(ratio*Math.tan(fov*Math.PI/360)));
    const arc=.45*s;
    focus.set(park.x+wheel.local[0],4.39,park.z+wheel.local[1]);
    eye.set(focus.x+radius*Math.sin(arc),6.86-3.04*t+2.88*portrait,focus.z+radius*Math.cos(arc));
  }else if(index===5||index===6){
    const tea=index===5;
    const site=scenicViews.get(tea?'qixing':'tashan');
    const {x,z}=site.island;
    const [ex,ey,ez]=site.eye,[cx,cy,cz]=site.target;
    const slide=tea?s:-s;
    eye.set(x+ex+slide*(tea?1.56:3.27),ey+.77*slide+.68*portrait,
      z+ez+(1-t)*(tea?1.7:2.47)+1.2*portrait);
    focus.set(x+cx+.39*slide,cy,z+cz);
    fov=site.fov+18*portrait;
  }else if(index===7){
    // The sky is centred on frameFocus. Stay east of the sand and follow
    // the seasonal sunset bearing, leaving room for the disc above the water.
    const bearing=sky?.x<-.52?Math.atan2(sky.z,-sky.x):0;
    const arc=bearing-(.21-.22*t)*(1-.43*portrait);
    const radius=18.6-4.8*t+2.5*portrait;
    eye.set(beach.x+radius*Math.cos(arc),5.53-1.35*t,beach.z-radius*Math.sin(arc));
    focus.set(beach.x,2.05,beach.z);
    fov=44+22*portrait;
  }else{
    // The final horizontal and vertical extents include all four ridges.
    // An exponential pullback keeps apparent speed even in narrow portrait.
    fov=50+26*portrait;
    const span=Math.max(123,165/ratio);
    const far=span/Math.tan(fov*Math.PI/360)+39;
    const distance=37*Math.pow(far/37,t);
    const azimuth=-.29+.32*t,angle=.48+.65*t;
    focus.set(0,4-2*t,7+9*t);
    const reach=distance*Math.cos(angle);
    eye.set(focus.x+Math.sin(azimuth)*reach,focus.y+distance*Math.sin(angle),
      focus.z+Math.cos(azimuth)*reach);
    near=.58;
  }
  if(view.aspect!==ratio||view.fov!==fov||view.near!==near||view.far!==950||view.zoom!==1){
    view.aspect=ratio;
    view.fov=fov;
    view.near=near;
    view.far=950;
    view.zoom=1;
    view.updateProjectionMatrix();
  }
  view.up.copy(up);
  view.lookAt(focus);
  view.updateMatrixWorld();
}
