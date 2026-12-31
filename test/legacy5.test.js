'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {keys,keyFor,extract}=require('../src/v5/legacy');
const core=require('../src/v4/core');
const journal=require('../src/v41/journal');
const {derive}=require('../src/v41/derive');
const pid=core.project.id;
const synthetic='仅限当轮，不得沿用';
const allowed='此处希望收浅';
const box={x:.25,y:.75,w:.08,h:.15,door:0,view:'front'};
function local(zone){
  return {detail:{zone,text:synthetic,transfer:false,intent:'avoid'},
    section:{zone,text:allowed,transfer:true,intent:'change',box,effect:'shallower'}};
}
function fill(batch,review) {
  for(const c of batch.cards) review.ratings[c.id]={read:'合成材料',concept:3,form:4,star:false,notes:synthetic};
  const [a,b]=batch.cards;
  review.winner='none';
  review.pairs=[{left:a.id,right:b.id,choice:'left',note:synthetic}];
  review.ratings[a.id].local=local(a.zones[0]);
  return review;
}
function work40(){
  const batch=core.develop({},[],'test-legacy');
  const review=fill(batch,{...core.review.start(batch),phase:3});
  return core.serialize([{batch,review}],null,batch.opts);
}
function work41(){
  const out=derive();
  const draft=journal.freeze(out,'v41-legacy-test');
  fill({cards:out.selected},draft.review);
  return journal.commit({...journal.fresh(),draft});
}
function checkRound(round){
  assert.doesNotMatch(JSON.stringify(round),/仅限当轮|合成材料/);
  assert.equal(round.transfers.length,1);
  assert.equal(round.transfers[0].text,allowed);
  assert.deepEqual(round.transfers[0].box,box);
  assert.equal(round.transfers[0].effect,'shallower');
  assert.equal(round.rows[0].wins,1);
  assert.equal(round.rows[1].losses,1);
}
test('5.0 迁移支持 4.0 工作台、4.1 内嵌档案，同时过滤草稿与未授权文字',()=>{
  assert.deepEqual(extract(journal.keys.book,journal.fresh()),[]);
  const doc40=work40();
  const [old]=extract(journal.keys.work,doc40);
  checkRound(old);
  const doc=work41();
  doc.imports.work=doc40;
  doc.draft=journal.freeze(derive(),'v41-legacy-unfinished');
  const copy=structuredClone(doc);
  const result=extract(journal.keys.book,doc);
  assert.equal(result.length,2);
  assert.deepEqual(result[0],old);
  checkRound(result[1]);
  assert.deepEqual(doc,copy);
  assert.equal(result[1].id,'v41-legacy-test');
  result[1].transfers[0].box.x=.02;
  assert.deepEqual(doc,copy);
});
test('5.0 迁移拒绝工作台篡改、未知来源、其他项目、图评同名工作台',()=>{
  assert.throws(()=>extract('fake',journal.fresh()));
  const book=work41(),work=work40();
  assert.throws(()=>extract(journal.keys.work,{...work,projectId:pid+'x'}));
  assert.throws(()=>extract(journal.keys.book,{...book,extra:'伪字段'}));
  work.history[0].ranking.reverse();
  assert.throws(()=>extract(journal.keys.work,work));
  book.history[0].seal='xyz';
  assert.throws(()=>extract(journal.keys.book,book));
  const draft=journal.freeze(derive(),'v41-image-claimed');
  assert.throws(()=>extract(journal.keys.book,{...journal.fresh(),draft}),/图评/);
});
test('显式导入重建可查看的方案，保留评审前的预测并剔除未授权文本',()=>{
  const {importLegacy,archives}=require('../src/v5/legacy');
  const {normalize}=require('../src/v5/review');
  assert.deepEqual(archives(),[]);
  const packet=work41();
  packet.imports.work=work40();
  packet.draft=journal.freeze(derive(),'v41-test-unfinished');
  assert.equal(keyFor(packet),journal.keys.book);
  assert.equal(keyFor(packet.imports.work),journal.keys.work);
  assert.throws(()=>keyFor({schema:'other'}));
  assert.ok(keys.includes(journal.keys.book));
  const out=importLegacy(packet);
  assert.equal(out.skippedDraft,true);
  assert.equal(out.batches.length,2);
  assert.equal(out.votes.length,2);
  assert.deepEqual(out.votes[1].forecast,journal.replay(packet.history[0],true).forecast);
  assert.ok(!JSON.stringify(out).includes(synthetic));
  for(const [i,b] of out.batches.entries()){
    const v=out.votes[i];
    assert.equal(v.id,b.id);
    assert.equal(v.rows.length,b.cards.length);
    assert.equal(v.review.ratings[b.cards[0].id].marks.length,1);
    assert.deepEqual(v.review.ratings[b.cards[0].id].marks[0].box,box);
    const resubmitted=normalize(b,v.review);
    assert.equal(resubmitted.rows.length,v.rows.length);
    assert.deepEqual(resubmitted.transfers[0].box,box);
    v.review.ratings[b.cards[0].id].marks[0].box.w=1.5;
    assert.throws(()=>normalize(b,v.review));
  }
});
