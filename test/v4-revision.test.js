'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const core=require('../src/v4/core');
const options={limits:{entry:5,control:12}};
function fixture(effect='shallower',transfer=true){
 const batch=core.develop(options,[],'base-test'),v=core.review.start(batch);
 v.phase=3;v.winner='none';
 for(const c of batch.cards)v.ratings[c.id]={read:'测试',form:3,concept:3};
 v.ratings.nest.local={section:{zone:'control',intent:'change',text:'测试用标记',transfer,effect,
   box:{view:'side',door:.5,x:.11,y:.2,w:.2,h:.3}}};
 return core.lock(batch,v);
}
test('已授权截面调整只改对应组合与部位，图上框选跨备份保留',()=>{
 const item=fixture(),original=item.batch.cards[0],saved=core.serialize([item],null,options);
 const result=core.restore(JSON.parse(JSON.stringify(saved)));
 const b=core.develop(options,result.history),c=b.cards.find(x=>x.id==='nest');
 assert.equal(c.feedback[0].box.x,.11);
 assert.equal(c.profiles[0].peak,7.2);
 assert.equal(c.profiles[0].before[2].ratio,original.profiles[0].stations[2].ratio);
 assert.deepEqual(c.profiles[1],original.profiles[1]);
 assert.match(c.section,/7\.2 mm/);
 assert.match(core.prompt(b,c),/减浅四分之一/);
 assert.ok(b.cards.filter(x=>x.id!=='nest').every(c=>!c.steps.length));
 assert.deepEqual(core.develop(options,[fixture('deeper',false)]).cards[0].profiles,original.profiles);
 const stronger=core.develop(options,[fixture('deeper')]).cards[0];
 assert.equal(stronger.profiles[0].peak,12);
 assert.equal(core.develop(options,[fixture('deeper'),fixture('shallower')]).cards[0].profiles[0].peak,7.2);
});
test('整机重选会降低该关系优先级，可通过手动置顶做对照，历史不会覆盖净空',()=>{
 const item=fixture('rethink');
 assert.notEqual(core.develop(options,[item]).cards[0].id,'nest');
 assert.equal(core.develop({...options,pin:'nest'},[item]).cards[0].id,'nest');
 assert.equal(core.develop({...options,memory:false},[item]).cards[0].id,'nest');
 assert.ok(!core.develop({pin:'nest',limits:{control:0}},[item]).cards.some(c=>c.id==='nest'));
});
test('超出图片的框与无效修改指令被拒绝',()=>{
 const {batch,review}=fixture(),saved=review.ratings.nest.local.section;
 for(const change of [{effect:'stretch'},{box:{...saved.box,x:.9}},{box:{...saved.box,w:-.1}},{intent:'keep'}]){
  const v=structuredClone(review);Object.assign(v.ratings.nest.local.section,change);
  assert.throws(()=>core.lock(batch,v));
 }
});
