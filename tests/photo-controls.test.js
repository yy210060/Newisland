import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeTranslator} from '../src/translator.js';
import ui from '../src/english-ui.json' with {type:'json'};

const html = readFileSync(new URL('../index.html', import.meta.url),'utf8');
const tray = html.slice(html.indexOf('id="photo-tray"'),html.indexOf('id="photo-status"'));
const translate = makeTranslator(ui);
test('photo controls have named native choices, labelled sliders and a collapsible settings group',()=>{
  const options = tray.match(/id="photo-shot">([\s\S]*?)<\/select>/)[1];
  assert.deepEqual([...options.matchAll(/value="(\w+)"/g)].map(m=>m[1]),['free','flight','aerial','street','train','bus','cable','forest','sunset','yanbaru','qixing','shamao','hehuan','tashan','lookout','sunrise','cloudbank']);
  assert.match(tray,/<label [^>]*for="photo-yaw" hidden>/);
  assert.match(tray,/id="photo-yaw" type="range" min="-180" max="180" step="1" value="0"/);
  assert.match(tray,/<label for="photo-focus">景深<\/label>/);
  assert.match(tray,/id="photo-focus"[^>]*max="7"[^>]*aria-describedby="photo-depth-tip"/);
  assert.match(tray,/id="photo-depth-tip">[^<]*移軸/);
  assert.match(tray,/id="photo-toggle" aria-controls="photo-adjustments" aria-expanded="true"/);
});
test('photo labels and all 361 viewing angles have English names',()=>{
  for(const [,name] of tray.matchAll(/>([^<>]*\p{Script=Han}[^<>]*)</gu)){
    assert.doesNotMatch(translate(name.trim()),/\p{Script=Han}/u,name);
  }
  for(const text of ['正前方','展開設定','移軸攝影','全景清晰','從觀景台眺望']){
    assert.doesNotMatch(translate(text),/\p{Script=Han}/u,text);
  }
  for(let angle=1;angle<=180;angle++){
    assert.equal(translate('向左 '+angle+' 度'),angle+'° left');
    assert.equal(translate('向右 '+angle+' 度'),angle+'° right');
  }
});
