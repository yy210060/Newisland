// Used only by check-mobile-performance. The submitted frame timings and
// triangle counts come from WebGL, including repeated instances and passes.
export async function sampleMap(page){
  const warm=Number(process.env.ATLAS_QA_WARM??16);
  const frames=Number(process.env.ATLAS_QA_FRAMES??30);
  await page.waitForFunction(n=>window.perf.frames.length>=n,warm,{polling:100});
  const start=await page.evaluate(()=>window.perf.frames.length);
  await page.waitForFunction(n=>window.perf.frames.length>n,start+frames,{polling:100});
  return page.evaluate(({start,frames})=>{
    const {r,s,c}=window.mapView;
    const {first}=window.perf;
    const sequence=window.perf.frames.slice(start,start+frames+1);
    const elapsed=sequence.at(-1).t-sequence[0].t;
    const intervals=sequence.slice(1).map((f,i)=>f.t-sequence[i].t);
    const quantile=(arr,p=.5)=>[...arr].sort((a,b)=>a-b)[Math.ceil(arr.length*p)-1];
    const stats={
      pixels:[r.domElement.width,r.domElement.height],first,frames,
      fps:1000*frames/elapsed,meanMs:elapsed/frames,p95Ms:quantile(intervals,.95),
      calls:quantile(sequence.map(f=>f.calls)),triangles:quantile(sequence.map(f=>f.triangles)),
      programs:r.info.programs.length,buffers:window.perf.buffers,
      textures:r.info.memory.textures,zoom:c.zoom
    };
    const list=r.renderLists.get(s,0),groups=new Map(),items=[];
    for(const {object:o,geometry:g,material:m,group} of [...list.opaque,...list.transmissive,...list.transparent]){
      if(!o.isMesh)continue;
      const count=o.isInstancedMesh?o.count:1;
      const size=Math.min(group?.count??Infinity,g.drawRange.count,(g.index??g.attributes.position).count);
      const tris=count*size/3;
      let parent=o,path=[];
      while(parent&&parent!==s){path.unshift(parent.name||parent.userData.area||'#'+parent.id);parent=parent.parent;}
      const part=path.find(n=>typeof n==='string'&&(/^(atlas-|airport-friren|cozy-)/.test(n)))??path.slice(0,2).join('/');
      const record=groups.get(part)??{part,triangles:0,calls:0};
      record.triangles+=tris;record.calls++;
      groups.set(part,record);
      items.push({path:path.join('/'),geo:g.type,mat:m.name||m.type,triangles:tris,count});
    }
    const blocks=s.getObjectByName('overview-blocks');
    const city=groups.get(items.find(o=>o.path.includes('/overview-blocks/'))?.path.split('/overview-blocks/')[0]);
    const overview=blocks && {
      districtTriangles:city?.triangles,districtCalls:city?.calls,
      hidden:blocks.children.reduce((n,o)=>n+(o.isInstancedMesh?o.instanceMatrix.count-o.count:0),0),
      atlasInstances:blocks.children.reduce((n,o)=>n+(o.geometry.attributes.facadeLayer?o.count:0),0)
    };
    const order=(a,b)=>b.triangles-a.triangles;
    const sizes=performance.getEntriesByType('resource').map(e=>({name:e.name.split('/').at(-1),bytes:e.decodedBodySize,end:Math.round(e.responseEnd)}));
    return {stats,sequence,overview,groups:[...groups.values()].sort(order),items:items.sort(order).slice(0,100),sizes};
  },{start,frames});
}

// Exercise actual game controls after measurements. The train and the beach
// must survive asynchronous loading, high quality and repeated map returns.
export async function checkRestoration(page){
  const verify=async full=>{
    await page.waitForFunction(full=>{
      const scene=window.mapView.s;
      const train=scene.getObjectByName('atlas-matra-val-256');
      const beach=scene.getObjectByName('atlas-human-rights-beach');
      if(!train||!beach)return false;
      function count(root){
        let n=0;
        root.traverse(m=>{if(m.isMesh)n+=(m.geometry.index??m.geometry.attributes.position).count/3;});
        return n;
      }
      let outfits=0;
      scene.traverseVisible(node=>{if(node.name==='overview-outfit')outfits++;});
      return full?count(train)===56150&&count(beach)===71470&&!outfits:
        count(train)<25000&&count(beach)<20000&&outfits>0;
    },full,{timeout:45000,polling:200});
  };
  const quality=value=>page.evaluate(value=>{
    const q=document.querySelector('#map-quality');
    q.value=value;
    q.dispatchEvent(new Event('change',{bubbles:true}));
  },value);
  await verify(false);
  await quality('fine');
  await verify(true);
  await quality('standard');
  await verify(false);
  const zoom=selector=>page.evaluate(selector=>{
    const control=document.querySelector('[data-action="'+selector+'"]');
    for(let i=0;i<8;i++)control.click();
  },selector);
  await zoom('zoom-in');
  await verify(true);
  await zoom('zoom-out');
  await verify(false);
}
