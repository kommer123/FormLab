'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const j=require('../src/v41/journal'),d=require('../src/v41/derive');
const {run}=require('../src/v41/cli');

test('4.1 对照的初始设置、顺序和预测都不应随编辑改变',()=>{
 const before=d.derive(),b=j.fresh();
 b.draft=j.freeze(before,'v41-release-test');
 const input=b.draft;
 const copy=structuredClone(b);
 before.opts.title='另一个任务';before.opts.limits.entry=44;
 assert.deepEqual(b,copy);
 assert.throws(()=>{const k=structuredClone(b);k.draft.scores[0]++;j.restore(k)});
 assert.throws(()=>{const k=structuredClone(b);k.draft.review.order.reverse();j.restore(k)});
 for(const id of input.ids)input.review.ratings[id]={concept:4,form:2};
 input.review.winner='none';
 const after=j.commit(b);
 input.review.ratings[input.ids[0]].form=1;
 assert.equal(after.history[0].review.ratings[input.ids[0]].form,2);
 const a=j.inspect(after);
 assert.equal(a.impact.n,input.ids.length);
 assert.equal(a.impact.previous,j.inspect(j.fresh()).out.selected[0].title);
 assert.equal(a.impact.transfers,0);
});
test('4.1 所有主次感受组合均有整机对照，固定条件与已评记录可复核',()=>{
 const opts=run(['example']);
 const report=run(['audit']);
 assert.deepEqual(report.settings,opts);
 assert.equal(report.counts.families,8);
 assert.equal(report.counts.candidates,16);
 assert.equal(report.selected.length,5);
 assert.deepEqual(report.warnings,[]);
 const grid=run(['grid']);
 assert.equal(grid.length,30);
 assert.ok(grid.every(x=>x.selected===5&&x.minChanges>=3));
 assert.ok(new Set(grid.map(x=>x.leader)).size>=3);
 assert.deepEqual(run(['derive']).selected.map(x=>x.id),report.selected);
});
test('4.1 首页、历史入口和学习页面不依赖外部服务',async t=>{
 const server=require('../server32')();
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 t.after(()=>server.close());
 const url='http://127.0.0.1:'+server.address().port;
 for(const path of ['/','/lab41.html','/whole.html','/trial.html']){
   const res=await fetch(url+path);
   assert.equal(res.status,200);
   const html=await res.text();
   if(path==='/'||path==='/lab41.html'){
     assert.ok(html.includes('FormLab 4.1')&&html.includes('学习验证'));
     assert.doesNotMatch(html,/<script src=|<iframe|fetch\(|<img |<canvas/);
   }
 }
 for(const path of ['/private/seed41.json','/src/v41/journal.js'])assert.equal((await fetch(url+path)).status,404);
});
test('4.1 两案交换左右不改变权重交点。分解后的差异相加等于判断分差',()=>{
 const out=d.derive();
 const [a,b]=out.selected;
 const left=out.decision,right=d.compareValue(b,a,out.goal);
 assert.equal(left.delta,-right.delta);
 assert.equal(left.threshold,right.threshold);
 assert.ok(Math.abs(left.terms.reduce((s,t)=>s+t.points,0)-left.delta)<1e-6);
 if(left.threshold!==null){
   const equal=left.delta+(left.threshold-45)*((a.a-b.a)-(a.b-b.b));
   assert.ok(Math.abs(equal)<.02);
 }
 assert.throws(()=>d.compareValue(a,a,out.goal));
});
