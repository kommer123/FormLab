'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {generate,compare}=require('../src/v4/geometry');
const product={
  name:'园区保养舱', parts:{entry:'立柱',control:'操作区',base:'护片',canopy:'雨篷',side:'侧框'},
  fixed:{bodyWidth:3600,bodyDepth:5500,totalHeight:4300,doorWidth:2600,doorHeight:3300,
    sidePanelHeight:850,sidePanelWidth:1250,canopyProjection:950,roofSlopeDeg:7},
  keep:['外饰不可伸进通道。']
};
const tasks=['scale','weight','clean','motion','calm'];
const byId=(cards,id)=>cards.find(c=>c.id===id);
const batch=(intent='scale',limits={})=>generate({product,intent,limits});

test('4.0 五种意图的整机方案均有可区分的关系、六层形态与反例',()=>{
  for(const task of tasks) {
    const cards=batch(task);
    assert.equal(cards.length,8);
    assert.equal(new Set(cards.map(c=>c.id)).size,cards.length);
    assert.equal(new Set(cards.map(c=>c.signature.group)).size>=5,true);
    for(const item of cards){
      for(const key of ['principle','pose','mass','proportion','section','surface','detail','test','tradeoff','opposite']){
        assert.equal(typeof item[key],'string');
        assert.ok(item[key].length>=10,key);
        assert.doesNotMatch(item[key],/undefined|NaN|Infinity/);
      }
      assert.deepEqual(item.blocked,[]);
      assert.equal(item.pending.length,item.profiles.length);
      assert.ok(item.zones.length>=2);
      assert.equal(new Set(item.zones).size,item.zones.length);
      assert.deepEqual(item.profiles.map(p=>p.zone),item.zones);
      for(const p of item.profiles){
        assert.equal(p.depth,null);
        assert.equal(p.part,product.parts[p.zone]);
        assert.equal(p.peak,null);
        assert.ok(p.stations.every(s=>s.mm===null));
      }
      for(const other of cards) {
        const {distance,changes}=compare(item,other);
        assert.equal(compare(other,item).distance,distance);
        assert.ok(distance>=0&&distance<=1);
        if (item===other){assert.equal(distance,0);assert.equal(changes.length,0)}
        else {assert.ok(distance>0);assert.ok(changes.length>=2)}
      }
    }
  }
});

test('4.0 结构差异与标题无关，互斥的檐柱关系会出现在对照中',()=>{
  const list=batch(),span=byId(list,'span'),mouth=byId(list,'mouth');
  assert.equal(compare(span,{...span,title:'重命名',id:'other',detail:'换色'}).distance,0);
  assert.equal(compare(span,mouth).changes.some(x=>x.label==='檐与柱'&&x.left==='檐柱分开'&&x.right==='檐柱相接'),true);
  const isolated={...mouth,signature:{...mouth.signature,junction:span.signature.junction}};
  assert.equal(compare(isolated,mouth).distance,.12);
  assert.throws(()=>compare(span,{}));
});

test('4.0 余量逐区限制，必需退深为零即阻断，可选区允许平面回退',()=>{
  const zero=Object.fromEntries(Object.keys(product.parts).map(k=>[k,0]));
  assert.ok(batch('scale',zero).every(item=>item.blocked.length>0));
  const noControl=batch('scale',{control:0});
  assert.ok(byId(noControl,'nest').blocked.length>0);
  assert.ok(byId(noControl,'span').blocked.length===0);
  assert.ok(!byId(noControl,'span').zones.includes('control'));
  const known={base:11.75,side:9,entry:5.65,control:3,canopy:2.5};
  for(const task of tasks) for(const item of batch(task,known)){
    assert.equal(item.pending.length,0);
    assert.equal(item.blocked.length,0);
    for(const p of item.profiles){
      assert.deepEqual(p.stations.map(s=>s.u),[0,.25,.5,.75,1]);
      for(const sample of p.stations) {
        assert.ok(sample.ratio>=0&&sample.ratio<=1);
        assert.ok(sample.mm>=0&&sample.mm<=known[p.zone]);
        assert.ok(Math.abs(sample.mm-known[p.zone]*sample.ratio)<.00101);
      }
      assert.equal(p.peak,Math.max(...p.stations.map(x=>x.mm)));
    }
  }
  const mixed=byId(batch('scale',{control:12}),'nest');
  assert.equal(mixed.pending.length,1);
  assert.match(mixed.pending[0],/立柱/);
  assert.match(mixed.section,/9\.6 mm/);
});

test('4.0 更换意图会实际重组局部截面，换固定包络只改变相关的比例',()=>{
  const old=structuredClone(product);
  const a=byId(batch('scale'),'span'),b=byId(batch('clean'),'span');
  assert.equal(a.zones.at(-1),'control');
  assert.equal(b.zones.at(-1),'base');
  assert.notDeepEqual(a.profiles.at(-1).stations,b.profiles.at(-1).stations);
  const c=byId(batch('weight'),'span');
  assert.notDeepEqual(a.profiles[0].stations,c.profiles[0].stations);
  const changed=generate({product:{...product,fixed:{...product.fixed,doorWidth:2700}},intent:'scale'});
  assert.match(byId(changed,'nest').proportion,/75%/);
  assert.match(byId(changed,'nest').proportion,/900 mm/);
  assert.equal(byId(changed,'span').proportion,a.proportion);
  assert.deepEqual(old,product);
});

test('4.0 不可用尺寸和拼错的部位不能被误当作无限制，空檐不允许悬挑改法',()=>{
  for(const invalid of [-1, Infinity,NaN,'0',false,[]])assert.throws(()=>batch('clean',{entry:invalid}));
  assert.throws(()=>batch('clean',{enrty:5}));
  assert.throws(()=>batch('bad-intent'));
  assert.throws(()=>generate({product:{...product,fixed:{...product.fixed,doorHeight:5000}},intent:'scale'}));
  const cards=generate({product:{...product,fixed:{...product.fixed,canopyProjection:0}},intent:'calm'});
  assert.ok(byId(cards,'span').blocked.length);
  assert.equal(byId(cards,'nest').blocked.length,0);
});

test('4.0 浏览器封装不需要 Node 内置对象',()=>{
  const sandbox={module:{}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/v4/geometry'),'utf8'),sandbox);
  const actual=sandbox.module.exports.generate({product,intent:'clean'});
  assert.deepEqual(JSON.parse(JSON.stringify(actual)),batch('clean'));
});

test('4.0 遍历五部位 32 种许可组合，禁用部位不会混入可用方案',()=>{
  const zones=Object.keys(product.parts);
  for(let mask=0;mask<2**zones.length;mask++){
    const limits=Object.fromEntries(zones.map((zone,index)=>[zone,mask&(1<<index)?0:20]));
    for(const intent of tasks)for(const card of batch(intent,limits)){
      const expectedBlocked=card.zones.slice(0,2).some(zone=>limits[zone]===0);
      assert.equal(card.blocked.length>0,expectedBlocked);
      if(!expectedBlocked)assert.ok(card.profiles.every(p=>p.depth>0&&p.peak>0&&p.peak<=p.depth));
    }
  }
});
