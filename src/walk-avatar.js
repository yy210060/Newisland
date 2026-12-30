import {Color, CylinderGeometry, Group, InstancedMesh, MathUtils, MeshStandardMaterial, Object3D, Vector3} from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {residentsById} from './citizens.js';
import {loadCloseModel} from './close-models.js';
import {cozyLook} from './cozy-looks.js';
import {buildCozyPerson, disposeCozyPerson, poseCozyPerson} from './cozy-people.js';
import {guestResident} from './guest-resident-looks.js';
import {buildGuestResident} from './guest-residents.js';
import {residentAppearance} from './resident-appearance.js';
import {expression, walkingStyle} from './resident-manner.js';
import {humanStep} from './human-gait.js';
import {entranceAt,stairFoot,stairRhythm} from './terrace-motion.js';
import {mountWheelchair, rollWheelchair, wheelchairModel} from './wheelchair-art.js';

const visitor={id:'campus-visitor',kind:'scenery'};
const visitorLook={body:'classic',face:'sunny',hair:'tousled',top:'sweater',bottom:'cargo',shoes:'sneakers'};
const visitorColours={index:3,shirt:'#288683',skin:'#e8b189',hair:'#51362b'};
const origin=new Vector3();
const turn=Math.PI*2;
const height=1.28;
function ignorePointer(){}

// One hand-held batch, created only when the visitor actually fishes.
// Its pivot is the forward hand, so breathing and wheelchair seating cannot
// separate the rod from the fingers.
function fishingRod(){
  const rod=new InstancedMesh(new CylinderGeometry(.5,.5,1,10),new MeshStandardMaterial({roughness:.57}),9);
  rod.name='walk-fishing-rod';
  rod.raycast=ignorePointer;
  const part=new Object3D(),tint=new Color();
  rod.count=0;
  function tube(z,length,width,color,reel=false){
    part.position.set(reel?-.031:0,reel?-.05:0,z);
    part.rotation.set(Math.PI/2,0,reel?Math.PI/2:0);
    part.scale.set(width,length,width);
    part.updateMatrix();
    rod.setMatrixAt(rod.count,part.matrix);
    rod.setColorAt(rod.count++,tint.set(color));
  }
  tube(-.032,.32,.037,'#ba7b47');
  tube(-.17,.04,.043,'#362d2a');
  tube(-.066,.063,.084,'#31465d',true);
  for(let i=0;i<3;i++){
    tube(.335+.42*i,.425,.023-.005*i,'#234058');
    tube(.531+.42*i,.036,.027-.005*i,'#f3b844');
  }
  return rod;
}

// Match foot contacts to the same stair treads as the residents. A player
// can climb on either side of the centreline, unlike a scheduled walker.
function plantShoes(gait,point,heading,scale,sample,shoes,probe){
  const site=entranceAt(point);
  let stairs;
  if(site&&Math.abs(point.x-site.x)<site.t.width/2){
    probe.copy(point).x=site.x;
    gait.angle=Math.PI-heading;
    stairs=stairRhythm(site,probe,gait);
    gait.angle=0;
  }
  const sin=Math.sin(heading),cos=Math.cos(heading);
  const stride=stairs?2*stairs.run:gait.style.stride;
  for(let i=0;i<2;i++){
    const side=i?1:-1,plant=shoes[i];
    const step=humanStep(gait.phase,side,gait.motion,stride/scale,plant.step);
    const reach=step.reach*scale,hip=side*.097*scale;
    // Only the two shoes of a moving, visible visitor sample the ground.
    // Reject off-path voids and adjacent road decks on different levels.
    const delta=sample(point.x+sin*reach-cos*hip,point.z-cos*reach-sin*hip)-point.y;
    plant.reach=step.reach;
    plant.height=Math.abs(delta)<.20?delta/scale:step.reach*gait.grade;
    plant.offset=0;
    plant.stair=stairs?.blend??0;
    if(stairs)stairFoot(stairs,side,point,scale,plant,step);
  }
  return shoes;
}

// A folding stool follows the seated visitor, never the free-look camera.
function foldingSeat(){
  const seat=new InstancedMesh(new RoundedBoxGeometry(1,1,1,1,.15),
    new MeshStandardMaterial({roughness:.58}),9);
  const part=new Object3D(),colour=new Color();
  seat.name='visitor-stool';
  seat.count=0;
  function piece(x,y,z,w,h,d,rx,tint){
    part.position.set(x,y,z);part.rotation.x=rx;
    part.scale.set(w,h,d);part.updateMatrix();
    seat.setMatrixAt(seat.count,part.matrix);
    seat.setColorAt(seat.count++,colour.set(tint));
  }
  for(let i=-1;i<=1;i++)piece(0,.253,i*.093,.32,.026,.09,0,'#c27e47');
  for(const side of [-1,1]){
    for(const angle of [-1,1])piece(side*(.12+.011*angle),.126,0,.02,.328,.02,.69*angle,'#23585c');
    piece(0,.015,side*.095,.29,.024,.024,0,'#274245');
  }
  return seat;
}

// A golden satchel and an open-book patch distinguish the visitor from
// every claimable resident. All pieces follow the chest in one draw.
function visitorPack(chest){
  const pack=new InstancedMesh(new RoundedBoxGeometry(1,1,1,1,.21),
    new MeshStandardMaterial({roughness:.78}),13);
  pack.name='campus-satchel';
  pack.castShadow=pack.receiveShadow=true;
  const part=new Object3D(),color=new Color();
  pack.count=0;
  function box(tint,x,y,z,w,h,d,angle=0){
    const index=pack.count++;
    part.position.set(x,y,z);
    part.rotation.z=angle;
    part.scale.set(w,h,d);
    part.updateMatrix();
    pack.setMatrixAt(index,part.matrix);
    pack.setColorAt(index,color.set(tint));
  }
  const leather='#914735';
  box('#d98432',0,-.021,-.169,.232,.284,.13);
  box('#ffbd50',0,.055,-.207,.232,.119,.083);
  box('#f5a63d',0,-.090,-.226,.18,.098,.048);
  for(const side of [-1,1]){
    box(leather,side*.09,.092,-.02,.028,.037,.26);
    box(leather,side*.102,.012,.115,.028,.175,.039,side*.15);
    box(leather,side*.077,.005,-.248,.024,.073,.014);
    box('#ffde88',side*.077,-.015,-.257,.018,.017,.009);
    box('#fff4d7',side*.023,.051,-.251,.043,.056,.012,side*.17);
  }
  chest.add(pack);
  return ()=>{
    pack.removeFromParent();
    pack.dispose();
    pack.geometry.dispose();
    pack.material.dispose();
  };
}

// This is a separate skeleton, never a reparented life-simulation actor.
// No credentials, nicknames, schedules or visitor records enter the scene.
export function createWalkAvatar(profile,invalidate){
  const resident=profile?.mine!==false && residentsById.get(profile?.id);
  const person=resident || visitor;
  const appearance=resident?residentAppearance(person,profile.outfit):visitorColours;
  const guest=guestResident(person);
  const group=new Group();
  group.name='walk-avatar';
  group.visible=false;
  // walkingStyle returns shared resident presets. Only this private copy
  // changes with the visitor's sprint speed.
  const style=walkingStyle(person), shoes=[{step:{}},{step:{}}],probe=new Vector3();
  const gait={angle:0,phase:0,motion:0,grade:0,style:{...style},gesture:{wave:0,lift:0}};
  let plants,rod,stool,fishing=false;
  let rig,loading,removePack,standIn,disposed=false,seconds=0,reduced=false;

  function pose(){
    if(!group.visible)return;
    if(standIn){
      standIn.begin();
      standIn.pose(0,origin,0,gait.phase,gait.motion,0,reduced?0:seconds);
      standIn.end();
      return;
    }
    if(!rig)return;
    if(gait.sit&&!gait.anchored&&!person.usesWheelchair&&!stool){stool=foldingSeat();group.add(stool);}
    if(stool){
      stool.visible=gait.sit>0&&!gait.anchored;
      stool.scale.y=Math.min(1,gait.sit*1.7);
    }
    const mode=rig.chair?'chair':gait.sit?'seat':'walk';
    expression(gait,seconds,appearance.index,mode,reduced);
    gait.gesture.pitch=fishing?.13:0;
    gait.gesture.reach=fishing?1:0;
    gait.gesture.tilt+=fishing?.11:gait.run*.13;
    group.updateWorldMatrix(true,false);
    if(rig.pose)rig.pose(origin,gait,height/guest.height,profile.outfit?appearance.shirt:null,mode,plants);
    else poseCozyPerson(rig,origin,gait,height/1.075,appearance.shirt,mode,plants);
    if(rod)rod.visible=fishing;
    if(fishing){
      if(!rod){rod=fishingRod();group.add(rod);}
      const bob=reduced?0:Math.sin(2.1*seconds);
      if(rig.arms){
        const inverse=1/rig.model.scale.y;
        const y=rig.ground+(.59+.012*bob)*inverse;
        rig.arms[0].solve(.081*inverse,y,.294*inverse);
        rig.arms[1].solve(-.012*inverse,y-.066*inverse,.248*inverse);
      }
      group.worldToLocal(rig.grip.getWorldPosition(rod.position));
      rod.rotation.x=-.32-.025*bob;
    }
  }

  async function load(){
    const [template,chair]=await Promise.all([
      loadCloseModel(guest?.model??'cozy-wardrobe'),
      person.usesWheelchair?loadCloseModel(wheelchairModel):null
    ]);
    if(disposed)return;
    if(guest && template)rig=buildGuestResident(template,person);
    if(!rig){
      const wardrobe=guest?await loadCloseModel('cozy-wardrobe'):template;
      if(disposed)return;
      const look=resident?cozyLook(person,appearance.index):visitorLook;
      if(wardrobe)rig=buildCozyPerson(wardrobe,person,look,appearance);
      if(rig && chair)mountWheelchair(rig,chair);
      if(rig && !resident)removePack=visitorPack(rig.chest);
    }
    if(rig){
      delete rig.model.userData.person;
      group.add(rig.model);
    }else{
      // Only on asset failure, never as a loading or zoom placeholder.
      const cast=await import('./scene-figures.js').catch(()=>null);
      if(disposed || !cast)return;
      standIn=cast.makeSceneFigures(group,[{role:'student',scale:height/.96}]);
    }
    group.traverse(node=>{if(node.isMesh)node.raycast=ignorePointer;});
    pose();
    invalidate?.();
  }

  function update(feet,heading,distanceMoved,dt,visible,still,motion){
    if(disposed)return;
    const rise=group.visible?feet.y-group.position.y:0;
    group.visible=visible;
    if(!visible)return;
    group.position.copy(feet);
    // The wardrobe faces +Z. The walking camera faces -Z at zero.
    group.rotation.y=Math.PI-heading;
    reduced=still;
    seconds+=dt;
    fishing=motion?.pose==='fish';
    gait.sit=motion?.sit??0;
    gait.seatHeight=motion?.seatHeight;
    gait.anchored=motion?.anchored;
    const distance=!fishing && !gait.sit && distanceMoved>0 && distanceMoved<1?distanceMoved:0;
    const pace=distance?(motion?.speed??1.42):0;
    gait.run=MathUtils.smoothstep(pace,1.46,2.46);
    gait.style.stride=style.stride*(1+.18*gait.run);
    gait.style.swing=style.swing*(1+.22*gait.run);
    // Only actual translation advances the legs. Turning in place, hitting
    // a wall and taking a lift cannot drive a new step or roll the wheels.
    gait.phase=(gait.phase+distance*turn/gait.style.stride)%turn;
    gait.motion=distance?Math.min(1,.38+pace*.62):still||fishing||gait.sit?0:Math.max(0,gait.motion-dt*9);
    const slope=distance?MathUtils.clamp(rise/distance,-.38,.38):0;
    gait.grade=still||!distance?slope:MathUtils.damp(gait.grade,slope,18,dt);
    plants=distance&&motion?.sample&&!person.usesWheelchair?
      plantShoes(gait,feet,heading,height/(guest?.height??1.075),motion.sample,shoes,probe):null;
    if(person.usesWheelchair)rollWheelchair(gait,distance,rise,distanceMoved<1);
    loading??=load();
    pose();
  }

  return {
    group,update,id:resident?.id??null,usesWheelchair:!!person.usesWheelchair,
    get ready(){return loading??=(disposed?Promise.resolve():load());},
    dispose(){
      if(disposed)return;
      disposed=true;
      group.removeFromParent();
      group.visible=false;
      removePack?.();
      if(stool){stool.removeFromParent();stool.geometry.dispose();stool.material.dispose();stool.dispose();}
      if(rod){
        rod.removeFromParent();
        rod.geometry.dispose();
        rod.material.dispose();
        rod.dispose();
      }
      if(rig)disposeCozyPerson(rig);
      if(standIn){
        group.children[0].material.dispose();
        for(const mesh of group.children){
          mesh.geometry.dispose();
          mesh.dispose();
        }
        group.clear();
      }
    }
  };
}
