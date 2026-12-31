'use strict';
const {createHash}=require('node:crypto');
const core=require('./core'), pipeline=require('../v32/pipeline'), model=require('../..');
const hash=input=>createHash('sha256').update(JSON.stringify(input)).digest('hex');
const assert=(ok,msg)=>{if(!ok)throw Error(msg)};

// New matched tasks. The left-hand drafts use the real local operators. Each
// right-hand reading is an editorial compression of the specified 4.0 output.
// Keep the task, operator and source keys out of the first two reading passes.
const tasks=[
 ['scale','control','走到设备跟前，怎么让人自然地找到手要碰的地方？','靠近操作面时','终端周围','远看保持完整','近看指出落手的位置','观察距离',[
 ['T098-H4-H07','screen','把近看才能读清的刻度留在手指旁，远处只见一条长边。','终端旁有一条和面板齐平的竖带。带子上半段整片留空，下端靠近手指的位置排着几根等距短线。','戴手套靠近，若短线被当成按钮，撤掉短线。'],
 ['T098-E7-E13','prana','把手常靠近的高度做得圆一些，让人顺着边缘找到操作区。','终端边框上端和下端都是直折角。从中段向两头看，边角从宽圆弧逐渐变窄，最后和原来的直边接上。','从左右两侧靠近，若看不出弧面对应哪一处按键，缩短弧面。']
 ],[
 ['nest','两根门柱外侧和侧面连成一块，内侧都向门口转。到终端的高度，只有屏幕周围的外壳再往里退一层。'],
 ['panel','侧面的大板和门边的小屏各有一圈窄框。两圈框的中部都略凹，两端回到板面，转角处没有连接条。']
 ]],
 ['weight','canopy','怎样让伸出去的前檐看上去轻，后面的机身又托得住它？','从街边看时','前檐','保留根部的厚度','让悬出的部分显薄','前后位置',[
 ['T002-D5-D09','prana','让檐底露出的厚度从根部向前一点点变薄。','前檐外沿仍是一条水平直边。从侧面看，檐底的折边靠机身处最深，越往外越浅，到前端只露出窄边。','从正前和侧前方各退几步，若只在侧面能看清变化，调整折边。'],
 ['T002-A5-A09','openbook','用一道阴影把厚檐分开，让最上面的一片看起来薄。','前檐朝街的一面靠上方有一道横向浅槽。槽底平直，槽上留一条窄边，下方仍是整片平面，两侧收平。','在阴天和逆光下看，若槽只像一处板缝，调整它离顶边的距离。']
 ],[
 ['span','檐板独自横跨在两柱上方。前沿底面向上收，往后又回平。两柱顶端各退进檐下，和前沿隔开一道阴影。'],
 ['fold','檐底的前端向上收，后面留出厚边。门柱外侧转过一个小折面，侧板前边也折向同一方向，两片之间留空。']
 ]],
 ['clean','base','常被溅脏的地方，怎样安排才让人一眼知道从哪里开始清洗？','清洗底部时','下护板','照顾容易挂水的边角','让刷子顺着大面移动','水和刷子的路径',[
 ['T112-J7-J13','prana','让清洗时流下来的水在同一条边上滴落。','护板从上到下是一整块平面。最下面向里折了一小段，折边的底面沿外沿开一道朝下的浅槽，两端各自收住。','沿外面淋水，若水绕过浅槽回到底面或槽内积泥，取消这道槽。'],
 ['T112-F5-F08','pump','把最容易蹭脏的转角单独分出来，清理时从这里开始。','护板下角有一道斜缝，从侧边一直连到底边，分出一小块三角面。两块板面齐平，角片沿原有外角折回去。','试着用湿刷扫过斜缝，若泥集中在接头里，改回整片。']
 ],[
 ['rail','下护片从侧面绕到两根柱脚，在通道两边停住。护片上端斜收，柱脚在同一高度往里退，下方留下连续的直边。'],
 ['mouth','门柱朝内的一面与檐底都先露窄平面，再向里折。地面附近另有一排分开的护面，每片上端斜收，下端竖直。']
 ]],
 ['motion','entry','门帘升起或落下一半时，司机怎样还能看清入口两边？','门帘移动时','门柱','显示可通过的宽度','让门的运动看得清楚','固定面和活动面',[
 ['T085-C1-C01','forest','用两侧相向的尖角指出入口的中心。','左右门柱中段各有一块和柱面齐平的三角面。两块底边靠外，尖端在同一高度朝向门内，在门帘两边停住。','遮住其中一边，若司机把尖端当成实际通行边界就撤回。'],
 ['T085-G1-G01','forest','让门帘两旁各有一条始终看得见的竖直参照线。','两根门柱上各有一条竖直分缝，从顶部一直落到柱脚。两条缝和门边平行，离门口的距离左右相等。','把门停在三个高度，若司机认错导轨和接缝，撤掉额外竖线。']
 ],[
 ['pair','两根门柱从下到上各保留一片竖直宽面，两边向内折。柱顶到檐下各自结束，中间的檐底饰条往上退。'],
 ['mouth','从左柱内侧经过檐底到右柱内侧，三处都先露一段窄平面，再向里折回。外侧和机身相连，通道下方敞开。']
 ]],
 ['calm','side','怎样让街边经过的人先看清整台设备，走近再看到各处信息？','沿街走过时','侧面饰板','从远处看连成一片','走近能分辨各块板','观察角度',[
 ['T141-I2-I03','forest','让一条横边带着视线从头走到尾，经过信息板也不中断。','侧面几块相邻的金属板都在同一高度折出窄边。窄边从信息板下方经过，遇到板缝就断开，过缝后仍然齐平。','从街对面斜看，若这条横边比整机更抢眼，收窄它。'],
 ['T141-I1-I02','openbook','把零散的线条放到同一端，让侧面中间留出一大块空白。','信息板旁边的两条细竖缝都靠近后端，缝与缝之间只隔一小段。前端到中段是一整片平面，原有分件位置保留。','从两头分别经过，若后端像多出一道窄门，减小两缝间距。']
 ],[
 ['fold','门柱外侧有一片转向侧方的窄面，侧板前端也折出一片朝向相近的窄面。两片之间留空，正面和侧面在这里转折。'],
 ['span','檐口前端上收，柱顶退入檐下，长机身和柱面连成一片。侧面信息板的金属边往后折，面向街道的一边只露窄边。']
 ]]
];
function group([intent,zone,goal,...data]){
 const [scene,part,a,b,by,local,whole]=data;
 const lens=core.lenses[intent];
 const brief=pipeline.plan({rules:[],observations:[{id:intent,source:'同题对照假设',zone,fixed:core.project.keep.join(' '),assumption:lens.habit,check:goal,
  primary:'triz',triz:[scene,part,a,b,by],reframe:['设计人员',part+'附近的人',goal.replace(/？$/,'')]}]});
 const routes=model.derive({zone,goal:lens.goal}).routes;
 const drafts=local.map(([id,source,claim,mass,test],i)=>{
  const route=routes.find(t=>t.id===id);
  assert(route,'局部几何候选已变动，请复核 '+id);
  const q=brief.questions[i];
  return {origin:q.id,parts:[zone],source,goal:lens.goal,family:id,tags:[zone,source,id,claim],
   premise:lens.habit,claim,mass,section:route.op.action,principle:q.question,surface:mass.split('。')[1],detail:route.op.action+'，先试 '+route.variants[1].text,test,
   variant:local[1-i][3],reverse:route.test.reverse};
 });
 const old=pipeline.develop({brief,drafts,count:2}).selected;
 assert(old.length===2,'局部候选不足，请复核任务 '+intent);
 const fresh=core.develop({intent,memory:false}).cards;
 const cards=old.map(t=>{
  const id=t.trace.family;
  const proof=t.trace.probes[0].alternatives.find(r=>r.id===id);
  assert(proof,'旧流程复核失败 '+id);
  return {path:'3.2',id,space:t.mass,idea:t.claim,test:t.test,source:t.trace.opportunity.question,operation:t.section};
 });
 for(const [id,space] of whole){
  const t=fresh.find(c=>c.id===id);
  assert(t,'整机候选已改变，请复核任务 '+intent);
  cards.push({path:'4.0',id,space,idea:t.principle,test:t.test.replace(/[^。]*？$/,''),source:lens.idea,operation:t.mass+t.section});
 }
 return {goal,cards};
}
function build(){
 const groups=tasks.map(group),{name,keep,id:project}=core.project;
 const id=hash([project,groups,keep]).slice(0,20);
 const key={},items=groups.map(({goal,cards},i)=>({
  goal,cards:cards.sort((a,b)=>hash([id,a.space]).localeCompare(hash([id,b.space]))).map(({space,idea,test,...origin},j)=>{
   const code=String(i*4+j+1).padStart(2,'0');
   key[code]=origin;
   return {code,space,idea,test};
  })
 }));
 return {id,name,keep,items,key};
}
module.exports={build};
function api(){
 const schema='formlab.trial.4';
 const blank=p=>({schema,id:p.id,phase:1,ratings:{},winner:''});
 function check(p,s){
  const must=(b,m)=>{if(!b)throw Error(m)};
  const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
  const codes=Object.keys(p.key);
  must(obj(s)&&s.schema===schema&&s.id===p.id&&[1,2,3].includes(s.phase)&&obj(s.ratings),'评审数据和本轮不匹配');
  must(Object.keys(s.ratings).every(k=>codes.includes(k)),'存在未知编号');
  for(const code of codes){
   const r=s.ratings[code]??{};
   must(obj(r)&&Object.keys(r).every(k=>(s.phase===1?['read','group']:['read','group','concept','form','deepen']).includes(k)),code+' 请检查评审字段');
   const valid=(k,f)=>r[k]===undefined||r[k]===''||f(r[k]);
   must(valid('read',x=>typeof x==='string'&&x.length<=240)&&valid('group',x=>['A','B','C','D'].includes(x)),code+' 请检查第一印象和分组');
   for(const k of ['concept','form'])must(valid(k,x=>Number.isInteger(x)&&x>=1&&x<=5),code+' 请用 1 到 5 分');
   must(valid('deepen',x=>['yes','no'].includes(x)),code+' 请确认是否愿意深化');
   if(s.phase>1)must(r.read?.trim()&&r.group,code+' 请写下第一眼印象并分组');
   if(s.phase===3)must(r.concept&&r.form&&r.deepen,code+' 请完成两项评分和深化选择');
  }
  must(s.phase===1?s.winner==='':['none',...codes].includes(s.winner)||(s.phase===2&&s.winner===''),'请选出首选，或选择本轮无首选');
  return s;
 }
 function report(p,s){
  if(check(p,s).phase!==3)throw Error('锁定后才可查看来源');
  const rows=p.items.map(({goal,cards})=>{
   const records=cards.map(({code})=>({code,...s.ratings[code],path:p.key[code].path}));
   const groups=[...new Set(records.map(r=>r.group))].map(group=>({group,codes:records.filter(r=>r.group===group).map(r=>r.code)}));
   return {goal,groups,records,paths:stats(records)};
  });
  function stats(records){
   return ['3.2','4.0'].map(path=>{
    const rs=records.filter(r=>r.path===path);
    const avg=k=>rs.reduce((a,r)=>a+r[k],0)/rs.length;
    return {path,count:rs.length,concept:avg('concept'),form:avg('form'),yes:rs.filter(r=>r.deepen==='yes').length,
     same:rs.filter((r,i)=>rs.slice(0,i).some(a=>a.group===r.group&&a.code!==r.code&&Math.floor((a.code-1)/4)===Math.floor((r.code-1)/4))).length};
   });
  }
  return {rows,paths:stats(rows.flatMap(r=>r.records)),winner:s.winner==='none'?null:{code:s.winner,path:p.key[s.winner].path}};
 }
 return {blank,check,report};
}
function client(p,{blank,check,report}){
 const $=s=>document.querySelector(s), store='formlab.trial.4.'+p.id;
 const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const warn=x=>$('#notice').textContent=x;
 let s=blank(p),task=0,blocked=false;
 try{
  const old=localStorage.getItem(store);
  if(old)s=check(p,JSON.parse(old));
 }catch(e){blocked=true;warn('无法恢复本机记录，暂不覆盖。请在离开前导出本次评审。')}
 function save(){
  if(blocked)return;
  try{localStorage.setItem(store,JSON.stringify(s));$('#status').textContent='已保存到此浏览器'}
  catch{blocked=true;warn('浏览器无法保存，离开前请导出评审。')}
 }
 const opts=(arr,v)=>'<option value="">请选择</option>'+arr.map(([k,t])=>'<option value="'+k+'" '+(v===k?'selected':'')+'>'+esc(t)+'</option>').join('');
 const score=[1,2,3,4,5].map(n=>[n,n+' 分']);
 function card(c){
  const r=s.ratings[c.code]||{};
  const sel=(name,k,list)=>'<label>'+name+'<select data-field="'+k+'">'+opts(list,r[k])+'</select></label>';
  return '<article data-id="'+c.code+'"><b>方案 '+c.code+'</b><p>'+esc(c.space)+'</p>'+
   (s.phase===1?'<label>第一眼像什么，哪处最显眼？<textarea data-field="read" maxlength="240" rows="2">'+esc(r.read||'')+'</textarea></label>'+sel('和哪几款像一类？','group',[...'ABCD'].map(x=>[x,x+' 组'])):
   '<p><strong>想法</strong> '+esc(c.idea)+'</p><p><strong>怎么试</strong> '+esc(c.test)+'</p><div class="scores">'+sel('概念','concept',score)+sel('造型','form',score)+sel('愿意深化','deepen',[['yes','愿意'],['no','不愿意']])+'</div>')+'</article>';
 }
 function summary(paths){
  return '<div class="grid">'+paths.map(t=>'<article><b>'+t.path+' · '+t.count+' 案</b><h3>概念 '+t.concept.toFixed(1)+'　造型 '+t.form.toFixed(1)+'</h3>愿意深化 '+t.yes+' 案　同组 '+t.same+' / '+(t.count/2)+' 题</article>').join('')+'</div>';
 }
 function recap(){
  const result=report(p,s);
  return '<h2>评审已锁定</h2><p>'+(result.winner?'首选 '+result.winner.code+'　来自 '+result.winner.path:'本轮无首选')+'</p>'+summary(result.paths)+
   '<p>两项分数各取平均。同组指同一流程的两案在第一遍被你分到同一组。分得开只代表你觉得它们不同。下面可以逐题检查，两种流程的方案是否也被分到了一起。</p>'+
   '<details open><summary>本轮如何重建</summary><p>同一产品、五个任务。3.2 为本轮重建，重新写了观察和两份局部草案，用原有的矛盾分析、换位提问和几何候选逐一核对，通过原有筛选。4.0 从整机关系出发，关闭个人记忆，每题固定选两种构造。两边的空间描述都经过人工改写。这里只比较这批文字方案，未复刻历史成绩，未验证实际工程或使用效果。盲评在界面隐藏来源，查看页面源码可以提前看到答案。</p></details>'+
   result.rows.map((row,i)=>'<section><h2>'+(i+1)+' · '+esc(row.goal)+'</h2>'+summary(row.paths)+'<p>'+row.groups.map(g=>g.group+' 组　'+g.codes.join('、')).join('　　 ')+'</p>'+
   row.records.map((r,j)=>{const k=p.key[r.code],c=p.items[i].cards[j];return '<details><summary>'+r.code+' · '+k.path+'　'+r.group+' 组　概念 '+r.concept+'　造型 '+r.form+'　'+(r.deepen==='yes'?'愿意':'不愿意')+'深化</summary><p>第一眼　'+esc(r.read)+'</p><p>'+esc(c.space)+'</p><p>出发点　'+esc(k.source)+'</p><p>推导　'+esc(c.idea)+' '+esc(k.operation)+'</p><p>检验　'+esc(c.test)+'</p></details>'}).join('')+'</section>').join('');
 }
 function render(){
  if(s.phase===3){$('#main').innerHTML=recap();return}
  const all=p.items.flatMap(t=>t.cards);
  $('#main').innerHTML=(s.phase===1?'<h2>第一遍 · 只看形状</h2><p>每题有四个方案。先写最直观的印象，再把相似的放进同一组。每题重新分组，可以只用一组，也可以分成四组。进入第二遍后，第一印象和分组会固定。</p>':
   '<h2>第二遍 · 哪些值得继续做？</h2><p>概念看想法能否回答问题，造型看你是否喜欢它的样子。1 分很不喜欢，3 分一般，5 分很喜欢。再单独判断是否愿意继续深化。</p>')+
   '<nav>'+p.items.map((t,i)=>'<button data-task="'+i+'" aria-pressed="'+(i===task)+'">任务 '+(i+1)+'</button>').join('')+'</nav>'+
   (s.phase===2?'<h3>'+esc(p.items[task].goal)+'</h3>':'')+
   '<div class="grid">'+p.items[task].cards.map(card).join('')+'</div><footer>'+
   (task<4?'<button id="forward">下一题</button>':'')+
   (s.phase===1?'<button id="next" class="hot">固定分组，进入第二遍</button>':'<label>全部 20 案中的首选<select id="winner">'+opts([['none','本轮无首选'],...all.map(c=>[c.code,c.code+'　'+c.space.slice(0,13)+'…'])],s.winner)+'</select></label><button class="hot" id="lock">锁定并查看来源</button>')+'</footer>';
 }
 $('#main').oninput=e=>{
  const el=e.target,k=el.dataset.field;
  if(s.phase===3)return;
  if(k){
   const r=s.ratings[el.closest('article').dataset.id]??={};
   r[k]=['concept','form'].includes(k)&&el.value?Number(el.value):el.value;
  }else if(el.id==='winner')s.winner=el.value;
  save();
 };
 $('#main').onclick=e=>{
  const el=e.target;
  if(!el.matches('button')||s.phase===3)return;
  if(el.dataset.task!=null)task=Number(el.dataset.task);
  else if(el.id==='forward')task++;
  else {
   try{s=check(p,{...s,phase:s.phase+1});task=0;save()}
   catch(e){warn(e.message);return}
  }
  if(!blocked)warn('');
  render();window.scrollTo(0,0);
 };
 $('#export').onclick=()=>{
  const bundle={...s};
  if(s.phase===3)Object.assign(bundle,{study:p,results:report(p,s)});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(bundle,null,2)],{type:'application/json'}));
  a.download='formlab-trial-'+p.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 };
 $('#brief').textContent=p.name+'。'+p.keep.join(' ')+' 所有外饰都需确认可用厚度和装配空间。';
 render();
}
function page(){
 return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>FormLab · 20 案盲评</title>
<style>
*{box-sizing:border-box}body{background:#f5f5f3;color:#30302e;font:16px/1.7 system-ui,sans-serif;margin:auto;padding:24px;max-width:1100px}h1,h2,h3{line-height:1.4}h1{font-size:26px}h2{font-size:22px}p{margin:.6em 0 1em}header,nav,footer,.scores{display:flex;align-items:center;flex-wrap:wrap;gap:10px}header{justify-content:space-between}small,label,details{font-size:14px}details,article{background:white;border:1px solid #dededb;border-radius:14px;padding:16px 20px;margin-bottom:8px}summary,button,select{cursor:pointer}button,textarea,select{padding:10px 12px;background:white;border:1px solid #cdcdcb;border-radius:8px;font:inherit;color:inherit}textarea,select{display:block;width:100%;margin-top:4px}label{display:block;margin-top:8px}button[aria-pressed=true]{background:#333;color:white}.hot{background:#c2490a;color:white;border-color:#c2490a}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:18px 0}b,#notice{color:#aa4009}#notice:not(:empty){position:sticky;top:0;background:#fff2e3;padding:8px}.scores label{flex:1}section{margin-top:32px}footer{justify-content:space-between}footer label{max-width:100%}p{overflow-wrap:anywhere}summary:focus-visible,button:focus-visible{outline:3px solid #e37532}@media(max-width:700px){.grid{grid-template-columns:minmax(0,1fr)}body{padding:12px}nav button{font-size:14px;padding:8px}nav{gap:5px}}
</style><header><h1>FormLab · 20 案文字盲评</h1><small id="status">独立保存到此浏览器</small><button id="export">导出 JSON</button></header><details><summary>五题共用的产品条件</summary><p id="brief"></p></details><div id="notice" role="alert"></div><main id="main"></main>
<script>(${client.toString()})(${JSON.stringify(build()).replaceAll('<','\\u003c')},(${api.toString()})())</script></html>`;
}
module.exports={build,page,...api()};
