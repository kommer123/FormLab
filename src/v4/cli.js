'use strict';

const fs = require('node:fs');
const {randomUUID} = require('node:crypto');
const core = require('./core');

const help = [
  '在项目根目录运行 node src/v4/cli.js 并指定以下命令。文件参数可用 - 代表标准输入。',
  '  example                         输出虚构任务的设置模板',
  '  develop [设置.json]             生成整机方案、取舍和排序',
  '  prompt 方案ID [设置.json]       生成该方案的纯文字任务书',
  '  prepare [设置.json]             生成空白盲评档案，可在工作台导入',
  '  report 工作台.json              复核已锁定的盲评和预测',
  '  next 工作台.json [设置.json]    按已锁定记录生成下轮方案和任务书',
  '  resume 工作台.json [设置.json]  保留已锁定记录并生成新盲评档案',
  '  audit                           核查五种意图、几何差异和内退限制',
  '只从本机读取数据。输出可能含个人资料，盲评结束前不要展示排序。'
].join('\n');

function read(file) {
  if (!file) throw Error('请提供 JSON 文件名');
  const raw = fs.readFileSync(file === '-' ? 0 : file,'utf8');
  try {return JSON.parse(raw.replace(/^\uFEFF/,''));}
  catch {throw Error('无法读取 JSON，请检查文件格式和 UTF-8 编码。');}
}

// A new direction has its own default viewpoint. Keep previously measured
// allowances unless the operator explicitly supplies a replacement value.
function options(file,base={}) {
  const patch=file ? read(file) : {};
  const allowed = Object.keys(core.settings());
  const object = v => v && typeof v==='object' && !Array.isArray(v);
  if (!object(patch) || Object.keys(patch).some(k=>!allowed.includes(k)))
    throw Error('设置内容有误，可用 example 查看支持的字段。');
  if (Object.hasOwn(patch,'limits') && !object(patch.limits))
    throw Error('请按部位提供内退上限。');
  const reset=patch.intent && patch.intent!==base.intent ? {topic:'',view:undefined} : {};
  return core.settings({...base,...reset,...patch,limits:{...base.limits,...patch.limits}});
}

function load(file) {
  const {history,opts,draft}=core.restore(read(file));
  if (!history.length) throw Error('还没有已锁定的评审。请先完成一轮盲评再导出工作台。');
  return {history,opts,draft};
}

function prepare(file,archive) {
  const {history,opts,draft} = archive ? load(archive) : {history:[], opts:{}};
  if (draft) throw Error('档案中还有未完成的盲评，请先在工作台完成。');
  if (history.length >= 200) throw Error('已有 200 轮记录，请保留原档案并新建工作台。');
  const batch=core.develop(options(file,opts),history,randomUUID());
  if (batch.cards.length<2) throw Error('可评方案不足两款，请先核对局部限制。');
  return core.serialize(history, {batch, review:core.review.start(batch)}, batch.opts);
}

function report(file) {
  const {history} = load(file);
  return {
    rounds:history.map(({batch,review})=>({
      id:batch.id, intent:batch.intent, ...core.review.report(batch,review)
    })),
    learning:core.review.learn(history,core.project.id)
  };
}

function taskAdvice(previous) {
  if (!previous) return '按本次目标重新比较六层关系，不假定已有偏好。';
  if (previous.concept>=4 && previous.form<=2) return '保留原本的目标，换一种体块关系再推一遍。';
  if (previous.concept<=2 && previous.form>=4) return '这次外形得到认可，先重新检查它适合解决哪个问题。';
  if (previous.concept<=2 && previous.form<=2) return '先核实观察，尝试另一个相反的整机安排。';
  if (previous.concept>=4 && previous.form>=4) return '去掉最醒目的次要特征，检查主要形体能否继续表达目标。';
  return '证据尚不明确，先对照另一种主次关系。';
}

function next(file,config) {
  const {history,opts} = load(file);
  const batch = core.develop(options(config,opts),history);
  const prior = batch.opts.memory
    ? history.findLast(r=>r.batch.intent===batch.intent) : null;
  return {
    batch,
    tasks:batch.cards.map(c=>({
      id:c.id,
      advice:taskAdvice(prior?.review.ratings[c.id]),
      countertest:c.opposite,
      prompt:core.prompt(batch,c)
    }))
  };
}

function audit() {
  const {project,develop}=core;
  const zones = Object.keys(project.parts);
  const validCard = c => Object.keys(core.layers).every(k=>c[k]?.trim())
    && !c.blocked.length && c.zones.every(z=>zones.includes(z))
    && c.profiles.length>0 && c.profiles.every(p=>p.stations.length>0 &&
      p.stations.every(s=>s.ratio>=0 && s.ratio<=1 &&
        (p.depth===null ? s.mm===null : Number.isFinite(s.mm) && s.mm>=0 && s.mm<=p.depth)));
  const intents = Object.keys(core.lenses).map(intent=>{
    const batch=develop({intent}), {cards}=batch;
    const distances=cards.flatMap((a,i)=>cards.slice(i+1).map(b=>core.diff(a,b).distance));
    const minDistance=distances.length ? Math.min(...distances) : null;
    const ok=cards.length===5 && minDistance>=.33 && cards.every(c=>validCard(c) &&
      c.pending.length && project.keep.every(line=>core.prompt(batch,c).includes(line)));
    return {intent, count:cards.length, pairs:distances.length, minDistance,
      pending:cards.filter(c=>c.pending.length>0).length, ok};
  });
  const limits=zones.map(zone=>{
    const {cards,skipped}=develop({limits:{[zone]:0}});
    return {zone,remaining:cards.length,blocked:skipped.filter(x=>x.blocked).length,
      ok:cards.every(c=>!c.zones.includes(zone) && validCard(c))};
  });
  const withDepth = n => develop({limits:Object.fromEntries(zones.map(z=>[z,n]))}).cards;
  const zeroClearance = withDepth(0).length;
  const measured = withDepth(8); // Synthetic fixture. No assumption about the actual product.
  const profileBounds = measured.length>0 && measured.every(c=>validCard(c) &&
    !c.pending.length && c.profiles.every(p=>p.depth===8));
  return {ok:intents.every(t=>t.ok) && limits.every(t=>t.ok) && !zeroClearance && profileBounds,
    intents, limits, zeroClearance, profileBounds, keep:project.keep,
    scope:'最小差异来自已声明的体块关系。内退边界使用模拟量，仅验证推导规则。真实净空、装配、可见性和个人偏好仍须分别核验。'};
}

function run(args) {
  const [cmd,a,b] = args;
  const counts = {example:[0,0],develop:[0,1],prompt:[1,2],prepare:[0,1],report:[1,1],next:[1,2],resume:[1,2],audit:[0,0]};
  if (!cmd || cmd==='help' || cmd==='--help') return help;
  if (!Object.hasOwn(counts,cmd)) throw Error(help);
  const [min,max] = counts[cmd];
  if (args.length-1<min || args.length-1>max || (a==='-' && b==='-')) throw Error(help);
  switch(cmd) {
    case 'example': return core.settings({intent:'calm',topic:'从园路经过时，先看到安静连贯的机身。'});
    case 'develop': return core.develop(options(a));
    case 'prompt': {
      const batch=core.develop(options(b));
      const card=batch.cards.find(c=>c.id===a);
      if (!card) throw Error('未找到已入选的方案，请用 develop 核对方案 ID 和受限原因。');
      return core.prompt(batch,card);
    }
    case 'prepare': return prepare(a);
    case 'resume': return prepare(b,a);
    case 'report': return report(a);
    case 'next': return next(a,b);
    case 'audit': return audit();
  }
}

module.exports={run};
if (require.main===module) {
  try {
    const data=run(process.argv.slice(2));
    process.stdout.write((typeof data==='string'?data:JSON.stringify(data,null,2))+'\n');
    if (data?.ok===false) process.exitCode=1;
  } catch(err) {
    console.error(err.message);
    process.exitCode=1;
  }
}
