'use strict';

// A compact, serializable memory of a single project's reviewed forms. All
// weights below are fixed design choices, never selected using validation labels.
const MODEL = 'formlab/4.1-neighbours-v1';
const LIMIT = 4;
const round6 = x => Math.round(x*1e6)/1e6;
const token = x => typeof x==='string' && x.trim().length>0;
const identity = x => token(x) || Number.isSafeInteger(x);
const labels = xs => Array.isArray(xs) ? [...new Set(xs.filter(token))].sort() : [];

function geometry(item) {
  const out = {traits:labels(item.traits), zones:labels(item.zones)};
  for (const key of ['root','family','intent','goal','view']) {
    if (token(item[key])) out[key] = item[key];
  }
  return out;
}

function overlap(a,b) {
  const common = a.filter(t=>b.includes(t)).length;
  return common ? common / (a.length+b.length-common) : 0;
}

// An optional finer descriptor shares its parent's weight only when observed
// on both sides. A common work area or viewing angle alone never transfers taste.
function match(a,b) {
  const same = key => Boolean(a[key] && a[key]===b[key]);
  const detail = (main,extra) => a[extra] && b[extra]
    ? (Number(same(main))+Number(same(extra)))/2 : Number(same(main));
  const traits = overlap(a.traits,b.traits);
  if (!traits && !same('root') && !same('family')) return 0;
  return (40*traits + 25*detail('root','family') + 15*overlap(a.zones,b.zones)
    + 10*detail('intent','goal') + 10*Number(same('view'))) / 100;
}
function similarity(a,b) {
  return match(geometry(a),geometry(b));
}

function clean(rows) {
  if (!Array.isArray(rows)) throw new TypeError('评审记录必须为数组');
  const seen = new Set();
  return rows.map(row=>{
    if (!row || !identity(row.id) || !identity(row.round))
      throw new TypeError('缺少轮次或方案编号');
    const key = JSON.stringify([String(row.round),String(row.id)]);
    if (seen.has(key)) throw new Error('同一轮次的同一方案不能重复计入');
    seen.add(key);
    const out = {id:row.id,round:row.round,...geometry(row)};
    for (const field of ['form','concept']) {
      if (!Number.isFinite(row[field]) || row[field]<1 || row[field]>5)
        throw new TypeError('概念与造型评分均须在 1 至 5 之间');
      out[field] = row[field];
    }
    for (const field of ['wins','losses']) {
      const n = row[field] ?? 0;
      if (!Number.isSafeInteger(n) || n<0) throw new TypeError('胜负次数须为非负整数');
      out[field] = n;
    }
    for (const field of ['star','first']) {
      const value = row[field] ?? false;
      if (typeof value!=='boolean') throw new TypeError('入选与首选状态须为布尔值');
      out[field] = value;
    }
    return out;
  });
}

function modelFor(rows) {
  const count = rows.length;
  // Two neutral observations regularize the project mean when history is short.
  const prior = field => rows.reduce((s,r)=>s+r[field],6)/(count+2);
  return {schema:MODEL, count, prior:prior('form'), conceptPrior:prior('concept'), rows};
}

function fit(rows) {
  return modelFor(clean(rows));
}

function predict(model,candidate) {
  if (model?.schema!==MODEL || !Array.isArray(model.rows)) throw new TypeError('审美模型版本不匹配');
  const probe = geometry(candidate);
  const matches = model.rows.map(row=>({row,sim:match(probe,row)}))
    .filter(m=>m.sim>0).sort((a,b)=>b.sim-a.sim);
  if (!matches.length) return {
    estimate:null, conceptEstimate:null, adjustment:0, confidence:0, support:0,
    neighbours:0, evidence:[], formAdjustment:0, pairAdjustment:0, selectionAdjustment:0
  };
  // Ties crossing the cut share the remaining slots, so row order cannot
  // decide the result. Evidence is a sample of up to four contributing rows.
  const cutoff = matches[Math.min(LIMIT,matches.length)-1].sim;
  const kept = matches.filter(m=>m.sim>=cutoff);
  const above = kept.filter(m=>m.sim>cutoff).length;
  const fraction = Math.min(1,(LIMIT-above)/(kept.length-above));
  let support=0, form=0, concept=0, pair=0, selection=0;
  for (const {row,sim} of kept) {
    const w = sim*sim * (sim===cutoff ? fraction : 1);
    support += w;
    form += w*row.form;
    concept += w*row.concept;
    // A first choice already includes the shortlist vote. Each item's pair
    // signal is bounded even if it was compared many times.
    pair += w*(row.wins-row.losses)/(row.wins+row.losses+2);
    selection += w*(row.first ? 1 : row.star ? .5 : 0);
  }
  // Support in equivalent perfect matches. Confidence is the shrinkage
  // coefficient of local evidence, not a probability of guessing correctly.
  const confidence = support/(support+2);
  const estimate = (form+2*model.prior)/(support+2);
  const conceptEstimate = (concept+2*model.conceptPrior)/(support+2);
  const formAdjustment = .8*(estimate-model.prior);
  const pairAdjustment = .15*pair/(support+2);
  const selectionAdjustment = .05*selection/(support+2);
  const adjustment = Math.max(-1,Math.min(1,formAdjustment+pairAdjustment+selectionAdjustment));
  const evidence = kept.slice(0,LIMIT).map(({row,sim})=>({
    id:row.id, round:row.round, similarity:round6(sim), form:row.form, concept:row.concept
  }));
  return {
    estimate:round6(estimate), conceptEstimate:round6(conceptEstimate), adjustment:round6(adjustment),
    confidence:round6(confidence), support:round6(support), neighbours:kept.length, evidence,
    formAdjustment:round6(formAdjustment), pairAdjustment:round6(pairAdjustment),
    selectionAdjustment:round6(selectionAdjustment)
  };
}

// Run on one fixed review batch. Strip comparative signals from every fold:
// even a retained item's win count or top-pick flag can reveal a held result.
function validate(rows) {
  const data = clean(rows).map(r=>({...r,first:false,star:false,wins:0,losses:0}));
  const count = data.length;
  let error=0, baseError=0, covered=0;
  let pairs=0, sameRating=0, hits=0, ties=0, unseen=0;
  const holdOut = (i,j) => data.filter((_,k)=>k!==i && k!==j);
  for (let i=0;i<count && count>=2;i++) {
    const a = data[i];
    const train = holdOut(i);
    const baseline = train.reduce((s,r)=>s+r.form,0)/train.length;
    const prediction = predict(modelFor(train),a).estimate;
    if (prediction!==null) covered++;
    // The fallback is included in MAE, so abstentions cannot improve it by
    // removing the hardest cases. Both models are measured on the same rows.
    error += Math.abs(a.form-(prediction ?? baseline));
    baseError += Math.abs(a.form-baseline);
    for (let j=i+1;j<count;j++) {
      const b = data[j];
      if (a.form===b.form) { sameRating++; continue; }
      pairs++;
      const fold = modelFor(holdOut(i,j));
      const x = predict(fold,a).estimate;
      const y = predict(fold,b).estimate;
      if (x===null || y===null) unseen++;
      else if (x===y) ties++;
      else if ((x-y)*(a.form-b.form)>0) hits++;
    }
  }
  const tested = pairs-ties-unseen;
  return {
    count, covered, coverage:count ? covered/count : 0,
    mae:count>=2 ? error/count : null, baselineMae:count>=2 ? baseError/count : null,
    sameRating, pairs, tested, hits, ties, unseen, accuracy:tested ? hits/tested : null,
    pairCoverage:pairs ? tested/pairs : 0
  };
}

module.exports = {fit,predict,validate,similarity};
