// Build a standalone review copy. No service or remote data is required.
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {length, planningData} from '../planning/transport.mjs';
import {transitPace} from '../src/transit-pace.js';
import {diagram} from '../planning/diagram.mjs';

const dest=resolve(process.argv[2]??'artifacts/transport');
await mkdir(dest,{recursive:true});
const data=planningData();
const {west:w, port:p, east:e}=data;
const coords=([x,z])=>'('+x+', '+z+')';
const routes=[
  {
    id:'west',tag:'B1',name:'西岸生活線',stage:'新建提案',mode:'公車',layer:'步行轉乘',
    intro:'把就醫、上學與休閒串成一趟車。從社區醫院到共學學校可直達，沿線三站都能步行轉乘鐵路。',
    map:'由北往南依序為社區醫院、共學學校、海風摩天輪。綠色路線沿西側海面延伸，站點以短棧道接上各島環道。',
    keys:['規劃公車道','步行轉乘','既有鐵路'],
    stats:[['單程',w.oneWay+' 秒'],['一個循環',w.period+' 秒'],['新增站點','3 站']],
    times:[0,w.run[0],w.oneWay], end:w.oneWay,
    notes:w.stops.map(s=>s.islandName+' ／ 步行接'+s.station+'，約 '+Math.round(s.walkLength)+' 單位'),
    heading:'優先服務就醫和上學',
    body:'沿西岸外海新增單線公車專用橋面，由一輛兩端都可駕駛的低地板電動巴士往返。兩側開門，端站換向，不需倒車或占用行人橋。車上保留輪椅席和陪同座位。',
    facts:[
      ['班距試算','醫院發車後第 '+w.run[0]+' 秒到校，停 '+w.dwell+' 秒，再行駛 '+w.run[1]+' 秒到休閒島。端站各停 '+w.layover+' 秒。一輛車跑完全程後，同方向約每 '+w.period+' 秒一班。'],
      ['站台與轉乘','三座站台都設在車道東側，接各島西側環道。候車亭和輪椅迴轉區設在棧道旁，行人可直接通過。轉乘距離依遊戲坡道路徑估算，沿行人橋繞往月台。'],
      ['施工前要查','路線長約 '+(length(w.paths[0])+length(w.paths[1])).toFixed(1)+' 單位。中心線距海岸及山體外緣至少 3 單位。先做醫院到學校示範段，實測轉彎、橋墩、水道淨空、步道高差及車門坡板，再決定是否延至休閒島。']
    ],
    details:w.stops.map(s=>[s.name,'停靠中心 '+coords(s.at)+'，棧道接環道 '+coords(s.ring)])
  },
  {
    id:'port',tag:'B2',name:'潮港接駁線',stage:'回程增站',mode:'公車',layer:'新站步道',
    intro:'沿用潮港航空站與海陶工坊之間的接駁車。去程維持直達，回程試停迎風牌樓東，開放沿途居民上車。',
    map:'接駁車從海陶工坊出發，沿環島道路東側到迎風牌樓東，再經北岸和西岸回到潮港航空站。迎風牌樓東為新增的回程站。',
    keys:['回程試停路線','新增步道','既有環島路'],
    stats:[['回程',p.airport-p.leaveShop+' 秒'],['新增停靠',(p.departure-p.arrival)+' 秒'],['轉機餘裕',(p.flight-p.airport)+' 秒']],
    times:[0,p.arrival-p.leaveShop,p.airport-p.leaveShop],end:p.airport-p.leaveShop,
    notes:['既有起點 ／ 旅程第 '+p.leaveShop+' 秒離站','候選站 ／ 第 '+p.arrival+' 秒到、'+p.departure+' 秒開','既有終點 ／ 第 '+p.airport+' 秒抵達'],
    heading:'先試一站，保留轉機時間',
    body:'三條路線中，這一站最適合先試辦。使用原有車輛和道路，維持與 AE86 分道。此站只提供回航空站的乘車服務，隨航班發車。潮港與主群島之間仍需搭機。',
    facts:[
      ['原有旅程','依遊戲旅程計時，第 '+p.board+' 秒離開航空站，第 '+p.shop+' 秒到工坊。回程分為行駛 '+(p.arrival-p.leaveShop)+' 秒、停站 '+(p.departure-p.arrival)+' 秒、行駛 '+(p.airport-p.departure)+' 秒。第 '+p.flight+' 秒離島，預留 '+(p.flight-p.airport)+' 秒銜接。'],
      ['無階差候車區','增設約 '+length(p.access).toFixed(2)+' 單位長的步道，接回牌樓旁既有路網。分段抽樣所得最大縱坡約 '+p.grade.toFixed(2)+'%。候車亭退到通行帶之外，車門與路緣間需設可收折坡板。'],
      ['試車條件','先驗車門方向、後視鏡與彎道淨空，禁止鄰車在站區甩尾。有人需要較長上車時間時延長停靠，轉機餘裕不足就調整班表，禁止加速追班。']
    ],
    details:[['新增站點','車心 '+coords(p.stops[1].at)+'，站棚 '+coords(p.shelter)],['步道折點',p.access.map(coords).join(' → ')],['行車試算','前後兩段平均速度各為 '+(length(p.paths[0])/(p.arrival-p.leaveShop)).toFixed(2)+'、'+(length(p.paths[1])/(p.airport-p.departure)).toFixed(2)+' 單位／秒，試車時需驗證加減速及乘客舒適度。']]
  },
  {
    id:'east',tag:'M1',name:'潮弧機車道',stage:'既有路廊改善',mode:'機車',layer:'海景步道',
    intro:'沿用居民住宅島與 101 商業與工作島之間的潮弧大橋。優先改善兩端行穿線和停車動線，保留西側海景步道。',
    map:'機車往北走東側，往南走西側。行人步道獨立設在機車道西邊。兩處行穿線分別設於商場端和住宅端。',
    keys:['往 101 商場','獨立步道','返回住宅島'],
    stats:[['行車方向','雙向'],['停車位',e.bays[0].length*2+' 格'],['行穿線','2 處']],
    times:[0,100], end:100,
    notes:['從住宅車格出發，經住宅端行穿線','先停車再步行至商場、夜市或辦公樓'],
    heading:'讓行人先過，機車再轉彎',
    body:'維持一座大橋。北向和南向各一條專用車道，車道中心分居橋軸兩側 0.46 單位。行人步道位於橋軸西側 2.14 單位，寬 1.76 單位。公車不進入這座橋。',
    facts:[
      ['兩端優先改善','在兩處行穿線前補上減速標線及停讓線。沿用現有行人感應，另加固定讓行圖案及觸覺邊界，讓人不必只靠閃燈和顏色辨識。'],
      ['停車與步行','各端 '+e.bays[0].length+' 格，沿用原有車位配對及雨天步行機制。候車、牽車與停車動線分開，住宅端西出口和坡道前不得臨停。'],
      ['其他四處預留帶','候機、醫療、教育與休閒島各保留一段，寬 1.5 單位，兩側各留 0.25。先作島內停放或牽行評估。各段互不相連，不開放跨島騎行，也不占用消防車出勤道。']
    ],
    details:e.reserves.map(s=>[s.name,s.line.map(coords).join(' → ')])
  }
];

const figures=routes.map((r,i)=>{
  const line=data[r.id];
  const stops=line.stops.map((stop,j)=>'<li><span class="number">'+(j+1)+'</span><div><strong>'+stop.name+'</strong><span>'+r.notes[j]+'</span></div></li>').join('');
  const steps=r.times.map((t,j)=>'<button type="button" data-go="'+t+'">'+line.stops[j].name+'</button>').join('');
  const info=r.facts.map(([h,s])=>'<div><h4>'+h+'</h4><p>'+s+'</p></div>').join('');
  const details=r.details.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('');
  const stats=r.stats.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('');
  const dwell=i===0?w.dwell:i===1?p.departure-p.arrival:0;
  return `<section class="sheet" data-dwell="${dwell}" id="${r.id}" aria-labelledby="h-${r.id}">
    <div class="spread"><div class="visual">
    <div class="tools"><span class="tag">${r.tag}　${r.stage}</span>
      <span class="js"><button type="button" data-layer aria-pressed="true">${r.layer}</button><button type="button" data-zoom aria-pressed="false">放大圖面</button></span></div>
    <div class="diagram" role="region" aria-label="${r.name}路線圖" tabindex="0">${diagram(r.id,line,r.name,r.map)}</div>
    <ul class="legend">${r.keys.map((text,j)=>'<li class="key'+j+'">'+text+'</li>').join('')}</ul></div>
    <div class="overview"><p class="eyebrow">0${i+1}　／　${r.mode}　·　${r.stage}</p>
    <h2 id="h-${r.id}">${r.name}</h2><p>${r.intro}</p><dl class="stats">${stats}</dl>
    <ol class="stops">${stops}</ol>
    <div class="simulation js">
      <div class="bar"><label for="range-${r.id}">${i===2?'北向試騎':i===1?'回程試乘':'單程試乘'}</label><output for="range-${r.id}" aria-live="off"></output></div>
      <input type="range" min="0" max="${r.end}" step="1" value="0" id="range-${r.id}">
      <div class="jump">${steps}</div>
      <small>${i===2?'拖曳查看一號車格到對岸車格的路徑。':'拖曳查看位置，或選站名跳到該站。時間與位置為試算。'}</small>
    </div></div></div>
    <div class="notes"><h3>${r.heading}</h3><p>${r.body}</p><div class="facts">${info}</div>
    <details><summary>${i===2?'四處預留帶端點':'站點座標與銜接'}</summary><dl>${details}</dl></details></div>
  </section>`;
}).join('\n');
const template=await readFile(new URL('../planning/preview.html',import.meta.url),'utf8');
const output=template.replace('<!--routes-->',figures).replace('/* bus pace */',transitPace.toString());
await writeFile(resolve(dest,'Newisland-transport.html'),output);
await writeFile(resolve(dest,'Newisland-transport.json'),JSON.stringify({
  status:'design-study',system:'world X,Z; north = -Z; map units and simulated seconds',
  ...data
},null,2)+'\n');
