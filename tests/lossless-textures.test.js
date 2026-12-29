import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

// Source sizes from the authored PNG files. The surface maps use the
// VP8L lossless bitstream, including images with an EXIF resolution tag.
const sizes={
  'atlas-cargo-ship':{13:400},
  'atlas-coastal-platform':{0:768,2:512},
  'atlas-cruise-ship':{8:256},
  'atlas-nagoya-bus':{0:1024,1:1024,2:1024},
  'atlas-plaza-display':{1:704},
  'atlas-rail-modules':{0:256,1:512,3:512},
  'atlas-yellow-rubber-duck':{0:1024,1:1024},
  'cozy-biscuit-puppy':{0:512,1:512},
  'cozy-cat-vuena':{0:512,1:512}
};
async function model(name) {
  const bytes=await readFile(new URL('../public/art/'+name+'.glb',import.meta.url));
  const end=20+bytes.readUInt32LE(12);
  const doc=JSON.parse(bytes.subarray(20,end));
  function image(i) {
    const view=doc.bufferViews[doc.images[i].bufferView];
    const start=end+8+(view.byteOffset??0);
    return bytes.subarray(start,start+view.byteLength);
  }
  return {doc,image};
}
test('Authored maps retain original resolution and use lossless encoding',async()=>{
  for(const [name,images] of Object.entries(sizes)){
    const {doc,image}=await model(name);
    assert.ok(doc.extensionsRequired.includes('EXT_texture_webp'));
    for(const [index,side] of Object.entries(images)){
      assert.equal(doc.images[index].mimeType,'image/webp');
      assert.ok(doc.textures.some(t=>t.extensions?.EXT_texture_webp?.source===Number(index)));
      const bytes=image(index);
      assert.equal(bytes.toString('ascii',8,12),'WEBP');
      let found=false;
      for(let offset=12;offset<bytes.length;){
        const tag=bytes.toString('ascii',offset,offset+4);
        const length=bytes.readUInt32LE(offset+4);
        if(tag==='VP8L') {
          assert.equal(bytes[offset+8],0x2f);
          const dimensions=bytes.readUInt32LE(offset+9);
          assert.equal((dimensions&16383)+1,side,name+' width');
          assert.equal((dimensions>>>14&16383)+1,side,name+' height');
          found=true;
        }
        offset+=8+length+(length&1);
      }
      assert.ok(found,name+' #'+index);
    }
  }
});
test('The uniform statue normal texture needs only a single texel',async()=>{
  const {doc,image}=await model('dark-magician');
  const map=doc.textures[doc.materials[0].normalTexture.index];
  const jpeg=image(map.source);
  const frame=jpeg.indexOf(Buffer.from([0xff,0xc0]));
  assert.ok(frame>0);
  assert.equal(jpeg.readUInt16BE(frame+5),1);
  assert.equal(jpeg.readUInt16BE(frame+7),1);
});
