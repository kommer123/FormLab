'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const core=require('../src/v4/core');
const {project,forms,review,settings,develop,diff,prompt,lock,serialize,restore}=core;
const get=(batch,id)=>batch.cards.find(c=>c.id===id);
const hidden='仅留本轮不转用';
const consent='保留检修口旁的短折边';
const copy=data=>JSON.parse(JSON.stringify(data));

// Synthetic trials exercise the same pipeline on the sample and local project.
function finished(opts={},history=[],serial='trial-1'){
  const batch=develop(opts,history,serial),r=review.start(batch);
  const [left,right]=batch.ranking;
  r.phase=3;r.winner=right;
  for (const c of batch.cards) {
    r.ratings[c.id]={read:'先看到一块面',concept:3,form:c.id===left?1:c.id===right?5:3,notes:hidden};
  }
  const zone=get(batch,right).zones[0];
  r.ratings[right].local={
    detail:{zone,text:consent,intent:'keep',transfer:true},
    section:{zone,text:hidden,intent:'avoid',transfer:false}
  };
  r.pairs=[{left,right,choice:'right',note:hidden}];
  return lock(batch,r);
}

test('4.0 引擎规范化设计设置，区分未知和已测零余量',()=>{
  const original={intent:'motion',topic:' 朝向人行道 ',limits:{entry:0},omit:['span','span']};
  const before=copy(original),opts=settings(original);
  assert.equal(opts.topic,'朝向人行道');
  assert.equal(opts.view,core.lenses.motion.role);
  assert.deepEqual(opts.omit,['span']);
  for(const z of Object.keys(project.parts))assert.equal(opts.limits[z],z==='entry'?0:null);
  assert.deepEqual(original,before);
  assert.deepEqual(settings(opts),opts);
  assert.equal(core.choose('泥水冲洗'),'clean');
  assert.equal(core.choose('悬挑轻盈'),'weight');
  assert.equal(core.choose('无特定词','calm'),'calm');
  assert.throws(()=>core.choose('待定','missing'));
});

test('4.0 不能用错层、错区、过量参数或冲突的保留指令启动推导',()=>{
  const tooLarge=Math.max(...Object.values(project.fixed))+1;
  for(const params of [
    null,false,'clean',[],new Date(),{limit:{entry:0}},{limits:new Map([['entry',0]])},
    {intent:'unknown'},{view:'constructor'},{topic:'字'.repeat(121)},{memory:1},{limits:[]},
    {limits:{hinge:3}},{limits:{entry:'2'}},{limits:{base:-1}},{limits:{control:Infinity}},
    {limits:{side:NaN}},{limits:{canopy:tooLarge}},{pin:'unknown'},{omit:'span'},
    {omit:['unknown']},{pin:'mouth',omit:['mouth']}
  ])assert.throws(()=>settings(params));
  for(const serial of ['','a'.repeat(65),'../x','a.b'])assert.throws(()=>develop({},[],serial));
});

test('4.0 外项目方案不能在锁定或归档时被改成本项目，草稿也计入轮次上限',()=>{
  const a=finished(),foreign=copy(a);
  foreign.batch.projectId='foreign';
  assert.throws(()=>lock(foreign.batch,foreign.review),/项目/);
  assert.throws(()=>serialize([foreign],null,{}),/项目/);
  assert.throws(()=>serialize([],{batch:foreign.batch,review:review.start(foreign.batch)},{}),/项目/);
  assert.throws(()=>serialize(Array(201).fill(a),null,{}),/200/);
  const batch=develop({},[a],'draft-limit');
  assert.throws(()=>serialize(Array(200).fill(a),{batch,review:review.start(batch)},{}),/200/);
});

test('4.0 归档重放须还原同一批造型，排名不变也要核对设计条件及六层描述',()=>{
  const a=finished(),saved=copy(serialize([a],null,{}));
  for(const patch of [{topic:'另一个目标'},{limits:{...a.batch.opts.limits,entry:20}}]){
    const modified=copy(saved);
    Object.assign(modified.history[0].opts,patch);
    assert.deepEqual(develop(modified.history[0].opts).ranking,a.batch.ranking);
    assert.throws(()=>restore(modified),/推导/);
  }
  // Emulate a changed geometry generator by archiving a different design for
  // the same input, ids and ranking, then replaying it on the current engine.
  for(const layer of Object.keys(core.layers)) {
    const other=copy(a);
    other.batch.cards[0][layer]+='修改过的设计。';
    assert.throws(()=>restore(copy(serialize([other],null,{}))),/推导/);
  }
  const other=copy(a);
  other.batch.cards[0].profiles[0].stations[0].ratio=.1234;
  assert.throws(()=>restore(copy(serialize([other],null,{}))),/推导/);
});

test('4.0 五种意图各选出五个有结构差异的方向，落选和入选完整覆盖候选',()=>{
  const results=new Set();
  for(const intent of Object.keys(core.lenses)){
    const b=develop({intent,memory:false});
    assert.equal(b.cards.length,5);
    assert.deepEqual(b,develop(b.opts));
    assert.deepEqual([...b.cards,...b.skipped].map(c=>c.id).sort(),Object.keys(forms).sort());
    assert.ok(b.skipped.every(c=>c.reasons.length));
    assert.deepEqual(b.ranking,b.cards.slice().sort((a,k)=>k.score-a.score).map(c=>c.id));
    results.add(b.ranking.join(','));
    b.cards.forEach((c,index)=>{
      assert.ok(c.min>=.33);
      assert.ok(c.probe&&c.zones.includes(c.probe.zone));
      assert.ok(c.caseLink?.paperIds.length);
      assert.ok(c.verify.length);
      assert.deepEqual(c.feedback,[]);
      assert.deepEqual(c.ruleIds,[]);
      assert.deepEqual(c.priorIds,[]);
      const distances=b.cards.slice(0,index).map(t=>diff(c,t).distance);
      assert.equal(c.min,Math.min(1,...distances));
    });
  }
  assert.equal(results.size,Object.keys(core.lenses).length);
});

test('4.0 换观察者与感知目标会改变任务，指定方案不能绕过许可',()=>{
  const b=develop({view:'operator',memory:false});
  const c=develop({view:'street',memory:false});
  assert.notDeepEqual(b.ranking,c.ranking);
  assert.notEqual(b.brief.check,c.brief.check);
  const topic=develop({intent:'weight',topic:' 轻盈 '});
  assert.equal(topic.brief.title,'轻盈');
  assert.equal(topic.brief.match,'轻盈');
  const selected=develop({pin:'span',omit:['panel']});
  assert.equal(selected.cards[0].id,'span');
  assert.ok(selected.skipped.some(s=>s.id==='panel'&&s.blocked));
  const blocked=develop({pin:'span',limits:{canopy:0}});
  assert.ok(blocked.skipped.some(s=>s.id==='span'&&s.blocked));
  assert.ok(blocked.cards.every(c=>!c.zones.includes('canopy')));
  const limits=Object.fromEntries(Object.keys(project.parts).map(z=>[z,0]));
  const none=develop({limits});
  assert.equal(none.cards.length,0);
  assert.ok(none.skipped.every(s=>s.blocked));
  assert.throws(()=>review.start(none));
});

test('4.0 跨方向对照能列出具体改变、检查部位和反向验证任务',()=>{
  const b=develop({omit:Object.keys(forms).filter(k=>k!=='mouth'&&k!=='span')});
  assert.equal(b.cards.length,2);
  const a=get(b,'span'),other=get(b,'mouth'),result=diff(a,other);
  assert.ok(result.changes.some(c=>c.label.includes('檐')));
  assert.ok(result.test.includes('檐'));
  for(const z of new Set([...a.zones,...other.zones]))assert.ok(result.checks.includes(project.zones[z].check));
  assert.equal(diff(a,{...a,title:'新标题'}).distance,0);
});

test('4.0 只学已锁定的本项目评价，真实排序会受合成选择影响，停用记忆能回到基线',()=>{
  const a=finished(),before=copy(a),[old,winner]=a.batch.ranking;
  const b=develop({},[a],'trial-2');
  assert.ok(get(b,winner).affinity>0&&get(b,old).affinity<0);
  assert.ok(b.ranking.indexOf(winner)<b.ranking.indexOf(old));
  assert.deepEqual(copy(a),before);
  const same=develop({},[a,a],'trial-2');
  assert.deepEqual(same,b);
  const foreign=copy(a);foreign.batch.projectId='another-product';
  const draft={batch:a.batch,review:review.start(a.batch)};
  assert.deepEqual(develop({},[foreign,draft]),develop());
  assert.deepEqual(develop({memory:false},[a]),develop({memory:false}));
  assert.throws(()=>lock(draft.batch,draft.review));
});

test('4.0 任务书全程保留六层描述、固定条件、截面和参考，授权意见只命中相关方向',()=>{
  const opts={intent:'scale',limits:{control:5.75}},a=finished(opts);
  const b=develop(opts,[a],'next-r');
  assert.ok(get(b,a.review.winner));
  for(const c of b.cards) {
    const out=prompt(b,c);
    for(const k of Object.keys(core.layers))assert.ok(out.includes(c[k]));
    for(const text of [...project.keep,c.tradeoff,c.test,c.principle,c.caseLink.apply,c.caseLink.avoid]){
      assert.ok(out.includes(text));
    }
    for(const z of c.zones) {
      assert.ok(out.includes(project.zones[z].work));
      assert.ok(out.includes(project.zones[z].lock));
    }
    for(const p of c.profiles) {
      assert.ok(out.includes(p.from)&&out.includes(p.to));
      assert.ok(out.includes(p.depth===null?'待量测':p.depth+' mm'));
    }
    assert.equal(out.includes(consent),c.id===a.review.winner);
    assert.ok(!out.includes(hidden));
  }
  const hiddenBatch=develop({...opts,memory:false},[a]);
  assert.ok(hiddenBatch.cards.every(c=>!prompt(hiddenBatch,c).includes(consent)));
});

test('4.0 跨意图的附加部位被撤下后不继续迁移该部位的意见',()=>{
  const a=finished({intent:'scale',pin:'span'});
  const span=get(a.batch,'span');
  assert.ok(span.zones.includes('control'));
  a.review.ratings.span.local={pose:{zone:'control',intent:'change',text:'只在操作处验证',transfer:true}};
  const before=develop({intent:'scale',pin:'span'},[a],'before');
  assert.ok(prompt(before,get(before,'span')).includes('只在操作处验证'));
  const after=develop({intent:'clean',pin:'span'},[a],'after');
  assert.ok(!get(after,'span').zones.includes('control'));
  assert.ok(!prompt(after,get(after,'span')).includes('只在操作处验证'));
});

test('4.0 两轮与草稿按原顺序重放，保留当前设置、先前排名和获准反馈',()=>{
  const a=finished(),b=finished({},[a],'trial-2');
  const history=[a,b];
  const batch=develop({intent:'motion'},history,'draft-3');
  const draft={batch,review:review.start(batch)};
  draft.review.ratings[batch.cards[0].id]={read:'草稿中的观察'};
  const opts=settings({intent:'clean',memory:false});
  const saved=copy(serialize(history,draft,opts));
  assert.ok(!saved.history[0].cards);
  const decoded=restore(saved);
  assert.deepEqual(decoded.history,history);
  assert.deepEqual(decoded.draft,draft);
  assert.deepEqual(decoded.opts,opts);
  assert.deepEqual(copy(serialize(decoded.history,decoded.draft,decoded.opts)),saved);
  assert.deepEqual(develop({},history),develop({},decoded.history));
});

test('4.0 不接收其他项目、伪造排序、重复批次、超限历史和阶段错位的备份',()=>{
  const a=finished(),batch=develop({},[a],'draft-2');
  const saved=copy(serialize([a],{batch,review:review.start(batch)},{}));
  for(const change of [
    d=>{d.projectId='foreign'}, d=>{d.schema='unsupported'}, d=>{d.history=Array(201).fill(d.history[0])},
    d=>{d.history.push(d.history[0])}, d=>{d.history[0].serial='preview'}, d=>{d.history[0].ranking.reverse()},
    d=>{d.history[0].review.id='wrong-batch'}, d=>{d.draft.serial=d.history[0].serial},
    d=>{d.history[0].review.phase=2},d=>{d.draft=d.history.pop()},
    d=>{d.history[0].review.ratings[a.review.winner].notes='字'.repeat(4001)}
  ]) {
    const bad=copy(saved);change(bad);
    assert.throws(()=>restore(bad));
  }
});
