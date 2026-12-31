'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {figure}=require('../src/v4/figure');
const {generate}=require('../src/v4/geometry');
const product={fixed:{bodyWidth:3500,bodyDepth:5600,totalHeight:4400,doorWidth:2500,doorHeight:3200,
  sidePanelHeight:900,sidePanelWidth:1300,canopyProjection:1100,roofSlopeDeg:8}};
const cards=generate({product,intent:'scale'});
const roof=(svg,id)=>svg.match(new RegExp('<g data-roof="'+id+'"><polygon points="([^"]+)'))[1]
  .split(' ').map(point=>point.split(',').map(Number));
const clean=svg=>svg.replace(/f\d+(?=clip|top|rear|door|shell|side|glass|blur)/g,'f');

test('4.0 轴测高顶、坡折、低顶共边，背向观察者的陡坡不穿墙',()=>{
  const svg=figure(cards[0],product);
  const upper=roof(svg,'front'),slope=roof(svg,'slope'),rear=roof(svg,'rear');
  assert.deepEqual(upper[3],slope[0]);
  assert.deepEqual(upper[2],slope[1]);
  assert.deepEqual(slope[3],rear[0]);
  assert.deepEqual(slope[2],rear[1]);
  const run=(slope[3][0]-slope[0][0])/.612;
  assert.ok(Math.abs((slope[3][1]-slope[0][1])/run+.207-Math.tan(8*Math.PI/180))<1e-8);
  const steep=figure(cards[0],{fixed:{...product.fixed,roofSlopeDeg:51}});
  assert.ok(!steep.includes('data-roof="slope"'));
  assert.ok(steep.indexOf('data-roof="rear"')<steep.indexOf('transform="matrix'));
  assert.ok(roof(steep,'rear')[0][0]>roof(steep,'front')[3][0]);
});

test('4.0 关闭、半开、全开时卷帘递减，三个视图无负尺寸',()=>{
  for(const mode of ['front','iso','side'])for(const card of cards){
    const heights=[0,.5,1].map(d=>{
      const s=figure(card,product,mode,false,d,true);
      assert.doesNotMatch(s,/NaN|Infinity|undefined|(?:height|width)="-|#fa642b|#ff9960|#bc4119/);
      return Number(s.match(/data-part="shutter"><rect [^>]*height="([^"]+)"/)?.[1]||0);
    });
    if(mode==='side')assert.deepEqual(heights,[0,0,0]);
    else assert.deepEqual(heights,[157,77,0]);
  }
});

test('4.0 盲评剖面影响几何，移除可选部位后不再绘制该剖面',()=>{
  const first=cards.find(c=>c.id==='span'),changed=structuredClone(first);
  changed.profiles[0].stations[2].ratio=.72;
  const draw=c=>clean(figure(c,product,'iso',false,0,true));
  assert.notEqual(draw(changed),draw(first));
  assert.match(draw(first),/data-cut="control"/);
  const noControl=generate({product,intent:'scale',limits:{control:0}}).find(c=>c.id==='span');
  assert.doesNotMatch(draw(noControl),/data-cut="control"/);
  assert.equal(new Set(cards.map(draw)).size,cards.length);
});
