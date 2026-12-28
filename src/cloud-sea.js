import { BackSide, Color, CylinderGeometry, Mesh, ShaderMaterial } from 'three';
import { cloudDrift } from './weather-light.js';
import { mineral } from './land-materials.js';

// A distant mountain horizon only for the two outward-looking highland
// viewpoints. Keep the actual archipelago, sky bodies and shoreline intact.
export function cloudSea(){
  const horizon={value:new Color()},light={value:new Color()},direction={value:null};
  const material=new ShaderMaterial({
    uniforms:{mineral,cloudDrift,horizon,light,direction},
    side:BackSide,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 local;
      void main(){
        local=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D mineral;
      uniform vec3 horizon,light,direction;
      uniform vec4 cloudDrift;
      varying vec3 local;
      float ridge(vec2 p){
        return texture2D(mineral,p).r*.09 + texture2D(mineral,p*3.8).r*.037+
          texture2D(mineral,p*11.).r*.012;
      }
      void main(){
        vec2 v=normalize(local.xz);
        float y=local.y/length(local.xz);
        float glow=pow(max(dot(direction.xz,v),0.),12.);
        float farHill=ridge(v*1.29)-.038-.015*glow;
        float nearHill=ridge(v*1.84-1.02)-.086;
        float front=ridge(v*.94+2.75)-.144;
        vec3 cold=horizon*vec3(.29,.43,.56);
        vec3 haze=mix(horizon,light,.18+.36*glow);
        vec3 c=mix(cold,haze,.63);
        c=mix(c,mix(cold,haze,.26),smoothstep(nearHill-.002,nearHill+.002,y)*-1.+1.);
        c=mix(c,cold*.72,1.-smoothstep(front-.002,front+.002,y));
        vec2 drift=cloudDrift.xy*.008;
        vec2 p=v*(.8+y*2.7)+drift;
        float cloud=texture2D(mineral,p).r*.68+texture2D(mineral,p*3.93+drift).r*.24+
                    texture2D(mineral,p*10.1).r*.08;
        float bank=smoothstep(.21,.71,cloud-y*4.7-.23);
        c=mix(c,mix(cold,haze,cloud+.26),bank*.89);
        float edge=max(max(farHill,nearHill),front);
        float alpha=(1.-smoothstep(edge-.001,edge+.001,y))*smoothstep(-.26,-.09,y);
        gl_FragColor=vec4(c,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new Mesh(new CylinderGeometry(132,132,122,80,1,true),material);
  mesh.raycast=()=>{};
  mesh.name='highland-cloud-sea';
  mesh.renderOrder=-1;
  mesh.visible=false;
  return {mesh,show(eye,air,sun){
    mesh.visible=true;
    mesh.position.copy(eye);
    horizon.value.copy(air.horizon);
    light.value.copy(air.direct).multiplyScalar(1-.84*air.dark);
    direction.value=sun;
  }};
}
