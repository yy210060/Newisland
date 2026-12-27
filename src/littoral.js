import * as THREE from 'three';

// One repeatable, mipmapped height field for the whole archipelago. Sand
// ripples, a raised reef and its X/Z derivatives fit in four channels.
export function reefBed() {
  const n=192, height=new Float32Array(n*n), data=new Uint8Array(n*n*4);
  const at=(x,z)=>((z+n)%n)*n+(x+n)%n;
  let seed=392;
  const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for (let patch=0;patch<26;patch++) {
    let x=n*next(),z=n*next();
    for (let j=0;j<8;j++) {
      const a=next()*Math.PI,c=Math.cos(a),s=Math.sin(a);
      const w=2+next()*(j<2?11:5),d=w*(.48+next()*.50);
      const lift=.35+.55*w/13;
      x+=c*w*1.86; z+=s*w*1.86;
      for (let v=Math.floor(z-w);v<=z+w;v++) for (let u=Math.floor(x-w);u<=x+w;u++) {
        const dx=u-x,dz=v-z, px=(dx*c+dz*s)/w,pz=(dz*c-dx*s)/d;
        const hill=1-px*px-pz*pz+.13*px*pz+next()*.10;
        if (hill>0) height[at(u,v)]=Math.max(height[at(u,v)],lift*Math.sqrt(hill));
      }
    }
  }
  const pack=v=>Math.round(THREE.MathUtils.clamp(v,0,1)*255);
  for (let z=0;z<n;z++) for (let x=0;x<n;x++) {
    const i=at(x,z), u=x*Math.PI*2/n, v=z*Math.PI*2/n;
    const sand=.48+.18*Math.sin(14*u+3*v+1.9*Math.sin(2*v+u))+.23*(next()-.5);
    data[i*4]=pack(sand);
    data[i*4+1]=pack(height[i]);
    data[i*4+2]=pack(.5+height[at(x-1,z)]-height[at(x+1,z)]);
    data[i*4+3]=pack(.5+height[at(x,z-1)]-height[at(x,z+1)]);
  }
  const map=new THREE.DataTexture(data,n,n);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.magFilter=THREE.LinearFilter;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.generateMipmaps=map.needsUpdate=true;
  return map;
}

// Optical tide shifts the water column and breaker line, leaving physical
// pier, hull and shoreline intersections on one fixed plane.
export const shoals = `
  float tideHeight=.10*sin(time*.079)+.028*sin(time*.138+.5);
  float depth=max(.08,bedProfile.y + tideHeight);
  vec3 scatter=mix(waterDeep,waterShelf,.76);
  vec3 sand=vec3(.53,.49,.31);
  vec3 stone=vec3(.145,.245,.197);
  float reef=bedProfile.z*.66;
  float lightPool=0.;
  if (seeBottom) {
    vec2 bottom=p-(eye.xz*.24+normal.xz*.67)*depth;
    vec4 bed=texture2D(seabed,bottom*.091);
    float height=bed.g*smoothstep(.12,.69,bedProfile.z);
    float detail=closeWater*smoothstep(.02,.36,height);
    reef=mix(reef,smoothstep(.02,.30,height),closeWater);
    vec3 relief=normalize(vec3((bed.b-.5)*2.7,1.,(bed.a-.5)*2.7));
    float shade=dot(relief,normalize(lightDirection+vec3(0.,.64,0.)));
    stone*=mix(1.,.40+shade*.76+.47*height,detail);
    sand*=1.+(bed.r-.5)*.30*closeWater;
    depth=max(.08,depth-detail*height*.40);
    vec2 cell=bottom*4.2+waves.xy*5.4;
    float lace=sin(cell.x+time*.69+sin(cell.y))+sin(cell.y-time*.56+cos(cell.x));
    lightPool=(1.-smoothstep(.025,.22,abs(lace)))*.068*closeWater*(1.-cloudCover)*(1.-dark);
  }
  vec3 transmission=exp(-vec3(1.09,.51,.38)*depth/max(.56,cosine));
  vec3 bottomLight=mix(sand,stone,reef)*mix(1.,.145,dark);
  color=mix(scatter,bottomLight+vec3(lightPool),transmission)*waveShade;
`;
