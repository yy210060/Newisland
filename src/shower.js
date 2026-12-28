import * as THREE from 'three';
import {wetWeather} from './weather.js';
import {windAngle} from './wind.js';

// Small, fixed vertex buffer. Rain lives in world coordinates. Only the
// outermost cells wrap around the focus as the camera moves.
export function shower(rng){
  const count=700;
  const initial=new Float32Array(count*6);
  for(let i=0;i<count;i++){
    const x=rng(),y=rng(),z=rng();
    initial.set([x,y,z,x,y,z],i*6);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(initial,3));
  const uniforms={
    showerTime:{value:0},driftSpeed:{value:new THREE.Vector2()},
    rainFocus:{value:new THREE.Vector3()},streak:{value:.62}
  };
  const material=new THREE.LineBasicMaterial({color:'#d9edff',transparent:true,depthWrite:false});
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader='uniform float showerTime, streak; uniform vec2 driftSpeed; uniform vec3 rainFocus;\n'+
      shader.vertexShader.replace('#include <begin_vertex>',`
        float tip=mod(float(gl_VertexID),2.);
        float speed=11.+position.x*5.;
        float distanceY=showerTime*speed;
        float h=fract(position.y-distanceY/24.)*24.;
        float lengthY=tip*streak*(.69+position.z*.55);
        // Two fixed fields crossfade by shortening the near drops, so
        // zoom never slides the weather sideways across the ground.
        bool nearField=mod(float(gl_VertexID/2),3.)<.5;
        float sizeXZ=nearField ? 52. : 265.;
        lengthY*=nearField ? rainFocus.z : 1.;
        vec2 origin=(position.xz-.5)*sizeXZ + driftSpeed*(showerTime-lengthY/speed);
        vec2 cell=floor((origin-rainFocus.xy + driftSpeed*lengthY/speed)/sizeXZ+.5);
        vec2 base=origin-sizeXZ*cell;
        if(nearField){
          vec2 dif=abs(base+driftSpeed*lengthY/speed-rainFocus.xy);
          float fade=1.-smoothstep(17.,25.,max(dif.x,dif.y));
          base+=driftSpeed*(1.-fade)*lengthY/speed;
          lengthY*=fade;
        }
        vec3 transformed=vec3(base.x,h+lengthY,base.y);
      `);
  };
  const mesh=new THREE.LineSegments(geometry,material);
  mesh.name='wind-driven-rain';
  mesh.frustumCulled=false;
  let volume=0;
  function configure(data){
    volume=wetWeather(data)?THREE.MathUtils.clamp(Math.sqrt(data?.rain||.5)*.38,.18,1):0;
    const angle=windAngle(data),wind=THREE.MathUtils.clamp((data?.wind??6)*.21,0,6.9);
    uniforms.driftSpeed.value.set(Math.sin(angle)*wind,-Math.cos(angle)*wind);
    mesh.visible=volume>0;
    geometry.setDrawRange(0,Math.round(count*volume)*2);
    uniforms.streak.value=.38+.49*volume;
  }
  function frame(time,focus,zoom,still,lightRain=false){
    mesh.visible=volume>0 && !still;
    if(!mesh.visible)return;
    const density=lightRain ? .85 : 1;
    geometry.setDrawRange(0,Math.round(count*volume*density)*2);
    uniforms.showerTime.value=time;
    const close=THREE.MathUtils.smoothstep(zoom,1,4);
    material.opacity=(.23+.18*volume)*(1-.5*close)/density;
    uniforms.rainFocus.value.set(focus.x,focus.z,close);
  }
  return {mesh,configure,frame};
}
