'use strict';

// The project files identify the shapes. Browser packets supply votes only.
// Replaying a lock checks the archive's consistency, not the identity of its author.
const core = require('../v4/core');
const bridge = require('../v41/bridge');
const journal = require('../v41/journal');
const seed = require('../v41/seed');
const {project, layers} = core;
const must = (ok,msg='历史评审数据异常') => { if (!ok) throw Error(msg); };
const plain = obj => !!obj && typeof obj==='object' &&
  [Object.prototype,null].includes(Object.getPrototypeOf(obj));
function shape(obj,fields) {
  must(plain(obj) && Object.keys(obj).length===fields.length && fields.every(k=>Object.hasOwn(obj,k)),
    '历史评审字段缺失或包含额外字段');
}

// No image galleries or personal reviews are distributed. The public
// examples can reconstruct earlier batches directly from the local engine.
const keys=Object.freeze([journal.keys.book,journal.keys.work,journal.keys.named].filter(Boolean));
function keyFor(packet){
  const schema=packet?.schema;
  const key=schema==='formlab.work.4.1'?journal.keys.book:schema==='formlab.work.4'?journal.keys.work:
    schema==='formlab.station.text.4'?journal.keys.named:null;
  must(key,'请选择当前项目的 4.0 或 4.1 评审档案');
  return key;
}
function withPositions(round,review,source) {
  const transfers=round.transfers.map(t=>{
    const mark=review.ratings[t.cardId].local[t.field];
    must(mark.transfer===true,'未授权的局部意见');
    return {...t,...(mark.box?{box:{...mark.box}}:{})};
  });
  return {...round,source,transfers};
}
function work40(packet) {
  return bridge.work(packet,project.id).rounds.map((r,i)=>
    withPositions(r,packet.history[i].review,'4.0 工作台'));
}
function named40(packet) {
  return bridge.named(packet,seed.definition,project.id).rounds.map(r=>
    withPositions(r,packet.review,'4.0 概念明评'));
}
function work41(packet) {
  shape(packet,['schema','projectId','opts','history','draft','imports']);
  must(plain(packet.imports) && Array.isArray(packet.history) && packet.history.length<=200);
  for (const item of packet.history.concat(packet.draft===null?[]:[packet.draft])) {
    shape(item,['id','opts','ids','edits','scores','predicted','review','seal']);
    must(typeof item.id==='string' && !item.id.startsWith('v41-image-'),'工作台批次不能占用历史图评编号');
  }
  const book=journal.restore(packet);
  const rounds=[];
  if (book.imports.work) rounds.push(...work40(book.imports.work));
  if (book.imports.named) rounds.push(...named40(book.imports.named));
  // journal.collect would also silently add the screenshot fallback. Replay
  // only the actual locked submissions carried by this packet.
  for (const item of book.history) {
    const {round,forecast}=journal.replay(item,true);
    round.forecast=forecast;
    rounds.push(withPositions(round,item.review,'4.1 对照评审'));
  }
  return rounds;
}
function extract(key,packet) {
  must(keys.includes(key),'未知的历史评审来源');
  must(plain(packet) && packet.projectId===project.id,'历史档案不属于当前项目');
  if(key===journal.keys.book) return work41(packet);
  if(key===journal.keys.work) return work40(packet);
  if(key===journal.keys.named) return named40(packet);
  throw Error('未识别的历史档案');
}
// Replay the trusted local model so an imported review opens as a batch.
// Transfer only approved remarks, never private notes or first impressions.
function importLegacy(packet){
  const votes=extract(keyFor(packet),packet);
  const stamps=new Map(),batches=[],createdAt=new Date().toISOString();
  let skippedDraft=false;
  function collect(doc){
    if(!doc)return;
    if(doc.draft)skippedDraft=true;
    if(doc.schema==='formlab.work.4'){
      for(const {batch,review} of core.restore(doc).history){
        stamps.set(batch.id,{batch,review,brief:'4.0 · '+batch.brief.title});
      }
    }else if(doc.schema==='formlab.work.4.1'){
      collect(doc.imports.work);
      collect(doc.imports.named);
      for(const item of doc.history){
        const {batch}=journal.replay(item,true);
        stamps.set(batch.id,{batch,review:item.review,brief:'4.1 · '+batch.goal.title});
      }
    }else if(doc.review?.phase===3){
      const {batch}=seed.definition;
      stamps.set(batch.id,{batch,review:doc.review,brief:'4.0 · 概念明评'});
    }else skippedDraft=true;
  }
  collect(packet);
  for(const vote of votes){
    const {batch,review,brief}=stamps.get(vote.id);
    const ratings={};
    const cards=batch.cards.map((c,i)=>{
      const r=vote.rows[i];
      must(r.id===c.id,'历史方案顺序异常');
      const marks=vote.transfers.filter(m=>m.cardId===r.id).map(m=>{
        const {zone,field,intent,effect,text,box}=m;
        return {zone,field,intent,effect,text,transfer:true,...(box?{box}:{})};
      });
      ratings[r.id]={concept:r.concept,form:r.form,star:r.star,marks};
      const card={id:c.id,title:c.title||c.name,idea:c.idea||c.summary||c.principle,
        tradeoff:c.tradeoff||c.loss,test:c.test,root:r.root,traits:r.traits,view:r.view,zones:r.zones,intent:r.intent};
      for(const k of Object.keys(layers))card[k]=c[k];
      for(const k of ['family','goal'])if(r[k])card[k]=r[k];
      return card;
    });
    vote.review={ratings,winner:review.winner,pairs:review.pairs.map(({left,right,choice})=>({left,right,choice}))};
    batches.push({id:vote.id,projectId:project.id,keep:project.keep,brief,createdAt,cards,legacy:true,
      imported:true,count:cards.length,images:false,warnings:[]});
  }
  return {votes,batches,skippedDraft};
}
module.exports={keys,extract,keyFor,importLegacy,archives:()=>[]};
