// Usage: ATLAS_QA_DIST=artifacts/cloudflare-pages ATLAS_QA_ARTIFACTS=artifacts/qa/perf node scripts/check-mobile-performance.mjs mobile desktop
// 'motion' samples animated frames. 'lifecycle' tests page visibility and
// automatic quality. ATLAS_QA_CLOSE=1 also captures street level and return.
// ATLAS_QA_FIRST=1 stops at the first submitted frame for cold-load comparisons.
// Local fixtures only. A desktop browser using SwiftShader measures submitted
// geometry, requests, heap and visual parity. Its FPS is not a handset's FPS.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
import {chromium} from 'playwright';
import {residents} from '../src/citizens.js';
import {residentPhase} from '../src/life-data.js';
import news from '../content/weekly-news.json' with {type:'json'};

const assets=resolve(process.env.ATLAS_QA_DIST??'artifacts/cloudflare-pages');
const output=resolve(process.env.ATLAS_QA_ARTIFACTS??'artifacts/qa/perf');
await mkdir(output,{recursive:true});
const origin='http://atlas.test';
const now=Date.parse('2026-12-28T06:12:00Z');
const fixtures={
  '/api/weekly-news':news,'/api/weather':{cloud:28,isDay:true,temp:24,code:2,rain:0,wind:7,windDirection:242,
    sunrise:'2026-12-28T06:18',sunset:'2026-12-28T17:08',fetchedAt:now},
  '/api/life':{now,epoch:now-2000,states:residents.map((item,i)=>residentPhase(item,i,now-2000,now)),entries:[]},
  '/api/promo':{items:[],canSignIn:false,canManage:false},'/api/animals':{records:[]},
  '/api/residents':{records:[]},'/api/plaza':{entries:[]}
};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE??'/usr/bin/chromium',
  args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-precise-memory-info']});
const devices=process.argv.slice(2);
try {
  for(const device of devices.length?devices:['mobile','desktop']){
    const mobile=device!=='desktop',active=device==='motion',lifecycle=device==='lifecycle';
    const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1040,height:720},deviceScaleFactor:1,
      isMobile:mobile,hasTouch:mobile,reducedMotion:active?'no-preference':'reduce'});
    const issues=[],requests=[];
    page.setDefaultTimeout(180000);
    page.on('pageerror',e=>issues.push(e.message));
    page.on('console',line=>{if(line.type()==='error'&&/shader|webgl|three/i.test(line.text()))issues.push(line.text());});
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.origin!==origin)return route.abort();
      const name=url.pathname;
      if(Object.hasOwn(fixtures,name))return route.fulfill({json:fixtures[name]});
      const path=resolve(assets,name==='/'?'index.html':'.'+decodeURIComponent(name));
      if(!path.startsWith(assets+sep)||path.endsWith('_worker.js'))return route.abort();
      requests.push(name);
      return route.fulfill({path});
    });
    await page.addInitScript(({now,active,lifecycle})=>{
      Date.now=()=>now;
      let seed=12855;
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      if(!lifecycle)localStorage.setItem('scu-atlas-quality-v1','"standard"');
      localStorage.setItem('scu-atlas-access-v1',JSON.stringify({size:'normal',contrast:false,reduceMotion:!active}));
      performance.setResourceTimingBufferSize(1000);
      const tracker=window.perf={frames:[],textures:0,buffers:0};
      const proto=WebGL2RenderingContext.prototype;
      let stamp=-1;
      for(const [name,key,sign] of [['createBuffer','buffers',1],['deleteBuffer','buffers',-1],['createTexture','textures',1],['deleteTexture','textures',-1]]){
        const fn=proto[name];
        proto[name]=function(...args){const v=fn.apply(this,args);if(sign===1?v:args[0])tracker[key]+=sign;return v;};
      }
      for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
        const fn=proto[name],indexed=name.includes('Elements'),instanced=name.includes('Instanced');
        proto[name]=function(...args){
          if(this.canvas.parentNode?.id==='viewport'){
            const tick=document.timeline.currentTime;
            if(stamp!==tick){
              stamp=tick;
              tracker.frames.push({t:Math.round(performance.now()),calls:0,triangles:0});
            }
            const row=tracker.frames.at(-1);
            row.calls++;
            if(args[0]===this.TRIANGLES)row.triangles+=args[indexed?1:2]*(instanced?args.at(-1):1)/3;
          }
          return fn.apply(this,args);
        };
      }
      const observer=new MutationObserver(()=>{
        if(!document.querySelector('#world-status')?.hidden||!document.querySelector('#viewport canvas'))return;
        observer.disconnect();tracker.first=Math.round(performance.now());
      });
      observer.observe(document,{subtree:true,attributes:true,attributeFilter:['hidden']});
    },{now,active,lifecycle});
    await page.goto(origin+'/#map',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.perf.first,undefined,{polling:150});
    if(process.env.ATLAS_QA_FIRST==='1'){
      const first=await page.evaluate(()=>window.perf.first);
      assert.deepEqual(issues,[]);
      console.log(device,'first',first);
      await page.close();
      continue;
    }
    const report={device};
    async function sample(name){
      await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
      if(!active)await page.screenshot({path:resolve(output,device+'-'+name+'.png')});
      const values=await page.evaluate(()=>{
        const {first,frames,buffers,textures}=window.perf;
        const canvas=document.querySelector('#viewport canvas');
        const files=performance.getEntriesByType('resource');
        const recent=frames.slice(-10);
        return {first,frames:frames.length,last:frames.at(-1),buffers,textures,heap:performance.memory.usedJSHeapSize,
          bytes:files.reduce((n,f)=>n+f.decodedBodySize,0),files:files.length,
          pixels:[canvas.width,canvas.height],lost:canvas.getContext('webgl2').isContextLost(),
          fps:recent.length>1?1000*(recent.length-1)/(recent.at(-1).t-recent[0].t):null};
      });
      if(!active)delete values.fps;
      console.log(device,name,values);
      assert(!values.lost&&values.last?.calls>0);
      report[name]={...values,requests:[...requests]};
      await writeFile(resolve(output,device+'.json'),JSON.stringify(report,null,2));
    }
    if(active)await page.waitForFunction(()=>window.perf.frames.length>=12,undefined,{polling:150});
    await sample('map');
    if(lifecycle){
      assert.equal(await page.locator('#map-quality').inputValue(),'auto');
      // Exercise the same visibilitychange path as switching apps, without
      // relying on background tab scheduling in headless Chrome.
      await page.evaluate(()=>{
        let hidden=false;
        Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});
        window.setHidden=value=>{
          hidden=value;
          document.dispatchEvent(new Event('visibilitychange'));
        };
      });
      for(const name of ['eco','standard','auto']){
        const prior=await page.evaluate(quality=>{
          window.setHidden(true);
          const q=document.getElementById('map-quality');
          q.value=quality;
          q.dispatchEvent(new Event('change',{bubbles:true}));
          return window.perf.frames.length;
        },name);
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
        const hidden=await page.evaluate(()=>window.perf.frames.length);
        assert.equal(hidden,prior);
        assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('scu-atlas-quality-v1'))),name);
        await page.evaluate(()=>window.setHidden(false));
        await page.waitForFunction(n=>window.perf.frames.length>n,prior,{polling:100});
        console.log('restored',name,'hidden frames',hidden-prior);
      }
      await sample('resumed');
      assert.deepEqual(report.map.pixels,report.resumed.pixels);
    }
    if(!active && process.env.ATLAS_QA_CLOSE==='1'){
      await page.locator('#walk-map').evaluate(b=>b.click());
      await page.waitForSelector('#walk-route:visible');
      await sample('street');
      await page.keyboard.press('Escape');
      await sample('return');
    }
    await page.close();
    assert.deepEqual(issues,[]);
  }
} finally {await browser.close();}
