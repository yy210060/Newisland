import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {accessSettingsKey, readingSizeOptions} from '../src/reading-preferences.js';

const bootstrap = readFileSync(new URL('../public/text-reading.js',import.meta.url),'utf8');
function firstPaint(values) {
  const state = {contrast:false,scale:1,enlarged:false};
  const documentElement = {
    style:{setProperty(key,value){assert.equal(key,'--reading-scale');state.scale=Number(value);}},
    setAttribute(key){assert.equal(key,'data-enlarged-text');state.enlarged=true;},
    classList:{add(key){assert.equal(key,'high-contrast');state.contrast=true;}}
  };
  const localStorage = {getItem(key){
    if (!values) throw Error('Storage blocked');
    return values[key] ?? null;
  }};
  runInNewContext(bootstrap,{document:{documentElement},localStorage});
  return state;
}

test('Static text applies the same text scales as the controls before painting the article',()=>{
  const html = readFileSync(new URL('../text.html',import.meta.url),'utf8');
  assert.match(html,/<script src="\/text-reading\.js"><\/script>[\s\S]*<body>/);
  for(const [,size,percent] of readingSizeOptions('normal').matchAll(/value="(\w+)"[^>]*>(\d+)%/g)){
    const scale=Number(percent)/100;
    assert.deepEqual(firstPaint({[accessSettingsKey]:JSON.stringify({contrast:true,size})}),
      {contrast:true,scale,enlarged:scale!==1});
  }
});

test('Static text keeps legacy choices and tolerates disabled or malformed storage',()=>{
  const empty={contrast:false,scale:1,enlarged:false};
  assert.deepEqual(firstPaint(null),empty);
  assert.deepEqual(firstPaint({[accessSettingsKey]:'not json'}),empty);
  assert.deepEqual(firstPaint({[accessSettingsKey]:'{"size":"invalid"}'}),empty);
  assert.deepEqual(firstPaint({'hr-a11y-v1':'{"size":"large","contrast":true}',[accessSettingsKey]:'{"contrast":false}'}),
    {contrast:false,scale:1.25,enlarged:true});
});
