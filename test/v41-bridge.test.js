'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const core=require('../src/v4/core');
const {named,work,adapt}=require('../src/v41/bridge');
const copy=value=>JSON.parse(JSON.stringify(value));
const projectId='test-bay';
const privateNote='测试材料，仅限当前记录';
const approved='测试材料，允许下一轮参考';
const mark=(zone,transfer)=>({zone,transfer,intent:'change',text:transfer?approved:privateNote});
function rating(batch){
  const order=batch.cards.map(c=>c.id);
  const ratings=Object.fromEntries(order.map((k,i)=>[k,{concept:i%5+1,form:5-i%5,star:i===1,notes:privateNote}]));
  ratings[order[0]].local={detail:mark(batch.cards[0].zones[0],false),section:mark(batch.cards[0].zones[0],true)};
  const pairs=['left','right','tie','unsure','neither'].slice(0,order.length-1)
    .map((choice,i)=>({choice,left:order[0],right:order[i+1],note:privateNote}));
  return {schema:'formlab.review.4',id:batch.id,phase:3,order,ratings,pairs,winner:'none'};
}
function fixture(){
  const cards=Array.from({length:10},(_,i)=>({id:'sample'+i,name:'测试卡 '+i,zones:['entry','side'],
    cfg:['motion','driver','pair','nest'],section:'测试截面',traits:['feet','split']}));
  const batch={id:'toy-batch',projectId,intent:'open-test',mode:'open',cards};
  const definition={batch,keep:['测试舱体边界']};
  const review=rating(batch);
  const packet={schema:'formlab.station.text.4',projectId,mode:'open',study:batch.id,review};
  const full={...copy(packet),batch:copy(batch),keep:copy(definition.keep)};
  for(const c of full.batch.cards)delete c.traits;
  full.summary={concept:3,form:3,count:10,groups:0,grouped:0,collapsed:[],preferred:['sample1'],winner:'none',pairs:5,decisive:2};
  full.forNextRound=[{batchId:batch.id,cardId:'sample0',field:'section',zone:'entry',
    intent:'change',text:approved,title:cards[0].name,reference:cards[0].section}];
  return {definition,packet,full};
}

test('明评存档和整份导出独立复核，只有明确胜负和获准的局部文字进入样本',()=>{
  const {definition,packet,full}=fixture();
  const before=copy({definition,packet,full});
  const one=named(packet,definition,projectId);
  assert.deepEqual(one,named(full,definition,projectId));
  assert.deepEqual({definition,packet,full},before);
  assert.equal(one.draft,false);
  const [r]=one.rounds;
  assert.equal(r.rows.length,10);
  assert.equal(r.id,packet.study);
  assert.ok(r.rows.every(x=>!x.first));
  assert.deepEqual(r.rows[0],{id:'sample0',round:r.id,concept:1,form:5,first:false,star:false,
    wins:1,losses:1,view:'driver',intent:'motion',root:'pair',zones:['entry','side'],traits:['feet','split']});
  assert.equal(r.rows[1].losses,1);
  assert.equal(r.rows[1].star,true);
  assert.equal(r.rows[2].wins,1);
  assert.equal(r.rows.slice(3).reduce((n,x)=>n+x.wins+x.losses,0),0);
  assert.deepEqual(r.transfers,[{round:r.id,cardId:'sample0',field:'section',zone:'entry',text:approved,
    effect:'note',intent:'change',root:'pair',traits:['feet','split']}]);
  assert.ok(!JSON.stringify(one).includes(privateNote));
  r.rows[0].traits[0]='fold';
  r.rows[0].zones[0]='control';
  assert.deepEqual(definition,before.definition);
  assert.equal(r.transfers[0].traits[0],'feet');
});

test('明评草稿即使已经打完全部分也不学习，空白草稿不被补写第一印象',()=>{
  const {definition,packet,full}=fixture();
  for(const p of [packet,full]){
    p.review.phase=2;
    delete p.summary; delete p.forNextRound;
    assert.deepEqual(named(p,definition,projectId),{rounds:[],draft:true});
    p.review.ratings={};
    p.review.pairs=[];
    p.review.winner='';
    const before=copy(p);
    assert.deepEqual(named(p,definition,projectId),{rounds:[],draft:true});
    assert.deepEqual(p,before);
  }
});

test('明评拒收跨项目、错批、缺项、越界、重复比较和外来分数或标签',()=>{
  const {definition,packet,full}=fixture();
  assert.throws(()=>named(packet,definition,'other'));
  assert.throws(()=>named(packet,null,projectId));
  for(const alter of [
    p=>p.projectId='other',p=>p.study='other',p=>p.mode='blind',p=>p.schema='old',
    p=>p.review.id='other',p=>p.review.schema='old',p=>p.review.phase=1,
    p=>p.review.order.reverse(),p=>delete p.review.ratings.sample2,
    p=>p.review.ratings.sample3.concept='3',p=>p.review.ratings.sample3.form=0,
    p=>p.review.pairs.push({left:'sample1',right:'sample0',choice:'left'}),
    p=>p.review.ratings.sample0.local.section.zone='control',
    p=>p.review.ratings.sample0.local.section.transfer='yes',
    p=>p.review.ratings.sample0.local.section.effect='unsupported',
    p=>p.review.ratings.sample1.traits=['band'],p=>p.review.ratings.sample1.rank=3,
    p=>p.review.ratings.sample0.local.section.vote=1,
    p=>p.review.pairs[0].weight=1,p=>p.review.winners=['sample1'],
    p=>p.weights={},p=>p.review.ratings['constructor']={},
  ]){
    const changed=copy(packet);alter(changed);
    const before=copy(changed);
    assert.throws(()=>named(changed,definition,projectId));
    assert.deepEqual(changed,before);
  }
  for (const alter of [
    p=>p.batch.projectId='foreign',p=>p.batch.cards.pop(),p=>p.batch.cards[0].traits=['fold'],
    p=>p.batch.cards[0].section='伪造',p=>p.batch.cards[0].cfg[2]='mouth',
    p=>p.summary.form=5,p=>p.forNextRound[0].text='未经授权',p=>p.keep=['错误结构'],
    p=>delete p.summary,p=>delete p.forNextRound,p=>p.batch.cards[0].score=99
  ]) {
    const changed=copy(full);alter(changed);
    assert.throws(()=>named(changed,definition,projectId));
  }
});

test('4.1 同步传递目标、家族、局部修改动作及首选，不能把局部建议变为整案偏好',()=>{
  const {definition,packet}=fixture();
  const batch={...definition.batch,goal:{id:'care'},cards:definition.batch.cards.map(c=>({
    id:c.id,zones:c.zones,root:'rail',intent:'clean',view:'service',family:'foot',traits:['band','wrap']}))};
  delete batch.intent;
  const r=packet.review;
  r.winner='sample2';
  r.ratings.sample0.local.section.effect='shallower';
  const a=adapt(batch,r);
  assert.equal(a.rows.filter(x=>x.first).length,1);
  assert.equal(a.rows[2].first,true);
  assert.ok(a.rows.every(x=>x.goal==='care'&&x.family==='foot'&&x.root==='rail'));
  assert.equal(a.transfers[0].effect,'shallower');
  assert.equal(a.transfers[0].family,'foot');
  assert.ok(!Object.hasOwn(a.rows[0],'effect'));
  assert.throws(()=>adapt(batch,{...r,phase:2}));
});

function archive(pins){
  const history=[];
  for(const pin of pins){
    const batch=core.develop({pin},history,'test-'+pin);
    const r=rating(batch);
    for(const x of Object.values(r.ratings))x.read='测试印象';
    history.push(core.lock(batch,r));
  }
  const draft=core.develop({},history,'unsubmitted');
  const archive=core.serialize(history,{batch:draft,review:core.review.start(draft)},{});
  return copy(archive);
}
test('工作台按原顺序重放，八种构造均可提取，草稿、未授权局部和整体意见完全隔离',()=>{
  const pins=Object.keys(core.forms),data=archive(pins),before=copy(data);
  const result=work(data,core.project.id);
  assert.deepEqual(data,before);
  assert.equal(result.draft,true);
  assert.equal(result.rounds.length,pins.length);
  assert.ok(!JSON.stringify(result).includes(privateNote));
  for(const [i,r] of result.rounds.entries()){
    assert.equal(r.id,data.history[i].review.id);
    const row=r.rows.find(x=>x.id===pins[i]);
    assert.equal(row.root,pins[i]);
    assert.ok(row.traits.length>=2 && row.traits.length<=5);
    assert.equal(row.intent,data.history[i].opts.intent);
    assert.equal(row.view,data.history[i].opts.view);
    assert.equal(r.transfers.length,1);
    assert.equal(r.transfers[0].text,approved);
  }
  assert.deepEqual(work(archive([]),core.project.id),{rounds:[],draft:true});
  assert.deepEqual(work(core.serialize([],null,{}),core.project.id),{rounds:[],draft:false});
});

test('工作台拒收错批、改动排序、额外模型数据和不完整档案，任何一轮失败不产生部分样本',()=>{
  const a=archive(['pair']);
  assert.throws(()=>work(a,'other'));
  for(const alter of [
    p=>p.projectId='other',p=>p.schema='other',p=>p.model={},p=>p.history[0].cards=[],
    p=>p.history[0].review.id='alien',p=>p.history[0].ranking.reverse(),
    p=>p.history[0].checksum='invalid',p=>p.history[0].review.phase=2,
    p=>p.history[0].review.weights={},p=>delete p.history[0].opts,
    p=>p.draft.review.phase=3,p=>p.draft.review.ratings.unknown={},
    p=>p.history.push(p.history[0]),p=>delete p.opts,p=>delete p.draft
  ]) {
    const changed=copy(a);alter(changed);
    const before=copy(changed);
    assert.throws(()=>work(changed,core.project.id));
    assert.deepEqual(changed,before);
  }
});
