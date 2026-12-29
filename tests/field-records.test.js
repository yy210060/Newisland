import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canSave,clearNotes,records,remember} from '../src/field-records.js';
import {weeklyIssue} from '../src/weekly-issue.js';
import {memorialId} from '../src/memorial.js';
test('keeps actual visits in order and never treats memorial biographies as collectibles',t=>{
  const storage=new Map();
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:id=>storage.get(id),setItem:(id,value)=>storage.set(id,value)
  }});
  t.after(()=>old?Object.defineProperty(globalThis,'localStorage',old):delete globalThis.localStorage);
  for(const id of [memorialId,'figure-22','figure-27','<script>'])assert(!canSave(id));
  for(const id of ['park','hospital',memorialId,'park'])remember('stops',id);
  assert.deepEqual(records().stops,['park','hospital']);
  remember('pins','figure-1');remember('pins','figure-22');
  assert.deepEqual(records().pins,['figure-1']);
  remember('pins','figure-1');assert.deepEqual(records().pins,[]);
  const story=weeklyIssue('labor',Date.parse('2026-12-28T06:00:00Z'));
  remember('reading',{...story,nickname:'private'});
  remember('reading',{...story,url:'javascript:alert(1)'});
  assert.equal(records().reading.length,1);
  assert.equal(records().reading[0].url,story.url);
  assert(!JSON.stringify([...storage]).includes('private'));
  clearNotes();assert.deepEqual(records(),{stops:[],pins:[],reading:[]});
});
