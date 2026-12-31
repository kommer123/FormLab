'use strict';
const observations = require('./observations.json');
const history = require('../studio/rules.json');

// Authored observations carry the known conditions, the convention to contest
// and any subset of the six lenses below. Each operator turns one lens into an
// open question and a falsification task. No routes, shapes or solved concepts
// are supplied to the generator. Research references are method provenance,
// never evidence that a station user actually experiences a suspected issue.
const lenses = {
  triz: {
    name:'TRIZ 分离', source:'https://github.com/Antropocosmist/triz-engineering-solver/blob/main/resources/separation_principles.md',
    fields:['情境','对象','要求甲','要求乙','分离条件'],
    apply:([scene,part,a,b,by])=>({
      question:scene+'，'+part+'怎样既能'+a+'，又能'+b+'？',
      experiment:'按'+by+'分开观察这两种需求，再交换条件。若两边的任务都未受影响，撤销这组矛盾。',
      separation:by
    })
  },
  reframe: {
    name:'问题重构', source:'https://doi.org/10.1016/S0142-694X(01)00009-6',
    fields:['先前角色','新角色','新任务'],
    apply:([a,b,task])=>({
      question:'把评判者从'+a+'换成'+b+'，'+task+'？',
      experiment:'先请'+b+'独立指出困难发生的时刻，再向'+a+'核实。若两者的关键动作相同，继续寻找不同的任务。'
    })
  },
  meaning: {
    name:'意义创新', source:'https://doi.org/10.1016/j.indmarman.2012.11.012',
    fields:['感受','关键时刻','未知体验'],
    apply:([experience,moment,unknown])=>({
      question:'若希望传达'+experience+'，'+moment+'，'+unknown+'？',
      experiment:'隐去设计说明，请人在同一时刻描述所见，再检查有多少人自发提到与「'+experience+'」相符或相反的感受。'
    })
  },
  ck: {
    name:'C-K 知识扩展', source:'https://doi.org/10.1017/dsj.2025.10045',
    fields:['惯例','未知作用'],
    apply:([custom,unknown])=>({
      question:'先放下「'+custom+'」这一假定，'+unknown+'？',
      experiment:'保留结构条件，寻找一例「'+custom+'」不成立的使用情境。若必须改动固定条件，将该分支留待复核。',
      convention:custom
    })
  },
  material: {
    name:'材料与形式', source:'https://diopd.org/prana-your-luminous-meditation-assistant/',
    fields:['材料或环境变化','未知现象'],
    apply:([change,effect])=>({
      question:'如果'+change+'，'+effect+'？',
      experiment:'固定视点与其余条件，只比较「'+change+'」发生前后，检查最先改变的可见边界及恢复后是否仍有差异。'
    })
  },
  evolution: {
    name:'原型重组', source:'https://doi.org/10.1017/pds.2022.43',
    fields:['关联观察编号','任务甲','任务乙','共同问题'],
    apply:([peer,a,b,relation])=>({
      question:'把「'+a+'」和「'+b+'」放在一起看，'+relation+'？',
      experiment:'分别推演两次任务，再把其中一次依赖的条件移去。若另一次依然不受影响，保留两条独立路线。',
      peer
    })
  }
};
const valid = value=>typeof value==='string' && Boolean(value.trim());
const conceptual = ['premise','concept','fit','novelty'];
const intent = {keep:'保留',change:'修改',avoid:'避免'};

// A local quote is not a verdict on every concept for that zone. Attach the
// evidence to the relevant stage, with intent intact. Never count a transfer as
// a vote or aggregate scores across unrelated concept families.
function recall(zone,family,transfers,preferences) {
  const related = transfers.filter(t=>t?.zones?.includes(zone) && valid(t.text) &&
    Object.hasOwn(intent,t.intent) && (!family || !t.family || t.family===family));
  const followUp = related.filter(t=>['premise','claim'].includes(t.field)).map(t=>({
    ...t,probe:'你曾希望'+intent[t.intent]+'「'+t.text+'」。放到这次使用条件中，哪一部分仍然适用？'
  }));
  const formNotes = related.filter(t=>['principle','mass','section','surface','detail','cmf'].includes(t.field));
  const signals = preferences.filter(p=>family && p?.key===family && conceptual.includes(p.axis)
    && Number.isFinite(p.score) && p.score>=1 && p.score<=5 && Number.isInteger(p.n) && p.n>0);
  // Neutral prior of two reviews per axis. A small amount of feedback can
  // reorder prompts but never remove an opportunity or vote on a physical form.
  const priority = signals.reduce((a,p)=>a+(p.score-3)*p.n/(p.n+2),0)/conceptual.length;
  return {followUp,formNotes,signals,priority};
}

function discover({observations:input=observations,rules=history,transfers=[],preferences=[],families={}}={}) {
  const byRule = new Map(rules.map(rule=>[rule.key,rule]));
  const index = new Map();
  for(const o of input) {
    if(!o || ![o.id,o.zone,o.source,o.fixed,o.assumption,o.check].every(valid) ||
        o.id.includes('.') || index.has(o.id) || !Object.hasOwn(lenses,o.primary) || !o[o.primary])
      throw Error('观察记录缺失、编号重复或主方法无效');
    index.set(o.id,o);
  }
  const out=[];
  for(const o of input) {
    const evidence = Array.from(new Set(o.evidence||[])).filter(k=>byRule.has(k));
    const basis = evidence.map(k=>{
      const {key,origin,quote,mode} = byRule.get(k);
      return {key,origin,quote,mode};
    });
    const family = families[o.id] || o.family || null;
    const memory = recall(o.zone,family,transfers,preferences);
    const methods = [o.primary,...Object.keys(lenses).filter(m=>m!==o.primary && o[m])];
    for(const methodId of methods) {
      const lens=lenses[methodId], data=o[methodId], primary=methodId===o.primary;
      if(!Array.isArray(data) || data.length!==lens.fields.length || !data.every(valid))
        throw Error(o.id+' 的'+lens.name+'需要'+lens.fields.join('、'));
      const prompt=lens.apply(data);
      let related=null;
      if(methodId==='evolution') {
        const peer=index.get(prompt.peer);
        if(!peer || peer===o) {
          if(primary)throw Error('原型重组需要另一条可核实的观察记录');
          continue;
        }
        related={id:peer.id,source:peer.source,zone:peer.zone,fixed:peer.fixed,assumption:peer.assumption};
      }
      out.push({id:primary?o.id:o.id+'.'+methodId,observationId:o.id,primary,zone:o.zone,method:lens.name,
        methodId,methodSource:lens.source,source:o.source,fixed:o.fixed,assumption:o.assumption,check:o.check,
        status:'待验证',evidence,basis,related,family,...memory,...prompt});
    }
  }
  return out.sort((a,b)=>b.priority-a.priority || Number(b.primary)-Number(a.primary));
}

module.exports={discover,observations};
