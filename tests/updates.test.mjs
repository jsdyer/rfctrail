import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {buildGraph} from '../web/model.mjs';
import {selection,updateIndex} from '../web/updates-model.mjs';

function record(id,fields={}){
  return {id,date:'2001-01',updates:[],updatedBy:[],obsoletes:[],obsoletedBy:[],...fields};
}

test('links are direct, deduplicated and limited to the captured documents',()=>{
  const index=updateIndex(buildGraph([
    record(1,{updatedBy:[2,2,1,44,5],obsoletedBy:[3]}),record(2,{updates:[1],updatedBy:[3]}),
    record(3,{obsoletes:[1]}),record(4,{updates:[1]}),record(5,{date:'2000-11'})
  ]));
  assert.deepEqual(index.all.get(1).updates.map(r=>r.id),[5,2,4]);
  assert.equal(index.all.get(2).updates[0].id,3);
  assert.equal(index.items[0].doc.id,1);
  assert.equal(selection('?paper=2',index),2);
  assert.equal(selection('?paper=1e2',index),1);
  assert.equal(selection('?paper=44',index),1);
});
test('every retained edition reproduces the full set of declared update links',()=>{
  const base=new URL('../web/data/',import.meta.url);
  for(const c of JSON.parse(readFileSync(new URL('index.json',base))).captures){
    const records=JSON.parse(gunzipSync(readFileSync(new URL(c.file,base)))).records;
    const index=updateIndex(buildGraph(records));
    const links=new Set();
    for(const r of records){
      for(const id of r.updates) if(id!==r.id&&index.all.has(id))links.add(id+'-'+r.id);
      for(const id of r.updatedBy) if(id!==r.id&&index.all.has(id))links.add(r.id+'-'+id);
    }
    for(const {doc,updates} of index.items)for(const u of updates)assert.ok(links.delete(doc.id+'-'+u.id));
    assert.equal(links.size,0);
    assert.equal(selection('',index),1149);
    for(const id of [2549,6214]) assert.ok(index.all.get(1149).updates.some(r=>r.id===id));
    assert.ok(index.all.get(5322).updates.some(r=>r.id===6854));
    assert.ok(index.all.get(1035).updates.some(r=>r.id===1876));
  }
});
