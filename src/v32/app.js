'use strict';
function reviewer(R,pack){
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const icons={
 single:'M5 3h14v18H5z M8 8h8M8 12h8M8 16h5', compare:'M3 4h7v16H3z M14 4h7v16h-7z',
 list:'M4 6h1M9 6h11M4 12h1M9 12h11M4 18h1M9 18h11', star:'M12 3l2.85 5.7 6.35.92-4.6 4.47 1.09 6.3L12 17.4l-5.69 3 1.09-6.3-4.6-4.48 6.35-.92z',
 down:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',up:'M12 16V4m-5 5 5-5 5 5M4 15v5h16v-5',
 pen:'M4 16 16 4l4 4L8 20H4zM13 7l4 4',lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
 arrow:'M5 12h14m-6-6 6 6-6 6', eye:'M3 3l18 18M9 5.5C16 4 21 12 21 12a18 18 0 0 1-2.5 3.5M6 7.5A20 20 0 0 0 3 12s5 9 13 6M10 10a3 3 0 0 0 4 4',
 info:'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 11v5M12 8h.01',x:'M6 6l12 12M6 18 18 6'
};
const icon=k=>`<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[k]}"/></svg>`;
const btn=(a,s,c='',extra='')=>`<button type="button" data-a="${a}" class="${c}" ${extra}>${s}</button>`;
const cards=pack.cards, ids=cards.map(c=>c.id),get=id=>cards.find(c=>c.id===id);
const slot='formlab-review-'+pack.id;
let r=R.initial(pack),id=ids[0],tab='one',duo=[id,ids[1]],edit='',extras=false,filter='all',canSave=true,problem='',timer;
const doneCount=()=>ids.filter(k=>R.complete(r.ratings[k])).length;
const row=k=>r.ratings[k]||{}, rating=()=>r.ratings[id]??={local:{}};
const nStars=()=>ids.filter(k=>row(k).star).length;
const next=dir=>ids[(ids.indexOf(id)+dir+ids.length)%ids.length];
const opt=(v,t,active)=>`<option value="${v}" ${active===v?'selected':''}>${t}</option>`;
const disable=()=>r.done?'disabled':'';
const local=(k)=>row(id).local?.[k];
function toast(s){clearTimeout(timer);$('#toast').textContent=s;$('#toast').hidden=false;timer=setTimeout(()=>$('#toast').hidden=true,3200)}
function saved(){
 const el=$('#saved');el.className=canSave?'':'warn';el.textContent=canSave?(r.done?'已锁定':'本机保存'):'请导出备份';
}
function save(){
 r.savedAt=new Date().toISOString();
 try{if(!problem)localStorage.setItem(slot,JSON.stringify({r,id}));canSave=!problem}catch{canSave=false}
 saved();
}
try{
 const raw=localStorage.getItem(slot);
 if(raw){const prior=JSON.parse(raw);r=R.check(pack,prior.r);id=ids.includes(prior.id)?prior.id:id}
 else {localStorage.setItem(slot,JSON.stringify({r,id}));}
}catch(e){canSave=false;problem='浏览器存储不可用或旧记录异常，本次请用「导出」保存。'}
const dialog=(title,html)=>{const d=$('dialog');d.innerHTML=`<div class="split"><h2>${title}</h2>${btn('close',icon('x'),'flat','aria-label="关闭"')}</div>`+html;d.showModal()};
const download=()=>{
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(R.check(pack,r),null,2)],{type:'application/json'}));
 a.download='FormLab_'+(r.done?'Review':'Draft')+'_'+doneCount()+'_'+Date.now()+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
};
function editor(k){
 const m=local(k)||{intent:'change',text:'',transfer:false};
 return `<div class="editor">
 <div class="split"><h3>点评 · ${R.fields[k]}</h3>${btn('edit:'+k,'收起','flat')}</div>
 <div class="row">${Object.entries(R.intents).map(([key,name])=>btn('intent:'+k+':'+key,name,m.intent===key?'sel':'',disable())).join('')}</div>
 <textarea maxlength="4000" rows="2" data-text="${k}" aria-label="${R.fields[k]}点评" placeholder="指出具体位置和理由，或写下希望怎么改" ${disable()}>${esc(m.text)}</textarea>
 <div class="split"><label><input type="checkbox" data-use="${k}" ${m.transfer?'checked':''} ${disable()}>允许下一轮参考这条意见</label>${btn('remove:'+k,'清除','flat',disable())}</div></div>`;
}
function pencil(k){
 const m=local(k);return btn('edit:'+k,icon('pen'),'pen'+(m?.text?.trim()?' marked':''),`title="点评${R.fields[k]}" aria-label="点评${R.fields[k]}" aria-expanded="${edit===k}"`);
}
function sheet(k,dual=false){
 const c=get(k),v=row(k);
 return `<article class="card ${dual?'dual':''}">
 ${dual?`<div class="picker split"><select aria-label="第 ${duo.indexOf(k)+1} 栏方案" data-side="${duo.indexOf(k)}">${ids.map(z=>opt(z,'方案 '+z+(row(z).star?' ★':''),k)).join('')}</select>${btn('goto:'+k,'单独评审','flat')}</div>`:''}
 <div class="hero">
 ${dual?'':`<div class="split"><div class="smallcap">CONCEPT &nbsp;<b>${k}</b> / ${ids.length}</div><div class="row">${btn('edit:claim',icon('pen')+'主张'+(local('claim')?.text?' ·':''),edit==='claim'?'orange':'','aria-label="点评主张"')}${btn('star',icon('star')+(v.star?'已入选':'候选'),v.star?'orange':'',disable())}</div></div>`}
 <h2>${esc(c.claim)}</h2></div>
 <div class="copy">${!dual&&edit==='claim'?editor('claim'):''}
 ${Object.entries(R.fields).filter(([f])=>f!=='claim').map(([f,label])=>`<div class="field ${f}"><h3>${label}</h3><p>${esc(c[f])}</p>${!dual&&f!=='test'?pencil(f):''}${!dual&&edit===f?editor(f):''}</div>`).join('')}
 </div></article>`
}
function index(){
 return `<aside class="sticky"><div class="card index"><div class="split"><h3>评审进度</h3><span class="num">${String(doneCount()).padStart(2,'0')} / ${ids.length}</span></div>
 <div class="barline"><div style="width:${doneCount()*100/ids.length}%"></div></div>
 <div class="items">${ids.map(k=>btn('goto:'+k,k+(row(k).star?'<i></i>':''),(R.complete(row(k))?'filled ':'')+(k===id?'selected':''),`aria-label="方案 ${k}${R.complete(row(k))?' 已评':''}" ${k===id?'aria-current="true"':''}`)).join('')}</div>
 <div class="key"><span>已评</span><span>候选 ${nStars()}</span></div>
 ${btn(doneCount()===ids.length?'tab:summary':'missing',(doneCount()===ids.length?'查看汇总':'下一款未评')+icon('arrow'),'wide skipfirst')}</div>
 <div class="help"><h3>评审方式</h3>先看主张是否值得探索，再判断造型能否表达它。可点铅笔单独点评每一处。<br><br>分数留在当前浏览器。换设备前请导出备份。</div></aside>`
}
function rate(k){
 return `<div class="rate"><h3>${R.axes[k]} ${['concept','form'].includes(k)?'<small>必评</small>':''}</h3><div class="scale">${[1,2,3,4,5].map(j=>btn('rate:'+k+':'+j,j,row(id)[k]===j?'primary':'',`aria-pressed="${row(id)[k]===j}" aria-label="${R.axes[k]} ${j} 分" ${disable()}`)).join('')}</div></div>`
}
function panel(){
 const v=row(id),more=['novelty','fit','express','premise'];
 return `<aside class="card pad ratecard dock"><div class="split"><h2>独立评分</h2><span class="num"># ${id}</span></div>
 <div class="sub"><span>1 · 不认可</span><span>3 · 一般</span><span>5 · 很认可</span></div>
 ${rate('concept')+rate('form')}
 <details class="more" ${extras?'open':''}><summary>细分评分 · 选填 ${more.filter(k=>v[k]).length}/4</summary>${more.map(rate).join('')}</details>
 <label for="notes"><b>总体意见</b> <small>选填</small></label><textarea id="notes" maxlength="4000" data-text="notes" rows="3" placeholder="哪一点打动你？哪里不成立？" ${disable()}>${esc(v.notes)}</textarea>
 <div class="row">${btn('goto:'+next(-1),'上一款','',id===ids[0]?'disabled':'')}${id===ids.at(-1)?btn('tab:summary','汇总','primary'):btn('goto:'+next(1),'下一款 →','primary')}</div>
 ${btn('vs:'+id,icon('compare')+'与另一款比较','wide flat','style="margin-top:9px"')}</aside>`;
}
function chosen(){
 const [a,b]=duo;
 const p=r.pairs.find(x=>[x.left,x.right].every(i=>duo.includes(i)));
 if(!p)return null;
 return {...p,choice:p.left===a?p.choice:({left:'right',right:'left'}[p.choice]||p.choice)};
}
function compare(){
 const p=chosen();return `<div class="grid2">${duo.map(k=>sheet(k,true)).join('')}</div>
 <div class="card pairbar"><div class="split"><h3>更值得深化的是哪款？</h3><div class="row">${Object.entries(R.choices).map(([k,t])=>btn('choose:'+k,k==='left'?'左 · '+duo[0]:k==='right'?'右 · '+duo[1]:t,p?.choice===k?'primary':'',disable())).join('')}</div><small>已比较 ${r.pairs.length} 组</small></div>
 ${p?`<textarea data-text="pair" maxlength="4000" rows="1" placeholder="记录这次取舍的理由（选填）" aria-label="比较理由" ${disable()}>${esc(p.note)}</textarea>`:''}
 <div class="split"><small>在上方下拉框切换方案。重复点击可撤销该组选择。</small>${btn('swap','交换左右','flat')}</div></div>`;
}
function summary(){
 const ls=ids.filter(k=>filter==='all'||(filter==='stars'?row(k).star:!R.complete(row(k))));
 return `<div class="card pad"><div class="split filter"><h2>已评 ${doneCount()} / ${ids.length}　候选 ${nStars()}</h2><div class="row filter">${btn('winner:none','整轮无首选',r.winner==='none'?'sel':'',disable())}${r.done?btn('export','导出评价','primary'):btn('lock',icon('lock')+'锁定并导出','primary')}</div></div>
 <p class="muted" style="margin:9px 0 15px">每款完成两项必评，再选择一款首选或整轮无首选。点击主张可回到单案，锁定后本轮只读。</p>
 <div class="row filter">${Object.entries({all:'全部',stars:'候选',unfinished:'未评完'}).map(([k,t])=>btn('filter:'+k,t,filter===k?'sel':'flat')).join('')}<strong style="margin-left:auto">首选　${r.winner==='none'?'无':r.winner||'待定'}</strong></div>
 <div class="ledger"><div class="entry"><span>编号</span><span>设计主张</span><span>概念</span><span>造型</span><span>最想深化</span></div>
 ${ls.map(k=>`<div class="entry ${r.winner===k?'selected':''}"><span class="num">${k}</span><strong data-a="goto:${k}" tabindex="0" role="button">${row(k).star?'★ ':''}${esc(get(k).claim)}</strong><span class="num">${row(k).concept||'–'}</span><span class="num">${row(k).form||'–'}</span>${btn('winner:'+k,r.winner===k?'首选':'选择',r.winner===k?'primary':'',disable())}</div>`).join('')||'<p class="pad muted">这个分组暂无方案。</p>'}</div></div>
 ${r.pairs.length?`<div class="card ledger pad"><h2>比较记录</h2>${r.pairs.map(p=>`<div class="split long" style="padding:10px 0"><span>${p.left} 和 ${p.right}　${p.choice==='left'?p.left+' 更优':p.choice==='right'?p.right+' 更优':R.choices[p.choice]}　${esc(p.note)}</span>${btn('openpair:'+p.left+':'+p.right,'查看','flat')}</div>`).join('')}</div>`:''}`
}
function draw(top=false){
 $('header').innerHTML=`<div class="wrap"><div class="bar">
 <div class="mark"><svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><path d="M3 5 28 1v7L3 12zm0 10 20-3v7L3 22zM3 25l8-1v6l-8 1z"/></svg>FormLab<span>BLIND</span></div>
 <div class="tabs">${[['one','single','逐案评审'],['compare','compare','并排比较'],['summary','list','评审汇总']].map(([v,ic,t])=>btn('tab:'+v,icon(ic)+t,tab===v?'active':'')).join('')}</div>
 <div class="menu"><span id="saved"></span>${btn('import',icon('up')+'导入','flat')+btn('export',icon('down')+'导出')}</div></div></div>`;
 saved();
 $('main').innerHTML=`<div class="split heading"><div class="row"><h1>${esc(pack.title)} · 概念盲评</h1><span class="tag">${icon('eye')} 来源隐藏</span></div>${btn('limits',icon('info')+'结构约束','flat')}</div>
 ${problem?'<p class="locknote">'+esc(problem)+'</p>':''}
 ${r.done?`<div class="split locknote"><b>本轮已锁定，版本来源仍隐藏。将评价 JSON 导入<a href="./debrief32.html" target="_blank" rel="noopener">复盘页</a>即可查看结果。</b>${btn('export','导出评价')}</div>`:''}
 ${tab==='one'?`<div class="layout">${index()}${sheet(id)}${panel()}</div>`:tab==='compare'?compare():summary()}`;
 if(top)window.scrollTo(0,0);
 const detail=$('details');if(detail)detail.ontoggle=()=>extras=detail.open;
}
function mark(k){
 const data=rating();data.local??={};
 return data.local[k]??={intent:'change',transfer:false,text:''};
}
function go(k){id=k;edit='';tab='one';save();draw(true)}
function setCompare(a,b){
 duo=[a,b||ids.find(k=>k!==a&&row(k).star)||ids[(ids.indexOf(a)+1)%ids.length]];tab='compare';draw(true);
}
function confirmRound(){
 try{R.check(pack,{...r,done:true})}catch(e){toast(e.message);return}
 dialog('锁定这轮评价？',`<p>${ids.length} 款均已评分，已比较 ${r.pairs.length} 组。${r.winner==='none'?'本轮无首选。':'首选为 '+r.winner+' 号。'}</p><p>锁定后将导出 JSON 文件，本轮进入只读状态。文件保留全部意见，只有勾选允许参考且有文字的局部意见才会进入下一轮迁移清单。</p><p class="muted">本页不会上传任何数据。请保管导出的文件。</p><div class="row">${btn('close','继续检查')+btn('finish','确认锁定并导出','primary')}</div>`);
}
let pending;
function act(event){
 const el=event.target.closest('[data-a]');if(!el||el.disabled)return;
 const [a,b,c]=el.dataset.a.split(':');
 if(a==='close')return $('dialog').close();
 if(a==='goto')return go(b);
 if(a==='missing')return go(ids.find(k=>!R.complete(row(k)))||id);
 if(a==='tab'){
   if(b==='compare'&&tab==='one'&&!duo.includes(id))return setCompare(id);
   tab=b;edit='';filter='all';return draw(true);
 }
 if(a==='vs'||a==='openpair')return setCompare(b,c);
 if(a==='swap'){duo.reverse();return draw()}
 if(a==='edit'){edit=edit===b?'':b;draw();if(edit)$('.editor')?.scrollIntoView({block:'nearest'});return}
 if(a==='filter'){filter=b;return draw()}
 if(a==='limits')return dialog('两组共用的结构条件',pack.keep.map(t=>'<p>'+esc(t)+'</p>').join('')+'<p>所有几何变动仅在已确认的外饰可用余量内试做。</p><p class="muted">这是文本概念盲评。局部余量、视域、工艺及运动干涉还须用原模型或实物核验。</p>');
 if(a==='export')return download();
 if(a==='import')return $('#file').click();
 if(a==='restore'&&pending){
    r=pending;pending=null;$('dialog').close();problem='';id=ids.find(k=>!R.complete(row(k)))||ids[0];tab=r.done?'summary':'one';edit='';filter='all';save();draw(true);return;
 }
 if(r.done)return;
 if(a==='lock')return confirmRound();
 if(a==='finish'){r=R.check(pack,{...r,done:true});save();$('dialog').close();draw(true);download();return}
 if(a==='choose'){
   const p=chosen();
   r.pairs=r.pairs.filter(x=>![x.left,x.right].every(k=>duo.includes(k)));
   if(p?.choice!==b)r.pairs.push({left:duo[0],right:duo[1],choice:b,note:p?.note||''});
 }
 if(a==='star')rating().star=!row(id).star;
 if(a==='winner')r.winner=r.winner===b?'':b;
 if(a==='rate'){
   const v=rating();if(v[b]===+c)delete v[b];else v[b]=+c;
 }
 if(a==='intent')mark(b).intent=c;
 if(a==='remove'){delete rating().local[b];edit=''}
 save();draw();
}
document.addEventListener('click',act);
document.addEventListener('keydown',e=>{
 if(e.key==='Enter'&&e.target.getAttribute('role')==='button')return e.target.click();
 if(e.altKey||e.ctrlKey||e.metaKey||e.target.matches('textarea,select,input')||$('dialog').open||tab!=='one')return;
 if(e.key==='ArrowRight'&&id!==ids.at(-1))go(next(1));
 if(e.key==='ArrowLeft'&&id!==ids[0])go(next(-1));
});
document.addEventListener('input',e=>{
 if(r.done)return;
 const t=e.target,{text,use}=t.dataset;
 if(use)mark(use).transfer=t.checked;
 else if(text==='notes')rating().notes=t.value;
 else if(text==='pair'){const p=r.pairs.find(x=>[x.left,x.right].every(k=>duo.includes(k)));if(p)p.note=t.value}
 else if(text){mark(text).text=t.value;document.querySelector('[data-a="edit:'+text+'"]')?.classList.toggle('marked',!!t.value.trim())}
 else return;
 save();
});
document.addEventListener('change',e=>{
 const n=e.target.dataset.side;if(n==null)return;
 if(duo[1-n]===e.target.value)duo.reverse();else duo[n]=e.target.value;draw();
});
$('#file').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;e.target.value='';
 try{
   if(file.size>3000000)throw Error('文件过大');
   pending=R.check(pack,JSON.parse(await file.text()));
   dialog('恢复评价记录',`<p>文件已评 ${Object.values(pending.ratings).filter(R.complete).length} / ${ids.length}，${pending.done?'已锁定':'草稿'}。</p><p>恢复将替换本机这轮记录，建议先导出当前进度。</p><div class="row">${btn('close','取消')+btn('export','导出当前')+btn('restore','恢复记录','primary')}</div>`)
 }catch(err){pending=null;toast(err instanceof SyntaxError?'请选择正确的 JSON 文件':err.message)}
};
draw();
}
module.exports=reviewer;
