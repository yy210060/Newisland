// node scripts/check-loading-cache.mjs PATH_TO_BUILT_DIST [mobile|desktop]
// One clean Chromium context, two sequential tabs, same loopback origin.
// No Playwright routing (would disable browser HTTP caching), service workers,
// external data or external connections. Static response bodies are uncompressed.
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile,realpath,writeFile,mkdir} from 'node:fs/promises';
import {extname,resolve,sep,basename} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {residents} from '../src/citizens.js';
import {residentPhase} from '../src/life-data.js';
import news from '../content/weekly-news.json' with {type:'json'};

const dir=resolve(process.env.ATLAS_QA_ARTIFACTS??'artifacts/qa/cache');
await mkdir(dir,{recursive:true});
const root=await realpath(resolve(process.argv[2]??'dist'));
const device=process.argv[3]??'mobile';
assert(['mobile','desktop'].includes(device),'Expected mobile or desktop');
const mobile=device==='mobile';
const settle=Number(process.env.ATLAS_QA_SETTLE_MS??1800);
assert(Number.isInteger(settle)&&settle>=0&&settle<=30000);
const now=Date.parse('2026-12-28T06:12:00Z');
const fixtures={
  '/api/weekly-news':news,'/api/weather':{cloud:28,isDay:true,temp:24,code:2,rain:0,wind:7,windDirection:242,
    sunrise:'2026-12-28T06:18',sunset:'2026-12-28T17:08',fetchedAt:now},
  '/api/life':{now,epoch:now-2000,states:residents.map((item,i)=>residentPhase(item,i,now-2000,now)),entries:[]},
  '/api/promo':{items:[],screenItems:[],canSignIn:false,canManage:false},'/api/animals':{records:[]},
  '/api/residents':{records:[]},'/api/plaza':{entries:[]}
};
const mime={
  '.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.html':'text/html; charset=utf-8',
  '.json':'application/json','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp',
  '.svg':'image/svg+xml','.glb':'model/gltf-binary','.wasm':'application/wasm','.mp3':'audio/mpeg'
};
const policy=await readFile(resolve(root,'_headers'),'utf8');
const rules=[];
let path;
for(const line of policy.split(/\r?\n/)){
  if(line.startsWith('/'))path=line.trim();
  const match=line.match(/^\s+Cache-Control:\s*(.*)/i);
  if(match&&path)rules.push([path,match[1]]);
}
function cachePolicy(name){
  for(const [rule,header] of rules){
    const pattern=rule.split('*').map(piece=>piece.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('.*');
    if(new RegExp('^'+pattern+'$').test(name))return header;
  }
  return 'no-cache';
}
assert.match(cachePolicy('/assets/game.js'),/max-age=31536000/);
assert.match(cachePolicy('/art/train.glb'),/max-age=(604800|31536000)/);
assert.match(cachePolicy('/terrain/water.webp'),/max-age=(86400|31536000)/);
const classify=name=>{
  if(name.endsWith('.js')||name.endsWith('.mjs'))return 'js';
  if(name.endsWith('.glb'))return 'glb';
  if(name.startsWith('/terrain/'))return 'textures';
  if(name.endsWith('.css'))return 'css';
  if(name.endsWith('.woff2'))return 'fonts';
  if(name.endsWith('.bin'))return 'bin';
  if(name.match(/\.(webp|png|jpe?g|svg)$/))return 'images';
  if(name==='/'||name.endsWith('.html'))return 'html';
  return 'other';
};
const log=[];
let origin='';
const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,origin);
    if(url.origin!==origin||req.method!=='GET')return res.writeHead(403).end();
    const name=decodeURIComponent(url.pathname);
    if(name.startsWith('/api/')){
      return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'})
        .end(JSON.stringify(fixtures[name]??{}));
    }
    const candidate=resolve(root,name==='/'?'index.html':'.'+name);
    if(!candidate.startsWith(root+sep))return res.writeHead(403).end();
    const path=await realpath(candidate);
    if(!path.startsWith(root+sep)||basename(path).startsWith('_'))return res.writeHead(403).end();
    const data=await readFile(path);
    const headers={'Content-Type':mime[extname(path)]??'application/octet-stream','Content-Length':data.byteLength,'Cache-Control':cachePolicy(name)};
    if(name==='/'||name.endsWith('.html')){
      headers['Content-Security-Policy']="default-src 'self' data: blob:; connect-src 'self' data: blob:; script-src 'self' blob: 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'";
      headers['X-DNS-Prefetch-Control']='off';
    }
    res.once('finish',()=>log.push({name,bytes:data.byteLength,stamp:performance.timeOrigin+performance.now()}));
    res.writeHead(200,headers).end(data);
  }catch(e){res.writeHead(e.code==='ENOENT'?404:400).end();}
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
origin='http://127.0.0.1:'+server.address().port;

function summarize(entries,served){
  const groups={};
  for(const category of ['all','js','textures','glb','css','fonts','images','bin','html','other']){
    const applies=entry=>category==='all'||classify(entry.name)===category;
    const selected=entries.filter(applies),network=served.filter(applies);
    const sum=(list,key)=>list.reduce((n,r)=>n+r[key],0);
    groups[category]={
      count:selected.length,
      hits:selected.filter(r=>r.transferSize===0&&r.decodedBodySize>0).length,
      transferred:sum(selected,'transferSize'),decoded:sum(selected,'decodedBodySize'),
      serverResponses:network.length,serverBody:sum(network,'bytes')
    };
  }
  return groups;
}
async function measure(context,mode){
  const page=await context.newPage(),issues=[],traffic=[];
  page.setDefaultTimeout(180000);
  page.on('pageerror',error=>issues.push(error.message));
  page.on('console',m=>{if(m.type()==='error'&&/shader|webgl|three|security policy/i.test(m.text()))issues.push(m.text().slice(0,220));});
  page.on('response',r=>{if(r.status()>=400)issues.push('HTTP '+r.status()+' '+new URL(r.url()).pathname)});
  const cdp=await context.newCDPSession(page);
  await cdp.send('Network.enable');
  const memory=new Set();
  cdp.on('Network.requestServedFromCache',e=>memory.add(e.requestId));
  cdp.on('Network.responseReceived',({requestId,timestamp,response})=>{
    const u=new URL(response.url);
    if(u.origin!==origin||u.pathname.startsWith('/api/')||u.protocol==='blob:')return;
    traffic.push({name:u.pathname,disk:!!response.fromDiskCache,memory:memory.has(requestId),status:response.status});
  });
  await page.addInitScript(({now})=>{
    Date.now=()=>now;
    let seed=12855;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    localStorage.setItem('scu-atlas-explore-guide-v1','true');
    localStorage.setItem('scu-atlas-quality-v1','"standard"');
    localStorage.setItem('scu-atlas-access-v1',JSON.stringify({size:'normal',contrast:false,reduceMotion:true}));
    performance.setResourceTimingBufferSize(2000);
    const observer=new MutationObserver(()=>{
      const canvas=document.querySelector('#viewport canvas');
      if(!canvas||!document.querySelector('#world-status')?.hidden)return;
      observer.disconnect();
      window.firstReady=performance.now();
    });
    observer.observe(document,{subtree:true,attributes:true,attributeFilter:['hidden'],childList:true});
  },{now});
  const start=log.length;
  await page.goto(origin+'/#map',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.firstReady,undefined,{polling:90});
  if(settle)await page.waitForFunction(ms=>performance.now()>=window.firstReady+ms,settle,{polling:100});
  const sample=await page.evaluate(()=>{
    const entries=[...performance.getEntriesByType('navigation'),...performance.getEntriesByType('resource')].flatMap(e=>{
      const url=new URL(e.name);
      return url.origin===location.origin&&url.protocol===location.protocol&&!url.pathname.startsWith('/api/')?
        [{name:url.pathname,type:e.initiatorType,startTime:e.startTime,responseEnd:e.responseEnd,
        transferSize:e.transferSize,encodedBodySize:e.encodedBodySize,decodedBodySize:e.decodedBodySize,deliveryType:e.deliveryType}]:[];
    });
    const marks=performance.getEntriesByType('mark').filter(m=>m.name.startsWith('islands:'))
      .map(({name,startTime,detail})=>({name,ms:Math.round(startTime),detail}));
    const canvas=document.querySelector('#viewport canvas');
    return {first:window.firstReady,at:performance.now(),origin:performance.timeOrigin,entries,marks,
      pix:[canvas.width,canvas.height],lost:canvas.getContext('webgl2')?.isContextLost()??true};
  });
  const served=log.slice(start).map(({name,bytes,stamp})=>({name,bytes,ms:Math.round(stamp-sample.origin)}));
  await page.close();
  assert(!sample.lost,'WebGL 2 context lost');
  assert.deepEqual(issues,[]);
  function stats(cut){
    return summarize(sample.entries.filter(r=>r.responseEnd<=cut),served.filter(r=>r.ms<=cut));
  }
  const result={mode,firstMs:Math.round(sample.first),sampleMs:Math.round(sample.at),pixels:sample.pix,
    ready:stats(sample.first),settled:stats(sample.first+settle),marks:sample.marks,entries:sample.entries,served,traffic};
  console.log(mode,'first',result.firstMs,'ms, canvas',sample.pix,'marks',JSON.stringify(sample.marks));
  console.table(result.ready);
  console.log(mode,'settled +'+settle+'ms',JSON.stringify(result.settled.all));
  return result;
}
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE??'/usr/bin/chromium',args:[
    '--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-precise-memory-info',
    '--disable-background-networking','--disable-component-update','--disable-sync','--disable-default-apps',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--proxy-server=127.0.0.1:9','--proxy-bypass-list=127.0.0.1'
  ]});
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1040,height:720},
    deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce',serviceWorkers:'block'});
  const cold=await measure(context,'cold');
  const warm=await measure(context,'repeat');
  const report={dist:basename(root),device,chromium:browser.version(),settle,rules,cold,warm};
  const path=resolve(dir,basename(root)+'-'+device+'.json');
  await writeFile(path,JSON.stringify(report,null,2));
  console.log('Report',path);
  assert(warm.ready.js.hits>0,'Repeat navigation did not use the browser cache');
  for(const kind of ['textures','glb']){
    const stats=warm.settled[kind];
    assert(stats.count>0 && stats.count===stats.hits && !stats.serverResponses,'Uncached '+kind);
  }
  const shade=warm.marks.find(mark=>mark.name==='islands:shading')?.detail;
  if(shade)assert(shade.total>0 && shade.hits===shade.total,'Missed static shadow fields');
  assert.deepEqual(warm.pixels,cold.pixels);
}finally{
  await browser?.close();
  server.closeAllConnections();
  server.close();
}
