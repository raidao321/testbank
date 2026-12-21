import {database} from './private-db.js';
import test from 'node:test';
import assert from 'node:assert/strict';
test('removed management, build-full, history and sync routes redirect safely',async()=>{
 const handlers={},win={},store=new Map(),els=new Map();
 function el(id){if(!els.has(id))els.set(id,{innerHTML:'',textContent:'',classList:{add(){},remove(){},toggle(){}},querySelector(){return {focus(){}};}});return els.get(id);}
 const q={id:'q1',exam:'SSC GD',year:'2025',shift:'1',subject:'Maths',chapter:'Ratio',prompt:'Sample',options:['a','b','c','d'],correct:0,classificationReview:true};
 database({questions:[q],attempts:[]});
 globalThis.localStorage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)};
 globalThis.document={hidden:false,body:el('body'),querySelector:el,addEventListener:(k,f)=>handlers[k]=f};
 globalThis.window={addEventListener:(k,f)=>win[k]=f,scrollTo(){}};
 globalThis.location={hash:'#dashboard',protocol:'http:'};
 const interval=globalThis.setInterval;globalThis.setInterval=()=>0;
 const click=action=>handlers.click({target:{closest:()=>({dataset:{action}})}});
 try{
  await import('../src/app.js');
  for(const route of ['dashboard','pyqs','chapters','custom','management','bank','history','notebook','settings','more']){
   location.hash='#'+route;win.hashchange();
   assert.doesNotMatch(el('#app').innerHTML,/data-action="(?:import|add|build-full|sync|go:management|go:history)"/);
   assert.doesNotMatch(el('#app').innerHTML,/data-sync/);
  }
  location.hash='#management';win.hashchange();
  assert.match(el('#app').innerHTML,/aria-label="Tests overview"/);
  await click('build-full');assert.equal(el('#overlay').innerHTML,'');
  await click('sync');assert.equal(el('#overlay').innerHTML,'');
 }finally{globalThis.setInterval=interval;}
});
