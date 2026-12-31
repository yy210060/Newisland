// After build:pages, exercise January rollovers and camera controls with local calendar and API fixtures.
import {database} from './qa-database.mjs';
import worker from '../worker/worker.js';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
import {chromium} from 'playwright';
import {residents} from '../src/citizens.js';
import {residentPhase} from '../src/life-data.js';
import news from '../content/weekly-news.json' with {type:'json'};

const assets=resolve(process.env.ATLAS_QA_DIST??'artifacts/cloudflare-pages');
const output=resolve(process.env.ATLAS_QA_ARTIFACTS??'artifacts/qa/relay');
await mkdir(output,{recursive:true});
const origin='http://atlas.test';
const now=Date.parse('2027-01-02T04:22:00Z');
const fixtures={
  '/api/observatory':{recommended:'hk',items:['hk','kr','ua','ps','ir','mm','jp','tw'].map(id=>({id,key:id})),archives:[]},
  '/api/weekly-news':news,'/api/weather':{cloud:28,isDay:true,temp:24,code:2,rain:0,wind:7,windDirection:242,
    sunrise:'2027-01-02T06:18',sunset:'2027-01-02T17:08',fetchedAt:now},
  '/api/life':{now,epoch:now-2000,states:residents.map((item,i)=>residentPhase(item,i,now-2000,now)),entries:[]},
  '/api/promo':{items:[],canSignIn:false,canManage:false},'/api/animals':{records:[]},
  '/api/residents':{records:[]},'/api/plaza':{entries:[]}
};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE??'/usr/bin/chromium',
  args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-precise-memory-info']});
const devices=process.argv.slice(2);
try {
  for(const device of devices.length?devices:['mobile','desktop']){
    const db=database(),mobile=device!=='desktop';
    let cookie;
    const changes=[];
    const page=await browser.newPage({viewport:mobile?{width:375,height:812}:{width:1040,height:720},deviceScaleFactor:1,
      isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
    const issues=[],requests=[];
    page.on('pageerror',e=>console.log('pageError',e.stack)||issues.push(e.message));
    page.on('console',line=>{if(line.type()==='error'&&/shader|webgl|three/i.test(line.text()))issues.push(line.text());});
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(url.origin!==origin)return route.abort();
      const name=url.pathname;
      if(name==='/api/residents'||name==='/api/studio'){
        const req=route.request(),method=req.method();
        const res=await worker.fetch(new Request(req.url(),{
          method,headers:cookie?{cookie}:{},body:req.postData()
        }),{DB:db});
        if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0];
        if(method!=='GET')changes.push([method,name,res.status]);
        return route.fulfill({status:res.status,json:await res.json()});
      }
      if(Object.hasOwn(fixtures,name))return route.fulfill({json:fixtures[name]});
      const path=resolve(assets,name==='/'?'index.html':'.'+decodeURIComponent(name));
      if(!path.startsWith(assets+sep)||path.endsWith('_worker.js'))return route.abort();
      requests.push(name);
      return route.fulfill({path});
    });
    page.setDefaultTimeout(50000);
    await page.addInitScript(start=>{window.raceTime=start;Date.now=()=>window.raceTime;},now);
    page.on('console',msg=>{if(msg.text().includes('Relay'))console.log(msg.text())});
    await page.goto(origin+(mobile?'/#map':'/?lang=en#map'));
    const shot=async name=>{
      await page.waitForTimeout(1100);
      await page.screenshot({path:resolve(output,device+'-'+name+'.jpg'),type:'jpeg',quality:93});
    };
    const setDay=day=>page.evaluate(t=>{window.raceTime=t;},now+(day-2)*86400000);
    const click=async sel=>{console.log('click',sel);await page.locator(sel).first().click();};
    const card=page.locator('#relay-card');
    try{
      await page.waitForSelector('#relay-open:visible');
      await page.locator('#map').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      await shot('start');
      const overlaps=await page.evaluate(()=>{
        const controls=['#relay-open','.join-map'].map(id=>document.querySelector(id).getBoundingClientRect());
        return Array.from(document.querySelectorAll('.island-pin')).filter(pin=>{
          if(getComputedStyle(pin).visibility==='hidden')return false;
          const r=pin.getBoundingClientRect();
          return r.width&&r.height&&controls.some(b=>b.left<r.right&&r.left<b.right&&b.top<r.bottom&&r.top<b.bottom);
        }).map(el=>el.textContent);
      });
      assert.deepEqual(overlaps,[]);
      await click('#relay-open');await shot('card');
      assert.equal(await card.locator('[data-team]').count(),6);
      assert.equal(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
      await click('[data-team="0"]');await shot('follow');
      await click('#relay-open');await click('[data-gate="5"]');await shot('lake');
      await click('#relay-open');await click('[data-gate="island"]');await shot('island');
      await setDay(3);await page.locator('#relay-title').filter({hasText:/復路|Return/}).waitFor({state:'attached'});
      await click('#relay-open');await click('[data-team="4"]');await shot('return');
      await setDay(4);await card.waitFor({state:'detached'});await shot('off');
      await setDay(1);await page.waitForSelector('#relay-open:visible');
      await click('#relay-open');assert.equal(await card.locator('[data-gate]').count(),7);
      await page.keyboard.press('Escape');await page.waitForSelector('#relay-card:not([open])',{state:'attached'});
      await click('#relay-open');await click('[data-team="1"]');await shot('ny');
      assert.deepEqual(issues,[]);assert.deepEqual(changes,[]);
      console.log('pass',device);
    }catch(e){await shot('failure');console.log(issues);throw e;}
    finally{await page.close();db.close?.();}
  }
}finally{await browser.close();}
