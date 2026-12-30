import assert from 'node:assert/strict';
import {statSync} from 'node:fs';
import {test} from 'node:test';
import {plaqueStyle,shopLines,signTexture} from '../src/lettering.js';

test('entrance materials stay local to each use, including in English',()=>{
  for (const [name,model,style] of [
    ['福木宅','village-home','wood'],['Village store','village-store','wood'],
    ['昇平戲院',null,'marquee'],['Market','market','marquee'],
    ['共學學校','school','gilt'],['Corner newsroom','office','bronze'],
    ['Community Hospital','hospital','enamel'],['紀念庭院',null,'enamel']
  ]) assert.equal(plaqueStyle(name,model),style);
  for (const font of ['ink','press']) {
    const bytes=statSync(new URL('../src/lettering/harbour-'+font+'.woff2',import.meta.url)).size;
    assert.ok(bytes>0 && bytes<85*1024);
  }
});

test('wrapping preserves bilingual content and splits long shop names at a balanced word boundary',()=>{
  const width=s=>s.length*.6;
  assert.deepEqual(shopLines(['A-Mei Tea House'],3,width),['A-Mei','Tea House']);
  assert.deepEqual(shopLines(['A-Mei Tea House'],8,width),['A-Mei Tea House']);
  assert.deepEqual(shopLines(['碼頭・Pier','Dermaga'],1,width),['碼頭・Pier','Dermaga']);
  assert.deepEqual(shopLines(['獨立書店'],1,width),['獨立書店']);
});

test('portrait boards keep square glyphs and horizontal boards respect their physical proportions', t=>{
  const labels=[];
  const canvas=()=>({
    getContext(){
      return {
        canvas:this,fillRect(){},strokeRect(){},beginPath(){},arc(){},fill(){},
        createLinearGradient(){return {addColorStop(){}};},
        measureText(s){return {width:s.length*100,actualBoundingBoxAscent:75,actualBoundingBoxDescent:5};},
        fillText(s,x,y){labels.push({s,x,y});}
      };
    }
  });
  const prior=globalThis.document;
  globalThis.document={createElement:canvas};
  t.after(()=>{if(prior)globalThis.document=prior;else delete globalThis.document;});
  const options={style:'enamel',color:'#214650',foreground:'#fff'};
  const portrait=signTexture(.19,.35,{...options,lines:['公開發言']});
  assert.equal(labels.map(l=>l.s).join(''),'公開發言');
  assert.equal(new Set(labels.map(l=>l.x)).size,1);
  assert.ok(labels.every(({y},i)=>!i||y>labels[i-1].y));
  const horizontal=signTexture(1.5,.3,{...options,lines:['站前']});
  assert.ok(Math.abs(horizontal.image.width/horizontal.image.height-5)<.04);
  assert.ok(Math.abs(portrait.image.width/portrait.image.height-.19/.35)<.01);
  for (const map of [portrait,horizontal]) map.dispose();
});
