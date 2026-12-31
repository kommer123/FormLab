'use strict';
const fs=require('node:fs'),path=require('node:path'), crypto=require('node:crypto');
const pipe=require('./pipeline'),review=require('./review'),memory=require('./memory');
const json=x=>JSON.stringify(x,null,2);
const digest=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
function freshOrder(cards){
 const ids=cards.map(c=>c.id);
 for(let i=ids.length-1;i>0;i--){const j=crypto.randomInt(i+1);[ids[i],ids[j]]=[ids[j],ids[i]]}
 return ids;
}
function trial(data,order){
 const {cards,brief}=data,n=cards.length;
 if(n<2||n>80||cards.filter(c=>c.id.startsWith('B')).length!==n/2||new Set(cards.map(x=>x.claim)).size!==n)
   throw Error('两个版本请提供相同数量且主张不同的方案');
 if(!Array.isArray(order)||order.length!==n||new Set(order).size!==n)throw Error('编号有误');
 const key={};
 const blind=order.map((name,i)=>{
   const id=String(i+1).padStart(2,'0'),c=cards.find(d=>d.id===name);
   if(!c||!pipe.safe(c))throw Error('找不到设计');
   key[id]=name;return {id,...pipe.prose(c)};
 });
 const keep=brief.constraints;
 if(!Array.isArray(keep)||!keep.length||keep.some(v=>typeof v!=='string'||!v.trim()))throw Error('请提供结构约束');
 const pack={id:'station-'+digest({blind,keep}).slice(0,16),title:data.title,keep,cards:blind};
 return {...data,pack,key,commitment:digest({pack,key})};
}
function study(input){
 if(typeof input?.title!=='string'||!input.title.trim())throw Error('缺少产品名');
 const cards=[];
 for(const group of ['B','N']){
    if(!Array.isArray(input[group]))throw Error('需要 B 与 N 两组方案');
    input[group].forEach((item,i)=>{
       const c={id:group+String(i+1).padStart(2,'0'),...pipe.prose(item),
        trace:{family:item.family,zones:item.zones,evidence:[],solver:group==='B'?'3.1':'3.2'}};
       if(!c.trace.family?.trim()||!Array.isArray(c.trace.zones)||!c.trace.zones.length||c.trace.zones.some(z=>typeof z!=='string'||!z.trim()))
        throw Error('缺少概念主题或部位');
       cards.push(c);
    });
 }
 return trial({cards,skipped:[],title:input.title,brief:{constraints:input.keep,prior:{rules:[]},questions:[]}},input.order);
}
function batch(){
 if(process.env.FORMLAB_STUDY)return study(JSON.parse(fs.readFileSync(process.env.FORMLAB_STUDY,'utf8')));
 const brief=pipe.plan(),baseline=require('./baseline')();
 const {selected,skipped}=pipe.develop({brief,count:baseline.length});
 return trial({cards:[...baseline,...selected],skipped,title:require('../contexts').station.name,brief},require('./order.json'));
}
function prepare(input){
 const numbers=group=>input[group].map((_,i)=>({id:group+String(i+1).padStart(2,'0')}));
 const output={...input,order:freshOrder([...numbers('B'),...numbers('N')])};
 study(output);return output;
}
function example(){
 const {pack,cards}=batch();
 const group=g=>cards.filter(c=>c.id[0]===g).map(c=>({...pipe.prose(c),family:c.trace.family,zones:c.trace.zones}));
 return {title:pack.title,keep:pack.keep,B:group('B'),N:group('N')};
}
function page(pack){
 const api=fs.readFileSync(require.resolve('./review'),'utf8').split('// No private mapping')[0];
 const script='const R=(()=>{'+api+'\nreturn {axes,fields,choices,intents,initial,check,complete};})();\n('+
   require('./app').toString()+')(R,'+JSON.stringify(pack).replaceAll('<','\\u003c')+');';
 return '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<meta name="referrer" content="no-referrer"><title>FormLab · 设计概念盲评</title><style>'+fs.readFileSync(path.join(__dirname,'style.css'),'utf8')+'</style></head>'+
  '<body><header></header><div class="wrap"><main></main></div><input hidden type="file" id="file" accept=".json,application/json"><dialog></dialog><div role="status" id="toast" hidden></div><noscript>下载文件，用启用 JavaScript 的浏览器打开。</noscript><script>'+script+'</script></body></html>';
}
function build(){
 const data=batch(),{cards,skipped,pack,key,brief,commitment}=data;
 const publicDir=path.join(__dirname,'../../dist'),privateDir=path.join(__dirname,'../../release/study32');
 fs.mkdirSync(publicDir,{recursive:true});fs.mkdirSync(privateDir,{recursive:true});
 const graph=memory.buildGraph([...cards,...skipped],brief.prior.rules);
 fs.writeFileSync(path.join(publicDir,'blind.html'),page(pack));
 fs.writeFileSync(path.join(publicDir,'debrief32.html'),require('./debrief')(pack,key,cards));
 fs.writeFileSync(path.join(privateDir,'frozen.json'),json(data));
 fs.writeFileSync(path.join(privateDir,'lineage.json'),json(graph));
 console.log('FormLab 3.2',pack.id,commitment,graph.nodes.length,'nodes',graph.edges.length,'edges');
}
module.exports={batch,build,page,prepare,study,example};
if(require.main===module)build();
