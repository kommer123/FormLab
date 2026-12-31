'use strict';
// Data are deliberately injectable. The same solver powers the browser and Node CLI.
function createModel(data,sampleProfile) {
 const {goals,principles,ops,station,kinds,families,methods,evidence,caseStudies,stages}=data;
 const byId=xs=>new Map(xs.map(x=>[x.id,x]));
 const goalMap=byId(goals), pr=byId(principles), opMap=byId(ops);
 const targets=new Map(goals.flatMap(g=>[[g.id,g],[g.name,g]]));
 const related=new Map(principles.map(p=>[p.id,ops.filter(o=>o.p.includes(p.id))]));
 const positive=x=>typeof x==='number'&&Number.isFinite(x)&&x>0;
 const surface=o=>!['layout','seam','array'].includes(o.kind);
 const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
 const stats={goals:goals.length,principles:principles.length,operations:ops.length,
   toPrinciple:sum(goals,g=>g.links.length),toOperation:sum(ops,o=>o.p.length),
   paths:sum(goals,g=>sum(g.links,id=>related.get(id).length))};
 const aliases={'力量':'力量感','厚实':'厚重','方向性':'导向感','受保护':'保护感','张紧':'张力','远整近分':'克制','容易维护':'易维护','精确':'精密','安定':'稳定','轻巧':'轻盈','找得到':'易识别','一体':'完整','运动感':'动势'};
 const own=(o,k)=>Object.hasOwn(o,k);
 function target(value){
   const k=String(value||'').trim(),g=targets.get(k)||targets.get(own(aliases,k)?aliases[k]:null);
   if(!g)throw Error('感知目标需要明确到可观察的属性。请在语义库选择，例如克制、张力或保护感。');
   return g;
 }
 function dimensions(x={}){
   const d={};
   for(let key of ['W','H','D']){
     const v=x[key]; if(v===undefined||v===null||v===''){d[key]=null;continue}
     if(!positive(v)&&v!==0)throw Error(key+' 必须是非负毫米数值或留空');
     if(v>Math.max(station.fixed.bodyWidth,station.fixed.bodyDepth,station.fixed.totalHeight))throw Error(key+' 已超过整机最长边，请重新核对局部余量');
     d[key]=v;
   }
   return d;
 }
 function validateCases(xs){
   if(!Array.isArray(xs)||xs.length>1000)throw Error('案例文件应为 JSON 数组，最多 1000 条');
   const seen=new Set();
   return xs.map((r,i)=>{
     const out={};
     for(let k of ['id','title','source','finding','lesson']){
       const v=r?.[k]; if(typeof v!=='string'||!v.trim()||v.length>1500)throw Error('案例第 '+(i+1)+' 条缺少有效 '+k);
       out[k]=v.trim();
     }
     if(seen.has(out.id))throw Error('案例编号重复 '+out.id);
     if(!Array.isArray(r.principles)||!r.principles.length||r.principles.some(p=>!pr.has(p)))throw Error('案例 '+out.id+' 的原理编号无效');
     out.principles=[...new Set(r.principles)];
     if(r.operations!==undefined&&(!Array.isArray(r.operations)||r.operations.some(o=>!opMap.has(o)||!opMap.get(o).p.some(p=>out.principles.includes(p)))))throw Error('操作不存在或与案例原理不匹配');
     out.operations=[...new Set(r.operations||[])];seen.add(out.id);return out;
   });
 }
 function level(o,v,d){
   const a=o.axis,frac=Math.round(v*10000)/100;
   if(['W','H','D'].includes(a)){
     const symbolic=String(v)+a, mm=d[a]===null?null:Number((d[a]*v).toFixed(6));
     return {v,expr:symbolic,mm,text:mm===null?symbolic:symbolic+' = '+mm+' mm'};
   }
   return {v,expr:String(v),text:a==='count'?String(v):a==='angle'?v+'°':frac+'%'};
 }

 function setup(input={}){
   let {goal,secondary,zone='control',role,limits,mode='any',exclude=[],cases=[]}=input;
   const g=target(goal), h=secondary?target(secondary):null;
   if(g===h)throw Error('两个感知目标相同，请保留一个或更换辅助目标');
   if(!own(station.zones,zone))throw Error('未知区位');
   const z=station.zones[zone];role=role||z.role;
   if(!own(station.roles,role))throw Error('未知观察者');
   if(!['any','relief','flat'].includes(mode))throw Error('未知操作条件');
   if(!Array.isArray(exclude)||exclude.some(x=>!pr.has(x)&&!opMap.has(x)))throw Error('排除项须为原理或操作编号');
   if(input.moveFixed||input.fixed!==undefined||input.removeGlass)throw Error('固定结构不可覆盖。不得改动门洞、终端、展板或其背后的玻璃。');
   return {g,h,z,zone,role,preference:input.preference,who:station.roles[role],mode,d:dimensions(limits),exclude:new Set(exclude),cases:validateCases(cases)};
 }
 function search(g,h,s){
   const {z,zone,role,who,mode,d,exclude,cases}=s;
   const matched=[],rejected=[];
   for(const [rank,pid] of g.links.entries()){
     const p=pr.get(pid);
     for(const o of related.get(pid)){
       const reasons=[];
       if((pid==='H5'||pid==='H7'||pid==='H6')&&!['control','base'].includes(zone))reasons.push('无相应的近手操作位置');
       if(pid==='H1'&&zone!=='control')reasons.push('近处显露试验限定操作区');
       if(pid==='H6'&&zone==='base'&&g.id==='T111')reasons.push('检修任务不能以手部朝向代替可换单元');
       if(pid==='C1'&&zone!=='entry')reasons.push('该汇聚试验需以双柱和门洞为参照');
       if(pid==='B5'&&zone!=='side')reasons.push('透叠需要展板与玻璃');
       if(g.id==='T090'&&pid!=='H8')reasons.push('未依附真实开闭关系');
       if(g.id==='T117'&&!o.p.includes('J7'))reasons.push('仅标线或未定义排水路径不能验证导水');
       if(!o.zones.includes(zone))reasons.push('操作不适用这个部位');
       if(exclude.has(o.id)||exclude.has(pid))reasons.push('已排除此关系');
       if(d.W===0||d.H===0)reasons.push('无可编辑面积');
       if(surface(o)&&(d.D===0||mode==='flat'))reasons.push('不可内退');
       if(!surface(o)&&mode==='relief')reasons.push('仅允许立体起伏');
       if(!reasons.length&&d.D!=null&&o.levels.every(t=>sampleProfile(o.id,t,d)?.points.length===0))reasons.push('三档截面均无几何解');
       if(reasons.length){rejected.push({pid,op:o.id,reasons});continue}
       const pair=h?.links.find(q=>o.p.includes(q)&&s.altKeys?.has(q+'-'+o.id)),second=pair?pr.get(pair):null;
       const pref=who.prefer.split(' '),local=z.prefer.split(' ');
       const forRole=pref.includes(pid),forZone=local.includes(pid);
       const human=cases.filter(c=>c.principles.includes(pid)&&(!c.operations.length||c.operations.includes(o.id)));
       const anchors=caseStudies.filter(c=>c.principles.includes(pid));
       const rules=[
         ['主目标映射顺序',4-rank],
         ['观察任务相关',forRole?4:0],
         ['区位相关',forZone?2:0],
         ['操作直接对应',o.p[0]===pid?1:0],
         ['兼顾辅助目标',pair?3:0],
         ['重建案例有可追溯对照',anchors.length?1:0],['导入案例命中',human.length?2:0]
       ];
       if(s.preference){
         const score=k=>Object.hasOwn(s.preference,k)&&Number.isFinite(s.preference[k])?s.preference[k]:0;
         const delta=Math.max(-4,Math.min(4,score(pid)+score(o.id)));
         if(delta)rules.push(['评审经验',delta]);
       }
       const pts=sum(rules,x=>x[1]);
       matched.push({p,o,quality:pts,rules,second,human});
     }
   }
   matched.sort((a,b)=>b.quality-a.quality || a.o.id.localeCompare(b.o.id));
   return {matched,rejected};
 }
 function diverse(pool,n){
   const picked=[],rest=pool.slice(),has=(p,f)=>picked.some(x=>f(x)===f(p));
   while(picked.length<n&&rest.length){
     // A second implementation of the same operation is not an independent principle.
     const usable=rest.filter(x=>!has(x,y=>y.o.id)&&!has(x,y=>y.p.id));
     if(!usable.length)break;
     const score=x=>x.quality-2*Number(has(x,y=>y.o.kind))-Number(has(x,y=>y.p.id[0]));
     usable.sort((a,b)=>score(b)-score(a));picked.push(usable[0]);
   }
   return picked;
 }
 function describe(row,s,contrast){
   const {g,h,z,who,d}=s, {p,o,second,human,rules,quality}=row;
   const variants=o.levels.map((v,i)=>{
     const setting=level(o,v,d),profile=sampleProfile(o.id,v,d);
     return {slot:['A','B','C'][i],...setting,profile};
   });
   const needed=['W','H',...(surface(o)?['D']:[])].filter(key=>d[key]===null);
   const refs=caseStudies.filter(c=>c.principles.includes(p.id));
   const methodIds=[...new Set([1,4,...methods[p.id[0]],9,12,14,15,...refs.map(c=>c.ref).filter(Boolean)])];
   // Apply independent longitudinal localization only to a transverse relief.
   // The supplied section is exact at the midsection; all other rows are
   // scaled hypotheses and need a separate tooling / radius check.
   const mix=!!(h&&h.links.includes('I8')&&!s.exclude.has('I8')&&surface(o)&&
     ['D01','D02','D03','D04','D05','D07','D11','D12','D13','E14','C02'].includes(o.id)&&
     variants.every(v=>v.profile?.points?.length));
   let sweep=null;
   if(mix){
     const stations=Array.from({length:9},(_,i)=>{
       const v=i/8,u=Math.max(0,1-Math.abs(2*v-1)/.75);
       return {v,gain:u*u*(3-2*u)};
     });
     sweep={id:'I8',name:pr.get('I8').name,stations,
       summary:'横向用「'+o.name+'」，沿纵向叠加「限域变化」。起伏只放在可改段中间的 75%，中央截面不变，两端各 12.5% 保留平面。过渡使用三次平滑函数，比例仅为试验假设。',
       test:'对照保持中部截面、颜色和光照相同，分别试全长与局部变化。若远处仍显破碎，撤回该组合。'};
     for(const v of variants)v.slices=stations.map(row=>({v:row.v,points:v.profile.points.map(([u,z])=>[u,z*row.gain])}));
   }
   const check=variants.some(v=>v.profile?.warning&&v.profile.points.length===0);
   const compromise=!h?'':mix?sweep.summary+sweep.test:second?'同一操作还可检验「'+second.name+'」。'+second.why:
     '此操作未直接覆盖「'+h.name+'」。'+(contrast?'另设「'+contrast.p.name+' / '+contrast.o.name+'」独立对照，固定其他条件。':'当前条件没有匹配的辅助对照。');
   return {id:g.id+'-'+p.id+'-'+o.id,principle:p,op:o,variants,quality,rules,
    status:check?'部分档位需重新核定':needed.length?'待量测 '+needed.join('、'):'已换算局部试验值，待核实装配',
    needs:needed,relation:mix?pr.get("I8"):second,compromise,sweep,
    contrast:(!mix&&!second&&contrast)?{p:contrast.p,o:contrast.o,levels:contrast.o.levels.map(v=>level(contrast.o,v,d))}:null,
    sourceIds:methodIds,transfers:refs,caseLinks:human,
    test:{baseline:'保留现场原件和必要标识，不做该项变化。',hold:'保持同一部位、其余尺寸、配色、材质、镜头与照明不变。只改变「'+o.param+'」。',view:who.view,
      metric:who.metric,compare:p.test,reverse:'去掉「'+p.name+'」所用的视觉线索。若原状下同样能读出「'+g.name+'」，暂缓采纳这条解释。',
      safety:z.check}
   };
 }
 function derive(input){
   const s=setup(input),{g,h,z,zone,role,who,d,mode,cases}=s;
   const aux=h?search(h,null,s).matched:[];
   s.altKeys=new Set(aux.map(a=>a.p.id+'-'+a.o.id));
   const {matched,rejected}=search(g,h,s);
   const focus=input.focus;
   let rows=diverse(matched,4);
   if(focus){
     const row=matched.find(r=>r.p.id+'-'+r.o.id===focus);
     if(!row)throw Error('该原理与操作在当前条件下不适用');
     rows=[row,...rows.filter(x=>x.o.id!==row.o.id&&x.p.id!==row.p.id)].slice(0,4);
   }
   const blocked={};for(const r of rejected)for(const msg of r.reasons)blocked[msg]=(blocked[msg]||0)+1;
   return {version:'3.1',mode,goal:g,secondary:h,zone,role,work:z,observer:who,limits:d,station,
     source:'规则推导与局部几何试验。尚未经用户感知测试或工程校核。',caseCount:cases.length,
     routes:rows.map(r=>describe(r,s,aux.find(a=>a.o.id!==r.o.id))),
     eligible:matched.map(x=>({id:x.p.id+'-'+x.o.id,principle:x.p.name,operation:x.o.name})),
     blocked,rejected,auxiliary:aux.map(x=>x.p.id+'-'+x.o.id),notes:String(input.notes||'').slice(0,2000)};
 }
 function brief(r,t=r.routes[0]){
   if(!t)throw Error('当前无可行推导，不能输出任务书');
   const p=t.principle,o=t.op;
   return ['FormLab 3.1  |  造型设计任务书  |  '+t.id,'仅做造型推导，不生成方案图。',station.name,...station.keep,
    r.observer.name+'　'+r.observer.question,r.work.work+'。'+r.work.lock,'希望感知「'+r.goal.name+'」　'+r.goal.cue+'。避免'+r.goal.avoid+'。',
    '采用「'+p.name+'」　'+p.why+' '+p.apply,'在指定饰面试验「'+o.name+'」　'+o.action+'。',
    '只变动'+o.param+'，依次试 '+t.variants.map(v=>v.text+(v.profile?.warning?'（'+v.profile.warning+'）':'')).join(' / ')+'。',
    'W、H、D 分别为可改饰面横宽、纵长与最大允许内退量，单位 mm。未测量的值保留为符号。',t.status+'。',r.secondary?'辅助判断「'+r.secondary.name+'」　'+r.secondary.cue+'。'+t.compromise:'',
    '取舍　'+p.risk,t.test.baseline+t.test.hold,t.test.view+'。记录'+t.test.metric+'。'+t.test.compare,
    t.test.reverse,t.test.safety,r.notes?'原始批注　'+r.notes:'',...t.transfers.slice(0,2).map(c=>'重建对照 '+c.id+'　'+c.title+'　'+c.lesson),...t.caseLinks.map(c=>'案例 '+c.id+'　'+c.title+'　'+c.lesson),
    '方法来源　'+t.sourceIds.map(n=>'['+n+'] '+evidence[n-1].by).join(' / '),r.source].filter(Boolean).join('\n');
 }
 const edges=[...goals.flatMap(g=>g.links.map((to,i)=>({from:g.id,to,order:i+1}))),...ops.flatMap(o=>o.p.map((from,i)=>({from,to:o.id,order:i+1})))];
 return {derive,brief,sampleProfile,validateCases,stats,edges,data,byId:{goalMap,pr,opMap,related},target};
}
if(typeof module!=='undefined')module.exports=createModel;
