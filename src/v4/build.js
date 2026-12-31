'use strict';
const fs=require('node:fs'),path=require('node:path');
function page(){
 const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
 const json=x=>JSON.stringify(x).replace(/</g,'\\u003c');
 const code={};
 for(const name of ['evidence','revision','geometry','review','discovery','core','figure','app']) code['./'+name]=read(name+'.js');
 code.engine=read('../engine.js');
 code.profiles=read('../profiles.js');
 code['../..']='module.exports=require("engine")('+json(require('../..').data)+',require("profiles"))';
 code['./source']='module.exports=()=>('+json(require('./source')())+')';
 const bundle=Object.entries(code).map(([name,body])=>json(name)+':function(module,require){\n'+body+'\n}').join(',\n');
 const script='(function(){const modules={'+bundle+'},memo={};function require(k){if(!memo[k]){const m={exports:{}};modules[k](m,require);memo[k]=m.exports}return memo[k]}require("./app")})();';
 return '<!DOCTYPE html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer"><title>FormLab 4.0 · 整机造型工作台</title><style>'+read('styles.css')+'</style><body><div id="app"></div><dialog id="dialog"></dialog><div role="status" id="toast"></div><input id="load" type="file" accept=".json" hidden><script>'+script.replace(/<\\?\/script/gi,'<\\/script')+'</script></body></html>';
}
function build(){
 const dest=path.join(__dirname,'../../dist');
 fs.mkdirSync(dest,{recursive:true});fs.writeFileSync(path.join(dest,'whole.html'),page());
 fs.writeFileSync(path.join(dest,'trial.html'),require('./trial').page());
 console.log('FormLab 4.0 · dist/whole.html · dist/trial.html');
}
if(require.main===module)build();
module.exports={build,page};
