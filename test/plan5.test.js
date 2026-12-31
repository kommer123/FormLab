'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {plan,summary}=require('../src/v5/plan');
const {project,layers,prior}=require('../src/v4/core');
const {adapt}=require('../src/v41/bridge');
const {derive}=require('../src/v41/derive');
const {collect,fresh}=require('../src/v41/journal');

const input={brief:'稳重又轻盈的园区维护舱，给十款不同的整机外观，暂不生图'};
const seed=plan(input);
const [first,second]=seed.cards;
const zone=first.profiles[0].zone;
function fixture(id='synthetic-round',effect='shallower',approve=true){
 const cards=[first,second];
 const a=first.id,b=second.id;
 const result=adapt({id,cards,projectId:project.id,intent:'open-review'},{
   schema:'formlab.review.4',id,phase:3,order:[a,b],ratings:{
     [a]:{concept:5,form:5,star:true,local:{
       section:{zone,intent:'change',text:'合成评价甲',transfer:approve,effect},
       pose:{zone,intent:'avoid',text:'未获准的点评',transfer:false}}},
     [b]:{concept:2,form:1,notes:'只留在档案中的文字'}
   },winner:a,pairs:[{left:a,right:b,choice:'left'}]
 });
 result.rows.forEach((x,i)=>x.goal=cards[i].goal);
 return result;
}

test('5.0 按中文需求解析数量、感受、文字和图像阶段，评审入口不干扰造型目标',()=>{
 for(const [brief,count,images] of [
  ['给我１０款新设计，分别配一张概念图',10,true],
  ['先提三个方向，等我确认再生图',3,false],
  ['两套造型，出图',2,true],
  ['四个设计方案，每一款都用不同的造型',4,false],
  ['生成6张图，给我评审入口',6,true],
  ['结合早期第3款提出一版，暂不生成概念图',1,false],
  ['3.1 的结果基础上给五款，暂不渲染',5,false],
  ['提出两个创意，给盲评入口，先不要生图',2,false]
 ]){
   const p=plan({brief});
   assert.equal(p.count,count,brief);
   assert.equal(p.images,images,brief);
   assert.equal(p.primary,'stable');
 }
 const auto=plan({brief:'轻盈搭配亲和，优先保证好打理，给我2款'});
 assert.equal(auto.primary,'care');
 assert.equal(auto.secondary,'light');
 const manual=plan({brief:'轻盈又简洁。只要文字，先不要生图',images:true,primary:'order',secondary:'open'});
 assert.equal(manual.primary,'order');
 assert.equal(manual.secondary,'open');
 assert.equal(manual.images,false);
 assert.equal(plan({brief:'字'.repeat(800)}).brief.length,800);
 for(const bad of [{brief:''},{brief:'冈'.repeat(801)},{brief:'要12款'},{brief:'做十一款'},
    {...input,count:0},{...input,count:3.2},{...input,primary:'x'},
    {...input,primary:'order',secondary:'order'},{...input,limits:{base:-2}},{...input,memory:1}]){
   assert.throws(()=>plan(bad));
 }
});

test('5.0 十款覆盖八种支撑组合，六层整机推导和截面保持原约束',()=>{
 assert.deepEqual(seed,plan(input));
 assert.equal(seed.count,10);
 assert.equal(new Set(seed.cards.map(c=>c.id)).size,10);
 assert.equal(new Set(seed.cards.slice(0,8).map(c=>c.family)).size,8);
 for(const c of seed.cards){
   for(const line of project.keep)assert.ok(c.prompt.includes(line));
   for(const [key,label] of Object.entries(layers)){
     assert.ok(c.prompt.includes(c[key]));
     assert.ok(c.prompt.includes(label));
   }
   for(const p of c.profiles){
     assert.equal(p.peak,null);
     assert.ok(p.stations.every(s=>s.mm===null));
   }
 }
 const limited=plan({...input,limits:{base:0,canopy:0,side:0,entry:12,control:6}});
 assert.ok(limited.count<10);
 assert.ok(limited.warnings.length);
 for(const c of limited.cards)for(const p of c.profiles){
   assert.ok(['entry','control'].includes(p.zone));
   assert.ok(p.peak<=limited.limits[p.zone]);
 }
 const none=plan({...input,limits:{base:0,canopy:0,side:0,entry:0,control:0}});
 assert.equal(none.count,0);
 assert.ok(none.skipped.length);
});

test('5.0 历史局部评分与整机评审分开，一轮只计算一次，未提交或异项目数据拒绝',()=>{
 const round=fixture();
 const stats=summary([round,round]);
 assert.deepEqual([stats.rounds,stats.rows,stats.transfers,stats.pairs,stats.stars,stats.firsts],[1,2,1,1,1,1]);
 assert.equal(stats.meanForm,3);
 assert.equal(stats.meanConcept,3.5);
 assert.equal(stats.legacy.ratings,prior.seeds.length);
 assert.equal(stats.legacy.marks,prior.marks.length);
 assert.throws(()=>summary([{...round,draft:true}]));
 assert.throws(()=>summary([{...round,phase:2}]));
 assert.throws(()=>summary([{...round,projectId:'different'}]));
 assert.throws(()=>summary([[round]]));
 const rounds=collect(fresh()).rounds;
 const live=plan(input,rounds);
 assert.equal(live.summary.rows,rounds.flatMap(r=>r.rows).length);
 if(prior.marks.length)assert.ok(live.cards.some(c=>c.evidence.rules.length>0));
});

test('5.0 首选与配对更新评分，获准修改只影响相同形态和部位，原始反馈保持不变',()=>{
 const r=fixture(),saved=structuredClone(r);
 const after=plan(input,[r]),focused=after.cards.find(c=>c.id===first.id);
 assert.ok(focused);
 assert.ok(focused.adjustment>0);
 assert.ok(focused.prompt.includes('合成评价甲'));
 assert.ok(focused.personal.pairAdjustment>0&&focused.personal.selectionAdjustment>0);
 assert.ok(focused.profiles[0].before);
 assert.equal(focused.profiles[0].zone,zone);
 assert.ok(!JSON.stringify(after).includes('未获准的点评'));
 assert.ok(!JSON.stringify(after).includes('只留在档案中的文字'));
 for(const c of after.cards.filter(c=>c.family!==first.family||!c.zones.includes(zone))){
   assert.ok(!c.prompt.includes('合成评价甲'));
   assert.ok(!c.profiles.some(p=>p.before));
 }
 assert.deepEqual(r,saved);
 assert.deepEqual(plan(input,[r,r]),after);
 assert.ok(!JSON.stringify(plan(input,[fixture('x','deeper',false)])).includes('合成评价甲'));
 const reselect=plan(input,[fixture('reroute','rethink')]);
 assert.ok(!reselect.cards.some(c=>c.id===first.id));
 assert.ok(reselect.skipped.some(c=>c.id===first.id));
});

test('5.0 局部标注保留同轮多个位置，下一轮的新动作只相对原始截面计算',()=>{
 const r=fixture('prior');
 const t=fixture('recent','deeper');
 t.transfers[0].text='合成评价乙';
 t.transfers[0].point=[.25,.40];
 t.transfers.unshift({...t.transfers[0],text:'合成评价丙',point:[.30,.50]});
 const one=plan(input,[r,t]).cards.find(c=>c.id===first.id);
 const two=plan(input,[t]).cards.find(c=>c.id===first.id);
 assert.deepEqual(one.profiles,two.profiles);
 assert.equal(one.notes.length,2);
 assert.equal(one.notes.filter(m=>m.effective).length,1);
 assert.ok(['合成评价乙','合成评价丙','25%','30%'].every(word=>one.prompt.includes(word)));
 assert.ok(!one.prompt.includes('合成评价甲'));
});

test('5.0 近期出现的方案改变探索顺序，不改变个人分，关闭记忆不会泄漏个人意见',()=>{
 const priorRound=fixture();
 const req={brief:'三款，稳重而轻盈'};
 const a=plan(req,[priorRound]);
 const b=plan(req,[priorRound],[a]);
 assert.notDeepEqual(b.cards.map(c=>c.id),a.cards.map(c=>c.id));
 assert.deepEqual(a.ranking,b.ranking);
 const neutral=plan({brief:'不参考前面的评价，给三款'},[priorRound],[a,b]);
 assert.equal(neutral.memory,false);
 assert.equal(neutral.summary.rows,0);
 assert.equal(neutral.summary.legacy.marks,0);
 assert.equal(neutral.summary.legacy.ratings,0);
 assert.ok(neutral.cards.every(c=>!c.notes.length&&!c.evidence.seeds.length&&!c.evidence.rules.length&&!c.repeatPenalty));
 assert.equal(neutral.cards[0].id,derive().ranked[0].id);
 assert.ok(!JSON.stringify(neutral).includes('合成评价甲'));
});
