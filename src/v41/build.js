'use strict';
const fs=require('node:fs'),path=require('node:path');
function page(){
 const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
 const safe=x=>JSON.stringify(x).replace(/</g,'\\u003c');
 const parts={};
 for(const name of ['review','core','evidence','revision','geometry','discovery'])parts['./'+name]=read('../v4/'+name+'.js');
 for(const name of ['core','revision'])parts['../v4/'+name]='module.exports=require("./'+name+'")';
 parts.engine=read('../engine.js');
 parts.profiles=read('../profiles.js');
 parts['../..']='module.exports=require("engine")('+safe(require('../..').data)+',require("profiles"))';
 // The 4.0 loader also replays 4.0 reviews. Historical examples are not new votes.
 parts['./source']='module.exports=()=>('+safe(require('../v4/source')())+')';
 parts['./seed']='module.exports='+safe(require('./seed'));
 for(const name of ['forms','learning','derive','bridge','journal','app'])parts['./'+name]=read(name+'.js');
 const moduleText=Object.entries(parts).map(([k,b])=>safe(k)+':function(module,require){\n'+b+'\n}').join(',\n');
 const js='(function(){const parts={'+moduleText+'},memo={};function require(k){if(!memo[k]){const m={exports:{}};parts[k](m,require);memo[k]=m.exports}return memo[k]}require("./app")})();';
 return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>FormLab 4.1 · 整机形态研究</title><style>'+read('lab.css')+'</style></head><body><div id="app"></div><div id="notice" role="status" hidden></div><input type="file" id="import" accept=".json" hidden><script>'+js.replace(/<\/script/gi,'<\\/script')+'</script></body></html>';
}
function build(){
 const dir=path.resolve(__dirname,'../../dist');
 fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'lab41.html'),page());
 console.log('FormLab 4.1 · dist/lab41.html');
}
if(require.main===module)build();
module.exports={build,page};
