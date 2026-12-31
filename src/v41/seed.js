'use strict';
// Only the project owner's local build may contain an earlier named review.
const fs=require('node:fs'),path=require('node:path');
const file=path.resolve(__dirname,'../../private/seed41.json');
module.exports=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{definition:null,fallback:null};
