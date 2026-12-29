import {Color, Group, InstancedMesh, MathUtils, MeshStandardMaterial, Object3D, Vector3} from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {residentsById} from './citizens.js';
import {loadCloseModel} from './close-models.js';
import {cozyLook} from './cozy-looks.js';
import {buildCozyPerson, disposeCozyPerson, poseCozyPerson} from './cozy-people.js';
import {guestResident} from './guest-resident-looks.js';
import {buildGuestResident} from './guest-residents.js';
import {residentAppearance} from './resident-appearance.js';
import {expression, walkingStyle} from './resident-manner.js';
import {mountWheelchair, rollWheelchair, wheelchairModel} from './wheelchair-art.js';

const visitor={id:'campus-visitor',kind:'scenery'};
const visitorLook={body:'classic',face:'sunny',hair:'tousled',top:'sweater',bottom:'cargo',shoes:'sneakers'};
const visitorColours={index:3,shirt:'#288683',skin:'#e8b189',hair:'#51362b'};
const origin=new Vector3();
const turn=Math.PI*2;
const height=1.28;
function ignorePointer(){}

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
  const gait={angle:0,phase:0,motion:0,grade:0,style:walkingStyle(person),gesture:{}};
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
    const mode=rig.chair?'chair':'walk';
    expression(gait,seconds,appearance.index,mode,reduced);
    group.updateWorldMatrix(true,false);
    if(rig.pose)rig.pose(origin,gait,height/guest.height,profile.outfit?appearance.shirt:null,mode);
    else poseCozyPerson(rig,origin,gait,height/1.075,appearance.shirt,mode);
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

  function update(feet,heading,distanceMoved,dt,visible,still){
    if(disposed)return;
    const rise=group.visible?feet.y-group.position.y:0;
    group.visible=visible;
    if(!visible)return;
    group.position.copy(feet);
    // The wardrobe faces +Z. The walking camera faces -Z at zero.
    group.rotation.y=Math.PI-heading;
    reduced=still;
    seconds+=dt;
    const distance=distanceMoved>0 && distanceMoved<1?distanceMoved:0;
    // Only actual translation advances the legs. Turning in place, hitting
    // a wall and taking a lift cannot drive a new step or roll the wheels.
    gait.phase=(gait.phase+distance*turn/gait.style.stride)%turn;
    gait.motion=distance?1:Math.max(0,gait.motion-dt*9);
    gait.grade=distance?MathUtils.clamp(rise/distance,-.38,.38):0;
    if(person.usesWheelchair)rollWheelchair(gait,distance,rise,distanceMoved<1);
    loading??=load();
    pose();
  }

  return {
    group,update,id:resident?.id??null,
    get ready(){return loading??=(disposed?Promise.resolve():load());},
    dispose(){
      if(disposed)return;
      disposed=true;
      group.removeFromParent();
      group.visible=false;
      removePack?.();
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
