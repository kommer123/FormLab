'use strict';
const createModel=require('./src/engine');
const data={goals:require('./src/goals.json'),principles:require('./src/principles.json'),ops:require('./src/ops.json'),
  ...require('./src/contexts'),evidence:require('./src/evidence'),caseStudies:require('./src/cases.json')};
const model=createModel(data,require('./src/profiles'));
module.exports=model;
if(require.main===module){
  const {tasks,verify}=require('./src/verify');
  try{
    const args=process.argv.slice(2);
    if(args[0]==='--verify')console.log(JSON.stringify(verify(model),null,2));
    else if(args[0]==='--graph')console.log(JSON.stringify({...model.data,edges:model.edges},null,2));
    else{
      const x=args[0]?JSON.parse(require('fs').readFileSync(args[0],'utf8')):tasks[0];
      const r=model.derive(x);
      console.log(args.includes('--text')?model.brief(r):JSON.stringify(r,null,2));
    }
  }catch(e){console.error(e.message);process.exitCode=1}
}
