// Regenerate the transparent field-guide portraits from the game's models:
// node scripts/render-fish-portraits.mjs
import {existsSync} from 'node:fs';
import {writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {chromium} from 'playwright';
import {species} from '../src/fish-species.js';

// Canvas and untagged WebP both use sRGB. Avoid shipping the same profile
// for every thumbnail when Chromium emits a VP8X + ICCP container.
function omitDefaultProfile(url){
  const prefix='data:image/webp;base64,';
  const src=Buffer.from(url.slice(prefix.length),'base64');
  if(src.toString('ascii',12,16)!=='VP8X'||src.toString('ascii',30,34)!=='ICCP')return url;
  const size=src.readUInt32LE(34);
  const out=Buffer.concat([src.subarray(0,30),src.subarray(38+size+(size%2))]);
  out[20]&=~0x20;
  out.writeUInt32LE(out.length-8,4);
  return prefix+out.toString('base64');
}

const root=fileURLToPath(new URL('../',import.meta.url));
const bundle=await build({bundle:true,write:false,format:'iife',stdin:{
  resolveDir:root,
  contents:`
    import {Box3,DirectionalLight,HemisphereLight,OrthographicCamera,Scene,WebGLRenderer} from 'three';
    import {createFishModel} from './src/fish-model.js';

    // 2.56:1 frame. Downsample three times for thin spines and fin rays.
    const width=320,height=125,aspect=width/height;
    const renderer=new WebGLRenderer({alpha:true,antialias:true});
    renderer.setSize(width*3,height*3,false);
    renderer.setClearColor(0,0);
    const scene=new Scene();
    const key=new DirectionalLight('#fff4dc',2.1);
    key.position.set(-2,5,4);
    const rim=new DirectionalLight('#b7f2ff',1.65);
    rim.position.set(2,3,-3);
    scene.add(new HemisphereLight('#f2faff','#bcdede',1.62),key,rim);
    const output=document.createElement('canvas');
    output.width=width;output.height=height;
    const ctx=output.getContext('2d',{willReadFrequently:true});
    ctx.imageSmoothingQuality='medium';
    window.portrait=(id,quality)=>{
      const model=createFishModel(id);
      scene.add(model);
      const {min,max}=new Box3().setFromObject(model,true);
      const half=.5*Math.max(max.y-min.y,(max.x-min.x)/aspect)*1.065;
      const lens=new OrthographicCamera(-half*aspect,half*aspect,half,-half,.1,20);
      lens.position.set((min.x+max.x)/2,(min.y+max.y)/2,6);
      renderer.render(scene,lens);
      ctx.clearRect(0,0,width,height);
      ctx.drawImage(renderer.domElement,0,0,width,height);
      const pixels=ctx.getImageData(0,0,width,height),{data}=pixels;
      let coverage=0;
      for(let y=0;y<height;y++)for(let x=0;x<width;x++){
        const i=4*(y*width+x)+3;
        data[i]=17*Math.round(data[i]/17);
        if(!data[i])continue;
        if(x<2||x>=width-2||y<2||y>=height-2)throw Error('Clipped portrait '+id);
        coverage++;
      }
      if(coverage<width*height*.1)throw Error('Empty portrait '+id);
      model.removeFromParent();
      model.traverse(c=>{c.geometry?.dispose();c.material?.dispose();});
      ctx.putImageData(pixels,0,0);
      return ctx.canvas.toDataURL('image/webp',quality);
    };
  `
}});

const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_EXECUTABLE??(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']
});
try{
  const page=await browser.newPage();
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  const portraits={};
  for(const {id} of species){
    const url=await page.evaluate(id=>window.portrait(id,.86),id);
    if(!url.startsWith('data:image/webp;base64,'))throw Error('WebP unavailable');
    portraits[id]=omitDefaultProfile(url);
  }
  const json=JSON.stringify(portraits)+'\n';
  await writeFile(new URL('../content/fish-portraits.json',import.meta.url),json);
  console.log(species.length+' fish portraits, '+Buffer.byteLength(json)+' bytes');
}finally{await browser.close();}
