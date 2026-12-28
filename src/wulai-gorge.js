import * as THREE from 'three';
import {bath} from './wulai-spring.js';

const pool={x:-2.01, z:5.353, rx:1.515, rz:1.081};

// An irregular, level pool at the foot of the cascade. The first ripples
// originate on the east side where the white water enters the Nanshi.
function plungePool(group,uniforms){
  const vertices=[pool.x,2.067,pool.z],uv=[0,0],indices=[];
  const n=36;
  for(let i=0;i<n;i++){
    const angle=i*Math.PI*2/n, r=1+.061*Math.cos(angle*5)+.04*Math.sin(3*angle);
    const u=r*Math.cos(angle),v=r*Math.sin(angle);
    vertices.push(pool.x+pool.rx*u,2.067,pool.z+pool.rz*v);
    uv.push(u,v);
    indices.push(0,1+((i+1)%n),1+i);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  const material=new THREE.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 local;
      void main(){
        local=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float time,night;
      uniform sampler2D mineral;
      varying vec2 local;
      void main(){
        float radius=length(local);
        float impact=length((local-vec2(.54,.025))*vec2(1.37,1.));
        vec2 grit=texture2D(mineral,local*.385+vec2(.042*time,0.)).rg;
        float wave=sin(impact*23.-time*5.58+grit.y*2.95);
        float lace=smoothstep(.59,1.,wave)*smoothstep(.25,.65,grit.x);
        float foam=(1.-smoothstep(.092,.62,impact))*(.25+.53*grit.y);
        vec3 pool=mix(vec3(.024,.217,.216),vec3(.119,.428,.389),radius);
        vec3 color=mix(pool,vec3(.79,.95,.92),foam+.29*lace*(1.-radius));
        gl_FragColor=vec4(color*mix(1.,.24,night),1.-smoothstep(.72,.978,radius));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='wulai-plunge-pool';
  mesh.raycast=()=>{};
  group.add(mesh);
}

// Sparse, camera-facing vapour. Spray and steam share one batch and the
// river clock, so reduced motion and pause hold the whole valley still.
function vapour(group,uniforms){
  const points=[],uv=[],params=[],indices=[];
  for(const [x,y,z,count,size,rate,lift] of [
    [-1.12,2.16,5.27,8,.79,.367,.81],
    [.325,2.764,5.315,4,.47,.45,.49],
    [bath.x,bath.y,bath.z,9,.512,.158,1.6]
  ]){
    for(let i=0;i<count;i++){
      const j=points.length/3,a=i*2.399;
      for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        points.push(x+Math.cos(a)*size*.68,y,z+Math.sin(a)*size*.43);
        uv.push(u,v);
        params.push(i/count,size,rate,lift);
      }
      indices.push(j,j+1,j+2,j,j+2,j+3);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setAttribute('plume',new THREE.Float32BufferAttribute(params,4));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius+=2;
  const material=new THREE.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec4 plume;
      uniform float time;
      varying vec2 local;
      varying float seed,age;
      void main(){
        local=uv;
        seed=plume.x;
        age=fract(seed+plume.z*time);
        vec3 p=position;
        p.x+=age*(.208+.146*sin(11.4*seed+age*3.2));
        p.y+=age*plume.w;
        vec4 view=modelViewMatrix*vec4(p,1.);
        view.xy+=uv*plume.y*(.439+.67*age);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      uniform sampler2D mineral;
      uniform float night;
      varying vec2 local;
      varying float seed,age;
      void main(){
        float swirl=texture2D(mineral,local*.12+vec2(seed,age*.14)).g;
        float density=(1.-smoothstep(.076,.975,dot(local,local)))*(.125+.445*swirl);
        density*=smoothstep(0.,.22,age)*(1.-smoothstep(.34,1.,age));
        gl_FragColor=vec4(mix(vec3(.84,.92,.91),vec3(.31,.39,.48),night),density);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='wulai-mist-and-steam';
  mesh.renderOrder=2;
  mesh.raycast=()=>{};
  group.add(mesh);
}

// Fold each frond along its rib. Tiny pairs of pinnae follow the arched
// stem and taper at its tip. One mesh covers both banks of the waterfall.
function ferns(group,at,clear){
  const positions=[],colors=[],tint=new THREE.Color();
  function triangle(a,b,c,color){
    tint.set(color);
    positions.push(...a,...b,...c);
    for(let i=0;i<3;i++)colors.push(tint.r,tint.g,tint.b);
  }
  const beds=[
    [-3.12,4.08,.57],[-1.84,4.13,.61],[-1.23,6.48,.77],[-.65,4.03,.55],
    [.14,6.42,.64],[.97,4.12,.62],[1.23,6.08,.63],[1.85,4.05,.59],
    [2.72,6.04,.88],[3.35,3.89,.71],[4.25,5.84,.68],[4.91,3.83,.56],
    [5.46,5.77,.91],[6.55,5.57,.65],[6.41,3.5,.69],[7.79,4.96,.57]
  ];
  for(const [i,[x,z,width]] of beds.entries()){
    const ground=at(x,z)-.035;
    clear(x,z,width+.11,width+.11);
    for(let j=0;j<6;j++){
      const a=2.4*j+i*3.7,dx=Math.cos(a),dz=Math.sin(a);
      const l=width*(.71+.16*Math.cos(3*j));
      const lean=j%2?.8:.42;
      const tip=(u,d=0,rise=0)=>[
        x+l*(lean*dx*u-dz*d),
        ground+l*(1.37*u-.925*u*u+rise+.19*u*(j%2)),
        z+l*(lean*dz*u+dx*d)
      ];
      for(let k=0;k<5;k++){
        const u=k*.2,v=u+.2;
        triangle(tip(u,-.035),tip(u,.035),tip(v),j%2?'#59874a':'#81a64b');
        if(!k)continue;
        for(const s of [-1,1]){
          const d=s*(.20-.147*u);
          const point=tip(u+.164,d,.024);
          triangle(tip(u),point,tip(u+.155,s*.015,.011),s>0?'#639646':'#3a7541');
        }
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({
    side:THREE.DoubleSide,vertexColors:true,roughness:.89
  }));
  mesh.name='wulai-ferns';
  mesh.receiveShadow=true;
  mesh.raycast=()=>{};
  group.add(mesh);
}

export function wulaiGorge(k,group,at,clear,uniforms){
  plungePool(group,uniforms);
  vapour(group,uniforms);
  ferns(group,at,clear);
  clear(pool.x,pool.z,3.7,2.6);
  for(const [i,angle] of [-1.45,-1.12,-.85,-.6,.65,.98,1.37,1.63,1.93,2.21].entries()){
    const x=pool.x+pool.rx*Math.cos(angle),z=pool.z+pool.rz*Math.sin(angle);
    const w=.41+.2*Math.cos(i*1.98),h=Math.max(.31,w*.85);
    k.part('ridgeStone',x,at(x,z)+h*.42,z,w,h,w*.89,i%2?'#657764':'#898e76',angle,0,'stone');
  }
}
