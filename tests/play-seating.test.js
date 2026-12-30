import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {freeWalker} from '../src/free-walk.js';
import {makeLandmarks} from '../src/models.js';
import {walkRooms,createWalkRooms} from '../src/walk-rooms.js';
import {createCampusHall} from '../src/walk-campus.js';

test('chair marks match real cushions and exclude occupied places in the classroom and campus',()=>{
  const map=makeLandmarks(()=>{}),street={sample:()=>null};
  const hall=createCampusHall(map,street);
  const rooms=createWalkRooms(map,hall.ground);
  for(const id of ['school','hospital','airport','market','fire','police','office','village-store','campus']){
    const r=walkRooms.find(s=>s.place.id===id);
    const campus=!r;
    if(r)rooms.update(new Vector3().copy(r.landing),r.island.id,false);
    else hall.hall.visible=true;
    const shell=campus?hall.hall.children.find(c=>c.userData.visitorSeats):rooms.shell;
    const seats=shell.userData.visitorSeats;
    if(id==='school')assert.equal(seats.length,3);
    const base=shell.position.clone();
    if(campus)base.add(hall.hall.position);
    const floor=shell.userData.floorHeight;
    const resident=seats.map(s=>({feet:new Vector3(s.x+base.x,floor,s.z+base.z)}));
    const area=campus?'soochow':r.island.id;
    let found;
    for(const {feet} of resident){
      for(let i=0;i<16;i++){
        const p=feet.clone();
        p.x+=.65*Math.cos(i*Math.PI/8);p.z+=.65*Math.sin(i*Math.PI/8);
        if(!rooms.ground.sample(p.x,p.z,p.y,area))continue;
        rooms.update(p,area,false);
        found=rooms.seat(p,[],[],hall.hall);
        if(found){
          assert.ok(seats.some(s=>s.x+base.x===found.x&&s.z+base.z===found.z&&s.height===found.height));
          assert.equal(rooms.seat(p,resident,[],hall.hall),undefined);
          break;
        }
      }
      if(found)break;
    }
    assert.ok(found,id);
    rooms.update(null);
  }
  hall.dispose();
});

test('standing returns to the public aisle before walking; wheelchair visitors keep their own position',()=>{
  for(const reduced of [false,true])for(const usesWheelchair of [true,false]){
    const ground={sample:(x,z)=>z<.5?null:{area:'inside',y:1.7}};
    const w=freeWalker(ground,{reset(){}});
    const chair={x:0,z:0,heading:Math.PI,height:.22};
    w.setAvatar({usesWheelchair});
    w.arrive({x:0,z:.66,y:1.7,heading:0,area:'inside'});
    w.setPose('sit',.26,0,chair);
    for(let i=0;i<22;i++)w.step(.02,reduced);
    assert.equal(w.feet.z,usesWheelchair ? .66:0);
    w.setPose(null);
    for(let i=0;i<22;i++)w.step(.02,reduced);
    assert.equal(w.feet.z,.66);
    w.setPose('sit',.26,0,chair);
    for(let i=0;i<22;i++)w.step(.02,reduced);
    w.held.add('back');w.step(.05,reduced);
    assert.ok(w.feet.z>.66);
  }
});
