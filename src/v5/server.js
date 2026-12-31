'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {randomBytes,timingSafeEqual}=require('node:crypto');
const {open}=require('./store'),{valid}=require('./review'),chat=require('./chat');
const {keys,keyFor}=require('./legacy');
const {names}=require('../v41/derive');
const {project}=require('../v4/core');
const {upload,imageType}=require('./media');
const types={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',png:'image/png',md:'text/plain; charset=utf-8',json:'application/json; charset=utf-8'};
const dist=path.resolve(__dirname,'../../dist');
const old=/^\/(?:lab41|whole|trial|blind|debrief32)\.html$/;
const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
async function payload(req,limit){
 valid(req.headers['content-type']?.split(';')[0]==='application/json','请使用 JSON',415);
 const chunks=[];let n=0;
 for await(const chunk of req){n+=chunk.length;valid(n<=limit,'提交内容过大',413);chunks.push(chunk)}
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}')}catch{valid(false,'JSON 内容无效')}
}
function sharedLab(html){
 const {linkLab}=require('../../cloud/link-lab.mjs');
 return linkLab(html)
  .replaceAll('href="/"','href="/v5/#home"')
  .replaceAll('href="/#v41"','href="/v5/"')
  .replaceAll("location.assign('/#v41')","location.assign('/v5/#guide')")
  .replaceAll('/#memory','/v5/#memory')
  .replaceAll('/legacy/whole.html','/whole.html')
  .replaceAll('4.1 方案库','方案库').replaceAll('4.1 历史图评','方案库')
  .replaceAll('私人工作台','本地工作台').replaceAll('5.0 私人档案','5.0 本地档案')
  .replaceAll('整案感受和未勾选的局部意见仅供回看，不参与学习。','仅评分、比较选择和勾选的局部意见进入工作台。其他文字保留在本机浏览器档案。');
}
function create(opts={}){
 const csrf=randomBytes(32).toString('hex');
 const origin=opts.preview||process.env.CODEX_PREVIEW_HOST||'';
 const store=opts.store||open(opts.db);
 const hosts=new Set(['127.0.0.1','localhost','[::1]',origin].filter(Boolean));
 const srv=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  res.setHeader('X-Frame-Options','SAMEORIGIN');
  const send=(v,type=types.json,status=200)=>{
   res.writeHead(status,{'Content-Type':type});
   res.end(req.method==='HEAD'?undefined:type===types.json&&!(v instanceof Uint8Array)?JSON.stringify(v):v);
  };
  try{
   const route=req.url.split('?')[0],method=req.method,read=method==='GET'||method==='HEAD';
   // The optional Action listener never serves the private UI, database,
   // image bytes or review endpoints. It is bound to loopback only.
   if(opts.actionOnly){
    valid(opts.key?.length>=32&&same(req.headers.authorization,'Bearer '+opts.key),'需要有效的 GPT 动作凭证',401);
    return send(chat.action(store,method,route,read?null:await payload(req,16384),opts.reviewBase));
   }
   const host=new URL('http://'+req.headers.host).hostname;
   valid(hosts.has(host),'请从当前项目入口访问',403);
   if(!read){
    valid(same(req.headers['x-formlab-csrf'],csrf),'页面已过期，请刷新后再试',403);
    valid(!req.headers['sec-fetch-site']||['same-origin','none'].includes(req.headers['sec-fetch-site']),'不接受跨站写入',403);
    if(req.headers.origin){
     const from=new URL(req.headers.origin);
     valid(from.host===req.headers.host||!!origin&&from.host===origin,'请从当前项目页面操作',403);
    }
   }
   const idMatch=route.match(/^\/api\/v5\/rounds\/([\w-]+)(?:\/(review|image\/([\w-]+)))?$/);
   if(read&&route==='/api/v5/state')return send({...store.state(),csrf,keys,names});
   if(read&&route==='/api/v5/history')return send({rounds:store.history(),csrf,version:store.version()});
   const revision=req.headers['x-formlab-revision'];
   if(read&&route==='/api/v5/backup'){
    const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'fl5-'));
    const file=path.join(tmp,'backup.sqlite');
    try{
     store.backup(file);
     res.setHeader('Content-Disposition','attachment; filename="FormLab5-'+new Date().toISOString().slice(0,10)+'.sqlite"');
     res.writeHead(200,{'Content-Type':'application/vnd.sqlite3','Content-Length':fs.statSync(file).size});
     if(method==='HEAD')return res.end();
     const stream=fs.createReadStream(file);
     res.once('close',()=>stream.destroy());
     stream.on('error',e=>res.destroy(e));stream.on('close',()=>fs.rmSync(tmp,{force:true,recursive:true}));stream.pipe(res);return;
    }finally{if(method==='HEAD'||!res.headersSent)fs.rmSync(tmp,{force:true,recursive:true})}
   }
   if(method==='POST'&&route==='/api/v5/design'){
    const b=store.design(await payload(req,16384),false,revision);
    return send({id:b.id,reviewPath:b.reviewPath,count:b.cards.length,warnings:b.warnings});
   }
   if(method==='POST'&&route==='/api/v5/migrate')return send(store.migrate((await payload(req,16*1024*1024)).entries,revision));
   if(method==='POST'&&route==='/api/v5/import'){
    const {packet}=await payload(req,16*1024*1024);
    if(packet?.schema==='formlab.review.offline.v5'){
     valid(packet.projectId===project.id&&packet.completed===true&&typeof packet.id==='string','需要本项目已完成的评审');
     const b=store.get(packet.id);
     valid(JSON.stringify(packet.order)===JSON.stringify(b.cards.map(c=>c.id)),'方案顺序与工作台不符');
     return send(store.submit(b.id,packet.review,revision));
    }
    return send(store.migrate([{key:keyFor(packet),packet}],revision));
   }
   if(idMatch){
    const [,id,op,card]=idMatch;
    if(read&&!op)return send(store.get(id));
    if(read&&card){const data=store.image(id,card);valid(data,'尚未关联图片',404);return send(data,imageType(data))}
    if(method==='POST'&&card)return send(store.attach(id,card,await upload(req),revision));
    if(op==='review'&&method==='POST')return send(store.submit(id,await payload(req,1024*1024),revision));
    if(op==='review'&&method==='DELETE')return send(store.withdraw(id,revision));
   }
   valid(read,'没有此接口',404);
   if(route==='/v5'){res.writeHead(302,{Location:'/v5/'});return res.end()}
   const shared=route==='/lab41-shared.html';
   const isOld=shared||old.test(route);
   // No access to a parent folder, user files or arbitrary HTML.
   const file=isOld?path.join(dist,shared?'lab41.html':route.slice(1)):route==='/'||route==='/v5/'?path.join(__dirname,'web/index.html'):
    /^\/v5\/(app\.js|sync\.js|style\.css|index\.html)$/.test(route)?path.join(__dirname,'web',path.basename(route)):null;
   valid(shared||file&&fs.existsSync(file),'没有此页面',404);
   res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'"+(isOld?" 'unsafe-inline'":"")+"; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; base-uri 'none'; object-src 'none'; form-action 'self'");
   send(shared?sharedLab(require('../v41/build').page()):fs.readFileSync(file),types[path.extname(file).slice(1)]);
  }catch(e){
   if(res.headersSent)return res.destroy();
   const fail=e.code?.startsWith('ERR_SQLITE')||e.code==='EACCES'||e.code==='ENOSPC';
   const msg=fail?'数据存储不可用，请检查磁盘和权限。':e.status||/[\u3400-\u9fff]/.test(e.message)?e.message:'请求参数无效';
   send({error:msg},types.json,e.status||(fail?500:400));
  }
 });
 if(!opts.store)srv.on('close',()=>store.close());
 return srv;
}
if(require.main===module){
 const actions=process.argv.includes('--actions-only');
 const container=process.argv.includes('--container');
 const port=Number(process.env.PORT||(actions?3311:3000));
 const options=actions?{actionOnly:true,key:process.env.FORMLAB_ACTION_KEY,reviewBase:process.env.FORMLAB_REVIEW_ORIGIN}:{};
 if(actions)valid(options.key?.length>=32&&/^https:\/\//.test(options.reviewBase||''),'请分别设置独立动作密钥和带用户鉴权的 HTTPS 评审地址');
 if(container)valid(!actions,'GPT 动作接口只能在本机回环地址启动');
 create(options).listen(port,container?'0.0.0.0':'127.0.0.1',()=>console.log('FormLab 5.0 · '+(actions?'GPT Actions':'工作台')+' · '+port));
}
module.exports={create};
