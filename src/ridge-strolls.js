import { MathUtils, Vector3 } from 'three';
import { ranges } from './islands.js';
import { sunriseDeck, wulingTerrace } from './mountains.js';
import { elevation, terrainSampler } from './terrain.js';
import { summitRoad } from './wuling-road.js';

const mountains = Object.fromEntries(ranges.map(m => [m.profile, m]));
const east = Math.PI / 2;
const { smoothstep, lerp } = MathUtils;

// Distances are measured in 3D. On narrow stairs the second person trails the
// first, then leads on the return, keeping both on the same side of the rail.
function trail(rows) {
  const points = rows.map(p => new Vector3(...p)), offsets = [0];
  for (let i = 1; i < points.length; i++)
    offsets.push(offsets[i-1] + points[i].distanceTo(points[i-1]));
  return { points, offsets, length: offsets.at(-1) };
}

function sample(path, distance, target, returning) {
  const {points, offsets} = path;
  let start = 0, end = points.length-1;
  while (end - start > 1) {
    const mid = (start + end) >> 1;
    if (offsets[mid] < distance) start = mid;
    else end = mid;
  }
  const a = points[start], b = points[end];
  target.lerpVectors(a, b, (distance-offsets[start])/(offsets[end]-offsets[start]));
  return Math.atan2(b.x-a.x, b.z-a.z) + (returning ? Math.PI : 0);
}

function singleFile(stop, label, facing, rows, gap=1.16) {
  return { stop, label, facing, path: trail(rows), gap };
}
function paired(stop, label, facing, rows, seat, action) {
  return { stop, label, facing, path: trail(rows(false)), companion: trail(rows(true)), seat, action, gap: 0 };
}

// Walk between tread centres, half a rise above the nominal incline.
// Use a short transition at each end, with no vertical snap at a landing.
function stairs(a,b,count) {
  const centre = i => [lerp(a[0],b[0],(i-.5)/count), lerp(a[1],b[1],i/count), lerp(a[2],b[2],(i-.5)/count)];
  return [a,centre(1),centre(count),b];
}

// As in mountain-scenery.plot, decks rest above the highest of the four
// corners and centre. Sample only on first use, not on every animation tick.
function jiufenFloor(x,z,w,d) {
  const at = terrainSampler(mountains.qixing);
  return .12 + Math.max(at(x,z), ...[-1,1].flatMap(a => [-1,1].map(b => at(x+a*w/2, z+b*d/2))));
}

function tea() {
  const y = jiufenFloor(-7.75,-2.97,2.78,2.17);
  return paired([-7.75,y+1.78,-3], '在九份品茶', Math.PI, guest => {
    const x = guest ? -7.08 : -8.45;
    return [[x,y,-2.88],[x,y,-2.49]];
  }, .3055, 'meal');
}

function street() {
  // The level arcade stops short of the street photographer at x=5.99.
  const result = singleFile([9.11,9.18,-5.82], '在九份逛老街', Math.PI,
    [[8.93,7.63,-5.84],[6.56,7.63,-5.84]], .91);
  result.night = '在九份賞燈';
  return result;
}

function cinema() {
  const court = jiufenFloor(3.78,-5.93,1.91,1.39), hall = jiufenFloor(3.54,-7.71,2.85,2.12);
  // Leave the centre aisle free once seated. Turn into the two back-row
  // seats from the screen side, in front of their raised seatbacks.
  return paired([4.93,9.61,-5.68], '在昇平戲院看電影', Math.PI, guest => {
    const x = guest ? 4.29 : 2.79;
    return [[guest?5.39:4.27,guest?7.70:court,-6.17],[3.54,court,-6.17],
      [3.54,(court+hall)/2,-6.31],[3.54,hall,-6.55],[3.54,hall,-7.65],
      [x,hall,-7.65],[x,hall,-7.56]];
  }, .299, 'cinema');
}

const fallsDeck = 5.502, station = 8.49;
function waterfall() {
  return paired([-5.41,7.21,5.12], '在烏來觀賞瀑布', east, guest => {
    const z = guest ? 5.59 : 4.61;
    return [[-5.58,fallsDeck,z],[-4.32,fallsDeck,z]];
  });
}

function suspensionBridge() {
  // Same parabolic sag and abutments as wulai-spring.springBridge.
  const rows = [[5.92,station,-1.98]];
  for (let i=20; i>=0; i--) {
    const u = i/20;
    rows.push([-3.84+9.36*u,station-.78*u*(1-u),-1.98]);
  }
  return singleFile([4.57,10.97,-1.98], '漫步烏來吊橋', 0, rows);
}

function tramStop() {
  return singleFile([-4.46,7.18,4.87], '走訪烏來瀑布站', -east,
    [[-4.46,fallsDeck,5.63],...stairs([-4.46,fallsDeck,3.86],[-4.46,station,-.68],22),
      [-4.46,station,-2.21],[-5.72,station,-2.21]]);
}

const markerDeck = wulingTerrace.height+.12;
function marker() {
  return paired([1.08,markerDeck+1.67,4.07], '在武嶺眺望山景', Math.PI, guest => {
    const x = guest ? 1.79 : .74;
    return [[x,markerDeck,4.26],[x,markerDeck,3.24]];
  });
}

function summit() {
  // The inclined stair centre and the angled timber path behind LOVE.
  const top = 10.22, yaw = 1.17;
  const ridge = u => [5.63+Math.cos(yaw)*u-Math.sin(yaw)*1.15, top,
    4.30-Math.sin(yaw)*u-Math.cos(yaw)*1.15];
  return singleFile([2.43,10.12,1.67], '登上武嶺觀景步道', yaw+Math.PI,
    [[1.72,markerDeck,1.70],...stairs([2.83,markerDeck,1.777],[4.63,top,1.777],12),
     ridge(2.21),ridge(-.47)],1.38);
}

function bikeLoop() {
  // Use the rendered road's heightfield. The inner passing line stays
  // clear of the scene rider's outer turnarounds and both shoulders.
  const road = summitRoad(), at = terrainSampler(mountains.hehuan), rows = [];
  function add(x,z) { rows.push([x,at(x,z)+.145,z]); }
  const radius = .67, segments = 144;
  for (const sign of [1,-1]) {
    for (let i=0; i<=segments; i++) {
      const p = lerp(.14,.86,sign===1?i/segments:1-i/segments);
      const center = road.getPointAt(p), dir = road.getTangentAt(p).multiplyScalar(sign);
      const side = lerp(radius,.04,smoothstep(Math.min(i,segments-i),0,10));
      add(center.x+side*dir.z,center.z-side*dir.x);
      if (i<segments) continue;
      for (let j=1; j<12; j++) {
        const f = radius*Math.sin(Math.PI*j/12), s = radius*Math.cos(Math.PI*j/12);
        add(center.x+dir.x*f+dir.z*s,center.z+dir.z*f-dir.x*s);
      }
    }
  }
  rows.push(rows[0]);
  const [x,y,z] = rows[6];
  const result = singleFile([x,y+2,z], '騎單車遊合歡山', 0, rows, 2.15);
  result.cycle = true;
  return result;
}

function dawn() {
  const island = mountains.tashan;
  const y = sunriseDeck(terrainSampler(island), (x,z) => elevation(x,z,island));
  const result = paired([-1.46,y+1.55,-11.61], '在阿里山遠眺山景', east, guest => {
    const z = -11.61+(guest?.387:-.387);
    return [[-1.43,y,z],[.08,y,z]];
  });
  result.sunrise = '在阿里山看晨光';
  return result;
}

// Matching forestPlatform's rail + .31 and forestLookout's signal deck.
// The eastern ascent is a single-file path between the flagger and bench.
const platform = 6.413, signal = 7.795;
function tree() {
  return singleFile([3.41,8.28,13.43], '漫步阿里山神木步道', Math.PI+.21,
    [[1.52,platform,12.78],...stairs([2.205,platform,12.78],[4.26,signal,12.78],10),
     [4.93,signal,12.78],[4.93,signal,10.88],[4.38,signal,10.88]]);
}

function railway() {
  return singleFile([-1.68,platform+2,14.24], '在阿里山車站看小火車', 0,
    [[-1.85,platform,14.24],[1.37,platform,14.24]]);
}

const routes = {
  qixing: [tea,street,cinema], shamao: [waterfall,suspensionBridge,tramStop],
  hehuan: [marker,summit,bikeLoop], tashan: [dawn,tree,railway]
};
const cache = new Map();
function route(site,variant,accessible) {
  // Both members of an accessible outing stay on the level route together.
  const index = accessible ? (site==='qixing'?1:0) : variant;
  const build = routes[site][index] ?? routes[site][0];
  if (!cache.has(build)) cache.set(build,build());
  return cache.get(build);
}

export function ridgeStop(site, variant=0, accessible=false) {
  const { stop:[x,y,z] } = route(site,variant,accessible);
  const island = mountains[site];
  return new Vector3(x+island.x,y,z+island.z);
}

export function ridgeStroll(meeting,site,progress,{hour,duration,variant=0,accessible=false}) {
  const trip = route(site,variant,accessible), island = mountains[site];
  const {guest,point} = meeting, path = guest && trip.companion ? trip.companion : trip.path;
  const t = MathUtils.clamp(progress,0,1);
  let label = trip.label;
  meeting.action = 'walk';
  meeting.cycle = !!trip.cycle;
  meeting.sit = 0;
  meeting.photo = 0;
  if (trip.cycle) {
    meeting.angle = sample(path,(path.length*t+(guest?0:trip.gap))%path.length,point,false);
  } else {
    const age = Math.min(t,1-t)*duration;
    const run = Math.min(path.length-trip.gap, duration*.36);
    const walk = Math.min(duration*.39,Math.max(2,run/.77));
    const delay = trip.action==='cinema' && guest ? .96 : 0;
    const fraction = smoothstep(age,delay,walk+delay);
    const distance = (guest?0:trip.gap)+run*fraction;
    meeting.angle = sample(path,distance,point,t>.5);
    if (fraction>.97) {
      const linger = Math.max(0, age-walk-delay);
      const look = trip.facing + (guest?.1:-.1) + .12*Math.sin(linger*1.35+(guest?Math.PI:0));
      const delta = look - meeting.angle;
      meeting.angle += Math.atan2(Math.sin(delta),Math.cos(delta))*smoothstep(fraction,.97,1);
      if (trip.seat) {
        meeting.action = trip.action;
        meeting.sit = smoothstep(linger,0,.64);
        meeting.seat = trip.seat;
        meeting.gesture = meeting.sit*(.5+.5*Math.sin(linger*1.8+(guest?Math.PI:0)));
      } else {
        // One short, staggered photo. Both walkers put the phone away
        // before turning back, even for the shortest shared visit.
        const hold = duration-2*walk, phase = t*duration-walk-hold*(guest?.63:.35);
        meeting.photo = (1-smoothstep(Math.abs(phase),.58,1.32))*smoothstep(linger,0,.65);
      }
    }
    if (trip.night && hour>=17) label=trip.night;
    if (trip.sunrise && hour<8) label=trip.sunrise;
    if (meeting.partner && variant===0 && !accessible && (site==='qixing'||site==='tashan'))
      label='和鄰居'+label;
  }
  point.x += island.x;
  point.z += island.z;
  meeting.label = label;
  return meeting;
}
