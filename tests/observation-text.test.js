import test from 'node:test';
import assert from 'node:assert/strict';
import {cityObservations} from '../src/city-observations.js';
import {textArticle} from '../src/text-content.js';
import {tour} from '../src/content.js';
import {memorialId} from '../src/memorial.js';
import ui from '../src/english-ui.json' with {type:'json'};
import education from '../src/english-education.json' with {type:'json'};

test('ten street observations have selectable text and English equivalents, outside the memorial',()=>{
  const html=textArticle();
  assert.deepEqual(Object.keys(cityObservations).sort(),tour.filter(id=>id!=='soochow'&&id!==memorialId).sort());
  for(const [id,site] of Object.entries(cityObservations)){
    const section=html.split('id="text-'+id+'"')[1].split('</section>')[0];
    for(const text of [site.title,site.text]){
      assert(section.includes('tabindex="0" data-text-block>'+text),id);
      const translations=[ui[text],education[text]].filter(Boolean);
      assert.equal(translations.length,1,text);
      assert(!/\p{Script=Han}/u.test(translations[0]),text);
    }
  }
});
