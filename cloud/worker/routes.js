const head={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'" ,'Cache-Control':'private,no-store'}
const send=(body,type='text/html; charset=utf-8',extra={})=>new Response(body,{headers:{...head,'Content-Type':type,...extra}})
const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('')
const digest=s=>hash(new TextEncoder().encode(s))

const allowedControl=(req,u,csrf)=>{
 fail(req.headers.get('x-formlab-csrf')===csrf,'请刷新工作台后重试。',403)
 const from=req.headers.get('origin'),site=req.headers.get('sec-fetch-site')
 fail((!from||from===u.origin)&&(!site||['same-origin','none'].includes(site)),'只能从当前站点提交。',403)
}
const imageLimit=12*1024*1024
async function media(req,kind){
 fail(Number(req.headers.get('content-length')||0)<=imageLimit,'图片过大',413)
 const data=await req.arrayBuffer()
 fail(data.byteLength>32&&data.byteLength<=imageLimit,'图片大小不合要求',413)
 const b=new Uint8Array(data)
 const tag=(i,n)=>String.fromCharCode(...b.slice(i,i+n))
 const png=b[0]===137&&tag(1,3)==='PNG'&&tag(12,4)==='IHDR'&&tag(-8,4)==='IEND'
 const jpg=b[0]===255&&b[1]===216&&b[2]===255&&b.at(-1)===217
 const webp=tag(0,4)==='RIFF'&&tag(8,4)==='WEBP'
 fail((kind==='image/png'&&png)||(kind==='image/jpeg'&&jpg)||(kind==='image/webp'&&webp),'请选择有效的 PNG、JPEG 或 WebP 图片。',415)
 return data
}
async function serve(req,env){
 const url=new URL(req.url),p=url.pathname,verb=req.method,read=verb==='GET'||verb==='HEAD'
 // This self-hosted build is single-owner. Never trust a client-supplied
 // identity header. Fail closed until a random secret has been configured.
 const secret=env.FORMLAB_PASSWORD
 if(typeof secret!=='string'||!/^[a-zA-Z0-9_-]{32,128}$/.test(secret))return reply({error:'请先设置 FORMLAB_PASSWORD。'},503)
 if(url.protocol!=='https:'&&!['localhost','127.0.0.1','[::1]'].includes(url.hostname))return reply({error:'该工作台只支持 HTTPS。'},403)
 const expected='Basic '+btoa('formlab:'+secret)
 if(await digest(req.headers.get('authorization')||'')!==await digest(expected))
  return reply({error:'请登录私人工作台。'},401,{'WWW-Authenticate':'Basic realm="FormLab"'})
 const actor='owner'
 if(read&&p==='/health'){
  await env.DB.prepare('SELECT seq FROM fl_workspace LIMIT 1').all()
  return reply({status:'ok',edition:'5.0',engine:model.derive({primary:'stable',secondary:'light'},[]).ranked.length})
 }
 if(read&&Object.hasOwn(pages,p)){
   const type=p.endsWith('.css')?'text/css':p.endsWith('.js')?'text/javascript':'text/html'
   return send(pages[p],type+'; charset=utf-8')
 }
 if(read&&['/v5/','/v5','/index.html'].includes(p))return Response.redirect(new URL('/',url).href,302)
 fail(p.startsWith('/api/v5/'),'没有这个页面。',404)
 const csrf=await digest('for-forms/5/'+secret+'/'+url.host)
 if(!read)allowedControl(req,url,csrf)
 const db=await loadProject(env,actor)
 if(read&&p==='/api/v5/state'){
   const {name,id,keep,parts}=model.project
   return reply({project:{name,id,keep,parts},layers:model.layers,names:model.names,rounds:list(db),memory:memory(db),csrf,keys:model.legacyKeys})
 }
 if(read&&p==='/api/v5/history')return reply({rounds:history(db),csrf,version:db.version})
 if(read&&p==='/api/v5/backup'){
  const reviews=[...db.votes.values()].map(({id,review})=>({id,review}))
  const newRounds=[...db.batches.values()].filter(b=>b.id.startsWith('f5-')).map(b=>detail(db,b)).map(b=>({...b,projectId:model.project.id,cards:find(db,b.id).cards,review:undefined}))
  return reply({schema:'formlab.project.unified.5',projectId:model.project.id,exportedAt:now(),rounds:list(db),newRounds,reviews,memory:memory(db),sources:db.sources,files:[...db.files.keys()].map(f=>{const [id,c]=f.split('/');return '/api/v5/rounds/'+id+'/image/'+c})},200,{'Content-Disposition':'attachment; filename="FormLab-5-backup-'+now().slice(0,10)+'.json"'})
 }
 if(!read&&req.headers.has('x-formlab-revision'))fail(String(db.version)===req.headers.get('x-formlab-revision'),stale,409)
 if(verb==='POST'&&p==='/api/v5/design'){
   const b=make(db,await input(req))
   await append(env,actor,db,{kind:'design',batches:[b]})
   return reply(detail(db,b),201)
 }
 if(verb==='POST'&&p==='/api/v5/import'){
   const {packet}=await input(req)
   const event=prepareImport(db,packet)
   if(!event.votes.length&&!event.batches.length)return reply({memory:memory(db),impact:'没有新增的已提交评价。已存在的批次不会重复计分。',duplicate:true})
   return reply(await commitVotes(env,actor,db,event))
 }
 const match=p.match(/^\/api\/v5\/rounds\/([\w-]+)(?:\/(review|image\/([\w-]+)))?$/)
 fail(match,'没有找到对应记录。',404)
 const [,id,route,card]=match,b=find(db,id),current=voteFor(db,b)
 if(!route&&read)return reply(detail(db,b))
 if(route==='review'&&verb==='POST'){
   const v=normalized(b,await input(req))
   if(current){
    fail(json(v.review)===json(current.review),'已存在评审，请刷新查看，或在汇总页撤回再修改。',409)
    return reply({memory:memory(db),impact:'已有相同记录，不重复计分。',duplicate:true})
   }
   return reply(await commitVotes(env,actor,db,{kind:'submit',votes:[v]}))
 }
 if(route==='review'&&verb==='DELETE'){
   fail(db.votes.has(id),'没有可撤回的评价。',409)
   return reply(await commitVotes(env,actor,db,{kind:'withdraw',drop:id}))
 }
 if(card){
   const c=b.cards.find(x=>x.id===card)
   fail(c,'没有找到该方案。',404)
   if(read){
    const key=db.files.get(id+'/'+card)
    fail(key,'方案尚未配图。',404)
    const item=await env.BUCKET.get(key)
    fail(item,'原图不存在。',404)
    return send(item.body,item.httpMetadata?.contentType||'image/png',{'Cache-Control':'private,max-age=86400'})
   }
   if(verb==='POST'){
    fail(!current&&!b.legacy&&!picture(db,b,c),'已提交或已有原图，不能覆盖。',409)
    const kind=req.headers.get('content-type')?.split(';')[0]
    const value=await media(req,kind)
    const key='user/'+await digest(actor)+'/'+id+'/'+card+'/'+await hash(value)
    await env.BUCKET.put(key,value,{httpMetadata:{contentType:kind}})
    await append(env,actor,db,{kind:'image',id,card,key})
    return reply({id,card,src:p},201)
   }
 }
 return reply({error:'该操作不支持。'},405)
}
export default {
 async fetch(req,env){
  try{return await serve(req,env)}
  catch(e){
   if(e.status&&Number.isInteger(e.status)&&e.status>=400&&e.status<=599)return reply({error:e.message},e.status)
   if(/[\u4e00-\u9fff]/.test(e.message||''))return reply({error:e.message.slice(0,180)},400)
   console.error('FormLab:',e.name,(e.message||'').slice(0,160))
   return reply({error:'未能保存。请保留本页草稿，导出备份并刷新重试。'},503)
  }
 }
};
