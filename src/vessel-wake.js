import * as THREE from 'three';

// A single translucent surface per moving vessel. Furrows part from the
// bow, with a narrower wake sliding aft from the propeller at the stern.
export function vesselWake(large=false) {
  const start=large ? 4.45 : 1.23;
  const length=large ? 21 : 5.25;
  const width=large ? 10.6 : 3.65;
  const geometry=new THREE.PlaneGeometry(width,length).rotateX(-Math.PI/2).translate(0,0,start-length/2);
  const wake=new THREE.Mesh(geometry,new THREE.ShaderMaterial({
    uniforms:{time:{value:0},motor:{value:1}},transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 st;
      void main(){
        st=vec2(uv.x*2.-1.,uv.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      uniform float time,motor;
      void main(){
        float t=st.y;
        float x=abs(st.x);
        float flow=t*46.-time*3.4;
        float trail=sin(st.x*38.+flow)*sin(st.x*61.-flow*.82);
        float lip=.22*smoothstep(0.,.23,t)+.69*t+.022*trail;
        float seam=x-lip;
        float aa=min(.17,fwidth(x));
        float curl=1.-smoothstep(.004,.056+.045*t+aa,abs(seam));
        float crest=1.-smoothstep(.003,.038+aa,abs(seam+.14*t+.025));
        float spread=1.-smoothstep(.05,.18+t*.23,x);
        float churn=spread*smoothstep(.4,.48,t)*(.51+.28*trail+.19*sin(flow*1.81+x*21.));
        float foam=(.64*curl+.35*crest)*(.68+.26*sin(flow+x*12.)+.19*trail)+churn*motor;
        float fade=smoothstep(.014,.13,t)*(1.-smoothstep(.44,1.,t));
        gl_FragColor=vec4(.63,.89,.85,clamp(foam,0.,1.)*fade*.73);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  wake.name='vessel-wake';
  wake.raycast=()=>{};
  wake.renderOrder=3;
  return wake;
}
