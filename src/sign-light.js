// A face, its light on the street and the reflection use the same photometric
// cue. Only the lettering is luminous on backlit signs. Nothing flashes.
import {Color, MathUtils, Vector3, Vector4} from 'three';
import {taipeiHour, venueHours} from './venue-clock.js';

const projector=0, backlit=1, marquee=2, timber=3, display=4;
const lamp=(mode,ink,spill,power,hours,floor=.22)=>
  ({mode,ink:new Color(ink),spill:new Color(spill),power,hours,floor});
const fittings={
  campus: lamp(projector,'#ffdb8a','#ffca7b',4.6,[7,21]),
  school: lamp(projector,'#fff0d2','#ffdda8',3.8,venueHours.school),
  hospital: lamp(backlit,'#8dffe5','#a6eee2',4),
  fire: lamp(backlit,'#ff674b','#ffb396',3.7),
  police: lamp(backlit,'#8acbff','#bbdeff',4),
  airport: lamp(display,'#cceaff','#d1ecff',3.7),
  tower: lamp(backlit,'#fff3c7','#ffe4a4',4.5,venueHours.tower),
  office: lamp(backlit,'#e2f7ff','#d7f0ff',3,[8,20]),
  market: lamp(marquee,'#ffd45e','#ff9773',4.8,venueHours.market),
  housing: lamp(projector,'#ffddac','#ffd294',2.7,[6,22],.48),
  'village-home': lamp(timber,'#ffcc80','#ffb368',2.6,[6,22],.38),
  'village-store': lamp(timber,'#ffd793','#ffb977',3.1,[6,23],.46),
  'souvenir-shop': lamp(timber,'#ffda96','#ffc584',3.1,venueHours['souvenir-shop']),
  tea: lamp(timber,'#ffbf6b','#ff9546',3.8,[8,22]),
  cinema: lamp(marquee,'#ffbd51','#ff9664',4.3,[10,23]),
  brass: lamp(projector,'#ffe0a0','#ffd497',3.4,[8,21]),
  transit: lamp(display,'#d2eeff','#c0e5ff',3),
  quiet: lamp(projector,'#ffedc7','#ffedc7',0),
  enamel: lamp(projector,'#fff3d9','#ffe1a8',1.7)
};

export function signFitting(name,model) {
  if(Object.hasOwn(fittings,model))return fittings[model];
  if(/紀念|檔案/.test(name))return fittings.quiet;
  if(/戲院|ON AIR/.test(name))return fittings.cinema;
  if(/茶|陶|咖啡|飯糰|CAFÉ|BÁNH MÌ|KOPI/.test(name))return fittings.tea;
  if(/市集/.test(name))return fittings.market;
  if(/站$|碼頭|航班|轉乘/.test(name))return fittings.transit;
  if(/報社|書店|學程|服務|Indie books/.test(name))return fittings.brass;
  return fittings.enamel;
}

// The sun sets at a different time each day. The clock only gates full
// service vs. the low-power porch light; it never changes the venue hours.
export function signLevel(fitting,hour,dark,seed=0) {
  const dusk=MathUtils.smoothstep(dark,.12,.70);
  if (!fitting.hours) return dusk;
  const [start,end]=fitting.hours;
  const last=end+.31*seed;
  const open=MathUtils.smoothstep(hour,start-.35,start)*
    (1-MathUtils.smoothstep(hour,last,last+.49));
  return dusk*MathUtils.lerp(fitting.floor,1,open);
}

// Reuse the existing plaque plane, mipmap chain and UVs. No glow sprites
// over the lettering: the type stays sharp at street level and in photos.
export function fitSignLight(mesh,name,model,width=mesh.geometry.parameters.width,faces) {
  const fitting=signFitting(name,model);
  const {material}=mesh;
  const cue=new Vector4(0,0,fitting.mode,0);
  mesh.userData.signLight={name,model,width};
  material.customProgramCacheKey=()=> 'enamel-luminaire-v1';
  material.onBeforeCompile=shader=>{
    shader.uniforms.signInk={value:fitting.ink};
    shader.uniforms.signCue={value:cue};
    shader.fragmentShader='uniform vec3 signInk; uniform vec4 signCue;\n'+
      shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        if(signCue.y>.001){
          vec2 p = vMapUv - .5;
          float ink = smoothstep(.16,.65,dot(diffuseColor.rgb,vec3(.23,.68,.09)));
          float energy = signCue.x;
          float optic = signCue.z;
          // Off-white paper and dark ink in the civic notice bays are
          // front-lit. Do not invert their contrast at night.
          vec3 paint = diffuseColor.rgb * (1.-(.68-.18*ink)*signCue.y);
          if(optic<.5){
            vec2 d = vec2(abs(p.x)-.27,p.y-.42);
            float beam = exp(-dot(d*d,vec2(12.,1.56)));
            paint += energy*diffuseColor.rgb*mix(vec3(1.),signInk,.56)*(.52+.78*beam);
          }else if(optic<1.5){
            paint += energy*(diffuseColor.rgb*.53+signInk*ink*.53);
            paint += energy*signInk*.078*(1.-smoothstep(.34,.51,max(abs(p.x),abs(p.y))));
          }else if(optic<2.5){
            float bulb=1.-smoothstep(.012,.091,abs(abs(p.y)-.404));
            paint += energy*(.73*diffuseColor.rgb+signInk*ink*(.21+.92*bulb));
            paint += energy*vec3(.145,.014,.005)*bulb;
          }else if(optic<3.5){
            float pool=1.-smoothstep(.05,.84,length(p*vec2(1.24,.66)-vec2(0.,.26)));
            paint += energy*diffuseColor.rgb*(vec3(.44)+signInk*(.43+.73*pool));
          }else{
            paint += energy*(diffuseColor.rgb*.76+signInk*ink*.12);
          }
          diffuseColor.rgb=paint;
        }
      `);
  };
  fixtures.set(mesh,{fitting,cue,faces});
  return mesh;
}
const fixtures=new WeakMap();

// As with windowSun, one set of receiver uniforms per active WebGL view.
// No light maps, second geometry on top of the paving or reflection render.
const panel={value:new Vector4()}, axis={value:new Vector4()}, radiance={value:new Vector4()};
function receiver(shader){
  shader.uniforms.shopPanel=panel;
  shader.uniforms.shopAxis=axis;
  shader.uniforms.shopLamp=radiance;
  shader.fragmentShader='uniform vec4 shopPanel,shopAxis,shopLamp;\n'+shader.fragmentShader;
}

// The backward throw stops at the facade behind the hanging board. Wall
// normals reject the roof and the inner face of a wall or glass door.
export function addSignWash(shader){
  receiver(shader);
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    if(shopLamp.w>.001){
      vec3 toWall = cameraPosition - vViewPosition*mat3(viewMatrix) - shopPanel.xyz;
      float depth = dot(toWall.xz,shopAxis.xy);
      if(depth > -shopAxis.z && depth < .34 && abs(toWall.y)<1.34){
        float face = dot(inverseTransformDirection(normal,viewMatrix).xz,shopAxis.xy);
        float edge = abs(dot(toWall.xz,vec2(shopAxis.y,-shopAxis.x)));
        float across = max(0.,edge-shopPanel.w*.69);
        float wallWash = smoothstep(0.,.17,depth+shopAxis.z);
        wallWash *= smoothstep(.02,.54,face)*(1.-smoothstep(.1,.34,depth));
        wallWash *= exp(-across*across*3.9-toWall.y*toWall.y*2.6);
        wallWash *= 1.-smoothstep(.10,.42,toWall.y);
        outgoingLight += shopLamp.rgb*wallWash*(.12+.52*diffuseColor.rgb);
      }
    }
    #include <opaque_fragment>
  `);
}

// Evaluate the image of the sign at the actual height of a wet stretch of
// pavement. Width follows the board; the vertical streak follows view angle.
export function addSignReflections(shader){
  receiver(shader);
  const join='reflectedSky += impact*';
  shader.fragmentShader=shader.fragmentShader.replace(join,`
    if(shopLamp.w>.001 && !quietGround){
      vec3 delta = cameraPosition - vViewPosition*mat3(viewMatrix) - shopPanel.xyz;
      float streetSide = dot(delta.xz,shopAxis.xy);
      if(streetSide>0. && delta.y<0. && dot(delta,delta)<32.){
        vec2 hit = delta.xz - wetRay.xz*delta.y/max(.18,wetRay.y);
        hit += .112*mineralGrain.gb + vec2(.08,-.07)*impact;
        float across = abs(dot(hit,vec2(shopAxis.y,-shopAxis.x)));
        float along = dot(hit,shopAxis.xy);
        float spread = .42 + 1.12*grazing;
        float stripe = 1.-smoothstep(.14,.46,max(0.,across-shopPanel.w*.82));
        stripe *= exp(-along*along/(spread*spread));
        stripe *= 1.-smoothstep(2.8,5.,streetSide);
        stripe *= .52+.48*smoothstep(-.15,.39,mineralGrain.g+.52*cos(hit.y*31.));
        reflectedSky += shopLamp.rgb*stripe*(.52+.98*grazing);
      }
    }
    `+join);
}

function onStage(node) {
  for (let item=node;item;item=item.parent) if (!item.visible) return false;
  return true;
}

// Static district panels are indexed once. A walk adds its detailed room
// directly to landmarks, then removes it on exit. No scene traversal on
// camera movement and no reference to a closed room or its disposed texture.
export function signProjector(roots,spot) {
  const boards=new Set();
  let selected,priorDark,priorMinute;
  function mount(root) {
    root.traverse(mesh=>{
      const light=fixtures.get(mesh);
      if(!light)return;
      const {width,model}=mesh.userData.signLight;
      const extent=mesh.getWorldScale(new Vector3()).x*width*.5;
      const forward=mesh.getWorldDirection(new Vector3()).setY(0).normalize();
      // B1 shares a single atlas mesh among several shelters, and B2
      // carries the same sign on each side of the shelter.
      for(const [x,y,z,side=1] of light.faces??[[0,0,0]]){
        const point=new Vector3(x,y,z).applyMatrix4(mesh.matrixWorld);
        const seed=.5+.5*Math.sin(point.x*1.972+point.z*8.31);
        boards.add({mesh,root,point,forward:forward.clone().multiplyScalar(side),
          seed,extent,fitting:light.fitting,cue:light.cue,
          recess:mesh.userData.walkSign&&model!=='campus' ? .76 : .39});
      }
      priorMinute=undefined;
    });
  }
  for(const group of roots){
    mount(group);
    group.addEventListener('childadded',({child})=>mount(child));
    group.addEventListener('childremoved',({child})=>{
      for(const board of boards) if(board.root===child) boards.delete(board);
    });
  }
  function signs(target,dark,timestamp,close,inside=false){
    const minute=Math.floor(timestamp/60000);
    if (minute!==priorMinute || dark!==priorDark) {
      priorMinute=minute;
      priorDark=dark;
      const hour=taipeiHour(timestamp);
      for(const {cue,fitting,seed} of boards){
        cue.x=signLevel(fitting,hour,dark,seed);
        cue.y=dark;
      }
    }
    radiance.value.w=0;
    if(selected)spot.intensity=0;
    if(!close || inside || dark<.13){ selected=null; return; }
    let best=100,next;
    for(const board of boards){
      if(!board.fitting.power || !board.cue.x)continue;
      const {x,z}=board.point, dx=target.x-x,dz=target.z-z;
      const distance=dx*dx+dz*dz;
      if(distance>=100)continue;
      // Give the actual doorway priority over tiny signs in the forecourt.
      const facing=dx*board.forward.x+dz*board.forward.z;
      const rank=distance*(board.mesh.userData.walkSign ? .51 : 1)+(board.extent<.4 ? 3 : 0)
        -(selected===board ? .52 : 0)+(facing<0 ? 1 : 0);
      if(rank>=best || facing < -1.6 || !onStage(board.mesh))continue;
      best=rank;next=board;
    }
    selected=next;
    if (!selected)return;
    const {fitting,point,forward,extent,cue,recess}=selected;
    const strength=cue.x*(1-MathUtils.smoothstep(best,38,99));
    panel.value.set(point.x,point.y,point.z,extent);
    axis.value.set(forward.x,forward.z,recess,0);
    const tint=fitting.spill;
    radiance.value.set(tint.r,tint.g,tint.b,1).multiplyScalar(strength*fitting.power*.24);
    spot.color.copy(tint);
    spot.position.copy(point).addScaledVector(forward,.22);
    spot.position.y+=.11;
    // Keep the rear edge of the cone at the wall foot, with a broad
    // penumbra on the footpath. Actors receive real Lambert/PBR light.
    const angle=.75+Math.min(.21,extent*.18);
    spot.target.position.copy(spot.position).addScaledVector(forward,Math.tan(angle-.305));
    spot.target.position.y-=1;
    spot.angle=angle;
    spot.distance=2.74+Math.min(.8,extent*.64);
    spot.intensity=fitting.power*strength;
  }
  function project(use,post){
    spot.visible=use;
    if(!use||selected)return;
    // Away from the shops the same fixture is a normal street downlight.
    spot.intensity=post?.intensity??0;
    if(!post)return;
    spot.position.copy(post.position);
    spot.target.position.copy(post.position);spot.target.position.y-=1;
    spot.angle=1.28;
    spot.distance=post.distance;
    spot.color.copy(post.color);
  }
  return {signs,project};
}
