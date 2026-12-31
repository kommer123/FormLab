'use strict';
const fs=require('node:fs'),j=require('./journal'),D=require('./derive'),{project}=require('../v4/core');
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
function run([task='audit',file,setup]){
 if(task==='example')return D.options();
 if(!['audit','derive','grid'].includes(task))throw Error('请选择 audit、derive、grid 或 example');
 const b=file&&file!=='-'?j.ingest(j.fresh(),read(file)):j.fresh();
 if(setup)b.opts=D.options(read(setup));
 const {out,rounds,warnings,validation,forecasts,impact}=j.inspect(b);
 if(task==='grid'){
   const tests=[];
   for(const a of Object.keys(D.names))for(const b of Object.keys(D.names)){
     if(a===b)continue;
     const d=D.derive({...out.opts,primary:a,secondary:b,title:''},rounds);
     tests.push({primary:a,secondary:b,pool:d.ranked.length,selected:d.selected.length,
       leader:d.selected[0]?.id||null,minChanges:d.comparisons.length?Math.min(...d.comparisons.map(c=>c.changes)):null});
   }
   return tests;
 }
 const stats={project:project.name,keep:project.keep,settings:out.opts,counts:{rounds:rounds.length,rows:out.rows.length,
   transfers:out.transfers.length,candidates:out.ranked.length,families:new Set(out.ranked.map(c=>c.family)).size,
   moved:out.changed},warnings,validation,forecasts,impact,decision:out.decision,leaders:out.leaders,uncertain:out.uncertain,comparisons:out.comparisons,skipped:out.skipped};
 if(task==='derive')return {...stats,selected:out.selected,candidates:out.ranked};
 return {...stats,selected:out.selected.map(c=>c.id),ranking:out.ranked.map(c=>[c.id,c.title,c.before,c.rank,c.base,c.adjustment,c.score])};
}
if(require.main===module)try{
 console.log(JSON.stringify(run(process.argv.slice(2)),null,2));
}catch(e){console.error(e.message);process.exitCode=1}
module.exports={run};
