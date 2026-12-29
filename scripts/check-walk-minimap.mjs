// Run with node scripts/check-walk-minimap.mjs. Exercise the real walk controls
// and camera with lightweight anchors, without WebGL or network access.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {chromium} from 'playwright';
import {existsSync,readFileSync} from 'node:fs';
const bundle=await build({bundle:true,write:false,outdir:'out',format:'esm',
  define:{'import.meta.env.BASE_URL':'"./"'},
  stdin:{resolveDir:process.cwd(),contents:`
    import {openStreet} from './src/walk-controls.js';
    import {Group} from 'three';
    import {groundById,ranges} from './src/islands.js';
    import {photoSession} from './src/photo-session.js';
    const map=document.querySelector('#map');
    const scope=new Group(),rail=new Group(),bus=new Group(),forest=new Group(),cable=new Group();
    rail.name='coastal-rail-car-0';scope.add(rail,bus,cable,forest);
    const transit={group:scope,bay:{vehicle:bus}};
    const shot=photoSession(null,transit,{cable,forest});
    const replay=()=>shot.aim(0,1);
    const scene={
      setStreet(w){window.w=w;shot.street=w;},
      get walkSolids(){return[]},
      walkLandmarks:new Group(),
      composePhoto(time,sky,depth,mode,yaw,tilt,rv){shot.set(mode,yaw,0,tilt,rv);replay();},
      lookAround(yaw,tilt,rv){shot.turn(yaw,tilt,rv);replay();},
      redrawStreet:replay
    };
    const hospital=new Group(),clinic=new Group();
    hospital.userData.area='care-island';
    clinic.userData.exterior=clinic.userData.place='hospital';
    hospital.add(clinic);scene.walkLandmarks.add(hospital);
    window.change=(next)=>{
      let el=document.querySelector('#walk-route');
      el.value=next;
      el.dispatchEvent(new Event('change'));
    };
    window.jump=(a)=>{w.arrive({...a,area:a.id??a.profile,heading:0});replay()};
    window.goAll=()=>{
      for(const a of [...groundById.values(),...ranges])if(a.id!=='transitional')jump(a);
    };
    window.move=()=>{w.held.add('forward');w.step(.35);w.held.clear();replay()};
    window.turn=()=>{w.turn(Math.PI/2,0);replay()};
    window.update=replay; window.tick=(clock,still)=>{scene.walkStill=still;w.tickTransit(clock,still);replay()};
    window.end=openStreet(map,scene,()=>{},()=>{});
  `}});
const file=ext=>bundle.outputFiles.find(f=>f.path.endsWith(ext)).text;
const index=readFileSync('index.html','utf8');
const tray=index.slice(index.indexOf('<div id="walk-tray"'),index.indexOf('<div id="capture-frame"'));
const style=readFileSync('src/style.css','utf8');
const html='<!doctype html><meta charset=utf-8><style>'+style+file('.css')+'#map{width:100vw;height:100vh;background:linear-gradient(#a2d3d8,#ad8354)}</style><body><div class="map is-full-map" id="map"><div id="viewport" class="viewport"><canvas tabindex="0"></canvas></div>'+tray+'</div><script type="module">'+file('.js').replaceAll('</script','<\\/script')+'</script>';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE??(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)});
try{
  for(const lang of ['zh-TW','en']){
    const page=await browser.newPage({viewport:{width:390,height:650},reducedMotion:'reduce'});
    const failures=[];
    let layouts=0;
    page.setDefaultTimeout(60000);
    page.on('pageerror',e=>{failures.push(e.message);console.log('error',e.stack?.slice(0,590))});
    await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());
    await page.goto('http://atlas.test/?lang='+lang);
    await page.waitForFunction(()=>window.w!==undefined && document.querySelector('#walk-minimap')?.ariaExpanded==='true');
    const read=()=>page.evaluate(()=> {
      const el=document.querySelector('#walk-minimap'),b=el.getBoundingClientRect();
      const others=['.walk-bar','#walk-pad','.walk-tools'].map(q=>document.querySelector(q).getBoundingClientRect());
      return [el.ariaLabel,b.x|0,b.y|0,b.width|0,others.some(a=>a.width>0&&a.x<b.right&&a.right>b.x&&a.y<b.bottom&&a.bottom>b.y)];
    });
    const checkLayout=async(id)=>{
       await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
       layouts++;
       const meta=await read();
       if(id==='turn')assert.equal(await page.evaluate(()=>w.third),false);
       if(id==='inside')assert.match(meta[0],/醫院|[Hh]ospital/);
       if(id==='outside')assert.match(meta[0],/島|Island/);
       if(id==='turn')assert.match(meta[0],/面向東|facing east/);
       if(meta[4]||meta[3]<44)failures.push(id);
       const overflow=await page.locator('.walk-bar').evaluate(bar=>bar.scrollWidth-bar.clientWidth);
       if(overflow>1)failures.push('horizontal overflow '+id+' '+overflow);
    };
    await checkLayout('start');
    // Track walking direction, changing perspective, indoor zoom and all ride anchors.
    await page.locator('#viewport canvas').focus();
    await page.keyboard.press('v');
    await page.evaluate(()=>{move();turn();});
    await checkLayout('turn');
    await page.click('#walk-minimap');
    assert.equal(await page.locator('#walk-minimap').getAttribute('aria-expanded'),'false');
    await checkLayout('closed');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#walk-minimap').getAttribute('aria-expanded'),'true');
    await page.evaluate(()=>goAll());
    await page.evaluate(()=>change('hospital'));
    await checkLayout('hospital');
    await page.evaluate(()=>{ move();move();move() });
    await checkLayout('inside');
    await page.evaluate(()=>{ w.held.add('back');w.step(1);w.held.clear();update() });
    await checkLayout('outside');
    await page.setViewportSize({width:1024,height:690});
    await checkLayout('full');
    await page.setViewportSize({width:390,height:690});

    await page.evaluate(()=>change('train'));
    await checkLayout('train');
    await page.evaluate(()=>change('bus'));
    await checkLayout('bus');
    await page.evaluate(()=>change('forest'));
    await checkLayout('forest');
    await page.evaluate(()=>change('cable'));
    await checkLayout('cable');
    await page.evaluate(()=>change('station-housing'));
    await checkLayout('station');
    // Test each boarding state with the panel in its widest and tallest layouts.
    const hint=async()=>page.locator('#walk-leg').textContent();
    for(const [width,height,scale] of [[390,420,1],[320,450,1.35],[390,590,1.35],[844,375,1.35],[1152,680,1]]){
      await page.setViewportSize({width,height});
      await page.evaluate(scale=>{document.documentElement.dataset.enlargedText='true';document.documentElement.style.setProperty('--reading-scale',scale)},scale);
      for(const target of ['station-housing','b1-1']){
        const key=target+'-'+width+'x'+height;
        await page.evaluate(id=>{change(id);tick(72,false)},target);
        assert.match(await hint(),/秒後上車|可上車|Board/);
        await checkLayout('stop-'+key);
        const before=await hint();
        await page.evaluate(()=>tick(73,false));
        if(!/可上車|Board now/.test(before))assert.notEqual(await hint(),before);
        await page.locator('#walk-board').evaluate(el=>el.click());
        await checkLayout('wait-'+key);
        if(!await page.locator('#walk-cancel').isHidden()){
          await page.locator('#walk-cancel').evaluate(el=>el.click());
          assert.match(await hint(),/秒後上車|可上車|Board/);
        }
        await page.evaluate(()=>tick(76,true));
        assert.match(await hint(),/直接抵達|Direct ride/);
        await checkLayout('still-'+key);
      }
    }
    await page.setViewportSize({width:390,height:690});
    await page.evaluate(()=>{delete document.documentElement.dataset.enlargedText;document.documentElement.style.setProperty('--reading-scale',1)});

    await page.evaluate(()=>change('campus'));
    await page.click('#walk-help-button');
    for(const [width,height] of [[320,500],[390,690],[844,390],[740,340],[1024,720],[390,380],[568,320],[320,370],[320,436],[1024,430]]){
      await page.setViewportSize({width,height});
      await page.evaluate(()=>{document.documentElement.classList.add('high-contrast');document.documentElement.dataset.enlargedText='true';document.documentElement.style.setProperty('--reading-scale','1.35');update();});
      await checkLayout('big-'+width+'x'+height);
    }
    await page.evaluate(()=>end());
    assert.equal(await page.locator('#walk-minimap').count(),0);
    assert.deepEqual(failures,[]);
    console.log(lang,layouts,'walk and boarding layouts passed');
    await page.close();
  }
}finally{await browser.close()}
