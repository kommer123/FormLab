'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {fit, predict, validate, similarity} = require('../src/v41/learning');

function example(id, form, patch = {}) {
  return {id, round:'synthetic', root:'a', intent:'i', view:'v', zones:['z','w'], traits:['x','y'], form, concept:3, ...patch};
}
const other = {root:'b', intent:'j', view:'u', zones:['w','q'], traits:['s','t']};
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a+' vs '+b);

test('4.1 / similarity uses form evidence, not names, order, ratings or common context alone', () => {
  const a = example('U', 1), b = example('V', 4, {traits:['x','x','y'], title:'V', zones:['w','z']});
  close(similarity(a,b), 1);
  close(similarity(a,{...a, ...other, zones:a.zones, view:a.view, intent:a.intent}), 0);
  const c = {...b, root:'b', traits:['x','q']};
  close(similarity(a,c), .4/3 + .15 + .1 + .1);
  close(similarity(a,c), similarity(c,a));
  close(similarity({...a,family:'k',goal:'g'},{...b,family:'h',goal:'f'}), .825);
  close(similarity({...a,family:'k',goal:'g'},b), 1);
});

test('4.1 / snapshot runs in a bare browser module with a JSON round trip', () => {
  const context = {module:{exports:{}}};
  require('node:vm').runInNewContext(require('node:fs').readFileSync(require.resolve('../src/v41/learning'),'utf8'),context);
  const {fit,predict} = context.module.exports;
  const original = [example('U',5,{text:'do-not-store'}), example('V',1,other)];
  const model = fit(original);
  const probe = example('probe',1);
  const before = predict(model,probe);
  original[0].traits.pop();
  original[0].form = 1;
  assert.ok(!JSON.stringify(model).includes('do-not-store'));
  assert.equal(JSON.stringify(predict(JSON.parse(JSON.stringify(model)),probe)), JSON.stringify(before));
  assert.ok(before.estimate>3 && before.estimate<5);
  assert.equal(before.evidence.length,1);
  assert.equal(before.evidence[0].id,'U');
  assert.equal(before.support,1);
  assert.ok(before.confidence>0 && before.confidence<1);
  assert.ok(before.adjustment>0 && before.adjustment<=1);
  assert.ok(predict(model,other).adjustment<0);
});

test('4.1 / unknown forms abstain and concept ratings do not re-enter the form score', () => {
  const a = example('a', 4, {concept:1});
  for (const model of [fit([]),fit([a])]) {
    const result = predict(model,other);
    assert.equal(result.estimate,null);
    assert.equal(result.conceptEstimate,null);
    assert.equal(result.adjustment,0);
    assert.equal(result.confidence,0);
    assert.deepEqual(result.evidence,[]);
  }
  const x = predict(fit([a]),a), y = predict(fit([{...a, concept:5}]),a);
  assert.equal(x.estimate,y.estimate);
  assert.equal(x.adjustment,y.adjustment);
  assert.ok(x.conceptEstimate<y.conceptEstimate);
});

test('4.1 / ties at evidence cutoff are exchangeable and explicit choices have bounded effect', () => {
  const rows = [1,2,3,4,5,3].map((form,i) => example(i,form));
  const probe = rows[0];
  const score = patch => predict(fit(rows.map(r=>({...r,...patch}))),probe);
  const simple = score({});
  assert.ok(simple.evidence.length<=4);
  close(simple.estimate,3);
  close(predict(fit([...rows].reverse()),probe).estimate,simple.estimate);
  assert.ok(score({wins:3}).adjustment > simple.adjustment);
  assert.ok(score({losses:3}).adjustment < simple.adjustment);
  assert.ok(score({first:true}).adjustment > score({star:true}).adjustment);
  assert.equal(score({first:true}).adjustment,score({first:true,star:true}).adjustment);
  assert.ok(Math.abs(score({wins:99999,first:true,form:5}).adjustment)<=1);
});

test('4.1 / leave one out and leave both out exclude own labels and relative choices', () => {
  const rows = [example(1,4),example(2,5),example(3,2,other),example(4,1,other)];
  const v = validate(rows);
  assert.deepEqual(validate(rows.map((r,i)=>({...r,first:i===0,star:true,wins:i,losses:4-i}))),v);
  const errors = rows.map((r,i) => {
    const train = rows.filter((_,j)=>j!==i);
    return Math.abs(predict(fit(train),r).estimate-r.form);
  });
  close(v.mae, errors.reduce((a,b)=>a+b,0)/rows.length);
  close(v.baselineMae,2);
  assert.equal(v.count,4);
  assert.equal(v.pairs,6);
  assert.equal(v.unseen,2);
  assert.equal(v.hits,4);
  assert.equal(v.tested,4);
  assert.equal(v.accuracy,1);
  assert.equal(v.coverage,1);
  // If the held pair is left in training, this deliberately reversed pair will look right.
  const reverse = [example(1,5),example(2,1),example(3,1,other),example(4,5,other)];
  const anti = validate(reverse);
  assert.equal(anti.hits,0);
  assert.equal(anti.sameRating,2);
  assert.equal(anti.tested,2);
  assert.equal(anti.accuracy,0);
});

test('4.1 / ties, missing matches and tiny folds never masquerade as wins', () => {
  for (const rows of [[],[example(1,3)]]) {
    const v = validate(rows);
    assert.equal(v.mae,null);
    assert.equal(v.baselineMae,null);
    assert.equal(v.accuracy,null);
  }
  const tied = validate([example(1,3),example(2,4),example(3,4)]);
  assert.equal(tied.pairs,2);
  assert.equal(tied.ties,2);
  assert.equal(tied.sameRating,1);
  assert.equal(tied.accuracy,null);
  const sparse = validate([example(1,4),example(2,1,other)]);
  assert.equal(sparse.coverage,0);
  assert.equal(sparse.mae,sparse.baselineMae);
  assert.equal(sparse.unseen,1);
  assert.equal(sparse.accuracy,null);
});

test('4.1 / fit rejects out-of-range labels, duplicate identities and invalid comparisons', () => {
  const r = example('a',4);
  for (const patch of [{form:0},{concept:NaN},{form:6},{wins:-1},{losses:2.5},{first:'false'}])
    assert.throws(()=>fit([{...r,...patch}]));
  assert.throws(()=>fit([r,r]));
  assert.doesNotThrow(()=>fit([r,{...r,round:'next'}]));
});
