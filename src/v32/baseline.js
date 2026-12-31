'use strict';

// Run the original 3.1 solver against the supplied demonstration rules.
// The Chinese text is a GPT-authored synthesis of the two routes per card.
// Both must still appear in the original solver's shortlist WITHOUT any forced
// focus. The contribution of optional rules is recorded separately.
const rules = require('../studio/rules.json');
const cards = require('./baseline.json');
const model = require('../engine')({
  goals:require('../goals.json'), principles:require('../principles.json'),
  ops:require('../ops.json'), ...require('../contexts'), evidence:require('../evidence'),
  caseStudies:require('../cases.json')
},require('../profiles'));
const studio = require('../studio/model')(model, require('../studio/history.json'), rules,
  require('../studio/ideas.json'),require('../studio/references.json'));

function derive(spec,state) {
  const [zone,role,goal,secondary,choice] = spec.split(' ');
  const request = {zone,role,goal,secondary};
  const preference = studio.learn(state,zone).preference;
  const r = model.derive({...request,preference});
  const shortlist = r.routes.map(t=>t.principle.id+'-'+t.op.id);
  const rank = shortlist.indexOf(choice);
  if (r.version !== '3.1' || rank < 0) throw Error('原始推导候选已变化，请复核 '+spec);
  const t = r.routes[rank], pid=t.principle.id, oid=t.op.id;
  const activeRules = rules.filter(rule=>
    (rule.scope==='all'||rule.scope.split(' ').includes(zone)) &&
    [...rule.boost,...rule.penalty].some(id=>id===pid||id===oid)
  ).map(rule=>rule.key);
  return {
    request, id:t.id, pid, oid, shortlist, rank:rank+1,
    method:t.principle.name, operation:t.op.name, action:t.op.action,
    parameter:t.op.param, levels:t.variants.map(v=>v.text), status:t.status,
    rules:t.rules, activeRules, change:t.rules.find(([k])=>k==='评审经验')?.[1]||0,
    lock:r.work.lock, check:r.work.check, sourceIds:t.sourceIds
  };
}

function baseline() {
  const state=studio.clean();
  return cards.map(({family,main,support,evidence,...prose},i)=>{
    const routes=[derive(main,state),derive(support,state)];
    const zones=[...new Set(routes.map(r=>r.request.zone))];
    const allEvidence=[...new Set([...evidence,...routes.flatMap(r=>r.activeRules)])];
    if(!allEvidence.every(key=>rules.some(r=>r.key===key))) throw Error('缺少历史记录');
    return {
      id:'B'+studio.fmt(i+1),...prose,
      trace:{
        family, zones, evidence:allEvidence, designReferences:[...evidence],
        method:routes.map(r=>r.request.goal+' → '+r.method+' → '+r.operation).join('，'),
        routes,solver:'3.1',revision:'demo-3.1',
        authorship:'原版感知推导器生成候选，GPT 从候选中选择主辅路线并撰写文字。未使用本轮盲评结果。',
        assumptions:'依据既有结构摘要。饰面可用宽度、退让深度、真实装配与运动间隙均待原模型复核。'
      }
    };
  });
}
module.exports=baseline;
