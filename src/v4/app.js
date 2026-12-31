'use strict';
const core=require('./core'),{project,prior,review,evidence,forms,layers,lenses,observers}=core;
const {figure,sectionGraph}=require('./figure');
const $=s=>document.querySelector(s), app=$('#app'), pop=$('#dialog');
const icons={
 paths:'M4 18V6h6m-3-3 3 3-3 3M4 12h16m-3-3 3 3-3 3M4 18h6m-3-3 3 3-3 3',home:'M3 9 12 4 21 9 12 14ZM3 12l9 5 9-5M3 15l9 5 9-5',compare:'M4 4h6v16H4zM14 4h6v16h-6z',
 judge:'M8 5H5v16h14V5h-3M9 3h6v4H9zM8 14l3 3 5-6',ref:'M4 4h4v16H4zM11 4v16M15 5l3-1 3 15-3 1z',
 folder:'M3 6V4h7l2 3h9v13H3zm0 4h18',history:'M3 11a9 9 0 1 1 3 7M3 4v7h6M12 7v5l4 2',
 set:'M4 6h7m4 0h5M4 12h2m4 0h10M4 18h10m4 0h2M11 4v4h4V4zM6 10v4h4v-4zM14 16v4h4v-4z',
 arrow:'M4 12h16m-6-6 6 6-6 6',down:'M6 9l6 6 6-6',back:'m15 5-7 7 7 7',next:'m9 5 7 7-7 7',
 cube:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10',
 expand:'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',external:'M11 4H4v16h16v-7m-6-9h6v6M10 14 20 4',
 file:'M5 3h10l4 4v14H5zM14 3v6h5M8 13h8m-8 4h6',export:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 import:'M12 16V4m-5 5 5-5 5 5M4 15v5h16v-5',copy:'M9 9h11v12H9zM15 6V3H4v13h2',x:'M5 5l14 14M5 19 19 5',
 eye:'M2 12Q12-2 22 12Q12 26 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 edit:'M5 15 17 3l4 4-12 12-6 2ZM14 6l4 4',star:'m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9Z',
 check:'M4 12l5 5L20 6',info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.2',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',reset:'M4 5v6h6M4 11a8 8 0 1 1 2 7'
};
const I=(id,size=17)=>'<svg class="icon" width="'+size+'" height="'+size+'" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[id]+'"/></svg>';
const logo='<span class="brand"><svg width="34" height="34" viewBox="0 0 34 34" fill="none"><path fill="#fa5926" d="M2 10 17 2l15 8-15 8z"/><path fill="#ff8154" d="M2 13l13 7v12L2 25Z"/><path fill="#ef4611" d="M18 20l14-7v6l-14 7Z"/></svg>FormLab<small>4.0</small></span>';
const e=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','>':'&gt;','<':'&lt;','"':'&quot;',"'":'&#39;'}[x]));
const num=i=>String(i+1).padStart(2,'0');
const btn=(action,label,cls='',title='')=>'<button class="'+cls+'" data-do="'+action+'" '+(title?'aria-label="'+e(title)+'" title="'+e(title)+'"':'')+'>'+label+'</button>';
const tool=(a,i,t)=>btn(a,I(i),'square',t);
const menu=(obj,value)=>Object.entries(obj).map(([k,l])=>'<option value="'+e(k)+'"'+(k===value?' selected':'')+'>'+e(l)+'</option>').join('');
const link=(url,t)=>'<a href="'+e(url)+'" target="_blank" rel="noreferrer">'+e(t)+I('external',14)+'</a>';
const block=(label,value)=>'<div class="line"><b>'+e(label)+'</b><span>'+e(value)+'</span></div>';
const hint=t=>'<p class="hint">'+I('info',15)+'<span>'+e(t)+'</span></p>';
const group=(label,field)=>'<label><span>'+label+'</span>'+field+'</label>';
const STORAGE='formlab.4.'+project.id;
let history=[],draft=null,opts=core.settings(),tab='home',idx=0,detail='rule',view='iso',door=0,show=true,duo=[0,1],step=0,compareVote=false,lib='case',round=-1;
let toastTimer,storeError='',stale=false,stored=null;
function notify(text){const t=$('#toast');(pop.open?pop:document.body).appendChild(t);t.textContent=text;t.classList.add('on');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('on'),3600)}
try{
 const json=stored=localStorage.getItem(STORAGE);
 if(json)({history,draft,opts}=core.restore(JSON.parse(json)));
}catch(err){storeError='旧记录无法载入。请先导出原始记录。'+err.message}
let batch=core.develop(opts,history);
function backup(){return core.serialize(history,draft,opts)}
function save(){
 if(storeError){notify(storeError);return}
 try{
  if(stale||stored!==localStorage.getItem(STORAGE)){changedElsewhere();return}
  const next=JSON.stringify(backup());localStorage.setItem(STORAGE,next);stored=next;
 }
 catch(err){notify('浏览器无法保存，请在离开页面前导出备份。')}
}
function changedElsewhere(){
 stale=true;
 dialog('另一个标签页更新了项目','<p>当前页已停止写入，避免覆盖刚保存的评分。可先导出本页记录，再载入最新进度。</p><div class="actions end">'+btn('download','导出本页','btn')+btn('refresh','载入最新进度','btn primary')+'</div>');
}
window.addEventListener('storage',ev=>{if(ev.key===STORAGE&&!stale&&ev.newValue!==stored)changedElsewhere()});
function file(name,data,type='application/json'){
 const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');
 a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function dialog(title,html,wide=false){
 if(pop.contains($('#toast')))document.body.appendChild($('#toast'));pop.className=wide?'wide':'';pop.innerHTML='<div class="dialogHead"><h2>'+e(title)+'</h2>'+tool('close','x','关闭')+'</div><div class="dialogBody">'+html+'</div>';
 if(!pop.open)pop.showModal();pop.scrollTop=0;
}
pop.addEventListener('close',()=>{if(pop.contains($('#toast')))document.body.appendChild($('#toast'))});
const sections={paths:'概念探索',home:'造型工作台',compare:'方案对比',judge:'盲评中心',ref:'研究资料'};
function render(top=false){
 app.innerHTML='<header><div class="bar">'+logo+'<nav>'+Object.entries(sections).map(([id,name])=>btn('tab:'+id,I(id)+name+(id==='judge'&&draft?'<i></i>':''),tab===id?'current':'')).join('')+'</nav>'+btn('record',I('history')+'项目记录','record')+'</div></header><main>'+
 (storeError?hint(storeError):'')+({paths,home:home,compare:comparePage,judge:judge,ref:references})[tab]()+'</main>';
 const sel=$('.choice.picked');
 if(sel&&sel.parentNode.scrollWidth>sel.parentNode.clientWidth)sel.parentNode.scrollLeft=Math.max(0,sel.offsetLeft-sel.parentNode.offsetLeft-16);
 if(top)window.scrollTo(0,0);
}
function pageHead(title,desc,buttons='',tag=''){
 return '<section class="intro"><div><div class="crumb">'+I('folder',15)+e(project.name)+I('next',12)+e(tag||sections[tab])+'</div><h1>'+e(title)+'</h1><p>'+e(desc)+'</p></div><div class="actions">'+buttons+'</div></section>';
}
const compact=(c,blind=false)=>'<div class="tiny">'+figure(c,project,'iso',true,0,blind)+'</div>';
function viewer(c,{blind=false,mini=false,zoom=false}={}){
 const controls=(items,intent,selected)=>'<div class="seg">'+Object.entries(items).sort((a,b)=>intent==='door'?a[0]-b[0]:0).map(([id,n])=>btn(intent+':'+id,n,String(selected)===id?'on':'')).join('')+'</div>';
 const badge=blind?'匿名示意':(mini?'':'体块示意');
 return '<div class="canvas '+(mini?'mini ':'')+(zoom?'large':'')+'"><div class="toolbar"><span>'+(!mini?I('cube',16)+badge:'')+'</span><div>'+controls({iso:'轴测',front:'正面',side:'侧面'},'view',view)+(mini||zoom?'':tool('zoom','expand','放大查看'))+'</div></div>'+
 '<div class="model">'+figure(c,project,view,false,door,blind||!show)+'</div>'+
 '<div class="canvasfoot">'+(blind?'<small>仅看体块</small>':btn('tint','<em class="'+(show?'hot':'')+'"></em>'+(show?'突出造型部位':'显示造型部位'),'legend'))+
 '<div class="door"><span>卷帘</span>'+controls({'0':'关闭','0.5':'半开','1':'全开'},'door',door)+'</div></div></div>';
}
function home(){
 const b=batch,{cards,brief}=b;
 const head=pageHead(brief.title,brief.idea,btn('settings',I('set')+'调整概念','btn')+btn('start',I('eye')+(draft?'继续盲评':'开始盲评'),'btn primary'),'整机概念');
 if(!cards.length)return head+empty('没有满足当前条件的整机方向','检查内退余量或暂时排除的方向。不会自动放宽结构条件。',btn('reject','查看排除依据','btn')+btn('settings','修改条件','btn primary'));
 const c=cards[idx];
 return head+'<div class="workspace"><aside class="list panel"><div class="listHead"><h2>造型方向 <span>'+num(cards.length-1)+'</span></h2>'+btn('reject','取舍记录'+I('next',14),'subtle')+'</div><div class="choices">'+cards.map((v,i)=>
 btn('pick:'+i,compact(v)+'<span class="choiceText"><b><i>'+num(i)+'</i>'+e(v.short)+'</b><small>'+e(v.summary)+'</small></span>'+I('next',15),'choice '+(i===idx?'picked':''))).join('')+'</div>'+
 '<div class="tail">'+btn('tab:compare',I('compare')+'并排对比','btn full')+'</div></aside>'+
 '<div class="display panel">'+viewer(c)+'<div class="inspect"><div class="who"><div><span class="number">'+num(idx)+'</span><h2>'+e(c.title)+'</h2></div>'+btn('task',I('file')+'GPT 任务书','btn small')+'</div><p>'+e(c.principle)+'</p><div class="under">'+Object.entries({rule:'造型推导',cut:'截面推敲',why:'选择与验证',source:'案例借鉴'}).map(([k,n])=>btn('info:'+k,n,detail===k?'active':'')).join('')+'</div><div class="details">'+info(c)+'</div></div></div></div>'+
 '<div class="fineprint">'+I('info',14)+'示意按已知尺寸和假设位置绘制，局部进退经过放大。未经实体校核。'+btn('structure','固定条件'+I('next',14),'subtle')+'</div>';
}
const six=c=>Object.entries(layers).map(([k,t])=>block(t,c[k])).join('');
function info(c){
 const b=batch.brief;
 if(detail==='rule')return six(c)+c.steps.map(s=>block('修改传递',s)).join('')+hint('观察位置 · '+b.view+'。'+b.focus);
 if(detail==='why')return block('感知目标',b.goal+' · '+b.cue)+block('已知条件',b.fact)+block('重新提问',b.habit)+b.routes.map((t,i)=>block('尝试 '+num(i),t)).join('')+block('取舍',c.tradeoff)+block('反过来试',c.opposite)+block('如何验证',c.test)+block('观察任务',c.watch)+
 '<h3>对照过往评审</h3>'+memoryFor(c)+btn('reject','其他方向为何未入选 '+I('next'),'subtle');
 if(detail==='cut')return '<p class="dim">横向为沿饰件的位置，向下为向内退让。数值为局部可用深度的比例，试验用量不等于实测尺寸。</p><div class="graphs">'+c.profiles.map(p=>'<article><b>'+e(p.part)+'</b><span>'+e(p.role)+'</span>'+sectionGraph(p)+(p.before?'<small>虚线为原截面，橙线为修改后</small>':'')+'<div class="endpoints"><small>'+e(p.from)+'</small><small>'+e(p.to)+'</small></div><p>'+p.stations.map(z=>p.depth===null?Number((z.ratio*100).toFixed(2))+'%':z.mm).join(' · ')+(p.depth===null?'':' mm')+'</p></article>').join('')+'</div>'+btn('settings',I('set')+'修改余量','btn small')+
  (c.probe?'<h3>局部备选试验 · '+e(project.parts[c.probe.zone])+'</h3>'+block('单独试做',c.probe.action)+block(c.probe.param,c.probe.alt.join(' / '))+block('注意',c.probe.risk)+hint('来自早期局部推导器，仅作独立对照。W、H 为该处饰面宽和长，D 为允许内退量。'):'');
 const l=c.caseLink,r=l&&evidence.cases.find(a=>a.id===l.caseId);
 return r?'<h3>'+link(r.url,r.title)+'</h3>'+block('原案事实',r.fact)+block('方法迁移',l.apply)+block('放弃条件',l.avoid)+l.paperIds.map(id=>{const p=evidence.papers.find(x=>x.id===id);return '<p class="citation">'+link(p.url,p.title)+'</p>'}).join(''):hint('当前没有合适的迁移资料。');
}
function memoryFor(c){
 if(!opts.memory)return hint('本轮已关闭历史偏好，仍保留全部固定条件。');
 const seeds=prior.seeds.filter(r=>c.priorIds.includes(r.id)),marks=prior.marks.filter(m=>c.ruleIds.includes(m.rule));
 return (seeds.length?seeds.map(s=>block('旧案 '+s.id+(s.first?' · 首选':''),s.claim)).join('')+hint('局部高分只作同一部位的对照，不计入新造型的整机得分。'):'')+
 marks.map(m=>block('第 '+m.round+' 轮',m.text)).join('')+
 c.feedback.map(t=>block(layers[t.field],project.parts[t.zone]+' · '+intents[t.intent]+' · '+t.text)).join('')+
 block('偏好影响',c.affinity?'本方向从历次整机评价中得到的偏好调整为 '+(2.8*c.affinity).toFixed(2)+'，仅影响顺序。':'尚无此方向的整机偏好调整。');
}
function empty(title,body,cta){return '<div class="empty panel"><h2>'+e(title)+'</h2><p>'+e(body)+'</p><div class="actions">'+cta+'</div></div>'}

const intents={keep:'保留',change:'修改',avoid:'避免'},votes={left:'左边更好',right:'右边更好',tie:'两者相当',neither:'都不喜欢',unsure:'还看不出'};
const mapValues=(o,f)=>Object.fromEntries(Object.entries(o).map(([k,x])=>[k,f(x)]));
function params(){
 const pairs=Object.entries(project.parts);
 dialog('调整概念与结构条件',
 group('想让人感受到什么？','<input id="topic" maxlength="120" value="'+e(opts.topic)+'" placeholder="例如，希望在人行道上经过时感觉更轻盈">')+
 '<div class="split">'+group('概念方向','<select id="intent">'+menu(mapValues(lenses,r=>r.title),opts.intent)+'</select>')+group('从谁的角度看','<select id="obs">'+menu(mapValues(observers,r=>r[0]),opts.view)+'</select>')+'</div>'+
 '<p class="dim" id="intentNote">'+e(lenses[opts.intent].idea)+'</p>'+btn('match','用关键词推荐方向','btn small')+
 '<h3>各部位最多可以向内退多少？</h3><p class="dim">单位为毫米。未知请留空，填 0 会禁止在该处内退。只有核实过的余量适合用来推敲具体尺寸。</p>'+
 '<div class="limits">'+pairs.map(([k,t])=>group(t,'<input id="mm-'+k+'" type="number" min="0" step="any" value="'+(opts.limits[k]??'')+'" placeholder="待测">')).join('')+'</div>'+
 '<details><summary>优先尝试或暂时排除某种组合</summary>'+group('优先尝试','<select id="pin">'+menu({'':'自动选择',...mapValues(forms,r=>r[0])},opts.pin)+'</select>')+
 '<div class="split wrap">'+Object.entries(forms).map(([k,r])=>'<label class="tick"><input type="checkbox" name="omit" value="'+k+'" '+(opts.omit.includes(k)?'checked':'')+'>排除'+e(r[0])+'</label>').join('')+'</div></details>'+
 '<label class="tick"><input id="mem" type="checkbox" '+(opts.memory?'checked':'')+'>参考旧点评与已提交的整机评审</label>'+
 (draft?hint('已有的盲评草稿将保留原始条件。新的条件只用于工作台和下次新建的评审。'):'')+
 '<div class="actions end">'+btn('restoreDefault',I('reset')+'默认条件','btn')+btn('apply','重新推导'+I('arrow'),'btn primary')+'</div>');
}
function update(o){
 const b=core.develop(o,history);
 batch=b;opts=b.opts;idx=0;duo=[0,1];detail='rule';tab='home';save();pop.close();render(true);
 if(opts.pin&&!b.cards.some(c=>c.id===opts.pin))notify('优先方向受结构条件限制，请查看取舍记录。');
}
function openTask(){
 const c=batch.cards[idx];
 dialog('交给 GPT · '+c.short,'<p class="dim">复制到对话中，并一同附上原模型参考图和控制图。当前工作台不会自动发送内容。</p><textarea class="brief" id="task" readonly>'+e(core.prompt(batch,c))+'</textarea><div class="actions end">'+btn('exportTask',I('export')+'导出文本','btn')+btn('copy',I('copy')+'复制任务书','btn primary')+'</div>');
}
function record(){
 dialog('项目记录','<p>已提交 '+history.length+' 轮，'+(draft?'有一轮草稿。':'暂无草稿。')+'当前评审保存在此浏览器和站点内。更换设备、地址或清除缓存前请导出记录。</p>'+
 '<div class="actions">'+btn('download',I('export')+'导出记录','btn primary')+btn('load',I('import')+'导入记录','btn')+'</div>'+
 (history.length?'<h3>整机评审</h3>'+archives():'')+
 (prior.seeds.length?'<details><summary>早期局部方案评分 · '+prior.seeds.length+' 条</summary>'+prior.seeds.map(s=>block(s.id+'  · '+s.concept+' / '+s.form+(s.first?' 首选':''),s.claim)).join('')+'</details>':'')+
 (prior.marks.length?'<details><summary>已找回的局部标注 · '+prior.marks.length+' 条</summary>'+prior.marks.map(m=>block('第 '+m.round+' 轮',m.text)).join('')+'</details>':'')+
 (prior.rules.length?'<details><summary>历史判断 · '+prior.rules.length+' 条</summary>'+prior.rules.map(r=>block(r.mode,r.decision)).join('')+'</details>':'')+
 '<h3>旧版研究</h3><div class="actions">'+link('blind.html','3.2 盲评')+link('debrief32.html','3.2 复盘')+'</div>');
}
function references(){
 const cases=lib==='case',rows=cases?evidence.cases:evidence.papers;
 return pageHead('研究资料','从原始资料里找出设计师做了什么选择，再判断哪一步能用在这台设备上。',btn('structure',I('cube')+'固定条件','btn'))+
 '<div class="panel library"><div class="under">'+btn('lib:case','工业设计案例 · '+evidence.cases.length,cases?'active':'')+btn('lib:paper','论文与方法 · '+evidence.papers.length,cases?'':'active')+'</div>'+
 rows.map((r,i)=>'<article><span class="number">'+num(i)+'</span><div><h3>'+link(r.url,r.title)+'</h3>'+(cases?'<small>'+e(r.source)+'</small>'+block('原案选择',r.fact)+block('怎么借鉴',r.rule)+block('何时放弃',r.exception):'<p>'+e(r.lesson)+'</p>')+'</div></article>').join('')+'</div>';
}
function ordered(){
 const {batch:b,review:v}=draft;
 return v.order.map(k=>b.cards.find(c=>c.id===k));
}
function comparePage(voting=false){
 const cards=voting?ordered():batch.cards;
 if(cards.length<2)return empty('至少需要两个方向才能比较','可以检查余量和排除条件。',btn('settings','修改条件','btn primary'));
 const [x,y]=duo.map(i=>cards[i]),d=core.diff(x,y);
 const options=Object.fromEntries(cards.map((c,i)=>[i,num(i)+'  '+c.short]));
 const old=voting?draft.review.pairs.find(p=>[x.id,y.id].includes(p.left)&&[x.id,y.id].includes(p.right)):null;
 const vote=old?(old.left===y.id?({left:'right',right:'left'}[old.choice]||old.choice):old.choice):'';
 const head=pageHead('并排对比',voting?'提交整轮后才能查看预先记录的排序。选择同一对可修改判断。':batch.brief.title+' · 两侧共用视角和卷帘状态。',voting?btn('backvote',I('back')+'回到评分','btn'):btn('start',I('eye')+(draft?'继续盲评':'开始盲评'),'btn primary'));
 return head+'<div class="compare">'+[x,y].map((c,i)=>'<div class="panel"><div class="compareHead"><span class="number">'+(i?'B':'A')+'</span><select data-duo="'+i+'" aria-label="'+(i?'右':'左')+'侧方案">'+menu(options,String(duo[i]))+'</select></div>'+viewer(c,{mini:true})+'<div class="compareBody"><b>'+e(c.principle)+'</b><p>'+e(c.tradeoff)+'</p></div></div>').join('')+'</div>'+
 (voting?'<div class="panel pad"><h2>这两个你更喜欢哪一个？</h2><div class="actions">'+Object.entries(votes).map(([k,t])=>btn('vote:'+k,t,'btn '+(vote===k?'primary':''))).join('')+'</div>'+(old?'<textarea data-answer="pair" maxlength="4000" placeholder="可选，具体好在哪里？">'+e(old.note)+'</textarea>':'')+'<div class="actions end">'+btn('backvote','已比较 '+draft.review.pairs.length+' 对，回到评分'+I('next'),'btn')+'</div></div>':'')+
 '<section class="panel pad"><h2>哪些地方不同？</h2>'+d.changes.map(ch=>'<div class="triplet"><b>'+e(ch.label)+'</b><span>'+e(ch.left)+'</span><span>'+e(ch.right)+'</span></div>').join('')+hint(d.test)+'<details><summary>需要回到实物验证的地方</summary>'+d.checks.map(t=>'<p>'+e(t)+'</p>').join('')+'</details></section>';
}
const archives=()=>history.map(({batch:b},i)=>btn('round:'+i,'<span>第 '+(i+1)+' 轮 · '+e(b.brief.title)+'</span>'+I('next'),'archive')).reverse().join('');
function start(){
 if(!draft){
  if(batch.cards.length<2)throw Error('至少保留两个方向后再开始盲评。');
  if(history.length>=200)throw Error('已达轮次上限，请先导出评审记录。');
  const b=core.develop(opts,history,'r'+Date.now().toString(36));
  draft={batch:b,review:review.start(b)};save();step=0;
 }
 const v=draft.review;
 const pending=v.order.findIndex(id=>v.phase===1?!v.ratings[id]?.read?.trim():!v.ratings[id]?.concept||!v.ratings[id]?.form);
 if(pending>=0)step=pending;
 tab='judge';compareVote=false;round=-1;duo=[0,1];view='iso';door=0;render(true);
}
const current=()=>ordered()[step];
function rating(){return draft.review.ratings[current().id]??={}}
function judge(){
 if(round>=0)return recap();
 if(!draft)return pageHead('盲评中心','先写第一眼印象，再分别评价概念与造型。每轮评审开始时，系统就会固定方案和预测顺序。',btn('start',I('eye')+'开始盲评','btn primary'))+
 '<section class="panel pad"><h2>两种推导方法，哪种更能传达想法？</h2><p>五个相同的设计问题，每题四款文字方案。先按空间关系分组，再看想法和造型。这个实验与整机偏好分开记录。</p>'+link('trial.html','进入同题盲评 · 20 款')+'</section><section class="panel pad"><h2>已完成的评审</h2>'+(history.length?archives():'<p class="dim">第一轮提交后，这里会显示你选出的方案、读起来相似的方向和配对预测结果。</p>')+'</section>';
 if(compareVote)return comparePage(true);
 const {batch:b,review:v}=draft,first=v.phase===1,c=current(),r=rating(),n=v.order.length;
 const done=id=>first?v.ratings[id]?.read?.trim():v.ratings[id]?.concept&&v.ratings[id]?.form;
 const score=(k,t)=>'<div class="score"><b>'+t+'</b>'+[1,2,3,4,5].map(j=>btn(k+':'+j,j,'rate '+(r[k]===j?'on':''))).join('')+'</div>';
 return pageHead(first?'第一眼，你看到了什么？':'概念传达出来了吗？',first?'先看外形，写下直观感受。你觉得相似的方案可以放在同一组。':b.brief.title+' · '+b.brief.idea,
 (first?'':btn('comparevote',I('compare')+'配对比较 · '+v.pairs.length,'btn'))+btn('discard','放弃本轮','btn'),'盲评 · '+v.phase+' / 2')+
 '<div class="steps">'+v.order.map((id,i)=>btn('step:'+i,num(i)+(done(id)?I('check',14):''),'btn '+(i===step?'selected':''))).join('')+'<small>'+I('lock',13)+' 预测已封存</small></div>'+
 '<div class="evaluate"><div class="panel">'+viewer(c,{blind:first})+
 (first?'':'<div class="readback"><b>你的第一眼印象</b><p>'+e(r.read)+'</p></div>')+'</div><div class="panel pad"><h2><span class="number">'+num(step)+'</span>'+(first?'匿名方案':e(c.title))+'</h2>'+
 (first?group('第一眼印象','<textarea data-answer="read" maxlength="4000" placeholder="最先注意到哪里？它给你的感觉是什么？">'+e(r.read)+'</textarea>')+
 group('相似分组（可选）','<input data-answer="group" maxlength="120" list="groups" value="'+e(r.group)+'" placeholder="给这组起个名字"><datalist id="groups">'+[...new Set(Object.values(v.ratings).map(x=>x.group).filter(Boolean))].map(g=>'<option value="'+e(g)+'">').join('')+'</datalist>')+hint('本步隐藏名称和设计理由，完成全部第一印象后才揭示。'):
 '<p>'+e(c.principle)+'</p>'+score('concept','概念价值')+score('form','造型表现')+'<small>1 很不满意　·　3 一般　·　5 很喜欢</small><textarea maxlength="4000" data-answer="notes" placeholder="整体意见（可选）">'+e(r.notes)+'</textarea><label class="tick"><input type="checkbox" id="star" '+(r.star?'checked':'')+'>'+I('star',16)+'值得继续深化</label>')+
 '<div class="actions end">'+(step?btn('step:'+(step-1),I('back')+'上一款','btn'):'')+(step<n-1?btn('step:'+(step+1),'下一款'+I('next'),'btn primary'):first?btn('phase','进入评分'+I('arrow'),'btn primary'):btn('finish','选择首选并提交'+I('arrow'),'btn primary'))+'</div></div></div>'+
 (first?'':'<section class="panel pad"><h2>逐项点评</h2>'+Object.entries(layers).map(([k,t])=>{const m=r.local?.[k];return '<div class="annotate">'+block(t,c[k])+btn('mark:'+k,I('edit',15)+(m?'修改':'点评'),'btn small')+(m?'<p>'+e(project.parts[m.zone]+' · '+intents[m.intent]+' · '+m.text+(m.transfer?' · 可用于下轮':''))+'</p>':'')+'</div>'}).join('')+block('取舍',c.tradeoff)+block('验证',c.test)+'</section>');
}
function mark(k){
 const c=current(),m=rating().local?.[k]||{};selection=m.box||null;drag=null;
 dialog('局部点评 · '+layers[k],'<p>'+e(c[k])+'</p><div class="endpoints"><small>点击或拖框标记位置，可选。部位由你指定。</small>'+btn('clearBox','清除选框','subtle')+'</div>'+framed(c,selection,true)+'<div class="split">'+group('对应部位','<select id="zone">'+menu(Object.fromEntries(c.zones.map(z=>[z,project.parts[z]])),m.zone)+'</select>')+group('希望怎么处理','<select id="meaning">'+menu(intents,m.intent||'change')+'</select>')+'</div>'+ '<div id="effectWrap" '+(m.intent&&m.intent!=='change'?'hidden':'')+'>'+group('下一轮如何处理','<select id="effect">'+menu(core.effects,m.effect||'note')+'</select>')+'</div>'+group('具体意见','<textarea id="comment" maxlength="4000" placeholder="指出哪一处、往哪里改，以及你的理由。">'+e(m.text)+'</textarea>')+'<label class="tick"><input type="checkbox" id="transfer" '+(m.transfer?'checked':'')+'>下轮对同类造型的同一部位应用这条意见</label><div class="actions end">'+(m.text?btn('remove:'+k,'删除','btn'):'')+btn('saveMark:'+k,'保存点评','btn primary')+'</div>');
}
function finish(){
 const v=draft.review;
 const i=v.order.findIndex(id=>!v.ratings[id].concept||!v.ratings[id].form);
 if(i>=0){step=i;render(true);return notify('请先完成第 '+num(i)+' 款的两项评分。')}
 dialog('选出本轮首选',ordered().map((c,i)=>btn('win:'+i,'<b>'+num(i)+' '+e(c.short)+'</b><span>概念 '+v.ratings[c.id].concept+'　造型 '+v.ratings[c.id].form+'</span>','archive '+(v.winner===c.id?'selected':''))).join('')+btn('win:none','本轮没有首选','archive '+(v.winner==='none'?'selected':''))+hint('提交后将锁定这次评审。已明确授权的局部意见会带入后续同类任务书。')+'<div class="actions end">'+btn('lock',I('lock')+'提交并查看复盘','btn primary')+'</div>');
}
function recap(){
 const {batch:b,review:v}=history[round],rep=review.report(b,v),learned=review.learn(history.slice(0,round+1),project.id);
 const fmt=t=>t.tested?t.hits+' / '+t.tested+' 对符合你的选择（'+Math.round(t.accuracy*100)+'%）':'尚无能判断对错的配对';
 const name=id=>num(v.order.indexOf(id))+' '+forms[id][0];
 return pageHead('第 '+(round+1)+' 轮复盘',b.brief.title+' · '+(v.winner==='none'?'本轮没有首选':'首选 '+name(v.winner)),btn('tab:judge','全部评审','btn')+btn('tab:home','查看更新后的推导'+I('arrow'),'btn primary'))+
 '<section class="panel pad"><h2>预测与实际选择</h2>'+block('概念均分',rep.concept+' / 5')+block('造型均分',rep.form+' / 5')+block('本轮预测',fmt(rep.forecast))+block('历史偏好',fmt(learned.validation)+'。只用此前各轮预测下一轮，跳过 '+learned.validation.unseen+' 对未见组合和 '+learned.validation.ties+' 对同分。')+block('感觉相似',rep.collapsed.map(arr=>arr.map(name).join('、')).join('  /  ')||'没有重复分组')+hint('下方按评审前的预测顺序排列。只有明确选左或选右的配对才用于计算命中率。造型分、配对、入选和首选影响下一轮的排序，概念分单独记录。')+
 b.ranking.map((id,i)=>{const r=v.ratings[id];return '<details><summary>'+num(i)+'　'+e(name(id))+(r.star?' ☆':'')+'　概念 '+r.concept+'　造型 '+r.form+'</summary>'+block('第一眼',r.read)+block('总评',r.notes||'未填写')+block('偏好变化','计入本轮后对同方向的排序加分为 '+(learned.weights[id]*2.8).toFixed(2))+Object.entries(r.local||{}).map(([k,m])=>localRecord(k,m,b.cards.find(a=>a.id===id))).join('')+'</details>'}).join('')+v.pairs.map(p=>block(name(p.left)+' / '+name(p.right),votes[p.choice]+'  '+p.note)).join('')+'</section>';
}
let incoming=null;
function matching(){
 const v=draft.review, [x,y]=duo.map(i=>v.order[i]);
 return v.pairs.findIndex(p=>[x,y].includes(p.left)&&[x,y].includes(p.right));
}
function paint(){render();if(pop.open)zoom()}
function zoom(){const blind=tab==='judge';dialog('体块关系示意',viewer(blind?current():batch.cards[idx],{blind:blind&&draft.review.phase===1,zoom:true}),true)}
function changeIntent(){
 const k=$('#intent').value;$('#obs').value=lenses[k].role;$('#intentNote').textContent=lenses[k].idea;
}
function act(a,arg){
 switch(a){
 case 'refresh':return location.reload();
 case 'tab':tab=arg;round=-1;duo=[0,1];compareVote=false;return render(true);
 case 'pick':idx=+arg;return render();
 case 'info':detail=arg;return render();
 case 'view':view=arg;return paint();
 case 'door':door=+arg;return paint();
 case 'tint':show=!show;return paint();
 case 'zoom':return zoom();
 case 'close':return pop.close();
 case 'task':return openTask();
 case 'exportTask':return file('FormLab-'+batch.cards[idx].id+'.txt',$('#task').value,'text/plain;charset=utf-8');
 case 'copy':{
  const el=$('#task');el.select();
  const fallback=()=>notify(document.execCommand('copy')?'任务书已复制':'已选中文字，请使用系统复制。');
  if(navigator.clipboard)navigator.clipboard.writeText(el.value).then(()=>notify('任务书已复制'),fallback);else fallback();return
 }
 case 'route':{const [intent,pin]=arg.split('-');return update({...opts,intent,pin,topic:'',view:lenses[intent].role})}
 case 'settings':return params();
 case 'apply':{
  const limits={};
  for(const z of Object.keys(project.parts)){
   const el=$('#mm-'+z);
   if(!el.validity.valid)throw Error('请检查'+project.parts[z]+'的内退量。');
   limits[z]=el.value===''?null:el.valueAsNumber;
  }
  return update({intent:$('#intent').value,view:$('#obs').value,topic:$('#topic').value,limits,memory:$('#mem').checked,pin:$('#pin').value,omit:[...document.querySelectorAll('[name=omit]:checked')].map(el=>el.value)});
 }
 case 'match':{
  const s=$('#topic').value;
  if(core.choose(s,'scale')!==core.choose(s,'clean'))return notify('没有识别到明确的方向，请手动选一种。');
  $('#intent').value=core.choose(s);return changeIntent();
 }
 case 'restoreDefault':return update({});
 case 'structure':return dialog('固定条件',project.keep.map(t=>'<p>'+e(t)+'</p>').join('')+Object.values(project.zones).map(z=>block(z.name,z.lock)).join('')+hint('已知外形尺寸用于确定示意图比例。缺少精确坐标的部位按统一的示意位置绘制。请在原模型中复查净空和装配。'));
 case 'reject':return dialog('取舍记录','<p class="dim">先排除与结构限制冲突的方案，再根据概念、观察位置、历史偏好和组合差异，最多选出五种。优先尝试也要通过余量限制。</p>'+batch.skipped.map(c=>'<article class="reject"><b>'+e(c.title)+'</b><p>'+e(c.reasons.join(' '))+'</p>'+(c.blocked?'':btn('pin:'+c.id,'优先尝试','btn small'))+'</article>').join('')+btn('settings','修改条件','btn'));
 case 'pin':return update({...opts,pin:arg});
 case 'record':return record();
 case 'download':return file('FormLab4-'+Date.now()+'.json',storeError?localStorage.getItem(STORAGE):JSON.stringify(backup(),null,2));
 case 'load':$('#load').value='';return $('#load').click();
 case 'import':
  if(!incoming)throw Error('请先选择文件。');
  ({history,draft,opts}=incoming);incoming=null;step=0;round=-1;compareVote=false;storeError='';update(opts);if(draft)start();return notify('项目记录已导入。');
 case 'lib':lib=arg;return render();
 case 'start':return start();
 case 'step':step=+arg;return render(true);
 case 'phase':{
  const v=draft.review,i=v.order.findIndex(id=>!v.ratings[id]?.read?.trim());
  if(i>=0){step=i;render(true);return notify('请补上第 '+num(i)+' 款的第一眼感受。')}
  draft.review=review.check(draft.batch,{...v,phase:2});step=0;save();return render(true)
 }
 case 'concept':case 'form':rating()[a]=+arg;save();return render();
 case 'mark':return mark(arg);
 case 'saveMark':{
  const text=$('#comment').value.trim();if(!text)throw Error('请写下具体意见。');
  (rating().local??={})[arg]={zone:$('#zone').value,intent:$('#meaning').value,text,transfer:$('#transfer').checked,...(selection?{box:selection}:{}),effect:$('#meaning').value==='change'?$('#effect').value:'note'};
  pop.close();save();return render()
 }
 case 'clearBox':selection=null;$('.locator').outerHTML=framed(current(),null,true);return;
 case 'remove':delete rating().local[arg];save();pop.close();return render();
 case 'comparevote':compareVote=true;duo=[step,step?0:1];return render(true);
 case 'backvote':compareVote=false;duo=[0,1];return render(true);
 case 'vote':{
  const v=draft.review,[left,right]=duo.map(i=>v.order[i]),i=matching(),p={left,right,choice:arg,note:v.pairs[i]?.note||''};
  if(i>=0)v.pairs[i]=p;else v.pairs.push(p);save();return render()
 }
 case 'finish':return finish();
 case 'win':draft.review.winner=arg==='none'?'none':currentAt(+arg);save();return finish();
 case 'lock':{
  const item=core.lock(draft.batch,{...draft.review,phase:3});
  history.push(item);draft=null;round=history.length-1;idx=0;step=0;batch=core.develop(opts,history);save();pop.close();return render(true);
 }
 case 'discard':return dialog('放弃本轮草稿？','<p>本轮尚未提交的文字和评分会被清除。已提交的评审将保留。</p><div class="actions end">'+btn('close','保留草稿','btn')+btn('confirmDiscard','放弃本轮','btn primary')+'</div>');
 case 'confirmDiscard':draft=null;step=0;compareVote=false;save();pop.close();return render(true);
 case 'round':round=+arg;tab='judge';pop.close();return render(true);
 }
}
function currentAt(i){return draft.review.order[i]}
document.addEventListener('click',ev=>{
 const button=ev.target.closest('button[data-do]');
 if(button){if(stale&&!['refresh','download'].includes(button.dataset.do))return changedElsewhere();try{act(...button.dataset.do.split(':'))}catch(err){notify(err.message)}}
});
document.addEventListener('input',ev=>{
 const k=ev.target.dataset.answer;if(!k)return;
 if(k==='pair'){draft.review.pairs[matching()].note=ev.target.value}
 else rating()[k]=ev.target.value;
 save();
});
document.addEventListener('change',ev=>{
 const el=ev.target;
 if(el.id==='intent')changeIntent();
 if(el.id==='meaning')$('#effectWrap').hidden=el.value!=='change';
 if(el.id==='star'){rating().star=el.checked;save()}
 if(el.dataset.duo!==undefined){
  const i=+el.dataset.duo,b=+el.value;
  if(duo[1-i]===b)duo[1-i]=duo[i];duo[i]=b;render();
 }
});
$('#load').onchange=async ev=>{
 const f=ev.target.files[0];if(!f)return;
 try{
  if(f.size>64000000)throw Error('文件过大。');
  const next=core.restore(JSON.parse(await f.text()));incoming=next;
  dialog('导入项目记录','<p>文件已核对，包含 '+next.history.length+' 轮评审，'+(next.draft?'含草稿。':'不含草稿。')+'导入会替换本浏览器中的 4.0 记录。可先导出当前记录。</p><div class="actions end">'+btn('download','导出当前记录','btn')+btn('import','确认导入','btn primary')+'</div>');
 }catch(err){notify('未导入。'+err.message)}
};
const qp=new URLSearchParams(location.search);
if(qp.get('explore')==='1')tab='paths';
if(qp.get('review')==='1'&&(draft||!history.length&&batch.cards.length>=2)&&!storeError)start();
else {if(qp.get('review')==='1')tab='judge';render()}

// Save coordinates relative to the SVG viewBox so the same mark survives
// changes in display scale or browser orientation.
let selection=null,drag=null;
function framed(c,box,edit=false){
 const mode=box?.view||view,opening=box?.door??door;
 const svg=figure(c,project,mode,false,opening,true);
 const [x,y,w,h]=svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
 const area=box?'<rect x="'+(x+w*box.x)+'" y="'+(y+h*box.y)+'" width="'+w*box.w+'" height="'+h*box.h+'" />':'';
 return '<div class="'+(edit?'locator':'marked')+'">'+svg.replace('</svg>','<g class="box">'+area+'</g></svg>')+'</div>';
}
function paintBox(){
 const svg=$('.locator svg'),b=svg.viewBox.baseVal,t=selection;
 $('.locator .box').innerHTML=t?'<rect x="'+(b.x+t.x*b.width)+'" y="'+(b.y+t.y*b.height)+'" width="'+(b.width*t.w)+'" height="'+(b.height*t.h)+'" />':'';
}
function pointer(ev){
 const svg=$('.locator svg'),box=svg.viewBox.baseVal,point=svg.createSVGPoint();
 point.x=ev.clientX;point.y=ev.clientY;const p=point.matrixTransform(svg.getScreenCTM().inverse());
 const clamp=t=>Math.max(0,Math.min(1,t));
 return [clamp((p.x-box.x)/box.width),clamp((p.y-box.y)/box.height)];
}
document.addEventListener('pointerdown',ev=>{
 const svg=ev.target.closest('.locator svg');if(!svg||!ev.isPrimary||ev.button!==0)return;
 svg.setPointerCapture(ev.pointerId);drag={point:pointer(ev),id:ev.pointerId,mode:selection?.view||view,at:selection?.door??door};
});
function track(ev){
 if(!drag||ev.pointerId!==drag.id||!$('.locator svg'))return;
 const [x0,y0]=drag.point,[x1,y1]=pointer(ev);
 const w=Math.max(.035,Math.abs(x1-x0)),h=Math.max(.035,Math.abs(y1-y0));
 const x=Math.max(0,Math.min(1-w,(x0+x1-w)/2)),y=Math.max(0,Math.min(1-h,(y0+y1-h)/2));
 selection={view:drag.mode,door:drag.at,x,y,w,h};paintBox();
}
document.addEventListener('pointermove',track);
document.addEventListener('pointerup',ev=>{track(ev);drag=null});
document.addEventListener('pointercancel',()=>{drag=null});
function localRecord(k,m,c){
 return '<div class="entryNote">'+block(layers[k],project.parts[m.zone]+' · '+intents[m.intent]+' · '+m.text+(m.transfer?'（可迁移）':'')+
 (m.effect&&m.effect!=='note'?' · '+core.effects[m.effect]:''))+(m.box?framed(c,m.box):'')+'</div>';
}
function paths(){
 const selected=opts.intent;
 const origins={
 scale:['使用中的矛盾','大门方便车辆辨认，伸手操作却要靠近。','走近到哪一步才会先看见操作面？','nest','panel'],
 weight:['想留下的印象','同样的外挑长度，能否让前端看起来更轻？','人会把重量看在檐口，还是支承处？','span','float'],
 clean:['材料与维护','长期保留的外壳和经常清理的护面，能否各自完整？','请先确认污渍集中在入口还是沿底边分布。','mouth','rail'],
 motion:['机构动作','中间的大门打开后，两侧要能独立交代入口。','门开一半时，有人会把装饰边误认成净边吗？','mouth','pair'],
 calm:['沿街体验','路人和操作者需要看清的内容相差很大。','从侧面走到前面，哪一条亮边会突然跳出来？','fold','panel']
 };
 return pageHead('从哪里找一个概念？','用同一台设备试五个问题。先核实观察，再把一个概念推成两种不同的整机关系。',btn('settings',I('set')+'输入自己的想法','btn'))+
 '<section class="panel library">'+Object.entries(origins).map(([k,[source,conflict,verify,a,b]],i)=>{
   const l=lenses[k],fresh=core.develop({...opts,intent:k,topic:'',view:l.role,pin:''},history);
   const available=id=>!fresh.skipped.some(s=>s.blocked&&s.id===id);
   return '<article><span class="number">'+num(i)+'</span><div class="origin"><small>'+source+(k===selected?' · 当前方向':'')+'</small><h3>'+e(l.title)+'</h3>'+
    block('已知条件',fresh.brief.fact)+block('要解决什么',conflict)+block('待核实',verify)+block('换个问法',l.habit)+
    '<div class="split">'+[a,b].map((id,j)=>'<div class="pathway"><b>'+e(forms[id][0])+'</b><p>'+e(l.routes[j])+'</p>'+(available(id)?btn('route:'+k+'-'+id,'沿这个方向推导'+I('arrow',14),'subtle'):'<small>当前条件已排除</small>')+'</div>').join('')+'</div></div></article>';
 }).join('')+'</section>';
}
