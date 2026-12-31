'use strict';
function createStudio(model,history,rules,ideas,refs=[]){
 const roles={司机:'driver',检修:'service',街边:'street',操作:'operator'};
 const fmt=n=>String(n).padStart(2,'0');
 const id=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12);
 const clean=()=>({rounds:[],disabled:[],attachments:{},schema:'formlab.studio.31'});
 const scopes=(r,z)=>r.scope==='all'||r.scope.split(' ').includes(z);
 const inUse=(s,z)=>rules.filter(r=>scopes(r,z)&&!s.disabled.includes(r.key));
 function learn(s,z){
   const preference=Object.create(null), lines=[],updates=[];
   const adjust=(k,n)=>{if(k&&(model.byId.pr.has(k)||model.byId.opMap.has(k)))preference[k]=(preference[k]||0)+n};
   for(const r of inUse(s,z)){
     r.boost.forEach(k=>adjust(k,2));r.penalty.forEach(k=>adjust(k,-2));
     lines.push(r.origin+'　'+r.decision);
   }
   for(const round of s.rounds.filter(x=>x.phase==='done')){
     for(const v of round.items){
       if(v.zone===z&&v.pid&&v.oid){
         const intent=({yes:1,no:-1})[v.concept]||0;
         if(intent)adjust(v.pid,intent);
         if(v.grade==='yes'||v.grade==='no')adjust(v.oid,v.grade==='yes'?1:-1);
         if(round.winner===v.id)adjust(v.oid,1);
       }
       if(round.source==='formlab.concepts.31'){
           for(const [k,title] of Object.entries({mass:'体块',section:'截面',surface:'曲面',detail:'细节'})){
             const f=v.feedback?.[k];
             if(!f?.transfer||(f.zone||v.zone)!==z||!['keep','avoid','change'].includes(f.intent)||typeof f.text!=='string'||!f.text.trim())continue;
             updates.push(round.title+' · '+v.name+' · '+title+' · '+({keep:'保留',avoid:'避免',change:'修改'})[f.intent]+'　'+f.text.trim());
           }
       }
       for(const m of v.marks||[]){
         if(!m.transfer||m.part!==z||m.intent==='render')continue;
         if(m.oid&&m.intent==='keep')adjust(m.oid,2);
         if(m.oid&&m.intent==='avoid')adjust(m.oid,-2);
         updates.push(round.title+' · '+v.name+' · '+({keep:'保留',avoid:'避免',change:'修改',craft:'工艺核对'})[m.intent]+'　'+m.text);
       }
     }
   }
   return {preference,lines:[...lines,...updates],updates};
 }
 function pack(s,r,v,idea){
   const [title,problem,claim,,,,,style]=idea||[r.goal.name+' · '+v.principle.name,r.observer.question,r.goal.cue];
   const st=learn(s,r.zone),links=inUse(s,r.zone).filter(x=>[...x.boost,...x.penalty].some(k=>k===v.principle.id||k===v.op.id));
   const match=refs.find(a=>history.directions[a[2]]===style&&a[3].split(' ').includes(v.principle.id))||refs.find(a=>a[3].split(' ').includes(v.principle.id));
   const notes=[...st.lines,match?'参考图 '+match[0]+' 的关系分析　'+match[4]+' 只取形式关系，沿用本方案的部位与功能。':''].filter(Boolean).join('\n');
   const brief=[problem,claim,model.brief(r,v),'评审经验 · 以下是推导建议，须结合实物复核',notes].join('\n');
   const prompt=['为示例产品设计一款原创外饰。只生成这一款的完整工业设计概念图。',...model.data.station.keep,
   '概念「'+title+'」。'+problem+claim,'主感受为'+r.goal.name+'。'+r.goal.cue+'。'+(style?'方向为'+style+'。':''),
   r.work.work+'。'+r.work.lock,v.principle.name+'。'+v.principle.apply,v.op.action+'。试用'+v.op.param+' '+v.variants[1].text+'，不增加虚构功能。',
   '主体、视角和材质保持可对照。前右三分之四视角，同时读出正面和长侧面。清晰表现钣金厚度和接缝。不可用换色代替造型变化。',
   r.notes?'补充设计要求　'+r.notes:'','沿用评审经验，固定结构优先。',notes].filter(Boolean).join('\n');
   return {id:id(),name:title,problem,claim,style,ref:match?.[0],limits:r.limits,notes:r.notes,mode:r.mode,goal:r.goal.name,secondary:r.secondary?.name,zone:r.zone,role:r.role,pid:v.principle.id,oid:v.op.id,
    method:v.principle.name,action:v.op.action,operation:v.op.name,parameter:v.op.param,levels:v.variants.map(x=>x.text),
    concept:'',grade:'',marks:[],brief,prompt,links:links.map(x=>x.key),change:v.rules.find(x=>x[0]==='评审经验')?.[1]||0};
 }
 function series(s,offset=0,additional=[]){
   const out=[],pids=new Set(),oids=new Set();
   const deck=Array.from({length:ideas.length},(_,i)=>ideas[(offset+i)%ideas.length]);
   for(const idea of deck){
     let [,,,zone,goal,secondary,who]=idea;
     let input={goal,secondary,zone,role:roles[who],preference:learn(s,zone).preference,cases:additional};
     const r=model.derive(input);
     const v=r.routes.find(t=>!pids.has(t.principle.id)&&!oids.has(t.op.id));
     if(!v)continue;
     pids.add(v.principle.id);oids.add(v.op.id);out.push(pack(s,r,v,idea));
     if(out.length===10)break;
   }
   return out;
 }
 function round(items,title){return {id:id(),title,items,phase:'draft',winner:'',none:false,pairs:[],created:new Date().toISOString()}}
 const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const validId=x=>typeof x==='string'&&x.trim().length>0;
 const validGrade=x=>['','yes','no','maybe',null,undefined].includes(x);
 function checkMark(m){
   if(!m||typeof m.text!=='string'||!['x','y','w','h'].every(k=>Number.isFinite(m[k])&&m[k]>=0&&m[k]<=1))return false;
   const {x,y,w,h}=m;
   if(w===0||h===0)return w===0&&h===0; // 旧版点标注
   // x、y 是框中心。边缘正好落在图像边界时，允许归一化运算的浮点误差。
   const e=Number.EPSILON;
   return x-w/2>=-e&&y-h/2>=-e&&x+w/2<=1+e&&y+h/2<=1+e;
 }
 function checkFrozen(frozen,ids){
   const remaining=new Set(ids);
   if(!Array.isArray(frozen.scores)||frozen.scores.length!==ids.size)throw Error('封存预测数量有误');
   for(const row of frozen.scores){
     if(!remaining.delete(row?.id))throw Error('封存预测无法对应本轮方案');
     for(const k of ['reference','personal','mixed','local']){
       const v=row[k];
       if(v!==null&&!(Number.isFinite(v)&&v>=0&&v<=100))throw Error('封存分数无效');
     }
   }
 }
 function checkRound(r){
   if(!r||typeof r.title!=='string'||!validId(r.id)||!['draft','blind','done'].includes(r.phase)||!Array.isArray(r.items)||!Array.isArray(r.pairs)||!r.items.length||r.items.length>200)throw Error('批次内容不完整');
   const ids=new Set();
   for(const v of r.items){
     if(!v||!validId(v.id)||ids.has(v.id)||typeof v.name!=='string'||!Array.isArray(v.marks)||!v.marks.every(checkMark)||!validGrade(v.grade)||!validGrade(v.concept))throw Error('图片编号、分档或选框无效');
     ids.add(v.id);
     if(v.image&&!picture(v.image))throw Error('仅支持内嵌 PNG、JPEG 和 WebP 图片');
   }
   if(r.winner!=null&&r.winner!==''&&!ids.has(r.winner))throw Error('首选不在本轮内');
   for(const p of r.pairs)if(!p||!ids.has(p.left)||!ids.has(p.right)||p.left===p.right||!['left','right','neither','skip','tie'].includes(p.outcome))throw Error('比较引用有误');
   if(r.phase==='blind'&&!r.frozen)throw Error('缺失盲评预测');
   if(r.frozen)checkFrozen(r.frozen,ids);
   return r;
 }
 function picture(v){return typeof v==='string'&&/^data:image\/(webp|png|jpeg);base64,[a-zA-Z0-9+/]+=*$/.test(v)}
 function validate(s){
   if(s?.schema!=='formlab.studio.31'||!Array.isArray(s.rounds)||!Array.isArray(s.disabled)||!s.disabled.every(validId)||!record(s.attachments)||Object.values(s.attachments).some(x=>!picture(x)))throw Error('无法识别这份备份');
   if(s.trusted&&(!record(s.trusted)||Object.entries(s.trusted).some(([key,a])=>!s.attachments[key]||!Array.isArray(a)||a.length!==153||!a.every(x=>Number.isFinite(x)&&x>=0&&x<=1))))throw Error('对照图与确认记录不匹配');
   const seen=new Set(),legacyBatches=new Set();
   for(const r of s.rounds){
     checkRound(r);
     if(seen.has(r.id))throw Error('批次编号重复');
     seen.add(r.id);
     if(r.legacyBatch!=null){
       if(!validId(r.legacyBatch)||legacyBatches.has(r.legacyBatch))throw Error('旧批次编号无效或重复');
       legacyBatches.add(r.legacyBatch);
     }
   }
   return s;
 }
 function legacy(x){
   if(x?.schema!=='formlab.review.1'||!Array.isArray(x.items)||!record(x.cards)||!Array.isArray(x.pairs)||!validId(x.batch))throw Error('不符合旧版 formlab.review.1 格式');
   const r=round(x.items.map(v=>{
     if(!validId(v?.id)||!Object.hasOwn(x.cards,v.id))throw Error('缺失旧版评审卡');
     const c=x.cards[v.id];
     if(!record(c))throw Error('旧版评审卡格式有误');
     return {id:v.id,name:v.name,image:v.image,grade:c.grade??null,good:c.good,bad:c.bad,note:c.note,render:c.render,marks:c.details??[],originalCard:c};
   }),x.title);
   return checkRound({...r,phase:'done',legacyBatch:x.batch,winner:x.winner??null,pairs:x.pairs});
 }
 // Only matched images explicitly confirmed by the owner can become training data.
 function training(s){
   const done=s.rounds.filter(r=>r.phase==='done');
   const past=[];
   history.rounds.forEach((r,k)=>{
     if(!r.id||done.some(t=>t.legacyBatch===r.id))return;
     const items=r.items.map((x,i)=>{
       const key=k+'-'+i,features=s.trusted?.[key];
       if(!features||!s.attachments[key])return null;
       return {...x,id:x.id||'archive-'+key,features,marks:x.marks.filter(m=>m.precision==='original')};
     }).filter(Boolean);
     if(items.length){
       const ids=new Set(items.map(t=>t.id));
       past.push({...r,items,pairs:r.pairs.filter(p=>ids.has(p.left)&&ids.has(p.right))})
     }
   });
   return [...past,...done];
 }
 return {history,rules,ideas,refs,training,fmt,id,clean,learn,pack,series,round,checkRound,validate,legacy,picture};
}
if(typeof module!=='undefined')module.exports=createStudio;
