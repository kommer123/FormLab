'use strict';
const j=require('./journal'),engine=require('./derive'), old=require('../v4/core'),seed=require('./seed');
const {project,layers}=old,{themes,names}=engine;
const $=s=>document.querySelector(s),h=x=>String(x??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
const pct=n=>Math.round(n*100)+'%',signed=n=>(n>0?'+':'')+n.toFixed(2);
const idx=i=>String(i+1).padStart(2,'0');
const btn=(id,t,cl='',disabled=false)=>`<button type="button" data-action="${h(id)}" class="${cl}" ${disabled?'disabled':''}>${h(t)}</button>`;
const select=(id,options,val,attr='')=>`<select id="${h(id)}" ${attr}>${options.map(([k,t])=>`<option value="${h(k)}" ${k===val?'selected':''}>${h(t)}</option>`).join('')}</select>`;
const fold=(title,content,opened=false)=>`<details ${opened?'open':''}><summary>${h(title)}</summary><div class="inner">${content}</div></details>`;
const table=(labels,rows)=>`<div class="scroll"><table><thead><tr>${labels.map(t=>'<th>'+h(t)+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(t=>'<td>'+h(t)+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;
let book=j.fresh(),live={},latest=null,broken=false,blocked=false,stale=false,info,out,focus='',pair=[],rindex=0,layer='section',timer;
const warnings=[];
function say(t){clearTimeout(timer);$('#notice').textContent=t;$('#notice').hidden=false;timer=setTimeout(()=>$('#notice').hidden=true,4600)}
function loadOld(){
 live={};warnings.length=0;
 for(const k of ['work','named'])if(j.keys[k])try{
   const s=localStorage.getItem(j.keys[k]);if(s)live[k]=JSON.parse(s);
 } catch(e){warnings.push('部分 4.0 记录无法读取。')}
}
try{latest=localStorage.getItem(j.keys.book)}catch(e){blocked=true}
if(latest!==null)try{book=j.restore(JSON.parse(latest))}catch(e){broken=true}
loadOld();
function save(){
 if(stale||broken)throw Error('当前档案已变更或无法读取，已阻止覆盖。请导出备份并重新载入。');
 if(blocked)return;
 try{
   if(localStorage.getItem(j.keys.book)!==latest){stale=true;throw Error('其他页面已经更改档案，请刷新本页。')}
   const s=JSON.stringify(book);localStorage.setItem(j.keys.book,s);latest=s;
 }catch(e){if(stale)throw e;blocked=true;say('浏览器未能保存，只保留本页记录。请及时导出。')}
}
function update(){
 info=j.inspect(book,live);out=info.out;
 if(!find(focus))focus=out.selected[0]?.id||out.ranked[0]?.id||'';
 if(pair.length!==2||!pair.every(id=>find(id)))pair=out.selected.slice(0,2).map(c=>c.id);
}
const find=id=>out.ranked.find(c=>c.id===id);
function ref(id){
 const a=seed.definition?.batch.cards.find(x=>x.id===id);
 return a?id.slice(1)+' '+a.name:find(id)?.title||old.forms[id]?.[0]||id;
}
function alerts(){
 return [...warnings,...info.warnings,blocked?'只保留当前页面的改动。请离开前导出档案。':'',stale?'另一个标签页已更改档案。刷新前请勿继续编辑。':'',broken?'本地档案损坏，已阻止覆盖。请先导出原始数据。':''].filter(Boolean).map(t=>'<p class="warn">'+h(t)+'</p>').join('');
}
function configure(){
 const o=book.opts;
 return `<div class="bar"><div class="kicker">${h(project.name)}　/　整机形态</div><div class="muted">${o.memory?'已启用个人偏好':'已暂停个人偏好'} · ${out.rows.length} 份评分</div></div>
 <h1>${h(o.title)}</h1>
 <div class="bar"><div><span class="pill">主要感受　${names[o.primary]}</span> <span class="pill soft">同时兼顾　${names[o.secondary]}</span></div>
 <div class="actions">${btn('configure','调整概念和余量')}${btn('begin',book.draft?'继续上次评审':'评审这 '+out.selected.length+' 款 →','solid',!book.draft&&out.selected.length<2)}</div></div>
 <section id="settings" hidden><label>从一个概念开始${select('theme',[['','自定题目'],...themes.map((t,i)=>[String(i),t[0]])],String(themes.findIndex(t=>t[0]===o.title)))}</label>
 <div class="fields"><label>题目<input id="title" maxlength="120" value="${h(o.title)}"></label>
 <label>主要感受${select('primary',Object.entries(names),o.primary)}</label><label>同时兼顾${select('secondary',Object.entries(names),o.secondary)}</label></div>
 <p>题目用于记录设计意图。实际推导由你选的两种感受控制，顺序会影响截面和取舍。</p>
 <strong>各部位最多能向内退多少毫米</strong><div class="limits">${Object.entries(project.parts).map(([k,n])=>`<label>${n}<input id="limit-${k}" placeholder="待测" type="number" min="0" step="any" value="${o.limits[k]??''}"></label>`).join('')}</div>
 <p>留空时只给比例。填 0 会排除需要该部位内退的方案。原有结构和功能位置固定。</p>
 <div class="bar"><label class="check"><input type="checkbox" id="memory" ${o.memory?'checked':''}>采用已提交评分和获准沿用的意见</label>${btn('apply','重新推导','solid')}</div></section>
 ${fold('固定条件与量测范围',project.keep.map(t=>'<p>'+h(t)+'</p>').join('')+'<p>所有变化仅限外饰面。试算比例仍需回到原模型核对装配、运动和排水。</p>')}`;
}
function geometry(c){
 return Object.entries(layers).map(([k,t],i)=>`<div class="stage"><b>${idx(i)}　${t}</b><div>${h(c[k])}</div></div>`).join('')+
 fold('查看截面取样',c.profiles.map(p=>`<h4>${p.part} · 从${p.from}到${p.to}</h4>${table(['位置','占可退量','试退深度'],p.stations.map(s=>[Math.round(s.u*1000)/10+'%',Math.round(s.ratio*1000)/10+'%',s.mm===null?'待测':s.mm+' mm']))}`).join(''));
}
function reasoning(c){
 const g=out.goal,p=c.personal;
 return `<div class="reasons">${[g.primary,g.secondary].map(k=>`<div><b>${names[k]} · ${pct(c.fit[k])}</b><p>${h(c.fitReasons[k])}</p></div>`).join('')}</div>
 <p><b>要付出的代价　</b>${h(c.tradeoff)}</p><p><b>如何验证　</b>${h(c.test)}</p>
 <p class="muted">${h(c.riskReason)}</p>${c.dominatedBy?`<p class="warn">「${h(ref(c.dominatedBy))}」在两项目标和风险上都不吃亏。这款保留作其他体块的对照。</p>`:''}
 ${c.notes.map(n=>`<p class="warn">${h(project.parts[n.zone])} · ${h(old.effects[n.effect])}　${h(n.text)}</p>`).join('')}
 ${fold('判断依据与历史评分',`<p>主要感受 ${c.components[0]} ＋ 兼顾感受 ${c.components[1]} ＋ 较弱一项 ${c.components[2]} ＋ 完成把握 ${c.components[3]} ＝ ${c.base}。个人偏好 ${signed(c.adjustment)}。</p>${p.estimate===null?'<p>偏好已暂停或暂无相似评审。</p>':`<p>预计概念 ${p.conceptEstimate.toFixed(2)}，造型 ${p.estimate.toFixed(2)}，均为五分制。相似记录占估计的 ${pct(p.confidence)}，其余参考项目均值。</p>${table(['参考方案','相似度','概念','造型'],p.evidence.map(t=>[ref(t.id),pct(t.similarity),t.concept,t.form]))}<small>最多列四条。末位相似度相同时由并列样本平分权重。</small>`}`)}`;
}
function inspectCard(c){
 return `<article><div class="bar"><span class="kicker">${h(c.signature.group)}　/　${h(c.signature.ground)}</span><strong class="score">${c.score.toFixed(1)}</strong></div><h2>${h(c.title)}</h2>${reasoning(c)}<h3>从整机到细节</h3>${geometry(c)}</article>`;
}
function compare(){
 if(pair.length<2)return '';
 const [a,b]=pair.map(find),d=old.diff(a,b);
 const opts=out.ranked.map(c=>[c.id,c.title]),v=engine.compareValue(a,b,out.goal);
 const better=engine.dominates(a,b)?a:engine.dominates(b,a)?b:null;
 return `<section><h2 id="comparison">两款放在一起看</h2><div class="duo">${[a,b].map((x,i)=>`<div>${select('compare'+i,opts,x.id,'aria-label="对照方案 '+(i+1)+'"')}<p>${h(x.mass)}</p><p class="muted">${h(x.tradeoff)}</p></div>`).join('')}</div>
 <div class="verdict"><b>${h(v.verdict)}</b><div>${h(v.reason)}${h(v.condition)}</div></div>
 ${table(['比较条件','左侧','右侧'],[[names[out.goal.primary],pct(a.a),pct(b.a)],[names[out.goal.secondary],pct(a.b),pct(b.b)],['试制风险指数 · 低更好',Math.round(a.risk*100),Math.round(b.risk)],...d.changes.map(x=>[x.label,x.left,x.right]),['个人偏好',signed(a.adjustment),signed(b.adjustment)],['最后判断分',a.score,b.score]])}
 <p><b>${d.changes.length} 项关系不同。</b>${better?'这组条件下，「'+h(better.title)+'」在两种感受和风险上都没有吃亏。':h(d.test)}</p></section>`;
}
function design(){
 const f=out.selected[0],item=find(focus),n=out.ranked.length;
 const alt=out.leaders.find(t=>t.first&&t.first!==f?.id);
 const intro= !f?'当前条件下没有可优先试做的形态。核实余量或检查已要求重选的意见。':
   `先试「${h(f.title)}」。${h(f.pose)}${alt?'把主要感受权重换成 '+alt.weight+'% 时，「'+h(ref(alt.first))+'」会排到第一，建议两款一起试。':out.uncertain?'两个方向分差很小，建议同时试做。':'调整两项目标的相对权重后，这款仍排在前面。'}`;
 return `${configure()}<div class="verdict"><b>${n} 个候选　/　${out.selected.length} 款对照</b><div>${intro}</div></div>
 ${item?`<div class="work"><aside><div class="label">整机做法 <small>判断分</small></div>${out.selected.map((x,i)=>`<button class="choice ${x.id===focus?'active':''}" data-action="pick-${x.id}"><span>${idx(i)}　${x.role}</span><strong>${x.score.toFixed(1)}</strong><b>${h(x.title)}</b><small>${h(x.signature.group)} · ${h(x.signature.ground)}</small></button>`).join('')}
 ${fold('查看全部 '+n+' 个候选',out.ranked.map(t=>btn('pick-'+t.id,t.rank+'　'+t.title+(t.reroute?' · 已要求重选':''),'text')).join(''))}${pair.length===2?btn('jump','比较两款的取舍 ↓','text'):''}<br><a href="#proof">学习记录和分数变化 →</a></aside>
 ${inspectCard(item)}</div>${compare()}`:''}
 ${out.skipped.length?fold('因固定条件排除 '+out.skipped.length+' 个候选',out.skipped.map(s=>'<p>'+h(s.id)+'　'+h(s.reason)+'</p>').join('')):''}`;
}

function changeLog(){
 const x=info.impact;
 if(!x||!out.opts.memory)return '';
 const moved=x.changes.filter(c=>c.from!==c.to),edited=x.changes.filter(c=>c.section);
 const up=moved.find(c=>c.from>c.to);
 return '<div class="verdict"><b>'+h(x.source)+' · '+x.n+' 款</b><div>保持本次条件，单独拿掉最近一批评价再重算。加回后，'+
   (x.previous===x.current&&x.current?'优先试做的仍是「'+h(x.current)+'」。':x.previous&&x.current?'优先试做从「'+h(x.previous)+'」换成「'+h(x.current)+'」。':'')+
   (up?'「'+h(up.title)+'」从第 '+up.from+' 位升至第 '+up.to+' 位。':'')+
   '共有 '+moved.length+' 款变动名次，'+edited.length+' 款调整了截面。</div></div>'+
   fold('只看这批评价的影响',table(['候选','加入前 → 加入后','分数变化','造型动作'],x.changes.map(c=>[c.title,c.from+' → '+c.to,signed(c.delta),c.rerouted?'重选状态变化':c.section?'截面修改':'—'])));
}
function proof(){
 const avg=k=>out.rows.length?(out.rows.reduce((s,r)=>s+r[k],0)/out.rows.length).toFixed(2):'—';
 const v=info.validation;
 const votes=info.forecasts.reduce((s,x)=>({hits:s.hits+x.hits,tested:s.tested+x.tested,ties:s.ties+x.ties}),{hits:0,tested:0,ties:0});
 return `<div class="kicker">${h(project.name)}　/　学习记录</div><h1>评价改变了什么</h1>
 <div class="stats">${[[out.rows.length,'已评方案'],[avg('concept'),'概念均分'],[avg('form'),'造型均分'],[out.transfers.length,'获准沿用的意见']].map(([n,t])=>`<div><strong>${n}</strong>${t}</div>`).join('')}</div>
 ${changeLog()}<section><div class="bar"><h2>这轮重新推导</h2>${btn('toggle',out.opts.memory?'暂停使用个人偏好':'启用个人偏好')}</div>
 <p>${h(out.goal.title)}。${out.opts.memory?'采用已提交的评分与授权意见':'个人偏好已暂停'}，${out.changed} 个候选的名次有变化。修改截面时也会重新计算目标分和风险。</p>
 ${table(['整机做法','未学习 → 当前','规则分','偏好调分','合计','判断'],out.ranked.map(x=>[x.title,x.before+' → '+x.rank,x.base.toFixed(2),signed(x.adjustment),x.score.toFixed(2),x.reroute?'已要求重选':out.selected.find(c=>c.id===x.id)?.role||'保留备选']))}
 <h3>如果改变目标的重要性</h3>${table([names[out.goal.primary],names[out.goal.secondary],'优先试做'],out.leaders.map(x=>[x.weight+'%',(70-x.weight)+'%',x.first?ref(x.first):'暂无']))}
 <p>${out.uncertain?'结果对权重敏感或分差很小，建议保留对照。':'改变权重后，优先试做的方向未变。'}${out.comparisons.length?'所选方案中，任意两款至少有 '+Math.min(...out.comparisons.map(x=>x.changes))+' 项整机关系不同。':''}</p>
 ${fold('这些分数怎么算',`<p>主要感受占 45%，另一种感受占 25%，两项中较弱的一项占 15%，剩下 15% 留给试制把握。每项考察相应的承托、折面或分件做法和截面深度。折弯多、退量大或余量未知会提高估计风险。分数用于比较，不能当作合格率。</p>
 <p>历史相似度按形态特征 40%、体块类型 25%、涉及部位 15%、感知目标 10%、观察位置 10% 计算。优先取四个邻近样本，按相似度平方加权，小样本向均值收缩。概念评分只参与挑选差异较大的对照方案，不重复加到判断分。造型分、配对选择、首选和入选合计最多调整 6 分。</p>
 <p>先找两种感受和试制风险上没有被全面超过的候选，再选总分靠前者。在与优先款分差不超过 18 的候选里，按七项关系的加权差异加上概念预测比平常高出的分值乘 0.065，保留一款不同的做法。入选款来自不同家族，至少三项关系不同。要求重新考虑的方向暂缓。技术判断是设计假设，仍需样件验证。</p>`)}</section>
 <section><h2>能预测你的选择吗</h2>
 ${v?`<h3>原十案回测 · ${h(info.initial.source)}</h3>
 <p>每次拿掉两款，只用其余记录预测这两款的先后。${v.sameRating} 对实际同分不计。剩下 ${v.pairs} 对中，${v.unseen} 对无证据，${v.ties} 对预测相同，${v.tested} 对能给出先后，猜对 ${v.hits} 对${v.accuracy==null?'':'（'+(v.accuracy*100).toFixed(1)+'%）'}。</p>
 <p>每次拿掉一款，预测造型分的平均绝对误差为 ${v.mae.toFixed(3)} 分。只用其余方案均分时为 ${v.baselineMae.toFixed(3)} 分。预测有相似证据的为 ${v.covered} 款。只有一批十案，各配对互相重叠，无法证明已经掌握你的审美。</p>`:''}
 <h3>4.1 评审前封存的预测</h3><p>${votes.tested?'已有 '+votes.tested+' 次可验证的明确选择，个人造型预测命中 '+votes.hits+' 次。':'暂无可验证的明确偏好。评审时可以比较两款并选出更好的一款。'} 预测同分 ${votes.ties} 对。只计开始评审前已有个人预测、且实际选了左右胜方的比较。</p></section>
 <section><h2>评分来源</h2><p>相同批次只计一次，优先采用同浏览器的正式记录。草稿不学习。只沿用你明确勾选的局部意见。</p>
 ${info.rounds.map((r,i)=>fold(idx(i)+'　'+r.source+' · '+r.rows.length+' 款 · '+r.transfers.length+' 条意见',
 (r.source==='截图核录'?'<p>按照截图录入两列评分，截图未提供配对结果或可沿用的局部意见。形态特征按原案描述编码。</p>':'')+
 table(['方案','概念','造型','入选状态'],r.rows.map(x=>[ref(x.id),x.concept,x.form,x.first?'首选':x.star?'值得深化':'—']))+
 r.transfers.map(t=>'<p>'+h(ref(t.cardId))+' · '+h(project.parts[t.zone])+'　'+h(t.text)+'</p>').join(''),i===0)).join('')||'<p>当前项目还没有已提交的评分。</p>'}
 </section><div class="actions">${btn('export','导出档案')}${btn('import','导入档案')}<a href="#design">回到推导 →</a></div>`;
}
function current(){
 const draft=book.draft,r=draft.review,batch=j.replay(draft,false).batch;
 const byId=id=>batch.cards.find(c=>c.id===id);
 const c=byId(r.order[rindex]),row=r.ratings[c.id]||{};
 return {draft,r,batch,byId,c,row};
}
const votes={left:'左边更好',right:'右边更好',tie:'差不多',neither:'都不喜欢',unsure:'看不出来'};
function review(){
 if(!book.draft)return `<div class="kicker">对照评审</div><h1>用你的判断校准下一轮</h1><section>
 <h2>${h(out.goal.title)}</h2><p>当前可比较 ${out.selected.length} 款。开始时会封存每款的造型、预测和排序。评审顺序随机，页面隐藏判断分。草稿不会改变下一轮。</p>
 <p>提交后立即重算。历史记录保存在本浏览器。跨设备请导出档案。</p>
 <div class="actions">${btn('begin','开始评审','solid',out.selected.length<2)}<a href="#design">查看推导</a><a href="#proof">查看上次结果</a></div></section>`;
 const {r,c,row,byId,draft}=current(),m=row.local?.[layer],count=r.order.filter(k=>r.ratings[k]?.form&&r.ratings[k]?.concept).length;
 const options=r.order.map((k,i)=>[k,idx(i)+'　'+byId(k).title]);
 const rating=(field,t)=>`<div class="ratings"><b>${t}</b>${[1,2,3,4,5].map(n=>btn('rate-'+field+'-'+n,n,row[field]===n?'on':'')).join('')}</div>`;
 return `<div class="bar"><div class="kicker">已评 ${count} / ${r.order.length}　·　预测已封存</div>${btn('cancel','放弃草稿','text')}</div>
 <h1>${h(draft.opts.title)}</h1><div class="actions">${r.order.map((k,i)=>btn('go-'+i,idx(i)+(r.ratings[k]?.form&&r.ratings[k]?.concept?' ✓':''),i===rindex?'solid':'')).join('')}</div>
 <div class="grading"><article><h2>${h(c.title)}</h2><p>${h(c.idea)}</p>${geometry(c)}<p>${h(c.tradeoff)}</p></article>
 <section><h3>你怎么看这款</h3>${rating('concept','概念')}${rating('form','造型')}<p class="muted">1 很不喜欢　·　3 一般　·　5 很喜欢</p>
 <label class="check"><input type="checkbox" id="star" ${row.star?'checked':''}>值得深化</label>
 <label>整案感受<textarea id="notes" maxlength="4000" placeholder="可不填，仅供回看">${h(row.notes)}</textarea></label>
 <h3>局部点评</h3>${select('layer',Object.entries(layers).map(([k,t])=>[k,t+(row.local?.[k]?' · 已记录':'')]),layer,'aria-label="点评层次"')}
 <p>${h(c[layer])}</p>${m?`<div class="duo">${select('zone',c.zones.map(z=>[z,project.parts[z]]),m.zone,'aria-label="部位"')}${select('intent',[['keep','保留'],['change','修改'],['avoid','避免']],m.intent,'aria-label="意图"')}</div>
 ${m.intent==='change'?select('effect',Object.entries(old.effects),m.effect||'note','aria-label="修改动作"'):''}
 <textarea id="comment" maxlength="4000" aria-label="局部意见" placeholder="在这里写你的具体意见">${h(m.text)}</textarea>
 <label class="check"><input id="consent" type="checkbox" ${m.transfer?'checked':''}>下轮同类造型、同部位可以沿用</label>${btn('delete','删除这条点评','text')}`:btn('local','＋ 添加这层点评')}
 <div class="bar foot">${btn('prev','上一款','',rindex===0)}${btn('next',rindex===r.order.length-1?'比较和提交 ↓':'下一款 →','solid')}</div></section></div>
 <section id="finish"><h2>比较两款</h2><p>左侧为当前款，可以选择另一款作比较。配对可跳过。</p>
 <div class="duo"><div><strong>${h(c.title)}</strong><p>${h(c.mass)}</p></div><div>${select('other',options.filter(([k])=>k!==c.id),other,'aria-label="与另一款比较"')}<div id="right"></div></div></div><div id="choices" class="actions"></div>
 <h3>整轮首选</h3>${select('winner',[['','请选一项'],['none','本轮没有首选'],...options],r.winner,'aria-label="整轮首选"')}<p>提交后本轮评分锁定，下一轮自动采用新的判断。整案感受和未授权的点评只保留在你的档案中。</p>
 ${btn('commit','提交评分并重新推导','solid')}</section>`;
}
let other='';
function duel(){
 const {r,c,byId}=current();
 other=$('#other').value;
 const b=byId(other);
 $('#right').innerHTML='<p>'+h(b.mass)+'</p>';
 const p=r.pairs.find(p=>[p.left,p.right].includes(c.id)&&[p.left,p.right].includes(other));
 const choice=p&&(['left','right'].includes(p.choice)?(p[p.choice]===c.id?'left':'right'):p.choice);
 $('#choices').innerHTML=Object.entries(votes).map(([k,v])=>btn('vote-'+k,v,k===choice?'on':'')).join('')+(p?btn('vote-clear','撤销','text'):'');
}

const tab=()=>['proof','review'].includes(location.hash.slice(1))?location.hash.slice(1):'design';
function render(){
 const t=tab();
 $('#app').innerHTML=`<header><div class="top"><a class="brand" href="#design">FormLab <em>4.1</em></a><nav>${[['design','造型推导'],['review','对照评审'],['proof','学习验证']].map(([k,v])=>`<a class="${k===t?'here':''}" href="#${k}">${v}</a>`).join('')}</nav><div class="tools">${btn('import','导入')}${btn('export','导出档案')}</div></div></header>
 <main>${alerts()}${t==='proof'?proof():t==='review'?review():design()}</main>
 <footer><span>记录保存在本浏览器 · 导出档案含私人点评</span><a href="whole.html">FormLab 4.0 工作台 ↗</a></footer>`;
 if(t==='review'&&book.draft)duel();
}
function changePage(t){
 if(tab()!==t)location.hash=t;
 else{render();window.scrollTo(0,0)}
}
function editRow(){
 const r=book.draft.review;
 return (r.ratings[r.order[rindex]]??={});
}
function navigate(i){
 rindex=i;layer='section';other='';render();window.scrollTo(0,0);
}
function download(){
 const backup={...book,imports:{...book.imports}};
 for(const k of ['work','named'])if(live[k])try{
   const checked=j.ingest(backup,live[k]);
   // Do not discard a larger imported work history in favor of a partial snapshot.
   if(!backup.imports[k]||k==='named'||backup.imports[k].history.every(a=>live[k].history.some(b=>b.review.id===a.review.id)))backup.imports=checked.imports;
 }catch(e){/* preserve the last verified copy */}
 const data=broken?latest:JSON.stringify(backup,null,2);
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));
 a.download='FormLab41-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
function run(action){
 if(action==='export')return download();
 if(stale||broken)throw Error('请先导出备份并检查当前档案，已阻止覆盖。');
 if(action==='import')return $('#import').click();
 if(action==='jump')return $('#comparison').scrollIntoView();
 if(action==='configure'){$('#settings').hidden=!$('#settings').hidden;return}
 if(action==='apply'||action==='toggle'){
   if(action==='apply'){
     const limits={};
     for(const k of Object.keys(project.parts)){
       const el=$('#limit-'+k);
       if(!el.validity.valid)throw Error('请输入有效的非负内退量');
       limits[k]=el.value===''?null:Number(el.value);
     }
     book.opts=engine.options({primary:$('#primary').value,secondary:$('#secondary').value,title:$('#title').value,limits,memory:$('#memory').checked});
   }else book.opts={...book.opts,memory:!book.opts.memory};
   save();focus='';pair=[];update();render();return;
 }
 if(action.startsWith('pick-')){
   focus=action.slice(5);render();if(innerWidth<760)$('article').scrollIntoView();return;
 }
 if(action==='begin'){
   if(!book.draft){
     book.draft=j.freeze(out,'v41-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10));
     save();rindex=0;other='';layer='section';
   }
   return changePage('review');
 }
 if(!book.draft)return;
 if(action==='cancel'){
   if(confirm('确定放弃这轮未提交的评分和局部意见吗？')){book.draft=null;save();changePage('design')}
   return;
 }
 if(action==='commit'){
   book=j.commit(book);save();focus='';pair=[];update();changePage('proof');say('本轮已锁定。'+(book.opts.memory?'已重新计算下一轮。':'偏好已暂停，可在学习验证中启用。'));return;
 }
 if(action==='prev')return navigate(Math.max(0,rindex-1));
 if(action==='next')return rindex===book.draft.ids.length-1?$('#finish').scrollIntoView():navigate(rindex+1);
 if(action.startsWith('go-'))return navigate(Number(action.slice(3)));
 const {r,c}=current(),row=editRow();
 if(action.startsWith('rate-')){
   const [,k,v]=action.split('-');row[k]=Number(v);
 }else if(action.startsWith('vote-')){
   const choice=action.slice(5);
   r.pairs=r.pairs.filter(p=>!([p.left,p.right].includes(c.id)&&[p.left,p.right].includes(other)));
   if(choice!=='clear')r.pairs.push({left:c.id,right:other,choice});
   save();duel();return;
 }else if(action==='local'){
   (row.local??={})[layer]={zone:c.zones[0],intent:'change',effect:'note',text:'',transfer:false};
 }else if(action==='delete')delete row.local[layer];
 save();render();
}
function onChange(el){
 const k=el.id;
 if(k==='theme'){
   const t=el.value===''?null:themes[Number(el.value)];
   $('#title').value=t?t[0]:'';
   if(t){$('#primary').value=t[1];$('#secondary').value=t[2]}
   return;
 }
 if(k==='primary'||k==='secondary'){
   if($('#theme').value!==''){$('#theme').value='';$('#title').value=''}
   return;
 }
 if(k==='compare0'||k==='compare1'){
   const index=k==='compare0'?0:1;
   if(el.value===pair[1-index])pair.reverse();else pair[index]=el.value;
   render();return;
 }
 if(tab()!=='review'||!book.draft)return;
 if(k==='layer'){layer=el.value;render();return}
 if(k==='other')return duel();
 const row=editRow(),m=row.local?.[layer];
 if(k==='winner')book.draft.review.winner=el.value;
 else if(k==='star')row.star=el.checked;
 else if(k==='zone')m.zone=el.value;
 else if(k==='intent'){m.intent=el.value;m.effect='note';render()}
 else if(k==='effect')m.effect=el.value;
 else if(k==='consent'){
   if(el.checked&&!m.text.trim()){el.checked=false;throw Error('请写下局部意见，再授权沿用。')}
   m.transfer=el.checked;
 }else return;
 save();
}
function guard(f){try{f()}catch(e){say(e.message)}}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-action]');if(el)guard(()=>run(el.dataset.action));
});
document.addEventListener('change',e=>guard(()=>onChange(e.target)));
document.addEventListener('input',e=>guard(()=>{
 const el=e.target;
 if(!['comment','notes'].includes(el.id))return;
 const row=editRow();
 if(el.id==='notes')row.notes=el.value;
 else{
   const m=row.local[layer];m.text=el.value;
   if(!el.value.trim()){m.transfer=false;$('#consent').checked=false}
 }
 save();
}));
$('#import').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 try{
   if(file.size>16000000)throw Error('文件超过 16 MB，请分批导入。');
   const x=JSON.parse(await file.text()),b=j.ingest(book,x);
   if(!confirm(x.schema===book.schema?'这会替换现有 4.1 档案和草稿，请确认已备份。继续吗？':'合并已提交的 4.0 评分，同来源的导入记录将替换。继续吗？'))return;
   book=b;save();focus='';pair=[];rindex=0;update();changePage('proof');say('档案已核对，推导已更新。');
 }catch(err){say('未导入。'+err.message)}
 finally{e.target.value=''}
};
window.addEventListener('hashchange',()=>{render();window.scrollTo(0,0)});
window.addEventListener('storage',e=>{
 if(e.key===j.keys.book||e.key===null){stale=true;render();return}
 if(e.key===j.keys.work||e.key===j.keys.named){
   loadOld();update();if(tab()!=='review')render();say('检测到旧评审变化，已重新读取。评审中的方案仍保持原样。');
 }
});
update();render();
