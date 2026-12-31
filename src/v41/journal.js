'use strict';
const old=require('../v4/core'), bridge=require('./bridge'), seed=require('./seed');
const {revise}=require('../v4/revision');
const {pool,options,derive}=require('./derive');
const {validate}=require('./learning');
const projectId=old.project.id,schema='formlab.work.4.1';
const keys={work:'formlab.4.'+projectId,book:'formlab.4.1.'+projectId,
 named:seed.definition?'formlab.review.named.'+seed.definition.batch.id:null};
const must=(x,msg)=>{if(!x)throw Error(msg)};
const fresh=()=>({schema,projectId,opts:options(),history:[],draft:null,imports:{}});
const oldRead=(type,x)=>type==='named'?bridge.named(x,seed.definition,projectId):bridge.work(x,projectId);
function canonical(x){
 if(Array.isArray(x))return x.map(canonical);
 if(x&&typeof x==='object')return Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])]));
 return x;
}
function equal(x,y){return JSON.stringify(canonical(x))===JSON.stringify(canonical(y))}
function checkOpts(opts){
 const o=options(opts);
 must(equal(o,opts),'设置不完整或包含未知参数');
 return o;
}
// Preserve the exact forms and relative order seen at review time. Reconstruct
// identities from trusted geometry, independent of later edits to source reviews.
// A repeatable check for accidental changes to the pre-review snapshot.
// Not a signature. The reviewer owns the file and can inspect all its data.
function checksum({id,opts,ids,edits,scores,predicted,review}){
 const value=JSON.stringify(canonical([projectId,id,opts,ids,edits,scores,predicted,review.order]));
 let n=0;
 for(let i=0;i<value.length;i++)n=(Math.imul(n,31)+value.charCodeAt(i))>>>0;
 return n.toString(36);
}
function freeze(output,id){
 must(output.selected.length>=2,'可比较的方向少于两款，请核实各部位可用的内退量');
 const ids=output.selected.map(c=>c.id);
 const edits=output.selected.map(c=>c.profiles.filter(p=>p.before).map(p=>{
   const n=c.notes.filter(t=>t.zone===p.zone).at(-1);
   return [p.zone,n.effect];
 }));
 const scores=output.selected.map(c=>c.score);
 const predicted=output.selected.map(c=>c.personal.estimate);
 const batch={id,projectId,intent:'open-review',goal:output.goal,cards:output.selected};
 const review={...old.review.start(batch),phase:2};
 const copy={id,opts:options(output.opts),ids,edits,scores,predicted,review};
 return {...copy,seal:checksum(copy)};
}
function replay(item,locked){
 const {id,opts,ids,edits,scores,predicted,review}=item;
 must(/^v41-[a-z0-9-]{3,70}$/.test(id)&&typeof id==='string','评审批次编号不正确');
 const {goal,candidates}=pool(checkOpts(opts));
 must(Array.isArray(ids)&&ids.length>=2&&ids.length<=5&&new Set(ids).size===ids.length&&
   [scores,predicted,edits].every(xs=>Array.isArray(xs)&&xs.length===ids.length)&&
   scores.every(n=>Number.isFinite(n)&&n>=-6&&n<=106)&&predicted.every(n=>n===null||Number.isFinite(n)&&n>=1&&n<=5),
   '封存的形态、分数或数量无效');
 must(item.seal===checksum(item),'评审前的封存记录与校验值不一致');
 const cards=ids.map((cid,i)=>{
   const c=candidates.find(x=>x.id===cid);
   must(c&&Array.isArray(edits[i])&&edits[i].length<=c.zones.length,'固定条件与本轮方案不相符');
   const zones=new Set();
   const changes=edits[i].map(pair=>{
     must(Array.isArray(pair)&&pair.length===2&&c.zones.includes(pair[0])&&!zones.has(pair[0])&&
       ['shallower','deeper'].includes(pair[1]),'无法还原截面修改');
     zones.add(pair[0]);
     return {cardId:cid,zone:pair[0],effect:pair[1],intent:'change'};
   });
   return require('./forms').refresh(revise(c,changes,old.project.parts));
 });
 must(new Set(cards.map(c=>c.family)).size===ids.length,'同一形态家族不应重复入评');
 const batch={id,projectId,goal,intent:'open-review',cards,ranking:ids};
 must(review?.phase===(locked?3:2),'评审状态无效');
 if(locked){
   const round=bridge.adapt(batch,review);
   let tested=0,hits=0,ties=0;
   for(const p of review.pairs){
     if(!['left','right'].includes(p.choice))continue;
     const a=predicted[ids.indexOf(p.left)],b=predicted[ids.indexOf(p.right)];
     if(a==null||b==null)continue;
     if(a===b){ties++;continue}
     tested++;hits+=Number((a>b)===(p.choice==='left'));
   }
   return {batch,round,forecast:{tested,hits,ties}};
 }
 const ratings={...review.ratings};
 for(const k of ids)ratings[k]={...ratings[k],read:'明评'};
 old.review.check(batch,{...review,ratings});
 return {batch};
}
function restore(b){
 must(b?.schema===schema&&b.projectId===projectId&&Array.isArray(b.history)&&b.history.length<=200&&
   b.imports&&typeof b.imports==='object'&&!Array.isArray(b.imports),'档案版本、项目或轮次数量不符');
 checkOpts(b.opts);
 for(const [k,v] of Object.entries(b.imports)){
   must(['work','named'].includes(k),'未知来源');
   oldRead(k,v);
 }
 const used=new Set();
 for(const i of b.history.concat(b.draft===null?[]:[b.draft])){
   must(i&&!used.has(i.id),'轮次缺失或重复');
   used.add(i.id);replay(i,i!==b.draft);
 }
 return b;
}
function ingest(b,x){
 if(x?.schema===schema)return restore(x);
 const k=x?.schema==='formlab.work.4'?'work':'named';
 const result=oldRead(k,x);
 must(result.rounds.length,'还没有已提交的评审，可以在原页面提交后再导入');
 return {...b,imports:{...b.imports,[k]:x}};
}
function collect(book,live={}){
 const map=new Map(),warnings=[],forecasts=[];
 function add(k,x,source){
   if(!x)return;
   try{
     const result=oldRead(k,x);
     if(result.draft)warnings.push(source+'有草稿，未纳入学习。');
     for(const r of result.rounds)map.set(r.id,{...r,source});
   }catch(e){warnings.push(source+'读取失败。'+e.message)}
 }
 add('named',seed.fallback,'截图核录');
 for(const k of ['work','named']){
   add(k,book.imports[k],'导入的 4.0 记录');
   add(k,live[k],'本机 4.0 记录');
 }
 const initial=map.get(seed.definition?.batch.id);
 for(const i of book.history){
   const {round,forecast}=replay(i,true);
   map.set(i.id,{...round,source:'4.1 对照评审'});
   forecasts.push({id:i.id,...forecast});
 }
 return {rounds:[...map.values()],initial,warnings,forecasts};
}
function inspect(book,live={}){
 const sources=collect(book,live);
 const out=derive(book.opts,sources.rounds);
 const latest=sources.rounds.at(-1);
 let impact=null;
 if(latest){
   const prev=derive(book.opts,sources.rounds.slice(0,-1));
   const changes=out.ranked.map(c=>{
     const before=prev.ranked.find(b=>b.id===c.id);
     return {id:c.id,title:c.title,from:before.rank,to:c.rank,delta:Number((c.score-before.score).toFixed(2)),
       section:c.section!==before.section,rerouted:c.reroute!==before.reroute};
   });
   impact={source:latest.source,n:latest.rows.length,transfers:latest.transfers.length,
     previous:prev.selected[0]?.title||null,current:out.selected[0]?.title||null,changes};
 }
 return {...sources,out,impact,validation:sources.initial?validate(sources.initial.rows):null};
}
function commit(book){
 const d=book.draft;
 must(d&&book.history.length<200,'需要有效的评审草稿，最多保存 200 轮');
 const item=JSON.parse(JSON.stringify(d));item.review.phase=3;
 replay(item,true);
 must(!book.history.some(h=>h.id===item.id),'该轮已提交');
 return {...book,draft:null,history:book.history.concat(item)};
}
module.exports={keys,fresh,freeze,replay,restore,ingest,collect,inspect,commit};
