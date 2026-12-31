'use strict';
// A build checkpoint. Personal inputs only exist on the private checkout.
// The server never reads arbitrary paths supplied by browsers.
const fs = require('node:fs'), path = require('node:path');
const model = require('../..');
function load() {
  const {station}=model.data;
  const file=path.resolve(__dirname,'../../private/whole4.json');
  const prior=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{seeds:[],marks:[],rules:[]};
  const parts={entry:'门柱',control:'操作区',side:'侧面信息板',base:'下护板',canopy:'前檐'};
  for(const [z,p] of Object.entries(prior.parts||{})) if(Object.hasOwn(parts,z)) parts[z]=p;
  const project={name:station.name,parts,keep:station.keep,fixed:station.fixed,source:station.source,zones:station.zones,
    id:'bay-'+Object.values(station.fixed).join('-').replaceAll('.','_')};
  return {project,prior};
}
module.exports=load;
