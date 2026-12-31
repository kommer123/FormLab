'use strict';

// The browser and CLI use the same JSON contract. Only start() draws randomness.
const schema = 'formlab.review.4';
const fields = ['pose', 'mass', 'proportion', 'section', 'surface', 'detail'];
const choices = ['left', 'right', 'tie', 'neither', 'unsure'];
const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const short = (v, max=4000) => typeof v === 'string' && v.length <= max;
const key = v => short(v, 256) && !!v && v === v.trim()
  && !Object.hasOwn(Object.prototype,v) && v !== 'prototype';
const mean = (sum,n) => Number((sum/n).toFixed(2));
const must = (ok,why) => { if (!ok) throw Error(why); };

function permutation(ids, cards) {
  return Array.isArray(ids) && ids.length === cards.size &&
    new Set(ids).size === cards.size && ids.every(id=>cards.has(id));
}

function index(batch) {
  must(object(batch) && key(batch.id) && key(batch.projectId) && key(batch.intent)
    && Array.isArray(batch.cards) && batch.cards.length, '批次、项目或概念资料不完整');
  const cards = new Map();
  for (const c of batch.cards) {
    must(object(c) && key(c.id) && c.id !== 'none' && !cards.has(c.id), '方案编号无效或重复');
    must(Array.isArray(c.zones) && c.zones.length && c.zones.every(key)
      && new Set(c.zones).size === c.zones.length, '方案涉及的部位缺失或重复');
    cards.set(c.id, c);
  }
  if (batch.ranking !== undefined)
    must(permutation(batch.ranking, cards), '封存的预测排序与本批方案不符');
  return cards;
}

function start(batch) {
  const order = [...index(batch).keys()];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return {schema, id:batch.id, phase:1, order, ratings:{}, pairs:[], winner:''};
}

function rating(card, v, phase) {
  must(object(v), '单项评价格式错误');
  const row = {};
  if (Object.hasOwn(v,'read')) {
    must(short(v.read), '第一眼描述须为 4000 字以内的文字');
    row.read = v.read;
  }
  if (Object.hasOwn(v,'group')) {
    must(short(v.group,120), '分组名称须为 120 字以内的文字');
    row.group = v.group.trim();
  }
  if (phase === 1) {
    must(Object.keys(v).every(k=>k==='read' || k==='group'), '第一阶段只记录印象与分组');
    return row;
  }
  for (const k of ['concept','form']) if (Object.hasOwn(v,k)) {
    must(Number.isInteger(v[k]) && v[k]>=1 && v[k]<=5, '评分须为 1 到 5 的整数');
    row[k]=v[k];
  }
  if (Object.hasOwn(v,'notes')) {
    must(short(v.notes), '点评须为 4000 字以内的文字');
    row.notes=v.notes;
  }
  if (Object.hasOwn(v,'star')) {
    must(typeof v.star === 'boolean', '入选标记无效');
    row.star=v.star;
  }
  if (Object.hasOwn(v,'local')) {
    must(object(v.local), '局部点评格式错误');
    row.local = {};
    for (const [field,m] of Object.entries(v.local)) {
      must(fields.includes(field) && object(m) && card.zones.includes(m.zone), '局部点评超出本方案的部位或设计层次');
      must(['keep','change','avoid'].includes(m.intent) && typeof m.transfer === 'boolean'
        && short(m.text), '局部点评的修改意图、文字或授权无效');
      must(!m.transfer || m.text.trim(), '要转给下轮的意见须有文字');
      const item=row.local[field] = {zone:m.zone, intent:m.intent, text:m.text, transfer:m.transfer};
      if (m.effect!==undefined) {
        must(['note','shallower','deeper','rethink'].includes(m.effect) &&
         (m.effect==='note'||m.intent==='change'), '修改方式与意见不符');
        item.effect=m.effect;
      }
      if (m.box!==undefined) {
        const b=m.box;
        must(object(b)&&['iso','front','side'].includes(b.view)&&[0,.5,1].includes(b.door)&&
          [b.x,b.y,b.w,b.h].every(t=>Number.isFinite(t)&&t>=0&&t<=1)&&b.w>0&&b.h>0&&
          b.x+b.w<=1.000001&&b.y+b.h<=1.000001,'圈选位置超出示意图范围');
        item.box={view:b.view,door:b.door,x:b.x,y:b.y,w:b.w,h:b.h};
      }
    }
  }
  return row;
}

function check(batch, input) {
  const cards = index(batch);
  must(object(input) && input.schema === schema && input.id === batch.id, '评价不属于当前批次或版本');
  const {id,phase,winner} = input;
  must([1,2,3].includes(phase) && object(input.ratings) && Array.isArray(input.pairs), '评审阶段或记录格式有误');
  must(permutation(input.order,cards), '盲评顺序缺少、重复或包含其他方案');
  must(winner === '' || winner === 'none' || cards.has(winner), '首选编号无效');
  must(phase !== 1 || (!winner && !input.pairs.length), '请在第二阶段比较和选择');
  const order = input.order.slice(), ratings = {}, pairs = [], seen = new Set();
  for (const [cardId, item] of Object.entries(input.ratings)) {
    must(cards.has(cardId), '评价引用了其他批次的方案');
    ratings[cardId] = rating(cards.get(cardId), item, phase);
  }
  if (phase >= 2)
    must(order.every(k=>ratings[k]?.read?.trim()), '请先写完每款的第一眼印象');
  if (phase === 3) {
    must(order.every(k=>ratings[k].concept && ratings[k].form), '请分别评价每款的概念和造型');
    must(winner, '请选择首选，或明确选择本轮无首选');
  }
  must(input.pairs.length <= cards.size*(cards.size-1)/2, '比较数量超出可配对数');
  for (const p of input.pairs) {
    must(object(p) && p.left!==p.right && cards.has(p.left) && cards.has(p.right)
      && choices.includes(p.choice), '配对方案或比较结果无效');
    const {left,right,choice,note=''} = p;
    must(short(note), '比较意见须为 4000 字以内的文字');
    const tag = JSON.stringify([left,right].sort());
    must(!seen.has(tag), '同一对方案只能记录一次结果');
    seen.add(tag);
    pairs.push({left,right,choice,note});
  }
  return {schema,id,phase,order,ratings,pairs,winner};
}

function tally() {
  return {tested:0, hits:0, ties:0, unseen:0, accuracy:null};
}

// Higher values are preferred. Only an explicit left or right choice is evidence.
function evaluate(out, decisions, value) {
  for (const pair of decisions) {
    const left = value(pair.left), right = value(pair.right);
    if (!Number.isFinite(left) || !Number.isFinite(right)) out.unseen++;
    else if (left === right) out.ties++;
    else {
      out.tested++;
      if ((left > right) === (pair.choice === 'left')) out.hits++;
    }
  }
  out.accuracy = out.tested ? out.hits/out.tested : null;
  return out;
}

function forecast(out, batch, decisions) {
  const scores = new Map((batch.ranking || []).map((id,i)=>[id,-i]));
  return evaluate(out, decisions, id=>scores.get(id));
}

const wins = review => review.pairs.filter(p=>p.choice==='left' || p.choice==='right');

function report(batch, review) {
  const r = check(batch, review);
  must(r.phase===3, '请先锁定本轮评价再复盘');
  const grouped = new Map(), preferred = [];
  const count = r.order.length;
  let concept = 0, form = 0, filled = 0;
  for (const id of r.order) {
    const row = r.ratings[id];
    concept += row.concept;
    form += row.form;
    if (row.star) preferred.push(id);
    if (row.group) {
      if (!grouped.has(row.group)) grouped.set(row.group, []);
      grouped.get(row.group).push(id);
      filled++;
    }
  }
  const decisions = wins(r);
  return {count, concept:mean(concept,count), form:mean(form,count), groups:grouped.size, grouped:filled,
    collapsed:[...grouped.values()].filter(ids=>ids.length>1), preferred, winner:r.winner,
    pairs:r.pairs.length, decisive:decisions.length, forecast:forecast(tally(),batch,decisions)};
}

// Two neutral observations per signal reduce the effect of small samples. Form
// votes affect the form family only. Overall concept value is tracked separately.
function weight(s) {
  if (!s) return undefined;
  const form = (s.form - 3*s.n) / (2 * (s.n + 2));
  const headToHead = (s.wins - s.losses) / (s.wins + s.losses + 2);
  const selected = (.1 * s.first + .05 * s.star) / (s.n + 2);
  return Number((.65 * form + .2 * headToHead + selected).toFixed(5));
}

function learn(history, projectId) {
  must(Array.isArray(history) && key(projectId), '需要提供项目编号及按时间排列的评审记录');
  const locked = new Map();
  // Keep the latest locked revision at the original round's chronological position.
  for (const item of history) {
    if (item?.batch?.projectId!==projectId || item?.review?.phase!==3) continue;
    const {batch,review} = item;
    locked.set(batch.id, {batch, review:check(batch,review)});
  }
  const stats = {}, intents = {}, weights = {}, transfers = [];
  const validation = tally(), frozen = tally();
  let decisive = 0;
  for (const {batch, review} of locked.values()) {
    const decisions = wins(review);
    decisive += decisions.length;
    // Never train on the round whose pairwise choices are being predicted.
    evaluate(validation,decisions,id=>weight(stats[id]));
    forecast(frozen,batch,decisions);

    const intent = intents[batch.intent] ??= {n:0, rounds:0, concept:0, form:0};
    intent.rounds++;
    for (const cardId of review.order) {
      const row = review.ratings[cardId];
      const s = stats[cardId] ??= {n:0, concept:0, form:0, wins:0, losses:0, first:0, star:0};
      for (const counter of [s,intent]) {
        counter.n++;
        counter.concept += row.concept;
        counter.form += row.form;
      }
      if (cardId===review.winner) s.first++;
      if (row.star) s.star++;
      for (const [field,m] of Object.entries(row.local || {})) {
        if (m.transfer) transfers.push({batchId:batch.id, cardId, zone:m.zone, field,
          intent:m.intent, text:m.text.trim(), ...(m.effect?{effect:m.effect}:{}), ...(m.box?{box:m.box}:{})});
      }
    }
    for (const p of decisions) {
      stats[p[p.choice]].wins++;
      stats[p[p.choice==='left'?'right':'left']].losses++;
    }
  }
  for (const [id,s] of Object.entries(stats)) weights[id] = s.weight = weight(s);
  for (const s of [...Object.values(stats),...Object.values(intents)]) {
    s.concept = mean(s.concept,s.n);
    s.form = mean(s.form,s.n);
  }
  return {rounds:locked.size, transfers, weights, stats, intents, decisive, validation, forecast:frozen};
}

module.exports = {start, check, report, learn};
