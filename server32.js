'use strict';
// A private web server. No directory listings, file uploads or persistent server-side votes.
const http=require('node:http');
const {batch,page}=require('./src/v32/build');
const debrief=require('./src/v32/debrief');
function create(){
 const {pack,key,cards}=batch();
 const routes=new Map([['/lab41.html',require('./src/v41/build').page()],['/trial.html',require('./src/v4/trial').page()],['/whole.html',require('./src/v4/build').page()],['/blind.html',page(pack)],['/debrief32.html',debrief(pack,key,cards)]]);
 return http.createServer((req,res)=>{
   const path=req.url.split('?')[0];
   const body=routes.get(path==='/'?'/lab41.html':path);
   if(!body||!['GET','HEAD'].includes(req.method)){res.writeHead(404);res.end();return}
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private,no-store',
     'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
     'Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'"});
   res.end(req.method==='HEAD'?undefined:body);
 });
}
if(require.main===module){
 const port=Number(process.env.PORT||3000),host=process.env.HOST||'127.0.0.1';
 create().listen(port,host,()=>console.log('FormLab 4.1 · http://'+host+':'+port+'/'));
}
module.exports=create;
