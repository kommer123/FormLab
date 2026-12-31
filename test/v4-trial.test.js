'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const trial=require('../src/v4/trial'),core=require('../src/v4/core');
const p=trial.build();
const codes=Object.keys(p.key);
function complete(){
 const s=trial.blank(p);
 for(const code of codes){
  const old=p.key[code].path==='3.2';
  s.ratings[code]={read:'样本 '+code,group:old?'A':'B',concept:old?5:2,form:old?1:4,deepen:old?'no':'yes'};
 }
 return {...s,phase:3,winner:'none'};
}

test('五题同一产品，每题两条局部路径和两条整机路径，前两遍材料无来源标签',()=>{
 assert.deepEqual(trial.build(),p);
 assert.deepEqual(p.keep,core.project.keep);
 assert.equal(p.items.length,5);
 assert.equal(codes.length,20);
 assert.equal(new Set(p.items.flatMap(t=>t.cards.map(c=>c.space))).size,20);
 assert.doesNotMatch(JSON.stringify(p.items),/3\.2|4\.0|trace|probes|solver|旧流程/);
 for(const [index,t] of p.items.entries()){
  const keys=t.cards.map(c=>p.key[c.code]);
  assert.deepEqual(keys.map(x=>x.path).sort(),['3.2','3.2','4.0','4.0']);
  const batch=core.develop({intent:['scale','weight','clean','motion','calm'][index],memory:false});
  assert.equal(new Set(keys.map(x=>x.id)).size,4);
  for(const {code,space,idea,test} of t.cards){
   const ref=p.key[code];
   assert.ok(space.length>30&&idea&&test&&ref.operation&&ref.source);
   if(ref.path==='4.0'){
    const m=batch.cards.find(x=>x.id===ref.id);
    assert.equal(idea,m.principle);
    assert.equal(ref.operation,m.mass+m.section);
   }else assert.match(ref.id,/^T\d+-/);
  }
 }
});
test('盲评必须依次填第一印象、组别、两项独立分、深化、首选',()=>{
 const s=trial.blank(p);
 assert.throws(()=>trial.report(p,s),/锁定/);
 assert.throws(()=>trial.check(p,{...s,phase:2}),/分组/);
 assert.throws(()=>trial.check(p,{...s,id:'other'}),/匹配/);
 assert.throws(()=>trial.check(p,{...s,ratings:{'01':{form:1}}}),/评审字段/);
 const all=complete();
 const second={...all,phase:2,winner:''};
 assert.doesNotThrow(()=>trial.check(p,second));
 assert.throws(()=>trial.report(p,second),/锁定/);
 for(const [key,value] of [['read','  '],['group','E'],['concept',0],['form',6],['deepen','']]){
  const bad=complete();
  bad.ratings['01'][key]=value;
  assert.throws(()=>trial.report(p,bad));
 }
 assert.throws(()=>trial.report(p,{...all,winner:''}),/首选/);
});
test('按来源汇总两项得分、同组、深化和跨组偏好，保留无首选',()=>{
 const s=complete(),r=trial.report(p,s);
 assert.deepEqual(r.paths,[{path:'3.2',count:10,concept:5,form:1,yes:0,same:5},{path:'4.0',count:10,concept:2,form:4,yes:10,same:5}]);
 assert.equal(r.winner,null);
 assert.equal(r.rows.length,5);
 assert.ok(r.rows.every(x=>x.groups.length===2&&x.records.length===4));
 s.ratings['01'].group='D';s.winner='01';
 const next=trial.report(p,s);
 assert.equal(next.paths.find(x=>x.path===p.key['01'].path).same,4);
 assert.deepEqual(next.winner,{code:'01',path:p.key['01'].path});
});
test('独立页面脚本可执行，使用单独存储域且不请求外部资源',()=>{
 const html=trial.page();
 const body=html.split('<script>')[1].split('</script>')[0];
 assert.doesNotThrow(()=>new Function(body));
 assert.match(body,/formlab\.trial\.4\./);
 assert.match(body,/本轮重建/);
 assert.doesNotMatch(html,/<script src|<link |fetch\(/);
});
