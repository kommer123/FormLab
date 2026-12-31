'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const {open}=require('../src/v5/store'),{create}=require('../src/v5/server'),{toChat,openapi}=require('../src/v5/chat');
const png=()=>Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
function fixture(t){
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'fl5-qa-'));
 t.after(()=>fs.rmSync(folder,{force:true,recursive:true}));
 return path.join(folder,'private.sqlite');
}
const cli=(db,command,input)=>{
 const p=spawnSync(process.execPath,[path.resolve(__dirname,'../src/v5/cli.js'),...command],{
  env:{...process.env,FORMLAB_DB:db,FORMLAB_REVIEW_ORIGIN:'https://lab.example.com'},input:JSON.stringify(input),encoding:'utf8'});
 assert.equal(p.status,0,p.stderr);return JSON.parse(p.stdout);
};
async function start(t,db,options={}){
 const srv=create({db,...options});
 await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
 t.after(()=>new Promise(done=>srv.close(done)));
 return 'http://127.0.0.1:'+srv.address().port;
}
function score(batch){
 const [a,b]=batch.cards;
 const ratings=Object.fromEntries(batch.cards.map((c,i)=>[c.id,{form:i?1:5,concept:i?2:5,quality:i?5:1,star:!i,notes:'整案原文不带出',marks:[]}]));
 ratings[a.id].marks=[
 {zone:'base',field:'section',intent:'change',effect:'shallower',transfer:true,text:'把下护板的内退减浅',x:.582,y:.811},
 {zone:'base',field:'detail',intent:'avoid',effect:'note',transfer:false,text:'私有标注不导出',x:.84,y:.935}
 ];
 return {ratings,pairs:b?[{left:a.id,right:b.id,choice:'left'}]:[],winner:a.id};
}
test('聊天调用 / 浏览器评价 / 新进程学习 / 备份恢复 / 授权撤回',async t=>{
 const db=fixture(t),web=await start(t,db),before=cli(db,['status']);
 const batch=cli(db,['design','-'],{brief:'要两款整体稳重的维护舱，不生图',count:2,requestId:'qa-reuse'});
 const link=web+'/api/v5/rounds/'+batch.id;
 const same=cli(db,['design','-'],{brief:'要两款整体稳重的维护舱，不生图',count:2,requestId:'qa-reuse'});
 assert.equal(batch.id,same.id);
 assert.ok(batch.review.endsWith('/v5/#r/'+batch.id));
 const {csrf}=await (await fetch(web+'/api/v5/state')).json();
 const post=(body,method='POST')=>fetch(link+'/review',{method,headers:{'Content-Type':'application/json','X-FormLab-CSRF':csrf},body:JSON.stringify(body)});
 const scores=score(batch);
 const card=batch.cards[0];
 const bad=structuredClone(scores);
 bad.ratings[card.id].marks[0].x=1.001;
 assert.equal((await post(bad)).status,400);
 assert.equal((await post(scores)).status,200);
 assert.equal((await (await post(scores)).json()).duplicate,true);
 bad.ratings[card.id].marks[0].x=0;
 assert.equal((await post(bad)).status,409);
 const newMemory=cli(db,['memory']);
 assert.equal(newMemory.rows,before.rows+2);
 assert.equal(newMemory.transfers,before.transfers+1);
 assert.equal(newMemory.notes[0].point[0],.582);
 assert.doesNotMatch(JSON.stringify(newMemory),/私有标注不导出|整案原文不带出/);
 const next=cli(db,['design','-'],{brief:'稳重，兼顾轻盈，生成十款概念图'});
 assert.equal(next.cards.length,10);
 const task=cli(db,['prompt',next.id]);
 assert.doesNotMatch(JSON.stringify(task),/私有标注不导出|整案原文不带出/);
 const raw=await fetch(web+'/api/v5/backup');
 const tmp=db+'.bak';
 fs.writeFileSync(tmp,Buffer.from(await raw.arrayBuffer()));
 assert.deepEqual(cli(tmp,['memory']),newMemory);
 const dry=cli(db,['try','-'],{brief:'不要参考以前的评价，两款文字方案',memory:false});
 assert.equal(dry.history.rows,0);
 assert.equal(dry.history.early.ratings,0);
 assert.equal((await post({},'DELETE')).status,200);
 assert.equal(cli(db,['memory']).rows,before.rows);
 assert.doesNotMatch(JSON.stringify(cli(db,['prompt',next.id])),/把下护板的内退减浅/);
});
test('授权意见在同类同部位改变截面，渲染与未授权内容不参与，复算不叠加',t=>{
 const db=fixture(t),s=open(db);t.after(()=>s.close());
 const input={brief:'轻盈并稳重',count:10};
 const one=s.design(input),a=one.cards.find(c=>c.zones.includes('base'));
 const cards=[a,...one.cards.filter(c=>c.id!==a.id)];
 const packet=score({cards});
 s.submit(one.id,packet);
 const match=s.design(input,true).cards.find(c=>c.family===a.family&&c.zones.includes('base'));
 assert.ok(match);assert.match(match.prompt,/把下护板的内退减浅/);
 assert.doesNotMatch(match.prompt,/私有标注/);
 const p=match.profiles.find(v=>v.zone==='base');
 assert.ok(p.before);
 assert.ok(Math.abs(Math.max(...p.stations.map(v=>v.ratio))-.75*Math.max(...p.before.map(v=>v.ratio)))<.00001);
 assert.deepEqual(s.design(input,true).cards.find(c=>c.id===match.id).profiles,match.profiles);
 const redacted=toChat(s.get(one.id,true),undefined,true);
 assert.doesNotMatch(JSON.stringify(redacted),/私有标注|整案原文/);
});
test('GPT 动作与评审接口隔离，旧入口保留，鉴权和跨站保护',async t=>{
 const db=fixture(t),key='k'.repeat(44);
 const auth={Authorization:'Bearer '+key},origin='https://review.example.org';
 const web=await start(t,db),action=await start(t,db,{actionOnly:true,key,reviewBase:origin});
 assert.equal((await fetch(web+'/actions/project')).status,404);
 assert.equal((await fetch(action+'/actions/project')).status,401);
 assert.equal((await fetch(action+'/api/v5/backup',{headers:auth})).status,404);
 assert.equal((await fetch(web+'/private/whole4.json')).status,404);
 assert.equal((await fetch(web+'/v5/app.js')).status,200);
 assert.equal((await fetch(web+'/api/v5/design',{method:'POST'})).status,403);
 const {csrf}=await (await fetch(web+'/api/v5/state')).json();
 assert.equal((await fetch(web+'/api/v5/design',{method:'POST',headers:{'X-FormLab-CSRF':csrf,Origin:'https://other.example'}})).status,403);
 const result=await fetch(action+'/actions/design',{method:'POST',headers:{...auth,'Content-Type':'application/json'},body:JSON.stringify({brief:'要三款造型，先不要生图'})});
 const r=await result.json();
 assert.equal(r.cards.length,3);
 assert.equal(r.review,origin+'/v5/#r/'+r.id);
 assert.equal((await (await fetch(web+'/api/v5/rounds/'+r.id)).json()).cards.length,3);
 const task=await (await fetch(action+'/actions/rounds/'+r.id+'/'+r.cards[0].id,{headers:auth})).json();
 assert.match(task.cards[0].prompt,/透明保护玻璃/);
 assert.throws(()=>openapi('https://user--3000--preview.chatgpt.site/'));
 assert.equal(openapi('https://api.example.com').paths['/actions/design'].post.operationId,'designWithFormLab');
});
test('聊天深化保留结构身份和内退截面，PNG 与评审共用同一批次',async t=>{
 const db=fixture(t),web=await start(t,db),s=open(db);t.after(()=>s.close());
 const b=s.design({brief:'一款易清洗的整机，生成概念图'}),[c]=b.cards;
 const edit={id:c.id,title:'新的壳体',idea:'把水引到可拆洗的下沿'};
 assert.throws(()=>s.compose(b.id,[{...edit,root:'fake'}]));
 const complete=s.compose(b.id,[edit]);assert.equal(complete.cards[0].root,c.root);
 assert.deepEqual(complete.cards[0].profiles,c.profiles);
 assert.match(complete.cards[0].prompt,/新的壳体/);
 const data=png();
 assert.throws(()=>s.attach(b.id,c.id,Buffer.from('test')));
 const result=s.attach(b.id,c.id,data);
 assert.deepEqual(Buffer.from(await (await fetch(web+result.src)).arrayBuffer()),data);
 assert.throws(()=>s.compose(b.id,[edit]));
 s.submit(b.id,score(b));
 assert.throws(()=>s.attach(b.id,c.id,data));
});
test('4.1 迁移幂等、拒收错项目、撤回后不复活',t=>{
 const db=fixture(t),s=open(db);t.after(()=>s.close());
 const j=require('../src/v41/journal'),{derive}=require('../src/v41/derive');
 const id='v41-synthetic-test',key=j.keys.book,out=derive(),draft=j.freeze(out,id);
 for(const c of out.selected)draft.review.ratings[c.id]={concept:4,form:3};
 draft.review.winner='none';
 const packet=j.commit({...j.fresh(),draft});
 assert.throws(()=>s.migrate([{key,packet:{...packet,projectId:'x'}}]));
 const prev=s.memory().rows;
 assert.deepEqual(s.migrate([{key,packet}]).inserted,[id]);
 assert.deepEqual(s.migrate([{key,packet}]).skipped,[id]);
 assert.equal(s.memory().rows,prev+out.selected.length);s.withdraw(id);
 assert.deepEqual(s.migrate([{key,packet}]).skipped,[id]);assert.equal(s.memory().rows,prev);
});

test('空白项目、图片上传、版本冲突、跨进程原图与单轮 JSON 导入',async t=>{
 const db=fixture(t),web=await start(t,db),base=web+'/api/v5/';
 const state=await (await fetch(base+'state')).json();
 assert.equal(state.memory.rows,0);
 assert.equal(state.memory.transfers,0);
 assert.equal(state.rounds.length,0);
 const headers={'X-FormLab-CSRF':state.csrf,'X-FormLab-Revision':'0'};
 const write=(path,body,type='application/json')=>fetch(base+path,{method:'POST',headers:{...headers,'Content-Type':type},
   body:type==='application/json'?JSON.stringify(body):body});
 const first=await (await write('design',{brief:'两款维护舱',count:2})).json();
 const round=await (await fetch(base+'rounds/'+first.id)).json();
 const path='rounds/'+first.id+'/image/'+round.cards[0].id;
 assert.equal((await write(path,png(),'image/jpeg')).status,415);
 assert.equal((await write(path,Buffer.from('no image'),'image/png')).status,415);
 assert.equal((await write(path,png(),'image/png')).status,200);
 const image=await fetch(base+path);
 assert.equal(image.headers.get('content-type'),'image/png');
 assert.deepEqual(Buffer.from(await image.arrayBuffer()),png());
 const store=open(db);
 try{assert.deepEqual(Buffer.from(store.image(first.id,round.cards[0].id)),png())}finally{store.close()}
 const packet={schema:'formlab.review.offline.v5',projectId:state.project.id,id:round.id,
   order:round.cards.map(c=>c.id),review:score(round),completed:true};
 assert.equal((await write('import',{packet:{...packet,completed:false}})).status,400);
 assert.equal((await write('import',{packet:{...packet,order:[...packet.order].reverse()}})).status,400);
 assert.equal((await write('import',{packet})).status,200);
 assert.equal((await write('import',{packet})).status,409);
 headers['X-FormLab-Revision']='1';
 assert.ok((await (await write('import',{packet})).json()).duplicate);
 assert.equal((await write(path,png(),'image/png')).status,409);
 const history=await (await fetch(base+'history')).json();
 assert.equal(history.rounds.length,1);
 assert.equal(history.rounds[0].rows.length,2);
 assert.equal(history.rounds[0].transfers.length,1);
 assert.doesNotMatch(JSON.stringify(history),/私有标注不导出|整案原文不带出/);
});
test('4.1 联机实验室提交到同一个本地项目，重启后看到预测和授权标注，撤回后不再学习',async t=>{
 const vm=require('node:vm');
 const db=fixture(t),web=await start(t,db);
 const html=await (await fetch(web+'/lab41-shared.html')).text();
 assert.match(html,/href="\/v5\/#memory"/);
 assert.doesNotMatch(html,/\/legacy\/whole\.html|\/#v41/);
 const source=html.split('<script>')[1].split('</script>')[0];
 const nodes=new Map(),storage=new Map(),listeners={};
 const node=id=>{
   if(!nodes.has(id))nodes.set(id,{addEventListener(){}});
   return nodes.get(id);
 };
 // Only the controls used by the original app are simulated. All requests,
 // secret checks, review validation, transactions and reloads are real.
 Object.defineProperty(node('#app'),'innerHTML',{set(v){
   const select=v.match(/<select id="other"[^>]*>(.*?)<\/select>/);
   if(select)node('#other').value=select[1].match(/<option value="([^"]+)"/)[1];
 }});
 const location={hash:'#review'};
 const sandbox={document:{querySelector:node,addEventListener:(k,f)=>{listeners[k]=f}},
   window:{addEventListener(){},scrollTo(){}},location,setTimeout(){},clearTimeout(){},
   localStorage:{setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)??null},
   fetch:(path,options)=>fetch(web+path,options)};
 vm.runInNewContext(source,sandbox);
 const wait=async()=>{
  for(let i=0;node('#reload').disabled&&i<200;i++)await new Promise(r=>setTimeout(r,10));
  assert.match(node('#sync').textContent,/已同步/);
 };
 await wait();
 const click=action=>listeners.click({target:{closest:()=>({dataset:{action}})}});
 const change=(id,fields)=>listeners.change({target:{id,...fields}});
 click('begin');
 const draft=JSON.parse([...storage.values()][0]).draft;
 for(const i of draft.ids.keys()){
  click('go-'+i);click('rate-form-4');click('rate-concept-3');
 }
 click('local');
 listeners.input({target:{id:'comment',value:'合成评论，供测试'}});change('consent',{checked:true});
 click('vote-left');change('winner',{value:'none'});click('commit');
 await wait();
 assert.equal(location.hash,'proof');
 assert.equal(JSON.parse([...storage.values()][0]).draft,null);
 const session=open(db);
 const memory=session.memory();
 assert.equal(memory.rows,draft.ids.length);
 assert.equal(memory.notes[0].text,'合成评论，供测试');
 assert.equal(session.get(draft.id).review.winner,'none');
 assert.equal(session.history()[0].forecast.tested,0);
 session.withdraw(draft.id);
 session.close();
 const history=await (await fetch(web+'/api/v5/history')).json();
 assert.equal(history.version,2);
 assert.deepEqual(history.rounds,[]);
});
