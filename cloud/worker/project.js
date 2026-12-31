// One project per signed-in owner. Online revisions are immutable events.
// Batches retain their original geometry. Memory is re-derived for each request.
const fail=(condition,message='数据不完整',status=400)=>{if(!condition)throw Object.assign(new Error(message),{status})}
const now=()=>new Date().toISOString()
const isId=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,120}$/.test(x)
const reply=(value,status=200,other={})=>Response.json(value,{status,headers:{'cache-control':'no-store,private','x-content-type-options':'nosniff',...other}})
const json=JSON.stringify
const maxBody=5*1024*1024
const stale='这份项目已在另一页更新。请导出本页评价，刷新后再提交。'
async function input(req){
 fail(+req.headers.get('content-length')<=maxBody,'请使用 5 MB 以内的评价文件',413)
 fail(req.headers.get('content-type')?.split(';')[0]==='application/json','仅支持 JSON',415)
 const s=await req.text()
 fail(s.length<=maxBody,'档案太大，请分批导入',413)
 let v;try{v=JSON.parse(s)}catch{fail(false,'文件格式不对')}
 fail(v&&typeof v==='object'&&!Array.isArray(v));return v
}
function segments(text,size=440){
 const parts=[]
 for(let i=0;i<text.length;){
  let stop=Math.min(i+size,text.length)
  if(stop<text.length&&/[\uD800-\uDBFF]/.test(text[stop-1]))stop--
  parts.push(text.slice(i,stop));i=stop
 }
 return parts
}
const previousSql='SELECT COALESCE(MAX(seq),0) FROM fl_workspace WHERE owner_id=?1'
async function append(env,owner,db,event){
 const text=json(event)
 fail(new TextEncoder().encode(text).length<1550000,'本次写入过大，请分批提交。',413)
 const parts=segments(text)
 const result=await env.DB.prepare('INSERT INTO fl_workspace(owner_id, seq, part, parts, kind, payload, created_at) SELECT ?1,?2,key,?3,?4,value,?5 FROM json_each(?6) WHERE ('+previousSql+')=?7')
 .bind(owner,db.seq+1,parts.length,event.kind,now(),json(parts),db.seq).run()
 fail(result.meta.changes===parts.length,stale,409)
 db.seq++;apply(db,event)
}
function apply(db,event){
 if(event.impact)db.latest=event.impact
 if(event.sources)db.sources.push(...event.sources)
 for(const b of event.batches||[])db.batches.set(b.id,b)
 for(const v of event.votes||[]){db.votes.set(v.id,v);db.withdrawn.delete(v.id)}
 if(event.drop){db.votes.delete(event.drop);db.withdrawn.add(event.drop)}
 if(event.kind==='image')db.files.set(event.id+'/'+event.card,event.key)
 if(event.votes?.length||event.drop)db.version++
}
function find(db,id){
 const batch=db.batches.get(id);fail(batch,'找不到方案批次。',404);return batch
}
const history=db=>model.history([...db.votes.values()])
const memory=db=>({...model.memory([...db.votes.values()],db.version),latest:db.latest})
async function loadProject(env,owner){
 const base=new Map()
 const db={sources:[],version:0,seq:0,batches:base,votes:new Map(),files:new Map(),withdrawn:new Set()}
 const events=await env.DB.prepare('SELECT seq,part,parts,payload FROM fl_workspace WHERE owner_id=?1 ORDER BY seq,part').bind(owner).all()
 let combined='',nextPart=0
 for(const row of events.results){
  fail(row.seq===db.seq+1&&row.parts>row.part&&row.part===nextPart,'无法读取完整的项目版本。',503)
  combined+=row.payload;nextPart++
  if(row.part===row.parts-1){apply(db,JSON.parse(combined));db.seq++;combined='';nextPart=0}
 }
 fail(!combined,'正在载入完整的工作台。',503)
 return db
}
function picture(db,b,c){
 return db.files.has(b.id+'/'+c.id)?'/api/v5/rounds/'+b.id+'/image/'+c.id:null
}
function voteFor(db,b){return db.votes.get(b.id)??null}
function list(db){
 return [...db.batches.values()].sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).map(b=>{
  const pics=b.cards.map(c=>picture(db,b,c)).filter(Boolean)
  return {id:b.id,createdAt:b.createdAt,brief:b.brief,count:b.cards.length,reviewed:!!voteFor(db,b),legacy:!!b.legacy,images:pics.length,cover:pics[0]||null}
 })
}
function detail(db,b){
 const row=voteFor(db,b)
 const revoked=b.summary?.sources?.some(s=>db.withdrawn.has(s.id))
 const cards=b.cards.map(c=>{
  const card={}
  for(const k of ['id','title','idea','pose','mass','proportion','section','surface','detail','why','tradeoff','test','goal','family','zones','prompt','score','rank'])if(c[k]!=null)card[k]=c[k]
  if(revoked){delete card.prompt;delete card.why}
  card.image=picture(db,b,c)
  return card
 })
 return {id:b.id,brief:b.brief,cards,legacy:!!b.legacy,readOnly:false,keep:b.keep||model.project.keep,images:!!b.images,goalReason:b.goalReason,primary:b.primary,secondary:b.secondary,version:b.version||0,createdAt:b.createdAt,review:row?.review||null,warnings:[...(b.warnings||[]),...(revoked?['历史意见有撤回，请重新推导以获得最新任务书。']:[])],reviewPath:'/#r/'+b.id}
}
function make(db,x){
 const {brief,count,primary,secondary,limits,memory:remember,images}=x
 const past=[...db.batches.values()].filter(b=>!b.imported).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,10)
 const b=model.plan({brief,count,primary,secondary,limits,memory:remember,images},remember===false?[]:history(db),remember===false?[]:past)
 fail(b.cards.length,'没有符合要求的形态，请调整余量。')
 b.version=db.version;b.createdAt=now();b.id='f5-'+crypto.randomUUID()
 return b
}
async function commitVotes(env,owner,db,event){
 const before=history(db)
 const afterVotes=new Map(db.votes)
 if(event.drop)afterVotes.delete(event.drop)
 for(const v of event.votes||[])afterVotes.set(v.id,v)
 const after=model.history([...afterVotes.values()])
 const count=event.votes?.reduce((a,b)=>a+b.rows.length,0)||0
 const marks=event.votes?.reduce((a,b)=>a+b.transfers.length,0)||0
 const batch=db.batches.get(event.drop||event.votes?.[0]?.id)||{}
 const changes=model.impact(before,after,batch)
 const message=event.drop?'已撤回本轮评价。':'新增 '+count+' 款评分，允许沿用 '+marks+' 条局部意见。'
 event.impact={text:message+changes.text,changes:changes.changes}
 model.memory([...afterVotes.values()],db.version+1)
 await append(env,owner,db,event)
 return {memory:memory(db),impact:message+changes.text,changes:changes.changes}
}
function normalized(batch,review){
 return model.normalize(batch,review)
}
function prepareImport(db,packet){
 fail(packet&&typeof packet==='object','请输入工作台导出的 JSON 档案。')
 const restoring=packet.schema==='formlab.project.unified.5', replay=new Map()
 const batches=[],votes=[],sources=[],ids=new Set(),stored=new Set(db.batches.keys())
 const check=v=>{
  if(db.votes.has(v.id)||ids.has(v.id))return
  fail(stored.has(v.id),'缺少对应的原始批次。')
  ids.add(v.id);votes.push(v)
 }
 function one(p){
  if(p.schema==='formlab.review.offline.v5'){
   const b=find(db,p.id)
   fail(p.completed!==false&&(!p.projectId||p.projectId===model.project.id)&&(!p.order||json(p.order)===json(b.cards.map(c=>c.id))),'草稿未完成，或评审批次不匹配。')
   check(normalized(b,p.review));return
  }
  const imported=model.importLegacy(p)
  for(const b of imported.batches){
    fail(isId(b.id)&&!b.id.startsWith('f5-'),'旧批次编号不符。')
    if(!stored.has(b.id)){batches.push(b);stored.add(b.id)}
  }
  // The archive proves the original batch and forecast. Only the active
  // reviews list in a unified backup can grant a score or a transfer.
  for(const v of imported.votes){
   if(restoring)replay.set(v.id,v)
   else check(v)
  }
  if(imported.votes.length){
   const clean=structuredClone(p)
   if(clean.draft)clean.draft=null
   if(clean.imports?.work?.draft)clean.imports.work.draft=null
   sources.push(clean)
  }
 }
 if(restoring){
  fail(packet.projectId===model.project.id&&Array.isArray(packet.newRounds)&&Array.isArray(packet.reviews),'请使用本项目备份。')
  for(const b of packet.newRounds){
    fail(isId(b.id)&&b.id.startsWith('f5-')&&Array.isArray(b.cards)&&b.cards.length<=10&&b.cards.length>0&&typeof b.brief==='string'&&typeof b.createdAt==='string'&&b.projectId===model.project.id,'备份中存在错误的批次或项目。')
    if(stored.has(b.id))continue
    const trusted=new Map(model.derive({primary:b.primary,secondary:b.secondary},[]).ranked.map(c=>[c.id,c]))
    const cards=b.cards.map(c=>{
      const def=trusted.get(c.id)
      fail(def&&c.family===def.family&&c.root===def.root&&json(c.traits)===json(def.traits),'备份方案与原始造型规则不符。')
      const card={...def,id:c.id}
      for(const k of ['title','idea','pose','mass','proportion','section','surface','detail','why','tradeoff','test','prompt','goal'])if(typeof c[k]==='string')card[k]=c[k]
      return card
    })
    fail(new Set(cards.map(c=>c.id)).size===cards.length)
    const copy={id:b.id,createdAt:b.createdAt,brief:b.brief,cards,primary:b.primary,secondary:b.secondary,projectId:b.projectId,keep:model.project.keep,version:db.version}
    stored.add(b.id);batches.push(copy)
  }
  for(const p of packet.sources||[])one(p)
  for(const doc of packet.reviews){
   if(db.votes.has(doc.id)||ids.has(doc.id))continue
   const prior=replay.get(doc.id)
   if(prior&&json(prior.review)===json(doc.review)){check(prior);continue}
   const b=batches.find(x=>x.id===doc.id)||find(db,doc.id)
   check(normalized(b,doc.review))
  }
 }else one(packet)
 return {kind:'import',votes,batches,sources}
}
