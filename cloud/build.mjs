// Rebuild offline from the authoritative FormLab checkout. Only the generated
// ESM is required by the hosted Worker. No dynamic compilation at runtime.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(dir,'..');
const load=createRequire(path.join(root,'index.js'));
const read=name=>fs.readFileSync(path.join(root,'src',name+'.js'),'utf8');
const js=o=>JSON.stringify(o).replace(/</g,'\\u003c');
const entries={};
if(process.env.FORMLAB_STUDY)throw Error('Unset FORMLAB_STUDY for cloud builds');
for(const file of ['whole4.json','seed41.json'])if(fs.existsSync(path.join(root,'private',file)))
 throw Error('Build this deployment from a clean checkout without local seed records');

for(const file of ['engine','profiles','v4/review','v4/core','v4/evidence','v4/revision','v4/geometry','v4/discovery','v41/forms','v41/learning','v41/derive','v41/bridge','v41/journal','v5/plan','v5/review'])entries[file]=read(file);
entries.index='module.exports=link("engine")('+js(load('./index').data)+',link("profiles"));';
entries['v4/source']='module.exports=()=>('+js(load('./src/v4/source')())+');';
entries['v41/seed']='module.exports='+js(load('./src/v41/seed'))+';';
entries['v5/legacy']=read('v5/legacy');
const modules=Object.entries(entries).map(([id,body])=>{
 const code=body.replace(/\brequire\(['"]([^'"]+)['"]\)/g,(m,spec)=>{
  let target=path.posix.normalize(path.posix.join(path.posix.dirname(id),spec));
  if(target==='..')target='index';
  if(!Object.hasOwn(entries,target)) throw Error('Missing '+target+' from '+id);
  return 'link('+js(target)+')';
 });
 return js(id)+':function(module,link){\n'+code+'\n}';
});
const facade=fs.readFileSync(path.join(dir,'model.part'),'utf8');
const output='// Generated from FormLab source.\n'+
 'const model = (()=>{\nconst registry={'+modules.join(',\n')+'};\n'+
 'const memo=Object.create(null);function link(id){if(!memo[id]){const m={exports:{}};memo[id]=m;registry[id](m,link)}return memo[id].exports}\n'+facade+'\n})();\n';
if(/\brequire\(|\beval\(|\bnew Function\(|node:(fs|path|crypto)|\/workspace\//.test(output))throw Error('Unbundled runtime dependency');

import {linkLab} from './link-lab.mjs';
import {gzipSync} from 'node:zlib';
const text=file=>fs.readFileSync(path.join(dir,file),'utf8');
const study=load('./src/v32/build');
const {pack,key,cards}=study.batch();
const pages={
 '/':text('web/index.html'),'/app.js':text('web/app.js'),'/style.css':text('web/style.css'),
 '/archive':text('web/archive.html'),
 '/lab41.html':linkLab(load('./src/v41/build').page())
};
const old={
 'whole.html':load('./src/v4/build').page(),
 'trial.html':load('./src/v4/trial').page(),
 'blind.html':study.page(pack),
 'debrief32.html':load('./src/v32/debrief')(pack,key,cards)
};
for(const [name,html] of Object.entries(old)){
 const nav='<header style="display:flex;gap:20px;flex-wrap:wrap;padding:15px"><a href="/">返回 FormLab 5.0</a><a href="/archive">历史工具</a>旧版演示的评价保存在本浏览器</header>';
 pages['/legacy/'+name]=/<body[ >]/i.test(html)?html.replace(/<body[^>]*>/i,s=>s+nav):html.replace('</style>','</style><body>'+nav);
}
const file=path.join(root,'dist/cloud/index.mjs');
const bundle=[output,'const pages='+js(pages)+';',text('worker/project.js'),text('worker/routes.js')].join('\n');
fs.mkdirSync(path.dirname(file),{recursive:true});
fs.writeFileSync(file,bundle);
console.log('dist/cloud/index.mjs',gzipSync(bundle).length,'gzip bytes');
