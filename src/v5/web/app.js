'use strict';
(() => {
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)], main=$('main');
const esc=s=>String(s??'').replace(/[<>"'&]/g,c=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[c]));
const num=i=>String(i+1).padStart(2,'0'), apiRoot='/api/v5';
const opt=(obj,chosen)=>Object.entries(obj).map(([k,label])=>`<option value="${esc(k)}" ${String(chosen)===k?'selected':''}>${esc(label)}</option>`).join('');
const button=(a,t,c='',off=false)=>`<button data-act="${esc(a)}" class="${esc(c)}" ${off?'disabled':''}>${esc(t)}</button>`;
const url=id=>'#r/'+encodeURIComponent(id);
const intents={keep:'保留',change:'修改',avoid:'避免'}, effects={note:'记录意见',shallower:'减浅',deeper:'加深',rethink:'另选做法'};
const demo='请为园区维护舱设计一款整机外观，体现轻盈、易维护的特点。保留主体尺寸、顶面排水坡度、门洞、右侧操作终端和侧面信息板，按下方任务书生成完整的前右三分之四视角概念图。';
const goals={'':'自动识别',stable:'稳重',light:'轻盈',order:'整体有秩序',open:'亲和开放',care:'易维护',precise:'精密'};
let selectedFile=null, imageTarget=null, withdrawal=null, latest=null;
let state, round, rev, idx=0, pair=[0,1], view='all', locked=false, report='', busy=false, confirmation, timer, serial=0, stale=false, saved=null, transient=false;
const sameURL=src=>{
 if(!src||typeof src!=='string')return '';
 try{const u=new URL(src,location.href);return u.origin===location.origin&&/^https?:$/.test(u.protocol)?esc(u.href):''}catch{return ''}
};
function toasty(s){
 const el=$('#toast');el.textContent=s;el.hidden=false;
 clearTimeout(timer);timer=setTimeout(()=>el.hidden=true,4600);
}
function ask(title,text,action,label){
 confirmation=action;$('#check h2').textContent=title;$('#check p').textContent=text;
 $('#check .primary').textContent=label;$('#check').showModal();
}
async function request(path='',method='GET',body){
 const opts={method,cache:'no-store',credentials:'same-origin'};
 if(method!=='GET'){
  opts.headers={'Content-Type':body instanceof File?body.type:'application/json','X-FormLab-CSRF':state.csrf,'X-FormLab-Revision':String(state.memory.version)};
  opts.body=body instanceof File?body:JSON.stringify(body??{});
 }
 const res=await fetch(apiRoot+path,opts);
 let data;
 try{data=await res.json()}catch{throw Error('服务没有返回项目数据，请稍后刷新。')}
 if(!res.ok)throw Error(data?.error||'请求失败，请稍后再试。');
 return data;
}
async function write(action){
 if(busy||stale)return;
 busy=true;document.body.classList.add('busy');main.inert=true;
 try{await action()}catch(e){toasty(e.message)}
 finally{document.body.classList.remove('busy');main.inert=false;busy=false}
}
async function copy(s){
 try{await navigator.clipboard.writeText(s)}
 catch{
  const ta=document.createElement('textarea');ta.value=s;document.body.append(ta);ta.select();
  const ok=document.execCommand('copy');ta.remove();if(!ok)throw Error('请展开任务书或示例手动复制。');
 }
 toasty('已复制到剪贴板');
}
function format(s){const d=new Date(s);return Number.isFinite(+d)?d.toLocaleDateString('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit'}):''}
const constraints=keep=>`<details><summary>保留的结构条件</summary>${(keep||[]).map(k=>`<p>${esc(k)}</p>`).join('')}</details>`;
const subhead=(text,desc='')=>`<a class="back" href="#home">工作台</a><h1>${esc(text)}</h1>${desc?`<p class="hint">${esc(desc)}</p>`:''}`;

function meters(){
 const m=state.memory;
 return `<div class="meters">${[[m.rounds,'学习轮次'],[m.rows,'方案评分'],[m.transfers,'沿用意见']].map(([n,t])=>`<div><strong>${esc(n??0)}</strong><small>${t}</small></div>`).join('')}</div>`;
}
function sources(){
 return state.memory.rows?'':'<p>提交本轮评分后，下次推导就能参考你的选择。</p>';
}
function history(){
 if(!state.rounds.length)return '';
 return `<section class="group"><div class="sectionTitle row"><h2>方案记录<span class="count">${state.rounds.length} 批</span></h2>${button('refresh','刷新','link')}</div>
 <div class="records">${state.rounds.map(r=>{
  const img=sameURL(r.cover);
  let draft=false;
  try{draft=!r.reviewed&&!!localStorage.getItem('formlab.v5.draft.'+state.project.id+'.'+r.id)}catch{}
  return `<a href="${esc(url(r.id))}" class="record box">
   <div class="cover${img?'':' text-cover'}">${img?`<img src="${img}" alt="">`:`<b>${esc(r.count)} 款文字方案</b>`}
    <span class="badge ${r.reviewed?'':'pending'}">${r.reviewed?'已评审':draft?'本机草稿':'待评审'}</span></div>
   <div class="info"><div class="row"><small>${r.images?esc(r.images)+' 张概念图 · '+esc(r.count)+' 款':'文字推导'}</small><small>${esc(format(r.createdAt))}</small></div>
    <h3>${esc(r.brief)}</h3></div></a>`;
 }).join('')}</div></section>`;
}
function maker(){
 return `<form class="box maker" id="design"><div class="row"><h2>新建造型推导</h2>${button('example','使用示例','link')}</div>
 <textarea id="brief" name="brief" maxlength="800" aria-label="设计需求" rows="3" required placeholder="想改善什么？例如，让维护舱的入口更容易辨认，侧面整洁又方便检修。"></textarea>
 <div class="row"><label class="inline">数量<select aria-label="数量" id="amount">${opt(Object.fromEntries(Array.from({length:10},(_,n)=>[n+1,n+1+' 款'])),3)}</select></label>
 <label><input type="checkbox" id="useMemory" checked> 参考设计记忆</label></div>
 <details class="advanced"><summary>感知目标与结构余量</summary><div class="inputs">
 <label>首要目标<select id="primary">${opt(goals,'')}</select></label><label>兼顾目标<select id="secondary">${opt(goals,'')}</select></label></div>
 <p>各部位最大内退量（mm）</p><small>未实测请留空，填 0 表示不能内退。</small><div class="inputs">
 ${Object.entries(state.project.parts).map(([k,v])=>`<label>${esc(v)}<input type="number" min="0" step="any" data-limit="${esc(k)}" placeholder="未测"></label>`).join('')}</div></details>
 <button class="primary launch" type="submit">生成文字方案</button><small>生成后可复制 GPT 任务书，上传概念图并评审。</small>
 </form>`;
}
function home(){
 const list=state.rounds,total=list.reduce((n,r)=>n+r.count,0),pics=list.reduce((n,r)=>n+(r.images||0),0);
 const stats=total?`${total} 款方案　·　${pics} 张概念图　·　${list.filter(r=>r.reviewed).length} 批已评审`:'教学项目 · 先写设计需求，再从文字方案进入评审。';
 return `<div class="work-title row"><div><h1>${esc(state.project.name)}</h1><p>${stats}</p></div>
 ${total?button('show-design','新建推导','primary mobile-create'):''}</div>
 <div class="cols dashboard ${total?'':'empty'}"><div class="flow">
 ${total?history():maker()}
 ${total?'':`<section class="box pad intro"><h2>从概念到评审</h2><p>每款方案都包含体块、比例、截面、曲面和细节说明。可直接对比文字方案，也可以复制任务书到 GPT 生图，再上传图片逐处点评。</p><a href="#guide">查看出图流程</a></section>`}</div>
 <div class="flow">${total?maker():''}
 <section class="box pad"><div class="row"><h2>设计记忆</h2><a href="#memory">查看详情</a></div>${meters()}${sources()}</section>
 <section class="box pad"><h2>教学项目</h2>${constraints(state.project.keep)}
 <a href="/lab41-shared.html">4.1 造型实验室 · 共享设计记忆</a><a href="/lab41.html">4.1 独立版与本机历史档案</a><a href="/whole.html">4.0 整机造型工作台</a>
 <details><summary>对照练习</summary><p><a href="/trial.html">整机造型盲评</a></p><p><a href="/blind.html">概念盲评</a></p><p><a href="/debrief32.html">概念盲评复盘</a></p></details></section>
 </div></div>`;
}
function memoryPage(){
 const m=state.memory;
 const update=m.latest||(latest?.version===m.version?latest:null);
 return `${subhead('设计记忆','每次提交评审后重新计算偏好，下一轮造型推导自动参考。')}
 <div class="cols">
  <div class="flow"><section class="box pad"><div class="row"><h2>评审来源</h2><small>版本 ${esc(m.version)}</small></div>
   ${meters()}${(m.sources||[]).map(s=>`<div class="source row"><b>${esc(s.source||s.id)}</b><span>${esc(s.rows)} 条评分 · ${esc(s.transfers)} 条意见</span>${state.rounds.some(r=>r.id===s.id)?`<a href="${esc(url(s.id))}">查看</a>`:button('withdraw:'+state.memory.sources.indexOf(s),'撤回','link')}</div>`).join('')}
   ${sources()}
  ${update?`<h3>最近一次学习</h3><p>${esc(update.text)}</p>
   <details><summary>查看同一目标下的变化</summary>${(update.changes||[]).filter(r=>r.before!==r.after||r.section||r.reroute).map(r=>`<div class="source row"><b>${esc(r.title)}</b><span>第 ${esc(r.before)} 名 → 第 ${esc(r.after)} 名${r.section?' · 截面调整':''}${r.reroute?' · 做法调整':''}</span></div>`).join('')||'<p>本次未改变排序、截面或做法。</p>'}</details>`:''}
  ${m.early?.length?`<details><summary>早期局部点评原文</summary>${m.early.map(x=>`<p><b>第 ${esc(x.round)} 轮</b>　${esc(x.text)}</p>`).join('')}</details>`:''}</section><section class="box pad"><h2>局部意见 <span class="count">${(m.notes||[]).length}</span></h2>
   ${(m.notes||[]).map(note=>`<div class="note"><div class="inline"><b>${esc(state.project.parts[note.zone]||note.zone)}</b><span class="badge">${esc(intents[note.intent]||note.intent||'参考')}</span><small>${esc(note.source)}</small></div><p>${esc(note.text)}</p></div>`).join('')||'<p>还没有可显示的局部意见。评审时可单独勾选允许沿用的标注。</p>'}</section>
  </div><aside class="box pad"><h2>记忆怎样影响设计？</h2><a href="/lab41-shared.html#proof">查看造型推导与学习验证</a>${button('sync','检查本机 4.0 / 4.1 记录')}${button('import','导入评价 JSON')}<p>概念分用于比较设计方向。造型分、首选与两款对比会影响后续排序。渲染分单独记录。</p><p>提交后所有点评会保存在本轮。后续推导仅使用获准沿用的局部意见。它们会在相近造型的对应部位参与推导。</p><p>在方案记录中打开已评审的批次即可查看或撤回。SQLite 备份包含已提交的评价和已上传的图片。未提交的草稿只在当前浏览器中自动保存。</p><a href="/api/v5/backup" download>下载项目备份</a></aside>
 </div>`;
}
function guide(){
 return `${subhead('用 GPT 生成概念图','工作台负责推导与评审。普通 GPT 对话无法读取本机数据库，请复制任务书到支持生图的对话。')}
 <div class="cols"><div class="flow">
 <section class="box pad"><h2>先在工作台推导造型</h2><p>填写需求并选择方案数量。展开感知目标与结构余量，可以进一步限制希望改变的地方。</p><a href="#home">返回工作台</a></section>
 <section class="box pad"><h2>带着任务书去生图</h2><p>在「逐款评审」里复制出图任务，确认其中的需求和点评可以交给 GPT 后，粘贴到支持生图的对话。有结构参考图时，一并提供给 GPT。</p><blockquote>${esc(demo)}</blockquote>${button('sample','复制示例','primary')}</section>
 <section class="box pad"><h2>回到原方案提交评审</h2><p>为没有配图的方案上传生成结果。点击图片标注细节，给概念和造型打分。提交后，工作台会重新计算偏好与后续推导。</p><a href="#memory">查看设计记忆</a></section></div>
 <aside class="box pad"><h2>保留旧版记录</h2><p>原浏览器中的本地草稿不会跨站点同步。已有完整评分文件时，可以从这里导入。未完成的草稿不计入学习。支持导入本项目的 4.0、4.1 档案及现有批次的 5.0 评价 JSON。完整备份为 SQLite 文件，请妥善保管。</p>${button('import','导入历史评价')}<a href="/api/v5/backup" download>下载项目备份</a>${constraints(state.project.keep)}</aside></div>`;
}
function storageKey(){return 'formlab.v5.draft.'+state.project.id+'.'+round.id}
function prepare(keepDraft=false){
 const draft={ratings:Object.fromEntries(round.cards.map(c=>[c.id,{marks:[]}])),pairs:[],winner:''};
 locked=!!round.review;
 stale=transient=false;
 let local=null;
 try{saved=localStorage.getItem(storageKey());local=saved&&JSON.parse(saved)}
 catch{transient=true}
 const validDraft=local?.ratings&&Array.isArray(local.pairs)&&local.pairs.every(p=>p&&round.cards.some(c=>c.id===p.left)&&round.cards.some(c=>c.id===p.right))&&round.cards.every(c=>local.ratings[c.id]&&Array.isArray(local.ratings[c.id].marks));
 if(!validDraft&&local)transient=true;
 if(!keepDraft)rev=locked?round.review:validDraft?local:draft;
 rev.pairs??=[];
 for(const c of round.cards){
  rev.ratings[c.id]??={};
  rev.ratings[c.id].marks??=[];
  for(const m of rev.ratings[c.id].marks)if(m.effect==='reroute')m.effect='rethink';
 }
}
function save(){
 if(stale||locked)return;
 try{
  if(saved!==localStorage.getItem(storageKey())){stale=true;paint();return}
  const payload=JSON.stringify(rev);localStorage.setItem(storageKey(),payload);saved=payload;
 }catch{transient=true}
 const output=$('#save');
 if(output)output.textContent=stamp();
}
const stamp=()=>locked?'已提交':stale?'草稿已变化':transient?'仅在当前页暂存':saved?'本机草稿已保存':'待评审';
const row=i=>rev.ratings[round.cards[i].id];
const count=()=>round.cards.filter((c,i)=>row(i).concept&&row(i).form).length;
const lead=c=>c.idea||c.pose;
const off=()=>locked||stale;
const transfers=()=>round.cards.flatMap((c,i)=>row(i).marks).filter(m=>m.transfer&&m.text.trim()).length;
function reviewHead(){
 const tabs={all:'全部方案',one:'逐款评审',...(round.cards.length>1?{pair:'两款比较'}:{}),finish:'评审汇总'};
 return `<div class="roundTitle"><div class="row bread"><a class="back" href="#home">工作台</a>
  <div class="inline">${button('export','导出评价','link')}${button('refresh','刷新','link')}</div></div>
 <div class="row"><h1>${esc(round.brief)}</h1><small id="save">${stamp()}</small></div>
 ${(round.warnings||[]).map(s=>`<p>${esc(s)}</p>`).join('')}
 ${stale?'<p class="warn">同批次的本机草稿已变化。请刷新后继续。</p>':''}
 ${report?`<p class="success">${esc(report)}　<a href="#memory">查看记忆</a></p>`:''}
 ${round.goalReason?`<p>推导目标　${esc(round.goalReason)}</p>`:''}
 ${!locked&&!round.legacy&&round.cards.some(c=>!c.image)?`<div class="inline pendingImages"><small>在逐款评审中上传图片，提交评审后锁定。</small>${button('image-request','复制未配图任务','link')}</div>`:''}
 <div class="row"><div class="tabs">${Object.entries(tabs).map(([k,t])=>button(k,t,k===view?'active':'')).join('')}</div><span class="inline"><progress value="${count()}" max="${round.cards.length}"></progress>已评 ${count()} / ${round.cards.length}</span></div></div>`;
}
function picture(i,mode='open'){
 const c=round.cards[i],img=sameURL(c.image);
 if(!img)return '';
 const mark=mode==='mark';
 return `<div class="pic ${mark&&!off()?'edit':''}"><img src="${img}" alt="${esc(c.title)}" data-act="${mode}:${i}" draggable="false">
 ${mark?row(i).marks.map((m,n)=>Number.isFinite(m.x)&&Number.isFinite(m.y)?`<button title="查看标注 ${n+1}" class="pin" data-act="pin:${n}" style="top:${m.y*100}%;left:${m.x*100}%">${n+1}</button>`:'').join(''):''}
 </div>`;
}
function allCards(){
 return `<div class="gallery">${round.cards.map((c,i)=>`<article class="box tile">${picture(i,'card')}<div class="in">
 <h3>${button('card:'+i,num(i)+'　'+c.title,'heading')}</h3>
 <p>${esc(lead(c))}</p><div class="row"><small>${rev.winner===c.id?'本轮首选 · ':row(i).star?'值得深化 · ':''}${row(i).concept&&row(i).form?'概念 '+esc(row(i).concept)+'　造型 '+esc(row(i).form):'待评分'}</small>${button('card:'+i,locked?'回看':'评审')}</div></div></article>`).join('')}</div>${constraints(round.keep||state.project.keep)}`;
}
function task(c){
 const fields=Object.entries(state.layers).filter(([k])=>c[k]).map(([k,v])=>v+'　'+c[k]);
 const fallback=[c.title,lead(c),...(round.keep||state.project.keep),...fields].join('\n');
 return '请按照下列设计任务书单独生成一张工业产品概念图，展示完整的园区维护舱。保持门洞、操作终端和信息板的位置与比例。\n'+(c.prompt||fallback);
}
function outline(c,expanded=false){
 return `<details ${expanded?'open':''}><summary>造型推导</summary>
  ${Object.entries({...state.layers,tradeoff:'要权衡的地方',test:'怎样验证'}).map(([k,label])=>c[k]?`<p><b>${esc(label)}</b>　${esc(c[k])}</p>`:'').join('')}</details>
 ${c.why?`<details><summary>选择依据</summary><p>${esc(c.why)}</p></details>`:''}
 <details><summary>GPT 任务书</summary><p class="multiline">${esc(task(c))}</p>${button('prompt:'+round.cards.indexOf(c),'复制任务书')}</details>`;
}
function legacyBox(box){
 if(!box||![box.x,box.y,box.w,box.h].every(Number.isFinite))return '';
 const view=({iso:'立体图',front:'正面',side:'侧面'})[box.view]||'原图';
 const pct=n=>Math.round(n*100);
 return `<small>${esc(view)} · 门开启 ${pct(box.door)}% · 左 ${pct(box.x)}%，上 ${pct(box.y)}%，宽 ${pct(box.w)}%，高 ${pct(box.h)}%</small>`;
}
function fields(m,n){
 const select=(field,label,o,disabled=false)=>`<select data-mark="${n}" data-key="${field}" aria-label="${label}" ${off()||disabled?'disabled':''}>${opt(o,m[field])}</select>`;
 return `<section class="mark" id="note-${n}"><div class="row"><b>${Number.isFinite(m.x)?'图上标记':m.box?'原图选框':'文字标注'} ${n+1}</b>${off()?'':button('remove:'+n,'移除','link')}</div>
 ${legacyBox(m.box)}<div class="inputs">${select('zone','部位',state.project.parts)}${select('field','造型层次',state.layers)}${select('intent','意图',intents)}${select('effect','修改动作',effects,m.intent!=='change')}</div>
 <textarea aria-label="局部点评 ${n+1}" maxlength="600" rows="2" data-key="text" data-mark="${n}" placeholder="描述你希望保留或改动的地方" ${off()?'disabled':''}>${esc(m.text)}</textarea>
 <label><input type="checkbox" data-key="transfer" data-mark="${n}" ${m.transfer?'checked':''} ${off()?'disabled':''}> 允许下轮在相近造型的同一部位沿用</label></section>`;
}
function strip(){
 return `<div class="strip">${round.cards.map((c,i)=>button('card:'+i,num(i)+(row(i).form&&row(i).concept?' ✓':''),i===idx?'primary':'')).join('')}</div>`;
}
function one(){
 const c=round.cards[idx],r=row(idx);
 const grade=(k,label)=>`<div class="grade"><b>${label}</b>${[1,2,3,4,5].map(n=>button('rate:'+k+':'+n,n,r[k]===n?'primary':'',off())).join('')}</div>`;
 return `${strip()}<div class="cols study">
 <div class="box display">${picture(idx,'mark')}
 <div class="pad">${c.image?`<div class="row"><small>${locked?'点标记回看局部意见':'点击图片添加标注，记得核对部位。'}</small><div class="inline"><a download href="${sameURL(c.original)||sameURL(c.image)}">下载原图</a>${button('open:'+idx,'放大','link')}</div></div>`:locked||round.legacy?'':`<div class="inline">${button('upload:'+idx,'上传概念图','primary',off())}${button('prompt:'+idx,'复制出图任务','link')}</div><small>支持 PNG、JPEG、WebP，单张不超过 12 MB。</small>`}
 <h2>${num(idx)}　${esc(c.title)}</h2><p>${esc(lead(c))}</p>${outline(c,!c.image)}${constraints(round.keep||state.project.keep)}</div></div>
 <section class="box pad grades">
 <div class="row"><h2>${locked?'已提交的评价':'给这款评分'}</h2>${round.cards.length>1?button('compare','对比','link'):''}</div>
 ${grade('concept','设计概念')}${grade('form','造型与配色')}${c.image?grade('quality','渲染 · 可选'):''}
 <small>1 很不喜欢　·　3 一般　·　5 很喜欢</small>
 <label class="star"><input id="star" type="checkbox" ${r.star?'checked':''} ${off()?'disabled':''}> 值得深化</label>
 <textarea aria-label="整机点评" id="overall" rows="2" maxlength="1000" placeholder="整机点评，仅保留在本轮记录中" ${off()?'disabled':''}>${esc(r.notes)}</textarea>
 <div class="row"><h3>局部点评 <span class="count">${r.marks.length}</span></h3>${off()?'':button('add','＋ 文字标注','link')}</div>
 <div id="remarks">${r.marks.map(fields).join('')}</div>
 <div class="bottom row">${idx>0?button('card:'+(idx-1),'上一款'):button('all','全部方案')}${idx<round.cards.length-1?button('card:'+(idx+1),'下一款','primary'):button('finish','评审汇总','primary')}</div></section>
 </div>`;
}
function currentPair(){
 const [l,r]=pair.map(i=>round.cards[i].id);
 const n=rev.pairs.findIndex(p=>(p.left===l&&p.right===r)||(p.right===l&&p.left===r));
 const obj=rev.pairs[n];
 return {n,l,r,choice:!obj?'':!['left','right'].includes(obj.choice)?obj.choice:obj[obj.choice]===l?'left':'right'};
}
function compare(){
 const choice=currentPair().choice;
 return `<div class="two">${pair.map((i,k)=>{
  const c=round.cards[i];
  return `<article class="box display"><div class="bar"><select aria-label="第${k+1}款" data-side="${k}">${opt(round.cards.map((t,n)=>num(n)+'　'+t.title),i)}</select></div>
  ${picture(i)}<div class="pad"><h3>${esc(c.title)}</h3><p>${esc(lead(c))}</p>${button('card:'+i,'单款评价','link')}${outline(c,!c.image)}</div></article>`;
 }).join('')}</div><div class="row box pad compare">
 <div><h3>哪款更值得继续做？</h3><small>已比较 ${rev.pairs.length} 组，可跳过。${choice==="neither"?"该组都不选。":choice==="unsure"?"该组难判断。":""}</small></div>
 <div class="inline">${Object.entries({left:num(pair[0])+' 更好',tie:'差不多',right:num(pair[1])+' 更好'}).map(([key,t])=>button('vote:'+key,t,choice===key?'primary':'',off())).join('')}${choice&&!off()?button('vote:clear','清除','link'):''}</div>
 ${button('finish','评审汇总')}</div>`;
}
function finish(){
 const summary=round.cards.map((c,i)=>`<div class="line row">
 <div class="grow">${button('card:'+i,num(i)+'　'+c.title,'heading')}
 <small>概念 ${esc(row(i).concept||'—')}　造型 ${esc(row(i).form||'—')}${row(i).quality?'　渲染 '+esc(row(i).quality):''}　标注 ${row(i).marks.length} 条${row(i).star?'　★ 值得深化':''}</small></div>
 ${button('best:'+i,rev.winner===c.id?'本轮首选':'选为首选',rev.winner===c.id?'primary':'',off())}</div>`).join('');
 return `<div class="cols"><div class="box pad"><h2>评审汇总</h2>${summary}<div class="row line">没有喜欢的方案也可以提交。${button('best:none','本轮无首选',rev.winner==='none'?'primary':'',off())}</div></div>
 <aside class="box pad"><h2>${locked?'本轮已写入记忆':'提交评审'}</h2>
 <p>已评 ${count()} / ${round.cards.length} 款，比较 ${rev.pairs.length} 组。已授权沿用 ${transfers()} 条局部点评。</p>
 ${rev.pairs.length?`<details><summary>回看两款比较</summary>${rev.pairs.map((p,i)=>{
 const l=round.cards.findIndex(c=>c.id===p.left),r=round.cards.findIndex(c=>c.id===p.right);
 const vote=({left:num(l)+' 更好',right:num(r)+' 更好',tie:'差不多',neither:'都不选',unsure:'难判断'})[p.choice]||'未判断';
 return button('pair-view:'+i,num(l)+' 与 '+num(r)+'　'+vote,'link');
 }).join('<br>')}</details>`:''}
 ${locked?`<p>${esc(report||'下一轮会参考已提交的评分和授权意见。')}</p><p><a href="#memory">查看设计记忆</a></p>${button('undo','撤回本轮评价')}`:`<p>请给每款的概念和造型打分，再选出首选或明确无首选。渲染分单独保存。</p>${button('submit','提交并更新记忆','primary',off())}`}</aside></div>`;
}
function paint(reset=false){
 main.innerHTML=reviewHead()+({one,all:allCards,pair:compare,finish})[view]();
 if(reset)scrollTo(0,0);
}
function pinFocus(n){
 const el=$('#note-'+n);
 if(el){el.scrollIntoView({block:'center'});el.querySelector('textarea').focus({preventScroll:true})}
}
function addMark(e,img){
 const list=row(idx).marks;
 if(list.length>=30)return toasty('每款最多 30 条局部点评。');
 const m={zone:'entry',field:'detail',intent:'change',effect:'note',text:'',transfer:false};
 if(img){
  const box=img.getBoundingClientRect();
  m.x=Math.min(1,Math.max(0,(e.clientX-box.x)/box.width));m.y=Math.min(1,Math.max(0,(e.clientY-box.y)/box.height));
  m.zone=m.y<.20?'canopy':m.y>.84?'base':m.x>.57?'side':m.x>.39&&m.y>.55?'control':'entry';
 }
 list.push(m);save();paint();pinFocus(list.length-1);
}

function commit(){
 const missing=round.cards.findIndex((_,i)=>!row(i).concept||!row(i).form);
 if(missing>=0){idx=missing;view='one';paint(true);return toasty('请先完成 '+num(idx)+' 的概念与造型评分')}
 for(const [i] of round.cards.entries()){
  const n=row(i).marks.findIndex(m=>!m.text.trim());
  if(n>=0){idx=i;view='one';paint();pinFocus(n);return toasty('请填写该处标注，或移除空标注。')}
 }
 if(!rev.winner)return toasty('请选择首选，或勾选本轮无首选。');
 ask('提交本轮评审？','将保存 '+count()+' 款评分、'+rev.pairs.length+' 组比较和 '+transfers()+' 条获准沿用的意见。提交后可在汇总中撤回。','submit','提交评审');
}
async function confirmReview(){
 if(busy||stale)return;
 const undo=confirmation==='undo';
 const key=storageKey(), id=round.id, requestSerial=serial;
 $('#check').close();
 await write(async()=>{
  const out=await request('/rounds/'+encodeURIComponent(id)+'/review',undo?'DELETE':'POST',undo?undefined:rev);
  try{localStorage.removeItem(key)}catch{}
  if(requestSerial!==serial||!round||round.id!==id)return;
  state.memory=out.memory;
  latest=out.changes?{version:out.memory.version,text:out.impact,changes:out.changes}:null;
  if(undo){
   round.review=null;
   prepare(true);save();
   view='finish';
  }else{
   round.review=rev;
   locked=true;view='finish';
  }
  report=out.impact;
  paint(true);
 });
}
function showImage(i){
 $('#zoom strong').textContent=round.cards[i].title;
 $('#zoom .scroll').innerHTML=`<img alt="${esc(round.cards[i].title)}" src="${sameURL(round.cards[i].image)}" data-act="zoom-fit">`;
 $('#zoomFit').textContent='原始大小';
 $('#zoom').showModal();
}
function go(action,e,el){
 const [a,b,t]=action.split(':'),n=Number(b);
 if(a==='sample')return copy(demo).catch(ex=>toasty(ex.message));
 if(a==='example'){$('#brief').value='让园区维护舱显得轻盈，让工作人员更容易找到门前的操作区。保留前檐和门洞，兼顾冲洗与检修。';$('#brief').focus();return}
 if(a==='sync')return route(true);
 if(a==='withdraw'&&state&&!busy){
   withdrawal=state.memory.sources[n]?.id;
   if(withdrawal)return ask('从设计记忆中撤回旧版评价？','这条来源将不再参与推导。原浏览器里的旧档案会保留。','withdraw','确认撤回');
 }
 if(a==='refresh')return route();
 if(a==='show-design'){$('#design').scrollIntoView({block:'start'});$('#brief').focus({preventScroll:true});return}
 if(a==='import'){
  if(busy||!state)return;
  if(stale)return toasty('请先导出草稿并刷新页面。');
  $('#packet').value='';$('#packet').click();return;
 }
 if(a==='retry')return location.reload();
 if(a==='close')return $('#zoom').close();
 if(a==='zoom-fit'){
  const actual=$('#zoom img').classList.toggle('full');
  $('#zoomFit').textContent=actual?'适应窗口':'原始大小';
  return;
 }
 if(a==='cancel')return $('#check').close();
 if(a==='confirm'){
   if(confirmation==='withdraw'){
    $('#check').close();
    return write(async()=>{
     const out=await request('/rounds/'+encodeURIComponent(withdrawal)+'/review','DELETE');
     await route();toasty(out.impact);
    });
   }
   if(confirmation==='upload'||confirmation==='import')return sendFile();
   return confirmReview();
 }
 if(!round||busy)return;
 if(a==='upload'&&!round.legacy&&!off()&&!round.cards[n].image){
   imageTarget={i:n,id:round.id,serial};
   $('#picture').value='';$('#picture').click();return;
 }
 if(a==='export')return exportReview();
 if(a==='image-request')return copy(round.cards.filter(c=>!c.image).map(task).join('\n\n')).catch(ex=>toasty(ex.message));
 if(a==='prompt')return copy(task(round.cards[n])).catch(ex=>toasty(ex.message));
 if(a==='open')return showImage(n);
 if(['all','one','pair','finish'].includes(a)){view=a;return paint(true)}
 if(a==='card'){idx=n;view='one';return paint(true)}
 if(a==='pair-view'){
  const p=rev.pairs[n];
  pair=[p.left,p.right].map(id=>round.cards.findIndex(c=>c.id===id));view='pair';return paint(true)
 }
 if(a==='compare'){pair=[idx,(idx+1)%round.cards.length];view='pair';return paint(true)}
 if(a==='pin')return pinFocus(n);
 if(stale)return;
 if(a==='undo'&&locked&&!round.readOnly)return ask('撤回这次评审？','项目会移除本轮反馈并重新计算个人偏好。本浏览器会保留一份可以修改的草稿。','undo','确认撤回');
 if(locked)return;
 const r=row(idx);
 if(a==='submit')return commit();
 if(a==='add'||a==='mark')return addMark(e,a==='mark'&&el);
 if(a==='remove')r.marks.splice(n,1);
 if(a==='rate'){
  if(b==='quality'&&r[b]===Number(t))delete r[b];
  else r[b]=Number(t);
 }
 if(a==='best')rev.winner=b==='none'?'none':round.cards[n].id;
 if(a==='vote'){
  const {n,l,r}=currentPair();
  if(n>=0)rev.pairs.splice(n,1);
  if(b!=='clear')rev.pairs.push({left:l,right:r,choice:b});
 }
 save();paint();
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-act]');
 if(el){e.preventDefault();go(el.dataset.act,e,el)}
});
document.addEventListener('submit',e=>{
 if(e.target.id!=='design')return;
 e.preventDefault();
 const brief=$('#brief').value.trim(), count=Number($('#amount').value);
 if(!brief)return toasty('请输入设计需求。');
 write(async()=>{
  const primary=$('#primary').value,secondary=$('#secondary').value;
  if(primary&&primary===secondary)throw Error('请选择两个不同的感知目标。');
  const memory=$('#useMemory').checked;
  const limits=Object.fromEntries($$('[data-limit]').filter(t=>t.value!=='').map(t=>[t.dataset.limit,t.valueAsNumber]));
  const data=await request('/design','POST',{brief,count,images:false,memory,...primary?{primary}:{},...secondary?{secondary}:{},limits});
  location.hash=url(data.id);
 });
});
main.addEventListener('change',e=>{
 const el=e.target;if(el.dataset.side===undefined)return;
 const k=Number(el.dataset.side),v=Number(el.value);
 if(pair[1-k]===v)pair[1-k]=pair[k];
 pair[k]=v;paint();
});
main.addEventListener('input',e=>{
 const el=e.target;
 if(!round||off()||busy)return;
 const r=row(idx);
 if(el.id==='star')r.star=el.checked;
 else if(el.id==='overall')r.notes=el.value;
 else if(el.dataset.mark!==undefined){
  const n=Number(el.dataset.mark),m=r.marks[n],k=el.dataset.key;
  m[k]=k==='transfer'?el.checked:el.value;
  if(k==='intent'){
   if(m.intent!=='change')m.effect='note';
   const effect=$('#note-'+n+' [data-key="effect"]');
   effect.disabled=m.intent!=='change';effect.value=m.effect;
  }
 }else return;
 save();
});
function exportReview(){
 const completed=count()===round.cards.length&&!!rev.winner&&round.cards.every((_,i)=>row(i).marks.every(m=>m.text.trim()));
 const doc={schema:'formlab.review.offline.v5',id:round.id,projectId:state.project.id,order:round.cards.map(c=>c.id),review:rev,completed,exportedAt:new Date().toISOString()};
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(doc,null,2)],{type:'application/json'}));
 a.download='FormLab5-'+(completed?'Review':'Draft')+'-'+round.id+'.json';
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 if(!completed)toasty('已导出草稿，完成评分和首选后方可导入。');
}
$('#packet').addEventListener('change',e=>{
 const file=e.target.files[0];if(!file)return;
 if(file.size>15*1024*1024)return toasty('单个评价文件不能超过 15 MB。');
 if(!file.name.toLowerCase().endsWith('.json'))return toasty('请使用 JSON 格式。');
 selectedFile=file;
 ask('导入评价档案？','将核对「'+file.name+'」的项目和批次，导入有效记录并更新记忆。请只导入本人信任的文件。','import','核对并导入');
});
$('#picture').addEventListener('change',e=>{
 const file=e.target.files[0];if(!file||imageTarget?.serial!==serial)return;
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12*1024*1024||file.size===0)return toasty('请选择不超过 12 MB 的 PNG、JPEG 或 WebP 图片。');
 selectedFile=file;
 ask('确认关联这张图？','「'+file.name+'」将关联至 '+num(imageTarget.i)+'「'+round.cards[imageTarget.i].title+'」。关联后不能替换。','upload','确认上传');
});
async function sendFile(){
 $('#check').close();
 const file=selectedFile,kind=confirmation,target=imageTarget,seq=serial;
 selectedFile=null;
 await write(async()=>{
  if(kind==='import'){
   let packet;
   try{packet=JSON.parse((await file.text()).replace(/^\uFEFF/,''))}catch{throw Error('文件不是可解析的 JSON。')}
   if(seq!==serial)return;
   if(packet.schema==='formlab.review.offline.v5'&&packet.completed===false)throw Error('这份评价还没有填完，请先在原评审页面完成后导出。');
   const out=await request('/import','POST',{packet});
   if(out.changes?.length)latest={version:out.memory.version,text:out.impact,changes:out.changes};
   if(seq===serial)await route();
   toasty(out.impact||('已导入 '+(out.inserted?.length||0)+' 轮，跳过 '+(out.skipped?.length||0)+' 轮。'));
  }else{
   if(!target||target.serial!==seq||!round||off()||target.id!==round.id)throw Error('当前评审已切换，请重新选择方案。');
   const id=encodeURIComponent(round.id),key=encodeURIComponent(round.cards[target.i].id);
   await request('/rounds/'+id+'/image/'+key,'POST',file);
   if(seq!==serial)return;
   const [db,nr]=await Promise.all([request('/state'),request('/rounds/'+id)]);
   if(seq!==serial)return;
   state=db;round=nr;prepare(true);
   if(round.review)rev=round.review;
   view='one';idx=target.i;paint(true);toasty('概念图已关联，请点图标注。');
  }
 });
}
async function route(sync=false){
 const seq=++serial;
 const [tab,id]=location.hash.slice(1).split('/');
 const active=['guide','memory'].includes(tab)?tab:'home';
 for(const a of $$('nav a'))a.classList.toggle('active',a.hash==='#'+active);
 if($('#check').open)$('#check').close();
 if($('#zoom').open)$('#zoom').close();
 round=null;stale=false;state=null;
 main.innerHTML='<p class="pad">正在读取项目记录…</p>';
 try{
  if(sync){
   $('#message').hidden=false;
   $('#message').textContent='正在检查同一浏览器的旧版记录…';
   try{$('#message').textContent=await window.formlabSync?.(sync==='first'?undefined:true)||''}
   catch{$('#message').textContent='暂时无法检查旧记录，仍可使用当前项目。'}
   $('#message').hidden=!$('#message').textContent;
  }
  const [db,nr]=await Promise.all([request('/state'),tab==='r'&&id?request('/rounds/'+encodeURIComponent(decodeURIComponent(id))):null]);
  if(seq!==serial)return;
  state=db;round=nr;report='';stale=false;
  if(round){
   prepare();idx=0;pair=[0,1];view=round.cards.length===1?'one':'all';paint();
   document.title='FormLab 5.0 · 方案评审';
  }else{
   main.innerHTML=active==='guide'?guide():active==='memory'?memoryPage():home();
   document.title='FormLab 5.0 · '+$('main h1').textContent;
  }
 }catch(e){
  if(seq!==serial)return;
  main.innerHTML=`<section class="box pad error"><h2>暂时无法打开项目</h2><p>${esc(e.message)}</p><div class="inline">${button('retry','重新载入')}<a href="#home">返回工作台</a></div></section>`;
 }
 scrollTo(0,0);
}
window.addEventListener('hashchange',()=>route());
window.addEventListener('storage',e=>{
 if(round&&e.key===storageKey()&&!locked){stale=true;paint()}
});
route('first');
})();
