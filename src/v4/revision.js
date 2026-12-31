'use strict';
// Plan edits from the designer's explicit choice. Never infer a dimension
// or a different assembly from the words or the screen rectangle alone.
const chain={
 entry:['门柱正面露边','柱面内折','柱顶和檐底交接','右侧操作面净空'],
 canopy:['檐口露边','檐底退深','柱顶收口','滴水和检修路径'],
 base:['下护板上缘','转角接缝','离地边缘','冲洗与换板路径'],
 control:['操作区饰面','屏旁内折','柱面接缝','手指活动和屏幕视角'],
 side:['侧板露边','边框转折','后方玻璃','拆装路径与倒影']
};
const effects={note:'只带入文字意见',shallower:'把内退减浅四分之一',deeper:'把内退加深四分之一',rethink:'重选整机组合'};
function revise(c,feedback,parts){
 const latest=new Map(),steps=[];
 for(const f of feedback){
   if(!c.zones.includes(f.zone)||f.cardId!==c.id)continue;
   latest.set(f.zone,f);
 }
 const profiles=c.profiles.map(p=>{
   const f=latest.get(p.zone);
   if(!f)return p;
   const name=parts[f.zone];
   if(f.effect==='rethink'){
    steps.push('回到整机选择。先去掉「'+c.title+'」的主次关系，保留原功能位置，用另一个方向作对照。');
    return p;
   }
   const factor=f.effect==='shallower'?.75:f.effect==='deeper'?1.25:1;
   steps.push(name+'复查顺序　'+chain[f.zone].join(' → ')+'。');
   if(factor===1||f.intent!=='change')return p;
   const stations=p.stations.map(s=>{
     const ratio=Math.min(1,Number((s.ratio*factor).toFixed(5)));
     return {u:s.u,ratio,mm:p.depth===null?null:Math.min(p.depth,Math.floor(p.depth*ratio*1000+1e-8)/1000)};
   });
   const peak=p.depth===null?null:Math.max(...stations.map(s=>s.mm));
   steps.push(name+'按上轮意见'+effects[f.effect]+'，以本次原始截面为基准，保留起止位置。');
   return {...p,stations,peak,before:p.stations};
 });
 // Rebuild the leading trial-depth statement when that profile is changed.
 let section=c.section;
 for(const p of profiles)if(p.before){
    if(p.depth!==null)section=section.replace(new RegExp(p.part+'最深处试退[0-9.]+ mm'),p.part+'最深处试退'+p.peak+' mm');
    section+=' 本轮'+p.part+'的最大内退试值为可用量的'+Number((100*Math.max(...p.stations.map(s=>s.ratio))).toFixed(2))+'%。';
 }
 return {...c,section,profiles,steps,reroute:[...latest.values()].some(m=>m.effect==='rethink')};
}
module.exports={revise,effects};
