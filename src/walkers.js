import {officeHours,talkAtWork} from './shift-chat.js';
import {soloMeal,onShift} from './resident-day.js';
import { reusePose, shiftParts } from './pose-budget.js';
import { expression, seatHeight, walkingStyle, turnResident } from './resident-manner.js';
import {residentProps} from './resident-props.js';
import { handsets } from './handset.js';
import { ridgePlanner } from './ridge-timetable.js';
import { mountainVisits } from './ridge-trips.js';
import { scenicShuttle } from './sky-shuttle.js';
import {residentObservation} from './resident-observation.js';
import {addEntry} from './resident-journal.js';
import {bodyRadius} from './crowd-space.js';
import {passingSpace,walkingGrade} from './foot-traffic.js';
import {residentBus} from './resident-west-bay.js';
import { entranceAt, stairRhythm, stairFoot } from './terrace-motion.js';
import { createParking } from './parking.js';
import { onSharedBike, ridePlan, ridePosition, steerBike } from './bridge-rides.js';
import { makeMotorcycle } from './motorcycle.js';
import { meetings, shoreCompanion, strollCompanion, visitPosition } from './neighbourhood.js';
import { curledPet } from './sleeping-pet.js';
import { positionInSuite, roomDirection, homeActivity } from './resident-home.js';
import { mapSkeleton, poseMapSide } from './map-skeleton.js';
import { createUmbrellas } from './rain-gear.js';
import { bikeProgress, bikeTopSpeed } from './commute.js';
import { advanceGait, petScale, petStride, quadrupedStep, standingScale, walkingRate } from './walking-animation.js';
import { bodyStep, humanStep } from './human-gait.js';
import { lookHeight } from './look-design.js';
import { residentAppearance } from './resident-appearance.js';
import { followLeaf, petPosture } from './pet-activities.js';
import { lookUp } from './pet-recognition.js';
import { driftingLeaves } from './pet-leaf.js';
import { gardenCat } from './pet-home.js';
import { createPetMovement } from './pet-motion.js';
import { makeCozyPets } from './cozy-pets.js';
import { makeCozyPeople } from './cozy-people.js';
import { rollWheelchair } from './wheelchair-art.js';
import { petAppearance } from './pet-appearance.js';
import { outingPosition, overseasPosition } from './travel-motion.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { animals, outfits, representatives, residents, residentsById, servicePeople } from './citizens.js';
import { footPath, usesPromenade, pathDistance, railItinerary, railPosition, residencePosition, residenceSleepPosition, walkLoop, walkPosition } from './routes.js';
import { placesById } from './places.js';
import { groundById } from './islands.js';
import { onCivicLink } from './civic-access.js';
import { dailyPosition, seatOf, seatProgress } from './daily-activity.js';
import { surfaceMode } from './trips.js';
import { bridgeLiftAt } from './bridges.js';

import { residentPhase, shopState } from './life-data.js';
import { streetGreetings } from './street-greetings.js';
import { residentGesture, petGesture } from './life-gestures.js';
import { serviceState } from './service-clock.js';
import { firefighterPosition, firefighterRiding, officerPosition, dutyFacing, dutyGesture, positionCase } from './service-routes.js';

const movingRepresentatives = representatives.filter(person => !person.staticExhibit);
const people = [...movingRepresentatives, ...residents, ...servicePeople];
const material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .86 });
const shape = new THREE.IcosahedronGeometry(.5, 1);
const face = new THREE.SphereGeometry(.5, 10, 7);
const jacket = new RoundedBoxGeometry(1, 1, 1, 1, .18);
const box = new THREE.BoxGeometry(1, 1, 1);
const footShape = new THREE.CylinderGeometry(.5, .5, 1, 7);
const hiddenInstance = new THREE.Matrix4().makeScale(0, 0, 0);

function makeBatch(scene, geometry, count, type) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.userData.walker = type;
  mesh.frustumCulled = false;
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 145);
  scene.add(mesh);
  return mesh;
}

function setPart(batch, index, temp, color, paint, world, w, h, d, x, y, z, turn = 0, lie = 0) {
  temp.position.set(world.x + x, world.y + y, world.z + z);
  temp.rotation.set(lie, turn, 0, 'YXZ');
  temp.scale.set(w, h, d);
  temp.updateMatrix();
  batch.setMatrixAt(index, temp.matrix);
  batch.setColorAt(index, color.set(paint));
}

function personAt(person, index, now, activitySeconds, state, result, trip) {
  const stroll = activitySeconds * walkingRate;
  if (person.kind === 'representative') {
    if(person.island==='justice') {
      const path=footPath('justice:6','justice-portico',true,person.usesWheelchair||person.id==='figure-4');
      const t=(stroll/36+index*.41)%2;
      return walkPosition(path,Math.min(t,2-t),result);
    }
    return walkPosition(walkLoop(person.island), (stroll / (29 + index % 4 * 5) + index * .184) % 1, result);
  }
  if (!state) return walkPosition(walkLoop(person.island), (stroll / 34 + index * .22) % 1, result);
  const elapsed = Math.max(0, now - state.startsAt);
  const progress = THREE.MathUtils.clamp(elapsed / (state.endsAt - state.startsAt), 0, 1);
  if (state.phase.startsWith('commute')) {
    const seconds = (state.endsAt - state.startsAt) / 1000;
    const start = trip.enter / seconds, end = 1 - trip.exit / seconds;
    if (progress < start) return residencePosition(state, 1 - progress / start, result);
    if (progress > end) return residencePosition(state, (progress - end) / (1 - end), result);
    const path = trip.path;
    const bike = trip.mode === 'bike' && !trip.train;
    const step = (progress - start) / (end - start);
    return walkPosition(path, bike ? bikeProgress(path, step, seconds * (end - start), !!person.shop) : step, result);
  }
  if (state.phase === 'sleep') return residenceSleepPosition(state.floor, state.home, state.room, result);
  const place = placesById.get(state.destination);
  const island = groundById.get(place?.island);
  if (!island || !place) return walkPosition(walkLoop(person.island), index * .023, result);
  const r = state.phase === 'work' ? .4 : .95;
  const motion = state.phase === 'shop' || state.phase === 'hobby' ? stroll * .65 : Math.min(stroll, 10) * .16;
  return result.set(island.x + place.local[0] + Math.cos(motion + index) * r, 1.70, island.z + place.local[1] + place.size[1] * .57 + Math.sin(motion + index) * r * .6);
}

// Model scale is an identity property, independent of the clock, camera and pose.
export function residentScale(person) {
  return (person.usesWheelchair ? 1 : standingScale)*lookHeight(person);
}

export function roadBlocked(id,point,forward,positions,modes) {
  if(!forward) return false;
  for(const [other,p] of positions) {
    if(other===id || Math.abs(point.y-p.y)>.65) continue;
    const dx=p.x-point.x, dz=p.z-point.z;
    const ahead=dx*forward.x+dz*forward.z;
    if(ahead<=0 || ahead>1.55) continue;
    const lateral=Math.abs(dx*forward.z-dz*forward.x);
    if(lateral<(modes.get(other)==='motorcycle'?.4:.53)) return true;
  }
  return false;
}

export function createWalkers(transit, invalidate, signals) {
  const group = new THREE.Group();
  const count = people.length;
  const appearances = people.map(person => residentAppearance(person));
  const heads = makeBatch(group, face, count, 'people');
  const bodies = makeBatch(group, jacket, count, 'people');
  const legs = makeBatch(group, footShape, count * 2, 'limbs');
  const calves = makeBatch(group, footShape, count * 2, 'limbs');
  const forearms = makeBatch(group, footShape, count * 2, 'limbs');
  const hands = makeBatch(group, face, count * 2, 'limbs');
  const shoes = makeBatch(group, shape, count * 2, 'limbs');
  const hats = makeBatch(group, footShape, count, 'people');
  const wheels = makeBatch(group, footShape, count * 2, 'limbs');
  const spokes = makeBatch(group, footShape, count * 2, null);
  const bicycleFrame = makeBatch(group, footShape, count * 3, null);
  const arms = makeBatch(group, footShape, count * 2, 'limbs');
  const kayaks = makeBatch(group, shape, count, null);
  const books = makeBatch(group, box, count, null);
  const paddles = makeBatch(group, footShape, count, null);
  // Only a failed wardrobe load needs these body parts. Start every slot
  // hidden so one failed resident never reveals an identity matrix at (0,0,0).
  const fallbackBatches = [heads, bodies, hats, legs, calves, forearms, hands, shoes, arms];
  for (const mesh of fallbackBatches) {
    for (let i=0; i<mesh.count; i++) mesh.setMatrixAt(i,hiddenInstance);
  }
  const riderBatches = [
    [1, [heads, bodies, hats, kayaks, books, paddles]],
    [2, [legs, calves, forearms, hands, shoes, wheels, spokes, arms]],
    [3, [bicycleFrame]]
  ];
  const petBody = makeBatch(group, shape, animals.length, 'animals');
  const petHead = makeBatch(group, shape, animals.length, 'animals');
  const petLeg = makeBatch(group, footShape, animals.length * 4, 'animal-limbs');
  const petPaw = makeBatch(group, shape, animals.length * 4, 'animal-limbs');
  const petEar = makeBatch(group, shape, animals.length * 2, 'animal-ears');
  const petTail = makeBatch(group, footShape, animals.length, null);
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(.15, 1), new THREE.MeshStandardMaterial({ color: '#bb633e' }));
  group.add(ball);
  const peopleAt = new Map(people.map(person => [person.id, new THREE.Vector3()]));
  const petsAt = new Map(animals.map(animal => [animal.id, new THREE.Vector3()]));
  const targets = [...people, ...animals].map(person => ({
    person, point:new THREE.Vector3(), feet:peopleAt.get(person.id)??petsAt.get(person.id), radius:0
  }));
  const petArt = makeCozyPets(group, animals, invalidate);
  const setUmbrella = createUmbrellas(group);
  const phones = handsets(group);
  const props=residentProps(group,count);
  const hand = new THREE.Vector3();
  const peopleArt = makeCozyPeople(group, people, appearances, invalidate);
  const coats = animals.map(petAppearance);
  const sleepers = new Map();
  const petMovement = animals.map(createPetMovement);
  const passers=[];
  const gardenPet = petMovement[animals.findIndex(pet => pet.id === gardenCat)];
  const leaves=driftingLeaves(group,animals.length);
  const peopleGait = people.map(person => ({ style:walkingStyle(person), skeleton: mapSkeleton(), angle: 0, phase: 0, motion: 0, pedal: 0,
    feet: [{ planted: false, x: 0, z: 0, reach: 0, offset: 0 }, { planted: false, x: 0, z: 0, reach: 0, offset: 0 }] }));
  const animalGait = animals.map(() => ({ angle: 0, phase: 0, motion: 0 }));
  const petNext = new THREE.Vector3();
  const temp = new THREE.Object3D();
  const color = new THREE.Color();
  const next = new THREE.Vector3(), heading = new THREE.Vector3();
  let epoch, travelEpoch, localEpoch, rain = false, lightRain = false, cold = false, states = new Map(), profiles = new Map(), companions = new Map();
  let outfitPreview = null;
  let compactMap=false, tracking;
  const mapCenter = new THREE.Vector3();
  const distant = (id,point) => compactMap && id!==tracking && id!==outfitPreview?.id &&
    point.distanceToSquared(mapCenter)>18*18;
  let cutaway = null, streetVisitor = null;
  let encounters = new Map();
  const showShuttle = scenicShuttle(group);
  const timetable = ridgePlanner();
  let ridgeVehicles;
  const greetings = streetGreetings(), colleagues=officeHours();
  const traffic = passingSpace();
  const caseItem = new THREE.Group();
  caseItem.name='police-found-bag';
  const panels = [[.33,.247,.19,0,.13,0,'#b77a43'],[.34,.046,.19,0,.244,0,'#7d512f'],
    [.028,.082,.033,-.068,.299,0,'#584235'],[.028,.082,.033,.068,.299,0,'#584235'],
    [.165,.032,.039,0,.341,0,'#584235'],[.043,.06,.02,0,.215,.096,'#ddbe69']];
  const bag = new THREE.InstancedMesh(box,material,panels.length);
  for (const [i,[w,h,d,x,y,z,c]] of panels.entries()) {
    temp.matrix.makeScale(w,h,d).setPosition(x,y,z);
    bag.setMatrixAt(i,temp.matrix);
    bag.setColorAt(i,color.set(c));
  }
  caseItem.add(bag);
  group.add(caseItem);
  const passBall = ball.clone();
  group.add(passBall);
  let railRiders = [];
  const trips = new Map(), railBookings = new Map();
  const b1=residentBus(), present=new Map();
  transit?.bay?.useResidentTrips?.(b1.journeys);
  const parking=createParking(group,signals);
  const transfers=new Set();

  const vehicles = new Map();
  const motorHeading = new THREE.Vector3();
  function mount(person,item,slot) {
    let vehicle=vehicles.get(person.id);
    const jacket=outfits[profiles.get(person.id)?.outfit ?? person.outfit]?.color;
    if(vehicle?.userData.product===item.id && vehicle.userData.jacket===jacket && vehicle.userData.coat===rain) return vehicle;
    if(vehicle) {
      group.remove(vehicle);
      vehicle.children.forEach(mesh=>mesh.geometry.dispose());
    }
    vehicle=makeMotorcycle(item.id,item.color,jacket,false,rain,slot%2===1);
    vehicle.userData.coat=rain;
    vehicle.userData.jacket=jacket;
    vehicle.userData.person=person;
    vehicle.userData.product=item.id;
    vehicles.set(person.id,vehicle);
    group.add(vehicle);
    return vehicle;
  }
  const modes = new Map();

  function update(seconds, now = Date.now(), reduced=false, sun=null, visitor=null, staff=null) {
    signals?.sense(seconds,reduced,peopleAt,modes,visitor);
    localEpoch ??= now;
    railRiders = [];
    for(const departure of railBookings.keys())if(departure<=now)railBookings.delete(departure);
    let playing = false, showFallback = false;
    for (const [i,person] of residents.entries()) {
      const state=states.get(person.id);
      if (state && now>=state.endsAt) states.set(person.id,{...residentPhase(person,i,epoch,now,travelEpoch),garage:state.garage});
    }
    b1.update(states,epoch,travelEpoch,now);
    present.clear();
    for(const [id,state] of states) present.set(id,b1.journeys.get(id)?.state??state);
    encounters = meetings(present,now,rain);
    const chats=colleagues(present,now,!reduced && group.visible);
    mountainVisits(encounters,present,now,timetable(epoch,travelEpoch,now),rain,epoch,ridgeVehicles);
    showShuttle(encounters,!!cutaway);
    traffic.begin(now,visitor,staff,residentsById.get(streetVisitor)?.usesWheelchair);
    passers.length=0;
    greetings.begin(now,!reduced && !cutaway && group.visible);
    transfers.clear();
    passBall.visible = false;
    phones.start();
    props.start();
    caseItem.visible = false;
    for (const [index, person] of people.entries()) {
      const point = peopleAt.get(person.id);
      const snapshot = states.get(person.id);
      const bay=parking.visit(person,snapshot,epoch,travelEpoch,rain,lightRain);
      const west=b1.journeys.get(person.id);
      const returning=west && west.state===west.home;
      const base=west?.state??snapshot;
      const state=returning?base:bay?.continuation?.activity?
        (west?{...bay.continuation.activity,endsAt:base.endsAt}:bay.continuation.activity):base;
      const continuing=!returning && bay?.continuation && now<state.startsAt;
      const meeting = encounters.get(person.id);
      const service = person.kind === 'service' ? serviceState(person.facility, epoch ?? localEpoch, now) : null;
      const scenicTravel = state?.phase === 'okinawa' || state?.phase === 'duck-outing';
      const profile = profiles.get(person.id);
      const travel = meeting?.excursion ? false : service ? ['outbound', 'return', 'patrol', 'respond'].includes(service.phase) : continuing || (state?.phase.startsWith('commute') ?? true);
      let trip = returning ? {enter:0,exit:7,mode:'ground',bridge:true} : continuing || !state ? null : trips.get(person.id);
      if (!returning && !continuing && state && travel && (trip?.startsAt !== state.startsAt || trip.endsAt!==state.endsAt ||
          trip.from!==state.from || trip.destination!==state.destination || trip.item!==bay?.item)) {
        const path = footPath(state.from, state.destination, true, person.usesWheelchair);
        const distance = pathDistance(path);
        const duration = (state.endsAt - state.startsAt) / 1000;
        // Keep a local errand on foot when a normal walk still fits the
        // booking. The wider village ring alone should not force a bike.
        const villageWalk = person.shop && state.phase==='commute-shop' && distance <= walkingRate*duration;
        const mode = villageWalk || usesPromenade(path) || state.from==='campus' || state.destination==='campus' ? 'ground' : surfaceMode({ distance, usesWheelchair: person.usesWheelchair, wet: rain, rainGear: profile?.rain });
        // Two switchbacks can require a little more time outside. Leave the
        // lobby earlier without changing the resident's departure or arrival.
        const homeTime=Math.min(7,duration*.30,person.usesWheelchair?Math.max(4.2,duration-distance/bikeTopSpeed):7);
        const enter=state.phase==='commute-work'?homeTime:0;
        const exit=state.phase==='commute-home'?homeTime:0;
        const item=bay?.item;
        const plan=item && ridePlan(state.from,state.destination,duration-enter-exit,bay.slot,bay.transfer,bay.rainRide);
        if(trip?.train && railBookings.has(trip.train.depart)){
          const {depart,slot}=trip.train;
          railBookings.set(depart,railBookings.get(depart)&~(1<<slot));
        }
        const train = !plan && railItinerary(state,epoch,enter,exit,person.usesWheelchair,railBookings);
        if(train && train.depart>now){
          const {depart,slot}=train;
          railBookings.set(depart,(railBookings.get(depart)??0)|(1<<slot));
        }
        const platform = train && {start:(train.arrive-epoch)/1000,end:(train.board-epoch)/1000};
        trip = { platform, startsAt: state.startsAt, endsAt:state.endsAt, from:state.from, destination:state.destination,
          path, bridge:usesPromenade(path), mode:plan?'ground':mode, train, plan, item, enter, exit };
        trips.set(person.id, trip);
      }
      const riding = travel && trip?.train && now >= trip.train.availableFrom && now < state.endsAt-trip.exit*1000;
      const trainPoint = riding && transit.followPoint('rail');
      const railStep = riding && railPosition(trip.train, now, trainPoint, next);
      const aboard = railStep?.onboard && !railStep.crossing;
      let pose = !continuing && !riding && state && !scenicTravel ? dailyPosition(state, seconds, now, transit, index, next) : null;
      let localTransit = null;
      let motor=false, rideStep=0;
      const motorTime=(now-state?.startsAt)/1000-(trip?.enter??0);
      const vehicle=vehicles.get(person.id);
      if(vehicle) vehicle.visible=false;
      if (returning) {
        if(b1.position(west,(now-epoch)/1000,transit.followPoint?.('west-bus'),next)) localTransit='west-bus';
      } else if (continuing) {
        const {plan,start}=bay.continuation;
        ridePosition(plan,(now-start)/1000,next,motorHeading);
        transfers.add(person.id);
      } else if (scenicTravel) localTransit = state.phase === 'okinawa'
        ? overseasPosition(state, now, transit, next) : outingPosition(state, now, transit, next);
      else if (service) {
        if (person.facility === 'police') officerPosition(service, now, next);
        else {
          firefighterPosition(service, now, next, heading);
          if (firefighterRiding(service, now)) localTransit = 'fire-truck';
        }
      } else if (travel && trip?.plan && motorTime>=0 && motorTime<trip.plan.seconds) {
        const dt=motorTime-trip.lastTime;
        rideStep=dt;
        const plan=trip.plan;
        // Brake for pedestrians and queue behind the next rider. Recover
        // small delays gradually, without shifting the shared arrival time.
        if(dt>=0 && motorTime>=plan.board && motorTime<plan.park) {
          const blocked=dt<.35 && (signals?.yieldToCrossing(point,trip.forward) ||
            roadBlocked(person.id,point,trip.forward,peopleAt,modes));
          const caution=dt<.35 && signals?.crossingBrake?.(point,trip.forward);
          const braking=blocked?1:caution||0;
          const slack=Math.min(2,(plan.park-motorTime)*plan.recovery);
          trip.delay=Math.min(slack,Math.max(0,(trip.delay??0)+dt*(braking||-plan.recovery)));
          trip.braking=braking>0;
        } else {
          trip.braking=false;
          trip.delay=0;
        }
        trip.lastTime=motorTime;
        motor=ridePosition(plan,Math.max(motorTime-trip.delay,Math.min(motorTime,plan.board)),next,motorHeading);
        if(bay.transfer && motorTime>=plan.park)transfers.add(person.id);
        if(motor) (trip.forward??=new THREE.Vector3()).subVectors(motorHeading,next).normalize();
      } else if (!riding && !pose && !meeting?.point) personAt(person, index, now, seconds, state, next, trip);
      parking.position(bay,motor,travel && trip?.plan && motorTime>=trip.plan.park);
      if (aboard) { next.y += .30; railRiders.push(person.id); }
      if (meeting?.point) next.copy(meeting.point);
      const atSuite = meeting ? visitPosition(meeting,cutaway,next,person) :
        cutaway?.occupant?.id === person.id && state && positionInSuite(state, now, cutaway, next,
          trip ? (trip.enter+trip.exit)*1000 : undefined);
      if (meeting && cutaway?.occupant?.id===person.id) cutaway.activity=meeting;
      const activity = atSuite ? (meeting ?? cutaway.activity) : meeting?.point ? meeting : null;
      if (!cutaway?.occupant && meeting?.playing) {
        const partner=encounters.get(meeting.partner.id).point;
        meeting.angle=Math.atan2(partner.x-next.x,partner.z-next.z);
        if (!meeting.guest) {
          const t=.5-.5*Math.cos((meeting.elapsed-8)*Math.PI);
          passBall.position.lerpVectors(next,partner,.14+t*.72);
          passBall.position.y+=.69+2.62*t*(1-t);
          passBall.visible=true;
        }
      }
      const desk=activity?.action==='computer'||activity?.action==='plant';
      if (activity) pose = activity.standing ? 'ground' : activity.action === 'read' ? 'read' : activity.action === 'meal'||activity.action === 'cinema'||desk ? 'sit' : 'ground';
      const gait = peopleGait[index];
      const entrance = (travel || meeting?.shore) && !atSuite && !motor && !aboard && entranceAt(next);
      const onboard = meeting?.onboard ? meeting.vehicle ?? 'air-taxi' : localTransit ?? (aboard ? 'rail' : pose === 'wheel' ? 'wheel' : null);
      const linkHidden = (cutaway?.id === 'fire' || cutaway?.id === 'police') && onCivicLink(next);
      const otherFloor = streetVisitor===person.id || (cutaway?.occupant ? !atSuite : linkHidden || cutaway && Math.abs(next.x - cutaway.x) <= cutaway.size[0] / 2 &&
        Math.abs(next.z - cutaway.z) <= cutaway.size[1] / 2 && Math.abs(next.y - cutaway.y) > .8);
      const home = placesById.get(person.home);
      const villageHome = home?.model === 'village-home';
      const homeIsland = villageHome ? groundById.get(home.island) : null;
      const atLift = travel && bridgeLiftAt(next);
      const waitingForTrain=riding && now>=trip.train.arrive && now<trip.train.board;
      const sheltered = atSuite || atLift || waitingForTrain || railStep?.crossing || returning && west.sheltered || homeIsland && Math.abs(next.x - homeIsland.x - home.local[0]) < home.size[0] * .5 &&
        Math.abs(next.z - homeIsland.z - home.local[1]) < home.size[1] * .5 + .42;
      const sharedWalk = (meeting?.shore || meeting?.stroll) && !meeting.location && !meeting.shelter;
      const scenicWalk=meeting?.arrived && !meeting.cycle && meeting.action==='walk';
      const exposed = !sheltered && rain && (travel || sharedWalk || scenicWalk);
      // One coat and one umbrella keep the two neighbours' canopies apart.
      const sharedBike = onSharedBike(trip?.plan,motorTime);
      const handsBusy = sharedBike || service && (service.id === 'fire' || service.phase === 'return');
      const umbrella = exposed && !handsBusy && (profile?.rain ?? ((sharedWalk || scenicWalk) && meeting.guest ? 'coat' : 'umbrella')) === 'umbrella';
      const cycle = !!meeting?.cycle || !entrance && !atSuite && (sharedBike || trip?.mode === 'bike') && travel && !trip.train && !umbrella && !atLift &&
        now >= state.startsAt + trip.enter*1000 && now <= state.endsAt - trip.exit*1000;
      // Solve before posing so feet, shadows, camera tracking, the player
      // collision field and waving hands all see one world-space position.
      // Scripted destinations are fixed obstacles, never moved off a seat,
      // into another lift, out of a shared activity or through a ticket gate.
      const target=targets[index];
      const absent = onboard || otherFloor || motor || cutaway || state?.phase==='sleep' && !meeting?.arrived ||
        pose==='swim' || pose==='row' || atSuite;
      target.radius = absent ? 0 : bodyRadius(person,cycle);
      target.umbrella=umbrella;
      target.cycle=cycle;
      target.fallback=!state && person.kind==='resident';
      target.remaining=riding && now<trip.train.arrive ? (trip.train.arrive-now)*.001 :
        state && travel && trip ? Math.max(0,(state.endsAt-now)*.001-trip.exit) : Infinity;
      const mobile = travel && !meeting && !entrance && !continuing && !sheltered &&
        !trip?.plan && !returning && !scenicTravel && !service &&
        (!state || now>=state.startsAt+trip.enter*1000 && now<state.endsAt-trip.exit*1000);
      traffic.pass(index,next,now,target,mobile);
      const travelDistance = Math.hypot(next.x - point.x, next.z - point.z);
      const rise = next.y - point.y;
      advanceGait(gait, point, next, gait.style.stride);
      point.copy(next);
      peopleArt.setVisible(index, !onboard && !otherFloor && !motor);
      setUmbrella(index, null);
      if (onboard || otherFloor || motor) {
        targets[index].canTalk=false;
        targets[index].visitor=null;
        modes.set(person.id, motor?'motorcycle':onboard);
        if (motor && !otherFloor) {
          const bike=mount(person,trip.item,bay.slot);
          bike.visible=true;
          bike.position.copy(point);
          steerBike(bike,trip,seconds,rideStep,travelDistance,reduced);
          bike.userData.roll(Math.min(.5,travelDistance));
          targets[index].point.copy(point);
          targets[index].point.y+=.73;
        }
        if (motor || !targets[index].hidden) {
          for (const [slots, meshes] of riderBatches) for (const mesh of meshes) {
            for (let slot = 0; slot < slots; slot++) mesh.setMatrixAt(index * slots + slot, hiddenInstance);
          }
          for (const foot of gait.feet) foot.planted = false;
        }
        targets[index].hidden = !!(onboard || otherFloor);
        continue;
      }
      targets[index].hidden = false;
      gait.home = activity;
      gait.inBed = activity ? activity.action === 'sleep' : state?.phase === 'sleep';
      if (gait.inBed) gait.angle = Math.PI;
      const seat = state && seatOf(state);
      gait.seatHeight=activity?.seat??seatHeight(seat,activity);
      gait.sit = 1;
      if (seat) {
        const time = seatProgress(state, now);
        const facing = seat.facing === 1 ? 0 : Math.PI;
        const turn = facing - gait.angle;
        gait.angle += Math.atan2(Math.sin(turn), Math.cos(turn)) * THREE.MathUtils.smoothstep(time, -550, 0);
        gait.sit = THREE.MathUtils.smoothstep(time, 0, 480);
      }
      if (activity?.angle !== undefined) {
        gait.angle = activity.angle * (atSuite ? roomDirection(cutaway.occupant) : 1);
        gait.sit = activity.sit;
      }
      const stairApproach = entrance && !person.usesWheelchair;
      const stairs = stairApproach && stairRhythm(entrance,point,gait);
      const coworker=pose==='working' && chats.get(person.id);
      if(pose==='working' && state?.phase==='work' && person.shop && state.destination!=='village-store')
        gait.angle=coworker?coworker.side*.48*Math.sin(Math.PI*coworker.t/8):0;
      if (service) gait.angle = dutyFacing(service,now,gait.angle);
      // Let the landing and stair solver align each shoe with its tread.
      // A second turn limit here would rotate the foot after placement.
      if(person.kind==='resident')turnResident(gait,seconds,travelDistance,reduced || gait.inBed || stairApproach);
      const angle = gait.angle;
      const scale = person.kind === 'representative' ? 1.11 : 1;
      let outfit = outfits[profile?.outfit ?? person.outfit]?.color ?? '#a39e7a';
      const resting = gait.inBed || pose === 'swim';
      const seated = ['sit', 'read', 'row'].includes(pose);
      if (activity && !activity.excursion && activity.action !== 'change') outfit = ['#a9bccd','#efae8d','#b8c591','#c2a6bd'][index%4];
      if (service) outfit = person.facility === 'fire' ? '#a4754f' : '#4e6c87';
      if (pose === 'swim') outfit = '#628f96';
      else if (resting) outfit = '#9db4a8';
      else if (state?.phase === 'work' && !profile?.outfit && !service) outfit = ['#88a88d', '#b69b6e', '#78a3ab'][index % 3];
      if (exposed && !umbrella) outfit = '#d7ae62';
      const special=person.design;
      const modeName=!special?'daily':gait.inBed?'night':pose==='swim'?'swim':exposed?'rain':
        cycle||pose==='dribble'||pose==='shot'||pose==='row'?'sport':cold&&!sheltered&&!atSuite?'cold':'daily';
      peopleArt.dress(index,modeName);
      if(appearances[index].design)outfit=appearances[index].shirt;
      if (outfitPreview?.id === person.id) outfit = outfits[outfitPreview.outfit]?.color ?? outfit;
      const wheelchair = person.usesWheelchair;
      const chairSeated = wheelchair && !resting && !(activity && seated);
      if (wheelchair) rollWheelchair(gait, travelDistance, rise, chairSeated);
      modes.set(person.id, cycle ? 'bike' : scenicTravel || travel || meeting?.excursion && !seated ? 'ground' : null);
      const bodySize = residentScale(person);
      const detailed = peopleArt.active(index);
      const simpleBody = peopleArt.fallback(index);
      const bedOffset = gait.inBed ? .54 : 0;
      const detailedChair = chairSeated && peopleArt.hasWheelchair(index);
      const local = (part, i, paint, w, h, d, x, y, z, spin = angle, lie = 0) => {
        setPart(part, i, temp, color, paint, point, w * bodySize, h * bodySize, d * bodySize,
          (Math.cos(angle) * x + Math.sin(angle) * (z + bedOffset)) * bodySize, y * bodySize,
          (-Math.sin(angle) * x + Math.cos(angle) * (z + bedOffset)) * bodySize, spin, lie);
      };
      const walking = !resting && !seated && !cycle && !wheelchair;
      gait.grade = walkingGrade(gait.grade,rise,travelDistance,walking && !stairs && !atLift && !reduced);
      if (cycle && travelDistance < 2.4) gait.pedal = (gait.pedal + travelDistance * 4.8) % (Math.PI * 2);
      const swing = walking ? gait.motion : 0;
      const mode = resting ? 'rest' : cycle ? 'bike' : chairSeated ? 'chair' :
        seated ? 'seat' : umbrella ? 'umbrella' : 'walk';
      // Sample only outdoor pedestrian stretches, after the transport,
      // lift and shelter decisions. A gesture never changes the gait clock.
      const passing = !reduced && !cutaway && person.kind==='resident' && state && travel &&
        !meeting && !entrance && !sheltered && !riding && !continuing && !atSuite &&
        !trip?.plan && !trip?.train && !trip?.bridge && trip?.mode==='ground' && point.y>=1.5 && point.y<1.95 &&
        state.endsAt-now>9000 && now-state.startsAt>7500;
      target.canTalk = !resting && !cycle && !atSuite && !meeting && !atLift && !riding &&
        !sharedBike && pose!=='row' && service?.phase!=='respond';
      if(target.canTalk && !reduced && !rain && !cutaway && travel && person.kind==='resident' &&
          !entrance && !continuing && !sheltered && Math.abs(point.y-1.7)<.04)passers.push(target);
      let greeting = passing && greetings.pass(person,point,angle);
      // A visitor may be greeted without altering anyone's timetable,
      // stride or route. Hands stay on wheel rims and umbrellas.
      const visitor = target.visitor;
      if(visitor){
        visitor.at??=now;
        if(reduced || cutaway || !target.canTalk || now<visitor.at || now-visitor.at>=1650)target.visitor=null;
        else if(!greeting && mode!=='seat' && !entrance && !stairs && !service){
          const dx=visitor.x-point.x,dz=visitor.z-point.z;
          visitor.bearing=(dx*Math.cos(angle)-dz*Math.sin(angle))/Math.max(.35,Math.hypot(dx,dz));
          greeting=visitor;
        }
      }
      const age = greeting ? (now-greeting.at)/1000 : Infinity;
      const partner = meeting?.partner && meeting.point ? encounters.get(meeting.partner.id)?.point : null;
      const bearing = partner ? THREE.MathUtils.clamp(((partner.x-point.x)*Math.cos(angle) -
        (partner.z-point.z)*Math.sin(angle))*1.25,-1,1) :
        meeting?.action==='meal' && atSuite ? (meeting.guest?1:-1)*roomDirection(cutaway.occupant) : 0;
      const shopping = mode==='walk' && state?.phase==='shop' ? shopState(state, now) : null;
      const wait=waitingForTrain ? trip.platform : returning && west.sheltered && west.route.steps.find(s=>s.type==='wait' &&
        now>=epoch+s.start*1000 && now<epoch+s.end*1000);
      const vehiclePoint=wait && (waitingForTrain ? trainPoint : wait.face);
      const arrivalBearing=vehiclePoint ? Math.sin(Math.atan2(vehiclePoint.x-point.x,vehiclePoint.z-point.z)-angle) : 0;
      const standingTime = !wait && !reduced && !cutaway && !rain && !activity && !entrance && !stairs &&
        mode==='walk' && person.kind==='resident' && state &&
        (pose==='working' || pose==='ground' || returning && west.sheltered)
        ? (state.endsAt-now)/1000 : 0;
      const gesture = residentGesture(gait,seconds,index,age,reduced?null:meeting,reduced?null:shopping,
        !reduced && rain && (!!meeting || umbrella),greeting ? greeting.bearing : bearing,
        greeting?.familiar && !rain && mode==='walk', standingTime, greeting && greeting.at>greeting.start);
      gesture.dining=!!(atSuite && (meeting ? meeting.action==='meal' && !meeting.excursion && meeting.sit>.95 :
        !reduced && soloMeal(gesture,activity)));
      if(gesture.examine)gesture.reach=gesture.examine;
      if(gesture.card)gesture.reach=Math.max(gesture.reach,.54*gesture.card);
      expression(gait,seconds,index,mode,reduced,wait,(now-epoch)/1000,arrivalBearing);
      if(!reduced && meeting?.photo && !rain){
        gesture.phone=gesture.reach=meeting.photo;
        gesture.pitch=.08*meeting.photo;
      }
      if(!reduced && gesture.dining)gesture.tilt=.112*gesture.scoop-.054*gesture.bite;
      if(service) dutyGesture(service,now,gesture);
      if(desk){
        gesture.pitch=activity.sit*(activity.action==='computer' ? .12+.07*activity.gesture:.24);
        gesture.tilt=.17*activity.sit;
      }
      if(coworker && !greeting)talkAtWork(gesture,coworker);
      const shiftItem=!coworker && !reduced && !activity && !service && !umbrella && !greeting && !wait &&
        (mode==='seat'||mode==='walk') && onShift(gesture,state,now,index,pose,gait.motion);
      const carrying=shiftItem || (gesture.dining?'spoon':gesture.card>.18?'card':
        activity?.action==='collect'?'cloth':
        activity?.action==='plant' && activity.sit>.7?'plant':
        shopping?.phase==='exit'?'tote':
        shopping?.phase==='browse' && gesture.reach>.48?'sample':null);
      const grip=gesture.phone || umbrella || carrying || service?.id==='police';
      const motion = walking ? bodyStep(gait.phase, swing) : { rise: 0, hipTurn: 0, shoulderTurn: 0 };
      if (gesture.crouch) motion.rise-=.115*gesture.crouch;
      const low = (seated ? .10 * gait.sit : cycle ? .10 : wheelchair ? .14 : 0) - motion.rise;
      const segment = (batch, leg, paint, width, depth, x, ay, az, by, bz, endX = x) => {
        let length = Math.hypot(endX - x, by - ay, bz - az);
        if (length < .001) length = 1;
        local(batch, leg, paint, width, length + .028, depth, (x + endX) * .5,
          (ay + by) * .5, (az + bz) * .5, angle, Math.atan2(bz - az, by - ay));
        if (x !== endX) {
          temp.rotateZ(-Math.asin((endX - x) / length));
          temp.updateMatrix();
          batch.setMatrixAt(leg, temp.matrix);
        }
      };
      const hide = (batch, leg) => local(batch, leg, outfit, .0001, .0001, .0001, 0, 0, 0);
      const { skin, hair } = appearances[index];
      const rowing = pose === 'row';
      const reading = pose === 'read';
      // Do not rebuild invisible props every tick in the mobile overview.
      // Clear their slots once so they cannot follow a former rider.
      const stowed=compactMap && !reading && !rowing;
      if(stowed){
        if(!gait.stowed){
          books.setMatrixAt(index,hiddenInstance);
          kayaks.setMatrixAt(index,hiddenInstance);
          paddles.setMatrixAt(index,hiddenInstance);
        }
      } else {
        local(books, index, '#d9c997', reading ? .29 : .001, reading ? .052 : .001, reading ? .22 : .001,
          0, .31+Math.max(0,(gait.seatHeight??0)-.234)*gait.sit/bodySize, .205, angle, -.2);

        local(kayaks, index, '#c68253', rowing ? .63 : .001, rowing ? .26 : .001, rowing ? 1.65 : .001, 0, .05, 0);
        local(paddles, index, '#d0a56b', rowing ? .09 : .001, rowing ? 1.01 : .001, rowing ? .09 : .001,
          Math.sin(seconds * 4) * .25, .39, .12, angle + Math.PI / 2, 1.1 + Math.sin(seconds * 4)*.40);
      }
      gait.stowed=stowed;
      if (['shot', 'dribble'].includes(pose) && !playing) {
        playing = true;
        ball.position.copy(point).add(new THREE.Vector3(.45, .16 + Math.abs(Math.sin(seconds * 4.1)) * .66, .18));
        if (pose === 'shot') {
          const court = placesById.get('court'), island = groundById.get(court.island);
          const progress = (now - state.startsAt) / (state.endsAt - state.startsAt);
          const aim = THREE.MathUtils.clamp((progress % .2 - .14) / .06, 0, 1);
          const basket = new THREE.Vector3(island.x + court.local[0] + court.size[0] / 2 - .72, 2.94, island.z + court.local[1]);
          ball.position.lerp(basket, aim);
          ball.position.y += Math.sin(aim * Math.PI) * .94;
        }
      }
      const headY = resting ? .17 : .87 - low, headZ = resting ? .33 : .02;
      // Picking uses the same head anchor before, during and after GLB loading.
      const depth = (headZ + bedOffset) * bodySize;
      targets[index].point.set(point.x + Math.sin(angle) * depth, point.y + headY * bodySize, point.z + Math.cos(angle) * depth);
      if (simpleBody) {
        showFallback = true;
        local(bodies, index, outfit, .37 * scale, .42, .27, 0, resting ? .17 : .51 - low, 0, angle + motion.shoulderTurn, resting ? Math.PI / 2 : 0);
        const gaze=angle + gesture.yaw + gesture.look;
        local(heads, index, skin, .31 * scale, .32, .32, 0, headY, headZ, gaze, gesture.pitch);
        local(hats, index, hair, .32, .17, .31, 0, resting ? .20 : .99 - low, resting ? .42 : -.02 + .12*Math.sin(gesture.pitch), gaze, gesture.pitch);
      }
      const bikePart = index * 3;
      const wheely = chairSeated && !detailedChair || cycle;
      const parked = compactMap && !wheely;
      if(parked && !gait.parked) {
        for(let i=0;i<3;i++) bicycleFrame.setMatrixAt(bikePart+i,hiddenInstance);
        for(let i=0;i<2;i++){
          wheels.setMatrixAt(index*2+i,hiddenInstance);
          spokes.setMatrixAt(index*2+i,hiddenInstance);
        }
      }
      gait.parked=parked;
      if (cycle) {
        segment(bicycleFrame, bikePart, '#477b76', .034, .034, 0, .16, -.21, .32, -.08);
        segment(bicycleFrame, bikePart + 1, '#477b76', .038, .038, 0, .32, -.08, .15, .04);
        segment(bicycleFrame, bikePart + 2, '#58938a', .035, .035, 0, .15, .04, .34, .26);
      } else if(!parked) for (let part = 0; part < 3; part++) hide(bicycleFrame, bikePart + part);
      for (const side of [-1, 1]) {
        const leg = index * 2 + (side === 1 ? 1 : 0);
        const plant = gait.feet[side === 1 ? 1 : 0];
        if(!parked){
          local(wheels, leg, '#505e5b', wheely ? .33 : .001, wheely ? .08 : .001, wheely ? .33 : .001,
            wheelchair ? side * .26 : 0, .17, wheelchair ? 0 : side * .21, angle + Math.PI / 2, Math.PI / 2);
          if (cycle) local(spokes, leg, '#b5bcb4', .036, .26, .036, .053, .17, side * .21,
            angle, gait.pedal * 2);
          else hide(spokes, leg);
        }
        const step = walking ? humanStep(gait.phase, side, swing, (stairs ? 2*stairs.run : gait.style.stride) / bodySize) : null;
        if (walking) {
          const { reach, stance } = step;
          const cos = Math.cos(angle), sin = Math.sin(angle), footBase = side * .097;
          if (stance && swing > .6 && travelDistance < .16) {
            const x = point.x + (cos * footBase + sin * reach) * bodySize;
            const z = point.z + (-sin * footBase + cos * reach) * bodySize;
            if (!plant.planted || Math.hypot(x - plant.x, z - plant.z) > .19) {
              plant.x = x;
              plant.z = z;
            }
            plant.planted = true;
          } else plant.planted = false;
          const dx = (plant.x - point.x) / bodySize, dz = (plant.z - point.z) / bodySize;
          const footX = plant.planted ? THREE.MathUtils.clamp(cos * dx - sin * dz, footBase - .044, footBase + .044) : footBase;
          const footZ = plant.planted ? THREE.MathUtils.clamp(sin * dx + cos * dz, -.19, .19) : reach;
          plant.height=footZ*gait.grade;
          plant.stair=stairs?.blend ?? 0;
          plant.reach = footZ;
          plant.offset = footX - footBase;
          if(stairs) stairFoot(stairs,side,point,bodySize,plant,step);
        } else plant.planted = false;
        // Detailed feet still need planted targets. Only solve the extra
        // primitive limbs for a fallback body or an unmounted umbrella grip.
        if (!simpleBody && (detailed || !umbrella || side !== 1)) continue;
        const joints = gait.skeleton[side === 1 ? 1 : 0];
        poseMapSide(joints, mode, gait, motion, plant, step, reading);
        const { leg: lower, arm } = joints;
        if (!simpleBody) {
          const {x,y,z}=arm.end;
          hand.set(point.x + (Math.cos(angle)*x + Math.sin(angle)*z)*bodySize, point.y + y*bodySize,
            point.z + (-Math.sin(angle)*x + Math.cos(angle)*z)*bodySize);
          continue;
        }
        const bone = (batch, paint, width, a, b) =>
          segment(batch, leg, paint, width, width, a.x, a.y, a.z, b.y, b.z, b.x);
        bone(legs, '#596263', .123, lower.root, lower.joint);
        bone(calves, '#596263', .106, lower.joint, lower.end);
        bone(arms, outfit, .094, arm.root, arm.joint);
        bone(forearms, outfit, .080, arm.joint, arm.end);
        local(hands, leg, skin, .080, .084, .084, arm.end.x, arm.end.y, arm.end.z);
        if (grip && side === 1) hand.copy(temp.position);
        local(shoes, leg, '#464e50', .126, .092, .193, lower.end.x, lower.end.y,
          lower.end.z + (resting ? 0 : .041), angle, resting ? -Math.PI / 2 : step ? (step.pitch - Math.atan(gait.grade)) * (1 - plant.stair) : 0);
      }
      if (detailed) {
        const guestOutfit = activity || outfitPreview?.id === person.id ? outfit : outfits[profile?.outfit]?.color;
        // Protect hand contacts, changes of support, steps and conversation.
        const lightPose = !reduced && !cutaway && distant(person.id,point) && !activity && !service &&
          !stairs && !wheelchair && !gesture.lift && !gesture.reach && !gesture.nod &&
          (!gesture.blink || gait.inBed) && gait.sit===1 && travelDistance<.23;
        peopleArt.pose(index, point, gait, bodySize, outfit, mode, walking ? gait.feet : undefined,
          guestOutfit, umbrella, lightPose ? seconds : null);
        if(grip)peopleArt.grip(index,hand);
      }
      if(carrying && (detailed||simpleBody) && !distant(person.id,point))
        props.show(carrying,hand,angle,bodySize,
          shiftItem?gesture.sip:gesture.dining?gesture.bite:gesture.card?gesture.reach:activity?.gesture);
      if(gesture.phone && (detailed||simpleBody))phones.show(hand,angle,bodySize,gesture.phone);
      if (service?.id==='police' && (detailed || simpleBody || ['patrol','respond'].includes(service.phase))) {
        positionCase(caseItem,service,now,hand,angle);
      }
      if (umbrella) {
        setUmbrella(index, hand, angle, bodySize, reduced ? 0 : .017*gait.motion*Math.sin(gait.phase));
      }
    }
    ball.visible = playing;
    props.finish();
    leaves.start();
    for (const [index, pet] of animals.entries()) {
      const point = petsAt.get(pet.id);
      const companion = companions.get(pet.id);
      const owner = peopleAt.get(companion);
      const state = states.get(companion);
      const waiting = !!encounters.get(companion)?.excursion || state?.phase === 'sleep' || state?.phase === 'okinawa' || state?.phase === 'duck-outing' ||
        state?.destination === 'wheel' && state.phase === 'hobby' || modes.get(companion) === 'rail' ||
        modes.get(companion) === 'motorcycle' || modes.get(companion) === 'plane' || modes.get(companion) === 'bike' || owner?.y > 2.45 || owner?.y < .9;
      petMovement[index](seconds, owner, waiting, petNext, rain || reduced, sun, reduced, passers, now);
      const scenic = petMovement[index].care?.scenic;
      const suite = cutaway?.occupant;
      const walk = encounters.get(companion);
      const outing = !scenic && walk?.point && !walk.excursion && !walk.location && (walk.shore || walk.stroll || !rain);
      if (outing && walk.shore) shoreCompanion(walk,petNext);
      else if (outing && walk.stroll) strollCompanion(walk,petNext);
      else if (outing) {
        // Follow the same public walkway, slightly behind the owner.
        const ownerGait = peopleGait[people.findIndex(p=>p.id===companion)];
        petNext.copy(walk.point);
        petNext.x-=.61*Math.sin(ownerGait.angle);
        petNext.z-=.61*Math.cos(ownerGait.angle);
      }
      const indoors = !scenic && companion && suite?.id === companion && state?.phase === 'sleep' && !outing;
      const sleeping = indoors && cutaway.activity?.action === 'sleep';
      if (sleeping && !sleepers.has(pet.id)) {
        const curled = curledPet(pet);
        sleepers.set(pet.id,curled);
        group.add(curled);
      }
      const sleeper = sleepers.get(pet.id);
      if (sleeper) {
        sleeper.visible = !!sleeping;
        if (sleeping) {
          const mat=cutaway.suite?.petPoint;
          if(mat)sleeper.position.set(cutaway.x+mat.x,cutaway.y+cutaway.suite.petHeight,cutaway.z+mat.z);
          else sleeper.position.set(cutaway.x-4.12*roomDirection(suite),cutaway.y+.179,cutaway.z+1.89);
          sleeper.userData.breathe(reduced ? 0 : seconds);
        }
      }
      const hidden = scenic ? !!suite || scenic.onboard : suite ? !indoors : !outing && companion && state?.phase === 'sleep';
      const target=targets[people.length+index];
      target.hidden=!!hidden;
      if (indoors) {
        const asleep = cutaway.activity?.action === 'sleep';
        // Ease back to the mat before the lights go out.
        const elapsed = now - state.startsAt;
        const untilSleep = (state.endsAt-state.startsAt)*.68 + 3000 - elapsed;
        const shift = asleep || reduced ? 0 : (.5 + .5 * Math.sin(seconds * .52)) *
          THREE.MathUtils.smoothstep(untilSleep, 0, 3000);
        const step=cutaway.suite?.petStep?.(shift);
        if(step)petNext.set(cutaway.x+step.x,cutaway.y+cutaway.suite.petHeight*Math.max(0,1-shift*2),cutaway.z+step.z);
        else petNext.set(cutaway.x - (4.12 - .23 * shift)*roomDirection(suite),
          cutaway.y + .137 * Math.max(0,1-shift*2),cutaway.z + 1.89 - shift*1.48);
      }
      const gait = animalGait[index];
      const cat = pet.kind === 'cat';
      const size = petScale[pet.kind] ?? 1;
      const activity=petMovement[index].activity;
      const atGarden=activity?.name==='veranda';
      const action=indoors || outing || (reduced && !atGarden) ? null : activity;
      const leaf=!hidden && !indoors && !outing && !reduced && !rain && petMovement[index].leaf;
      const turning=action?.turn!=null;
      // Keep the simulated loop independent of the sidestep. Choreographed
      // contact (lap, bench, pat) must stay at its exact grasp or landing mark.
      const scripted=atGarden || activity?.name==='bench' || activity?.tea || activity?.jump;
      target.radius=hidden || cutaway || indoors || scripted ? 0 : bodyRadius(pet);
      target.companion=companion;
      target.remaining=petMovement[index].remaining;
      const free=!activity && !outing && !waiting && petMovement[index].care?.distance==null &&
        !bridgeLiftAt(petNext) && !entranceAt(petNext);
      traffic.pass(people.length+index,petNext,now,target,free);
      if (gait.time!==seconds || !point.equals(petNext)) {
        // A leap folds the paws under her body instead of cycling a walk
        // in the air. The stride starts again after the landing settles.
        const airborne=action?.jump>0;
        advanceGait(gait, point, airborne || (turning && !atGarden) ? point : petNext, petStride[pet.kind] * size);
        gait.time=seconds;
      }
      const dx=petNext.x-point.x, dy=petNext.y-point.y, dz=petNext.z-point.z;
      point.copy(petNext);
      if (turning) gait.angle=action.turn;
      if (sleeping) gait.angle = Math.PI;
      const side = Math.sin(gait.angle), front = Math.cos(gait.angle);
      const gesture = petGesture(gait,seconds,index,cat,rain && !indoors,waiting,owner,point);
      petPosture(gesture, action, cat);
      const friend=petMovement[index].friend;
      if(friend && !action && !outing && !indoors && !hidden && !reduced)lookUp(gesture,friend,point,gait.angle,seconds,cat);
      if(leaf){
        followLeaf(gesture,leaf,point,gait.angle);
        if(!distant(pet.id,point))leaves.show(leaf);
      }
      if (hidden || sleeping) petArt.hide(pet.id);
      const visibleSize = hidden || sleeping || petArt.pose(pet, point, gait, size, seconds) ? .0001 : size;
      const placePet = (part, i, paint, w, h, d, x, y, z, pitch = 0, yaw = 0, roll = 0) => {
        setPart(part, i, temp, color, paint, point, w * visibleSize, h * visibleSize, d * visibleSize,
          (front * x + side * z) * size, y * size, (-side * x + front * z) * size, gait.angle + yaw, pitch);
        if (roll) {
          temp.rotateZ(roll);
          temp.updateMatrix();
          part.setMatrixAt(i,temp.matrix);
        }
      };
      const hop = Math.sin(gait.phase * 2) * (cat ? .012 : .023) * gait.motion;
      const { coat, pale, extremities } = coats[index];
      const bodyY = (cat ? .24 : .27)-gesture.lower, legWidth = cat ? .06 : .078;
      placePet(petBody, index, coat, cat ? .30 : .37, .24, cat ? .50 : .54, 0, bodyY + hop, 0, gesture.lean, 0, gesture.rock);
      const yaw=gesture.yaw*(1-gesture.focus)+gesture.turn;
      const pitch=gesture.pitch*(1-gesture.focus)+gesture.lean+gesture.nod;
      const headX=.095*Math.sin(yaw), headY=bodyY+.09+hop-.095*Math.sin(pitch)-.145*Math.sin(gesture.lean);
      const headZ=.145+.095*Math.cos(yaw)*Math.cos(pitch);
      placePet(petHead, index, extremities ?? coat, .24, .25, cat ? .25 : .32,
        headX, headY, headZ, pitch, yaw, gesture.roll);
      const head=targets[people.length + index].point;
      if (!reduced && !cutaway && visibleSize===size && distant(pet.id,point) &&
          !action && !leaf && !turning && dx*dx+dz*dz<.02) {
        if (reusePose(gait.lastPose ??= {},seconds,index,gait)) {
          shiftParts(petEar,index,2,temp.position.x-head.x,temp.position.y-head.y,temp.position.z-head.z);
          shiftParts(petLeg,index,4,dx,dy,dz);
          shiftParts(petPaw,index,4,dx,dy,dz);
          shiftParts(petTail,index,1,dx,dy,dz);
          head.copy(temp.position);
          continue;
        }
      } else gait.lastPose=null;
      head.copy(temp.position);
      placePet(petTail, index, extremities ?? coat, .063, cat ? .31 : .25, .068, -.081 * Math.sin(gesture.tail+gesture.wag),
        bodyY + .12 + hop, -.26, -.54+.44*gesture.upright, gesture.tail+gesture.wag);
      for (let leg = 0; leg < 4; leg++) {
        const x = (leg % 2 ? 1 : -1) * (cat ? .101 : .121);
        const z = leg < 2 ? .163 : -.169;
        // On both GLBs the left paw is at positive X. Keep the same
        // stance and preferred paw when entering a close-up.
        let { lift, swing } = quadrupedStep(gait.phase, leg ^ 1, pet.kind, gait.motion);
        const preferred=leg<2 && Math.sign(x)===gesture.pawSide;
        const groom=preferred ? gesture.groom : 0, wipe=preferred ? gesture.wipe : 0;
        const liftPaw=leg<2 ? Math.max(0,Math.sign(x)*gesture.knead)+(preferred?gesture.tracking:0) : 0;
        swing+=leg<2 ? gesture.reach+.064*groom-.02*wipe+(cat?-.021:.031)*liftPaw : -.098*gesture.sleep;
        const pivot=Math.max(0,gesture.pivot*(leg===1 || leg===2 ? 1 : -1));
        const paw = .031 + lift + pivot*.019 + groom*.091 + wipe*.03 + liftPaw*.024 + gesture.tuck*.03;
        const hip = bodyY + hop - .012 - z*Math.sin(gesture.lean);
        placePet(petLeg, index * 4 + leg, coat, legWidth,
          Math.hypot(hip - paw, swing), legWidth, x, (hip + paw) / 2, z + swing / 2,
          -Math.atan2(swing, hip - paw));
        placePet(petPaw, index * 4 + leg, pale ?? extremities ?? coat, legWidth + .021, .061, .108, x, paw, z + swing + .019);
      }
      for (const ear of [-1, 1]) {
        const ox=ear*(cat ? .079 : .116), oy=cat ? .118 : .036;
        const offset=ox*Math.cos(gesture.roll)-oy*Math.sin(gesture.roll);
        const height=oy*Math.cos(gesture.roll)+ox*Math.sin(gesture.roll);
        const reach=height*Math.sin(pitch)-.025*Math.cos(pitch);
        placePet(petEar, index * 2 + (ear > 0 ? 1 : 0), extremities ?? coat, cat ? .095 : .079, cat ? .15 : .175,
          .097, headX + offset*Math.cos(yaw) + reach*Math.sin(yaw),
          headY + height*Math.cos(pitch) + .025*Math.sin(pitch),
          headZ - offset*Math.sin(yaw) + reach*Math.cos(yaw), pitch + ear*gesture.ear, yaw, gesture.roll+gesture.flap);
      }
    }
    leaves.finish();
    for (const mesh of fallbackBatches) mesh.visible=showFallback;
    for (const part of group.children) if (part.isInstancedMesh && part.visible) {
      part.instanceMatrix.needsUpdate = true;
      if(part.instanceColor)part.instanceColor.needsUpdate = true;
    }
  }
  update(0);
  return {
    group, update, targets, ready: peopleArt.ready, positions: [...peopleAt.values()],
    gardenPet,
    preparePets(target){petArt.prepare(target,petsAt);},
    showDetails(target, close, followed, view, compact=false,overview=false) {
      const light=compact && !close && !cutaway;
      const changed=compactMap!==light || light && tracking!==followed;
      compactMap=light;
      tracking=followed;
      if (light) mapCenter.copy(target);
      const peopleChanged = peopleArt.show(peopleAt, view, followed,overview&&!cutaway,outfitPreview?.id) || changed;
      return petArt.show(target, close || !!cutaway?.occupant, petsAt, followed,
        id => cutaway?.occupant ? companions.get(id) === cutaway.occupant.id : true) || peopleChanged;
    },
    recordDay(now,exhibit) {
      for(const person of residents){
        const id=person.id, state=present.get(id);
        if(!state || transfers.has(id))continue;
        const event=residentObservation(person,state,now,modes.get(id),encounters.get(id));
        if(event)addEntry(id,event,Math.trunc(now),exhibit);
      }
    },
    social(id) { return encounters.get(id); },
    atHome(id, now) {
      const meeting = encounters.get(id);
      if (meeting) return meeting.location === id ? meeting.action : null;
      const state = present.get(id)??states.get(id);
      if (state?.phase === 'commute-home' && now >= state.endsAt - Math.min(7000,(state.endsAt-state.startsAt)*.3)) return 'walk';
      if(cutaway?.suite?.position&&cutaway.occupant?.id===id)return cutaway.activity?.action;
      return homeActivity(state,now)?.action;
    },
    setRidgeVehicles(vehicles){ridgeVehicles=vehicles;},
    setLife(data) {
      states = new Map(data.states.map(state => [state.id, state]));
      if(epoch!==data.epoch){trips.clear();railBookings.clear();}
      epoch = data.epoch;
      travelEpoch = data.travelEpoch;
    },
    setCutaway(view) {
      cutaway = view;
      for (const target of targets.slice(people.length)) target.hidden = !!view?.occupant;
    },
    setStreetVisitor(id) { streetVisitor=id; },
    setProfiles(records) { profiles = new Map(records.map(profile => [profile.id, profile])); },
    previewOutfit(id, outfit) { outfitPreview = id ? { id, outfit } : null; },
    companionKind(id) {
      let kind;
      for (const pet of animals) {
        if (!id || companions.get(pet.id)!==id) continue;
        if (pet.kind==='cat') return 'cat';
        kind=pet.kind;
      }
      return kind;
    },
    setCompanions(records) { companions = new Map(records.filter(record => record.companion).map(record => [record.id, record.companion])); },
    setRain(on,light=false,temp) { rain = on; lightRain = light; cold = Number.isFinite(temp)&&temp<18; },
    get passengers() { return railRiders; },
    railBookings,
    get westRides() { return b1.departures; },
    residentTrip(id) { return b1.journeys.get(id)?.status; },
    parking:parking.location,
    transferring(id) { return transfers.has(id); },
    mode(id) { return modes.get(id); },
    lookup(id) { return peopleAt.get(id) ?? petsAt.get(id); },
    pick(instance, type) {
      if (type === 'animals') return animals[instance];
      if (type === 'animal-limbs') return animals[Math.floor(instance / 4)];
      if (type === 'animal-ears') return animals[Math.floor(instance / 2)];
      const index = type === 'limbs' ? Math.floor(instance / 2) : instance;
      if (!targets[index]?.hidden) return people[index];
    }
  };
}
