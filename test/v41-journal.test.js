'use strict';

const test=require('node:test'),assert=require('node:assert/strict');
const J=require('../src/v41/journal');
const D=require('../src/v41/derive');
const old=require('../src/v4/core');
const copy=x=>JSON.parse(JSON.stringify(x));
const opts=D.options({limits:Object.fromEntries(Object.keys(old.project.parts).map(k=>[k,12]))});
const find=(xs,id)=>xs.find(x=>x.id===id);
const ids=xs=>xs.map(x=>x.id);
const mark=(zone,effect,transfer=true)=>({zone,effect,transfer,intent:'change',text:transfer?'合成试验意见':'仅本轮的合成文字'});

// Generate the experimental votes independently from any bundled project history.
function rated(out,id='v41-test-first'){
  const draft=J.freeze(out,id);
  const [left,right]=draft.ids;
  for(const card of draft.ids){
    const form=card===right?5:card===left?1:3;
    draft.review.ratings[card]={concept:6-form,form,star:card===right};
  }
  draft.review.pairs=[{left,right,choice:'right'}];
  draft.review.winner=right;
  return draft;
}
function nextRound(){
  const out=D.derive(opts),target=out.selected[1],draft=rated(out);
  draft.review.ratings[target.id].local={
    section:mark(target.zones[0],'shallower'),detail:mark(target.zones[1],'deeper',false)
  };
  const book=J.commit({...J.fresh(),opts,draft});
  const {round}=J.replay(book.history[0],true);
  return {out,target,book,round,next:D.derive(opts,[round])};
}

test('4.1 先冻结提案，再评审。未锁定的分数不会影响当轮或下一轮',()=>{
  const book={...J.fresh(),opts};
  const before=J.inspect(book);
  book.draft=J.freeze(before.out,'v41-test-draft');
  assert.deepEqual(book.draft.ids,ids(before.out.selected));
  assert.deepEqual(book.draft.scores,before.out.selected.map(c=>c.score));
  assert.deepEqual(book.draft.predicted,before.out.selected.map(c=>c.personal.estimate));
  assert.equal(book.draft.review.phase,2);
  const key=book.draft.ids[0];
  book.draft.review.ratings[key]={concept:1,form:5};
  const restored=J.restore(copy(book));
  assert.deepEqual(J.inspect(restored).out.selected.map(c=>c.score),book.draft.scores);
  assert.equal(J.collect(restored).rounds.length,before.rounds.length);
  assert.deepEqual(J.replay(restored.draft,false).batch.ranking,book.draft.ids);
  assert.throws(()=>J.commit(restored));
  assert.equal(restored.draft.review.phase,2);
  assert.equal(restored.history.length,0);
});

test('4.1 上轮造型偏好作用于本轮排序，关闭记忆后恢复无反馈基准',()=>{
  const {out,target,book,round,next}=nextRound();
  assert.equal(book.history.length,1);
  assert.equal(book.draft,null);
  assert.ok(book.history[0].predicted.every(x=>x===null));
  const first=J.replay(book.history[0],true);
  assert.equal(first.round.rows.length,out.selected.length);
  assert.equal(first.round.rows.filter(x=>x.first).length,1);
  assert.equal(find(first.round.rows,target.id).wins,1);
  assert.equal(find(first.round.rows,target.id).form,5);
  assert.equal(find(first.round.rows,target.id).concept,1);
  assert.deepEqual(first.forecast,{tested:0,hits:0,ties:0});
  assert.ok(next.changed>0);
  assert.notDeepEqual(ids(next.ranked),ids(out.ranked));
  assert.ok(find(next.ranked,target.id).adjustment>0);
  assert.ok(find(next.ranked,out.selected[0].id).adjustment<0);
  assert.ok(next.ranked.every(c=>Math.abs(c.adjustment)<=6));
  assert.ok(next.ranked.every(c=>c.personal.evidence.every(e=>e.round===round.id)));
  const cold=D.derive({...opts,memory:false},[round]);
  assert.deepEqual(cold.ranked,out.ranked);
  assert.deepEqual(cold.selected,out.selected);
  assert.deepEqual(D.derive(opts,[round,copy(round)]).ranked,next.ranked);
});

test('4.1 同一家族、同一部位的授权修改刷新截面、说明和评价，多次重算只减浅一次',()=>{
  const {out,target,round,next}=nextRound();
  const changed=find(next.ranked,target.id),base=target.profiles[0],p=changed.profiles[0];
  assert.equal(round.transfers.length,1);
  assert.equal(round.transfers[0].effect,'shallower');
  assert.ok(!JSON.stringify(round).includes('仅本轮的合成文字'));
  assert.deepEqual(p.before,base.stations);
  assert.deepEqual(changed.profiles.slice(1),target.profiles.slice(1));
  assert.deepEqual(p.stations.map(s=>s.u),base.stations.map(s=>s.u));
  assert.deepEqual(p.stations.map(s=>s.ratio),base.stations.map(s=>+(s.ratio*.75).toFixed(5)));
  assert.equal(p.peak,Math.max(...p.stations.map(s=>s.mm)));
  assert.ok(p.peak<base.peak && changed.section.includes(p.peak+' mm'));
  assert.notDeepEqual(changed.fit,target.fit);
  assert.equal(changed.a,changed.fit[opts.primary]);
  assert.ok(next.ranked.filter(c=>c.family!==target.family).every(c=>!c.notes.length));
  const newer={...copy(round),id:'v41-test-repeat'};
  newer.rows.forEach(row=>row.round=newer.id);
  newer.transfers.forEach(t=>t.round=newer.id);
  const repeat=find(D.derive(opts,[round,newer]).ranked,target.id);
  assert.deepEqual(repeat.profiles,changed.profiles);
  assert.deepEqual(repeat.fit,changed.fit);
  assert.deepEqual(repeat.section,changed.section);
  newer.transfers[0].effect='deeper';
  const last=find(D.derive(opts,[round,newer]).ranked,target.id);
  assert.deepEqual(last.profiles[0].stations.map(s=>s.ratio),
    base.stations.map(s=>Math.min(1,+(s.ratio*1.25).toFixed(5))));
  assert.ok(last.profiles[0].stations.every(s=>s.mm<=p.depth));
  assert.deepEqual(find(out.selected,target.id).profiles[0],base);
});

test('4.1 次轮提交后，按冻结的预测验证明确胜负，重放保留原排序和当时的截面',()=>{
  const {target,book,next}=nextRound();
  const draft=rated(next,'v41-test-next');
  assert.ok(draft.ids.includes(target.id));
  const predictions=draft.predicted.map((value,i)=>[value,draft.ids[i]]).filter(([v])=>v!=null).sort((a,b)=>b[0]-a[0]);
  const [high,left]=predictions[0],[low,right]=predictions.at(-1);
  assert.ok(high>low);
  const other=draft.ids.find(id=>id!==left&&id!==right);
  draft.review.pairs=[{left,right,choice:'left'},{left,right:other,choice:'tie'}];
  draft.review.winner='none';
  const frozen=copy(draft);
  const committed=J.commit({...book,draft});
  assert.deepEqual(draft,frozen);
  const restored=J.restore(copy(committed)),item=restored.history[1];
  assert.deepEqual(item.predicted,frozen.predicted);
  assert.deepEqual(item.scores,frozen.scores);
  const replay=J.replay(item,true);
  assert.deepEqual(replay.forecast,{tested:1,hits:1,ties:0});
  assert.deepEqual(replay.batch.ranking,ids(next.selected));
  assert.ok(replay.round.rows.every(x=>!x.first));
  assert.equal(replay.round.rows.reduce((n,x)=>n+x.wins,0),1);
  for(const c of next.selected) {
    const restoredCard=find(replay.batch.cards,c.id);
    for(const k of ['profiles','section','risk','fit','zones','traits'])
      assert.deepEqual(restoredCard[k],c[k],k);
  }
  const reversed=copy(item);
  reversed.review.pairs[0].choice='right';
  assert.deepEqual(J.replay(reversed,true).forecast,{tested:1,hits:0,ties:0});
  const report=J.inspect(restored);
  assert.deepEqual(report.forecasts.at(-1),{id:item.id,...replay.forecast});
  assert.ok(report.rounds.some(x=>x.id===item.id));
});

test('4.1 旧版局部迁移需要部位、根构造及共同特征。重选组合只影响适用家族',()=>{
  const out=D.derive(opts);
  const c=out.selected[0],zone=c.zones[0];
  const transfer={...mark(zone,'rethink'),cardId:'old-test',root:c.root,traits:c.traits};
  const otherZone=Object.keys(old.project.parts).find(z=>!c.zones.includes(z));
  for(const patch of [{root:'unrelated'},{family:'other'},{traits:['unrelated']},{zone:otherZone}]){
    const edited=D.applyNotes(c,[{...transfer,...patch}]);
    assert.equal(edited.notes.length,0);
    assert.equal(edited.reroute,false);
  }
  assert.equal(D.applyNotes(c,[transfer]).reroute,true);
  const next=D.derive(opts,[{id:'test-note',rows:[],transfers:[{...transfer,family:c.family}]}]);
  assert.ok(find(next.ranked,c.id).reroute);
  assert.ok(next.selected.every(x=>!x.reroute));
  const unknown=D.derive().selected[0];
  const modified=D.applyNotes(unknown,[{...transfer,family:unknown.family,zone:unknown.zones[0],effect:'deeper'}]);
  assert.ok(modified.profiles[0].before);
  assert.ok(modified.profiles.every(p=>p.depth===null && p.stations.every(s=>s.mm===null)));
});

function previous(){
  const batch=old.develop({memory:false},[],'sample-legacy');
  const review=old.review.start(batch);
  for(const id of review.order)review.ratings[id]={read:'测试印象',form:1,concept:5};
  review.winner='none';
  review.phase=3;
  return old.serialize([old.lock(batch,review)],null,{});
}

test('4.1 当导入与本机同批时只采一次，本机读取失败时保留已核实的导入记录',()=>{
  const base=J.fresh(),initial=J.collect(base),packet=previous(),book=J.ingest(base,packet);
  const id=packet.history[0].review.id;
  const live=copy(packet);
  for(const score of Object.values(live.history[0].review.ratings))score.form=4;
  const result=J.collect(J.restore(copy(book)),{work:live});
  assert.equal(result.rounds.length,initial.rounds.length+1);
  assert.equal(result.rounds.filter(r=>r.id===id).length,1);
  assert.ok(find(result.rounds,id).rows.every(r=>r.form===4));
  const invalid=copy(live);invalid.projectId='another';
  const recovered=J.collect(book,{work:invalid});
  assert.ok(recovered.warnings.length>initial.warnings.length);
  assert.ok(find(recovered.rounds,id).rows.every(r=>r.form===1));
  assert.deepEqual(base.imports,{});
  assert.throws(()=>J.ingest(base,invalid));
  const empty=old.serialize([],null,{});
  assert.throws(()=>J.ingest(base,empty));
  assert.deepEqual(J.ingest(base,copy(book)),book);
});

test('4.1 错误边界、越界评分、损坏的截面编辑和重复批次不进入历史',()=>{
  for(const invalid of [
    {primary:'unknown'},{secondary:'unknown'},{secondary:'stable'},{title:'x'.repeat(121)},
    {limits:{entry:-1}},{limits:{missing:5}},{memory:'true'}
  ])assert.throws(()=>D.derive(invalid));
  const none=D.derive({limits:Object.fromEntries(Object.keys(old.project.parts).map(k=>[k,0]))});
  assert.equal(none.selected.length,0);
  assert.throws(()=>J.freeze(none,'v41-test-empty'));
  const {book}=nextRound();
  for(const change of [
    b=>b.projectId='x',b=>b.schema='obsolete',b=>b.opts.extra='unknown',b=>b.imports.fake={},
    b=>b.history.push(copy(b.history[0])),b=>b.draft=copy(b.history[0]),
    (b,h)=>h.scores[0]=500,(b,h)=>h.predicted[0]=-1,(b,h)=>h.ids[1]=h.ids[0],
    (b,h)=>h.ids[0]='unavailable',(b,h)=>h.id='foreign',(b,h)=>h.opts.limits.entry=-1,
    (b,h)=>h.edits[0]=[['invalid','deeper']],(b,h)=>h.review.phase=2,
    (b,h)=>h.review.winner='',(b,h)=>h.review.ratings[h.ids[1]].form=6,
    (b,h)=>h.review.pairs.push({...h.review.pairs[0]})
  ]){
    const invalid=copy(book);change(invalid,invalid.history[0]);
    const before=copy(invalid);
    assert.throws(()=>J.restore(invalid));
    assert.deepEqual(invalid,before);
  }
  assert.throws(()=>J.commit(book));
  assert.throws(()=>J.commit({...book,draft:rated(D.derive(opts),book.history[0].id)}));
});
