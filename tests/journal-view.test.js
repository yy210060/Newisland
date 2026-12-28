import test from 'node:test';
import assert from 'node:assert/strict';
import { journalMarkup } from '../src/journal-view.js';
import { makeTranslator } from '../src/translator.js';
import { residents } from '../src/citizens.js';
import { places } from '../src/places.js';
import ui from '../src/english-ui.json' with { type: 'json' };
import lessons from '../src/english-education.json' with { type: 'json' };

const t=makeTranslator({...ui,...lessons});
const formatter=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Taipei',dateStyle:'medium',timeStyle:'short'});
const at=Date.parse('2026-11-25T17:09:00Z');
const view=(events,name=r=>t(r.name))=>journalMarkup(events.map(e=>({at,...e})),name,formatter,t);

test('Only observed activities appear, with separate friend and home visits and escaped aliases',()=>{
  const friend=residents[1].id;
  const html=view([
    {kind:'visit',friend}, {kind:'friend',friend}, {kind:'friend',friend},
    {kind:'ride',mode:'west-bus'}, {kind:'trip',place:'plaza',festival:'世界人權日'},
    {kind:'shop',place:'tower',product:0}, {kind:'work',place:'tower'},
    {kind:'hobby',place:'beach'}, {kind:'ride',mode:'west-bus'}
  ],()=>'<b>$&</b>');
  assert.match(html,/Meetups with friends.*2 times/);
  assert.match(html,/Home visits.*1 time/);
  assert.match(html,/Taking the B1 West Coast Line.*2 times/);
  assert.match(html,/Human Rights Day/);
  assert.match(html,/Rice ball and tea/);
  assert.doesNotMatch(html,/<b>|[\u3400-\u9fff]/);
  assert.match(html,/&lt;b&gt;\$&amp;&lt;\/b&gt;/);
  assert.equal(html.match(/<time datetime=/g).length,8);
  assert.match(html,/Nov 26, 2026, 1:09/);
});

test('Empty and partial logs never invent a person, destination, or trip',()=>{
  assert.doesNotMatch(view([]),/<ol>|<dl>|<time/);
  assert.match(view([]),/No entries yet/);
  assert.doesNotMatch(view([{kind:'hobby'}]),/<dl>|undefined|Home visits/);
  for(const person of residents) assert.doesNotMatch(view([{kind:'friend',friend:person.id}]),/[\u3400-\u9fff]/);
  for(const place of places) assert.doesNotMatch(view([{kind:'trip',place:place.id}]),/[\u3400-\u9fff]/);
});
