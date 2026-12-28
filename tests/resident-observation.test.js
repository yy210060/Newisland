import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { residents, representatives, villageResidents } from '../src/citizens.js';
import { checkoutOffset, products, residentPhase, residentSchedule } from '../src/life-data.js';
import { residentOffset, travelPhase } from '../src/travel-schedule.js';
import { meetings } from '../src/neighbourhood.js';
import { outingPosition, overseasPosition } from '../src/travel-motion.js';
import { residentObservation as observe } from '../src/resident-observation.js';

const epoch = Date.UTC(2027,0,3);
const transit = { rider: (_, seat, point) => point };
const point = new Vector3();

test('all 50 residents: record the actual stop; purchases only after checkout, never on entry', () => {
  assert.equal(residents.length, 50);
  for (const [i,p] of residents.entries()) {
    const start = epoch + residentSchedule(p).span - residentOffset(i);
    for (const [offset,phase] of residentSchedule(p).phases) {
      const state = residentPhase(p,i,epoch,start + offset);
      assert.equal(state.phase,phase);
      const {startsAt,endsAt,destination:place} = state;
      assert.equal(observe(p,state,startsAt),null);
      assert.equal(observe(p,state,endsAt),null);
      if (phase==='shop') {
        const at = startsAt + checkoutOffset;
        assert.equal(observe(p,state,at-1),null);
        const product = products.findIndex(item => item.name === state.product);
        assert.deepEqual(observe(p,state,at),{kind:'shop',place,product,token:at});
        assert.deepEqual(observe(p,state,at+123),observe(p,state,at));
      } else if (phase==='work'||phase==='hobby') {
        const now = (startsAt+endsAt)/2;
        if (place==='wheel') assert.equal(observe(p,state,now),null);
        assert.deepEqual(observe(p,state,now,place==='wheel'?'wheel':null),{kind:phase,place,token:startsAt});
      } else if (phase.startsWith('commute-')) {
        assert.equal(observe(p,state,startsAt+100,'ground'),null);
        for (const mode of ['west-bus','rail','bike','motorcycle'])
          assert.deepEqual(observe(p,state,startsAt+100,mode),{kind:'ride',mode,token:startsAt});
      }
    }
  }
});

test('actual neighbour meals exclude preparations, service people and unrelated names', () => {
  const [host, guest] = villageResidents;
  const states = new Map([host,guest].map((p,i)=>[p.id,{id:p.id,phase:'sleep',startsAt:epoch-i*1000,endsAt:epoch+80000}]));
  const at = t => observe(host,states.get(host.id),epoch+t,null,meetings(states,epoch+t,false).get(host.id));
  assert.equal(at(4100),null);
  assert.deepEqual(at(13000),{kind:'friend',friend:guest.id,token:epoch});
  const now = epoch + 13000;
  assert.deepEqual(observe(guest,states.get(guest.id),now,null,meetings(states,now,false).get(guest.id)),
    {kind:'visit',friend:host.id,token:epoch-1000});
  assert.equal(observe(host,states.get(host.id),epoch,null,{partner:representatives[0],action:'meal'}),null);
  assert.equal(observe(guest,states.get(host.id),epoch),null);
  const play = ms => observe(host,states.get(host.id),epoch+24000+ms,null,
    { action:'walk', playing:true, elapsed:ms/1000, partner:guest });
  assert.deepEqual(play(9200),{kind:'friend',friend:guest.id,token:epoch+24000});
  assert.deepEqual(play(9200),play(9333));
});

test('duck pier and flight transfers are not rides; outbound and return have distinct tokens', () => {
  const p=residents[0];
  const duck={id:p.id,phase:'duck-outing',home:p.home,destination:'plaza',startsAt:epoch-30000,
    endsAt:epoch+160000,outing:{dock:epoch,from:epoch-30000,until:epoch+160000,seat:0}};
  function boat(s) {
    const now=epoch+s*1000;
    return observe(p,duck,now,outingPosition(duck,now,transit,point));
  }
  assert.equal(boat(3),null);
  assert.equal(boat(9).mode,'duck');
  assert.equal(boat(39).kind,'trip');
  assert.equal(boat(39).place,'plaza');
  assert.notEqual(boat(9).token,boat(55).token);
  assert.equal(boat(74),null);
  function tour(s) {
    const now=epoch+s*1000;
    const state={id:p.id,home:p.home,...travelPhase({start:epoch},now,p.home)};
    return observe(p,state,now,overseasPosition(state,now,transit,point));
  }
  assert.equal(tour(56),null);
  assert.equal(tour(64).mode,'plane');
  assert.equal(tour(153),null);
  assert.equal(tour(165).mode,'shuttle');
  assert.equal(tour(195),null);
  assert.deepEqual(tour(236),{kind:'trip',place:'souvenir-shop',token:epoch+235000});
  assert.notEqual(tour(165).token,tour(260).token);
  assert.notEqual(tour(64).token,tour(340).token);
});
