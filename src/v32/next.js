'use strict';
// Keep the judgments of an idea, its realization and the communication between
// them independent. Only text explicitly checked for transfer goes into a brief.
function nextTasks(cards,round,learning){
 const display={premise:'观察',claim:'概念主张',principle:'形式原理',mass:'体块',section:'截面',surface:'曲面',detail:'细节'};
 const action={change:'调整',keep:'保留',avoid:'避免'};
 return cards.map(c=>{
  const v=round.ratings[c.id]||{},local=learning.transfers.filter(m=>m.id===c.id);
  let route='重新观察';
  let ask='换一个使用角色或时间点，核对这个问题是否存在，再决定是否发展。';
  if(v.concept>=4&&v.form<=2){
    route='保留主张，重做造型';
    ask='保持原有价值判断，更换产生效果的机制。分别尝试改变轮廓与改变截面，给出互斥的两种实现。';
  }else if(v.concept<=2&&v.form>=4){
    route='保留形式样本，另寻用途';
    ask='不延续原主张。先询问哪一处形式有价值，只迁移明确授权的局部。';
  }else if(v.concept>=4&&v.form>=4){
    route='深化与反证';
    ask='固定核心关系，删除最显眼的次要特征。检验在最不利视点和另一使用状态下是否依然成立。';
  }else if(v.concept<=2&&v.form<=2){
    route='暂缓整案';
    ask='暂时搁置这项解释，转向不同的使用任务。单独保留有明确迁移许可的局部。';
  }
  if(v.express<=2)ask+=' 在没有说明文字时重新检验概念能否读出。';
  if(v.fit<=2)ask+=' 用其他设备替换当前产品做反例，若同样成立，补做产品观察。';
  if(v.novelty<=2)ask+=' 另找一个与当前主张相冲突的假设，不能只换材料和颜色。';
  return {id:c.id,family:c.trace.family,zones:c.trace.zones,claim:c.claim,
     route,ask,ratings:{concept:v.concept,form:v.form,novelty:v.novelty,fit:v.fit,express:v.express},
     compareOnly:!local.length,
     authorized:local.map(x=>({field:display[x.field],action:action[x.intent],comment:x.text,original:x.source})),
     selected:round.winner===c.id,shortlisted:!!v.star};
 });
}
module.exports=nextTasks;
