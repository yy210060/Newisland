import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from 'three';
import { ridePlan } from '../src/bridge-rides.js';
import { residents } from '../src/citizens.js';
import { dailyPosition, seatOf } from '../src/daily-activity.js';
import { buildInterior, interiorShell, interiorWall } from '../src/interior-art.js';
import { groundById } from '../src/islands.js';
import { residentSchedule } from '../src/life-data.js';
import { createPetMovement } from '../src/pet-motion.js';
import { buildingAccess, placesById } from '../src/places.js';
import { footPath, pathDistance, railItinerary, walkLoop, walkPosition } from '../src/routes.js';
import { entranceLine, terraceBase, terraces, treadHeight } from '../src/terraces.js';
import { createWalkers } from '../src/walkers.js';

const epoch=Date.UTC(2026,11,30);
const doors=Object.entries(terraces);
const position=p=>new Vector3(...p);

test('residents step on each tread in both directions and wheelchairs use both runs of every ramp',()=>{
  const walkers=createWalkers({});
  walkers.setRain(true); // Walk even on the longer routes, without greeting stops.
  const shoes=walkers.group.children.find(m=>m.userData.walker==='limbs'&&m.geometry.type==='IcosahedronGeometry');
  const matrix=new Matrix4(), vertex=new Vector3(), vertices=shoes.geometry.attributes.position;
  for(const ramp of [false,true]) for(const entering of [false,true]){
    const people=residents.filter(p=>!!p.usesWheelchair===ramp);
    for(let first=0;first<doors.length;first+=people.length){
      const runs=doors.slice(first,first+people.length).map(([name,t],i)=>{
        const person=people[i], island=groundById.get(t.island);
        const [from,destination]=entering?['tower',name]:[name,'tower'];
        const duration=pathDistance(footPath(from,destination,true,ramp))/1.5*1000;
        const startsAt=entering?epoch-duration:epoch;
        const state={id:person.id,phase:'commute-shop',from,destination,startsAt,endsAt:startsAt+duration};
        const path=entranceLine(t,ramp).map(position);
        return {state,island,index:walkers.targets.findIndex(v=>v.person===person),t,path,length:pathDistance(path),seen:new Set()};
      });
      walkers.setLife({states:runs.map(r=>r.state)});
      const step=ramp?100:40, max=Math.ceil(Math.max(...runs.map(r=>r.length))/1.5*1000/step)*step;
      for(let ms=0;ms<=max;ms+=step){
        const elapsed=entering?max-ms+.01:ms;
        walkers.update(ms/1000,epoch+(entering?-elapsed:elapsed));
        for(const {state,island,index,t,path,length,seen} of runs){
          const travel=elapsed*.0015;
          if(travel>length)continue;
          const p=walkers.lookup(state.id);
          const q=p.clone().sub(new Vector3(island.x,0,island.z));
          assert.ok(q.distanceTo(walkPosition(path,travel/length))<.001,t.island);
          assert.equal(walkers.mode(state.id),'ground');
          if(ramp){
            if(q.x>t.first&&q.x<t.last)seen.add(q.z<t.runZ+t.gap/2?0:1);
          } else if(q.z>=t.top&&q.z<t.bottom-.32){
            seen.add(Math.floor((q.z-t.top)*t.steps/(t.bottom-.32-t.top)));
            // Sample the rendered shoes, including the toe, not just the hip.
            let low=Infinity;
            for(const side of [0,1]){
              shoes.getMatrixAt(index*2+side,matrix);
              for(let v=0;v<vertices.count;v++){
                vertex.fromBufferAttribute(vertices,v).applyMatrix4(matrix);
                low=Math.min(low,vertex.y-treadHeight(t,vertex.z-island.z));
              }
            }
            assert.ok(low>-.012 && low<.06,t.island+' sole clearance '+low);
          }
        }
      }
      for(const {seen,t} of runs) assert.equal(seen.size,ramp?2:t.steps,t.island);
    }
  }
});

test('two raised endpoints share the original commute window without cycling on landings or skipping the last steps',()=>{
  const walkers=createWalkers({});
  for(const number of [17,19,23,24]){
    const p=residents[number-1], {phases}=residentSchedule(p);
    const duration=phases[2][0]-phases[1][0];
    const state={...p,phase:'commute-work',from:p.home,destination:p.job.at,startsAt:epoch,endsAt:epoch+duration};
    walkers.setLife({states:[state]});
    const seen=new Set();
    for(const start of [6500,duration-8000]){
      let last;
      for(let time=start;time<Math.min(start+8000,duration);time+=80){
        walkers.update(time/1000,epoch+time);
        const point=walkers.lookup(p.id), mode=walkers.mode(p.id);
        if(last)assert.ok(point.distanceTo(last)<=.19201,p.id+' at '+time);
        last=point.clone();
        seen.add(mode);
        for(const id of [state.from,state.destination]){
          const t=terraces[id], g=groundById.get(t.island);
          if(Math.abs(point.x-g.x-t.x)<.3 && point.z-g.z>=t.door && point.z-g.z<=t.bottom+.1){
            assert.equal(mode,'ground');
            seen.add(id);
          }
        }
      }
    }
    assert.ok(seen.has(state.from)&&seen.has(state.destination));
    assert.equal(seen.has('bike'),!p.usesWheelchair);
    walkers.update(duration/1000,epoch+duration-1);
    assert.ok(walkers.lookup(p.id).distanceTo(footPath(state.from,state.destination,true,p.usesWheelchair).at(-1))<.00241);
  }
});

test('seats, workplaces and wheelchair spaces stay on the raised floor up to both door transitions',()=>{
  const point=new Vector3();
  for(const [index,p] of residents.entries()) for(const phase of ['work','hobby']){
    const destination=phase==='work'?p.job.at:p.hobby;
    if(!terraces[destination])continue;
    const state={id:p.id,phase,destination,startsAt:0,endsAt:30000};
    const place=placesById.get(destination), g=groundById.get(place.island);
    const door=position(buildingAccess(place).door).add(new Vector3(g.x,0,g.z));
    assert.equal(door.y,terraceBase+terraces[destination].rise);
    if(p.usesWheelchair)assert.equal(seatOf(state),null);
    for(const time of [0,700,2100,3450,5000,15000,27100,30000]){
      dailyPosition(state,time/1000,time,{},index,point);
      assert.ok(Math.abs(point.y-door.y)<.001,destination+' '+p.id);
      if(!time||time===30000)assert.ok(point.distanceTo(door)<.001);
      if(destination==='school'||destination==='hospital')assert.ok(point.z<=door.z+.001);
    }
  }
});

test('the school and clinic paths pass through the actual doorway before turning, clear of desks and seat backs',()=>{
  const point=new Vector3();
  for(const destination of ['school','hospital']){
    const place=placesById.get(destination), g=groundById.get(place.island);
    const shell=interiorShell(place), obstacles=[], desks=[];
    const kit={lamp(){},part(shape,x,y,z,w,h,d){
      const desk=shape==='masonry' && (y===.54 || y===.69 || y===.73);
      if(!desk && !(shape==='cushion'&&h===.33) && !(shape==='box'&&h===.23))return;
      const box={x:x+shell.local[0],z:z+shell.local[1],w,d};
      obstacles.push(box);
      if(desk)desks.push(box);
    }};
    buildInterior(kit,place,0,0,[],()=>{},shell);
    interiorWall(kit,shell,0,'front');
    assert.equal(desks.length,destination==='school'?7:1);
    for(const [i,a] of desks.entries())for(const b of desks.slice(i+1)){
      assert.ok(Math.abs(a.x-b.x)>(a.w+b.w)/2 || Math.abs(a.z-b.z)>(a.d+b.d)/2);
    }
    const [doorX]=buildingAccess(place).door;
    for(const [index,p] of residents.entries())for(const phase of ['work','hobby']){
      if((phase==='work'?p.job.at:p.hobby)!==destination)continue;
      const state={id:p.id,phase,destination,startsAt:0,endsAt:30000};
      for(let ms=0;ms<=5000;ms+=25){
        dailyPosition(state,ms/1000,ms,{},index,point);
        const x=point.x-g.x, z=point.z-g.z;
        if(z>shell.local[1]+shell.size[1]*.51-.18)assert.ok(Math.abs(x-doorX)<.001);
        const buffer=p.usesWheelchair?.31:.15;
        assert.ok(!obstacles.some(b=>Math.abs(x-b.x)<b.w/2+buffer&&Math.abs(z-b.z)<b.d/2+buffer),p.id+' at '+[x,z]);
      }
    }
  }
});

test('rail connections use both accessible ramps and a scooter owner walks into school after parking',()=>{
  const walkers=createWalkers({followPoint:()=>new Vector3()});
  const chair=residents[14];
  const state={id:chair.id,phase:'commute-shop',from:'school',destination:'hospital',startsAt:epoch,endsAt:epoch+240000};
  const train=railItinerary(state,epoch,0,0,true);
  walkers.setLife({epoch,states:[state]});
  for(const [at,path] of [[epoch,train.out.path],[train.disembark+1000,train.back.path]]){
    const gate=at===epoch?'school':'hospital';
    const t=terraces[gate], g=groundById.get(t.island);
    const turn=path.findIndex(p=>p.x-g.x>t.last+.45&&Math.abs(p.z-g.z-t.runZ)<.001);
    assert.ok(turn>0);
    const now=at+1000*pathDistance(path.slice(0,turn+1))/2.4;
    walkers.update((now-epoch)/1000,now);
    assert.equal(walkers.mode(chair.id),'ground');
    assert.ok(walkers.lookup(chair.id).distanceTo(path[turn])<.001);
  }
  const rider=residents[1], {phases}=residentSchedule(rider);
  const start=epoch+phases[5][0], end=epoch+phases[6][0];
  const plan=ridePlan('tower','school',(end-start)/1000,0,true);
  const trip={id:rider.id,phase:'commute-hobby',from:'tower',destination:'school',startsAt:start,endsAt:end,
    garage:{owned:['classic'],selected:'classic'}};
  walkers.setLife({epoch,states:[trip]});
  walkers.update(10,start+1000*(plan.board+plan.park)/2);
  assert.equal(walkers.mode(rider.id),'motorcycle');
  walkers.setLife({epoch,states:[{...trip,phase:'hobby',from:'school',startsAt:end,endsAt:epoch+phases[7][0]}]});
  const arrival=start+plan.seconds*1000;
  walkers.update(plan.seconds-.5,arrival-500);
  assert.equal(walkers.mode(rider.id),'ground');
  assert.ok(walkers.transferring(rider.id));
  walkers.update(plan.seconds,arrival);
  assert.ok(walkers.lookup(rider.id).distanceTo(plan.exit.at(-1))<.001);
});

test('pets wait on the public ring through a switchback and resume following after the owner leaves',()=>{
  for(const [,t] of doors){
    const island=groundById.get(t.island);
    const loop=walkLoop(t.island), ramp=entranceLine(t,true).map(position);
    const move=createPetMovement({kind:'dog',island:t.island},0);
    const point=new Vector3(),offset=new Vector3(island.x,0,island.z);
    let waiting;
    for(let i=1;i<=900;i++){
      const owner=walkPosition(ramp,Math.max(0,Math.min(1,(900-i)/200))).add(offset);
      move(i*.08,owner,false,point);
      assert.ok(Math.abs(point.y-1.7)<.001);
      if(i===700)waiting=point.clone();
      if(i>700)assert.ok(waiting.distanceTo(point)<.01,t.island);
    }
    for(let i=901;i<=950;i++)move(i*.08,loop[0],false,point);
    assert.ok(point.distanceTo(waiting)>1,t.island);
  }
});
