import test from 'node:test';
import assert from 'node:assert/strict';
import {scenario,scenarios} from '../src/walk-scenarios.js';

const references={
  bus:['D0050046',53],classroom:['D0050001',5],court:['C0010001',154],
  housing:['D0060125',8],fishing:['N0060001',18],hospital:['L0020021',72],beach:['D0050046',57]
};

test('each street role-play has two decisions, distinct outcomes and a bilingual legal source',()=>{
  for(const english of [true,false]){
    const titles=new Set(),questions=new Set(),effects=new Set();
    for(const [id,[code,article]] of Object.entries(references)){
      const {title,source,url,principle,turns}=scenario(id,english);
      const sourceUrl=new URL(url);
      assert.equal(sourceUrl.origin,'https://law.moj.gov.tw');
      assert.equal(sourceUrl.searchParams.get('pcode'),code);
      if(english)assert.equal(decodeURI(sourceUrl.hash),'#:~:text=Article '+article);
      else assert.equal(sourceUrl.searchParams.get('flno'),String(article));
      assert.ok(source.endsWith(english?'Article '+article:'第 '+article+' 條'));
      titles.add(title);
      const text=[title,source,principle];
      assert.equal(turns.length,2,id);
      for(const {question,choices} of turns){
        questions.add(question);
        text.push(question);
        assert.equal(choices.length,2);
        assert.notEqual(choices[0].text,choices[1].text);
        for(const choice of choices){
          effects.add(choice.effect);
          text.push(choice.text,choice.effect);
        }
      }
      for(const copy of text){
        assert.ok(copy?.trim(),id);
        assert.equal(/\p{Script=Han}/u.test(copy),!english,id);
      }
    }
    assert.equal(titles.size,7);
    assert.equal(questions.size,14);
    assert.equal(effects.size,28);
  }
});

test('the activity can open its menu directly without generating cases from arbitrary route names',()=>{
  for(const id of [undefined,null,'transitional-justice','constructor','__proto__']){
    assert.equal(scenario(id),null);
    const dialog=scenarios(true,id);
    assert.equal(typeof dialog.render,'function');
    assert.match(dialog.hint,/Fictional/);
  }
});

test('all ten current topics and the program have a directly related role-play',()=>{
  for(const id of ['gender','migration','indigenous','expression','soochow','labor','environment']){
    for(const english of [true,false]){
      const data=scenario(id,english);
      assert.equal(data.turns.length,2);
      const text=[data.title,data.source,data.principle];
      for(const {question,choices} of data.turns){
        assert.equal(choices.length,2);
        assert.notEqual(choices[0].effect,choices[1].effect);
        text.push(question,...choices.flatMap(choice=>[choice.text,choice.effect]));
      }
      for(const str of text)assert(str?.trim() && /\p{Script=Han}/u.test(str)!==english,id+': '+str);
      assert.match(data.url,/^https:\/\/(law.moj.gov.tw|www.ohchr.org|digitallibrary.un.org)\//);
    }
  }
});
