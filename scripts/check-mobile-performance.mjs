// Usage: ATLAS_QA_DIST=artifacts/cloudflare-pages ATLAS_QA_ARTIFACTS=artifacts/qa/perf node scripts/check-mobile-performance.mjs mobile desktop
// 'observatory' visits Hong Kong from the main map and changes scene while walking.
// 'walk-place' checks that reading a facility keeps the visitor in the street.
// 'walk-room' additionally walks into a clinic, checks in, sits, and leaves on foot.
// 'nearby' tests scenic actions, the selected trail and keyboard focus.
// 'exposure' and 'exposure-desktop' count new GPU programs during day/night changes.
// 'stadium' and 'stadium-en' visit a mountain guest, then play all five court sports.
// 'camera' checks the 360° seam and photo downloads in the real WebGL scene.
// 'motion' samples animated frames. 'lifecycle' tests page visibility and
// automatic quality. ATLAS_QA_CLOSE=1 also captures street level and return.
// ATLAS_QA_FIRST=1 stops at the first submitted frame for cold-load comparisons.
// ATLAS_QA_RESPONSE=1 clicks zoom after the first draw and records when the level changes.
// ATLAS_QA_MESH=1 measures actual map submissions after warm-up at standard quality.
// Set ATLAS_QA_FRAMES for the number of measured intervals and ATLAS_QA_WARM for pre-roll.
// ATLAS_QA_NIGHT=1 uses 21:12 Taipei time for a second light check.
// ATLAS_QA_BLOCKS=1 waits for the idle visibility pass on the optimized build.
// ATLAS_QA_LENSES=1 checks that the packed render copy yields to photo and walk modes.
// ATLAS_QA_NATURE=1 times the map then compares overview water and sky with the original paths.
// ATLAS_QA_FACADES=1 compares the packed and source districts after measurement.
// Local fixtures only. A desktop browser using SwiftShader measures submitted
// geometry, requests, heap and visual parity. Its FPS is not a handset's FPS.
import assert from 'node:assert/strict';
import {situationCount} from '../src/walk-scenarios.js';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
import {chromium} from 'playwright';
import {residents} from '../src/citizens.js';
import {residentPhase} from '../src/life-data.js';
import news from '../content/weekly-news.json' with {type:'json'};

const assets=resolve(process.env.ATLAS_QA_DIST??'artifacts/cloudflare-pages');
const output=resolve(process.env.ATLAS_QA_ARTIFACTS??'artifacts/qa/perf');
await mkdir(output,{recursive:true});
const origin='http://atlas.test';
const night=process.env.ATLAS_QA_NIGHT==='1';
const now=Date.parse(night?'2026-12-28T13:12:00Z':'2026-12-28T06:12:00Z');
const fixtures={
  '/api/observatory':{recommended:'hk',items:['hk','kr','ua','ps','ir','mm','jp','tw'].map(id=>({id,key:id})),archives:[]},
  '/api/weekly-news':news,'/api/weather':{cloud:28,isDay:!night,temp:24,code:2,rain:0,wind:7,windDirection:242,
    sunrise:'2026-12-28T06:18',sunset:'2026-12-28T17:08',fetchedAt:now},
  '/api/life':{now,epoch:now-2000,states:residents.map((item,i)=>residentPhase(item,i,now-2000,now)),entries:[]},
  '/api/promo':{items:[],canSignIn:false,canManage:false},'/api/animals':{records:[]},
  '/api/residents':{records:[]},'/api/plaza':{entries:[]}
};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE??'/usr/bin/chromium',
  args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-precise-memory-info']});
const measureNature=process.env.ATLAS_QA_NATURE==='1';
const measureMeshes=measureNature||process.env.ATLAS_QA_MESH==='1';
const devices=process.argv.slice(2);
try {
  for(const device of devices.length?devices:['mobile','desktop']){
    const sports=device==='stadium'||device==='stadium-en';
    const exposure=device==='exposure'||device==='exposure-desktop';
    const mobile=device!=='desktop'&&device!=='exposure-desktop',active=measureMeshes||device==='motion',lifecycle=device==='lifecycle';
    const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1040,height:720},deviceScaleFactor:1,
      isMobile:mobile,hasTouch:mobile,reducedMotion:active?'no-preference':'reduce'});
    const issues=[],requests=[];
    page.setDefaultTimeout(180000);
    page.on('pageerror',e=>issues.push(e.message));
    page.on('console',line=>{if(line.type()==='error'&&/shader|webgl|three/i.test(line.text()))issues.push(line.text());});
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(url.origin!==origin)return route.abort();
      const name=url.pathname;
      if(sports&&name==='/api/life'){
        const epoch=now-8234000;
        return route.fulfill({json:{now,epoch,states:residents.map((r,i)=>residentPhase(r,i,epoch,now)),entries:[]}});
      }
      if(Object.hasOwn(fixtures,name))return route.fulfill({json:fixtures[name]});
      const path=resolve(assets,name==='/'?'index.html':'.'+decodeURIComponent(name));
      if(!path.startsWith(assets+sep)||path.endsWith('_worker.js'))return route.abort();
      requests.push(name);
      if(measureMeshes&&process.env.ATLAS_QA_SAIL==='1'&&/\/world-[\w-]+\.js$/.test(name)){
        // Creating new Three objects consumes random numbers for UUIDs.
        // Pin the offshore fixture independently so both revisions show
        // the same vessel on the same lane without changing game assets.
        const js=await readFile(path,'utf8');
        const seed=/Math\.floor\(Math\.random\(\)\*4294967296\)(?=[^;]{0,100}cruise:new [^;]{0,60}cargo:new )/;
        assert.ok(seed.test(js),'Unable to identify offshore seed');
        return route.fulfill({contentType:'application/javascript',body:js.replace(seed,'($&,0)')});
      }
      if(measureMeshes&&name.includes('/three.module-')&&name.endsWith('.js')){
        // Inspect the final render list outside the timed interval. Never add
        // a production hook, force extra frames, or use RAF callbacks as FPS.
        const js=await readFile(path,'utf8');
        const marker=/this\.render=function\((\w+),(\w+)\)\{(?=[^{}]{0,120}\.isCamera)/;
        assert.ok(marker.test(js),'Unable to identify Three renderer');
        return route.fulfill({contentType:'application/javascript',body:js.replace(marker,
          '$&if(this.domElement.parentElement?.id==="viewport")globalThis.mapView={r:this,s:$1,c:$2};')});
      }
      return route.fulfill({path});
    });
    const response=process.env.ATLAS_QA_RESPONSE==='1';
    await page.addInitScript(({now,active,lifecycle,response})=>{
      Date.now=()=>now;
      localStorage.setItem('scu-atlas-explore-guide-v1','true');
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
        if(!response)return;
        tracker.marks=performance.getEntriesByType('mark').filter(m=>m.name.startsWith('islands:')).map(m=>[m.name,Math.round(m.startTime)]);
        const zoom=document.querySelector('#zoom-level'),old=zoom.textContent;
        const watch=new MutationObserver(()=>{
          if(zoom.textContent===old)return;
          tracker.interaction=Math.round(performance.now());
          watch.disconnect();
        });
        watch.observe(zoom,{childList:true,subtree:true,characterData:true});
        setTimeout(()=>{
          tracker.click=Math.round(performance.now());
          document.querySelector('[data-action="zoom-in"]').click();
        },0);
      });
      observer.observe(document,{subtree:true,attributes:true,attributeFilter:['hidden']});
    },{now,active,lifecycle,response});
    if(exposure)await page.addInitScript(()=>{
      const proto=WebGL2RenderingContext.prototype,link=proto.linkProgram;
      window.gpuLinks=0;
      proto.linkProgram=function(...args){
        if(this.canvas.parentNode?.id==='viewport')window.gpuLinks++;
        return link.apply(this,args);
      };
    });
    const profile=!response && process.env.ATLAS_QA_PROFILE==='1';
    const inspector=profile?await page.context().newCDPSession(page):null;
    if(profile){
      await inspector.send('Profiler.enable');
      await inspector.send('Profiler.start');
      await page.addInitScript(()=>{
        const gl=WebGL2RenderingContext.prototype;
        const stats=window.events={};
        for(const key of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','bufferData','texImage2D','texSubImage2D','linkProgram','getProgramParameter','compileShader','getUniformLocation','generateMipmap','shaderSource']){
          const original=gl[key];
          gl[key]=function(...args){
            if(this.canvas.parentNode?.id!=='viewport')return original.apply(this,args);
            const start=performance.now(),rate=stats[key]??={first:start,total:0,last:0,count:0};
            const result=original.apply(this,args);
            rate.last=performance.now();
            rate.total+=rate.last-start;
            rate.count++;
            return result;
          };
        }
      });
    }
    await page.goto(origin+(device==='stadium-en'?'/?lang=en#map':'/#map'),{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.perf.first,undefined,{polling:150});
    if(measureMeshes&&process.env.ATLAS_QA_FIRST!=='1'){
      const {sampleMap,checkRestoration}=await import('./profile-map.mjs');
      if(process.env.ATLAS_QA_BLOCKS==='1'){
        await page.waitForFunction(()=>window.mapView?.s.getObjectByName('overview-blocks')
          ?.children.some(o=>o.isInstancedMesh&&o.count<o.instanceMatrix.count),undefined,{polling:150});
        console.log('visibility ready at frame',await page.evaluate(()=>window.perf.frames.length));
      }
      const report=await sampleMap(page);
      await writeFile(resolve(output,device+'.json'),JSON.stringify({...report,requests,issues},null,2));
      console.log(device,report.stats);
      await page.screenshot({path:resolve(output,device+'.png')});
      if(process.env.ATLAS_QA_FACADES==='1'){
        const {compareFacades}=await import('./profile-facades.mjs');
        const result=await compareFacades(page);
        console.log('facades',result);
        await writeFile(resolve(output,device+'-facades.json'),JSON.stringify(result,null,2));
        assert.equal(result.error,0);
        assert.ok(result.mean<.003 && result.over8<result.width*result.height*.0001);
      }
      if(measureNature){
        const {compareNature}=await import('./profile-nature.mjs');
        const result=await compareNature(page,mobile);
        console.log('nature',result);
        await writeFile(resolve(output,device+'-nature.json'),JSON.stringify(result,null,2));
        assert.equal(result.error,0);
        const state=result.optimized;
        assert.ok(state.orthographic&&state.seaVisible&&state.mapSurface===mobile&&state.distantWater&&!state.domeVisible,
          'Expected active overview water and hidden sky dome on '+device);
        assert.ok(result.mean<.003 && result.over8<result.width*result.height*.0001);
      }
      if(process.env.ATLAS_QA_RESTORE==='1')await checkRestoration(page);
      if(process.env.ATLAS_QA_LENSES==='1'){
        const {checkFacadeModes}=await import('./profile-facades.mjs');
        await checkFacadeModes(page);
      }
      assert.deepEqual(issues,[]);
      await page.close();
      continue;
    }
    if(response){
      await page.waitForFunction(()=>window.perf.interaction,undefined,{polling:100});
      const report=await page.evaluate(()=>({...window.perf,
        heapMiB:Math.round(performance.memory.usedJSHeapSize/1048576),
        fileCount:performance.getEntriesByType('resource').length}));
      console.log(JSON.stringify({device,...report,zoomMs:report.interaction-report.click,frames:report.frames.slice(0,4),errors:issues.slice(0,2)}));
      await page.close();
      assert.deepEqual(issues,[]);
      continue;
    }
    if(profile){
      const {profile:trace}=await inspector.send('Profiler.stop');
      const stats=await page.evaluate(()=>({first:window.perf.first,events:window.events,
        marks:performance.getEntriesByType('mark').map(({name,startTime})=>[name,startTime]),
        resources:performance.getEntriesByType('resource').map(({name,startTime,responseEnd,decodedBodySize})=>[name.split('?')[0],startTime,responseEnd,decodedBodySize])}));
      await writeFile(resolve(output,device+'-cpu.json'),JSON.stringify(trace));
      await writeFile(resolve(output,device+'-events.json'),JSON.stringify(stats,null,2));
      console.log(device,stats.first,stats.marks);
      assert.deepEqual(issues,[]);
      await page.close();
      continue;
    }
    if(sports){
      await page.locator('#map .dock-people').click();
      await page.locator('[data-community=tab][data-value=places]').click();
      await page.locator('[data-community=place][data-value=hehuan]').click();
      await page.locator('#dialog [data-community=person][data-value=resident-20]').click();
      await page.locator('#dialog [data-community=follow]').waitFor();
      await page.keyboard.press('Escape');
      await page.locator('#explore-map').click();
      await page.locator('#sports-map').click();
      for(const id of ['track','volleyball','football','basketball','badminton']){
        await page.locator('[data-game='+id+']').click();
        await page.locator('[data-start=play]').click();
        await page.locator('.play-live [role=meter]').waitFor();
        if(id==='track'){
          await page.waitForFunction(()=>/Go!|起跑！/.test(document.querySelector('.play-info')?.textContent));
          for(const key of ['ArrowLeft','ArrowRight','ArrowLeft'])await page.keyboard.press(key);
        }else if(id==='basketball'){
          await page.keyboard.down('Space');
          await page.waitForFunction(()=>document.querySelector('[role=meter]')?.getAttribute('aria-label')?.includes('65%'));
        }else await page.locator('[data-press=a]').tap();
        const clipped=await page.locator('.play-gamebar button,.play-keys button').evaluateAll(btns=>
          btns.filter(b=>b.clientWidth<b.scrollWidth-1||b.clientHeight<b.scrollHeight-1).map(b=>b.textContent));
        assert.deepEqual(clipped,[]);
        await page.screenshot({path:resolve(output,device+'-'+id+'.png')});
        if(id==='basketball')await page.keyboard.up('Space');
        await page.locator('[data-list=yes]').click();
        console.log(device,id,'OK');
      }
      assert.deepEqual(issues,[]);
      await page.close();
      continue;
    }
    if(exposure){
      // Count real program links, not wall time on a software GPU. Leave
      // room for new window, lamp and sky materials on their first draw.
      const steps=[];
      async function measure(label,action,limit=Infinity){
        const before=await page.evaluate(()=>[window.gpuLinks,perf.frames.length]);
        await action();
        await page.waitForFunction(n=>perf.frames.length>n,before[1]);
        await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
        const links=await page.evaluate(()=>window.gpuLinks)-before[0];
        steps.push([label,links]);
        assert.ok(links<=limit,label+' compiled '+links+' programs');
      }
      const shot=page.locator('#photo-shot'),hour=page.locator('#photo-time');
      await page.locator('#take-photo').click();
      if(await hour.isHidden())await page.locator('#photo-toggle').click();
      for(const view of ['free','qixing']){
        await measure('noon',()=>hour.selectOption('noon'));
        if(view!=='free')await measure(view,()=>shot.selectOption(view));
        await measure(view+'-night',()=>hour.selectOption('night'),18);
        await page.screenshot({path:resolve(output,device+'-'+view+'.png')});
        await measure(view+'-day',()=>hour.selectOption('noon'),4);
        await measure(view+'-night-repeat',()=>hour.selectOption('night'),4);
      }
      await page.keyboard.press('Escape');
      if(await page.locator('#showcase-map').isHidden())await page.locator('#explore-map').click();
      await page.locator('#showcase-map').click();
      for(let n=2;n<=9;n++)await measure('film-'+n,()=>page.locator('#showcase-next').click(),n===9?22:Infinity);
      assert.match(await page.locator('#showcase-title').innerText(),/^9 \/ 9/);
      await page.screenshot({path:resolve(output,device+'-film.png')});
      await page.keyboard.press('Escape');
      await page.locator('#showcase-controls').waitFor({state:'hidden'});
      assert.deepEqual(issues,[]);
      console.log(device,JSON.stringify(steps));
      await page.close();
      continue;
    }
    if(device==='observatory'){
      const select=async id=>{
        await page.locator('[data-region='+id+']').click();
        await page.locator('[data-visit]').click();
        await page.waitForSelector('#dialog',{state:'hidden'});
      };
      await page.locator('[data-island-id=observatory]').click();
      await page.waitForSelector('[data-region=hk][aria-pressed=true]');
      await page.screenshot({path:resolve(output,'globe.png')});
      await select('hk');
      await page.waitForSelector('[data-action=visit-observatory]');
      await page.screenshot({path:resolve(output,'hong-kong.png')});
      await page.locator('[data-action=visit-observatory]').click();
      await page.waitForSelector('#walk-place:visible');
      assert.equal(await page.inputValue('#walk-route'),'observatory');
      await page.screenshot({path:resolve(output,'promenade.png')});
      await page.locator('#walk-place').click();
      await select('jp');
      assert.equal(await page.inputValue('#walk-route'),'observatory');
      assert.ok(await page.isVisible('#walk-minimap'));
      await page.locator('#walk-place').click();
      await page.waitForSelector('[data-region=jp][aria-pressed=true]');
      await page.keyboard.press('Escape');
      await page.locator('#walk-exit').click();
      await page.waitForSelector('#walk-tray',{state:'hidden'});
      await page.close();
      assert.deepEqual(issues,[]);
      console.log('Passed Hong Kong arrival, walk, exhibit switch, preference and return');
      continue;
    }
    if(device==='walk-place'||device==='walk-room'){
      await page.click('#explore-map');
      await page.click('#walk-map');
      await page.selectOption('#walk-route','hospital');
      await page.waitForSelector('#walk-place:visible');
      if(device==='walk-room'){
        await page.focus('#viewport canvas');
        for(let n=0;n<7&&await page.isHidden('#walk-rest');n++)await page.keyboard.press('w');
        await page.waitForSelector('#walk-rest:visible');
        assert.equal(await page.textContent('#walk-interact'),'模擬掛號');
        await page.keyboard.press('e');
        await page.locator('.walk-activity .field-answers button').first().click();
        await page.locator('.walk-activity .field-answers button').last().click();
        assert.match(await page.textContent('.walk-activity [role=status]'),/A01/);
        await page.keyboard.press('Escape');
        await page.focus('#viewport canvas');
        await page.keyboard.press('c');
        assert.equal(await page.textContent('#walk-rest'),'起身');
        await page.screenshot({path:resolve(output,'mobile-walk-room.png')});
        await page.keyboard.press('c');
        await page.selectOption('#walk-route','scenarios');
        assert.equal(await page.locator('.walk-activity .field-answers button').count(),situationCount);
        await page.keyboard.press('Escape');
        await page.focus('#viewport canvas');
        for(let n=0;n<8&&await page.isVisible('#walk-rest');n++)await page.keyboard.press('s');
        assert.ok(await page.isHidden('#walk-rest'));
        assert.equal(await page.inputValue('#walk-route'),'hospital');
        await page.keyboard.press('Home');
        console.log('Passed room approach, clinic, seating, scenarios and return.');
      }
      await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('v');
      const view=await page.textContent('#walk-view');
      const verifyWalk=async()=>{
        assert.ok(await page.isVisible('#walk-tray'));
        assert.equal(await page.inputValue('#walk-route'),'hospital');
        assert.equal(await page.textContent('#walk-view'),view);
      };
      await page.click('#walk-place');
      await page.waitForSelector('#dialog[open]');
      assert.equal(await page.textContent('#dialog-title'),'社區醫院');
      await verifyWalk();
      await page.click('#dialog [data-pin]');
      await page.keyboard.press('v');
      await page.keyboard.press('Escape');
      assert.ok(await page.isHidden('#dialog'));
      await verifyWalk();
      await page.focus('#viewport canvas');
      await page.keyboard.press('e');
      await page.click('#dialog-body [data-action="close-dialog"]');
      await verifyWalk();
      await page.selectOption('#walk-route','fishbook');
      await page.waitForSelector('.fish-card');
      assert.equal(await page.locator('.fish-card').count(),8);
      await page.keyboard.press('Escape');
      await verifyWalk();
      await page.click('#walk-place');
      await page.click('#dialog [data-interior]');
      assert.ok(await page.isHidden('#walk-tray'));
      assert.equal(await page.textContent('#map-heading'),'社區醫院');
      assert.deepEqual(issues,[]);
      console.log('Passed street reading, pin, Escape, guide, resume and explicit room navigation.');
      await page.close();
      continue;
    }
    if(device==='nearby'){
      const press=id=>page.locator(id).click({timeout:60000});
      await press('#explore-map');
      await press('#explore-sites');
      await press('#dialog [data-site="yanbaru"]');
      await choose('#photo-shot','flight');
      await page.keyboard.down('w');
      await page.waitForTimeout(450);
      await page.keyboard.up('w');
      await page.screenshot({path:resolve(output,'flight.png')});
      await press('#photo-home');
      await press('#photo-exit');
      const nearby=page.locator('#nearby-actions');
      await nearby.waitFor({state:'visible',timeout:40000});
      console.log('nearby',await nearby.innerText());
      await page.screenshot({path:resolve(output,'nearby.png')});
      await press('#nearby-actions [aria-controls="walk-tray"]');
      await page.locator('#walk-tray').waitFor({state:'visible'});
      assert.equal(await page.inputValue('#walk-route'),'yanbaru');
      await page.keyboard.press('Escape');
      await page.waitForFunction(()=>document.activeElement?.closest('#nearby-actions')!==null);
      await press('#nearby-actions [aria-controls="photo-tray"]');
      assert.equal(await page.inputValue('#photo-shot'),'yanbaru');
      await page.keyboard.press('Escape');
      await press('#nearby-actions .nearby-close');
      assert(await nearby.isHidden());
      await page.close();
      assert.deepEqual(issues,[]);
      console.log('Nearby scenic actions passed');
      continue;
    }
    if(device==='cinema'){
      await page.locator('#explore-map').click();
      await page.locator('#showcase-map').click();
      const title=page.locator('#showcase-title');
      assert.equal(await page.locator('#showcase-play').innerText(),'播放');
      for(let n=1;n<=9;n++){
        if(n===3)await page.keyboard.press('ArrowRight');
        else if(n>1)await page.locator('#showcase-next').click();
        assert((await title.innerText()).startsWith(n+' / 9'));
        await page.locator('#map').screenshot({path:resolve(output,'scene-'+n+'.png')});
        console.log(await title.innerText());
      }
      assert.equal(await page.locator('#showcase-play').innerText(),'重播');
      await page.locator('#showcase-play').click();
      assert((await title.innerText()).startsWith('1 / 9'));
      await page.locator('#showcase-play').click();
      assert.equal(await page.locator('#showcase-play').innerText(),'播放');
      await page.keyboard.press('Escape');
      assert(await page.locator('#showcase-controls').isHidden());
      assert(await page.locator('#explore-map').evaluate(el=>el===document.activeElement));
      await page.locator('#map').screenshot({path:resolve(output,'return.png')});
      await page.close();
      assert.deepEqual(issues,[]);
      continue;
    }
    if(device==='seasons'){
      await page.locator('#take-photo').click();
      await page.locator('#photo-toggle').click();
      for(const [season,shot,time,sky] of [
        ['spring','street','noon','clear'],['summer','sunset','noon','clear'],
        ['autumn','tashan','dusk','clear'],['winter','qixing','night','rain']
      ]){
        for(const [field,value] of Object.entries({shot,time,weather:sky,season})){
          await page.locator('#photo-'+field).selectOption(value);
        }
        await page.locator('#photo-toggle').click();
        await page.locator('#map').screenshot({path:resolve(output,season+'.png')});
        console.log(season,shot);
        await page.locator('#photo-toggle').click();
      }
      await page.locator('#photo-exit').click();
      await page.locator('#take-photo').click();
      assert.equal(await page.inputValue('#photo-season'),'auto');
      await page.close();
      assert.deepEqual(issues,[]);
      continue;
    }
    if(device==='design'){
      for(const id of ['disability','gender','environment']){
        await page.evaluate(id=>location.hash=id,id);
        await page.locator('#issue-detail [data-action="observe"][data-site="'+id+'"]').click();
        const back=page.locator('#map [data-action="return-observation"]');
        await back.waitFor();
        await page.locator('#map').screenshot({path:resolve(output,id+'.png')});
        await back.click();
        await page.locator('#issue-detail [data-site="'+id+'"]').waitFor();
        console.log('returned',id);
      }
      await page.close();
      assert.deepEqual(issues,[]);
      continue;
    }
    if(device==='scenes'){
      const press=selector=>page.locator(selector).click();
      const visit=async(id,inside=false)=>{
        await press('#map .dock-people');
        await press('#dialog [data-community="tab"][data-value="places"]');
        await press('#dialog [data-community="place"][data-value="'+id+'"]');
        await press('#dialog [data-'+(inside?'interior':'look')+'="'+id+'"]');
        await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
        await page.locator('#map').screenshot({path:resolve(output,id+(inside?'-inside':'')+'.png')});
        if(id==='tower' && inside){
          await page.selectOption('#floor-picker','4');
          await page.locator('#map').screenshot({path:resolve(output,'tower-view.png')});
          assert.equal(await page.inputValue('#floor-picker'),'4');
        }
        console.log(id,inside?'interior':'street');
        await press('#map .map-overview');
      };
      await visit('park');
      await visit('beach');
      await visit('school');
      await visit('school',true);
      await visit('tower',true);
      await page.close();
      assert.deepEqual(issues,[]);
      continue;
    }
    if(device==='camera'){
      const press=id=>page.locator(id).click();
      const choose=(id,value)=>page.locator(id).selectOption(value);
      const snapshot=async(name,aspect)=>{
        const download=page.waitForEvent('download');
        await press(name==='walk'?'#walk-photo':'#photo-save');
        const path=resolve(output,name+'.png');
        await (await download).saveAs(path);
        const data=await readFile(path);
        const w=data.readUInt32BE(16),h=data.readUInt32BE(20);
        console.log(name,w,h,data.length);
        assert(data.length>1500);
        if(aspect)assert.equal(w/h,aspect);
        if(name==='passenger')assert.equal(w,1440);
        if(name==='chase')assert.deepEqual([w,h],[1920,1080]);
        if(name==='walk'){
          const ratio=await page.locator('#viewport canvas').evaluate(el=>el.width/el.height);
          assert(Math.abs(w/h-ratio)<.001);
          assert(w*h>2050000 && w*h<2080000);
        }
      };
      await page.evaluate(()=>document.querySelector('#map').scrollIntoView({block:'end'}));
      await page.screenshot({path:resolve(output,'map.png')});
      await press('#take-photo');
      await page.focus('#viewport canvas');
      await page.keyboard.press('+');
      await page.waitForFunction(()=>document.querySelector('#photo-zoom').valueAsNumber>100);
      await press('#photo-home');
      assert.equal(await page.inputValue('#photo-zoom'),'100');
      await choose('#photo-shot','train');
      await choose('#photo-ride','passenger');
      await press('#photo-toggle');
      await choose('#photo-format','square');
      await press('#photo-grid');
      await press('#photo-border');
      await press('#photo-toggle');
      assert(await page.locator('#capture-frame').isVisible());
      await snapshot('passenger',1);
      await page.screenshot({path:resolve(output,'controls.png')});
      await page.locator('#photo-yaw').evaluate(e=>{
        e.value=-179;
        e.dispatchEvent(new Event('input',{bubbles:true}));
      });
      await page.focus('#photo-home');
      await page.keyboard.press('ArrowLeft');
      assert.equal(await page.inputValue('#photo-yaw'),'176');
      const box=await page.locator('#viewport canvas').boundingBox();
      const y=box.y+box.height*.45;
      await page.mouse.move(box.x+box.width*.65,y);
      await page.mouse.down();
      await page.mouse.move(box.x+box.width*.35,y,{steps:3});
      await page.mouse.up();
      assert(Number(await page.inputValue('#photo-yaw'))< -120);
      await choose('#photo-ride','chase');
      await press('#photo-toggle');
      await choose('#photo-format','wide');
      await press('#photo-toggle');
      await snapshot('chase',16/9);
      await choose('#photo-shot','flight');
      await page.keyboard.down('w');
      await page.waitForTimeout(450);
      await page.keyboard.up('w');
      await page.screenshot({path:resolve(output,'flight.png')});
      await press('#photo-home');
      await press('#photo-exit');
      await press('#explore-map');
      await press('#walk-map');
      await page.waitForSelector('#walk-route:visible');
      assert.equal(await page.inputValue('#walk-route'),'campus');
      const switchView=page.locator('#walk-view');
      const original=await switchView.textContent();
      await page.keyboard.press('w');
      await page.keyboard.press('a');
      await page.keyboard.press('v');
      assert.notEqual(await switchView.textContent(),original);
      await press('#walk-view');
      assert.equal(await switchView.textContent(),original);
      await snapshot('walk');
      await choose('#walk-route','station-housing');
      await choose('#walk-route','bitan');
      await choose('#walk-route','train');
      await press('#walk-view');
      assert.equal(await page.inputValue('#walk-route'),'bitan');
      await press('#walk-exit');
      await page.close();
      assert.deepEqual(issues,[]);
      continue;
    }
    if(process.env.ATLAS_QA_FIRST==='1'){
      const first=await page.evaluate(()=>window.perf.first);
      assert.deepEqual(issues,[]);
      console.log('checkpoints',await page.evaluate(()=>performance.getEntriesByType('mark').filter(e=>e.name.startsWith('islands:')).map(e=>Math.round(e.startTime))));
      console.log('shading',await page.evaluate(()=>performance.getEntriesByName('islands:shading')[0]?.detail));
      console.log('terrain',await page.evaluate(()=>performance.getEntriesByName('islands:terrain')[0]?.detail));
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
