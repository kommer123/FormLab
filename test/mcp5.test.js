'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {createInterface}=require('node:readline');
const path=require('node:path'),os=require('node:os'),fs=require('node:fs');
const {open}=require('../src/v5/store');
const {originOf}=require('../src/v5/mcp');
const server=path.resolve(__dirname,'../src/v5/mcp.js');
const origin='https://private-review.example';
function temporary(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'formlab-mcp5-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 return path.join(dir,'test.sqlite');
}
function client(t,filename){
 const proc=spawn(process.execPath,[server],{
   cwd:os.tmpdir(),env:{...process.env,FORMLAB_DB:filename,FORMLAB_REVIEW_ORIGIN:origin},
   stdio:['pipe','pipe','pipe']
 });
 const exit=once(proc,'exit');
 let stderr='',id=0;
 proc.stderr.setEncoding('utf8');
 proc.stderr.on('data',s=>{stderr+=s});
 t.after(()=>{if(proc.exitCode===null)proc.kill()});
 const reader=createInterface({input:proc.stdout})[Symbol.asyncIterator]();
 const raw=data=>proc.stdin.write(data+'\n');
 const send=obj=>raw(JSON.stringify({jsonrpc:'2.0',...obj}));
 async function read(){
   const line=await reader.next();
   assert.equal(line.done,false,stderr);
   const msg=JSON.parse(line.value);
   assert.equal(msg.jsonrpc,'2.0');
   return msg;
 }
 async function rpc(method,params={}){
   const request=++id;
   send({method,id:request,params});
   const response=await read();
   assert.equal(response.id,request);
   return response;
 }
 async function start(version='2025-06-18'){
   const r=await rpc('initialize',{protocolVersion:version,capabilities:{},clientInfo:{name:'unit-test',version:'1'}});
   assert.equal(r.result.serverInfo.version,'5.0.0');
   send({method:'notifications/initialized'});
   assert.deepEqual((await rpc('ping')).result,{});
   return r.result;
 }
 async function call(name,args={}){
   const msg=await rpc('tools/call',{name,arguments:args});
   assert.equal(msg.result?.isError,false,JSON.stringify(msg));
   return JSON.parse(msg.result.content[0].text);
 }
 async function close(){
   proc.stdin.end();
   const [code]=await exit;
   assert.equal(code,0,stderr);
 }
 return {start,call,rpc,raw,send,read,close};
}
test('5.0 本机 MCP 协议协商、错误恢复与最小工具集',{timeout:15000},async t=>{
 const c=client(t,temporary(t));
 c.raw('{');
 assert.equal((await c.read()).error.code,-32700);
 c.raw('段'.repeat(70000));
 assert.equal((await c.read()).error.code,-32600);
 assert.equal((await c.rpc('tools/list')).error.code,-32002);
 assert.equal((await c.start('unknown')).protocolVersion,'2025-11-25');
 assert.equal((await c.rpc('invalid')).error.code,-32601);
 assert.equal((await c.rpc('tools/list',{cursor:'X'})).error.code,-32602);
 const list=(await c.rpc('tools/list')).result.tools;
 assert.deepEqual(list.map(t=>t.name),['formlab_project','formlab_memory','formlab_design','formlab_round','formlab_prompt']);
 assert.deepEqual(list.filter(t=>!t.annotations.readOnlyHint).map(t=>t.name),['formlab_design']);
 const before=await c.call('formlab_project');
 for(const [name,args] of [
   ['formlab_review',{}],['formlab_withdraw',{}],['formlab_attach',{}],
   ['formlab_project',{file:'private/data'}],['formlab_memory',{limit:25}],
   ['formlab_design',{brief:'两款',path:'any'}],['formlab_design',{brief:'两款',count:11}],
   ['formlab_design',{brief:'两款',limits:{invalid:10}}],
   ['formlab_design',{brief:'两款',ratings:{}}],['formlab_prompt',{id:'../data',card:'x'}]
 ]){
   const response=await c.rpc('tools/call',{name,arguments:args});
   assert.equal(response.error.code,-32602);
 }
 const bad=await c.rpc('tools/call',{name:'formlab_round',arguments:{id:'nonexistent'}});
 assert.equal(bad.result.isError,true);
 c.send({method:'tools/call',params:{name:'formlab_design',arguments:{brief:'不能通过通知执行'}}});
 assert.deepEqual(await c.call('formlab_project'),before);
 await c.close();
});
test('5.0 本机 MCP 创建批次，外部页面提交后，新会话逐款读取生效的授权意见',{timeout:15000},async t=>{
 const file=temporary(t),c=client(t,file);
 assert.equal((await c.start()).protocolVersion,'2025-06-18');
 const before=await c.call('formlab_project');
 const input={brief:'做三款维护舱概念图，稳重且轻盈',requestId:'unit-test'};
 const batch=await c.call('formlab_design',input);
 assert.equal(batch.count,3);
 assert.equal(batch.review,origin+'/v5/#r/'+batch.id);
 assert.equal(batch.images,true);
 assert.deepEqual(batch,await c.call('formlab_design',input));
 const old=await c.call('formlab_round',{id:batch.id});
 assert.deepEqual(old,batch);
 const prompt=await c.call('formlab_prompt',{id:batch.id,card:batch.cards[0].id});
 assert.equal(prompt.count,1);
 assert.ok(prompt.cards[0].prompt.includes(prompt.keep[0]));
 await c.close();
 const web=open(file);
 const saved=web.get(batch.id,true),first=saved.cards[0],zone=first.zones[0];
 const marks=[
  {field:'section',zone,intent:'change',effect:'shallower',transfer:true,text:'合成意见，可迁移',x:.1,y:.3},
  {field:'mass',zone,intent:'avoid',effect:'note',transfer:false,text:'合成意见，私有'}
 ];
 try{
   web.submit(batch.id,{winner:first.id,pairs:[],ratings:Object.fromEntries(saved.cards.map((card,i)=>[
     card.id,{concept:4,form:i===0?5:2,marks:i===0?marks:[],notes:'仅留在评审本页'}
   ]))});
 }finally{web.close()}
 const later=client(t,file);
 await later.start('2024-11-05');
 const stats=await later.call('formlab_project');
 assert.equal(stats.rows,before.rows+3);
 assert.equal(stats.transfers,before.transfers+1);
 const notes=await later.call('formlab_memory',{limit:1});
 assert.equal(notes.notes[0].text,'合成意见，可迁移');
 assert.deepEqual(notes.notes[0].point,[.1,.3]);
 const next=await later.call('formlab_design',{brief:'做十款，稳重且轻盈'});
 assert.equal(next.count,10);
 const target=next.cards.find(c=>c.applied.length);
 assert.ok(target);
 const current=await later.call('formlab_prompt',{id:next.id,card:target.id});
 assert.ok(current.cards[0].prompt.includes('合成意见，可迁移'));
 assert.doesNotMatch(JSON.stringify([stats,notes,next,current]),/合成意见，私有|仅留在评审本页/);
 const remove=open(file);
 try{remove.withdraw(batch.id)}finally{remove.close()}
 const after=await later.call('formlab_prompt',{id:next.id,card:target.id});
 assert.ok(!JSON.stringify(after).includes('合成意见，可迁移'));
 assert.equal((await later.call('formlab_project')).rows,before.rows);
 await later.close();
});
test('5.0 MCP 评审链接只允许本机或 HTTPS 根地址',()=>{
 assert.equal(originOf('http://127.0.0.1:3000/'),'http://127.0.0.1:3000');
 assert.equal(originOf(origin),origin);
 for(const s of ['http://public.example','https://user:pass@my.example','file:///tmp/data','https://example.test/path','https://example.test/?token=123'])assert.throws(()=>originOf(s));
});
