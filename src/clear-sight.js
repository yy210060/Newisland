import {Vector3,Vector4} from 'three';

// The map uses an orthographic lens. Open only pixels in front of the
// subject, keeping the road and every building behind them fully visible.
// Stable screen-door coverage avoids depth-sorting translucent city blocks.
const opening = `
  if (sight.w > 0.0 && gl_FragCoord.z < sight.z) {
    vec2 delta = (gl_FragCoord.xy - sight.xy) / sight.w;
    float d2 = dot(delta,delta);
    if(d2 < 1.0){
      float grain = fract(52.982 * fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.005837))));
      if(grain >= smoothstep(.22,1.0,d2))discard;
    }
  }
  #include <opaque_fragment>
`;
const hooked=new WeakMap();
export function clearSight(group){
  const sight={value:new Vector4(0,0,0,0)},center=new Vector3();
  function hook(material){
    if(!material || material.isShaderMaterial)return;
    const existing=hooked.get(material);
    if(existing){existing.value=sight.value;return;}
    hooked.set(material,sight);
    const compile=material.onBeforeCompile, key=material.customProgramCacheKey();
    material.customProgramCacheKey=()=>key+'-street-view-1';
    material.onBeforeCompile=function(shader,renderer){
      compile.call(this,shader,renderer);
      shader.uniforms.sight=sight;
      shader.fragmentShader='uniform vec4 sight;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',opening);
    };
    material.needsUpdate=true;
  }
  group.traverse(node=>{
    if(node.isMesh)Array.isArray(node.material)?node.material.forEach(hook):hook(node.material);
  });
  return (point,camera,canvas)=>{
    const v=sight.value;
    if(!point){v.w=0;return v;}
    camera.updateMatrixWorld();
    center.copy(point);
    center.y+=.55;
    center.project(camera);
    const {width,height}=canvas;
    const pixels=height*camera.zoom/(camera.top-camera.bottom);
    return v.set((center.x+1)*width*.5,(center.y+1)*height*.5,
      (center.z+1)*.5-.08/(camera.far-camera.near),Math.max(18,1.65*pixels));
  };
}

// Dead band at edge-on angles prevents flickering during slow camera turns.
// The front sill is already cut low and holds the room's doorway.
export function turnRoom(walls,dx,dz){
  const tolerance=Math.hypot(dx,dz)*.035;
  for(const {x,z,group} of walls){
    const dot=x*dx+z*dz;
    if(group.name==='cutaway-front')group.visible=true;
    else if(Math.abs(dot)>tolerance)group.visible=dot<0;
  }
}
