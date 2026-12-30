import {Color, CylinderGeometry, Group, InstancedMesh, MathUtils, MeshStandardMaterial, Object3D, Vector3} from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {residentsById} from './citizens.js';
import {loadCloseModel} from './close-models.js';
import {cozyLook} from './cozy-looks.js';
import {lookHeight,occasionLook} from './look-design.js';
import {roomAvatar} from './room-avatar.js';
import {buildCozyPerson, disposeCozyPerson, poseCozyPerson} from './cozy-people.js';
import {guestResident} from './guest-resident-looks.js';
import {buildGuestResident} from './guest-residents.js';
import {residentAppearance} from './resident-appearance.js';
import {expression, walkingStyle} from './resident-manner.js';
import {makeLimb} from './character-rig.js';
import {humanStep} from './human-gait.js';
import {entranceAt,stairFoot,stairRhythm} from './terrace-motion.js';
import {mountWheelchair, rollWheelchair, wheelchairModel} from './wheelchair-art.js';

const visitor={id:'campus-visitor',kind:'scenery'};
const visitorLook={body:'classic',face:'sunny',hair:'tousled',top:'sweater',bottom:'cargo',shoes:'sneakers'};
const visitorColours={index:3,shirt:'#288683',skin:'#e8b189',hair:'#51362b'};
const origin=new Vector3();
const turn=Math.PI*2;
const roomActions=['sleep','read','meal','computer','plant'];
function ignorePointer(){}

// Draw one tapered rod, reel and crank in a single batch. The last joint
// is also the line socket, in the unrotated coordinates of the grip.
function fishingRod(){
  const mesh=new InstancedMesh(new CylinderGeometry(.5,.5,1,10),new MeshStandardMaterial({roughness:.52}),28);
  mesh.name='walk-fishing-rod';
  mesh.raycast=ignorePointer;
  mesh.frustumCulled=false;
  const part=new Object3D(),tint=new Color(),tip=new Vector3(),crank=new Vector3();
  const graphite='#162f43',gold='#ffba50',coral='#ef5429',cork='#c78746';
  const half=Math.PI/2;
  let index=0,previousLoad,previousReel;
  function tube(x,y,z,length,width,pitch,roll,color){
    part.position.set(x,y,z);
    part.rotation.set(pitch,0,roll);
    part.scale.set(width,length,width);
    part.updateMatrix();
    mesh.setMatrixAt(index,part.matrix);
    if(previousLoad===undefined)mesh.setColorAt(index,tint.set(color));
    index++;
  }
  tube(0,0,-.022,.294,.04,half,0,cork);
  tube(0,0,-.158,.036,.049,half,0,graphite);
  tube(0,0,-.126,.012,.044,half,0,gold);
  tube(0,0,.099,.048,.046,half,0,graphite);
  tube(0,0,.124,.012,.043,half,0,gold);
  // Spinning reel under the cork and an axle facing the other wrist.
  tube(0,-.024,-.065,.043,.021,0,0,graphite);
  tube(-.019,-.043,-.065,.119,.069,0,half,graphite);
  tube(-.04,-.043,-.065,.042,.073,0,half,gold);
  tube(-.076,-.043,-.065,.014,.083,0,half,coral);
  const fixed=index;
  function shape(pitch,load,reel){
    mesh.rotation.x=-pitch;
    const dy=.024*Math.cos(reel),dz=.024*Math.sin(reel);
    crank.set(-.127,-.043+dy,-.065+dz);
    if(reel!==previousReel){
      index=fixed;
      tube(-.085,-.043+dy/2,-.065+dz/2,.036,.016,reel,0,graphite);
      tube(crank.x,crank.y,crank.z,.084,.024,0,half,cork);
    }

    // Bend progressively toward the water under load, without shortening
    // the shaft. The red tip and line move together as tension changes.
    if(previousLoad!==load){
      index=fixed+2;
      tip.set(0,0,.13);
      for(let i=0;i<8;i++){
        const angle=(.095+.68*load/100)*((i+1)/8)**2;
        const dy=-.18*Math.sin(angle),dz=.18*Math.cos(angle);
        const width=.028-.0021*i;
        tube(0,tip.y+dy/2,tip.z+dz/2,.18,width,half+angle,0,graphite);
        tip.y+=dy;tip.z+=dz;
        if(i%2)tube(0,tip.y-dy*.11,tip.z-dz*.11,.0396,width+.005,half+angle,0,i===7?coral:gold);
      }
      mesh.count=index;
    }
    if(previousLoad!==load||previousReel!==reel)mesh.instanceMatrix.needsUpdate=true;
    previousLoad=load;
    previousReel=reel;
    mesh.updateMatrix();
    crank.applyMatrix4(mesh.matrix);
  }
  return {mesh,tip,crank,shape};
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
export function createWalkAvatar(profile,invalidate,outfitMode){
  const resident=profile?.mine!==false && residentsById.get(profile?.id);
  const person=resident || visitor;
  const height=1.28*lookHeight(person);
  let appearance=resident?residentAppearance(person,profile.outfit):visitorColours;
  let action,roomProp,wardrobeTemplate,chairTemplate,pack,occasion='daily';
  const guest=guestResident(person);
  const group=new Group();
  group.name='walk-avatar';
  group.visible=false;
  // walkingStyle returns shared resident presets. Only this private copy
  // changes with the visitor's sprint speed.
  const style=walkingStyle(person), shoes=[{step:{}},{step:{}}],probe=new Vector3();
  const gait={angle:0,phase:0,motion:0,grade:0,style:{...style},gesture:{wave:0,lift:0}};
  let plants,rod,stool,fishing=false,castMotion;
  const elbowL=new Vector3(.35,-1,-.2),elbowR=new Vector3(-.35,-1,-.2);
  const joint=new Vector3();
  let arms,shoulder;
  let rig,loading,removePack,standIn,disposed=false,seconds=0,reduced=false;

  function cast(){
    if(!rod){
      rod=fishingRod();
      group.add(rod.mesh);
    }
    const {mesh,crank}=rod;
    const bob=reduced?0:Math.sin(2.1*seconds);
    const pitch=castMotion?.pitch??.32+.025*bob;
    const load=MathUtils.clamp(castMotion?.load??0,0,100);
    const lift=MathUtils.smoothstep(pitch,.26,1.22);
    mesh.position.set(.083,.59+.012*bob+.104*lift,.247);
    if(rig){
      // The shoulder travels forward in a wheelchair and its height varies
      // between imported skeletons. Solve both wrists in that rig's axes.
      group.worldToLocal(shoulder.getWorldPosition(joint));
      mesh.position.set(.079+.004*lift,joint.y-.047+.087*lift+.009*bob,
        joint.z+.218-.035*lift);
      rig.model.worldToLocal(group.localToWorld(joint.copy(mesh.position)));
      arms[0].solve(joint.x,joint.y,joint.z,null,elbowL);
      group.worldToLocal(rig.grip.getWorldPosition(mesh.position));
    }
    rod.shape(pitch,load,castMotion?.reel??0);
    if(rig){
      rig.model.worldToLocal(group.localToWorld(joint.copy(crank)));
      arms[1].solve(joint.x,joint.y,joint.z,null,elbowR);
    }
  }
  function rodTip(target){
    if(!rod)return group.localToWorld(target.set(.083,1.05,1.75));
    return rod.mesh.localToWorld(target.copy(rod.tip));
  }
  // Keep the procedural stand-in attached to the same gear on GLB failure.
  const backupHands={beat:0,job:{perform(_tools,{left,right}){
    const scale=.96/height;
    const {mesh,crank}=rod;
    left(crank.x*scale,crank.y*scale,crank.z*scale);
    right(mesh.position.x*scale,mesh.position.y*scale,mesh.position.z*scale);
  }}};

  function dress(mode){
    if(!wardrobeTemplate||!person.design||guest||occasion===mode)return;
    const mannequin={...person,design:occasionLook(person.design,mode,person.wardrobe)};
    const next=residentAppearance(mannequin);
    const dressed=buildCozyPerson(wardrobeTemplate,mannequin,cozyLook(mannequin,next.index),next);
    if(!dressed)return;
    if(chairTemplate)mountWheelchair(dressed,chairTemplate);
    disposeCozyPerson(rig);
    rig=dressed;occasion=mode;appearance=next;
    arms=rig.arms;shoulder=rig.model.getObjectByName('upperArmL');
    delete rig.model.userData.person;
    rig.model.traverse(node=>{if(node.isMesh)node.raycast=ignorePointer;});
    group.add(rig.model);
  }

  function pose(){
    if(!group.visible)return;
    if(rod)rod.mesh.visible=fishing;
    if(!rig&&fishing)cast();
    if(standIn){
      standIn.begin();
      standIn.pose(0,origin,0,gait.phase,gait.motion,0,reduced?0:seconds,null,fishing?backupHands:null);
      standIn.end();
      return;
    }
    if(!rig)return;
    if(gait.sit&&!gait.anchored&&!person.usesWheelchair&&!stool){stool=foldingSeat();group.add(stool);}
    if(stool){
      stool.visible=gait.sit>0&&!gait.anchored;
      stool.scale.y=Math.min(1,gait.sit*1.7);
    }
    if(pack)pack.visible=!gait.inBed;
    if(person.design)dress(gait.inBed?'night':outfitMode?.()??'daily');
    if(rig.bag)rig.bag.visible=!action&&!fishing;
    const mode=gait.inBed?'rest':rig.chair?'chair':gait.sit?'seat':'walk';
    expression(gait,seconds,appearance.index,mode,reduced);
    const lift=fishing?MathUtils.smoothstep(castMotion?.pitch??.32,.26,1.22):0;
    gait.gesture.pitch=fishing?.13-.15*lift:action==='read'?.21:action&&!gait.inBed?.09:0;
    gait.gesture.reach=fishing?1:0;
    gait.gesture.tilt+=fishing?.11-.17*lift:gait.run*.13;
    group.updateWorldMatrix(true,false);
    if(rig.pose)rig.pose(origin,gait,height/guest.height,profile.outfit?appearance.shirt:null,mode,plants);
    else poseCozyPerson(rig,origin,gait,height/1.075,appearance.shirt,mode,plants);
    if(action){
      roomProp??=roomAvatar(group);
      roomProp.enact(action,rig,arms,shoulder,seconds,reduced);
    }else roomProp?.hide();
    if(fishing)cast();
  }

  async function load(){
    const [template,chair]=await Promise.all([
      loadCloseModel(guest?.model??'cozy-wardrobe'),
      person.usesWheelchair?loadCloseModel(wheelchairModel):null
    ]);
    if(disposed)return;
    if(guest && template)rig=buildGuestResident(template,person);
    if(rig){
      // Imported walkers expose the grip but keep their normal walk solvers
      // private. Capture bind rotations before the first gait update.
      const bone=name=>rig.model.getObjectByName(name);
      arms=['L','R'].map(side=>makeLimb(rig.model,bone('upperArm'+side),bone('lowerArm'+side),bone('hand'+side),elbowL));
    }
    if(!rig){
      const wardrobe=guest?await loadCloseModel('cozy-wardrobe'):template;
      if(disposed)return;
      const look=resident?cozyLook(person,appearance.index):visitorLook;
      if(wardrobe)rig=buildCozyPerson(wardrobe,person,look,appearance);
      if(rig && chair)mountWheelchair(rig,chair);
      if(rig&&resident){wardrobeTemplate=wardrobe;chairTemplate=chair;}
      if(rig && !resident){
        removePack=visitorPack(rig.chest);
        pack=rig.chest.getObjectByName('campus-satchel');
      }
    }
    if(rod)rod.mesh.removeFromParent();
    if(rig){
      arms??=rig.arms;
      shoulder=rig.model.getObjectByName('upperArmL');
      delete rig.model.userData.person;
      group.add(rig.model);
    }else{
      // Only on asset failure, never as a loading or zoom placeholder.
      const cast=await import('./scene-figures.js').catch(()=>null);
      if(disposed || !cast)return;
      standIn=cast.makeSceneFigures(group,[{role:'student',scale:height/.96}]);
    }
    if(rod)group.add(rod.mesh);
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
    action=roomActions.includes(motion?.pose)?motion.pose:null;
    gait.inBed=action==='sleep';
    fishing=motion?.pose==='fish';
    castMotion=motion?.castMotion;
    gait.sit=gait.inBed?0:motion?.sit??0;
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
    group,update,rodTip,id:resident?.id??null,usesWheelchair:!!person.usesWheelchair,
    get ready(){return loading??=(disposed?Promise.resolve():load());},
    dispose(){
      if(disposed)return;
      disposed=true;
      group.removeFromParent();
      group.visible=false;
      roomProp?.dispose();
      removePack?.();
      if(stool){stool.removeFromParent();stool.geometry.dispose();stool.material.dispose();stool.dispose();}
      if(rod){
        rod.mesh.removeFromParent();
        rod.mesh.geometry.dispose();
        rod.mesh.material.dispose();
        rod.mesh.dispose();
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
