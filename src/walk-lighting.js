import {Color,MathUtils,Vector3} from 'three';
import {windowHorizon,windowZenith} from './atmosphere.js';
import {districtLamp} from './district-light.js';
import {buildingAccess} from './places.js';

const sunset=new Color('#ffab72'),skyTint=new Color('#c78a9f');
const neutral=new Color('#fff1da');
const saturate=x=>MathUtils.clamp(x,0,1);

// Only the walk lens needs eye adaptation. Borrow the active room's existing
// ceiling light and the wet street shader's sky colours for this draw, including
// captures. Do not change the light count, drainage clock, or render passes.
export function createWalkLighting(rooms,hall){
  const sky=new Color(),ground=new Color(),horizon=new Color(),zenith=new Color();
  const tint=new Color(),position=new Vector3(),previous=new Vector3();
  let renderer,hemi,exposure,fill,cover;
  let room,bulb,offset,depth,width,lamp,intensity,range;

  function fit(source,place){
    room=source;
    bulb=room?.children.find(child=>child.isPointLight&&child.userData.nightLight);
    if(!bulb)return;
    [width,depth]=room.userData.size;
    offset=place?buildingAccess(place).door[0]-place.local[0]:0;
  }

  function begin(output,hemisphere,air,wetness,walker,dt,still){
    const {feet,area}=walker;
    const campus=hall.hall?.visible?hall.hall.children.find(n=>n.userData.floorHeight!=null):null;
    const shell=rooms.shell??campus;
    if(shell!==room)fit(shell,rooms.place);
    const shade=saturate(Math.max(rooms.tight(feet),hall.indoors?.(feet)??0));
    // The same doorway blend drives third-person clearance. Smooth only the
    // exposure response; teleports and reduced motion take effect immediately.
    if(still || cover==null || previous.distanceToSquared(feet)>16)cover=shade;
    else cover=MathUtils.damp(cover,shade,shade>cover?4:6,dt);
    previous.copy(feet);

    const dark=air.dark,evening=air.morning?0:air.warmth;
    const wet=saturate(wetness)*(1-cover);
    const warmth=evening*(1-cover);
    const local=districtLamp(area);
    renderer=output;hemi=hemisphere;
    exposure=renderer.toneMappingExposure;
    fill=hemi.intensity;
    sky.copy(hemi.color);ground.copy(hemi.groundColor);
    horizon.copy(windowHorizon.value);zenith.copy(windowZenith.value);
    // Keep the change under a fifth of a photographic stop and leave
    // headroom for the lamps already reflected in puddles.
    const ev=cover*(.16-.08*dark)+.026*dark-.073*warmth-.064*wet;
    renderer.toneMappingExposure=exposure*2**ev;
    hemi.intensity=fill*(1+.062*cover);
    hemi.color.lerp(sunset,.065*warmth).lerp(local,.11*cover);
    hemi.groundColor.lerp(sunset,.115*warmth).lerp(local,.14*cover);
    // The street shader already masks puddles and reflects real view rays.
    // Tint only their sky contribution; don't add a second specular surface.
    windowHorizon.value.lerp(sunset,.16*wet*evening);
    windowZenith.value.lerp(skyTint,.085*wet*evening);

    if(bulb?.visible){
      lamp=bulb;
      position.copy(lamp.position);tint.copy(lamp.color);
      intensity=lamp.intensity;range=lamp.distance;
      // The cutaway lamp originally sits above a walkable room's ceiling.
      // Keep the fixture fixed on the shopfront side of the real door bay.
      lamp.position.set(offset*.66,room.userData.floorHeight+1.68,depth*.31);
      lamp.color.copy(local).lerp(neutral,.27);
      lamp.distance=Math.min(6.7,3.2+.5*depth);
      lamp.intensity=Math.min(intensity,2.25+.27*Math.sqrt(width*depth))*(1-.13*wet);
    }
  }

  function end(){
    if(!renderer)return;
    renderer.toneMappingExposure=exposure;
    hemi.intensity=fill;
    hemi.color.copy(sky);hemi.groundColor.copy(ground);
    windowHorizon.value.copy(horizon);windowZenith.value.copy(zenith);
    if(lamp){
      lamp.position.copy(position);lamp.color.copy(tint);
      lamp.intensity=intensity;lamp.distance=range;
      lamp=null;
    }
    renderer=hemi=null;
  }
  return {begin,end};
}
