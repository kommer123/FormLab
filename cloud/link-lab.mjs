// Build the private lab from the published 4.1 edition. The generated document
// runs independently of the local checkout. Only 5.0 supplies training records.

import {Script} from 'node:vm';
export function linkLab(html){
function patch(a,b,code){
 const i=html.indexOf(a),end=b?html.indexOf(b,i):i+a.length;
 if(i<0||end<i||html.indexOf(a,i+1)>=0)throw Error('Unexpected lab version: '+a);
 html=html.slice(0,i)+code+html.slice(end);
}
function body(fn){
 const text=String(fn);
 return text.slice(text.indexOf('{')+1,-1);
}
patch("book:'formlab.4.1.'",null,"book:'formlab.hosted.4.1.'");
patch('function collect(book,live={})','function inspect(book,live={})',body(function(){
 function collect(book,live={}){
  const map=new Map((live.rounds||[]).map(r=>[r.id,r]));
  const rounds=[...map.values()],initial=map.get(seed.definition?.batch.id);
  const forecasts=rounds.filter(r=>r.forecast).map(r=>({id:r.id,...r.forecast}));
  return {rounds,initial,warnings:[],forecasts};
 }
}));
patch('function loadOld(){','try{latest=localStorage.getItem(j.keys.book)}','');
patch('\nloadOld();\n',null,'\n');
patch(' const backup={...book,imports:{...book.imports}};', ' const data=broken?',body(function(){
 const backup={...book,imports:{},history:book.history.filter(it=>live.rounds?.some(r=>r.id===it.id))};
}));
patch(' if(action===\'import\')return $(\'#import\').click();',null," if(action==='import')return location.assign('/#v41');");
patch(" if(action==='commit'){"," if(action==='prev')", " if(action==='commit')return submitReview();\n");
patch('相同批次只计一次，优先采用同浏览器的正式记录。',null,'使用 5.0 已提交的档案。撤回后从学习记录中移除，同一批次只计一次。');
patch('提交后立即重算。历史记录保存在本浏览器。跨设备请导出档案。',null,'提交后同步到私人工作台，立即重算。未提交的草稿仅保存在此浏览器。');
patch('提交后本轮评分锁定，下一轮自动采用新的判断。整案感受和未授权的点评只保留在你的档案中。',null,'提交后本轮记录会同步到 5.0 私人档案。整案感受和未勾选的局部意见仅供回看，不参与学习。');
patch(' <footer><span>记录保存在本浏览器',' if(t===\'review\'&&book.draft)duel();',
 ' <footer><span>草稿与本机导出档案可能含私人点评</span><a href="/#v41">4.1 历史图评</a><a href="/legacy/whole.html">4.0 工作台</a><a href="/">返回 5.0 工作台</a></footer>`;\n');
patch('</style></head><body><div id="app">',null,`
#shared{display:flex;align-items:center;gap:8px 18px;padding:9px max(16px,calc((100% - 1140px)/2));background:#e0eee8;color:#1f534a;font-size:13px;line-height:1.6;flex-wrap:wrap}
#shared a{color:inherit;font-weight:650}#shared button{padding:4px 12px;min-height:26px;font-size:13px;color:#184c41}
#shared #sync{margin-left:auto}#shared #sync.failed{color:#a4431f;font-weight:650}
@media (max-width:740px){#shared{gap:6px 12px}#shared #sync{margin-left:0;flex:1 1 64%}}
</style></head><body><div id="shared"><a href="/">← 返回 5.0 工作台</a><a href="/#v41">4.1 方案库</a><a href="/#memory">设计记忆</a><span id="sync" role="status">正在读取工作台记忆…</span><button id="reload" type="button">刷新记忆</button></div><div id="app">`);
patch('<input type="file" id="import" accept=".json" hidden>',null,'');
html=html.replaceAll("btn('export','导出档案')","btn('export','导出本机档案')").replaceAll("btn('import','导入档案')","btn('import','到工作台导入')").replaceAll("btn('import','导入')","btn('import','到工作台导入')");
patch("$('#import').onchange=async e=>{",'}},memo={};',body(function(){
 let busy=false;
 function status(text,bad=false){
  $('#sync').textContent=text;$('#sync').className=bad?'failed':'';
 }
 function lock(value){
  busy=value;$('#reload').disabled=value;$('#app').inert=value;
 }
 async function api(path,init){
  const res=await fetch('/api/v5/'+path,{cache:'no-store',credentials:'same-origin',
   signal:globalThis.AbortSignal?.timeout?.(30000),...init});
  const data=await res.json().catch(()=>null);
  if(!res.ok||!data)throw Error(res.status===409?'工作台记忆已变动，请刷新记忆后再提交。':
   data?.error||'工作台暂不可用。请检查登录状态后刷新记忆。');
  return data;
 }
 async function sync(packet=null){
  if(busy)return;
  lock(true);
  status(packet?'正在提交并重新推导…':'正在读取工作台记忆…');
  let result=null;
  try{
   if(packet){
    result=await api('import',{method:'POST',headers:{'Content-Type':'application/json',
     'X-FormLab-CSRF':live.csrf,'X-FormLab-Revision':String(live.version)},
     body:JSON.stringify({packet,lab:true})});
   }
   const fresh=await api('history');
   if(typeof fresh.csrf!=='string'||!fresh.csrf||!Number.isSafeInteger(fresh.version)||!Array.isArray(fresh.rounds))throw Error('工作台记忆格式有误。');
   live=fresh;
   const saved=book.draft&&live.rounds.find(r=>r.id===book.draft.id);
   if(packet&&!saved)throw Error('尚未在工作台找到本轮记录，请刷新记忆核对。');
   if(saved){
    // Recover if the response was lost after a successful write. Never submit
    // an id twice or collapse a draft with different ratings into an old vote.
    const committed=j.commit(book),item=committed.history.at(-1);
    const {round}=j.replay(item,true);
    const matches=round.rows.length===saved.rows.length&&round.rows.every(r=>{
     const x=saved.rows.find(v=>r.id===v.id);
     return x&&['form','concept','first','star','wins','losses'].every(k=>r[k]===x[k]);
    })&&JSON.stringify(round.transfers)===JSON.stringify(saved.transfers);
    if(!matches)throw Error('相同编号的已提交记录和本机草稿不同，请先导出本机档案。');
    book=committed;focus='';pair=[];rindex=0;save();
   }
   update();render();
   if(saved){
    changePage('proof');
    say((typeof result?.impact==='string'?result.impact:'已提交到 5.0。')+(book.opts.memory?'':' 本页偏好已暂停。'));
   }
   const count=info.rounds.reduce((n,r)=>n+r.rows.length,0);
   const msg=saved&&result?.memory?.version===live.version?' · 已提交本轮':'';
   status('已同步 5.0 设计记忆 · '+count+' 份评分 · 版本 '+live.version+msg);
  }catch(err){
   if(!info&&Array.isArray(live.rounds)){update();render()}
   const msg=(result?'已收到提交回执。':'')+(book.draft?'草稿仍保留。':'')+
    (err.name==='TimeoutError'?'请求超时，请刷新记忆确认。':err.message);
   status(msg,true);
   say(msg);
  }finally{lock(false)}
 }
 function submitReview(){
  if(busy)return;
  const committed=j.commit(book);
  const packet={...committed,draft:null,history:committed.history.slice(-1),imports:{}};
  return sync(packet);
 }
 $('#reload').addEventListener('click',()=>sync());
 window.addEventListener('hashchange',()=>{if(info){render();window.scrollTo(0,0)}});
 window.addEventListener('storage',e=>{
  if(e.key===j.keys.book||e.key===null){stale=true;if(info)render()}
 });
 window.addEventListener('pageshow',e=>{if(e.persisted)sync()});
 sync();
}));
new Script(html.split('<script>')[1].split('</script>')[0]);
return html;
}
