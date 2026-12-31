'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {start, check, report, learn} = require('../src/v4/review');

function sample(id = 'first', projectId = 'kettle') {
  const cards = ['arch', 'ring', 'loop', 'cap'].map((id, i) => ({
    id, title: '试制款' + i, zones: i ? ['body'] : ['handle', 'body'],
    signature: {body: i}
  }));
  return {id, projectId, intent: 'balanced', cards};
}

function locked(id, projectId) {
  const batch = sample(id, projectId);
  const review = start(batch);
  review.phase = 3;
  review.winner = 'none';
  review.order = ['arch', 'ring', 'loop', 'cap'];
  review.ratings = {
    arch: {read: '杯身上方是一条长提梁', group: '上提', concept: 5, form: 1, local: {
      mass: {zone: 'handle', intent: 'change', text: '提梁收短', transfer: true},
      section: {zone: 'handle', intent: 'keep', text: '内侧圆滑', transfer: false}
    }},
    ring: {read: '圆提梁', group: ' 上提 ', concept: 1, form: 5, star: true},
    loop: {read: '有侧耳', group: '', concept: 5, form: 3},
    cap: {read: '下部敦实', group: '平放', concept: 4, form: 3, notes: '盖子过厚'}
  };
  review.pairs = [
    {left: 'arch', right: 'ring', choice: 'right', note: '抓取方便'},
    {left: 'ring', right: 'loop', choice: 'tie'},
    {left: 'cap', right: 'arch', choice: 'neither'},
    {left: 'cap', right: 'loop', choice: 'unsure'}
  ];
  return {batch, review};
}

test('新建盲评仅提供匿名顺序和空记录，支持离线浏览器', () => {
  const sandbox = {module: {exports: {}}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/v4/review'), 'utf8'), sandbox);
  const batch = sample();
  const before = structuredClone(batch);
  const draft = JSON.parse(JSON.stringify(sandbox.module.exports.start(batch)));
  assert.deepEqual(draft.order.slice().sort(), batch.cards.map(c => c.id).sort());
  assert.deepEqual(draft, {schema:'formlab.review.4', id: batch.id, phase: 1,
    order: draft.order, ratings: {}, pairs: [], winner: ''});
  assert.deepEqual(check(batch, draft), draft);
  assert.deepEqual(batch, before);
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.module.exports.learn([], batch.projectId))), learn([], batch.projectId));
});

test('匿名阶段必须先写完第一眼印象，打分与首选只能在第二阶段记录', () => {
  const batch = sample();
  const draft = start(batch);
  draft.ratings.arch = {read:'第一眼', group:''};
  assert.doesNotThrow(() => check(batch, draft));
  for (const key of ['form', 'concept', 'notes', 'star', 'local']) {
    const bad = structuredClone(draft);
    bad.ratings.arch[key] = {form:5,concept:4,notes:'有趣',star:true,local:locked().review.ratings.arch.local}[key];
    assert.throws(() => check(batch, bad));
  }
  assert.throws(() => check(batch, {...draft, winner:'none'}));
  assert.throws(() => check(batch, {...draft, pairs:locked().review.pairs}));
  draft.phase = 2;
  assert.throws(() => check(batch, draft));
  for (const id of draft.order) draft.ratings[id] = {read:'第一眼'};
  draft.ratings.arch.read = ' \n ';
  assert.throws(() => check(batch, draft));
  draft.ratings.arch.read = '横向展开';
  assert.doesNotThrow(() => check(batch, draft));
  assert.throws(() => report(batch, draft));
  draft.phase = 3;
  assert.throws(() => check(batch, draft));
  draft.ratings = locked().review.ratings;
  assert.throws(() => check(batch, draft));
  draft.winner = 'none';
  assert.doesNotThrow(() => check(batch, draft));
});

test('跨批次、缺项、重复或伪造的方案及评价均被拒绝', () => {
  const {batch, review} = locked();
  for (const patch of [
    {id:'second'}, {schema:'formlab.review.3'}, {phase:0}, {phase:4},
    {order:['arch','ring','cap','cap']}, {order:['arch','ring','cap']}, {order:['arch','ring','cap','other']},
    {ratings:[]}, {ratings:{...review.ratings, unknown:review.ratings.arch}}, {winner:'other'},
    {pairs: [...review.pairs, {left:'ring',right:'arch',choice:'left'}]},
    {pairs: [{left:'ring',right:'ring',choice:'left'}]}, {pairs: [{left:'cap',right:'extra',choice:'tie'}]},
    {pairs: [{left:'cap',right:'arch',choice:'skip'}]}
  ]) assert.throws(() => check(batch, {...review, ...patch}));
  for (const patch of [{concept:0},{form:6},{form:1.5},{form:'4'},{notes:'a'.repeat(4001)},{star:1},{local:[]},
    {local:{detail:{text:'',zone:'handle',intent:'avoid',transfer:true}}},
    {local:{size:{text:'缩小',zone:'handle',intent:'avoid',transfer:true}}},
    {local:{mass:{text:'错位',zone:'lid',intent:'avoid',transfer:true}}},
    {local:{pose:{text:'调整',zone:'body',intent:'other',transfer:false}}},
    {local:{surface:{text:'平滑',zone:'handle',intent:'keep',transfer:'true'}}}
  ]) {
    const bad = structuredClone(review);
    Object.assign(bad.ratings.arch, patch);
    assert.throws(() => check(batch, bad));
  }
  assert.throws(() => start({...batch, cards:[]}));
  for (const id of ['arch', 'none', '__proto__', 'constructor']) {
    assert.throws(() => start({...batch, cards:[...batch.cards, {id,zones:['body']}]}));
  }
});

test('复盘只统计明确分组，概念均分、造型均分与胜负独立', () => {
  const {batch, review} = locked();
  const result = report(batch, review);
  assert.equal(result.count, 4);
  assert.equal(result.concept, 3.75);
  assert.equal(result.form, 3);
  assert.equal(result.groups, 2);
  assert.equal(result.grouped, 3);
  assert.deepEqual(result.collapsed, [['arch','ring']]);
  assert.equal(result.decisive, 1);
  assert.equal(result.pairs, 4);
  assert.deepEqual(result.preferred, ['ring']);
  assert.equal(result.winner, 'none');
  assert.equal(review.ratings.ring.group, ' 上提 ');
});

test('限定同一项目、去重批次，只有获授权的局部意见能进入下一轮', () => {
  const first = locked();
  const draft = {batch:sample('draft'), review:start(sample('draft'))};
  const foreign = locked('first','lamp');
  foreign.review.ratings.arch.form = 5;
  const before = structuredClone(first);
  const result = learn([first, first, draft, foreign], 'kettle');
  assert.deepEqual(result, learn([first], 'kettle'));
  assert.equal(result.rounds, 1);
  assert.equal(result.decisive, 1);
  assert.equal(result.stats.arch.n, 1);
  assert.equal(result.stats.arch.form, 1);
  assert.equal(result.stats.arch.concept, 5);
  assert.equal(result.intents.balanced.n, 4);
  assert.equal(result.intents.balanced.concept, 3.75);
  assert.equal(result.stats.arch.losses, 1);
  assert.equal(result.stats.ring.wins, 1);
  assert.equal(result.weights.cap, 0);
  assert.equal(result.weights.loop, 0);
  assert.equal(result.stats.ring.star, 1);
  assert.ok(result.weights.arch < 0 && result.weights.ring > 0);
  assert.equal(result.transfers.length, 1);
  assert.deepEqual(result.transfers[0], {batchId:'first',cardId:'arch',zone:'handle',
    field:'mass',intent:'change',text:'提梁收短'});
  assert.ok(!JSON.stringify(result).includes('内侧圆滑'));
  assert.deepEqual(first, before);
  const updated = structuredClone(first);
  updated.review.ratings.arch.local.mass.transfer = false;
  updated.review.ratings.arch.concept = 1;
  const revised = learn([first,updated], 'kettle');
  assert.equal(revised.transfers.length, 0);
  assert.equal(revised.stats.arch.n, 1);
  assert.deepEqual(revised.weights, result.weights);
  assert.throws(() => learn([{batch:first.batch, review:{...first.review,id:'second'}}], 'kettle'));
});

test('预测验证只使用前轮数据，未见、同分、弃权不算命中', () => {
  const first = locked();
  const second = locked('second');
  second.review.pairs.push({left:'arch', right:'loop', choice:'left'});
  second.review.pairs.find(p=>p.left==='cap' && p.right==='loop').choice='right';
  const {validation:v} = learn([first,second], 'kettle');
  assert.equal(v.unseen, 1);
  assert.equal(v.tested, 2);
  assert.equal(v.ties, 1);
  assert.equal(v.hits, 1);
  assert.equal(v.accuracy, .5);
  const rounds = Array.from({length:40}, (_,i) => locked('test'+i));
  for (const trial of rounds) trial.review.winner = 'ring';
  const learned = learn(rounds,'kettle');
  assert.ok(Object.values(learned.weights).every(w=>Math.abs(w)<=1));
  assert.equal(learned.stats.ring.first, 40);
  assert.equal(learned.validation.hits, 39);
  assert.equal(learn([], 'kettle').validation.accuracy, null);
});

test('综合预测使用开始评审前封存的顺序，区分历史偏好与综合排序', () => {
  const a = locked(), b = locked('second');
  a.batch.ranking = ['loop','ring','cap','arch'];
  b.batch.ranking = ['loop','arch','ring','cap'];
  assert.equal(report(a.batch,a.review).forecast.accuracy, 1);
  assert.equal(report(b.batch,b.review).forecast.accuracy, 0);
  const {forecast, validation} = learn([a,b], 'kettle');
  assert.deepEqual(forecast, {tested:2,hits:1,unseen:0,ties:0,accuracy:.5});
  assert.deepEqual(validation, {tested:1,hits:1,unseen:1,ties:0,accuracy:1});
  b.batch.ranking = ['loop','arch','ring','ring'];
  assert.throws(() => check(b.batch,b.review));
});

test('六个层次的点评分别授权，保留意图、方案和部位，局部不会改写整体权重', () => {
  const trial = locked();
  const previous = learn([trial], 'kettle').weights;
  const fields = ['pose','mass','proportion','section','surface','detail'];
  trial.review.ratings.arch.local = Object.fromEntries(fields.map((field,i)=>[
    field, {zone:i%2?'handle':'body', intent:['change','keep','avoid'][i%3],
      text:' 记录' + i, transfer:i!==2}
  ]));
  const result = learn([trial], 'kettle');
  assert.deepEqual(result.transfers.map(m=>[m.field,m.zone,m.intent,m.text]), [
    ['pose','body','change','记录0'], ['mass','handle','keep','记录1'],
    ['section','handle','change','记录3'], ['surface','body','keep','记录4'],
    ['detail','handle','avoid','记录5']
  ]);
  assert.deepEqual(result.weights,previous);
  assert.equal(result.forecast.unseen,1);
  assert.equal(result.forecast.accuracy,null);
});
