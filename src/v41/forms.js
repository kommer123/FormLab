'use strict';

// Each operation is a cross-section through ONE existing piece of trim.
// Ratios are local to that piece, never offsets of the building or its openings.
// A cue is visual evidence for a design hypothesis, not a review or a label.
const names={entry:'门柱',side:'侧板',base:'下护板',control:'操作区',canopy:'前檐'};
const targets={
  // Desired retreat by zone, width of a transition, relief of its return.
  stable:  ['稳重',   [.69,.44,.76,.36,.43], .28,.23],
  light:   ['轻盈',   [.43,.70,.61,.37,.83], .33,.15],
  order:   ['有秩序', [.53,.53,.53,.53,.53], .25,.25],
  open:    ['开放',   [.81,.55,.31,.55,.73], .40,.16],
  care:    ['好维护', [.39,.34,.49,.46,.32], .41,.21],
  precise: ['精密',   [.49,.61,.39,.72,.55], .18,.34]
};
const zones=Object.keys(names);
const ops={};
function cut(id,zone,role,from,to,shape,cues,risk){
  ops[id]={id,zone,role,from,to,shape,cues,risk};
}
cut('bridge','base','留出两头，只收中段','前端','后端','center',
  {stable:'前后两端看起来贴地',light:'长身中段下方留暗',order:'前后两端等长'},'长护板分段后，两头转折位置容易错开');
cut('heel','base','收进前段，后端不动','前端','后端','out',
  {stable:'后段保留完整厚度',light:'前端下方让开',open:'前端收脚让出入口的明面'},'长斜板前端要留出原有排水口');
cut('skirt','base','压低上边，往下放平','护板上沿','下沿','slope',
  {stable:'下护板保留一整片正面',care:'上边用斜面排水',order:'整段下沿通长等高'},'护板接缝若留水，斜面就失效');
cut('shadow','base','把下边折回去','护板上沿','下沿','in',
  {light:'底边藏到阴影里',order:'整排下沿只留一道边',precise:'折边在同一高度止住'},'内折边下方要留清洗工具的空间');
cut('ends','base','两端退进，中段保留','前端','后端','edges',
  {stable:'中段保留长而宽的落地面',light:'两端各让出一段阴影',order:'前后留出等长的空处'},'端部收窄可能挡住护板的拆装方向');
cut('pillar','entry','柱面留宽，两边窄折','柱外缘','轨道外缘','edges',
  {stable:'两柱各留宽正面',order:'两柱折边等宽',precise:'两侧各有一条清楚的棱'},'右侧固定终端会截断柱上的长棱');
cut('pull','entry','越靠门洞退得越深','柱外缘','轨道外缘','ramp',
  {open:'左右柱面朝门内打开',order:'两柱向中线对称收进',care:'整段斜面没有暗槽'},'柱内折边要避开导轨检修面');
cut('cap','entry','两根柱在上端同时退后','柱饰板中段','柱顶','in',
  {light:'檐下露出一道暗缝',order:'两根柱顶齐收',precise:'檐底和柱顶划出窄缝'},'两根柱顶的缝宽误差容易被看见');
cut('toe','entry','柱脚退到下沿之后','柱饰板中段','柱脚','in',
  {stable:'下沿从两柱前完整通过',care:'柱脚让开护板更换位置',order:'柱脚在同一高度退后'},'柱脚不能妨碍护板单独取出');
cut('turn','entry','只让右柱外半面转向侧方','右柱靠门的一边','外缘','in',
  {open:'行人先看见朝侧面转去的右柱',light:'右转角少露一块厚面'},'右柱转面须避开固定终端和手部空间');
cut('seam','entry','两柱外侧留背折边','轨道外缘','柱外缘','in',
  {order:'正面只看见一整片柱面',precise:'转过街角才露出折边',care:'接缝离开正面冲洗区'},'外折边必须能单独退出');
cut('under','canopy','檐底中央向上收','檐底左端','右端','center',
  {light:'横檐中间显薄',open:'入口上方的暗面集中到中央',order:'两端留出同宽的亮面'},'长条中部容易下垂，须核对接缝高差');
cut('edge','canopy','只把檐底前边向上折','檐底前缘','后缘','out',
  {light:'最远的檐口只剩薄边',care:'前缘少一道积灰的台阶',precise:'长檐只留一条亮棱'},'前缘折薄后需复核滴水位置');
cut('throat','canopy','檐底从前往后渐深','檐底前缘','后缘','ramp',
  {open:'檐底明暗从街边引向门口',order:'整片檐底同向转折',care:'宽斜面少藏污的夹角'},'后折处要避开检修盖与门头');
cut('wing','canopy','檐底从左向右渐薄','檐底左端','右端','ramp',
  {open:'檐底把视线引向右柱',light:'靠人一侧的檐边显薄'},'跨段斜折要逐块核对拼接高差');
cut('slot','canopy','檐底中间留窄凹面','檐底前缘','后缘','groove',
  {precise:'檐底留一条等宽暗线',order:'横向凹边贯通两柱之间',light:'暗线分开厚檐和门头'},'窄槽深处可能难以擦洗');
cut('lip','side','下框收成一道薄边','下框靠板的一边','下框外缘','in',
  {light:'下框只露薄边',order:'板底与下沿各留一条横边',precise:'下框只露一道棱'},'薄边下方仍需留出拆板位置');
cut('echo','side','侧框前边斜折接住转角','前框外缘','板面边缘','ramp',
  {open:'斜面把侧向视线送到板面',care:'前框用一面顺坡收完',order:'侧框前沿延续柱面的方向'},'侧框转角须与背后固定件脱开');
cut('halo','side','四边从外往里收一层','外框边','板面边缘','in',
  {order:'四边用同样的退台',precise:'四角内框宽度相同',light:'侧框厚度藏进内缘'},'四角拼缝需试折，不能压住背板');
cut('back','side','把侧框接缝折向背面','靠板的一边','外框背折端','in',
  {order:'侧板正面看不见接缝',care:'正面擦洗路径不中断',precise:'背折端与框外沿平行'},'背折端必须留出原来的拆卸余量');
cut('guide','control','屏旁向外渐深','终端外框外侧','饰条外边','ramp',
  {open:'屏旁留一面朝来人的斜边',care:'手边没有深槽',precise:'窄斜面止于固定框外'},'沿手指进出方向实测净空');
cut('bezel','control','屏旁留一圈窄暗缝','饰条外边','终端外框外侧','groove',
  {order:'小框重复大框的层次',precise:'屏旁内外两道边等距'},'窄缝容易积水，也可能挡住检修盖');

// A family fixes a spatial relation and a principal cut. A branch chooses
// compatible continuations on other parts and a falsifiable alternative.
const families=[
  {
    id:'crossing',root:'span',intent:'weight',view:'street',main:'bridge',metric:'length',
    signature:['纵向','下沿','两端支承','两端落地'],traits:['feet','span'],
    pose:'侧面像一跨长梁，前后两头落得实，中间显得轻。',
    mass:'下护板两头留在原面，中间一段退后。上部因此像被两端托住，实际地脚不动。',
    branches:[
      ['posts','两头落地，前面立两根宽柱','pillar','明接','直折',['split'],
        '前端的厚面沿两柱向上延伸，门口成为这跨长梁的一端。','两根柱各留一块平面，边上向里折。','柱脚与护板分开装，正面边缘对齐。',
        '柱面若太宽，入口会显窄。','从侧面遮住底部的暗面。若两头的支撑感毫无变化，这道内退就不值得做。'],
      ['beam','上下一起收中间','under','隔开','平折',['rhythm'],
        '檐底也只收中央，正面和侧面各有一处长跨。','长边用直板，两端各接一段短斜面。','檐底两头的平段分别对准左右柱。',
        '两道长暗面容易抢走门口的注意力。','从前侧斜看，若先看见两道缺口，缩短檐底退进的一段。']
    ]
  },
  {
    id:'apron',root:'rail',intent:'clean',view:'service',main:'skirt',metric:'length',
    signature:['横向','下沿','上下分层','整段落地'],traits:['band','wrap'],
    pose:'把容易沾水的下半部连成一片，整机像稳稳坐在同一条宽边上。',
    mass:'下护板正面不动，上沿退成斜面。护板各自可拆，远看仍是一整条。',
    branches:[
      ['lap','一条宽边从柱脚前过去','toe','叠接','斜折',['depth'],
        '两根柱的末端藏到宽边后面，整机的横向分界延续到门洞两侧。','斜面接竖面，别在柱脚做水平搁台。','柱脚与护板只在视觉上重叠，装配时各自退出。',
        '柱脚退得太深会像断了一节。','把中间一块护板单独取下，再装回，检查长边和冲水路径。'],
      ['shelf','下方厚实，板底轻轻挑起','lip','隔开','平折',['rhythm'],
        '侧框下边也向内收，但只露出一条细边，一宽一窄沿侧身排开。','下方保留大平面，上方只用一道短折。','侧框和护板各自收头，之间不加连接件。',
        '两条边若一样抢眼，侧身会被切成三层。','退远看，若先看见两条等重的横线，就缩小上面一条的折面。']
    ]
  },
  {
    id:'reach',root:'float',intent:'weight',view:'street',main:'heel',metric:'reach',
    signature:['纵向','前檐','前后错开','后段落地'],traits:['span','offset'],
    pose:'侧看重心靠后。后段像站住了，前段顺着原有挑檐探出去。',
    mass:'下护板只在前段退后，保留后段的完整厚面。前端的空处与后端的实面互相衬托。',
    branches:[
      ['tip','后端压实，前檐收薄','edge','明接','斜折',['fold'],
        '檐口只收薄前缘，和下方退进的前脚一起拉开前后轻重。','檐底朝外只折一次，侧看是一长一短两段平面。','最前一道棱保持平直，滴水仍沿原路径走。',
        '从正面看，向前伸的姿势可能消失。','从门口往侧边走，若最厚的地方仍在前端，先减小檐口露出的边。'],
      ['gap','让长檐从后身伸出来','cap','隔开','平折',['depth'],
        '两根柱在檐下同时收住，留出的暗缝让上半部像从后身伸出的一整块。','柱顶只折出一段短平面，檐底保持完整。','左右柱顶齐收，暗缝不延伸进门头。',
        '暗缝太深会让前檐看起来没有支撑。','从侧前方盖住柱顶暗缝。若重心前后没有变化，这道缝可以取消。']
    ]
  },
  {
    id:'porch',root:'mouth',intent:'scale',view:'driver',main:'pull',metric:'opening',
    signature:['纵向','门洞','围住空处','原柱落地'],traits:['frame','fold'],
    pose:'站在正前方，门口像一段由宽到窄的过渡，整机向来车方向敞开。',
    mass:'两柱靠门的一面同时斜收。门洞尺寸不动，外侧两片亮面把中间的空处衬得更深。',
    branches:[
      ['roof','让入口从檐下慢慢收进去','throat','明接','斜折',['wrap'],
        '檐底与两侧一起朝门口收，三面围成一段浅浅的前厅。','三块独立斜板各自转向门口，在上角分件。','两处顶角各留一道短缝，收在导轨以外。',
        '上角若形成大片阴影，入口会显压抑。','从驾驶位置看两侧边线能否指向门内，门全开后再核对一次。'],
      ['hand','正面迎车，右边迎人','guide','隔开','斜折',['offset'],
        '上方保持平直，两侧朝车道敞开。右边再留一小片朝人的斜面，标出操作位置。','两处大斜面夹着门口，手边单独折一小面。','屏幕保持原角度，饰边只在外框之外收口。',
        '右侧小面太亮，司机可能误判入口中心。','从左右两侧走近，核对屏幕能否看全，再从车道检查入口有没有显得偏右。']
    ]
  },
  {
    id:'elbow',root:'fold',intent:'motion',view:'operator',main:'turn',metric:'panel',
    signature:['转向','右角','前后错开','原柱落地'],traits:['offset','fold'],
    pose:'从侧方接近，右前角先转出来。走到正面，门口仍朝着车道。',
    mass:'左柱保持原样，右柱外半面向后退。正面由一整片宽面和靠人的一片斜面组成。',
    branches:[
      ['side','让侧身在门边转过来','echo','明接','斜折',['wrap'],
        '侧框前沿接住右柱的转折。两片相隔的金属面在斜视时连成一个角。','两处各折一面，中间的原有表面保持完整。','侧框只在靠前一边转折，背后构件保持原样。',
        '侧框和柱子离得远时，两块斜面容易各说各话。','沿侧面走到正面，若没有一个位置能同时看到两块斜面，就放弃这种衔接。'],
      ['roof','上边斜过来，在右柱停住','wing','叠接','斜折',['span'],
        '檐底从左到右渐薄，正面像一把长尺在右角折下，末端落到操作一侧。','檐底一块缓斜面接右柱较短的斜面。','两面在角上各自收口，柱上不加引导条。',
        '大斜面容易让整台机器看上去歪向一侧。','从远处只看屋顶和地面，若像整机没装平，就减弱檐底变化。']
    ]
  },
  {
    id:'shell',root:'panel',intent:'calm',view:'street',main:'back',metric:'panel',
    signature:['转向','侧面','一整片','整段落地'],traits:['wrap','seam','motion'],
    pose:'沿街过去，侧边像一整张平直的外壳。回头看，才看清每一块从哪里分开。',
    mass:'侧框的分件线收向背面，正面留下完整大面。外壳只在观看方向改变时露出厚度。',
    branches:[
      ['face','从侧面绕到门口才见缝','seam','叠接','背折',['depth'],
        '两柱也把接缝藏到外边，门口和侧身像同一张外壳绕过拐角。','平面到转角才折回，原有转角不重做。','柱缝和侧框背缝分别朝外，不跨固定面连接。',
        '正面太整，维修人员可能找不到开口。','沿一个方向走再折返，记录能看见接缝的位置，检查能否找到拆卸起点。'],
      ['hem','整片侧身下面只露一条暗边','shadow','隔开','背折',['band'],
        '底边也向后收，正面与侧面只剩下大面和底部一道暗边。','侧框与下护板各向背面收一次，外侧只看见平面。','护板两端独立封边，换件时侧框不动。',
        '整条暗边可能让厚重的外壳像悬着。','沿街观察底边是否连续，再看换一块护板会不会打断整片外壳。']
    ]
  },
  {
    id:'recess',root:'nest',intent:'scale',view:'driver',main:'slot',metric:'opening',
    signature:['横向','门洞','围住空处','原柱落地'],traits:['depth','frame','motion'],
    pose:'门关着，正面是一层浅框。门升起以后，门内的暗处成为更深的一层。',
    mass:'在檐底前后两段平面之间收进一小段，留下横向暗线。门开合时这条线一直能看见。',
    branches:[
      ['piers','从宽柱里再看见一层门','pillar','明接','平折',['split'],
        '柱面保留宽边，靠门两棱接在暗线下方。外面厚，里面深，门是最里一层。','檐底和门柱分别折，交界处用平直端面止住。','柱内棱与檐口暗线对准，导轨保持原位。',
        '门关上后，内框可能显得多余。','门开、半开和全关各看一次。若只能在一处位置看见里外层次，就缩浅暗线。'],
      ['frame','门口留深边，侧面留浅边','halo','隔开','背折',['rhythm'],
        '把檐下的深浅变化绕到侧框。门口的大空处和侧面的小实面各有一圈边界。','侧框四边各自向里折，角部切开拼接。','侧框不压住板面，固定件与原有背板不动。',
        '小框若收得太深，视线会离开门口。','从前侧同时看两处，若侧框比入口更显眼，先削弱侧框。']
    ]
  },
  {
    id:'core',root:'pair',intent:'weight',view:'street',main:'ends',metric:'length',
    signature:['纵向','侧面','中间支承','中段落地'],traits:['span','split'],
    pose:'看起来只有中间一大段稳稳压住地面，前后两端从这块厚面向外伸。',
    mass:'下护板中段保留在原面，靠前和靠后的两端分别斜收。只改变眼睛看到的支撑宽度。',
    branches:[
      ['sides','中段站稳，两端显薄','lip','隔开','斜折',['band'],
        '侧框下边向内折薄，长侧身的上半部从厚实中段向两头延伸。','中间大面保持平直，两端用同样的短斜面退回。','下护板接缝避开斜面转折，端头仍能独立更换。',
        '两头收得太长，会像整机架在窄台上。','从侧面遮住上半部。若下方留在原面的一段显得站不稳，就缩短两端斜面。'],
      ['cap','中间压实，檐口削薄','edge','明接','平折',['fold'],
        '檐底前缘再折薄一层。从斜前方看，宽厚的中段和轻薄的悬挑拉开距离。','檐口留一片窄折面，中段保留完整平面。','檐口转折止于端面，底边两端折法一致。',
        '屋檐薄、两端轻，余下的中段可能显得笨重。','从正面走向侧面，若只在正侧方看出两端变轻，就检查前端退进的长度。']
    ]
  }
];

// Width is measured along the local strip. Its true length is unknown.
// Retreat is the fraction of measured free depth perpendicular to it.
const round=x=>Math.round(x*10000)/10000;
const pct=x=>Math.round(x*1000)/10+'%';
const mix=(a,b)=>round(.68*a+.32*b);
function section(op,index,primary,secondary,limits,project){
  const {zone,role,from,to,shape}=op;
  const depth=limits[zone]??null;
  const a=targets[primary], b=targets[secondary], i=zones.indexOf(zone);
  const amplitude=mix(a[1][i],b[1][i]) * [1,.82,.54][index];
  const w=mix(a[2],b[2]), h=mix(a[3],b[3]), t=w/2;
  const long=round(.47-w/2);
  const span=round(1-2*long);
  // All nodes lie on a single developed strip with monotone station positions.
  // Keep both extremes protected on a bridge and a continuous middle on a pier.
  const polygons={
    center:[[0,0],[long,0],[long+t*.65,1],[1-long-t*.65,1],[1-long,0],[1,0]],
    edges:[[0,1],[t,0],[.5,0],[1-t,0],[1,1]],
    out:[[0,1],[h,1],[h+w,0],[.85,0],[1,0]],
    in:[[0,0],[.15,0],[1-h-w,0],[1-h,1],[1,1]],
    ramp:[[0,0],[h,0],[.5,.5],[1-h,1],[1,1]],
    slope:[[0,1],[w/2,.5],[w,0],[.75,0],[1,0]],
    groove:[[0,0],[.5-t,0],[.5-t/2,1],[.5+t/2,1],[.5+t,0],[1,0]]
  };
  const stations=polygons[shape].map(([u,r])=>{
    const ratio=round(r*amplitude);
    return {u:round(u),ratio,mm:depth===null ? null : Math.min(depth,Math.floor(ratio*depth*1000)/1000)};
  });
  const extent={
    center:'中间'+pct(span)+'有内退，两端各留'+pct(long)+'不动',
    edges:'中间'+pct(1-w)+'保持原面，两端各收'+pct(t),
    in:'最后'+pct(h+w)+'向里收，末端留'+pct(h)+'的平面',
    out:'前'+pct(h+w)+'向里收，起头留'+pct(h)+'的平面',
    ramp:'两边各留'+pct(h)+'的平面，中间'+pct(1-2*h)+'转成斜面',
    slope:'上面'+pct(w)+'做斜面，下面'+pct(1-w)+'保持竖直',
    groove:'中间'+pct(w)+'往里折，槽底占'+pct(t)
  }[shape];
  return {zone,op:op.id,part:project.parts?.[zone]||names[zone],role,from,to,depth,extent,
    peak:depth===null?null:Math.max(...stations.map(s=>s.mm)),stations};
}

const absent={
  stable:'落地宽度没有专门加强', light:'没有主动消减厚边', order:'各处没有共同的收口基准',
  open:'入口朝向没有特别强调', care:'拆洗是否方便还要用实物确认', precise:'没有刻意强调对齐的窄边'
};
function evaluate(cuts,profiles){
  const fit={},fitReasons={},explanations={};
  const peak=profiles.map(p=>Math.max(...p.stations.map(s=>s.ratio)));
  const bends=profiles.map(p=>p.stations.slice(1,-1).filter((b,i)=>{
    const a=p.stations[i], c=p.stations[i+2];
    return Math.abs((b.ratio-a.ratio)*(c.u-b.u)-(c.ratio-b.ratio)*(b.u-a.u))>1e-5;
  }).length);
  const folds=bends.reduce((a,b)=>a+b,0);
  for (const goal of Object.keys(targets)){
    const hits=[];
    for(const [i,op] of cuts.entries()){
      if(!op.cues[goal])continue;
      const match=1-Math.abs(peak[i]-targets[goal][1][zones.indexOf(op.zone)]);
      hits.push({reason:op.cues[goal],match});
    }
    // One cue is enough for a plausible route, two for reinforcement.
    // Compare normalized depth to the same six targets across all candidates.
    // Extra folds lower cleaning confidence even with a favorable slope.
    const penalty=goal==='care'?Math.min(.125,.025*Math.max(0,folds-2)):0;
    const scale=[.18,.68,.96,1][hits.length];
    const depthFit=hits.length ? hits.reduce((s,x)=>s+x.match,0)/hits.length : 0;
    fit[goal]=round(scale*(.75+.25*depthFit)-penalty);
    explanations[goal]=hits.length ? hits.map(h=>h.reason).join('，') : absent[goal];
    fitReasons[goal]=explanations[goal]+(penalty?'。还要检查各处折角能否擦到。':'。');
  }
  const unknown=profiles.filter(p=>p.depth===null).length;
  const risk=round(Math.min(1,.08+.046*folds+.06*unknown+.12*Math.max(...peak)+.10*peak.reduce((a,b)=>a+b,0)/peak.length));
  const riskReason=cuts.map(o=>o.risk+'。').join('')+'截面共转折'+folds+'次。'+
    (unknown?unknown+'处可退深度待测。':'');
  return {fit,fitReasons,explanations,risk,riskReason};
}
function describe(profiles){
  return profiles.map(p=>p.part+'，'+p.role+'。'+(p.peak===null?
    '最深处用可退余量的'+pct(Math.max(...p.stations.map(s=>s.ratio)))+'，毫米数待测。':
    '最深处试退'+p.peak+' mm。')).join('');
}
function refresh(candidate){
  const profiles=candidate.profiles;
  if(!profiles.some(p=>p.before))return candidate;
  const {fit,fitReasons,risk,riskReason}=evaluate(profiles.map(p=>ops[p.op]),profiles);
  return {...candidate,fit,fitReasons,risk,riskReason,section:describe(profiles)};
}
// When a composition speaks to just one goal, borrow at most ONE quiet
// counterpoint from a free zone. Keep a pair of non-overlapping main cuts.
// A missing optional piece must not disqualify the main route.
const support={
  stable:['skirt','pillar'], light:['edge','lip','shadow'],
  order:['back','pillar'], open:['guide','echo','throat'],
  care:['skirt','guide','back'], precise:['bezel','lip','edge']
};
function complete(cuts,primary,secondary,blocked){
  for(const g of [primary,secondary]){
    if(cuts.some(op=>op.cues[g]))continue;
    const extra=support[g].map(id=>ops[id]).find(op=>
      !blocked[op.zone] && !cuts.some(other=>other.zone===op.zone ||
        (op.zone==='control'&&other.zone==='entry') ||
        (op.zone==='entry'&&other.zone==='control')));
    if(extra){cuts.push(extra);return;}
  }
}
function size(metric,f){
  return {
    reach:'原前檐外挑相当于机身深度的'+pct(f.canopyProjection/f.bodyDepth),
    opening:'原门洞占整机宽度的'+pct(f.doorWidth/f.bodyWidth)+'、高度的'+pct(f.doorHeight/f.totalHeight),
    panel:'原侧板占侧身长度的'+pct(f.sidePanelWidth/f.bodyDepth),
    length:'原机身长宽比约为'+(f.bodyDepth/f.bodyWidth).toFixed(2)+' 比 1'
  }[metric];
}
function validate(f,limits,goal){
  if(!f)throw Error('需要整机固定尺寸');
  for(const key of ['bodyWidth','bodyDepth','totalHeight','doorWidth','doorHeight','sidePanelWidth','sidePanelHeight','canopyProjection','roofSlopeDeg']){
    if(!Number.isFinite(f[key])||f[key]<0||(f[key]===0&&key!=='canopyProjection'&&key!=='roofSlopeDeg'))throw Error('固定尺寸无效 '+key);
  }
  if(f.bodyWidth<f.doorWidth||f.totalHeight<f.doorHeight||f.bodyDepth<f.sidePanelWidth||f.totalHeight<f.sidePanelHeight||f.roofSlopeDeg>=90)
    throw Error('开口、侧板或坡度超出机身范围');
  if(!limits||Array.isArray(limits)||typeof limits!=='object'||Object.keys(limits).some(k=>!zones.includes(k)))throw Error('请检查内退部位');
  for (const z of zones)if(limits[z]!=null&&(!Number.isFinite(limits[z])||limits[z]<0))throw Error('内退余量须为非负毫米数或待测 '+z);
  if(!goal||typeof goal!=='object'||Array.isArray(goal))throw Error('请指定主次感知目标');
  for (const key of ['primary','secondary'])if(goal[key]!==undefined&&(typeof goal[key]!=='string'||!Object.hasOwn(targets,goal[key])))throw Error('未知感知目标');
}
function generate({project,limits={},goal={}}={}){
  const f=project?.fixed;
  validate(f,limits,goal);
  const {primary='stable',secondary='light'}=goal;
  if(primary===secondary)throw Error('请选择两个不同的感知目标');
  const blocked={};
  for(const zone of zones)if(limits[zone]===0)blocked[zone]=(project.parts?.[zone]||names[zone])+'没有可退余量。';
  if(!f.canopyProjection)blocked.canopy='前檐没有外挑，缺少可折的檐底。';
  if(f.bodyWidth===f.doorWidth)blocked.entry='门洞占满整宽，缺少两侧柱饰面。';
  const candidates=[],skipped=[];
  for(const family of families)for(const branch of family.branches){
    const [variant,title,other,junction,turn,traits,link,face,detail,tradeoff,test]=branch;
    const id=family.id+'-'+variant;
    const cuts=[ops[family.main],ops[other]],zones=cuts.map(o=>o.zone);
    if(new Set(zones).size!==zones.length)throw Error('同一块饰板只能选一个截面');
    const reason=zones.map(z=>blocked[z]||'').join('');
    if(reason){skipped.push({id,reason});continue;}
    complete(cuts,primary,secondary,blocked);
    if(cuts.length>2)zones.push(cuts[2].zone);
    const profiles=cuts.map((op,i)=>section(op,i,primary,secondary,limits,project));
    const [axis,focus,group,ground]=family.signature;
    const {fit,fitReasons,explanations,risk,riskReason}=evaluate(cuts,profiles);
    const explain=g=>explanations[g]===absent[g]
      ? absent[g]+'，还要检验能否做到'+targets[g][0]+'。'
      : explanations[g]+(g==='care'?'，方便日常打理。':'，让整机显得'+targets[g][0]+'。');
    const idea=explain(primary)+explain(secondary);
    const proportion=size(family.metric,f)+'。'+profiles.map(p=>p.part+'从'+p.from+'量到'+p.to+'，'+p.extent+'。').join('');
    const accent=profiles[2]?'再给'+profiles[2].part+'一处浅折，'+profiles[2].role+'。':'';
    candidates.push({
      id,family:family.id,title,idea,pose:family.pose,mass:family.mass+link+accent,proportion,
      section:describe(profiles),surface:face+'沿直折线做小圆角，单向滚弯处先试折。',detail,tradeoff,test,
      zones,profiles,signature:{axis,focus,group,junction,ground,return:turn,accent:names[zones[1]]},
      intent:family.intent,view:family.view,root:family.root,traits:[...family.traits,...traits],
      fit,fitReasons,risk,riskReason
    });
  }
  return {candidates,skipped};
}
module.exports={generate,refresh};
