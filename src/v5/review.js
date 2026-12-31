'use strict';
const core=require('../v4/core'), bridge=require('../v41/bridge');
const {derive}=require('../v41/derive');
const {project,layers}=core;
const valid=(p,msg,status=400)=>{if(!p)throw Object.assign(new Error(msg),{status})};
const obj=x=>!!x && typeof x==='object'&&!Array.isArray(x);
const bounded=(s,n)=>typeof s==='string'&&s.length<=n;
const inMap=(m,v)=>typeof v==='string'&&Object.hasOwn(m,v);
function mark(m){
 valid(obj(m)&&inMap(layers,m.field)&&inMap(project.parts,m.zone),'请确认点评对应的部位及造型层次');
 valid(bounded(m.text,600)&&m.text.trim()&&typeof m.transfer==='boolean','局部意见须为 1 至 600 字，请明确是否沿用');
 const effect=m.effect==='reroute'?'rethink':m.effect??'note';
 valid(['change','keep','avoid'].includes(m.intent)&&inMap(core.effects,effect)&&(effect==='note'||m.intent==='change'),'修改动作与意图不符');
 const out={zone:m.zone,field:m.field,intent:m.intent,effect,text:m.text.trim(),transfer:m.transfer};
 if(m.x!=null||m.y!=null){
  valid([m.x,m.y].every(v=>Number.isFinite(v)&&v>=0&&v<=1),'局部标记超出图面');
  Object.assign(out,{x:m.x,y:m.y});
 }
 if(m.box!==undefined){
  const b=m.box;
  valid(obj(b)&&['iso','front','side'].includes(b.view)&&[0,.5,1].includes(b.door)&&
   [b.x,b.y,b.w,b.h].every(n=>Number.isFinite(n)&&n>=0&&n<=1)&&b.w>0&&b.h>0&&
   b.x+b.w<=1.000001&&b.y+b.h<=1.000001,'局部圈选超出图面');
  out.box={view:b.view,door:b.door,x:b.x,y:b.y,w:b.w,h:b.h};
 }
 return out;
}
function normalize(batch,input){
 valid(obj(input)&&obj(input.ratings)&&Array.isArray(input.pairs)&&input.pairs.length<=45,'请核对评审数据');
 const {id,cards}=batch;
 const ids=cards.map(c=>c.id);
 valid(Object.keys(input.ratings).length===ids.length&&ids.every(k=>obj(input.ratings[k])),'请评完本轮全部方案');
 const scores={},ratings={};
 for(const k of ids){
  const {concept,form,star=false,quality,notes='',marks=[]}=input.ratings[k];
  valid(Array.isArray(marks)&&marks.length<=30&&bounded(notes,1000),'每款最多标记 30 处，整体点评不超过 1000 字');
  valid(quality==null||(Number.isInteger(quality)&&quality>=1&&quality<=5),'渲染分须为 1 到 5');
  scores[k]={concept,form,star};
  ratings[k]={...scores[k],notes,marks:marks.map(mark),...(quality!=null?{quality}:{})};
 }
 const pairs=input.pairs.map(p=>{
  valid(obj(p),'比较格式不符');
  return {left:p.left,right:p.right,choice:p.choice};
 });
 const winner=input.winner;
 const r=bridge.adapt({id,cards,projectId:project.id,intent:'open-review'},{
   schema:'formlab.review.4',id,phase:3,order:ids,ratings:scores,winner,pairs
 });
 for(const [i,c] of cards.entries()){
  if(c.goal)r.rows[i].goal=c.goal;
  for(const m of ratings[c.id].marks){
   if(!m.transfer)continue;
   const {field,zone,intent,text,effect}=m;
   r.transfers.push({round:id,cardId:c.id,field,zone,intent,text,effect,root:c.root,family:c.family,
    traits:c.traits,...(m.box?{box:m.box}:{}),...(m.x!=null?{point:[m.x,m.y]}:{})});
  }
 }
 return {...r,source:'5.0 · '+batch.brief.slice(0,38),review:{ratings,winner,pairs}};
}
// Recompute with the same design targets twice, so a changed goal or rotation
// of recently shown forms cannot be mistaken for an effect of this review.
function impact(before,after,batch){
 const {primary='stable',secondary='light',limits={}}=batch;
 const probe=rounds=>derive({primary,secondary,limits,memory:true},rounds).ranked;
 const a=probe(before),b=probe(after);
 const changes=b.map(c=>{
  const was=a.find(old=>old.id===c.id);
  return {id:c.id,title:c.title,before:was.rank,after:c.rank,delta:Number((c.score-was.score).toFixed(2)),
      section:was.section!==c.section,reroute:was.reroute!==c.reroute};
 });
 const moved=changes.filter(c=>c.before!==c.after).length;
 const adjusted=changes.filter(c=>c.section).length;
 const result={changes,moved,adjusted,leader:b.find(c=>!c.reroute)?.title};
 const step=changes.filter(c=>c.before>c.after).sort((x,y)=>y.before-y.after-x.before+x.after)[0];
 const detail=step?'「'+step.title+'」从第 '+step.before+' 位升至第 '+step.after+' 位。':'';
 result.text='固定同一设计目标复算，'+moved+' 款候选的排序变化，'+adjusted+' 款的试验截面变化。'+detail;
 return result;
}
module.exports={normalize,impact,valid,obj};
