'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const create=require('../server32');
test('整机、对照和早期盲评共同运行，服务器仅返回指定页面',async t=>{
  const app=create();
  await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
  t.after(()=>app.close());
  const link='http://127.0.0.1:'+app.address().port;
  for(const path of ['/','/whole.html?review=1','/whole.html?explore=1','/blind.html','/debrief32.html','/trial.html']){
    const r=await fetch(link+path);
    assert.equal(r.status,200);
    assert.match(r.headers.get('cache-control'),/no-store/);
    const html=await r.text();assert.ok(html.length>6000);
    if(path==='/'||path.startsWith('/whole')){
     assert.match(html,/FormLab 4.0/);
     assert.doesNotMatch(html,/<script src=|<iframe|fetch\(/);
    }
  }
  for(const path of ['/src/v4/core.js','/.git/config','/private/whole4.json','/package.json']){
    assert.equal((await fetch(link+path)).status,404);
  }
  assert.equal((await fetch(link+'/',{method:'POST'})).status,404);
});
