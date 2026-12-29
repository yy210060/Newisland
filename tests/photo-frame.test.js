import test from 'node:test';
import assert from 'node:assert/strict';
import {photoFrame,capturePhoto} from '../src/photo-frame.js';

test('composition guides match integer PNG crops without upscaling any handset or desktop',()=>{
  for(const [w,h] of [[284,472],[330,549],[450,801],[986,568],[1920,1080],[1241,801]]){
    for(const [name,a,b] of [['wide',16,9],['portrait',3,4],['square',1,1]]){
      const {x,y,width,height}=photoFrame(w,h,name);
      assert.equal(width*b,height*a);
      assert.ok(width>0&&height>0&&x>=0&&y>=0);
      assert.ok(width<=w&&height<=h);
      assert.ok(Math.abs(w-width-x*2)<=1&&Math.abs(h-height-y*2)<=1);
    }
    assert.deepEqual(photoFrame(w,h,'full'),{x:0,y:0,width:w,height:h});
  }
});
test('full-frame shutter uses the live canvas and resolves failures without hanging',()=>{
  const canvas={width:400,height:300,toBlob(cb,type){cb(type);}};
  capturePhoto(canvas,'full',type=>assert.equal(type,'image/png'));
  canvas.toBlob=()=>{throw Error('canvas unavailable');};
  capturePhoto(canvas,'full',value=>assert.equal(value,null));
});
