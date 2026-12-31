'use strict';

// Pure JSON in, immutable JSON out. This file also runs inside the offline review.
const named = x => typeof x === 'string' && !!x.trim();
const object = x => x && typeof x === 'object' && !Array.isArray(x);
const list = x => {
  if (!Array.isArray(x)) throw Error('应提供列表');
  return x;
};
function snapshot(value) {
  function freeze(v) {
    if (v && typeof v === 'object') {
      for (const part of Object.values(v)) freeze(part);
      Object.freeze(v);
    }
    return v;
  }
  return freeze(JSON.parse(JSON.stringify(value)));
}

// The legacy annotation convention is centre-normalised, unrotated.
// Reject approximate/point annotations. No fallback to the nearest part.
function convertMark(mark) {
  if (mark?.precision !== 'original') return null;
  const {x,y,w,h,rotation=0,image_rotation=0} = mark;
  if (rotation !== 0 || image_rotation !== 0 ||
      ![x,y,w,h].every(Number.isFinite) || w <= 0 || h <= 0) return null;
  const eps = Number.EPSILON;
  if (x-w/2 < -eps || y-h/2 < -eps || x+w/2 > 1+eps || y+h/2 > 1+eps) return null;
  return {x:Math.max(0,x-w/2)*100,y:Math.max(0,y-h/2)*100,width:w*100,height:h*100,rotation:0};
}

function byID(records, field='id') {
  const map = new Map();
  for (const r of list(records)) {
    if (!named(r?.[field]) || map.has(r[field])) throw Error('编号缺失或重复');
    map.set(r[field],r);
  }
  return map;
}
function getCard(index,id) {
  if (!index.has(id)) throw Error('评价引用了不存在的设计版本');
  return index.get(id);
}
// Last snapshot of each round wins. Importing the same review twice never doubles
// evidence. An unfinished / withdrawn revision removes that round from learning.
function effective(rounds) {
  const current = new Map();
  for (const r of list(rounds)) {
    if (!named(r?.id) || typeof r.done !== 'boolean') throw Error('轮次或完成状态无效');
    current.set(r.id,r);
  }
  return [...current.values()].filter(r=>r.done);
}

const conceptual = ['premise','concept','fit','novelty','express'];
const physical = ['form','cmf','render'];
const fields = ['premise','claim','principle','mass','section','surface','detail','cmf'];
function learn(cards, feedbackRounds=[]) {
  const index = byID(cards), preferences = new Map(), transfers=[], pairs=[], selections=[];
  const rounds = effective(feedbackRounds);
  for (const r of rounds) {
    if (r.winner) {
      if (r.winner !== 'none') getCard(index,r.winner);
      selections.push({round:r.id,winner:r.winner});
    }
    // Keep relative, ordinal and abstention data separate. A tie is not a skip.
    for (const p of list(r.pairs ?? [])) {
      if (!p || p.left===p.right || !['left','right','tie','neither','unsure'].includes(p.choice)) {
        throw Error('比较结果无效');
      }
      getCard(index,p.left);
      getCard(index,p.right);
      pairs.push({...p,round:r.id});
    }
    if (!object(r.ratings ?? {})) throw Error('评价格式无效');
    for (const [id,v] of Object.entries(r.ratings ?? {})) {
      const card = getCard(index,id);
      if (!object(v) || !object(v.local ?? {})) throw Error('分项评价格式无效');
      const family = card.trace?.family;
      const zones = [...new Set(list(card.trace?.zones ?? []))];
      if (!named(family) || !zones.length || !zones.every(named)) throw Error('缺少概念或部位索引');
      for (const axis of [...conceptual,...physical]) {
        const value = v[axis];
        if (value == null || value === '') continue;
        if (!Number.isInteger(value) || value<1 || value>5) throw Error('评分须为 1 至 5 的整数');
        for (const key of (conceptual.includes(axis) ? [family] : zones)) {
          const channel = JSON.stringify([axis,key]);
          const item = preferences.get(channel) || {axis,key,sum:0,n:0};
          item.sum += value;
          item.n++;
          preferences.set(channel,item);
        }
      }
      for (const field of fields) {
        const f = v.local?.[field];
        if (f?.transfer !== true || !named(f.text) || !['keep','avoid','change'].includes(f.intent)) continue;
        if (f.zone && !zones.includes(f.zone)) throw Error('局部意见指定的部位与方案不符');
        transfers.push({
          round:r.id,id,field,intent:f.intent,text:f.text.trim(),
          zones:f.zone ? [f.zone] : zones,family,source:card[field] ?? null
        });
      }
    }
  }
  return snapshot({
    preferences:[...preferences.values()].map(({axis,key,sum,n})=>({axis,key,score:sum/n,n})),
    transfers,pairs,selections,rounds:rounds.map(r=>r.id)
  });
}

function validateGraph(graph) {
  const nodes = byID(graph?.nodes);
  const incoming = new Map(), outgoing = new Map(), seen = new Set();
  for (const [id,n] of nodes) {
    if (!named(n.type)) throw Error('缺少节点类型');
    incoming.set(id,0);
    outgoing.set(id,[]);
  }
  for (const edge of list(graph.edges)) {
    const {from,to,type} = edge;
    if (!nodes.has(from) || !nodes.has(to)) throw Error('演化关系引用了不存在的节点');
    if (!named(type)) throw Error('缺少关系类型');
    const key = JSON.stringify([from,to,type,edge.field]);
    if (seen.has(key)) throw Error('重复的演化关系');
    seen.add(key);
    outgoing.get(from).push(to);
    incoming.set(to,incoming.get(to)+1);
  }
  // Kahn's algorithm is stack-safe even for a long prototype history.
  const ready = [...nodes.keys()].filter(id=>!incoming.get(id));
  for (const id of ready) {
    for (const to of outgoing.get(id)) {
      incoming.set(to,incoming.get(to)-1);
      if (!incoming.get(to)) ready.push(to);
    }
  }
  if (ready.length !== nodes.size) throw Error('演化关系存在循环');
  return true;
}

function buildGraph(cards, rules, feedbackRounds=[]) {
  const signals=learn(cards,feedbackRounds);
  const nodes=[],edges=[];
  const node = (type,data,...parts) => {
    const id = addr(type,...parts);
    nodes.push({id,type,data});
    return id;
  };
  const addr = (...parts)=>parts.map(encodeURIComponent).join(':');
  const link = (from,to,type,field) => edges.push({from,to,type,...(field ? {field} : {})});
  const version = id=>addr('version',id);
  const review = (round,id)=>addr('review',round,id);

  for (const [key,r] of byID(rules,'key')) node('evidence',r,key);
  for (const c of cards) {
    const t = c.trace || {};
    const op = node('opportunity',{premise:c.premise,opportunity:t.opportunity},c.id);
    const idea = node('concept',{claim:c.claim,family:t.family,method:t.method},c.id);
    const design = node('version',c,c.id);
    // Evidence is referenced, not treated as a proven cause of the concept.
    for (const key of new Set(list(t.evidence ?? []))) link(addr('evidence',key),design,'informs');
    link(op,idea,'frames');
    link(idea,design,'expressedBy');
    for (const [i,alt] of list(t.variants ?? []).entries()) {
      link(idea,node('alternative',alt,c.id,i),'explores');
    }
    // Only explicit parentage creates inheritance. Similarity and voting never do.
    for (const parent of list(t.parentIds ?? [])) link(version(parent),design,'derivedFrom');
    for (const h of list(t.inherits ?? [])) {
      if (!fields.includes(h.field)) throw Error('继承的造型字段无效');
      link(version(h.id),design,'inherits',h.field);
    }
  }

  for (const r of effective(feedbackRounds)) {
    const decision = node('round',{id:r.id,winner:r.winner ?? null},r.id);
    for (const [id,v] of Object.entries(r.ratings ?? {})) {
      const annotation = node('review',v,r.id,id);
      link(version(id),annotation,'assessedBy');
      link(annotation,decision,'recordedIn');
    }
    if (r.winner && r.winner!=='none') link(version(r.winner),decision,'selected');
    for (const [i,p] of (r.pairs ?? []).entries()) {
      const pair = node('comparison',p,r.id,i);
      link(version(p.left),pair,'left');
      link(version(p.right),pair,'right');
      link(pair,decision,'recordedIn');
    }
  }
  for (const f of signals.transfers) {
    const item = node('transfer',f,f.round,f.id,f.field);
    link(review(f.round,f.id),item,f.intent,f.field);
  }
  validateGraph({nodes,edges});
  return snapshot({nodes,edges});
}

module.exports = {buildGraph,learn,validateGraph,convertMark};
