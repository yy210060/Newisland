import {
  Color,CylinderGeometry,Float32BufferAttribute,Group,InstancedMesh,MathUtils,
  Mesh,MeshBasicMaterial,Object3D,RingGeometry,SphereGeometry,Vector3
} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {seaLevel} from './ocean.js';
import {fishingWater} from './fishing-water.js';
import {createFishModel} from './fish-model.js';

const up=new Vector3(0,1,0);
const {clamp,lerp,smoothstep,damp}=MathUtils;
const tau=2*Math.PI;
const segments=16;

// One enamel float, visible against the sea at night as well as in sunlight.
function makeFloat(){
  const shapes=[];
  function part(shape,y,paint){
    const tint=new Color(paint),rgb=new Float32Array(shape.attributes.position.count*3);
    for(let i=0;i<rgb.length;i+=3)tint.toArray(rgb,i);
    shape.setAttribute('color',new Float32BufferAttribute(rgb,3));
    shapes.push(shape.translate(0,y,0));
  }
  part(new CylinderGeometry(.013,.018,.43,8),.127,0x122d39);
  part(new SphereGeometry(.106,16,12).scale(1,1.38,1),.055,0xfffae2);
  part(new SphereGeometry(.11,16,6,0,tau,0,Math.PI/2).scale(1,1.45,1),.055,0xf74127);
  part(new CylinderGeometry(.113,.112,.026,16),.052,0x203949);
  part(new CylinderGeometry(.022,.021,.064,8),.26,0xfff4bd);
  part(new SphereGeometry(.041,12,8),.353,0xff5122);
  const m=new Mesh(mergeGeometries(shapes),new MeshBasicMaterial({vertexColors:true,toneMapped:false}));
  m.name='shore-float';
  return m;
}

function clear(group){
  const resources=new Set();
  group.traverse(m=>{
    if(m.geometry)resources.add(m.geometry);
    if(m.material)resources.add(m.material);
    if(m.isInstancedMesh)resources.add(m);
  });
  group.removeFromParent();
  for(const resource of resources)resource.dispose();
  group.clear();
}

// Both ends of the fishing line are real world coordinates. Use a thin
// cylinder instead of a GL line so the line is legible on small screens.
function tackle(root){
  const line=new InstancedMesh(new CylinderGeometry(1,1,1,5),new MeshBasicMaterial({color:0xfff8ce,toneMapped:false}),segments);
  line.frustumCulled=false;line.name='shore-line';
  const rings=[0,1].map(()=>{
    const m=new Mesh(new RingGeometry(.94,1,46),new MeshBasicMaterial({color:0xe1ffff,transparent:true,depthWrite:false}));
    m.rotation.x=-Math.PI/2;m.renderOrder=4;
    return m;
  });
  const float=makeFloat();
  const spray=new InstancedMesh(new SphereGeometry(1,6,4),new MeshBasicMaterial({color:0xf4fff7}),10);
  spray.frustumCulled=false;
  const part=new Object3D(),prev=new Vector3(),next=new Vector3(),axis=new Vector3();
  root.add(float,line,...rings,spray);
  function thread(tip,to,sag){
    prev.copy(tip);
    for(let i=0;i<segments;i++){
      const t=(i+1)/segments;
      next.lerpVectors(tip,to,t);next.y-=4*t*(1-t)*sag;
      part.position.lerpVectors(prev,next,.5);
      const length=axis.subVectors(next,prev).length();
      part.quaternion.setFromUnitVectors(up,axis.normalize());
      part.scale.set(.009,length+.001,.009);
      part.updateMatrix();line.setMatrixAt(i,part.matrix);
      prev.copy(next);
    }
    line.instanceMatrix.needsUpdate=true;
  }
  function splash(point,time,pulse,bite,still){
    for(let i=0;i<2;i++){
      const m=rings[i];m.visible=!!point;
      if(!point)continue;
      const t=still?.26+i*.45:(time*.83+i*.5)%1;
      m.position.copy(point);m.position.y=seaLevel+.027;
      m.scale.setScalar(.15+t*(bite?.72:.38));
      m.material.opacity=(1-t)*.88;
    }
    spray.visible=!!point&&!still&&pulse<.48;
    if(!spray.visible)return;
    const u=pulse/.48;
    part.quaternion.identity();
    for(let i=0;i<10;i++){
      const angle=i*2.4,r=(.19+(i%4)*.078)*u;
      part.position.set(point.x+r*Math.cos(angle),seaLevel+.025+(.35+.18*(i%3))*u*(1-u)*2,point.z+r*Math.sin(angle));
      part.scale.set(.022,.046,.022).multiplyScalar(1-u);
      part.updateMatrix();spray.setMatrixAt(i,part.matrix);
    }
    spray.instanceMatrix.needsUpdate=true;
  }
  return {float,line,thread,splash};
}

export function shoreCast(scene,walker,site){
  const root=new Group();
  root.name='shore-angling';scene.add(root);
  const {float,line,thread,splash}=tackle(root);
  const lane=fishingWater(site),forward=new Vector3(Math.sin(site.heading),0,-Math.cos(site.heading));
  const right=new Vector3(-forward.z,0,forward.x),base=new Vector3(site.x,site.y,site.z);
  const tip=new Vector3(),end=new Vector3(),water=new Vector3(),from=new Vector3(),landing=new Vector3();
  const mouth=new Group();root.add(mouth);mouth.name='shore-catch';
  const rod={pitch:.42,load:0,reel:0},motion={pose:'fish',castMotion:rod};
  let time=0,phase,age=0,fish,subject,reach=100,wind=0,flash=10,release=false,closeUp=0;
  const aimAt=(out,d,s,y)=>{out.copy(base).addScaledVector(forward,d).addScaledVector(right,s);out.y=y;return out;};
  // A visitor can approach from anywhere in the interaction radius. Face
  // the actual cast, keeping its lane fixed even for an off-centre approach.
  const bearing=aimAt(new Vector3(),lane.distance,lane.side,walker.feet.y).sub(walker.feet).normalize();
  const across=new Vector3(-bearing.z,0,bearing.x);
  const heading=Math.atan2(bearing.x,-bearing.z);
  function specimen(species){
    if(species===subject)return;
    if(fish)clear(fish);
    subject=species;
    fish=createFishModel(species.id);
    const size=clamp(.262+species.length*.0019,.29,.48);
    fish.scale.setScalar(size);
    fish.position.x=1.39*size;
    mouth.add(fish);
  }
  function update(state,species,dt,still){
    time+=dt;age+=dt;flash+=dt;
    const next=state.phase;
    if(next!==phase){
      if(next==='caught'&&phase!=='reeling')aimAt(from,lane.near,lane.side,seaLevel);
      else from.copy(mouth.position);
      release=next==='ready'&&phase==='caught'&&!still;
      phase=next;age=0;
      if(['waiting','bite','reeling'].includes(phase))flash=0;
      if(phase==='casting'||phase==='waiting')reach=100;
    }
    const caught=phase==='caught',survey=phase==='survey',reeling=phase==='reeling';
    const wet=['waiting','bite','reeling'].includes(phase);
    if(release&&age>.63){flash=0;release=false;}
    const t=clamp(state.elapsed/.65,0,1);
    const cast=phase==='casting';
    const nextReach=still?state.reach:damp(reach,state.reach,13,dt);
    if(reeling)wind+=Math.max(0,reach-nextReach)*.21;
    reach=nextReach;
    const wiggle=still?0:Math.sin(time*4);
    const lift=caught?.95:reeling?.68+state.load*.002:wet?.49:.57;
    rod.pitch=cast&&!still?.54+.91*Math.sin(t*Math.PI)-.09*t:
      lift+(still?0:.016*wiggle+(reeling?.52*Math.exp(-age*9):0));
    rod.load=reeling?state.load:0;rod.reel=wind;
    walker.avatar?.update(walker.feet,heading,0,dt,true,still,motion);
    if(!walker.avatar?.rodTip?.(tip)){
      tip.copy(walker.feet).addScaledVector(bearing,.28+1.57*Math.cos(rod.pitch));
      tip.y+=.6+1.57*Math.sin(rod.pitch);
    }
    const r=survey?.5:clamp(reach/100,0,1);
    aimAt(water,lerp(lane.near,lane.distance,r),lane.side+(reeling?.1*wiggle:0),seaLevel);
    const dip=phase==='bite'?.285:reeling?.096:0;
    const bob=.028*wiggle;
    line.visible=!survey;
    float.visible=!survey&&!caught;
    if(cast){
      const u=smoothstep(t,.31,1);
      float.position.lerpVectors(tip,water,u);
      float.position.y+=1.35*Math.sin(u*Math.PI)-.61*(1-u);
    }else if(wet){
      float.position.copy(water);float.position.y+=bob-dip;
    }else{
      float.position.copy(tip);float.position.y-=.79;
    }
    float.rotation.z=wiggle*(reeling?.39:.09);
    mouth.visible=caught||survey||reeling||release;
    if(mouth.visible){
      if(!release)specimen(species);
      mouth.rotation.set(0,caught||release?-heading:-site.heading,0,'YXZ');
      if(caught||release){
        const u=still?1:smoothstep(age,0,release?.63:.69);
        if(release)landing.copy(water);
        else{
          landing.copy(walker.feet).addScaledVector(bearing,.99).addScaledVector(across,.11);
          landing.y+=1.22+.025*wiggle;
        }
        mouth.position.lerpVectors(from,landing,u);
        mouth.position.y+=(release?1.45:2.1)*Math.sin(u*Math.PI);
        mouth.rotation.z=release?-.65+u*.88:-.65+.05*wiggle;
      }else{
        mouth.position.copy(water);mouth.position.y+=.045+bob;
        if(survey)mouth.position.addScaledVector(right,-.39+.16*wiggle);
        mouth.rotation.y+=.15*wiggle;
        mouth.rotation.z=-.18+.09*wiggle;
      }
    }
    if(caught)end.copy(mouth.position);
    else end.copy(float.position).addScaledVector(up,.345);
    thread(tip,end,wet?.045*(1-state.load/100):.022);
    splash(wet||survey||release||flash<.48&&phase==='ready'?water:null,time,flash,phase==='bite',still);
    closeUp=still?+caught:damp(closeUp,Number(caught),5,dt);
  }

  const a=new Vector3(),b=new Vector3(),camera=new Vector3();
  function aim(view,focus,aspect,zoom=false){
    const portrait=aspect<.85,pier=site.id==='angling',survey=phase==='survey';
    const beach=site.habitat==='sand';
    const side=beach?.69:portrait?.93:1.54;
    const back=pier?1.45:beach?1.69:2.08;
    const height=pier?4.94:beach?2.67:2.98;
    camera.copy(walker.feet).addScaledVector(bearing,-back).addScaledVector(across,side);
    camera.y+=height;
    a.copy(walker.feet);a.y+=.46;
    aimAt(b,lane.distance,lane.side,seaLevel+.09);
    // Bisect the two sightlines, not the distance in metres. The nearby
    // visitor and far float stay in frame even with the long Tideport cast.
    focus.copy(camera).addScaledVector(a.sub(camera).normalize(),2.4).addScaledVector(b.sub(camera).normalize(),2.4);
    if(zoom||survey){
      aimAt(focus,(lane.near+lane.distance)/2,lane.side,seaLevel+.16);
      camera.copy(focus).addScaledVector(forward,pier?-1.765:-2.92).addScaledVector(right,pier?.17:1.05);
      camera.y=pier?3.35:focus.y+2.32;
      if(survey){
        camera.copy(focus).addScaledVector(forward,-1.93);
        camera.y+=1.44;focus.y-=.45;
      }
    }
    view.fov=portrait?58:46;
    if(closeUp>0){
      // Allow enough room for the long dolphinfish and for tall avatars.
      const distance=portrait?Math.max(1.24,.81/aspect):Math.max(1.1,1.06/aspect);
      a.copy(walker.feet).addScaledVector(bearing,-.78*distance).addScaledVector(across,1.76*distance);
      a.y+=1.9+.46*(distance-1);
      b.copy(walker.feet).addScaledVector(bearing,.62).addScaledVector(across,.27);b.y+=.77;
      camera.lerp(a,closeUp);focus.lerp(b,closeUp);
      view.fov=lerp(view.fov,portrait?59:50,closeUp);
    }
    view.position.copy(camera);
    view.aspect=aspect;view.near=.035;view.far=950;
    view.updateProjectionMatrix();view.lookAt(focus);
  }
  return {heading,update,aim,dispose(){clear(root);}};
}
