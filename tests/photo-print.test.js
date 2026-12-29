import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,OrthographicCamera,Vector2,Vector3} from 'three';
import {printPhoto,printLens,printSize} from '../src/photo-print.js';

test('print gate is independent of handset resolution and keeps the crop framing',()=>{
  for(const [q,w,h] of [['hd',1920,1080],['uhd',3840,2160]]){
    const size=printSize(284,472,'wide',q);
    assert.deepEqual([size.width,size.height],[w,h]);
    assert.equal(printSize(284,472,'square',q).width,w*.75);
    for(const cam of [new PerspectiveCamera(60,.52),new OrthographicCamera(-14,12,25,-21)]){
      const lens=printLens(cam,size.crop,284,472);
      for(const point of [new Vector3(0,0,-2),new Vector3(1,.1,-4)]){
        const a=point.clone().project(cam),b=point.clone().project(lens);
        assert(Math.abs((a.x+1)*284/2-size.crop.x-(b.x+1)*size.crop.width/2)<1e-7);
        assert(Math.abs((1-a.y)*472/2-size.crop.y-(1-b.y)*size.crop.height/2)<1e-7);
      }
    }
  }
});
test('after a failed print the original camera, display size and density are restored',()=>{
  const sizes=[],eye=new PerspectiveCamera(),drawn=[];
  const renderer={domElement:{width:600,height:800},getPixelRatio:()=>2,getSize:()=>new Vector2(300,400),
    capabilities:{maxTextureSize:8192},setDrawingBufferSize(...args){sizes.push(args);},
    getContext:()=>({drawingBufferWidth:1920,drawingBufferHeight:1080})};
  let result;
  printPhoto(renderer,eye,lens=>{drawn.push(lens); if(lens!==eye)throw Error('lost');},
    {quality:'hd',format:'wide'},value=>result=value);
  assert.equal(result,null);
  assert.deepEqual(sizes,[[1920,1080,1],[300,400,2]]);
  assert.equal(drawn.at(-1),eye);
});
