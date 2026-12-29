import {AdditiveBlending,BufferGeometry,Float32BufferAttribute,Mesh,ShaderMaterial,Sphere,Vector3,Vector4} from 'three';
import {halfWidth,legs,roadY,stops} from './west-bay.js';

// A narrow ribbon inset from the road markings clips the light where the
// guideway curves. Only one branch of the Y is drawn, including at the bay.
export function westBusGlow(group){
  const positions=[],edges=[],indices=[];
  const [hospital,hub,,wheel]=stops;
  function strip(points){
    const start=indices.length;
    for(let i=0;i<points.length;i++){
      const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
      const {x,z}=points[i],dx=b.x-a.x,dz=b.z-a.z;
      const scale=(halfWidth-.16)/Math.hypot(dx,dz);
      const j=edges.length;
      for(const side of [-1,1]){
        positions.push(x+side*dz*scale,roadY+.013,z-side*dx*scale);
        edges.push(side);
      }
      if(i)indices.push(j-2,j,j-1,j-1,j,j+1);
    }
    return {start,count:indices.length-start};
  }
  const end={x:hub.x+2.30,z:hub.z};
  const north=strip([{x:hospital.x,z:hospital.z-2.45},...legs[0],end]);
  const south=strip([end,...legs[1],...legs[2].slice(1),{x:wheel.x,z:wheel.z+2.45}]);
  const shape=new BufferGeometry();
  shape.setAttribute('position',new Float32BufferAttribute(positions,3));
  shape.setAttribute('edge',new Float32BufferAttribute(edges,1));
  shape.setIndex(indices);
  // Only the illuminated patch can be seen. Cull with the bus, not with
  // a bounding sphere spanning the whole western side of the archipelago.
  shape.boundingSphere=new Sphere(new Vector3(),3.6);
  const beam=new Vector4();
  const material=new ShaderMaterial({
    uniforms:{beam:{value:beam},brake:{value:0}},
    transparent:true,depthWrite:false,blending:AdditiveBlending,toneMapped:false,
    vertexShader:`
      uniform vec4 beam;
      attribute float edge;
      varying vec3 road;
      void main(){
        vec2 delta=position.xz-beam.xy;
        road=vec3(dot(delta,beam.zw),dot(delta,vec2(beam.w,-beam.z)),edge);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float brake;
      varying vec3 road;
      void main(){
        bool front=road.x>0.;
        float reach=(abs(road.x)-1.54)/(front?1.85:.78);
        if(reach<=0. || reach>=1.)discard;
        float axis=abs(abs(road.y)-.32);
        float core=1.-smoothstep(.012,.16,axis);
        float spread=1.-smoothstep(0.,.32+.24*reach,axis);
        float fade=smoothstep(0.,.22,reach)*(1.-smoothstep(.2,1.,reach));
        float strength=fade*(1.-smoothstep(.7,1.,abs(road.z)))*(.26*core+.74*spread);
        vec3 tint=front?vec3(1.,.83,.52):vec3(1.,.042,.018);
        gl_FragColor=vec4(tint,strength*(front?.42:.18+.24*brake));
        #include <colorspace_fragment>
      }`
  });
  const pool=new Mesh(shape,material);
  pool.name='west-bus-road-glow';
  pool.raycast=()=>{};
  pool.visible=false;
  group.add(pool);
  return ({x,z,yaw,forward,leg},night,braking)=>{
    pool.visible=Boolean(night);
    if(!pool.visible)return;
    const branch=leg===0?north:south;
    shape.setDrawRange(branch.start,branch.count);
    shape.boundingSphere.center.set(x,roadY,z);
    const sign=forward?1:-1;
    beam.set(x,z,sign*Math.sin(yaw),sign*Math.cos(yaw));
    material.uniforms.brake.value=Number(braking);
  };
}
