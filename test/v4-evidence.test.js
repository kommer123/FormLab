'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const {cases, papers, transfer} = require('../src/v4/evidence');

const intents = ['scale','weight','clean','motion','calm'];
const shapes = {
  nest:['control','entry'], span:['canopy','entry'], mouth:['entry','canopy'],
  rail:['base','entry'], pair:['entry','canopy'], fold:['entry','side'],
  float:['base','side'], panel:['side','control']
};

test('4.0 每项借鉴能区分原始记录、应用条件和例外，并查到出处', () => {
  assert.ok(cases.length >= 9);
  assert.deepEqual(papers.map(p => p.id), Array.from({length:15},(_,i)=>'P'+(i+1)));
  for (const [items,keys] of [[cases,['id','title','url','source','fact','rule','exception']],
    [papers,['id','title','url','lesson']]]) {
    assert.equal(new Set(items.map(c=>c.id)).size,items.length);
    for (const c of items) {
      for (const key of keys) assert.ok(typeof c[key]==='string' && c[key].trim());
      assert.equal(new URL(c.url).protocol,'https:');
    }
  }
});

test('4.0 更换感知目标或停用参考能重选规则，全部停用不补假案例', () => {
  const used = new Set();
  for (const [id,zones] of Object.entries(shapes)) {
    const card={id,zones,signature:{}};
    const top=new Set();
    for (const intent of intents) {
      const first=transfer(card,intent);
      assert.ok(first);
      top.add(first.caseId);
      const second=transfer(card,intent,[first.caseId]);
      assert.ok(second && second.caseId!==first.caseId);
      for (const item of [first,second]) {
        assert.ok(cases.some(c=>c.id===item.caseId));
        assert.ok(item.apply.length>10 && item.avoid.length>10 && item.paperIds.length>0);
        assert.ok(item.paperIds.every(p=>papers.some(r=>r.id===p)));
        used.add(item.caseId);
      }
      assert.equal(transfer(card,intent,cases.map(c=>c.id)),null);
    }
    assert.ok(top.size>=2, id+' 没有根据设计意图挑选方法');
  }
  assert.equal(used.size,cases.length);
});

test('4.0 拒绝错位、已失效或被结构条件阻止的借鉴', () => {
  const card={id:'span',zones:shapes.span,signature:{group:'上下叠合',junction:'檐柱分开'}};
  assert.ok(transfer(card,'weight'));
  assert.equal(transfer({...card,signature:{junction:'檐柱相接'}},'weight'),null);
  assert.equal(transfer({...card,signature:{group:'内外嵌套'}},'weight'),null);
  assert.equal(transfer({...card,zones:['canopy']},'weight'),null);
  assert.equal(transfer({...card,blocked:['外饰无余量']},'weight'),null);
  assert.equal(transfer({...card,id:'constructor'},'weight'),null);
  assert.equal(transfer(card,'toString'),null);
  assert.equal(transfer(null,'scale'),null);
});

test('4.0 迁移模块打包后不需要网络和 Node 内置库', () => {
  const context={module:{exports:{}}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/v4/evidence'),'utf8'), context);
  const card={id:'panel',zones:shapes.panel,signature:{}};
  const call=()=>context.module.exports.transfer(card,'scale');
  const first=call();
  first.paperIds.splice(0);
  assert.equal(JSON.stringify(call()),JSON.stringify(transfer(card,'scale')));
});

test('4.0 实际截面推导能接上条件迁移，替换案例后仍有可追查的研究', () => {
  const {generate}=require('../src/v4/geometry');
  const product={name:'虚构维护舱',fixed:{bodyWidth:3200,bodyDepth:4600,totalHeight:3800,
    doorWidth:2000,doorHeight:2500,canopyProjection:700,roofSlopeDeg:15,
    sidePanelWidth:1800,sidePanelHeight:700}};
  const read=new Set();
  for (const intent of intents) {
    for (const card of generate({product,intent})) {
      const link=transfer(card,intent);
      assert.ok(link, card.id+' '+intent);
      const alternative=transfer(card,intent,[link.caseId]);
      assert.ok(alternative && alternative.apply!==link.apply);
      for(const p of [...link.paperIds,...alternative.paperIds])read.add(p);
    }
    for (const card of generate({product,intent,limits:{entry:0,side:0}})) {
      assert.equal(transfer(card,intent),null);
    }
  }
  assert.deepEqual(read,new Set(papers.map(x=>x.id)));
});
