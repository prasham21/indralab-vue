const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const evidencePages=require('../src/components/evidencePages');
function method(fetch) {
  let source=fs.readFileSync(path.join(__dirname,'../src/components/Statement/Statement.vue'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
  source=source.replace(/^\s*import .*$/gm,'').replace('export default','return');
  return new Function('fetch','responseError','CorrectnessIndicator','piecemeal_mixin','evidencePages',source)(fetch,()=> 'HTTP error',{},{},evidencePages);
}
function context() { return {searching:false,page_state:{has_more:true,cursor:'c1',seen:new Set(['1'])},$evidence_sort:'classification',context_queries:[],evidence_url:'/statements/from_hash/',hash:'42',loaded_evidence:[{text:'first'}]}; }
for (const failure of ['network','json']) test('ranked pager recovers from '+failure+' failure without losing evidence',async()=>{
 let calls=0;
 const get=method(async()=> { if (++calls===1) {if(failure==='network')throw Error('offline');return {status:200,json:async()=>{throw Error('invalid JSON')}};} return {status:200,json:async()=>({statements:{42:{evidence:[{text:'next'}]}},evidence_pages:{42:{has_more:false,record_ids:['2']}}})}; });
 const vm=context(); assert.equal(await get.methods.getNextPage.call(vm),false);assert.equal(vm.searching,false);assert.equal(vm.page_state.cursor,'c1');assert.equal(vm.loaded_evidence.length,1);assert.match(vm.load_failure,/try again/i);
 assert.equal(await get.methods.getNextPage.call(vm),true);assert.equal(vm.searching,false);assert.equal(vm.loaded_evidence.length,2);assert.equal(vm.page_state.has_more,false);assert.equal(vm.load_failure,null);
});

test('new first page discards old cursor and ignores an in-flight continuation',async()=>{
 let release;
 const component=method(()=>new Promise(resolve=>{release=resolve;}));
 const vm=context();const old=component.methods.getNextPage.call(vm);
 vm.evidence=[{text:'new filter first page'}];
 component.watch.evidence_page.call(vm,{has_more:true,next_cursor:'new-cursor',record_ids:['100']});
 assert.equal(vm.page_state.cursor,'new-cursor');assert.equal(vm.searching,false);
 release({status:200,json:async()=>({statements:{42:{evidence:[{text:'stale'}]}},evidence_pages:{42:{has_more:false,record_ids:['2']}}})});
 assert.equal(await old,false);assert.deepEqual(vm.loaded_evidence,[{text:'new filter first page'}]);assert.equal(vm.page_state.cursor,'new-cursor');
});
