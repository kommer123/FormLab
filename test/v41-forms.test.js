'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {project} = require('../src/v4/core');
const {generate} = require('../src/v41/forms');
const goals = ['stable','light','order','open','care','precise'];
const zones = ['entry','side','base','control','canopy'];
const variants = (primary, secondary, limits, p=project) =>
  generate({project:p, limits, goal:{primary,secondary}});

test('4.1 / one target, different whole forms and traceable choices',()=>{
  const {candidates,skipped} = generate({project});
  assert.equal(skipped.length,0);
  assert.ok(new Set(candidates.map(c=>c.family)).size >= 6);
  assert.equal(candidates.length,new Set(candidates.map(c=>c.id)).size);
  assert.equal(candidates.length,new Set(candidates.map(c=>JSON.stringify(c.signature))).size);
  assert.equal(candidates.length,new Set(candidates.map(c=>JSON.stringify(c.profiles.map(p=>[p.zone,p.stations])))).size);
  for (const key of ['axis','focus','group','junction','ground','return','accent']) {
    const n=new Set(candidates.map(c=>c.signature[key])).size;
    assert.ok(n>=2 && n<candidates.length,key);
  }
  for (const c of candidates) {
    assert.ok(candidates.some(b=>b.id!==c.id && b.family===c.family && b.mass!==c.mass));
    for (const key of ['idea','pose','mass','proportion','section','surface','detail','tradeoff','test','riskReason'])
      assert.ok(c[key]?.length>6,c.id+key);
    assert.ok(c.risk>0&&c.risk<=1);
    assert.ok(c.traits.length>=2 && c.traits.length<=5);
    assert.ok(['scale','clean','weight','calm','motion'].includes(c.intent));
    assert.ok(['operator','street','service','driver'].includes(c.view));
    assert.ok(['nest','span','pair','rail','float','fold','panel','mouth'].includes(c.root));
    for(const g of goals) {
      assert.ok(c.fit[g]>=0 && c.fit[g]<=1);
      assert.ok(c.fitReasons[g]?.length>5);
    }
    assert.equal(c.profiles.length,new Set(c.zones).size);
    assert.deepEqual(c.zones,c.profiles.map(p=>p.zone));
    assert.ok(c.profiles.every(p=>p.depth===null && p.stations.every(s=>s.mm===null)));
  }
});

test('4.1 / each of the 30 ordered targets acts on the sections',()=>{
  const limits=Object.fromEntries(zones.map((z,i)=>[z,1.5+i]));
  const fingerprints=new Set();
  for (const primary of goals) for(const secondary of goals) if(primary!==secondary){
    const {candidates}=variants(primary,secondary,limits);
    fingerprints.add(JSON.stringify(candidates.map(c=>c.profiles.map(p=>p.stations))));
    for(const c of candidates){
      for(const p of c.profiles) {
        const ss=p.stations;
        assert.equal(ss[0].u,0);
        assert.equal(ss.at(-1).u,1);
        assert.equal(p.depth, limits[p.zone]);
        assert.ok(p.peak>0);
        for(const [i,s] of ss.entries()){
          assert.ok(i===0 || s.u>ss[i-1].u);
          assert.ok(s.ratio>=0 && s.ratio<=1);
          assert.ok(s.mm>=0 && s.mm<=p.depth);
          assert.ok(Math.abs(p.depth*s.ratio-s.mm)<0.00101);
        }
      }
    }
  }
  assert.equal(fingerprints.size,30);
});

test('4.1 / zero allowance removes whole combinations, limits never mutate',()=>{
  const {candidates}=generate({project});
  for(const z of zones){
    const {candidates:valid,skipped}=generate({project,limits:Object.freeze({[z]:0})});
    assert.ok(valid.length<candidates.length && valid.length>0);
    assert.equal(valid.length+skipped.length,candidates.length);
    assert.ok(valid.every(c=>!c.zones.includes(z)));
    assert.ok(skipped.every(c=>c.reason));
  }
  assert.deepEqual(generate({project,limits:Object.fromEntries(zones.map(z=>[z,0]))}).candidates,[]);
  for (const n of [-1,NaN,'2',Infinity]) assert.throws(()=>generate({project,limits:{base:n}}));
  assert.throws(()=>generate({project,limits:{wall:20}}));
  assert.throws(()=>variants('care','care'));
  assert.throws(()=>variants('invalid','precise'));
});

test('4.1 / dimensions come from the active project, no borrowed clearances',()=>{
  const p={...project,fixed:{...project.fixed,canopyProjection:0,doorWidth:project.fixed.bodyWidth}};
  const {candidates,skipped}=generate({project:p});
  assert.ok(candidates.length>0 && skipped.length>0);
  assert.ok(candidates.every(c=>!c.zones.includes('canopy') && !c.zones.includes('entry')));
  assert.throws(()=>generate({project:{...project,fixed:{...project.fixed,doorWidth:project.fixed.bodyWidth+1}}}));
});

test('4.1 / review-driven edits refresh fit, risk and measurements without stacking changes',()=>{
  const {revise}=require('../src/v4/revision');
  const {refresh}=require('../src/v41/forms');
  const candidate=generate({project,limits:{base:100}}).candidates.find(c=>c.profiles[0].zone==='base');
  const edited=revise(candidate,[{cardId:candidate.id,zone:'base',intent:'change',effect:'shallower'}],project.parts);
  const next=refresh(edited);
  assert.equal(refresh(candidate),candidate);
  assert.notDeepEqual(next.fit,candidate.fit);
  assert.ok(next.risk<candidate.risk);
  assert.ok(next.section.includes(next.profiles[0].peak+' mm'));
  assert.ok(!next.section.includes(candidate.profiles[0].peak+' mm'));
  assert.deepEqual(refresh(next),next);
});

test('4.1 / a changed goal can replace a companion fold without changing the family',()=>{
  const a=variants('stable','light').candidates;
  const b=variants('order','open').candidates;
  assert.ok(a.some(c=>c.zones.join()!==b.find(k=>k.id===c.id).zones.join()));
  assert.equal(a.length,b.length);
  const z=a.find(c=>c.zones.length===3);
  const blocked=variants('stable','light',{[z.zones[2]]:0}).candidates;
  assert.ok(blocked.find(c=>c.id===z.id && !c.zones.includes(z.zones[2])));
});
