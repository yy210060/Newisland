import {BoxGeometry,Color,InstancedMesh,Matrix4,MeshBasicMaterial} from 'three';
import {deckY,halfWidth,stops} from './west-bay.js';
import {westPassengerSchedule} from './west-bay-passengers.js';

// Read the same legs used for the people on the platforms. The queue ends
// at the door, not at departure. A resident replaces a regular passenger
// on that service, including when the crowd is outside the camera frustum.
export function platformCounter(){
  const service=westPassengerSchedule();
  const replacements=new Set();
  function count(seconds,journeys,epoch){
    service.update(seconds,epoch);
    replacements.clear();
    const waiting=stops.map(()=>0);
    let onboard=0;
    function add(plan){
      if(seconds<plan.start || seconds>=plan.end)return;
      const step=plan.steps.find(s=>seconds<s.end);
      if(step?.type==='ride')onboard++;
      if(step?.type==='wait'||step?.type==='board')waiting[step.stop]++;
    }
    // A resident may arrive before the regular's journey even starts.
    if(journeys)for(const {route} of journeys.values()){
      replacements.add(route.busDeparture);
      add(route);
    }
    for(const plan of service.plans)if(!replacements.has(plan.busDeparture))add(plan);
    return {waiting,onboard};
  }
  return count;
}

// The last metre of the bay is always marked. A pair of amber end bars
// indicates an approach, a continuous line means the bridge plate is down,
// and the two centre bars alone mean that boarding has finished.
export function bayIndication(state){
  if(!state.atStop)return state.remaining<=6?'arriving':'away';
  if(state.door>=1)return 'open';
  return state.t<state.arrive+1?'opening':'closing';
}

const warm=new Color('#ffe8b5'),idle=new Color('#51636a');
const amber=new Color('#ffb330'),mint=new Color('#50ffcd');
export function platformLights(){
  const width=8,offset=halfWidth+.048;
  const mesh=new InstancedMesh(new BoxGeometry(),new MeshBasicMaterial({toneMapped:false}),stops.length*width);
  mesh.name='west-bay-platform-lights';
  mesh.userData.transport='west-bus';
  const matrix=new Matrix4();
  for(const [stop,{x,z}] of stops.entries())for(let i=0;i<width;i++){
    const dz=(i-3.5)*.38;
    // Flush along the kerb, between the bus sill and tactile paving.
    if(stop===1)matrix.makeScale(.315,.012,.072).setPosition(x+dz,deckY+.008,z+offset);
    else matrix.makeScale(.072,.012,.315).setPosition(x+offset,deckY+.008,z+dz);
    mesh.setMatrixAt(stop*width+i,matrix);
  }
  let lastStop,lastPhase,lastNight;
  function update(state,night){
    const stop=state.atStop?state.stop:state.next;
    const phase=bayIndication(state);
    if(lastStop===stop && lastPhase===phase && lastNight===night)return;
    for(let i=0;i<mesh.count;i++){
      const site=Math.floor(i/width),edge=Math.abs(i%width-3.5);
      let light=night?warm:idle;
      if(site===stop && phase!=='away'){
        if(phase==='open')light=mint;
        else if(phase==='closing'?edge<1:edge>2)light=amber;
        else light=idle;
      }
      mesh.setColorAt(i,light);
    }
    mesh.instanceColor.needsUpdate=true;
    lastStop=stop;
    lastPhase=phase;
    lastNight=night;
  }
  return {mesh,update};
}
