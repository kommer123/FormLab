'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {buildGraph,learn,validateGraph,convertMark} = require('../src/v32/memory');

const rules=[{key:'fixture-a'},{key:'fixture-b'}];

function fixture() {
  const cards = ['T01','T02'].map(id=>({
    id,premise:'使用情境',claim:'假设',principle:'原则',section:'收边截面',detail:'局部接合',
    trace:{family:'固定边界',zones:['side','base'],evidence:['fixture-a','fixture-b'],variants:['折边收口','内藏搭接']}
  }));
  const rating={concept:5,form:1,notes:'概念保留，造型重做',local:{
    section:{intent:'keep',text:'保留收边',zone:'side',transfer:true},
    detail:{intent:'avoid',text:'避免重复装饰',transfer:true},
    mass:{intent:'change',text:'重新整理体块',transfer:false}
  }};
  const round={id:'本轮',done:true,winner:'none',ratings:{T01:rating},pairs:[{left:'T01',right:'T02',choice:'neither'}]};
  return {cards,rating,round};
}

test('3.2 仅转换原始未旋转矩形',()=>{
  const m={x:0.5,y:0.5,w:0.5,h:0.25,precision:'original'};
  assert.deepEqual(convertMark(m),{x:25,y:37.5,width:50,height:25,rotation:0});
  for (const bad of [{rotation:1},{image_rotation:90},{precision:'approximate'},{x:0},{y:2},{w:0},{h:NaN}]) {
    assert.equal(convertMark({...m,...bad}),null);
  }
});

test('3.2 概念、造型、渲染评分互不污染，整轮无首选与双案皆弃没有负分',()=>{
  const {cards,rating,round}=fixture();
  Object.assign(rating,{render:2,cmf:4});
  round.ratings.T02={concept:3,novelty:2};
  const result=learn(cards,[round]);
  assert.deepEqual(result.preferences.find(p=>p.axis==='concept'),{axis:'concept',key:'固定边界',score:4,n:2});
  for (const [axis,score] of [['form',1],['cmf',4],['render',2]]) {
    assert.deepEqual(result.preferences.filter(p=>p.axis===axis),['side','base'].map(key=>({axis,key,score,n:1})));
  }
  assert.equal(result.preferences.some(p=>p.axis==='express'),false);
  assert.equal(result.pairs[0].choice,'neither');
  assert.equal(result.selections[0].winner,'none');
  round.ratings={};
  assert.deepEqual(learn(cards,[round]).preferences,[]);
});

test('3.2 可保留落选方案的局部，禁止或修改意见不会变成正例。重复导入、修订与撤销安全',()=>{
  const {cards,round}=fixture();
  const original=learn(cards,[round]);
  assert.deepEqual(original,learn(cards,[round,round]));
  assert.deepEqual(original.transfers.map(t=>[t.intent,t.field,t.zones]),[
    ['keep','section',['side']],['avoid','detail',['side','base']]
  ]);
  const changed={...round,ratings:{T01:{concept:1}}};
  assert.deepEqual(learn(cards,[round,changed]),learn(cards,[changed]));
  assert.deepEqual(learn(cards,[round,{id:round.id,done:false}]),learn(cards,[]));
  assert.deepEqual(buildGraph(cards,rules,[round,{id:round.id,done:false}]),buildGraph(cards,rules));
  assert.throws(()=>learn(cards,[{...round,ratings:{T01:{concept:0}}}]));
  assert.throws(()=>learn(cards,[{...round,winner:'unknown'}]));
  assert.throws(()=>learn(cards,[{...round,pairs:[{left:'T02',right:'T02',choice:'tie'}]}]));
});

test('3.2 版本快照不可变，不凭偏好或相似性推定继承关系，显式来源可追溯',()=>{
  const {cards,rating,round}=fixture();
  const graph=buildGraph(cards,rules,[round]);
  assert.equal(validateGraph(graph),true);
  assert.equal(graph.edges.some(e=>e.type==='inherits'||e.type==='derivedFrom'),false);
  const v=graph.nodes.find(n=>n.id==='version:T01');
  assert.throws(()=>{v.data.trace.zones.push('canopy')});
  rating.notes='新备注';
  cards[0].trace.zones.push('entry');
  assert.equal(graph.nodes.find(n=>n.type==='review').data.notes,'概念保留，造型重做');
  assert.deepEqual(v.data.trace.zones,['side','base']);
  cards[1].trace.inherits=[{id:'T01',field:'section'}];
  assert.ok(buildGraph(cards,rules,[round]).edges.some(e=>e.type==='inherits'&&e.field==='section'));
  cards[0].trace.parentIds=['T02'];
  assert.throws(()=>buildGraph(cards,rules),/循环/);
  cards[0].trace.parentIds=['BAD'];
  assert.throws(()=>buildGraph(cards,rules),/不存在/);
});

test('3.2 离线页面可以独立装载，不依赖网络或 Node API',()=>{
  const {cards,round}=fixture();
  const sandbox={module:{exports:{}}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/v32/memory'),'utf8'),sandbox);
  assert.equal(JSON.stringify(sandbox.module.exports.learn(cards,[round])),JSON.stringify(learn(cards,[round])));
});
