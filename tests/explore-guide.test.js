import test from 'node:test';
import assert from 'node:assert/strict';
import {setupExploreGuide} from '../src/explore-guide.js';

function browserStorage(t,storage){
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:storage});
  t.after(()=>{
    if(descriptor)Object.defineProperty(globalThis,'localStorage',descriptor);
    else delete globalThis.localStorage;
  });
}

function visit(){
  const open=new EventTarget(), learn=new EventTarget(), skip=new EventTarget();
  const dialogs=[];
  let invitation;
  const hint=Object.assign(new EventTarget(),{
    setAttribute(){},
    querySelectorAll:()=>[learn,skip],
    contains:node=>node===learn || node===skip,
    remove(){invitation=null;}
  });
  const ownerDocument={activeElement:null,createElement:()=>hint};
  const overview={focus(){ownerDocument.activeElement=overview;}};
  const map={
    ownerDocument,
    querySelector:selector=>({'#explore-guide-open':open,'.map-overview':overview})[selector],
    parentElement:{before(node){invitation=node;}}
  };
  setupExploreGuide(map,(title,body)=>dialogs.push({title,body}));
  return {
    open,learn,skip,dialogs,overview,ownerDocument,
    get invitation(){return invitation;}
  };
}

test('the first visit leaves focus alone and skipping persists without blocking help',t=>{
  const values=new Map();
  browserStorage(t,{getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)});
  const first=visit();
  assert.ok(first.invitation);
  assert.equal(first.ownerDocument.activeElement,null);
  assert.equal(first.dialogs.length,0);
  first.ownerDocument.activeElement=first.skip;
  first.skip.dispatchEvent(new Event('click'));
  assert.equal(first.invitation,null);
  assert.equal(first.ownerDocument.activeElement,first.overview);
  assert.equal(first.dialogs.length,0);
  const next=visit();
  assert.ok(!next.invitation);
  next.open.dispatchEvent(new Event('click'));
  assert.equal(next.dialogs.length,1);
  assert.match(next.dialogs[0].body,/360°/);
  assert.match(next.dialogs[0].body,/Home.+Tab/);
  assert.match(next.dialogs[0].body,/data-action="close-dialog"/);
});

test('Escape and opening the guide still work with browser storage disabled',t=>{
  const blocked=()=>{throw new Error('Storage disabled');};
  browserStorage(t,{getItem:blocked,setItem:blocked});
  const first=visit();
  first.ownerDocument.activeElement=first.learn;
  const escape=Object.assign(new Event('keydown',{cancelable:true}),{key:'Escape'});
  first.invitation.dispatchEvent(escape);
  assert.ok(escape.defaultPrevented);
  assert.equal(first.invitation,null);
  assert.equal(first.ownerDocument.activeElement,first.overview);
  const next=visit();
  next.learn.dispatchEvent(new Event('click'));
  assert.equal(next.invitation,null);
  assert.equal(next.dialogs.length,1);
});
