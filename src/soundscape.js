import { groundById, memorialIsland, ranges } from './islands.js';
import { observatory } from './observatory-site.js';

const sources = {
  surf: new URL('./ambience/surf.mp3',import.meta.url).href,
  canopy: new URL('./ambience/canopy.mp3',import.meta.url).href,
  rain: new URL('./ambience/rain.mp3',import.meta.url).href
};
const land = [...groundById.values(), ...ranges, observatory];
function ramp(n) {
  const t = Math.min(1,Math.max(0,n));
  return t*t*(3-2*t);
}

// Use the visitor's position at street level, the point under the lens
// in the atlas. The world-space camera right vector works at every bearing.
export function listenAt({x,z,scale=1,rightX=1,rightZ=0,wind=7,rain=0,night=false,inside=false,screen=false}) {
  if (Math.hypot(x-memorialIsland.x,z-memorialIsland.z) < memorialIsland.radius+3) return null;
  const detail = ramp((scale-1.08)/1.7);
  let nearest, gap=Infinity;
  for (const site of land) {
    const d = Math.hypot(x-site.x,(z-site.z)/site.along)-site.radius;
    if (d<gap) { nearest=site; gap=d; }
  }
  const dx=x-nearest.x,dz=z-nearest.z;
  const openWater=ramp((gap+9)/10);
  const towardSea = (dx*rightX+dz*rightZ)/Math.max(4,Math.hypot(dx,dz)) *
    (1-2*ramp((gap+1.5)/3)) * detail;
  const sheltered = inside ? .22 : 1;
  const gain = sheltered * (screen ? .22 : 1) * (night ? .81 : 1);
  const breeze = .46+.54*ramp(wind/19);
  const trees = nearest.biome==='mountain' ? 1.33 : nearest.biome==='beach' ? .18 : .79;
  const surf = (.067*(1-detail) + detail*(.033+.188*openWater))*(1-.6*rain);
  return {
    frequency: inside ? 980 : 6200 + detail*7400,
    surf: [surf*gain,towardSea*.64],
    canopy: [gain*detail*trees*breeze*.205*(1-openWater)*(1-rain),-towardSea*.41],
    rain: [gain*rain*(.105+.103*detail),0]
  };
}

// Reuse the billboard AudioContext. Only fetch sounds that enter the mix.
// Stop silent loops after their tail instead of keeping a phone's mixer busy.
export function natureBus(context,master,failed) {
  const filter=context.createBiquadFilter();
  filter.type='lowpass';
  filter.Q.value=-.7;
  filter.connect(master);
  const tracks=Object.entries(sources).map(([name,url])=>{
    const fader=context.createGain();
    fader.gain.value=0;
    const pan=context.createStereoPanner?.();
    if (pan) { fader.connect(pan); pan.connect(filter); }
    else fader.connect(filter);
    return {name,url,fader,pan,volume:0};
  });
  function set(param,target,seconds) {
    // Quantise automation, not listener updates. A final update before the
    // rendering loop pauses must apply immediately, especially near the memorial.
    target=Math.round(target*1000)/1000;
    if (param.goal===target) return;
    param.goal=target;
    param.setTargetAtTime(target,context.currentTime,seconds);
  }
  function stop(t) {
    clearTimeout(t.stop);
    t.stop=null;
    t.sound?.stop();
    t.sound?.disconnect();
    t.sound=null;
  }
  function play(t) {
    if (t.sound || t.loading || t.failed || !t.volume) return;
    if (!t.buffer) {
      t.loading=true;
      fetch(t.url).then(response=>{
        if (!response.ok) throw Error('Sound unavailable');
        return response.arrayBuffer();
      }).then(data=>context.decodeAudioData(data)).then(buffer=>{
        t.buffer=buffer;
        t.loading=false;
        play(t);
      }).catch(()=>{
        t.failed=Boolean(t.volume);
        t.loading=false;
        if(t.volume)failed?.();
      });
      return;
    }
    const node=context.createBufferSource();
    node.buffer=t.buffer;
    node.loop=true;
    node.connect(t.fader);
    t.fader.gain.cancelScheduledValues(context.currentTime);
    t.fader.gain.setValueAtTime(0,context.currentTime);
    t.fader.gain.goal=0;
    set(t.fader.gain,t.volume,.42);
    node.start(0,context.currentTime%t.buffer.duration);
    t.sound=node;
  }
  return (listener,instant=false)=>{
    const mix=listener && listenAt(listener);
    if(mix)set(filter.frequency,mix.frequency,.19);
    for (const t of tracks) {
      const value=mix?.[t.name];
      t.volume=value && value[0]>.002 ? value[0] : 0;
      if(!t.volume){
        if (instant && !listener) t.failed=false;
        if(!t.sound)continue;
        if(instant || !mix)stop(t);
        else if(!t.stop){
          set(t.fader.gain,0,.26);
          t.stop=setTimeout(()=>stop(t),1800);
        }
        continue;
      }
      if(t.stop){ clearTimeout(t.stop); t.stop=null; }
      if(t.pan)set(t.pan.pan,value[1],.145);
      play(t);
      if(t.sound)set(t.fader.gain,t.volume,.31);
    }
  };
}
