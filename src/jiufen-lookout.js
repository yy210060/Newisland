import {recordRail} from './rail-footprints.js';
import {scenicLight} from './scenic-light.js';
import {SphereGeometry} from 'three';
import {nightBatch} from './night-lighting.js';
import {random} from './terrain.js';
import {materialFor} from './materials.js';
import {addDistrictSigns} from './district-features.js';
import {jiufenTerraces} from './mountains.js';

const timber = '#603a2c', trim = '#b8834d', tile = '#465953', teaGreen = '#266650';
const plank = (k,x,y,z,w,h,d,c=timber,tilt=0,finish='timber') =>
  k.part('box',x,y,z,w,h,d,c,0,tilt,finish);

// A single emissive batch catches the paper lanterns
// without registering dozens of dynamic lights in the mountain scene.
function lanternStreet(k, group) {
  const lights=[];
  function lantern(x,y,z,r=.14) {
    const h=r*2.38;
    k.part('sphere',x,y,z,r*2,h,r*2,'#d73923');
    for(const s of [-1,1]) {
      k.part('column',x,y+s*h*.473,z,r*.89,r*.27,r*.89,'#603523');
      k.part('column',x,y+s*h*.391,z,r*1.29,r*.096,r*1.29,'#e09a35');
    }
    plank(k,x,y-h*.75,z,.021,h*.49,.025,'#c13a21');
    lights.push({x,y,z,w:r*2.055,h:h*1.022,d:r*2.055,paint:'#ff5c2e'});
  }
  function finish() {
    const shape=new SphereGeometry(.5,12,8);
    const batch=nightBatch(lights,shape);
    batch.name='jiufen-red-lanterns';
    group.add(batch);
  }
  return {lantern,finish};
}

// Broad eaves, staggered galleries, shutters and lanterns wrap both
// street-facing elevations. Keep the stair against the west wall open.
function teahouse(k, ax,ay,az,lantern,plaque) {
  const front=az+.92, left=ax-1.29;
  const height=1.29;
  plank(k,ax,ay+1.935,az,2.58,3.87,1.84,'#784d37');
  for(let storey=0;storey<3;storey++){
    const y=ay+storey*height;
    const balcony=front+.54;
    plank(k,ax,y+.044,front+.235,2.80,.09,.673,'#9d6a47');
    plank(k,ax,y+.075,balcony,2.84,.147,.101);
    const spans=storey ? [[ax,2.82]] : [[ax-.9,.98],[ax+.9,.98]];
    for(const [x,width] of spans) {
      plank(k,x,y+.430,balcony,width,.066,.078,trim);
      plank(k,x,y+.273,balcony,width,.037,.066);
    }
    for(let i=-8;i<=8;i++){
      if(!storey && Math.abs(i)<3)continue;
      plank(k,ax+i*.166,y+.283,balcony,.039,.33,.046);
    }
    for(let i=-2;i<=2;i++){
      const x=ax+i*.492;
      const door=!storey&&!i;
      plank(k,x,y+.632,front+.013,.43,door?1.1:.82,.048,'#302e29');
      plank(k,x,y+.646,front+.043,.385,.652,.023,'#477d71',0,'glass');
      k.lamp(x,y+.646,front+.06,.362,.64,.022,'#ffc27b');
      plank(k,x,y+.65,front+.081,.028,.688,.027,teaGreen);
      for(const offset of [.47,.81])plank(k,x,y+offset,front+.082,.407,.034,.03,teaGreen);
    }
    for(let i=0;i<=3;i++){
      const z=az+(i-1.5)*.441;
      plank(k,left-.01,y+.615,z,.048,.717,.393,teaGreen);
      k.lamp(left-.04,y+.617,z,.025,.61,.3,'#feb562');
      for(let j=0;j<4;j++)plank(k,left-.058,y+.37+j*.162,z,.029,.079,.337,teaGreen);
    }
    for(const s of [-1,1]){
      const x=ax+s*1.345;
      plank(k,x,y+.65,balcony-.087,.095,1.28,.09);
      plank(k,x,y+.43,front+.23,.065,.064,.577,trim);
      plank(k,x,y+1.03,balcony-.24,.075,.091,.47,'#92603d',.61);
      plank(k,x,y+.46,front+.1,.077,.271,.29,teaGreen);
    }
    plank(k,ax,y+1.142,front+.28,2.93,.106,.81,tile,.175,'roof');
    plank(k,ax,y+1.028,front+.681,2.94,.073,.062,'#8d5632');
    plank(k,left-.094,y+1.087,az,.33,.124,1.86,tile,0,'roof');
    for(let i=-8;i<=8;i++)
      plank(k,ax+i*.17,y+1.198,front+.28,.045,.029,.845,'#63817a',.175,'roof');
    if(!storey)for(const x of [ax-.501,ax+.501])
      plank(k,x,y+.959,front+.721,.046,.269,.071);
    for(let i=-2;i<=2;i++) {
      if(!storey && Math.abs(i)<2)continue;
      const x=ax+i*.54;
      plank(k,x,y+.943,front+.72,.023,.204,.023);
      lantern(x,y+.777,front+.72,.135);
    }
    for(let i=-1;i<=1;i++){
      const z=az+i*.63;
      plank(k,left-.298,y+.968,z,.017,.273,.017);
      lantern(left-.298,y+.807,z,.119);
    }
  }
  const y=ay+3*height;
  for(const s of [-1,1]){
    plank(k,ax,y+.125,az+s*.558,3.12,.134,1.251,tile,s*.349,'roof');
    plank(k,ax,y-.083,az+s*1.148,3.17,.126,.12,timber);
    for(let i=-10;i<=10;i++)
      plank(k,ax+i*.149,y+.212,az+s*.558,.064,.051,1.25,i%2?'#668073':'#739183',s*.349,'roof');
  }
  plank(k,ax,y+.106,az,2.581,.224,1.169,timber);
  plank(k,ax,y+.222,az,2.582,.147,.621,timber);
  plank(k,ax,y+.406,az,3.22,.138,.168,'#3a4e48',0,'roof');
  for(const s of [-1,1])plank(k,ax+s*1.524,y+.476,az,.203,.109,.169,'#d2b175',0,'stone');
  plaque('阿妹茶樓',ax,ay+.819,front+.792,1.366,.35,'#763929');
}

function galleryGarden(k,at) {
  const railZ=-5.506;
  recordRail(k,[5.861,8.146,railZ],[8.991,8.146,railZ],.067);
  // The lane is cantilevered over the lower rock face. Keep flower
  // troughs outside the balusters and leave both ends open to the steps.
  plank(k,7.422,7.506,-5.927,3.27,.173,.978,'#977558');
  for(const y of [7.75,7.96,8.146])plank(k,7.426,y,railZ,3.13,.044,.067,y>8.14?trim:timber);
  for(let i=0;i<=8;i++){
    const x=5.87+i*.39;
    plank(k,x,7.869,railZ,.059,.635,.061);
    if(i%2===0){
      plank(k,x,8.181,railZ,.094,.056,.084,trim);
      k.lamp(x,8.115,railZ+.028,.069,.069,.022,'#ffb85d');
      const base=at(x,railZ)-.11;
      plank(k,x,(base+7.52)/2,railZ-.015,.128,7.52-base,.127);
      plank(k,x,7.08,railZ-.072,.091,.948,.096,trim,-.55);
    }
  }
  for(let i=0;i<4;i++){
    const x=6.26+i*.78;
    plank(k,x,7.531,railZ+.122,.697,.184,.217,'#893f2b');
    plank(k,x,7.623,railZ+.122,.716,.04,.235,'#bf6e46');
    for(let j=-1;j<=1;j++){
      const dx=x+j*.198;
      k.part('canopy',dx,7.661,railZ+.13,.31,.196,.247,j?'#527c42':'#759e51');
      const h=.278+.195*(1+Math.sin(i*2+j*7));
      k.part('canopy',dx,7.616-h*.36,railZ+.231,.117,h,.135,j?'#498143':'#567945');
      k.part('canopy',dx,7.737,railZ+.196,.092,.101,.104,j?'#db5362':'#ffc173');
    }
  }
}

function teaDeck(k,y,lantern){
  // Clear the tea server's route and keep the open approach from the east.
  for(const x of [-8.964,-6.539])for(const z of [-3.895,-2.068]){
    plank(k,x,y+.79,z,.083,1.58,.084);
    plank(k,x,y+.095,z,.146,.19,.142,'#7c6853',0,'stone');
  }
  for(let i=0;i<14;i++)plank(k,-9.021+i*.196,y+1.693,-3.00,.174,.049,2.31,trim);
  for(const z of [-3.895,-2.068])plank(k,-7.75,y+1.595,z,2.84,.136,.123,timber);
  for(const x of [-8.9,-6.601])lantern(x,y+1.374,-2.003,.138);
  for(let i=0;i<11;i++)plank(k,-9.00+i*.25,y+.228,-1.948,.062,.483,.071);
  plank(k,-7.75,y+.479,-1.948,2.67,.059,.094,trim);
  for(const x of [-8.45,-7.08]) {
    for(const dx of [-.29,.29])plank(k,x+dx,y+.119,-2.42,.078,.238,.29);
    plank(k,x,y+.268,-2.42,.89,.075,.291,'#986844');
  }
}

// The ceramic stall fits on the western end of the terrace. Its display
// ends before the tea server's desk, leaving the eastern entrance open.
function teaStall(k,y,plaque){
  const x=-8.57, z=-3.48;
  plank(k,x,y+.232,z,.486,.466,.528,'#935638');
  plank(k,x,y+.498,z,.573,.075,.624,trim);
  for(const side of [-1,1]) {
    plank(k,x+side*.213,y+.745,z-.223,.035,.622,.041,timber);
    plank(k,x+side*.16,y+1.293,z-.223,.017,.28,.02,trim);
  }
  plaque('陶製茶具',x,y+1.167,z-.175,.56,.205,'#345949');
  for(const h of [.694,.864])plank(k,x,y+h,z-.211,.476,.035,.165,'#714431');
  for(let i=0;i<3;i++){
    const up=y+.713+i%2*.168;
    const bx=x+(i-1)*.135;
    k.part('column',bx,up+.056,z-.21,.102,.111,.102,i?'#41726c':'#b3613f');
    k.part('column',bx,up+.122,z-.21,.109,.021,.109,'#e8c695');
  }
  // Red unglazed pot, knob and spout facing a row of celadon cups.
  const px=x-.112, py=y+.609;
  k.part('sphere',px,py,z+.020,.199,.153,.196,'#9a4826');
  k.part('column',px,py+.074,z+.02,.114,.036,.114,'#753f30');
  k.part('column',px,py+.101,z+.02,.044,.033,.044,trim);
  k.part('column',px,py+.018,z+.12,.054,.129,.054,'#9a4826',0,.962);
  for(let i=0;i<3;i++){
    const cx=x+.079+(i%2)*.108,cz=z+.084*i;
    k.part('column',cx,y+.564,cz,.082,.061,.082,'#b6cfb3');
    k.part('column',cx,y+.595,cz,.063,.007,.063,'#9b5729');
  }
}

// Reserve the roof parapet for a ribbed tin tank. On gabled houses the
// rainwater runs into the existing street drain via a copper downspout.
function laneHouse(k,x,y,z,w,d,stories,flat,index){
  const eave=y+stories*1.15+.182,front=z+d/2;
  if(flat && z< -5 && index%3!==0){
    const cx=x+w*.083, cz=z-d*.129, floor=eave+.36;
    for(const side of [-1,1])
      plank(k,cx+side*.125,floor+.062,cz,.048,.124,.267,'#4e5e62');
    k.part('column',cx,floor+.317,cz,.364,.402,.364,'#92a7aa',0,0,'metal');
    for(const h of [.156,.295,.456])
      k.part('column',cx,floor+h,cz,.389,.021,.389,'#cad2b9',0,0,'metal');
    k.part('column',cx,floor+.534,cz,.14,.042,.14,'#617577',0,0,'metal');
    plank(k,cx+.22,floor+.196,cz,.032,.57,.033,'#915e3d');
    plank(k,cx+.19,floor+.461,cz,.088,.033,.033,'#cbab76');
  } else if(index%3===0) {
    const side=index%2?1:-1, pipe=x+side*(w*.5-.053);
    plank(k,pipe,(y+eave)*.5,front+.069,.04,eave-y,.041,'#754439');
    for(const h of [y+.27,eave-.29])plank(k,pipe,h,front+.051,.081,.044,.103,trim);
    plank(k,x,eave+.039,front+.081,w+.063,.075,.083,'#664032');
  }
  // Cloth storefronts hang high on the building face, not over the steps.
  if(flat && index%4===0){
    const color=['#973c36','#345e5b','#3d566e'][index%3];
    for(let i=-2;i<=2;i++) {
      const cx=x+w*i*.156;
      plank(k,cx,y+.872,front+.20,w*.152,.197,.037,i%2?color:'#f2c585');
      if(i%2)plank(k,cx,y+.807,front+.229,w*.126,.022,.021,trim);
    }
    k.lamp(x,y+.858,front+.125,w*.56,.021,.029,'#ffc773');
  }
}

export const jiufenStreets = {
  qingbian: [[-10.6, -.9], [-7.1, -2.05], [-3, -3.7], [.1, -4.25], [2.8, -5.95], [5.36, -5.95], [8.9, -5.95], [10.6, -6.55], [13.0, -7.8]],
  jishan: [[-8.8, -4.75], [-5.1, -5.6], [-1.5, -6.75], [1.55, -8.45], [3.02, -9.40], [5.36, -9.42], [8.3, -9.66], [11.9, -10.42], [14.1, -11.8]],
  hillside: [[-3.5, -11.32], [1.1, -11.80], [4.56, -12.81], [8.4, -13.16], [13.01, -14.04]],
  shuqi: [[5.36, -1.26], [5.36, -5.95], [5.36, -9.42], [4.56, -12.81], [4.85, -15.5]]
};

export function jiufenHeight(at,x,z) {
  const start=at(5.36,-1.26)+.14;
  const rise=Math.min(1,Math.max(0,(-z-1.26)/4.29));
  return Math.max(start+(7.68-start)*rise, at(x,z)+.15);
}

export function jiufenLookout(k, group, at, clear, house, helpers) {
  const {plot, samplePath, ribbon, surface} = helpers;
  const {lantern, finish}=lanternStreet(k,group);
  const {light,build}=scenicLight('jiufen-warm-paving');
  const surfaces = {
    qingbian: [.94, '#a49a8f'], jishan: [.82, '#ac9d8b'], hillside: [.73, '#91897e'], shuqi: [.89, '#bdb09e']
  };
  const roadside = [];
  const drainage = surface('#575952');
  const stoneTiles = materialFor('stone');
  for (const [name, route] of Object.entries(jiufenStreets)) {
    const [width, color] = surfaces[name], line = samplePath(route, .20);
    const height = name === 'shuqi' ? .105 : .061;
    const paving = surface(color);
    paving.map = stoneTiles.map;
    paving.normalMap = stoneTiles.normalMap;
    paving.normalScale.set(1.5, 1.5);
    // Continue the theatre forecourt past the tea rooms without making
    // pedestrians climb the natural dip under the eastern end of the lane.
    function deckAt(x,z) {
      const grade=at(x,z)+height;
      if(name!=='qingbian' || x<1.5) return grade;
      const top=x<3 ? 6.8+(x-1.5)*.5 : x<4.6 ? 7.57 : x<9 ? 7.63 : 7.63-(x-9)*.42;
      return Math.max(grade,top);
    }
    const street = ribbon(line,width,deckAt,paving);
    if(name==='qingbian') {
      for(let i=1;i<line.length;i++){
        const [x,z]=line[i], [a,b]=line[i-1];
        const h=Math.min(deckAt(x,z),deckAt(a,b))-.014;
        if(h<=Math.min(at(x,z-.48),at(x,z+.48))+.035)continue;
        const foot=Math.min(at(x,z-.48),at(x,z+.48),at(a,b))-.18;
        plank(k,(x+a)/2,(h+foot)/2,(z+b)/2,.235,h-foot,.92,'#947c68',0,'stone');
      }
    }
    const positions = street.geometry.getAttribute('position'), uv = street.geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, positions.getX(i) / 2.6, positions.getZ(i) / 2.6);
    street.name = 'jiufen-' + name;
    group.add(street);
    if (name === 'jishan') {
      const side = line.map(([x, z], i) => {
        const [ax, az] = line[Math.max(0, i - 1)], [bx, bz] = line[Math.min(line.length - 1, i + 1)];
        const offset = (width / 2 + .054) / Math.hypot(bx - ax, bz - az);
        return [x - (bz - az) * offset, z + (bx - ax) * offset];
      });
      group.add(ribbon(side, .096, (x, z) => at(x, z) + .043, drainage));
    }
    for (const [i, [x, z]] of line.entries()) {
      roadside.push({ x, z, width });
      if (i % 5 === 0) clear(x, z, width + .4, 1.37);
    }
  }
  const stairsLine = samplePath(jiufenStreets.shuqi, .238);
  const stairHeight=(x,z)=>jiufenHeight(at,x,z);
  for (let i = 1; i < stairsLine.length; i++) {
    const [x, z] = stairsLine[i - 1], [nx, nz] = stairsLine[i];
    const cx = (x + nx) / 2, cz = (z + nz) / 2;
    const top = Math.max(stairHeight(x,z),stairHeight(nx,nz));
    const floor = Math.min(at(x-.43,z),at(x+.43,z),at(nx,nz)) - .11;
    if(i%2===0 && (z>-5.6 || z< -9.6))
      light(cx,top+.011,cz,.423,.115,.59);
    if(i%3===0 && (z>-5.6 || z< -9.6))
      k.lamp(cx,top-.052,z+.017,.57,.024,.017,'#ffcd79');
    k.part('box', cx, (top + floor) / 2, cz, .89, top - floor, Math.hypot(nx - x, nz - z) + .022,
      i % 5 === 0 ? '#d6c5af' : '#a89a89', Math.atan2(nx - x, nz - z), 0, 'stone');
  }
  const labels = [], lots = [];
  function plaque(text, x, y, z, width, height, paint) {
    k.part('box', x, y, z - .026, width + .10, height + .08, .09, paint, 0, 0, 'timber');
    labels.push({ x, y, z: z + .024, width, height, text: [text], color: paint });
  }
  const theater = jiufenTerraces[0], tx = theater.x, tz = theater.z - .85;
  const ty = plot(k, at, tx, tz, 2.85, 2.12, '#ada08d');
  // Leave an actual recessed entrance, so viewers can walk into shadow
  // underneath the marquee instead of disappearing on a solid facade.
  k.part('box',tx,ty+.73,tz-.86,2.63,1.46,.16,'#453935',0,0,'stone');
  k.part('box',tx,ty+1.55,tz,2.87,.24,2.15,'#4f5554',0,0,'roof');
  k.part('box',tx,ty+1.71,tz-.16,1.6,.14,.86,'#d6d4b3');
  for(const side of [-1,1]){
    k.part('box',tx+side*1.23,ty+.73,tz,.17,1.46,1.85,'#97877b',0,0,'stone');
    k.part('box',tx+side*.955,ty+.65,tz+.875,.72,1.3,.15,'#a28d78',0,0,'stone');
    k.part('box',tx+side*.60,ty+.62,tz+.97,.058,1.24,.11,'#993736',0,0,'timber');
  }
  // Two small banks of velvet seats flank a clear central aisle.
  plank(k,tx,ty+.829,tz-.752,1.85,1.01,.05,'#24212c');
  plank(k,tx,ty+.829,tz-.72,1.69,.91,.021,'#fbedd1');
  for(const side of [-1,1])for(const row of [-.32,.21]){
    const x=tx+side*.75;
    plank(k,x,ty+.132,tz+row,.51,.246,.32,'#572e36');
    plank(k,x,ty+.268,tz+row,.55,.062,.34,'#b4423d');
    plank(k,x,ty+.386,tz+row+.156,.54,.442,.065,'#983137');
  }
  const facade = tz + .98;
  for (const side of [-1, 1]) {
    k.part('box', tx + side * 1.21, ty + .62, facade + .125, .13, 1.24, .21, '#b2a08c', 0, 0, 'stone');
  }
  k.part('box', tx, ty + 1.71, facade + .18, 2.83, .115, .44, '#70665a', 0, 0, 'stone');
  k.part('box', tx, ty + 1.436, facade, 2.71, .48, .30, '#988677', 0, 0, 'stone');
  k.lamp(tx, ty+1.18, facade+.121, 1.14, .028, .05, '#ffc972');
  for (const x of [tx - .98, tx + .98]) {
    k.part('box', x, ty + .71, facade + .183, .28, .46, .063, '#79473d', 0, 0, 'timber');
    k.lamp(x, ty + .76, facade + .223, .18, .25, .027, '#edd09a');
  }
  plaque('昇平戲院', tx, ty + 1.32, facade + .174, 1.43, .35, '#5e4943');
  const theaterCourt = plot(k, at, 3.78, -5.93, 1.91, 1.39, '#ad9a87');
  for (const step of [1,2]) {
    const rise=(ty-theaterCourt)*step/2;
    k.part('box',3.64,theaterCourt+rise/2,-6.0875-step*.225,1.13,rise,.225,'#bbad99',0,0,'stone');
  }
  k.part('box', 3.63, theaterCourt + .155, -5.47, 1.08, .28, .17, '#73665b', 0, 0, 'stone');
  clear(tx, tz, 3.12, 2.68);
  lots.push([tx, tz, 1.58, 1.26]);

  light(3.62,theaterCourt+.013,-5.978,.73,.43,.63);
  light(3.61,ty+.012,-6.975,.564,.31,.707);
  galleryGarden(k,at);
  for(const x of [6.54,7.38,8.29])light(x,7.641,-5.916,.576,.404,.5);
  const ax=7.46, az=-7.84;
  const ay=plot(k,at,ax,az,3.04,2.63,'#8e7562');
  teahouse(k,ax,ay,az,lantern,plaque);
  // A projecting hanging sign on the eastern corner, above the lane.
  const signX=ax+1.49;
  for(const h of [1.49,2.261])
    plank(k,signX-.054,ay+h,az+1.346,.368,.056,.074,trim);
  plank(k,signX+.107,ay+1.873,az+1.347,.054,.855,.075,timber);
  for(const side of [-1,1])plank(k,signX+side*.127,ay+1.992,az+1.54,.022,.54,.034,trim);
  plank(k,signX,ay+2.248,az+1.48,.73,.046,.366,timber);
  plaque('飯糰與茶',signX,ay+1.763,az+1.591,.691,.333,'#2d554b');
  k.lamp(signX,ay+2.201,az+1.539,.531,.033,.032,'#ffd58c');
  clear(ax,az,3.61,3.69);
  lots.push([ax,az,1.79,1.86]);
  // A scalloped canopy of lamps over the cinema entrance. Keep both
  // edges of the ticket queue and its two steps free of furniture.
  for(let i=-6;i<=6;i++) k.lamp(tx+i*.197,ty+1.616,facade+.226,.056,.043,.046,'#ffdb89');
  for(const s of [-1,1]){
    plank(k,tx+s*1.139,ty+.69,facade+.257,.071,1.32,.104,'#715349');
    plank(k,tx+s*.826,ty+.648,facade+.269,.444,.699,.098,'#513b32');
    plank(k,tx+s*.826,ty+.662,facade+.325,.36,.58,.033,'#e0bc81');
    for(let i=0;i<3;i++)plank(k,tx+s*.826,ty+.467+i*.065,facade+.348,.274,.026,.019,'#6b4135');
    k.part('column',tx+s*.826,ty+.799,facade+.343,.211,.041,.211,'#a5342a',0,Math.PI/2);
  }
  // Raised parapet over the restored marquee.
  for(let j=0;j<6;j++)plank(k,tx-.97+j*.391,ty+1.817,facade-.38,.296,.187,.073,'#5a685e');
  plank(k,tx,ty+1.94,facade-.38,2.381,.091,.139,'#b4aa90',0,'stone');

  const deck = plot(k, at, -7.75, -2.97, 2.78, 2.17, '#a2907b');
  teaDeck(k,deck,lantern);
  teaStall(k,deck,plaque);
  light(-7.75,deck+.013,-2.97,1.32,.924,.65);
  clear(-7.75, -2.97, 3.1, 2.5);
  lots.push([-7.75, -2.97, 1.60, 1.2]);
  const rng = random(312815);
  const walls = ['#a58b74', '#8d8576', '#a67464', '#b0a08a', '#ada69a', '#92745d', '#8b948c'];
  const roofs = ['#524b43', '#53564c', '#826452', '#676a68', '#67483b', '#787a6d'];
  for (let row = 0; row < 15; row++) {
    for (let col = 0; col < 17; col++) {
      const x = -11.3 + col * 1.51 + (rng() - .5) * .40;
      const z = -16.2 + row * 1.23 + (rng() - .5) * .37;
      const w = .96 + rng() * .48, d = .94 + rng() * .41;
      const safe = .21 + Math.hypot(w, d) / 2;
      const distance = Math.min(...roadside.map(p => Math.hypot(p.x - x, p.z - z) - p.width * .5));
      if (distance < safe || distance > (row > 10 ? 2.9 : 4.5) ||
        lots.some(([px, pz, hw, hd]) => Math.abs(px - x) < hw + w / 2 + .14 && Math.abs(pz - z) < hd + d / 2 + .11))
        continue;
      const corners = [-1, 1].flatMap(s => [-1, 1].map(t => at(x + s * w / 2, z + t * d / 2)));
      if (Math.max(...corners) - Math.min(...corners) > 1.64) continue;
      const ground = plot(k, at, x, z, w + .15, d + .13, '#8d8372');
      const stories = rng() < .27 && !(x>1 && x<6 && z>-5) ? 2 : 1;
      const color = walls[(row + col * 3) % walls.length], roof = roofs[(col + row * 3) % roofs.length];
      const flat=(row + col) % 4 === 0 || (x>1 && x<6 && z>-5);
      laneHouse(k,x,ground,z,w,d,stories,flat,row+col);
      house(k, x, ground, z, w, d, stories, color, roof, {
        flat, surface: (row + col) % 3 === 0 ? 'brick' : 'concrete', glass: '#4f5752'
      });
      if ((col + row) % 4 === 0) {
        k.part('box', x, ground + .98, z + d * .55, w * .87, .075, .39, '#68584a', 0, .18, 'timber');
        k.part('box', x - w * .18, ground + .33, z + d * .55, w * .23, .46, .06, '#654b3b', 0, 0, 'timber');
      }
      lots.push([x, z, w * .54, d * .54]);
      clear(x, z, w + .66, d + .62);
    }
  }
  // Paired timber portals frame the steps. Lanterns hang over the outer
  // edges, with an uninterrupted centre line through to Jishan Street.
  for (const [x,z] of [[5.36,-1.95],[5.36,-3.49],[5.36,-4.94],[5.23,-10.12],[4.72,-12.14],[4.78,-14.33]]) {
    const y=stairHeight(x,z);
    plank(k,x,y+1.79,z,1.745,.075,.104,trim);
    for (const s of [-1, 1]) {
      const lx = x + s * .543, foot=at(lx,z)-.12;
      plank(k,lx,(y+1.906+foot)/2,z,.088,y+1.906-foot,.087,timber);
      plank(k,lx,y+1.713,z,.187,.082,.147,'#915837');
      plank(k,lx,y+.17,z,.135,.344,.14,'#70675d',0,'stone');
      plank(k,lx,y+.381,z,.12,.042,.126,trim);
      plank(k,x+s*.733,y+1.685,z,.022,.189,.025);
      lantern(x+s*.733,y+1.456,z,.152);
    }
  }
  plaque('基山街',5.23,stairHeight(5.23,-10.12)+1.801,-10.043,.837,.295,'#355b4e');
  plaque('豎崎路',5.36,stairHeight(5.36,-1.95)+1.801,-1.875,.808,.303,'#664336');
  const markerY=at(2.513,-5.214);
  plank(k,2.513,markerY+.527,-5.214,.065,1.23,.068,timber);
  plaque('輕便路',2.513,markerY+1.08,-5.14,.763,.249,'#355b4e');
  finish();
  group.add(build());
  addDistrictSigns(group, labels);
  group.userData.jiufenLots = lots.length;
}
