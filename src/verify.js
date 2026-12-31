'use strict';
const tasks=[
 {name:'操作区 · 克制的张力',goal:'张力',secondary:'克制',zone:'control',role:'operator'},
 {name:'入口 · 提前感到方向',goal:'导向感',secondary:'稳定',zone:'entry',role:'driver',mode:'relief'},
 {name:'展板 · 有层次的整体',goal:'完整',secondary:'层次感',zone:'side',role:'street'},
 {name:'操作区 · 远整近分',goal:'克制',secondary:'近距可读',zone:'control',role:'operator'},
 {name:'前檐 · 减少压迫感',goal:'轻盈',secondary:'可靠',zone:'canopy',role:'street'},
 {name:'下沿 · 容易局部更换',goal:'易维护',secondary:'可替换感',zone:'base',role:'service'},
 {name:'操作区 · 受保护感',goal:'保护感',secondary:'易识别',zone:'control',role:'operator'},
 {name:'入口 · 只允许平面',goal:'导向感',zone:'entry',role:'driver',limits:{D:0}},
 {name:'反例 · 张力无退深',goal:'张力',zone:'control',role:'operator',limits:{D:0}},
 {name:'算例 · 尺寸仅供测试',goal:'张力',zone:'control',role:'operator',limits:{W:240,H:360,D:30}}
];
function verify(m){
 const sampleProfile=m.sampleProfile;
 const {data,stats}=m;
 const prior=require('./engine')({...data,caseStudies:[]},sampleProfile);
 const ablation={anyReference:0,topReference:0,changedTop:0,changedOperation:0,examples:[]},seen=new Set();
 const refused=[];
 const records=tasks.map(t=>{
   let r=m.derive(t);
   return {task:t,selected:r.routes.map(v=>({key:v.id,p:v.principle.name,o:v.op.name,
     parameter:v.op.param,levels:v.variants.map(a=>a.text),references:v.transfers.map(c=>c.id)})),blocked:r.blocked};
 });
 let all=0,ok=0,flat=0,flatOK=0,multi=0,blockedLeak=0,distinct=0;
 const samples=new Set();
 for(const g of data.goals)for(const zone in data.station.zones){
   const a=m.derive({goal:g.id,zone}),b=m.derive({goal:g.id,zone,limits:{D:0}});
   const before=prior.derive({goal:g.id,zone});
   if(!a.routes.length)refused.push({goal:g.name,zone,blocked:a.blocked});
   if(before.routes[0]?.id!==a.routes[0]?.id){
     ablation.changedTop++;
     if(before.routes[0]?.op.id!==a.routes[0]?.op.id)ablation.changedOperation++;
     if(ablation.examples.length<6&&before.routes[0]?.op.id!==a.routes[0]?.op.id)ablation.examples.push({goal:g.name,zone,without:before.routes[0]?.id,with:a.routes[0]?.id});
   }
   if(a.routes.some(t=>t.transfers.length))ablation.anyReference++;
   if(a.routes[0]?.transfers.length)ablation.topReference++;
   for(const t of a.routes)for(const c of t.transfers)seen.add(c.id);
   all++;ok+=Number(!!a.routes.length);flat++;flatOK+=Number(!!b.routes.length);
   multi+=Number(a.routes.length>=3);
   if(new Set(a.routes.map(x=>x.op.kind)).size>=2)distinct++;
   for(const y of b.eligible)if(!['layout','array','seam'].includes(m.byId.opMap.get(y.id.split('-')[1]).kind))blockedLeak++;
 }
 let levelCount=0,points=0,off=0;
 for(const o of data.ops)for(const v of o.levels){
   const profile=sampleProfile(o.id,v,{W:400,H:280,D:60});
   if(!profile)continue;
   samples.add(o.id);levelCount++;points+=profile.points.length;
   if(!profile.points.length||profile.points.some(pair=>pair.some(x=>!Number.isFinite(x)||x<0||x>1)))off++;
 }
 ablation.uniqueCases=seen.size;
 return {version:'3.1',ablation,refused,scope:'规则覆盖、区位和数值边界测试，非审美或实物验证。截面测试夹具 W400 H280 D60 mm，不代表项目实测尺寸。',stats,
   caseStudyCount:data.caseStudies.length,papers:data.evidence.length,all,ok,flat,flatOK,multi,distinct,blockedLeak,
   samples:[...samples],levelCount,points,off,records};
}
if(typeof module!=='undefined')module.exports={tasks,verify};
