import {Color,DoubleSide,InstancedMesh,MathUtils,Object3D,PlaneGeometry,ShaderMaterial} from 'three';
import {ranges} from './islands.js';

// Thin overlapping ribbons bank against the lower slopes of the closest
// highland. They follow its elevation, leaving the summit and sea visible.
export function winterMist(group){
  let bank;
  const at=new Object3D();
  const uniforms={mistColor:{value:new Color()},clock:{value:0},density:{value:0}};
  function makeBank(){
    const material=new ShaderMaterial({
      transparent:true,depthWrite:false,side:DoubleSide,uniforms,
      vertexShader:`
        varying vec2 place;
        varying float offset;
        void main(){
          place=uv*2.-1.;
          offset=instanceMatrix[3].x*.781;
          vec4 p=instanceMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*modelViewMatrix*p;
        }
      `,
      fragmentShader:`
        varying vec2 place;
        varying float offset;
        uniform vec3 mistColor;
        uniform float clock,density;
        void main(){
          float x=place.x+offset;
          float z=place.y+.121*sin(x*5.+clock*.19);
          float folds=.59+.24*sin(x*8.1+z*4.35-clock*.27)
                         +.16*sin(x*18.6-z*13.+clock*.48);
          float veil=1.-smoothstep(.04,.76,place.x*place.x+z*z);
          gl_FragColor=vec4(mistColor,density*folds*veil);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
    material.forceSinglePass=true;
    const mesh=new InstancedMesh(new PlaneGeometry(1,1).rotateX(-Math.PI/2),material,5);
    mesh.name='winter-ridge-mist';
    mesh.raycast=()=>{};
    mesh.frustumCulled=false;
    group.add(mesh);
    return mesh;
  }
  function frame(time,focus,compact,air){
    if(bank)bank.visible=false;
    if(!air)return;
    const hill=ranges.find(r=>(r.x-focus.x)**2+(r.z-focus.z)**2<(r.radius+17)**2);
    if(!hill)return;
    bank??=makeBank();
    const {x,z,radius,peak}=hill;
    const fade=1-MathUtils.smoothstep(Math.hypot(x-focus.x,z-focus.z),radius+4,radius+17);
    uniforms.mistColor.value.copy(air.horizon);
    uniforms.clock.value=time;
    uniforms.density.value=fade*(.32+.21*air.mist)*(1-.4*air.dark);
    bank.visible=true;
    bank.count=compact?3:5;
    for(let i=0;i<bank.count;i++){
      const a=(x+i*2.4)+.081*Math.sin(time*.109+i);
      at.position.set(x+radius*.49*Math.sin(a),1+peak*(.26+.077*i),z+radius*.49*Math.cos(a));
      at.rotation.set(.16*Math.sin(a),a,-.074);
      at.scale.set(radius*(1.31+.094*i),1,radius*.61);
      at.updateMatrix();
      bank.setMatrixAt(i,at.matrix);
    }
    bank.instanceMatrix.needsUpdate=true;
  }
  return frame;
}
