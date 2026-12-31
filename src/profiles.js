'use strict';

/**
 * Example sections in local coordinates. u runs along W (left to right)
 * or H (top to bottom). z=0 is flush, z=1 uses the full inward allowance.
 * These are geometric hypotheses, not measured sections or tool paths.
 * t is the native level from ops.json, not a level index.
 */
function sampleProfile(opId, t, limits = {}) {
  const longitudinal = ['D06','D15','E07','E08'];
  const axis = longitudinal.includes(opId) ? 'H' : 'W';
  const supported = /^(?:B0[24]|C02|D(?:0[1-9]|1[0-5])|E(?:0[1345678]|1[014]))$/;
  if (typeof opId !== 'string' || !supported.test(opId)) return null;

  let basis = (axis === 'W' ? '横向从左到右' : '纵向从上到下') + '，z 为向内退量与 D 的比值。';
  let warning = '';
  const fail = why => ({axis,basis,points:[],warning:why});
  if (limits?.D === 0) return fail('可用退深 D 为零，不能执行内退。');
  if (!limits || ['W','H','D'].some(k=>limits[k]!=null &&
      (!Number.isFinite(limits[k]) || limits[k] <= 0))) {
    return fail('局部尺寸须为正的毫米数或留空。');
  }
  if (!Number.isFinite(t) || t<=0 || (opId==='E11' ? t>90 : t>=1)) {
    return fail('参数超出该截面允许的范围。');
  }

  // Circular arcs have to be constructed in physical space, not on the
  // unit square. All other profiles can be specified in affine coordinates.
  const needRatio = ['B02','D01','D03','D05','D06','D13','E05','E11'].includes(opId);
  let ratio;  // D / (W or H)
  if (needRatio) {
    if (limits[axis]==null || limits.D==null) {
      ratio = 0.2;
      warning = '尺寸未齐，仅按示例比例 ' + axis + '∶D = 5∶1 采样，实际圆弧须复算。';
      basis += '示例比例 ' + axis + '∶D = 5∶1。';
    } else ratio = limits.D / limits[axis];
    if (!Number.isFinite(ratio) || ratio<=0) return fail('局部尺寸比例超出计算范围。');
  }

  const points = [];
  const add = (u,z) => {
    const last=points[points.length-1];
    if (last && Math.abs(u-last[0])<1e-13 && Math.abs(z-last[1])<1e-13) return;
    points.push([u,z]);
  };
  function piece(n,fn) {
    for(let i=0;i<=n;i++) add(...fn(i/n));
  }
  function line(a,b,n=4) {
    piece(n,q=>[a[0]+(b[0]-a[0])*q,a[1]+(b[1]-a[1])*q]);
  }
  function fold(knots) {
    const n=Math.ceil(32/(knots.length-1));
    for(let i=1;i<knots.length;i++) line(knots[i-1],knots[i],n);
  }
  const smooth=q=>q*q*(3-2*q);
  const quintic=q=>q*q*q*(10+q*(6*q-15));
  const cubic=(a,b,c,d,q)=>a*(1-q)**3+3*b*q*(1-q)**2+3*c*q*q*(1-q)+d*q**3;
  // A circular segment from a to b, with the horizontal tangent at a or b.
  // Half-angle identities avoid subtracting near-equal cosines for shallow arcs.
  let badArc=false;
  function arc(a,b,horizontalAtStart,n=16) {
    const rise=Math.abs(b[1]-a[1])*ratio;
    const run=b[0]-a[0];
    if (!(run>0 && rise>0 && rise<=run+1e-14)) {badArc=true;return;}
    const angle=2*Math.atan(rise/run);
    if (!angle) {badArc=true;return;}
    piece(n,q=>{
      const f=horizontalAtStart?q:1-q;
      const x=Math.sin(f*angle)/Math.sin(angle);
      const y=(Math.sin(f*angle/2)/Math.sin(angle/2))**2;
      return [a[0]+run*(horizontalAtStart?x:1-x),a[1]+(b[1]-a[1])*(horizontalAtStart?y:1-y)];
    });
  }
  function bowl(left,right,base,center) {
    const mid=(left+right)/2;
    arc([left,base],[mid,center],false);
    arc([mid,center],[right,base],true);
  }
  // A tangent S-connection of two equal arcs through the midpoint.
  function biarc(a,b) {
    const m=[(a[0]+b[0])/2,(a[1]+b[1])/2];
    arc(a,m,true,12);
    arc(m,b,false,12);
  }
  const mirror=(x,z)=>[1-x,z];

  switch(opId) {
  case 'B02':
    basis+='整宽为弦，弦两端齐平，弧底深 tD。';
    bowl(0,1,0,t);
    break;
  case 'B04':
    basis+='以远端为起点，在饰面内单向后撤至 tD，止于功能边之前。';
    fold([[0,0],[1,t]]);
    break;
  case 'C02':
    basis+='对称双坡，外缘齐平，谷线位于半宽，退深 tD。';
    fold([[0,0],[.5,t],[1,0]]);
    break;
  case 'D01':
    basis+='整宽为弦，弦线在 D 处。拱高 tD，峰顶仍内退 (1−t)D。';
    bowl(0,1,1,1-t);
    break;
  case 'D02': {
    basis+='两段三次贝塞尔从 0.5D 收至齐平峰顶，峰顶两侧水平切柄长 tW。';
    if(t>=.4) return fail('切柄越过固定端控制点，须缩短切柄。');
    const half=q=>[cubic(0,.1,.5-t,.5,q),.5*(1-smooth(q))];
    piece(24,half);
    piece(24,q=>mirror(...half(1-q)));
    break;
  }
  case 'D03':
    basis+='两端固定在 0.5D。两圆弧在 tW 处的齐平峰顶共水平切线，曲率可不同。';
    arc([0,.5],[t,0],false,24);
    arc([t,0],[1,.5],true,24);
    break;
  case 'D04':
    basis+='两侧端点退深 0.5D，齐平折脊位于 tW。';
    fold([[0,.5],[t,0],[1,.5]]);
    break;
  case 'D05':
    basis+='两侧各留 0.1W 原面。中部圆弧的弦宽 0.8W，矢深 tD。';
    line([0,0],[.1,0]);
    bowl(.1,.9,0,t);
    line([.9,0],[1,0]);
    break;
  case 'D06': {
    basis+='槽弦长 0.5H，深 0.25D。下沿齐平托唇高 tH，槽随唇上移。';
    if(t>=.5) return fail('托唇与槽口高度之和过大。');
    const l=.5-t, r=1-t;
    line([0,0],[l,0]);
    bowl(l,r,0,.25);
    line([r,0],[1,0]);
    break;
  }
  case 'D07':
    basis+='槽口宽 0.8W，深 0.5D，平底宽度为槽口宽的 t 倍。';
    fold([[0,0],[.1,0],[.5-.4*t,.5],[.5+.4*t,.5],[.9,0],[1,0]]);
    break;
  case 'D08':
    basis+='取内眶横向中剖线，内框宽 tW，深 0.5D，两斜面等宽。';
    fold([[0,0],[.5-t/2,.5],[.5+t/2,.5],[1,0]]);
    break;
  case 'D09':
    basis+='沿翼缘内侧从根部到末端取样，回深从 0.6D 线性降至 0.6tD。外缘保持齐平。';
    fold([[0,.6],[1,.6*t]]);
    break;
  case 'D10':
    basis+='沿槽底中线由齐平处渐降至 tD，末段 0.1W 斜面收口。';
    fold([[0,0],[.9,t],[1,0]]);
    break;
  case 'D11': {
    basis+='两脊宽各 0.04W，中心距 tW。两边斜肩各宽 0.06W，谷底深 0.5D。';
    if(t<=.16 || t>=.84) return fail('双脊斜肩相交或超出横向余量。');
    const a=.5-t/2,b=.5+t/2;
    fold([[0,.5],[a-.08,.5],[a-.02,0],[a+.02,0],[a+.08,.5],
          [b-.08,.5],[b-.02,0],[b+.02,0],[b+.08,.5],[1,.5]]);
    break;
  }
  case 'D12':
    basis+='中台宽 tW 并保持齐平，两等长折面向两端落至 0.5D。';
    fold([[0,.5],[.5-t/2,0],[.5+t/2,0],[1,.5]]);
    break;
  case 'D13': {
    basis+='平底宽 tW，深 0.4D。两端各留 0.05W，双圆弧反向共切过渡。';
    if(t>=.9) return fail('平底宽度没有为两侧圆弧留出空间。');
    line([0,0],[.05,0]);
    biarc([.05,0],[.5-t/2,.4]);
    line([.5-t/2,.4],[.5+t/2,.4]);
    biarc([.5+t/2,.4],[.95,0]);
    line([.95,0],[1,0]);
    break;
  }
  case 'D14': {
    basis+='取放样中点横剖面。端宽 W，中点腰宽 tW，余弦脊从 0.5D 抬至齐平。此剖面不代表整段放样。';
    const l=(1-t)/2, r=1-l;
    line([0,.5],[l,.5]);
    piece(32,q=>[l+t*q,.25*(1+Math.cos(2*Math.PI*q))]);
    line([r,.5],[1,.5]);
    break;
  }
  case 'D15':
    basis+='两段三次缓动在 tH 处水平相切，最大深度 0.6D，两端齐平。';
    piece(24,q=>[t*q,.6*smooth(q)]);
    piece(24,q=>[t+(1-t)*q,.6*smooth(1-q)]);
    break;
  case 'E01':
    basis+='两端水平切柄长 tW，三次贝塞尔连接齐平面与 0.5D 层面。';
    if(t>.5) return fail('切柄相交，请减小切柄长度。');
    piece(48,q=>[cubic(0,t,1-t,1,q),.5*smooth(q)]);
    break;
  case 'E03':
    basis+='中置五次过渡跨度 tW，连接两侧平面，落差 0.5D。';
    line([0,0],[(1-t)/2,0]);
    piece(40,q=>[(1-t)/2+t*q,.5*quintic(q)]);
    line([(1+t)/2,.5],[1,.5]);
    break;
  case 'E04':
    basis+='在 0.5D 处以两段五次曲线相接至齐平峰顶。冠面宽 tW。';
    line([0,.5],[(1-t)/2,.5]);
    piece(20,q=>[(1-t)/2+t/2*q,.5*quintic(1-q)]);
    piece(20,q=>[.5+t/2*q,.5*quintic(q)]);
    line([(1+t)/2,.5],[1,.5]);
    break;
  case 'E05':
    basis+='跨度 tW 内反向双弧于中点共切，固定前后平面落差 0.4D。';
    line([0,0],[(1-t)/2,0]);
    biarc([(1-t)/2,0],[(1+t)/2,.4]);
    line([(1+t)/2,.4],[1,.4]);
    break;
  case 'E06':
    basis+='中心段宽 tW。沿带长从 0.4D 起先凹至 0.8D，再凸至齐平。';
    line([0,.4],[(1-t)/2,.4]);
    piece(48,q=>[(1-t)/2+t*q,.4*(1+Math.sin(2*Math.PI*q))]);
    line([(1+t)/2,.4],[1,.4]);
    break;
  case 'E07':
  case 'E08': {
    const crest = opId==='E07';
    basis+=crest ? '沿脊顶纵剖，末段 tH 内由齐平脊顶降至 0.5D 基面。' :
      '沿折痕槽底纵剖，末端 tH 内折宽与斜率同步衰减，深度由 0.5D 归零。';
    const start=crest ? 0 : .5;
    line([0,start],[1-t,start]);
    piece(32,q=>[1-t+t*q,crest ? .5*smooth(q) : .5*(1-smooth(q))**2]);
    break;
  }
  case 'E10':
    basis+='过矩形中心横剖，周边退深 0.6D。抬升 tD 至中心尖顶。';
    if(t>.6) return fail('抬升会超出齐平面。');
    fold([[0,.6],[.5,.6-t],[1,.6]]);
    break;
  case 'E11': {
    basis+='以 0.2W 为固定半径，从水平面向内卷 t°，圆弧末端为自由边。';
    const theta=t*Math.PI/180;
    const run=.2*Math.sin(theta);
    const drop=.4*Math.sin(theta/2)**2/ratio;
    if(drop>1) return fail('给定转角与示例半径所需退深超过 D，请减小半径或转角。');
    line([0,0],[1-run,0]);
    arc([1-run,0],[1,drop],true,36);
    break;
  }
  case 'E14':
    basis+='居中齐平直段宽 tW，向两端以五次缓接退至 0.5D。';
    piece(24,q=>[(1-t)/2*q,.5*quintic(1-q)]);
    line([(1-t)/2,0],[(1+t)/2,0]);
    piece(24,q=>[(1+t)/2+(1-t)/2*q,.5*quintic(q)]);
    break;
  default:return null;
  }
  if (badArc) return fail('矢高超过可用半弦或圆弧无法构成单值截面，请减小深度或增加跨度。');
  // Only remove roundoff at the boundary. Never clip an infeasible profile.
  for(let i=0;i<points.length;i++) {
    for(let j=0;j<2;j++) {
      const v=points[i][j];
      if(!Number.isFinite(v)||v< -1e-12||v>1+1e-12) return fail('剖面超出局部许可边界。');
      points[i][j]=Math.min(1,Math.max(0,v));
    }
    if(i && points[i][0]<=points[i-1][0]) return fail('采样点回折，不能作单值截面。');
  }
  return {axis,basis,points,warning};
}

if(typeof module!=='undefined')module.exports=sampleProfile;
