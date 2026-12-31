'use strict';

// The browser supplies parsed packets and the bundled, trusted product definition.
// No browser storage, network, mutations or persistent learning happen here.
const core = require('../v4/core');
const R = core.review;
const traits = new Set(['band','span','feet','wrap','frame','depth','offset','fold','seam','rhythm','motion','split']);
const legacy = {
  nest:['wrap','depth','offset'], span:['span','band','depth'], mouth:['frame','wrap','depth'],
  rail:['band','wrap','seam'], pair:['feet','split','frame'], fold:['wrap','fold'],
  float:['span','depth','band'], panel:['depth','rhythm','split']
};
const plain = x => {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return false;
  const proto = Object.getPrototypeOf(x);
  return !proto || Object.getPrototypeOf(proto) === null;
};
const id = x => typeof x === 'string' && !!x.trim() && x.length <= 256 &&
  x === x.trim() && !Object.hasOwn(Object.prototype,x) && x !== 'prototype';
function must(test, message) { if (!test) throw Error(message); }
function shape(x, required, optional=[]) {
  must(plain(x) && required.every(k=>Object.hasOwn(x,k)) &&
    Object.keys(x).every(k=>required.includes(k)||optional.includes(k)), '档案字段缺失或含有不支持的字段');
}
function same(x,y) {
  if (x===y) return true;
  if (Array.isArray(y)) return Array.isArray(x) && x.length===y.length && y.every((a,i)=>same(x[i],a));
  if (!plain(y) || !plain(x)) return false;
  const keys=Object.keys(y);
  return keys.length===Object.keys(x).length && keys.every(k=>Object.hasOwn(x,k)&&same(x[k],y[k]));
}
function checkShape(r) {
  shape(r,['schema','id','phase','order','ratings','pairs','winner']);
  must(plain(r.ratings) && Array.isArray(r.pairs),'评审记录格式错误');
  for (const row of Object.values(r.ratings)) {
    shape(row,[],['read','group','concept','form','star','notes','local']);
    if (!Object.hasOwn(row,'local')) continue;
    shape(row.local,[],Object.keys(core.layers));
    for (const m of Object.values(row.local)) {
      shape(m,['zone','intent','text','transfer'],['effect','box']);
      if (Object.hasOwn(m,'box')) shape(m.box,['x','y','w','h','door','view']);
    }
  }
  for (const p of r.pairs) shape(p,['left','right','choice'],['note']);
}

// Open reviews did not ask for a blind first impression. The temporary marker
// exists only for the old validator. Neither packet nor returned rows contain it.
function openCheck(batch,r) {
  checkShape(r);
  must(r.phase===2 || r.phase===3,'明评阶段无效');
  const ratings=Object.assign(Object.create(null),r.ratings);
  for (const c of batch.cards) {
    const item=ratings[c.id]||{};
    if (!Object.hasOwn(item,'read') || item.read==='') ratings[c.id]={...item,read:'明评'};
  }
  return R.check(batch,{...r,ratings});
}

function projectRound(batch,r,mode) {
  must(r.phase===3,'评审尚未提交');
  const round=batch.id, goal=batch.goal?.id;
  const transfers=[];
  const rows=batch.cards.map(c=>{
    if (mode==='named')
      must(Array.isArray(c.cfg) && c.cfg.length===4 && Object.hasOwn(core.forms,c.cfg[3]),
        '明评方案缺少对应的原始构造');
    const [intent,view,root]=mode==='work'?[batch.opts.intent,batch.opts.view,c.id]:
      mode==='named'?c.cfg:[c.intent,c.view,c.root];
    const labels=mode==='work'?legacy[root]:c.traits;
    must(Object.hasOwn(core.forms,root) && Object.hasOwn(core.lenses,intent) &&
      Object.hasOwn(core.observers,view) && c.zones.every(z=>Object.hasOwn(core.project.parts,z)), '方案的构造、观察方式或部位无效');
    must(Array.isArray(labels) && labels.length && new Set(labels).size===labels.length &&
      labels.every(k=>traits.has(k)), '方案形态标签缺失、重复或无法识别');
    const identity={root,traits:[...labels]};
    if (c.family!=null) {
      must(id(c.family),'方案家族无效');
      identity.family=c.family;
    }
    const score=r.ratings[c.id];
    for (const [field,m] of Object.entries(score.local||{})) {
      if (!m.transfer) continue;
      transfers.push({round,cardId:c.id,field,zone:m.zone,intent:m.intent,text:m.text.trim(),
        effect:m.effect||'note',...identity,traits:[...labels]});
    }
    const row={id:c.id,round,form:score.form,concept:score.concept,star:!!score.star,
      first:r.winner===c.id,wins:0,losses:0,intent,view,zones:[...c.zones],...identity};
    if (goal!=null) {
      must(id(goal),'设计目标无效');
      row.goal=goal;
    }
    return row;
  });
  const byId=new Map(rows.map(row=>[row.id,row]));
  for (const pair of r.pairs) {
    if (pair.choice!=='left' && pair.choice!=='right') continue;
    byId.get(pair[pair.choice]).wins++;
    byId.get(pair[pair.choice==='left'?'right':'left']).losses++;
  }
  return {id:round,rows,transfers};
}

// The complete 4.0 export contains redundant display data. Check it against
// the bundled cards and recomputed summary, never use it to populate labels.
function verifyExport(packet,definition,r) {
  const {batch}=definition, received=packet.batch;
  must(plain(received) && Array.isArray(received.cards) &&
    received.cards.length===batch.cards.length,'导出的方案不完整');
  const cards=batch.cards.map((c,i)=>{
    const original={...c};
    for (const k of ['traits','family']) if (!Object.hasOwn(received.cards[i]||{},k)) delete original[k];
    return original;
  });
  must(same(received,{...batch,cards}), '明评方案与原始批次不一致');
  must(Array.isArray(packet.keep) && packet.keep.every(s=>typeof s==='string') &&
    (!definition.keep || same(packet.keep,definition.keep)), '结构条件与原始批次不一致');
  if (r.phase!==3) return;
  const {forecast,...summary}=R.report(batch,r);
  const byId=new Map(batch.cards.map(c=>[c.id,c]));
  const transfers=R.learn([{batch,review:r}],batch.projectId).transfers.map(t=>{
    const card=byId.get(t.cardId);
    return {...t,title:card.name,reference:card[t.field]};
  });
  must(same(packet.summary,summary) && same(packet.forNextRound,transfers),
    '导出的汇总或获准沿用的意见与实际评价不一致');
}

function named(packet,definition,projectId) {
  const batch=definition?.batch;
  must(id(projectId) && batch?.projectId===projectId && batch.mode==='open' &&
    Array.isArray(batch.cards) && batch.cards.length>1,'缺少当前项目的原始明评批次');
  const keys=['schema','study','projectId','mode','review'];
  const full=plain(packet) && Object.hasOwn(packet,'batch');
  if (full) {
    keys.push('batch','keep');
    if (packet.review?.phase===3) keys.push('summary','forNextRound');
  }
  shape(packet,keys);
  must(packet.schema==='formlab.station.text.4' && packet.projectId===projectId &&
    packet.study===batch.id && packet.mode==='open', '明评项目、批次或版本不符');
  const review=openCheck(batch,packet.review);
  must(same(review.order,batch.cards.map(c=>c.id)), '明评方案顺序与原批次不符');
  if (full) verifyExport(packet,definition,review);
  const draft=review.phase!==3;
  return {rounds:draft?[]:[projectRound(batch,review,'named')],draft};
}

function work(packet,projectId) {
  shape(packet,['schema','projectId','history','draft','opts']);
  must(packet.schema==='formlab.work.4' && projectId===core.project.id && packet.projectId===projectId,
    '不是当前项目的 4.0 工作台档案');
  must(Array.isArray(packet.history) && packet.history.length<=200,'工作台轮次格式或数量无效');
  for (const item of packet.draft===null?packet.history:[...packet.history,packet.draft]) {
    shape(item,['serial','opts','ranking','checksum','review']);
    checkShape(item.review);
    must(same(item.opts,core.settings(item.opts)), '轮次设置与原始档案不符');
  }
  must(same(packet.opts,core.settings(packet.opts)), '工作台设置不完整');
  const {history,draft}=core.restore(packet);
  return {rounds:history.map(({batch,review})=>projectRound(batch,review,'work')),draft:!!draft};
}

function adapt(batch,review) {
  const input={...batch,intent:batch.intent||'open-review'};
  return projectRound(input,openCheck(input,review),'new');
}
module.exports={named,work,adapt};
