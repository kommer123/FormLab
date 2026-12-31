'use strict';
(() => {
 function ask(n){
  return new Promise(resolve=>{
   const d=document.createElement('dialog'),title=document.createElement('h2'),explain=document.createElement('p'),ok=document.createElement('button'),back=document.createElement('button');
   title.textContent='发现旧版已提交的评价';
   explain.textContent='此浏览器有 '+n+' 份旧版档案可检查。是否将完整档案发送到当前本地服务核对？档案可能包含草稿和私人点评。仅已提交的评分、比较结果和获准沿用的局部点评会参与后续推导。原档案保留。';
   ok.textContent='迁移已提交的评价';ok.className='primary';back.textContent='暂不迁移';
   d.append(title,explain,back,document.createTextNode(' '),ok);document.body.append(d);
   d.style.maxWidth='min(92vw,520px)';
   back.onclick=()=>d.close('skip');ok.onclick=()=>d.close('allow');
   d.addEventListener('close',()=>{d.remove();resolve(d.returnValue==='allow')},{once:true});d.showModal();
  });
 }
 const submitted=p=>p?.review?.phase===3||p?.history?.some?.(v=>v.review?.phase===3)||p?.imports?.named?.review?.phase===3||p?.imports?.work?.history?.some?.(v=>v.review?.phase===3);
 window.formlabSync=async function(force=false){
  const res=await fetch('/api/v5/state',{cache:'no-store'});
  if(!res.ok)return '旧记录检查暂时不可用。';
  const state=await res.json(), items=[];let broken=0;
  for(const key of state.keys||[]){
   try{
    const value=localStorage.getItem(key);
    if(!value)continue;
    const packet=JSON.parse(value);
    if(!submitted(packet))continue;
    const token='fl5.checked.'+key;
    const hash=crypto.subtle?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))).join('.'):'';
    if(force||!hash||localStorage.getItem(token)!==hash)items.push({key,packet,token,hash});
   }catch{broken++}
  }
  if(!items.length)return broken?'有旧档案无法读取，请保留原始文件。':force?'此浏览器中没有找到可迁移的已提交档案。':'';
  if(!await ask(items.length)){
   for(const a of items)try{localStorage.setItem(a.token,a.hash)}catch{}
   return '尚未迁移旧记录。可在「设计记忆」中重新检查。';
  }
  let count=0;const errors=[];
  // Actual first-hand records first. A bad old file cannot block other valid rounds.
  for(const a of items.reverse())try{
   const r=await fetch('/api/v5/migrate',{method:'POST',headers:{'Content-Type':'application/json','X-FormLab-CSRF':state.csrf,'X-FormLab-Revision':String(state.memory.version)},
     body:JSON.stringify({entries:[{key:a.key,packet:a.packet}]})});
   const result=await r.json();if(!r.ok)throw Error(result.error||'未能迁移');
   count+=result.inserted.length;state.memory=result.memory;
   try{localStorage.setItem(a.token,a.hash)}catch{}
  }catch(e){errors.push(e.message)}
  return '已新接入 '+count+' 轮。相同批次不会重复计分。'+(broken||errors.length?'部分档案未读入，请保留原始文件。'+errors.join(' '):'');
 };
})();
