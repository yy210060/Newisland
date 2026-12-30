// Regenerate the editor-only card sheet after changing furniture recipes.
// node scripts/furniture-atlas.mjs
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {chromium} from 'playwright';

const bundle=await build({bundle:true,write:false,format:'iife',stdin:{
  resolveDir:fileURLToPath(new URL('../',import.meta.url)),
  contents:`
    import {Box3,DirectionalLight,HemisphereLight,OrthographicCamera,Scene,Vector3,WebGLRenderer} from 'three';
    import {furnishings,palettes} from './src/furnishings.js';
    import {furnitureModel,disposeFurniture} from './src/furniture-models.js';
    window.renderCards=()=>{
      const side=128,columns=18;
      const sheet=document.createElement('canvas');
      sheet.width=columns*side;sheet.height=side*Math.ceil(furnishings.length/columns);
      const context=sheet.getContext('2d',{willReadFrequently:true});
      context.imageSmoothingQuality='high';
      const renderer=new WebGLRenderer({alpha:true,antialias:true});
      renderer.setSize(2*side,2*side,false);
      renderer.setClearColor(0,0);
      const scene=new Scene();
      const key=new DirectionalLight('#fff2db',2.26),rim=new DirectionalLight('#d0eeff',1.27);
      key.position.set(-2,4,4);rim.position.set(1.5,2,-2);
      scene.add(new HemisphereLight('#f2f7ff','#eecebf',1.95),key,rim);
      const camera=new OrthographicCamera(-1,1,1,-1,.01,26);
      const point=new Vector3(),bounds=new Box3();
      for(const [i,item] of furnishings.entries()){
        const model=furnitureModel(item,palettes[(item.variant-1)%palettes.length]);
        scene.add(model);
        const flat=item.wall;
        camera.position.set(flat?.86:3.21,flat?.72:item.mount==='rug'?8:3.47,6.39);
        camera.lookAt(0,0,0);
        camera.updateMatrixWorld();
        bounds.makeEmpty();
        const positions=model.children[0].geometry.attributes.position;
        for(let j=0;j<positions.count;j++)
          bounds.expandByPoint(point.fromBufferAttribute(positions,j).applyMatrix4(camera.matrixWorldInverse));
        const span=bounds.getSize(point);
        const half=Math.max(span.x,span.y)*.569;
        const {x,y}=bounds.getCenter(point);
        Object.assign(camera,{left:x-half,right:x+half,top:y+half,bottom:y-half});
        camera.updateProjectionMatrix();
        renderer.render(scene,camera);
        const u=i%columns*side,v=Math.floor(i/columns)*side;
        context.drawImage(renderer.domElement,u,v,side,side);
        disposeFurniture(model);
        const data=context.getImageData(u,v,side,side).data;
        let count=0;
        for(let j=3;j<data.length;j+=4)if(data[j]>128)count++;
        if(count<164||count>14500)throw Error('Inspect card '+item.id+' ('+count+' pixels)');
      }
      renderer.dispose();
      for(const quality of [.86,.81,.76,.72,.66,.6,.56]){
        const result=sheet.toDataURL('image/webp',quality);
        if(result.length<800000)return result;
      }
      return sheet.toDataURL('image/webp',.53);
    };
  `
}});
const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_EXECUTABLE??(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
try{
  const page=await browser.newPage();
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  const result=await page.evaluate(()=>window.renderCards());
  assert.ok(result.startsWith('data:image/webp;base64,'));
  const bytes=Buffer.from(result.split(',')[1],'base64');
  await writeFile(new URL('../public/art/furniture-cards.webp',import.meta.url),bytes);
  console.log('Furniture card atlas',bytes.length,'bytes');
}finally{await browser.close();}
