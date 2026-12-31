'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {batch,example,prepare,study,page}=require('../src/v32/build');
const {report,initial}=require('../src/v32/review');
const {develop}=require('../src/v32/pipeline');
const {feedback}=require('../src/v32/cli');
const {pack,cards,brief,key}=batch();
test('demonstration is reproducible, anonymous and independent',()=>{
 assert.equal(pack.cards.length,8);
 assert.equal(brief.questions.length,24);
 assert.equal(new Set(brief.questions.map(q=>q.question)).size,24);
 assert.equal(brief.prior.marks.length,0);
 assert.equal(brief.prior.rules.length,0);
 assert.equal(batch().pack.id,pack.id);
 assert.ok(cards.every(c=>c.trace.zones.length));
 assert.doesNotMatch(page(pack),/\b[BN]\d\d\b|methodSource|trace\W|\bfetch\(/);
});
test('repeated proposals are not silently counted',()=>{
 const x=require('../src/v32/responses')[0];
 assert.equal(develop({drafts:[x,x]}).selected.length,1);
 assert.throws(()=>develop({drafts:[{...x,fixed:{}}]}));
});
test('import arbitrary sized trial with stable private order',()=>{
 const x=example();
 x.B=x.B.slice(0,2);x.N=x.N.slice(0,2);
 const y=prepare(x);
 const a=study(y);
 assert.equal(a.pack.cards.length,4);
 assert.deepEqual(study(JSON.parse(JSON.stringify(y))).key,a.key);
 assert.throws(()=>prepare({...x,B:[]}));
 assert.throws(()=>prepare({...x,B:x.N}));
 assert.throws(()=>study({...y,order:y.order.map(()=>y.order[0])}));
});
test('completed blind review triggers independent design recommendations',()=>{
 const r=initial(pack);
 assert.throws(()=>report(pack,key,r));
 for(const c of pack.cards)r.ratings[c.id]={concept:5,form:2,local:{mass:{text:'保持原有视觉尺度',intent:'keep',transfer:true}}};
 Object.assign(r,{done:true,winner:'none'});
 const x=feedback(batch(),r);
 assert.equal(x.next.tasks.length,8);
 assert.ok(x.next.tasks.every(t=>t.route==='保留主张，重做造型'));
 assert.equal(x.memory.transfers.length,8);
 assert.equal(x.report.stats['3.1'].bins.fit.n,0);
 assert.equal(x.report.stats['3.2'].bins.concept.n,4);
});
test('server isolates the two pages from source and data',async t=>{
 const server=require('../server32')();
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>server.close());
 for(const [file,code] of [['/',200],['/blind.html',200],['/debrief32.html',200],['/private/study.json',404],['/src/v32/order.json',404]]){
  const r=await fetch('http://127.0.0.1:'+server.address().port+file);
  assert.equal(r.status,code);await r.text();
 }
});
