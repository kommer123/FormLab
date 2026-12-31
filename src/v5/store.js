'use strict';
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs'), path=require('node:path'),{randomUUID}=require('node:crypto');
const {project,prior,layers}=require('../v4/core'), j=require('../v41/journal');
const {normalize,impact,valid,obj}=require('./review'),{fit}=require('../v41/learning');
const {plan,summary}=require('./plan'),legacy=require('./legacy');
const {imageType}=require('./media');
const stamp=()=>new Date().toISOString(), json=JSON.stringify;
const defaultDB=path.resolve(__dirname,'../../private/v5/formlab.sqlite');
const sourceRows=j.collect(j.fresh()).rounds;
const cardKeys=['id','title','idea','pose','mass','proportion','section','surface','detail','tradeoff','test','prompt','why','image','goal','zones','family'];
const trimCard=c=>Object.fromEntries(cardKeys.filter(k=>c[k]!=null).map(k=>[k,c[k]]));
function open(filename=process.env.FORMLAB_DB||defaultDB){
 const inMemory=filename===':memory:';
 if(!inMemory)fs.mkdirSync(path.dirname(filename),{recursive:true,mode:0o700});
 const db=new DatabaseSync(filename,{enableDoubleQuotedStringLiterals:false});
 if(!inMemory)fs.chmodSync(filename,0o600);
 const q=s=>db.prepare(s);
 db.exec(`PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA secure_delete=ON;
 CREATE TABLE IF NOT EXISTS settings(project TEXT PRIMARY KEY,rev INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS batches(id TEXT PRIMARY KEY,created TEXT NOT NULL,data TEXT NOT NULL,requestId TEXT UNIQUE);
 CREATE TABLE IF NOT EXISTS votes(seq INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT UNIQUE NOT NULL,created TEXT NOT NULL,payload TEXT NOT NULL,source TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS withdrawn(id TEXT PRIMARY KEY);
 CREATE TABLE IF NOT EXISTS media(id TEXT NOT NULL REFERENCES batches(id),card TEXT NOT NULL,content BLOB NOT NULL,PRIMARY KEY(id,card));`);
 // Check the optimistic version while holding the write lock, after the
 // request body has arrived. Other local processes share the same database.
 const tx=(fn,revision)=>{
  db.exec('BEGIN IMMEDIATE');
  try{
   if(revision!==undefined)valid(String(version())===revision,'工作台记忆已变动，请刷新后重试',409);
   const out=fn();db.exec('COMMIT');return out;
  }catch(e){db.exec('ROLLBACK');throw e}
 };
 const version=()=>q('SELECT rev FROM settings').get().rev;
 const bump=()=>q('UPDATE settings SET rev=rev+1').run();
 const putJob=b=>q('INSERT INTO batches VALUES(?,?,?,?)').run(b.id,b.createdAt,json(b),b.requestId||null);
 const putVote=(v,source)=>q('INSERT INTO votes(id,created,payload,source) VALUES(?,?,?,?)').run(v.id,stamp(),json(v),source);
 const vote=id=>q('SELECT * FROM votes WHERE id=?').get(id);
 const hasJob=id=>q('SELECT 1 FROM batches WHERE id=?').get(id);
 const lookup=id=>{
  const row=q('SELECT data FROM batches WHERE id=?').get(id);
  valid(row,'找不到此轮设计',404);
  return JSON.parse(row.data);
 };
 try{tx(()=>{
  q('INSERT INTO settings SELECT ?,0 WHERE NOT EXISTS(SELECT 1 FROM settings)').run(project.id);
  valid(q('SELECT project FROM settings').get().project===project.id,'这个数据库属于其他结构项目');
 })}catch(e){db.close();throw e}
 function history(){
  const h=new Map(sourceRows.map(r=>[r.id,r]));
  for(const v of q('SELECT payload FROM votes ORDER BY seq').all()){
   const {review,...row}=JSON.parse(v.payload);
   h.set(row.id,row);
  }
  return [...h.values()];
 }
 function memory(){
  const rounds=history(),s=summary(rounds);
  const notes=rounds.flatMap(r=>r.transfers.map(m=>({...m,source:r.source}))).reverse();
  return {...s,notes,version:version(),earlyRatings:prior.seeds.length,earlyNotes:prior.marks.length,
   early:prior.marks.map(x=>({text:x.text,round:x.round})),legacyKeys:legacy.keys};
 }
 const url=(id,card)=>'/api/v5/rounds/'+id+'/image/'+card;
 function get(id,full=false){
  const b=lookup(id),v=vote(id),media=new Set(q('SELECT card FROM media WHERE id=?').all(id).map(r=>r.card));
  const cards=b.cards.map(c=>({...full?c:trimCard(c),...(media.has(c.id)?{image:url(id,c.id)}:{})}));
  return {...(full?b:{}),id,brief:b.brief,createdAt:b.createdAt,primary:b.primary,secondary:b.secondary,
   keep:b.keep,cards,legacy:!!b.legacy,images:!!b.images,version:b.version,warnings:b.warnings||[],goalReason:b.goalReason,review:v?JSON.parse(v.payload).review||null:null,
   reviewPath:'/v5/#r/'+id};
 }
 function state(){
  const rounds=q(`SELECT b.id,b.created,json_extract(b.data,'$.brief') AS brief,
    json_array_length(b.data,'$.cards') AS count, EXISTS (SELECT 1 FROM votes v WHERE v.id=b.id) AS reviewed,
    json_extract(b.data,'$.legacy') AS legacy, json_extract(b.data,'$.cards[0].image') AS cover,
    (SELECT count(*) FROM media m WHERE m.id=b.id) AS images,
    (SELECT card FROM media m WHERE m.id=b.id ORDER BY rowid LIMIT 1) AS pic
    FROM batches b ORDER BY b.created DESC,b.rowid DESC`).all().map(r=>({
     id:r.id,brief:r.brief,createdAt:r.created,count:r.count,reviewed:!!r.reviewed,legacy:!!r.legacy,
     images:r.legacy&&r.cover?r.count:r.images,cover:r.cover||(r.pic?url(r.id,r.pic):null)}));
  return {project:{name:project.name,id:project.id,keep:project.keep,parts:project.parts},layers,rounds,memory:memory()};
 }
 function design(input,dry=false,revision){
  valid(obj(input)&&typeof input.brief==='string'&&!!input.brief.trim()&&input.brief.length<=800,'请用 1 至 800 字描述整机需求');
  const {brief,count,primary,secondary,limits,memory:use,images,requestId}=input;
  valid(requestId===undefined||typeof requestId==='string'&&/^[\w-]{6,80}$/.test(requestId),'请求编号无效');
  return tx(()=>{
   if(requestId&&!dry){
    const old=q('SELECT id FROM batches WHERE requestId=?').get(requestId);
    if(old){const a=lookup(old.id);valid(a.input===json([brief,count,primary,secondary,limits,use,images]),'该请求编号用于另一任务',409);return get(old.id,true)}
   }
   const previous=use===false?[]:q("SELECT data FROM batches WHERE coalesce(json_extract(data,'$.legacy'),0)=0 ORDER BY created DESC,rowid DESC LIMIT 10").all().map(row=>JSON.parse(row.data));
   const args=Object.fromEntries(Object.entries({brief,count,primary,secondary,limits,memory:use,images}).filter(([,v])=>v!==undefined));
   const b=plan(args,use===false?[]:history(),previous);
   valid(b.cards.length>0,'没有符合全部限制的形态，请核对可用余量');
   b.version=version();b.limits=limits||{};b.createdAt=stamp();
   if(dry)return b;
   b.id='f5-'+randomUUID(); b.requestId=requestId;b.input=json([brief,count,primary,secondary,limits,use,images]);putJob(b);
   return get(b.id,true);
  },revision);
 }
 function submit(id,body,revision){
  return tx(()=>{
   const batch=lookup(id),v=vote(id);
   const row=normalize(batch,body);
   if(v){
    valid(json(JSON.parse(v.payload).review)===json(row.review),'本轮已有评审，请先查看记录或撤回',409);
    return {memory:memory(),impact:'本次提交已经保存，不重复计入。',duplicate:true};
   }
   const before=history();
   putVote(row,'v5'); bump();
   const result=impact(before,history(),batch);
   return {memory:memory(),impact:'已记录 '+row.rows.length+' 款评分和 '+row.transfers.length+' 条授权意见。'+result.text,changes:result.changes};
  },revision);
 }
 function withdraw(id,revision){
  return tx(()=>{
   const v=vote(id);
   valid(v,'没有可撤回的评审',404);
   q('DELETE FROM votes WHERE id=?').run(id);
   q('INSERT OR IGNORE INTO withdrawn VALUES(?)').run(id);
   // Preserve the historical design, remove quoted evidence from derived material.
   for(const row of q("SELECT id,data FROM batches WHERE instr(data,?)>0").all(id)){
    const b=JSON.parse(row.data);
    if(!b.summary?.sources.some(s=>s.id===id))continue;
    for(const c of b.cards){
     if(c.evidence?.notes?.some(n=>n.round===id)){
      c.prompt=c.prompt.split('\n').filter(t=>!c.evidence.notes.some(n=>n.round===id&&t.includes(JSON.stringify(n.text.replace(/\s+/g,' ').trim())))).join('\n');
      // A user-authored translation may have diverged from the original quote.
      c.prompt=c.prompt.replace(/同类造型同部位的授权意见[^]*?\n取舍　/,'相关点评已撤回，请重新推导以取得新任务书。\n取舍　');
     }
     for(const k of ['notes','reviews'])if(c.evidence?.[k])c.evidence[k]=c.evidence[k].filter(n=>n.round!==id);
     if(c.personal?.evidence)c.personal.evidence=c.personal.evidence.filter(n=>n.round!==id);
     if(c.notes)c.notes=c.notes.filter(n=>n.round!==id);
    }
    b.summary.sources=b.summary.sources.filter(s=>s.id!==id);
    b.warnings.push('部分历史评价已撤回。这里保留当时的造型，下一轮会按现有记忆重算。');
    q('UPDATE batches SET data=? WHERE id=?').run(json(b),b.id);
   }
   bump();
   return {memory:memory(),impact:'已撤回。下一轮会重新计算偏好，旧浏览器中的同批数据不会再次自动导入。'};
  },revision);
 }
 function migrate(entries,revision){
  valid(Array.isArray(entries)&&entries.length<=legacy.keys.length,'请按历史来源分别提交');
  return tx(()=>{
   const before=history(),inserted=[],skipped=[];
   let skippedDraft=false;
   for(const {key,packet} of entries){
    valid(legacy.keys.includes(key),'未知旧版本');
    valid(key===legacy.keyFor(packet),'评审类型与来源不符');
    const loaded=legacy.importLegacy(packet);
    skippedDraft ||= loaded.skippedDraft;
    for(const [i,r] of loaded.votes.entries()){
     valid(!r.id.startsWith('f5-'),'旧档案不能覆盖 5.0 批次');
     if(vote(r.id)||q('SELECT id FROM withdrawn WHERE id=?').get(r.id)){skipped.push(r.id);continue}
     fit(r.rows);
     if(!hasJob(r.id))putJob(loaded.batches[i]);
     putVote(r,'legacy');inserted.push(r.id);
    }
   }
   if(inserted.length)bump();
   const result=inserted.length?impact(before,history(),{}):null;
   return {inserted,skipped,skippedDraft,memory:memory(),changes:result?.changes||[],
    impact:result?'已导入 '+inserted.length+' 批评审。'+result.text:'没有新增的已提交评价。'};
  },revision);
 }
 // Uploaded bytes only. No browser-supplied paths or external fetches.
 function attach(id,card,bytes,revision){
  valid(Buffer.isBuffer(bytes)&&bytes.length<32*1024*1024&&imageType(bytes),'请使用小于 32 MiB 的 PNG、JPEG 或 WebP 原图');
  return tx(()=>{
   const b=lookup(id);
   valid(!b.legacy&&b.cards.some(c=>c.id===card),'不能修改历史方案或不存在的卡片');
   valid(!vote(id),'已提交的批次不能更换图片',409);
   const existing=image(id,card);
   valid(!existing||Buffer.compare(bytes,existing)===0,'已有原图，请另建一轮保留原方案',409);
   if(!existing)q('INSERT INTO media VALUES(?,?,?)').run(id,card,bytes);
   return {id,card,src:url(id,card),reviewPath:'/v5/#r/'+id};
  },revision);
 }
 function compose(id,changes){
  return tx(()=>{
   const b=lookup(id);
   valid(!b.legacy&&!vote(id)&&!q('SELECT 1 FROM media WHERE id=?').get(id),'只能深化尚未配图、未提交的新批次',409);
   valid(Array.isArray(changes)&&changes.length===b.cards.length&&changes.every(c=>obj(c))&&new Set(changes.map(c=>c.id)).size===changes.length,'请按方案编号提交一组完整的造型说明');
   const fields={title:'名称',idea:'主张',pose:'姿态',mass:'体块',proportion:'比例',surface:'曲面',detail:'细节',tradeoff:'取舍',test:'验证'};
   for(const c of b.cards){
    const edit=changes.find(x=>x.id===c.id);
    valid(edit&&Object.keys(edit).every(k=>k==='id'||Object.hasOwn(fields,k))&&edit.title&&edit.idea,'只接受设计文字。保留结构、标签、截面和历史证据');
    const lines=[];
    for(const [k,v] of Object.entries(edit)){
     if(k==='id')continue;
     valid(typeof v==='string'&&v.trim()&&v.length<=(k==='title'?48:320),'请缩短设计说明');
     c[k]=v.trim();lines.push(fields[k]+'　'+JSON.stringify(c[k]));
    }
    c.prompt=c.prompt.split('\n【本轮深化】')[0]+'\n【本轮深化】保留以上项目约束和截面试值，以以下经过深化的设计描述为准。\n'+lines.join('\n');
   }
   q('UPDATE batches SET data=? WHERE id=?').run(json(b),id);
   return get(id,true);
  });
 }
 function image(id,card){return q('SELECT content FROM media WHERE id=? AND card=?').get(id,card)?.content}
 function backup(file){valid(!fs.existsSync(file),'备份不能覆盖已有文件');db.prepare('VACUUM INTO ?').run(file);fs.chmodSync(file,0o600)}
 return {state,get,memory,submit,withdraw,migrate,attach,compose,image,version,design,history,backup,close:()=>db.close()};
}
module.exports={open,defaultDB};
