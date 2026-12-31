'use strict';
const old=require('../v4/core'), {revise}=require('../v4/revision');
const {generate,refresh}=require('./forms'), {fit,predict}=require('./learning');
const {project}=old;
const names={stable:'稳重',light:'轻盈',order:'整体有秩序',open:'亲和开放',care:'易维护',precise:'精密'};
const themes=[
 ['有分量，却不显笨重','stable','light'],['让人愿意靠近，也能一眼找到入口','open','order'],
 ['远处看是一体，走近了才看出怎么拆','order','care'],['看起来轻巧，接合处要精确','light','precise'],
 ['经得起频繁清洗，整体仍然稳当','care','stable'],['细节严谨，让人愿意接近','precise','open']
];
const num=x=>Math.round(x*100)/100;
function options(input={}){
 const {primary='stable',secondary='light',title='',memory=true,limits={}}=input;
 if(!Object.hasOwn(names,primary)||!Object.hasOwn(names,secondary)||primary===secondary||
    typeof memory!=='boolean'||typeof title!=='string'||title.length>120)throw Error('请指定两个不同的感受，并将题目控制在 120 字内');
 const match=themes.find(t=>t[1]===primary&&t[2]===secondary);
 return {title:title.trim()||match?.[0]||names[primary]+'，同时兼顾'+names[secondary],primary,secondary,memory,limits:old.settings({limits}).limits};
}
function pool(input){
 const opts=options(input);
 const goal={id:opts.primary+'-'+opts.secondary,title:opts.title,primary:opts.primary,secondary:opts.secondary};
 const {candidates,skipped}=generate({project,limits:opts.limits,goal});
 return {goal,opts,candidates,skipped};
}
function applyNotes(c,transfers){
 // Same family in this version. Older reviews also need a shared form trait.
 const notes=transfers.filter(t=>c.zones.includes(t.zone)&&(t.family?t.family===c.family:
   t.root===c.root&&t.traits.some(v=>c.traits.includes(v))));
 const edited=revise(c,notes.map(t=>({...t,cardId:c.id})),project.parts);
 return {...refresh(edited),notes};
}
const byScore=(a,b)=>Number(a.reroute)-Number(b.reroute)||b.score-a.score||a.risk-b.risk||a.id.localeCompare(b.id);
function value(c,goal,model){
 const personal=predict(model,{...c,goal:goal.id});
 const adjustment=num(Math.max(-6,Math.min(6,personal.adjustment*10)));
 const a=c.fit[goal.primary],b=c.fit[goal.secondary],safety=1-c.risk;
 const components=[a*45,b*25,Math.min(a,b)*15,safety*15].map(num);
 const base=num(components.reduce((x,y)=>x+y,0));
 // Low-confidence concept evidence can break a tie between exploratory
 // routes. It never changes the main score or enters the form adjustment.
 const interest=(personal.conceptEstimate??model.conceptPrior)-model.conceptPrior;
 return {...c,a,b,personal,interest,adjustment,components,base,score:num(base+adjustment)};
}
function dominates(a,b){
 return a.a>=b.a&&a.b>=b.b&&a.risk<=b.risk&&(a.a>b.a||a.b>b.b||a.risk<b.risk);
}
function distinct(a,b){
 const d=old.diff(a,b);
 return a.family!==b.family&&d.distance>=.35&&d.changes.filter(x=>x.label).length>=3;
}
function shortlist(ranked){
 const selected=[],choices=ranked.filter(c=>!c.reroute);
 if(!choices.length)return [];
 const first=choices.find(c=>!c.dominatedBy)||choices[0];
 selected.push(first);
 // Retain one challenger far from the favourite, within a viable range.
 const explore=c=>old.diff(first,c).distance+.065*c.interest;
 const far=choices.filter(c=>distinct(c,first)&&c.score>=first.score-18)
   .sort((a,b)=>explore(b)-explore(a)||byScore(a,b))[0];
 if(far)selected.push(far);
 const balanced=choices.filter(x=>x.a>=.4&&x.b>=.4);
 for(const c of [...balanced.filter(x=>!x.dominatedBy),...balanced,...choices]){
   if(selected.length>=5)break;
   if(selected.every(x=>distinct(c,x)))selected.push(c);
 }
 return selected.sort((a,b)=>a===b?0:a===first?-1:b===first?1:byScore(a,b)).map(c=>({...c,role:c===first?'优先试做':c===far?'不同做法':'对照'}));
}
function derive(input={},rounds=[]){
 const {goal,opts,candidates,skipped}=pool(input);
 const unique=[...new Map(rounds.map(r=>[r.id,r])).values()];
 const rows=unique.flatMap(r=>r.rows),transfers=unique.flatMap(r=>r.transfers);
 const model=fit(opts.memory?rows:[]);
 const ranked=candidates.map(c=>value(applyNotes(c,opts.memory?transfers:[]),goal,model)).sort(byScore);
 for(const [i,c] of ranked.entries()){
   c.rank=i+1;
   c.dominatedBy=ranked.find(x=>!x.reroute&&dominates(x,c))?.id||null;
 }
 const raw=transfers.length&&opts.memory?candidates.map(c=>value({...c,reroute:false},goal,fit([]))):ranked;
 const neutral=raw.map(c=>({...c,score:c.base,reroute:false})).sort(byScore);
 for(const c of ranked)c.before=neutral.findIndex(b=>b.id===c.id)+1;
 const selected=shortlist(ranked);
 const primary=selected[0];
 const fronts=ranked.filter(c=>!c.dominatedBy&&!c.reroute);
 // Change only the trade between the two target weights for the stress test.
 const leaders=[-10,0,10].map(d=>({weight:45+d,first:fronts.map(c=>({...c,score:num(c.score+d*(c.a-c.b))})).sort(byScore)[0]?.id??null}));
 const comparisons=selected.flatMap((c,i)=>selected.slice(i+1).map(b=>{
   const d=old.diff(c,b);return {left:c.id,right:b.id,distance:d.distance,changes:d.changes.length};
 }));
 const other=fronts.find(c=>c.id!==primary?.id);
 const gap=other?num(primary.score-other.score):null;
 return {goal,opts,ranked,selected,decision:selected.length>=2?compareValue(selected[0],selected[1],goal):null,leaders,comparisons,skipped,gap,uncertain:gap!==null&&gap<=2||new Set(leaders.map(t=>t.first)).size>1,
   changed:ranked.filter(c=>c.before!==c.rank).length,rows,transfers};
}
// Trade only the two stated objectives, with shape, risk and feedback fixed.
function compareValue(a,b,goal){
 if(a.id===b.id)throw Error('请选择两款不同的方案');
 const features=[names[goal.primary],names[goal.secondary],'较弱一项','试制把握','个人偏好'];
 const delta=num(a.score-b.score);
 const terms=a.components.concat(a.adjustment).map((value,i)=>({
   factor:features[i],points:num(value-(i===4?b.adjustment:b.components[i]))
 }));
 const gains=terms.slice().sort((x,y)=>y.points-x.points);
 const slope=(a.a-b.a)-(a.b-b.b);
 const crossing=Math.abs(slope)>1e-6?45-delta/slope:null;
 const threshold=crossing!==null&&crossing>0&&crossing<70?num(crossing):null;
 const verdict=a.reroute||b.reroute?'有一款已被要求重新考虑，请先看修改意见。':
   delta===0?'当前判断分相同。':
   '按当前目标，'+(delta>0?'左':'右')+'侧高 '+Math.abs(delta)+' 分。';
 const reason=(gains[0].points>0?'左侧最占优势的是'+gains[0].factor+'。':'')+
   (gains.at(-1).points<0?'右侧最占优势的是'+gains.at(-1).factor+'。':'');
 const condition=threshold===null?'保持其余两项不动，只调整这两个目标的权重不会让两案反超。':
   '只在两种感受间重新分配 70 分。'+names[goal.primary]+'超过约 '+threshold.toFixed(1)+' 分时，'+
   (slope>0?'左':'右')+'侧更高，低于这个值则'+(slope>0?'右':'左')+'侧更高。';
 return {terms,delta,threshold,verdict,reason,condition};
}

module.exports={compareValue,pool,options,themes,names,derive,applyNotes,dominates,distinct};
