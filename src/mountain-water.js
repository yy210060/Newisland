import { wulaiGorge } from './wulai-gorge.js';
import * as THREE from 'three';
import { mineral } from './land-materials.js';
import { random } from './terrain.js';
import { wulaiLevel, wulaiRiver } from './mountains.js';

const fallPath=[[7.56,4.02],[6.42,4.49],[5.15,4.76],[3.9,4.86],[2.3,5.12],[.42,5.30],[-2.80,5.4]];

function waterMaterial(uniforms,fall) {
  return new THREE.ShaderMaterial({
    uniforms,side:THREE.DoubleSide,defines:{FALL:Number(fall)},
    vertexShader:`
      varying vec2 channel;
      void main(){
        channel=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 channel;
      uniform float time,night,courseLength;
      uniform sampler2D mineral;
      void main(){
        float x=channel.x, s=channel.y;
        float mid=1.-smoothstep(.38,1.,abs(x));
        vec3 ripple=texture2D(mineral,vec2(x*.24,(s-time*.76)*.125)).rgb;
        #if FALL
          float chutes=sin(x*14.+ripple.r*2.7+sin(s*.95));
          float spray=smoothstep(.05,.99,sin(s*9.-time*8.+chutes*1.9));
          float sheet=smoothstep(-.8,.9,chutes)*.30+.34*spray;
          float jets=mix(.34,1.,smoothstep(.0,.8,s))*smoothstep(.0,1.18,courseLength-s);
          vec3 color=mix(vec3(.042,.285,.28),vec3(.89,.97,.96),jets*(.09+mid*.30+sheet*.77));
        #else
          float race=sin(s*6.3-time*3.7+4.2*ripple.r+sin(x*7.1+s*1.4)+x*x*1.74);
          float foam=smoothstep(.74,1.,race)*smoothstep(.54,.77,ripple.r);
          vec3 color=mix(vec3(.21,.46,.33),vec3(.035,.275,.286),mid);
          color*=.83+.33*ripple.g;
          color+=vec3(.48,.73,.65)*foam*(.21+.42*(1.-mid));
        #endif
        gl_FragColor=vec4(color*mix(1.,.22,night),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

// Sample across each bend, not only at the banks. On the falls the terrain
// pitches sharply across the flow, so the centre must follow it too.
function channel(group,kit,at,clear,uniforms,fall) {
  // The relief outside the carved gorge slopes back up into the hills.
  // Stop at the spring and the rock pool before either end runs uphill.
  const path=fall ? fallPath : [[-1.05,-16.25],...wulaiRiver.slice(1,-2),[-7.51,12.19]];
  const curve=new THREE.CatmullRomCurve3(path.map(([x,z])=>new THREE.Vector3(x,0,z)));
  const count=Math.ceil(curve.getLength()/(fall ? .145 : .225));
  const points=curve.getSpacedPoints(count);
  const vertices=[], uv=[], indices=[];
  const rng=random(fall ? 956 : 521);
  const lanes=6;
  let distance=0;
  for (const [i,p] of points.entries()) {
    const a=points[Math.max(0,i-1)], b=points[Math.min(count,i+1)];
    const tangent=b.clone().sub(a).normalize();
    distance+=p.distanceTo(a);
    const dryEnd=THREE.MathUtils.smoothstep(Math.min(i,count-i),0,fall ? 5 : 12);
    const width=(fall ? .49 : .85)*(.19+.81*dryEnd)*(1+.083*Math.sin(distance*2.1)+.12*Math.sin(distance*.92));
    for (let j=0;j<=lanes;j++) {
      const across=j*2/lanes-1;
      const x=p.x+across*width*tangent.z, z=p.z-across*width*tangent.x;
      const ground=at(x,z);
      const freeboard=fall ? .118 : .057;
      const y=Math.max(ground+freeboard,wulaiLevel(z)+(fall ? .038 : 0));
      const index=vertices.length/3;
      vertices.push(x,y,z);
      uv.push(across,distance);
      if (i && j) indices.push(index-lanes-2,index-1,index,index-lanes-2,index,index-lanes-1);
    }
    if (i===0 || (!fall && i===count)) {
      kit.part('ridgeStone',p.x,at(p.x,p.z)+.19,p.z,1.13,.96,1.02,'#697764',i*.37,0,'stone');
    }
    if (i%4===0) clear(p.x,p.z,fall ? 2.32 : 2.60,fall ? 2.32 : 2.60);
    if (i%2===0) for (const side of [-1,1]) {
      if (rng() < (fall ? .32 : .57) || (fall && i>count-8)) continue;
      const offset=side*(width+.075+rng()*.19);
      const x=p.x+tangent.z*offset, z=p.z-tangent.x*offset;
      if (!fall && Math.abs(z-5.4)<1.14 && side>0) continue;
      const w=.33+rng()*(fall ? .52 : .43);
      const paint=['#657867','#8d8a76','#6b756f','#a79b84'][Math.floor(rng()*4)];
      kit.part('ridgeStone',x,at(x,z)+w*.16,z,w,w*(fall ? 1.12 : .83),w*.84,paint,rng()*3,0,'stone');
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  const mesh=new THREE.Mesh(geometry,waterMaterial({ ...uniforms, courseLength: { value: distance } },fall));
  mesh.name=fall ? 'wulai-waterfall' : 'wulai-nanshi-river';
  group.add(mesh);
}

export function mountainWater(kit,group,at,clear) {
  const uniforms={time:{value:0},night:{value:0},mineral};
  group.userData.waterfall=uniforms;
  channel(group,kit,at,clear,uniforms,false);
  channel(group,kit,at,clear,uniforms,true);
  wulaiGorge(kit,group,at,clear,uniforms);
}
