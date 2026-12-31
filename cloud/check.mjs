// Offline acceptance check. SQLite implements the D1 subset this project uses.
// There is no access to the owner's site or local FormLab database.
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import journal from '../src/v41/journal.js'
import engine from '../src/v41/derive.js'
import './build.mjs'
const {default:worker}=await import('../dist/cloud/index.mjs')
const key=randomBytes(32).toString('hex')
function local(){
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync(new URL('./migrations/0001_workspace.sql',import.meta.url),'utf8'))
 const files=new Map()
 return {FORMLAB_PASSWORD:key,close:()=>db.close(),DB:{
  prepare(sql){
   const s=db.prepare(sql)
   return {bind(...args){
    const p=Object.fromEntries(args.map((x,i)=>[String(i+1),x]))
    return {async all(){return {results:s.all(p)}},async run(){return {meta:s.run(p)}}}
   },async all(){return {results:s.all()}}}
  }
 },BUCKET:{async get(k){return files.get(k)},async put(k,body,meta){files.set(k,{body,...meta})}}}
}
const host='https://formlab.example.org',prefix='/api/v5/'
let env=local(),version=0,csrf=''
function send(path,method='GET',body,headers={}){
 return worker.fetch(new Request(host+path,{method,body,headers:{
  origin:host,authorization:'Basic '+btoa('formlab:'+key),
  'x-formlab-csrf':csrf,'x-formlab-revision':String(version),'content-type':'application/json',...headers
 }}),env)
}
async function call(path,body,code=200,method=body?'POST':'GET',headers={}){
 const r=await send(prefix+path,method,body instanceof Uint8Array?body:body?JSON.stringify(body):undefined,headers)
 const d=await r.json()
 assert.equal(r.status,code,path+' '+(d.error||r.status))
 if(d.memory){version=d.memory.version;csrf=d.csrf||csrf}
 return d
}
assert.equal((await worker.fetch(new Request(host),{})).status,503)
for(const p of ['/','/archive','/lab41.html','/app.js','/style.css','/health','/legacy/whole.html','/legacy/blind.html','/api/v5/state']){
 assert.equal((await send(p,'GET',null,{authorization:''})).status,401)
 assert.equal((await send(p)).status,200)
}
const s=await call('state')
assert.equal(s.memory.rows,0)
assert.equal(s.rounds.length,0)
const input={brief:'入口稳重，侧面轻盈',count:3,primary:'stable',secondary:'light',images:false,memory:true}
await call('design',input,403,'POST',{origin:'https://other.example.org'})
await call('design',input,403,'POST',{'x-formlab-csrf':'wrong'})
const b=await call('design',input,201)
assert.equal(b.cards.length,3)
const path='rounds/'+b.id+'/image/'+b.cards[0].id
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a9tIAAAAASUVORK5CYII=','base64')
await call(path,png,415,'POST',{'content-type':'image/jpeg'})
await call(path,png,201,'POST',{'content-type':'image/png'})
assert.deepEqual(Buffer.from(await (await send(prefix+path)).arrayBuffer()),png)
await call(path,png,409,'POST',{'content-type':'image/png'})
const [a,z]=b.cards
const ratings=Object.fromEntries(b.cards.map((c,i)=>[c.id,{concept:i?5:1,form:i?5:1,quality:2,star:i===1,marks:[]}]))
ratings[a.id].marks=[{effect:'shallower',field:'section',intent:'change',zone:a.zones[0],transfer:true,text:'试验缩进',x:.44,y:.22},{effect:'note',field:'detail',intent:'keep',zone:a.zones[0],transfer:false,text:'仅限本轮测试',x:.9,y:.7}]
const review={ratings,pairs:[{left:a.id,right:z.id,choice:'right'}],winner:z.id}
const target='rounds/'+b.id+'/review'
const result=await call(target,review)
assert.equal(result.memory.rows,3)
assert.equal(result.memory.transfers,1)
assert.equal((await call('state')).memory.latest.text,result.impact)
assert(!JSON.stringify(await call('history')).includes('仅限本轮测试'))
await call(target,review,409,'POST',{'x-formlab-revision':'0'})
assert((await call(target,review)).duplicate)
const backup=await call('backup')
assert.equal(backup.reviews.length,1)
assert.equal((await call(target,null,200,'DELETE')).memory.rows,0)
env.close()
env=local()
await call('state')
assert.equal((await call('import',{packet:backup})).memory.rows,3)
assert((await call('import',{packet:backup})).duplicate)
const out=engine.derive(),draft=journal.freeze(out,'v41-test-legacy')
for(const c of out.selected)draft.review.ratings[c.id]={read:'测试',concept:3,form:4,star:false,notes:''}
draft.review.winner='none'
const packet=journal.commit({...journal.fresh(),draft})
const response=await call('import',{packet})
assert.equal(response.memory.rows,3+out.selected.length)
await call('rounds/'+draft.id+'/review',null,200,'DELETE')
const withdrawn=await call('backup')
env.close()
env=local()
await call('state')
assert.equal((await call('import',{packet:withdrawn})).memory.rows,3)
assert.equal((await call('rounds/'+draft.id)).review,null)
env.close()
console.log('Cloud bundle, access, uploads, learning, 4.1 imports, rollback and restore OK')
