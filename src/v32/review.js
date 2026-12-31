'use strict';
// This module is shared by the offline reviewer, the scoring tool and the importer.
const axes={concept:'概念价值',form:'造型表现',novelty:'新颖程度',fit:'产品相关',express:'概念传达',premise:'洞察价值'};
const fields={premise:'观察',claim:'主张',principle:'形式原理',mass:'体块',section:'截面',surface:'曲面',detail:'细节',test:'验证'};
const choices={left:'偏左',right:'偏右',tie:'相当',neither:'都不选',unsure:'信息不足'};
const intents={keep:'保留',change:'调整',avoid:'避免'};
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
function must(ok,why){if(!ok)throw Error(why)}
const short=x=>typeof x==='string'&&x.length<=4000;
const complete=v=>!!(v?.concept && v?.form);
function initial(pack){
 return {schema:'formlab.blind.32',id:pack.id,done:false,ratings:{},winner:'',pairs:[],savedAt:''};
}
function check(pack,input) {
 must(obj(input)&&input.schema==='formlab.blind.32'&&input.id===pack.id,'请导入同一批次的盲评 JSON');
 const ids=pack.cards.map(c=>c.id), valid=id=>ids.includes(id);
 must(typeof input.done==='boolean'&&obj(input.ratings)&&Array.isArray(input.pairs)&&input.pairs.length<=ids.length*(ids.length-1)/2,'记录结构异常');
 must(['','none',...ids].includes(input.winner),'首选编号无效');
 const out={...initial(pack),winner:input.winner,done:input.done,savedAt:short(input.savedAt)?input.savedAt:''};
 for(const [id,v] of Object.entries(input.ratings)){
   must(valid(id)&&obj(v)&&obj(v.local??{}),'方案编号或点评格式异常');
   const row=out.ratings[id]={local:{}};
   for(const k of Object.keys(axes))if(Object.hasOwn(v,k)){
     must(Number.isInteger(v[k])&&v[k]>=1&&v[k]<=5,'评分须为 1 至 5');row[k]=v[k];
   }
   if(v.notes!==undefined){must(short(v.notes),'文字过长');row.notes=v.notes}
   if(v.star!==undefined){must(typeof v.star==='boolean','候选标记异常');row.star=v.star}
   for(const [k,m] of Object.entries(v.local??{})){
     must(Object.hasOwn(fields,k)&&k!=='test'&&obj(m)&&Object.hasOwn(intents,m.intent)&&short(m.text)&&typeof m.transfer==='boolean','局部意见格式有误');
     row.local[k]={intent:m.intent,text:m.text,transfer:m.transfer};
   }
 }
 const used=new Set();
 for(const p of input.pairs){
   must(obj(p)&&valid(p.left)&&valid(p.right)&&p.left!==p.right&&Object.hasOwn(choices,p.choice)&&short(p.note??''),'比较记录无效');
   const key=[p.left,p.right].sort().join();
   must(!used.has(key),'存在重复配对');used.add(key);
   out.pairs.push({left:p.left,right:p.right,choice:p.choice,note:p.note??''});
 }
 if(out.done){
   must(ids.every(id=>complete(out.ratings[id])),'请为每款评定概念价值和造型表现');
   must(out.winner,'请选择最想深化的一款，或选择整轮无首选');
 }
 return out;
}
// No private mapping in the reviewer. Only the post-review analysis receives the key.
function decode(pack,key,review){
 const r=check(pack,review);must(r.done,'请先在盲评页锁定整轮评价，再导出记录');
 const unblind=x=>{must(typeof key[x]==='string','缺少编号映射');return key[x]};
 return {...r,winner:r.winner==='none'?'none':unblind(r.winner),
  ratings:Object.fromEntries(Object.entries(r.ratings).map(([id,v])=>[unblind(id),v])),
  pairs:r.pairs.map(p=>({...p,left:unblind(p.left),right:unblind(p.right)}))};
}
function report(pack,key,review){
 const mapped=decode(pack,key,review);
 const stats={};
 for(const [prefix,name] of [['B','3.1'],['N','3.2']]){
   const rows=Object.entries(mapped.ratings).filter(([id])=>id.startsWith(prefix)).map(x=>x[1]);
   const bins={};
   for(const k of Object.keys(axes)){
     const vs=rows.map(r=>r[k]).filter(Number.isInteger);
     bins[k]={n:vs.length,mean:vs.length?Number((vs.reduce((a,b)=>a+b,0)/vs.length).toFixed(2)):null,
       high:vs.filter(v=>v>=4).length};
   }
   stats[name]={bins,shortlist:rows.filter(r=>r.star).length,selected:mapped.winner.startsWith(prefix)};
 }
 const pairs={'3.1':0,'3.2':0,tie:0,neither:0,unsure:0,within:0};
 for(const p of mapped.pairs){
   if(p.left[0]===p.right[0])pairs.within++;
   else if(['left','right'].includes(p.choice))pairs[p[p.choice][0]==='B'?'3.1':'3.2']++;
   else pairs[p.choice]++;
 }
 return {stats,pairs};
}
module.exports={axes,fields,choices,intents,initial,check,complete,decode,report};
