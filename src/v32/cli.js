'use strict';
const fs=require('node:fs');
const {batch,prepare,example}=require('./build'),{plan,develop}=require('./pipeline');
const {learn,buildGraph}=require('./memory'),{decode,report}=require('./review');
const nextTasks=require('./next');
function feedback(data,r){
 const {pack,key,cards,skipped,brief}=data;
 const round=decode(pack,key,r);
 const memory=learn(cards,[round]), tasks=nextTasks(cards,round,memory);
 const families=Object.fromEntries(cards.filter(c=>c.trace.opportunity).map(c=>[c.trace.opportunity.observationId,c.trace.family]));
 // Unrelated families, including baseline proposals, remain independent tasks.
 const next=brief.questions.length?plan({...memory,families}):{constraints:pack.keep,questions:[],request:['依据这些分层建议重新调查产品使用情境。仅传递获准反馈。']};
 const graph=buildGraph([...cards,...skipped],brief.prior.rules,[round]);
 return {trial:pack.id,report:report(pack,key,r),memory,graph,next:{...next,tasks}};
}
function run(args){
 const data=()=>batch();
 const read=file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
 const [cmd,file,options]=args;
 switch(cmd){
  case 'example':return example();
  case 'prepare':return prepare(read(file));
  case 'discover':return plan(file?{observations:read(file)}:{});
  case 'audit':{
   const {pack,cards,commitment,brief}=data();
   return {id:pack.id,counts:{blind:cards.length,questions:brief.questions.length,
     methods:new Set(brief.questions.map(q=>q.methodId)).size,fields:8},commitment,
     keep:pack.keep,check:'文字与数据完整性检查。未核验实体。'};
  }
  case 'develop':{
   const drafts=read(file);
   if(!Array.isArray(drafts))throw Error('请提供方案数组');
   return develop({drafts,brief:options?read(options):plan(),count:Math.min(10,drafts.length)});
  }
  case 'learn':return feedback(data(),read(file));
  case 'next':return feedback(data(),read(file)).next;
  default:throw Error('用法 node src/v32/cli.js example | prepare 设计.json | discover [观察.json] | develop 方案.json [任务书.json] | audit | learn 评价.json | next 评价.json');
 }
}
module.exports={feedback,run};
if(require.main===module){
 try{process.stdout.write(JSON.stringify(run(process.argv.slice(2)),null,2)+'\n')}
 catch(err){console.error(err.message);process.exitCode=1}
}
