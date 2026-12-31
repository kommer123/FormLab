'use strict';
const {revise,effects}=require('./revision');
const geometry=require('./geometry'),evidence=require('./evidence'),review=require('./review');
const {lenses,observers,forms,discover,choose}=require('./discovery');
const model=require('../..'),{project,prior}=require('./source')();
const layers={pose:'整体姿态',mass:'体块组合',proportion:'比例关系',section:'截面',surface:'曲面与转折',detail:'细节'};
const parts=project.parts;
const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
const key=(map,k)=>typeof k==='string'&&Object.hasOwn(map,k);
const validId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(x);
const uniq=a=>[...new Set(a)];
const settingKeys=['intent','view','topic','limits','memory','pin','omit'];
function plain(value){
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const proto=Object.getPrototypeOf(value);
 return proto===null||Object.getPrototypeOf(proto)===null;
}
function settings(input={}){
 assert(plain(input)&&Object.keys(input).every(k=>settingKeys.includes(k)),'设置须为对象，请检查字段名称');
 const {intent='scale',view=lenses[intent]?.role,topic='',limits={},memory=true,pin='',omit=[]}=input;
 assert(key(lenses,intent)&&key(observers,view),'请先选定感知方向和观察位置');
 assert(typeof topic==='string'&&topic.length<=120&&typeof memory==='boolean','请把设计意图写在 120 字以内');
 assert(plain(limits)&&Object.keys(limits).every(z=>key(parts,z)),'未知部位');
 const d={};
 for(const z of Object.keys(parts)){
   const n=limits[z]??null;
   assert(n===null||(Number.isFinite(n)&&n>=0&&n<=Math.max(project.fixed.totalHeight,project.fixed.bodyWidth,project.fixed.bodyDepth)),parts[z]+'内退量无效');
   d[z]=n;
 }
 assert((pin===''||key(forms,pin))&&Array.isArray(omit)&&omit.every(k=>key(forms,k))&&!omit.includes(pin),'不能同时指定和排除同一方向');
 return {intent,view,topic:topic.trim(),limits:d,memory,pin,omit:uniq(omit)};
}
function previous(c,enable){
 if(!enable)return {rules:[],seeds:[]};
 const seeds=prior.seeds.filter(s=>s.zones.includes(forms[c.id][2])&&s.form>=4);
 const rules=prior.rules.filter(r=>r.mode!=='待核对'&&(r.scope==='all'||r.scope.split(' ').some(z=>c.zones.includes(z))));
 return {seeds,rules};
}
// A previous local review is evidence for a test, never a vote for an entire new composition.
function local(c,opts,brief,old) {
 const [,,z,goal]=forms[c.id];
 const preference={};
 for(const r of old.rules.filter(r=>r.scope==='all'||r.scope.split(' ').includes(z))){
   for(const k of r.boost||[])preference[k]=(preference[k]||0)+2;
   for(const k of r.penalty||[])preference[k]=(preference[k]||0)-2;
 }
 const zone=c.zones.includes(z)?z:c.zones[0];
 const result=model.derive({zone,goal,secondary:brief.goal===goal?'':brief.goal,role:opts.view,limits:{D:opts.limits[zone]},preference});
 const t=result.routes[0];
 return t?{zone,id:t.id,action:t.op.action,param:t.op.param,alt:t.variants.map(v=>v.text),risk:t.principle.risk,check:t.principle.test,
  delta:t.rules.find(v=>v[0]==='评审经验')?.[1]||0}:null;
}
function develop(input={},history=[],serial='preview'){
 assert(validId(serial),'研究编号不正确');
 const opts=settings(input),{intent,view,limits,memory,pin,omit}=opts;
 const learned=review.learn(memory?history:[],project.id);
 const brief=discover(project,opts,model),L=lenses[intent];
 const candidates=geometry.generate({product:project,intent,limits});
 const pool=[],skipped=[];
 for(const c of candidates){
   const old=previous(c,memory),{zones,id}=c;
   const rejected=[...c.blocked,...(omit.includes(id)?['按本次设置暂时排除']:[])];
   if(rejected.length){skipped.push({id,title:c.title,reasons:rejected,blocked:true});continue}
   const role=zones.filter(z=>project.zones[z].role===view).length;
   const roleMatch=project.zones[forms[id][2]].role===view;
   const fit=L.order.split(' ').indexOf(id);
   const targetOps=brief.match?model.target(brief.match).links:[];
   const probe=local(c,opts,brief,old);
   const cue=targetOps.some(p=>probe?.id.split('-')[1]===p)?1:0;
   const affinity=learned.weights[id]||0;
   const score=+(5-fit*.38+(roleMatch?.93:role?.2:0)+cue*.75+affinity*2.8).toFixed(4);
   const feedback=learned.transfers.filter(h=>h.cardId===id&&zones.includes(h.zone));
   const legible=old.seeds.map(s=>s.id);
   const caseLink=evidence.transfer(c,intent);
   const adjusted=revise(c,feedback,parts);
   pool.push({...adjusted,score:score-(adjusted.reroute?6:0),roleMatch,briefCue:cue,affinity,short:forms[id][0],summary:forms[id][1],probe,priorIds:legible,
     ruleIds:old.rules.map(r=>r.key),feedback,caseLink,
     verify:uniq(zones.map(z=>project.zones[z].check)),watch:brief.check});
 }
 // A forced route never overrides a clearance failure. Redundant candidates stay visible in the trace.
 const cards=[];
 while(pool.length&&cards.length<5){
   const usable=pool.map(c=>{
     const min=cards.length?Math.min(...cards.map(t=>geometry.compare(t,c).distance)):1;
     return {c,min,priority:c.score+min*2.3+(c.id===pin?20:0)};
   }).filter(x=>x.min>=.33).sort((a,b)=>b.priority-a.priority);
   if(!usable.length)break;
   const {c,min}=usable[0];cards.push({...c,min});pool.splice(pool.indexOf(c),1);
 }
 for(const c of pool){
   const nearest=cards.map(t=>({t,d:geometry.compare(t,c).distance})).sort((a,b)=>a.d-b.d)[0];
   skipped.push({id:c.id,title:c.title,reasons:[nearest.d<.33?'与「'+nearest.t.title+'」过于接近。':'本轮优先保留与目标更贴合、组合不同的五种形态。',c.tradeoff],blocked:false});
 }
 const scores=cards.slice().sort((a,b)=>b.score-a.score).map(c=>c.id);
 const batch={id:'fl4-'+serial,projectId:project.id,serial,intent,opts,brief,cards,skipped,ranking:scores};
 return batch;
}
function diff(a,b){
 const r=geometry.compare(a,b);
 const distinctions=r.changes.map(x=>x.label);
 const zones=uniq(a.zones.concat(b.zones));
 const joins=distinctions.some(x=>x.includes('檐')||x.includes('柱'));
 return {...r,checks:zones.map(z=>project.zones[z].check),
   test:joins?'先遮住两案的柱顶，再放开。看檐口与柱面是连成一体，还是在交接处断开。':
   '保持同样的开门状态和观察距离，分别指出哪块最重，视线会在哪个位置转弯。'};
}
function prompt(batch,c){
 const {brief}=batch;
 const lesson=evidence.cases.find(x=>x.id===c.caseLink?.caseId);
 return ['FormLab 4.0 · '+project.name,'设计目标　'+brief.title,brief.idea,brief.focus,
   '固定条件',...project.keep,'整机决定　'+c.title+'。'+c.principle,
   ...Object.keys(layers).map(k=>layers[k]+'　'+c[k]),'主动放弃　'+c.tradeoff,
   ...c.zones.map(z=>'只研究'+project.zones[z].work+'。'+project.zones[z].lock),
   ...c.profiles.map(p=>p.from+' 至 '+p.to+'，退深上限 '+(p.depth===null?'待量测':p.depth+' mm')+'，等间距截面的相对内退量 '+p.stations.map(s=>Number((s.ratio*100).toFixed(2))+'%').join(' / ')+'。'),
   ...prior.seeds.filter(r=>c.priorIds.includes(r.id)).map(r=>'同部位的已评做法，仅作对照　'+r.claim),
   ...prior.rules.filter(r=>c.ruleIds.includes(r.key)&&r.mode!=='结构').map(r=>'局部复核　'+r.decision),
   ...c.steps,...c.feedback.map(f=>'局部意见　'+parts[f.zone]+' · '+layers[f.field]+' · '+({keep:'保留',change:'修改',avoid:'避免'})[f.intent]+'　'+f.text),
   ...(lesson?['借鉴方法　'+c.caseLink.apply,'避免照搬　'+c.caseLink.avoid]:[]),
   '验证　'+c.test+' '+brief.check,'若局部余量不足，退回检查整机选择。不可侵入功能净空。',
   '交给 GPT 时，请结合原模型的同视角参考图、结构骨架与蒙版（若已提供）。以同视角呈现完整产品，避免新增开口、标志或装饰条。示意截面未经过实体核验。'
 ].join('\n');
}
function lock(batch,reviewData){
 assert(batch?.projectId===project.id,'不能锁定其他项目的评审');
 const clean=review.check(batch,reviewData);assert(clean.phase===3,'尚未锁定');
 return {batch,review:clean};
}
// A synchronous, non-cryptographic checksum of the generated design. Detects
// accidental changes on replay, not forgery. Keep editable reviews separate.
function checksum(batch){
 const cards=batch.cards.map(c=>[c.id,c.title,c.principle,...Object.keys(layers).map(k=>c[k]),
   c.signature,c.profiles,c.tradeoff,c.test,c.opposite]);
 const text=JSON.stringify([batch.projectId,batch.serial,settings(batch.opts),batch.brief,cards,batch.ranking]);
 let value=2166136261;
 for(let i=0;i<text.length;i++)value=Math.imul(value^text.charCodeAt(i),16777619);
 return (value>>>0).toString(16).padStart(8,'0');
}
function checkCapacity(history,draft){
 assert(Array.isArray(history)&&history.length+(draft?1:0)<=200,'记录格式有误或超过 200 轮上限（含草稿）');
}
function serialize(history,draft,opts){
 checkCapacity(history,draft);
 const rec=({batch,review})=>{
   assert(batch?.projectId===project.id,'不能归档其他项目的评审');
   return {serial:batch.serial,opts:batch.opts,ranking:batch.ranking,checksum:checksum(batch),review};
 };
 return {schema:'formlab.work.4',projectId:project.id,history:history.map(rec),draft:draft?rec(draft):null,opts:settings(opts)};
}
function restore(data){
 assert(data?.schema==='formlab.work.4'&&data.projectId===project.id,'此文件不是当前项目的 4.0 记录');
 checkCapacity(data.history,data.draft);
 const history=[],ids=new Set();
 function replay(row,final){
   assert(row&&validId(row.serial)&&!ids.has(row.serial)&&row.serial!=='preview','轮次编号无效或重复');
   ids.add(row.serial);
   const batch=develop(row.opts,history,row.serial);
   assert(batch.cards.length>=2&&row.checksum===checksum(batch)&&JSON.stringify(batch.ranking)===JSON.stringify(row.ranking),
     '推导条件或造型与当时不一致，未导入');
   const v=review.check(batch,row.review);
   assert((v.phase===3)===final,'评审状态与归档位置不符');
   return {batch,review:v};
 }
 for(const row of data.history)history.push(replay(row,true));
 return {history,draft:data.draft?replay(data.draft,false):null,opts:settings(data.opts)};
}
module.exports={effects,develop,project,prior,layers,forms,lenses,observers,choose,diff,review,evidence,settings,prompt,lock,serialize,restore};
