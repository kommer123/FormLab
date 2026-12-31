#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {open,defaultDB}=require('./store'),{valid}=require('./review'),chat=require('./chat');
function context(){
 const config=path.join(path.dirname(defaultDB),'url.txt');
 return process.env.FORMLAB_REVIEW_ORIGIN||(fs.existsSync(config)?fs.readFileSync(config,'utf8').trim():'http://127.0.0.1:3000');
}
const read=file=>JSON.parse(fs.readFileSync(file==='-'?0:file,'utf8'));
const fail=s=>{throw Error(s)};
function run([op='status',arg,k,file]){
 if(op==='schema')return chat.openapi(arg);
 const origin=context(),s=open();
 try{
  switch(op){
  case 'status':return chat.describe(s,origin);
  case 'memory':return s.memory();
  case 'design':case 'try':{
   const input=arg==='-'?read('-'):arg?.startsWith('@')?read(arg.slice(1)):{brief:arg};
   return chat.toChat(s.design(input,op==='try'),origin);
  }
  case 'show':case 'prompt':{
   const b=s.get(arg,true);
   if(k){b.cards=b.cards.filter(c=>c.id===k);valid(b.cards.length,'方案编号不存在')}
   const out=chat.toChat(b,origin,op==='prompt');
   return out;
  }
  case 'compose':return chat.toChat(s.compose(arg,read(k||'-')),origin);
  case 'attach':{
   valid(file&&fs.statSync(file).isFile()&&fs.statSync(file).size<32*1024*1024,'请指定小于 32 MiB 的 PNG、JPEG 或 WebP 文件');
   const out=s.attach(arg,k,fs.readFileSync(file));return {...out,review:new URL(out.reviewPath,origin).href};
  }
  case 'import':{
   const packet=read(arg);
   const key=require('./legacy').keyFor(packet);
   return s.migrate([{key,packet}]);
  }
  case 'backup':valid(arg,'请指定新的 SQLite 备份路径');s.backup(arg);return {backup:path.resolve(arg)};
  default:return fail('请选择 status、memory、design、try、show、prompt、compose、attach、import、backup 或 schema');
  }
 }finally{s.close()}
}
if(require.main===module)try{console.log(JSON.stringify(run(process.argv.slice(2)),null,2))}catch(e){console.error(e.message);process.exitCode=1}
module.exports={run,context};
