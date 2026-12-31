'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const core = require('../src/v4/core');
const cli = require.resolve('../src/v4/cli');

function execute(args,input,valid=true) {
  const proc = spawnSync(process.execPath,[cli,...args],{
    encoding:'utf8', input: typeof input === 'string' ? input : JSON.stringify(input)
  });
  if (!valid) {
    assert.notEqual(proc.status,0);
    assert.equal(proc.stdout,'');
    assert.ok(proc.stderr.trim());
    return proc.stderr;
  }
  assert.equal(proc.status,0,proc.stderr);
  return proc.stdout;
}

function record() {
  const draft = JSON.parse(execute(['prepare','-'],{intent:'motion', memory:true}));
  const {batch,review} = core.restore(draft).draft;
  const preferred = batch.cards[0];
  for (const c of batch.cards) {
    review.ratings[c.id] = {read:'试验观察',group:'同一组',concept:4,form:2,
      notes:'私人备忘仅汇总分数'};
  }
  review.ratings[preferred.id].local = {
    detail:{zone:preferred.zones[0], text:'注意试制公差',intent:'change',transfer:true},
    mass:{zone:preferred.zones[0], text:'原始记录只留在工作台',intent:'keep',transfer:false}
  };
  review.pairs = [{left:preferred.id, right:batch.cards[1].id,choice:'left',note:'内部配对意见'}];
  review.winner = 'none';
  review.phase = 3;
  return core.serialize([core.lock(batch,review)],null,batch.opts);
}

test('4.0 CLI 能从设置推导六层造型，为指定方案生成任务书', () => {
  const opts = JSON.parse(execute(['example']));
  const b = JSON.parse(execute(['develop','-'],'\uFEFF'+JSON.stringify(opts)));
  assert.equal(b.cards.length,5);
  assert.deepEqual(b.ranking,core.develop(opts).ranking);
  const c = b.cards[0];
  const prompt = execute(['prompt',c.id,'-'],opts);
  assert.equal(prompt.trim(),core.prompt(b,c).trim());
  for (const k of Object.keys(core.layers)) assert.ok(prompt.includes(c[k]));
  for (const lock of core.project.keep) assert.ok(prompt.includes(lock));
  execute(['prompt','unknown','-'],opts,false);
  execute(['develop','-'],{intent:'not-an-intent'},false);
  execute(['develop','-'],{limits:{unknown:2}},false);
  execute(['develop','-'],{badOption:true},false);
  execute(['develop','-'],'{oops',false);
  execute(['report'],undefined,false);
});

test('4.0 CLI 可生成待评记录，未提交和被篡改的记录无法复盘', () => {
  const draft = JSON.parse(execute(['prepare']));
  assert.equal(core.restore(draft).draft.review.phase,1);
  assert.equal(draft.history.length,0);
  execute(['report','-'],draft,false);
  execute(['next','-'],draft,false);
  const archive = record();
  archive.history[0].ranking.reverse();
  execute(['report','-'],archive,false);
  const limits=Object.fromEntries(Object.keys(core.project.parts).map(z=>[z,0]));
  execute(['prepare','-'],{limits},false);
});

test('4.0 CLI 区分两种预测与首选，下一轮任务书只取获准局部意见', () => {
  const archive = record();
  const report=JSON.parse(execute(['report','-'],archive));
  assert.equal(report.rounds.length,1);
  assert.equal(report.rounds[0].concept,4);
  assert.equal(report.rounds[0].form,2);
  assert.equal(report.rounds[0].winner,'none');
  assert.equal(report.learning.forecast.tested,1);
  assert.equal(report.learning.validation.unseen,1);
  const result=JSON.parse(execute(['next','-'],archive));
  assert.equal(result.batch.intent,'motion');
  assert.equal(result.tasks.length,result.batch.cards.length);
  assert.ok(result.tasks.some(t=>t.prompt.includes('注意试制公差')));
  assert.ok(!/原始记录只留在工作台|私人备忘仅汇总分数|内部配对意见/.test(JSON.stringify({result,report})));
  archive.opts.memory = false;
  const reset = JSON.parse(execute(['next','-'],archive));
  assert.ok(!JSON.stringify(reset).includes('注意试制公差'));
  assert.ok(reset.batch.cards.every(c=>c.affinity===0));
});

test('4.0 CLI 核查各方向和局部余量边界', () => {
  const audit = JSON.parse(execute(['audit']));
  assert.equal(audit.ok,true);
  assert.equal(audit.intents.length,5);
  assert.equal(audit.zeroClearance,0);
  assert.equal(audit.limits.length,5);
  for (const {count,minDistance,pairs} of audit.intents) {
    assert.equal(count,5);
    assert.equal(pairs,10);
    assert.ok(minDistance>=.33);
  }
});

test('4.0 CLI 可接续已锁定的评审，保留旧轮次，不覆盖现有草稿', () => {
  const archive = record();
  const continued = JSON.parse(execute(['resume','-'],archive));
  assert.deepEqual(continued.history,archive.history);
  const {draft} = core.restore(continued);
  assert.equal(draft.review.phase,1);
  assert.notEqual(draft.batch.serial,archive.history[0].serial);
  assert.ok(draft.batch.cards.some(c=>c.feedback.length>0));
  execute(['resume','-'],continued,false);
});
