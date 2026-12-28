import { AdditiveBlending, BufferGeometry, Color, DoubleSide, Float32BufferAttribute,
  Group, MathUtils, Mesh, ShaderMaterial, Vector3 } from 'three';
import { ranges } from './islands.js';
import { cloudDrift } from './weather-light.js';
import { mineral } from './land-materials.js';

// A ribbon of lit mist starts in a canopy gap. Its lower end follows the sun,
// not the camera. The four forests share the same shader, geometry per ridge.
const beams={
  qixing:[[-8,10.4,-.7,1.6],[.4,12.9,-8.1,.74],[1.6,12.8,-8.6,.36]],
  shamao:[[-2.6,11.4,3.7,1.53],[-1.2,12,5.28,.62],[2.3,10.4,-7,1.84]],
  hehuan:[[-6,11,-3,1.4],[-4.7,11,-4,.45]],
  tashan:[[4.61,13.7,7.8,1.23],[5.74,13.5,8.54,.38],[6.34,12.1,8.8,.62],
    [1.96,11.8,9.7,.61],[-6.94,12,4.57,1.19],[-7.63,11.4,5,.59],[1.12,13,-8.6,1.45]]
};
function shafts(profile,material){
  const points=[],uv=[],index=[];
  for(const [x,y,z,width] of beams[profile]){
    const n=points.length/3;
    // Height and width are measured in world units in the vertex shader.
    for(const t of [0,1])for(const s of [-1,1]){
      points.push(x,y,z);
      uv.push(width*s,t);
    }
    index.push(n,n+1,n+2,n+2,n+1,n+3);
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(points,3));
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  g.setIndex(index);
  const mesh=new Mesh(g,material);
  mesh.raycast=()=>{};
  mesh.frustumCulled=false;
  mesh.name='canopy-sunbeams-'+profile;
  return mesh;
}

export function ridgeLight(landmarks){
  const group=new Group();
  const sun={value:new Vector3()},color={value:new Color()},amount={value:0};
  const light=new ShaderMaterial({
    uniforms:{sun,color,amount,cloudDrift,mineral},transparent:true,depthWrite:false,
    side:DoubleSide,forceSinglePass:true,blending:AdditiveBlending,
    vertexShader:`
      uniform vec3 sun;
      varying vec2 st,site;
      void main(){
        vec3 axis = normalize(mat3(viewMatrix)*sun);
        vec2 side = vec2(axis.y,-axis.x);
        st=vec2(sign(uv.x),uv.y);
        site=position.xz;
        vec4 pos=modelViewMatrix*vec4(position,1.);
        pos.xyz-=axis*(uv.y*10.5);
        pos.xy+=side*uv.x*(.43+uv.y*.86);
        gl_Position=projectionMatrix*pos;
      }`,
    fragmentShader:`
      uniform vec3 color;
      uniform float amount;
      uniform vec4 cloudDrift;
      uniform sampler2D mineral;
      varying vec2 st,site;
      void main(){
        float feather=pow(max(0.,1.-abs(st.x)),2.);
        float veil=texture2D(mineral,site*.12+vec2(st.x*.07,st.y*.15)-cloudDrift.xy*.024).r;
        float fade=smoothstep(.0,.21,st.y)*(1.-smoothstep(.26,1.,st.y));
        gl_FragColor=vec4(color,amount*feather*fade*(.22+.83*veil));
      }`
  });
  const slopes=ranges.map(r=>{
    const ray=shafts(r.profile,light);
    ray.position.set(r.x,0,r.z);
    group.add(ray);
    return {r,ray};
  });
  const stone=[];
  for(const name of ['qingbian','jishan','hillside','shuqi']){
    const street=landmarks.getObjectByName('jiufen-'+name);
    if(street)stone.push({m:street.material,base:street.material.color.clone(),rough:street.material.roughness});
  }
  function sky(air,direction){
    sun.value.copy(direction).setY(Math.max(.53,air.slope)).normalize();
    color.value.copy(air.direct);
    const early=air.morning?1:.62;
    amount.value=air.wet?0:MathUtils.clamp((air.intensity-.86)*.19,0,.5)*
      (1-air.dark)*(.13+early*(.78*air.mist+air.warmth));
    for(const {m,base,rough} of stone){
      m.roughness=air.wet?.29:rough;
      m.color.copy(base).multiplyScalar(air.wet?.72:1);
    }
  }
  function frame(focus,scale,quality){
    group.visible=scale>1.5&&amount.value>.025&&quality!=='eco';
    if(!group.visible)return;
    for(const {r,ray} of slopes)ray.visible=(focus.x-r.x)**2+(focus.z-r.z)**2<(r.radius+23)**2;
  }
  return {group,sky,frame};
}
