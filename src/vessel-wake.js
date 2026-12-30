import * as THREE from 'three';
import { streetSun } from './atmosphere.js';

// A single translucent surface, with t = 0 at the bow and t = 1 aft.
// The bow follows the hull even at low speeds. Only the wash behind the
// propeller lengthens and brightens as the vessel picks up speed.
export function vesselWake(large=false) {
  const start=large ? 4.9 : 1.39;
  const length=large ? 21 : 5.25;
  const width=large ? 10.6 : 3.65;
  const geometry=new THREE.PlaneGeometry(width,length).rotateX(-Math.PI/2).translate(0,0,start-length/2);
  const wake=new THREE.Mesh(geometry,new THREE.ShaderMaterial({
    uniforms:{streetSun,time:{value:0},motor:{value:1},speed:{value:0},flow:{value:0}},
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 st;
      void main(){
        st=vec2(uv.x*2.-1.,uv.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      uniform float time,motor,speed,flow;
      uniform vec4 streetSun;
      void main(){
        float t=st.y;
        float x=abs(st.x);
        float wave=t*42.-flow;
        float streak=sin(st.x*37.+wave)*sin(st.x*54.-wave+.72*time);
        float aa=min(.15,fwidth(x));
        // A curved shoulder of spray on each side of the hull, separating
        // into thin, broken V-shaped furrows over the open water.
        float lip=.21*smoothstep(0.,.21,t)+t*.67+.019*streak;
        float seam=x-lip;
        float curl=1.-smoothstep(.007,.065+aa,abs(seam));
        float crest=1.-smoothstep(.002,.044+aa,abs(seam+.155*t+.026));
        float foam=(.88*curl+.37*crest)*(.73+.27*sin(wave+x*12.)+.23*streak);
        // Leave a gap before the stern. The narrow propeller wash spreads
        // out as it fades, and is absent from the unpowered sailing boat.
        float spread=1.-smoothstep(.012,.115+.38*max(0.,t-.4)+aa,x);
        float churn=spread*smoothstep(.43,.51,t)*(.54+.33*streak+.18*sin(wave*2.+x*21.));
        float fade=smoothstep(.008,.105,t)*(1.-smoothstep(.24,.57+.43*speed,t));
        vec3 fleck=mix(vec3(.71,.92,.92),vec3(.19,.42,.55),streetSun.w);
        gl_FragColor=vec4(fleck,clamp(foam+churn*motor,0.,1.)*fade*speed*.83);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  wake.name='vessel-wake';
  wake.raycast=()=>{};
  wake.renderOrder=3;
  return wake;
}

// Follow the actual horizontal movement, never the boat's pitch or bob.
// Sample the same clock as the vessel, so pausing cannot accumulate foam.
// A long skip or a clock resync starts a new sample instead of drawing a
// streak from the previous berth. No per-frame allocations or extra passes.
export function moveWake(wake,boat,level,time,travelling,reduced,cruiseSpeed,motor) {
  const u=wake.material.uniforms;
  const dt=time-u.time.value;
  const dx=boat.position.x-wake.position.x, dz=boat.position.z-wake.position.z;
  const distance=Math.sqrt(dx*dx+dz*dz);
  const moving=travelling && !reduced;
  if (!moving) {
    u.speed.value=0;
    u.flow.value=0;
  } else if (!wake.userData.sampled || dt>1 || dt<0 || distance>dt*cruiseSpeed*2+.002) {
    u.speed.value=.8;
    u.flow.value=0;
  } else if (dt>0) {
    const target=Math.min(1,.8*distance/(dt*cruiseSpeed));
    u.speed.value+=(target-u.speed.value)*(1-Math.exp(-dt*10));
    u.flow.value=(u.flow.value+distance*42/(wake.geometry.parameters.height*wake.scale.z))%(2*Math.PI);
  }
  wake.userData.sampled=true;
  wake.visible=moving && u.speed.value>.01;
  wake.position.set(boat.position.x,level+.031,boat.position.z);
  wake.rotation.y=boat.rotation.y;
  u.time.value=time;
  u.motor.value=motor;
}
