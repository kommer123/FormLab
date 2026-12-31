'use strict';
const fs = require('node:fs');

// Private, offline debrief. Keep this entire file (including the key) out of the
// reviewer bundle. The import gate prevents accidental reveals, not source inspection.
module.exports = function debrief(pack,key,cards) {
  const minimal = cards.map(c => ({
    id:c.id, ...Object.fromEntries(Object.keys(require('./review').fields).map(k=>[k,c[k]])),
    trace:{family:c.trace.family,zones:c.trace.zones}
  }));
  const mapped = pack.cards.map(c=>key[c.id]);
  if (new Set(mapped).size!==cards.length || mapped.length!==cards.length ||
      !cards.every(c=>mapped.includes(c.id))) throw Error('复盘编号不匹配');
  const js = name => '(function(){const module={exports:{}};\n'+
     fs.readFileSync(require.resolve(name),'utf8')+'\nreturn module.exports;})()';
  const data = JSON.stringify([pack,key,minimal]).replace(/</g,'\\u003c');
  const script = ('('+run.toString()+')('+js('./review')+','+js('./memory')+','+js('./next')+',...'+data+');')
    .replace(/<\/script/gi,'<\\/script');
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>FormLab · 盲评复盘</title><style>
*{box-sizing:border-box}body{margin:0;background:#f5f5f0;color:#12372f;font:15px/1.65 system-ui,"PingFang SC","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}
main{width:min(1100px,93%);margin:auto;padding:30px 0 64px}header,.bar{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}header{padding-bottom:20px;border-bottom:1px solid #c7d2c8}
b{font-weight:650}header b{font-size:21px;letter-spacing:-.6px}header b:before{content:"";display:inline-block;width:14px;height:14px;background:#eb632c;margin-right:9px;border-radius:2px}
small,.muted{font-size:13px;color:#516962}h1,h2,p{margin:0}h1{font-size:clamp(29px,4vw,46px);letter-spacing:-.04em;line-height:1.25;margin:12px 0 20px}
h2{font-size:21px}button,select{font:inherit;color:inherit;border-radius:9px;padding:9px 15px;border:1px solid #bbc7bd;cursor:pointer;background:white}button:hover{border-color:#12372f}
button:focus-visible,summary:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid #eb632c;outline-offset:3px}
button.fill{background:#12372f;color:white;border:none}button.fill:hover{background:#25584c}
#intro{max-width:710px;margin:10vh auto 0;padding:clamp(24px,5vw,56px);background:#fff;border-radius:20px;border:1px solid #dde4dc}
#intro p{margin-bottom:28px}#intro small{display:block;margin-top:12px}#error{margin-top:18px;color:#a13615}
section{margin-top:34px}.box,.panel,details{border:1px solid #dbe1da;background:white;border-radius:15px;overflow:hidden}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:14px}.panel{padding:19px 23px}.panel b{display:block;font-size:23px;margin-bottom:6px}
.panel.winner{background:#12372f;color:#fff}.winner small{color:#d7e7dc}
.box{overflow-x:auto;margin:13px 0}table{border-collapse:collapse;width:100%;white-space:nowrap;text-align:left}th,td{padding:12px 18px;border-bottom:1px solid #e6ece6}tr:last-child td{border-bottom:0}
th{font-size:13px;background:#e9ede7}td small{display:inline-block;margin-left:9px}.scale{height:4px;background:#f0f2ef;border-radius:4px;margin-top:7px}.scale i{display:block;background:#39765f;height:100%;border-radius:4px}
details{margin-top:10px}summary{cursor:pointer;padding:16px 18px}summary:hover{background:#f2f6f0}summary strong{display:inline-block;background:#e3eee6;border-radius:6px;padding:1px 7px;margin:0 5px}summary p{margin:7px 0 0 19px}
article{padding:0 22px 18px;overflow-wrap:anywhere}article p{white-space:pre-wrap;margin-top:8px}article p b{margin-right:10px}article .note{border-left:3px solid #eb632c;padding:7px 12px;background:#fcf4ed;margin-bottom:10px}
.badge{color:#ac3c0c;font-weight:600;margin-left:8px}#cards{margin-top:10px}footer{margin:32px 0 12px;padding-top:20px;border-top:1px solid #cad4c9}
@media(max-width:650px){.grid{grid-template-columns:1fr}th,td{padding:10px 11px}td small{display:block;margin:0}.panel{padding:15px}.bar{gap:9px}summary p{margin-left:0}article{padding:0 15px 16px}}
@media print{button,select,#filters{display:none}body{background:white}.box,details{break-inside:avoid}}
</style></head><body><main>
<header><b>FormLab</b><span class="muted">工业设计　/　盲评复盘</span></header>
<div id="intro"><span class="muted">评审完成后使用</span><h1>查看两版的评审结果</h1>
<p>请先在盲评页完成整轮评价、锁定并导出 JSON。导入后将显示各方案的版本来源、分项得分和局部反馈。</p>
<button class="fill" id="open">选择已锁定的评价记录</button>
<button id="current" hidden>读取此浏览器已锁定的记录</button><small>仅在当前页面读取，不上传文件。关闭页面后可再次导入。</small></div>
<input id="file" hidden type="file" accept=".json,application/json"><p id="error" role="alert"></p>
<div id="result" hidden></div></main><script>${script}</script></body></html>`;
};

function run(R,M,nextTasks,pack,key,cards) {
  const $=id=>document.getElementById(id);
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const ver=id=>key[id][0]==='B'?'3.1':'3.2';
  const label=id=>'#'+esc(id)+' · '+ver(id);
  const show=r=>{
    const mapped=R.decode(pack,key,r);
    const summary=R.report(pack,key,r);
    const m=M.learn(cards,[mapped]);
    render(r,summary,{...m,tasks:nextTasks(cards,mapped,m)});
  };
  try {
    const local=JSON.parse(localStorage.getItem('formlab-review-'+pack.id));
    if(local?.r?.done){
      const r=R.check(pack,local.r);
      $('current').hidden=false;
      $('current').onclick=()=>show(r);
    }
  }catch{}
  $('open').onclick=()=>$('file').click();
  $('file').onchange=async()=>{
    const f=$('file').files[0];
    if(!f)return;
    $('file').value='';
    $('error').textContent='';
    try {
      if(f.size>8*1024*1024)throw Error('记录过大，请使用盲评页导出的 JSON');
      const r=R.check(pack,JSON.parse((await f.text()).replace(/^\uFEFF/,'')));
      show(r);
    } catch(e) {
      $('result').hidden=true;
      $('intro').hidden=false;
      $('error').textContent=e instanceof SyntaxError?'文件无法解析，请重新选择导出的 JSON。':e.message;
    }
  };

  function render(r,summary,memory){
    const {stats,pairs:p}=summary;
    const axes=Object.entries(R.axes);
    const ids=pack.cards.map(c=>c.id);
    const winner=r.winner==='none'?'整轮无首选':label(r.winner);
    const shortlist=ids.filter(id=>r.ratings[id].star);
    function cell(bin) {
      if(!bin.n)return '<td class="muted">未评分</td>';
      return '<td><b>'+bin.mean.toFixed(2)+'</b><small>'+bin.high+' / '+bin.n+' 高分</small><div class="scale"><i style="width:'+bin.mean*20+'%"></i></div></td>';
    }
    function pairDetails(q){
      const e=['left','right'].includes(q.choice)?'选择 #'+esc(q[q.choice]):R.choices[q.choice];
      return '<p><b>'+label(q.left)+'　与　'+label(q.right)+'</b>'+e+(q.note?'　'+esc(q.note):'')+'</p>';
    }
    $('result').innerHTML=`
    <section><div class="bar"><h1 tabindex="-1" id="title">评审复盘</h1><button id="reset">重新导入</button></div>
    <div class="grid"><div class="panel winner"><small>最想深化</small><b>${winner}</b>共 ${ids.length} 款　·　已锁定</div>
    <div class="panel"><small>标记候选　·　${shortlist.length} 款</small><b>3.1　${stats['3.1'].shortlist} 款　 /　 3.2　${stats['3.2'].shortlist} 款</b>
    ${shortlist.map(id=>'#'+esc(id)).join('　')||'本轮未标记候选'}</div></div></section>
    <section><h2>分项表现</h2><div class="box"><table><thead><tr><th>维度</th><th>FormLab 3.1</th><th>FormLab 3.2</th></tr></thead>
    <tbody>${axes.map(([k,n])=>'<tr><td>'+n+'</td>'+cell(stats['3.1'].bins[k])+cell(stats['3.2'].bins[k])+'</tr>').join('')}</tbody></table></div>
    <p class="muted">各项展示 5 分制均值，高分为 4 或 5 分。分母只计实际评分。此结果描述你对本轮文字方案的判断，不能据此断定模型普遍优劣或实物效果。</p></section>
    <section><h2>成对比较</h2><div class="panel" style="margin-top:12px">跨版本选择　3.1 获选 ${p['3.1']} 次　 ·　3.2 获选 ${p['3.2']} 次
    <p class="muted">相当 ${p.tie}　 都不选 ${p.neither}　 信息不足 ${p.unsure}　 同版本比较另计 ${p.within} 次</p></div>
    ${r.pairs.length?'<details><summary>查看全部 '+r.pairs.length+' 对记录</summary><article>'+r.pairs.map(pairDetails).join('')+'</article></details>':''}</section>
    <section><div class="bar"><h2>逐案回看</h2><div id="filters" class="bar"><label><input type="checkbox" id="stars"> 仅候选</label>
    <select id="order" aria-label="方案排序方式"><option value="">按盲评编号</option><option value="version">按来源版本</option>
    ${axes.map(([k,v])=>'<option value="'+k+'">'+v+'从高到低</option>').join('')}</select></div></div>
    <div id="cards"></div></section>
    <section><h2>下一轮如何处理</h2>
    <p class="muted">依据概念与造型的分项评分建议下一步。仅勾选的局部意见会进入迁移清单，整轮无首选不会转为逐项否决。</p>
    <div class="panel" style="margin-top:12px">${[...new Set(memory.tasks.map(x=>x.route))].map(k=>'<p><b style="font-size:16px">'+esc(k)+'</b>'+memory.tasks.filter(t=>t.route===k).map(t=>'#'+ids.find(id=>key[id]===t.id)).join('　')+'</p>').join('')}</div></section>
    <footer><div class="bar"><b>明确允许迁移的局部意见　${memory.transfers.length} 条</b><button class="fill" id="save">导出学习记录</button></div>
    <p class="muted">学习记录包含已揭盲的方案编号、分层统计及允许迁移的意见，仅供后续设计使用。请另行保留完整的盲评 JSON。</p></footer>`;
    function row(c) {
      const id=c.id,v=r.ratings[id];
      const badges=(id===r.winner?' 首选':'')+(v.star?' 候选':'');
      const scores=axes.map(([k,n])=>n+' '+(v[k]??'—')).join('　');
      const lines=Object.entries(R.fields).map(([k,n])=>{
        const m=v.local[k];
        return '<p><b>'+n+'</b>'+esc(c[k])+'</p>'+(m?'<p class="note"><b>'+R.intents[m.intent]+(m.transfer&&m.text.trim()?' · 可迁移':' · 仅记录')+'</b>'+esc(m.text)+'</p>':'');
      }).join('');
      return '<details><summary><b>'+label(id)+'</b>　<strong>概念 '+v.concept+'</strong><strong>造型 '+v.form+'</strong><span class="badge">'+badges+'</span><p>'+esc(c.claim)+'</p></summary><article><p class="muted">'+scores+'</p>'+(v.notes?'<p class="note"><b>总评</b>'+esc(v.notes)+'</p>':'')+lines+'</article></details>';
    }
    function draw(){
      const k=$('order').value;
      const value=id=>k==='version'?Number(ver(id)):r.ratings[id][k]||0;
      const shown=pack.cards.filter(c=>!$('stars').checked||r.ratings[c.id].star);
      if(k)shown.sort((a,b)=>value(b.id)-value(a.id));
      $('cards').innerHTML=shown.map(row).join('')||'<p class="muted">没有标记候选。</p>';
    }
    $('stars').onchange=$('order').onchange=draw;
    $('reset').onclick=()=>location.reload();
    $('save').onclick=()=>{
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([JSON.stringify({schema:'formlab.memory.32',id:pack.id,...memory},null,2)],{type:'application/json'}));
      a.download='FormLab_32_memory.json';
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
    };
    draw();
    $('intro').hidden=true;
    $('result').hidden=false;
    $('title').focus({preventScroll:true});
    window.scrollTo(0,0);
  }
}
