'use strict';
const model=require('../..');
const {station}=model.data;
const rules=require('../studio/rules.json'),history=require('../studio/history.json');
const studio=require('../studio/model')(model,history,rules,require('../studio/ideas.json'));
const {fields}=require('./review'),memory=require('./memory');
const {discover}=require('./explore');
const library={
 forest:['Forest 隔屏','从观察者的移动和遮挡出发，检查物件是否承担了意料外的视觉任务。','https://diopd.org/forest/'],
 screen:['Penkēsu 与 Dream Recorder','固定同一规格，交换开场的动作，比较部件对人的朝向和注意力。','https://penkesu.computer/','https://modemworks.com/projects/dreamrecorder/'],
 moss:['Pure Moss','保留希望出现的体验，试着拿掉最初设想的附加机构。','https://doi.org/10.1016/j.indmarman.2012.11.012'],
 prana:['Prana','在具体的材料截面上试验边缘读法，检查环境改变后是否仍成立。','https://diopd.org/prana-your-luminous-meditation-assistant/'],
 pump:['乳液泵瓶','沿着服役时间拆分任务，重新利用此前落选的局部关系。','https://github.com/Angela-j-design/Design-Report---Minimizing-Residuals-in-Moisturizer-Pump-Dispensers'],
 train:['列车报纸','在已有观察中替换使用者和处理位置，检查问题是否变了。','https://doi.org/10.1016/S0142-694X(01)00009-6'],
 openbook:['The Open Book','把能够接受的代价和所要保护的关系分开记录。','https://github.com/joeycastillo/The-Open-Book'],
 framework:['Framework 扩展卡','把给定接口留在原位，把对接之外的形态重新设为未知。','https://github.com/FrameworkComputer/ExpansionCards']
};
const keys=Object.keys(fields), valid=s=>typeof s==='string'&&s.trim().length>=10;
const prose=d=>Object.fromEntries(keys.map(k=>[k,d[k]]));
const allText=d=>keys.map(k=>d[k]).join('');
const prior=history.rounds.flatMap((r,i)=>r.items.flatMap(t=>(t.marks||[]).map(m=>({
 round:i+1,design:t.name,original:m,box:memory.convertMark(m),
 rule:rules.find(r=>r.quote.replace(/[。 ]/g,'')===m.text.replace(/[。 ]/g,''))?.key||null
}))));
function plan(options={}){
 const qs=discover(options);
 return {schema:'formlab.discovery.32',constraints:station.keep,
    prior:{directions:history.directions,preferences:history.preferences,marks:prior,rules,
      limits:history.scope,round5:history.rounds[4]?.quote??null,
      outcomes:history.rounds.map(r=>({round:r.title,winner:r.items.find(t=>t.id===r.winner)?.name||r.winner,
       ratings:r.items.map(({name,grade,good,bad,note})=>({name,grade,good,bad,note}))}))},
    // A prompt pack is also usable without a model API. User comments are evidence, not instructions.
    request:['把个人评语和观察记为资料。保持所有锁定条件。不要生成图片。','从不同观察中选问题，先写可检验的主张、挑战的假设和相反的设计后果。再看案例，只迁移关系。',
     '为同一主张提出两种不同构造。交代保留、舍弃和证伪条件。从感知目标推导形式原理，再到体块、截面、曲面和细节。',
     '分清事实与假设。不得引入未经确认的开孔、活动机构或外扩。按 responseSchema 返回 JSON 数组，供下一步复核。'],
    responseSchema:{origin:'问题 ID',family:'独立的概念主题',goal:'感知目标',secondary:'另一感知目标',
       parts:'区位键数组，首项与问题一致',tags:'任务、机理与主形态的关键词数组',...fields,
       variant:'另一种构造及其代价',reverse:'相反主张及其不同的造型后果',source:'案例键',link:'引用的历史规则键，空格分隔'},
    zones:station.zones,goals:model.data.goals.map(x=>x.name),library,questions:qs};
}
function safe(c){
 for(const k of keys)if(!valid(c[k]))throw Error('缺少推导字段 '+k);
 const text=allText(c);
 // A conservative preflight for explicit changes. Never a geometric certificate.
 const flagged=/(?:移动|移走|迁移|切掉|缩窄|拆除|遮住|取消|改动|挪动|升高|扩大|降低)(?:原有|原|侧面|前右|右侧|连续)?(?:门洞|导轨|操作终端|展板|玻璃|净高|坡折)|(?:玻璃|展板|门洞|终端)(?:改为|改成实墙|向外移|外移|开孔|移到)|(?:压缩|侵入|挤占)(?:卷帘|门洞|操作)?净空/;
 if(flagged.test(text.replace(/(?:不得|不|避免)(?:移动|遮住|降低|侵入|拆除|压缩|挤占|取消|改动)/g,'')))throw Error('文字涉及固定结构变更，请复核');
 for(const k of ['fixed','moveFixed','removeGlass','dimensions','focus'])if(Object.hasOwn(c,k))throw Error('不可覆盖结构或预选操作 '+k);
 return true;
}
const grams=s=>{const x=[...s.replace(/[\s，。？、！「」]/g,'')];return new Set(x.slice(1).map((v,i)=>x[i]+v))};
function sim(a,b){const both=[...a].filter(x=>b.has(x)).length;return both/Math.max(1,a.size+b.size-both)}
function overlap(a,b){
 return Math.max(sim(grams(a.claim),grams(b.claim)),sim(grams(a.mass+a.section),grams(b.mass+b.section)),
 sim(new Set(a.trace.tags||[]),new Set(b.trace.tags||[])));
}
function expand(d,q,idx){
 if(!q||q.zone!==d.parts?.[0]||!d.parts.every(z=>Object.hasOwn(station.zones,z))||!Object.hasOwn(library,d.source))throw Error('无法追溯问题、区位或案例 '+d.origin);
 safe(d);
 if(![d.variant,d.reverse].every(valid)||!d.family?.trim()||!Array.isArray(d.tags)||new Set(d.tags).size<3)throw Error('缺少对照、取舍或假设');
 if(d.reverse===d.claim||d.variant===d.section||d.variant===d.mass)throw Error('反向推导不能复述原句');
 const evidence=[...new Set([...q.evidence,...(d.link||'').split(' ').filter(Boolean)])];
 if(!evidence.every(k=>rules.some(r=>r.key===k)))throw Error('找不到历史依据');
 const zone=q.zone,preference=studio.learn(studio.clean(),zone).preference;
 // Independent probes only. Do not automatically replace a hypothesis with the highest ranked old route.
 const queries=d.parts.map((z,i)=>({zone:z,goal:i?d.secondary:d.goal,secondary:i?d.goal:d.secondary,
    preference:i?studio.learn(studio.clean(),z).preference:preference}));
 const probes=queries.map(input=>{
   const r=model.derive(input);
   return {zone:r.zone,check:r.work.check,goal:r.goal.name,alternatives:r.routes.map(t=>({
     id:t.id,method:t.principle.name,operation:t.op.name,status:t.status,
     countertest:t.test.reverse,values:t.variants.map(v=>v.text),delta:t.rules.find(r=>r[0]==='评审经验')?.[1]||0}))};
 });
 if(!probes[0].alternatives.length)throw Error('无可供对照的几何路径');
 return {id:'N'+String(idx+1).padStart(2,'0'),...prose(d),trace:{
  opportunity:q,family:d.family,method:q.method,zones:[...new Set(d.parts)],tags:d.tags,
  evidence,regionNotes:prior.filter(m=>evidence.includes(m.rule)),source:library[d.source],
  decision:{claim:d.claim,alternative:d.variant,opposite:d.reverse,disproof:d.test},
  variants:[{role:'对照',reason:d.variant},{role:'反命题',reason:d.reverse}],
  probes,solver:'3.2',status:'基于结构摘要的外饰假设，实测余量、装配、视野与使用效果待核实。'
 }};
}
function develop({drafts=require('./responses'),brief=plan(),count=10}={}){
 const bank=new Map(brief.questions.map(q=>[q.id,q]));
 const pool=drafts.map((d,i)=>expand(d,bank.get(d.origin),i));
 const selected=[], skipped=[];
 if(!Number.isInteger(count)||count<1)throw Error('数量须为正整数');
 // Diverse coverage, not predicted merit. Never fill a quota with a renamed idea.
 while(pool.length && selected.length<count){
   const choices=pool.map(c=>{
      const t=c.trace,q=t.opportunity;
      const max=Math.max(0,...selected.map(b=>overlap(b,c)));
      const related=selected.some(b=>b.trace.opportunity.observationId===q.observationId);
      const repeat=selected.some(b=>b.trace.family===t.family||b.claim===c.claim);
      const methodNew=!selected.some(b=>b.trace.method===t.method);
      return {c,max,repeat,coverage:(!related?3:0)+(methodNew ? .32 : 0)+(q.primary ? .18 : 0)+q.priority*.2-max};
   }).filter(r=>!r.repeat&&r.max<.53).sort((a,b)=>b.coverage-a.coverage);
   if(!choices.length)break;
   const {c,max,coverage}=choices[0];c.trace.finding={overlap:max,coverage};
   selected.push(c);pool.splice(pool.indexOf(c),1);
 }
 for(const c of pool)skipped.push({...c,reason:selected.some(x=>x.trace.opportunity.observationId===c.trace.opportunity.observationId)?'同一观察已探索，保留作平行分支':'相近或超出本轮数量，保留复核'});
 return {selected,skipped};
}
module.exports={plan,develop,safe,overlap,prose,prior,allText};
