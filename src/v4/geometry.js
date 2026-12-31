'use strict';

/*
 * A vocabulary for enclosures with an existing opening, terminal, display, skirt
 * and canopy. A composition owns a pair of section rules. The brief picks a
 * third rule or redistributes emphasis within that pair. Only the specified
 * trim can recede. Unknown clearance is deliberately not inferred from envelope
 * width. Samples are proposals for checking the idea, never fabrication data.
 */
const labels = {
  entry:'门柱饰板', control:'操作面板', side:'侧板饰边', base:'下部护片', canopy:'檐底饰条'
};
const keys = Object.keys(labels);
const axes = {
  axis:['主方向',15], focus:['视觉重心',18], group:['体块关系',25],
  junction:['檐与柱',12], ground:['落地方式',10], return:['转角去向',14], accent:['近看边界',6]
};

// Five stations run across each named strip, not along the full width of a bay.
// Positive values always go INTO the existing allowable volume, never into a
// passage. The sequence is a piecewise linear control polygon before finishing.
const cuts = {
  pocket:['control','把小面藏进外壳','屏旁外边','屏旁固定框',[0, .65, 1, .35, 0]],
  cheek:['entry','柱面从两边往里包','柱饰面外缘','靠门的饰面边',[0, 0, .15, .65, 1]],
  lip:['canopy','把前沿收薄','檐底最前端','檐底饰条后缘',[1, .45, .05, 0, 0]],
  gap:['entry','让柱顶在檐下止住','柱饰面上段','柱顶接缝',[0, 0, .3, 1, 1]],
  wall:['entry','内侧转向门洞','柱面朝街的一边','导轨外的收口',[0, .15, .8, 1, 1]],
  soffit:['canopy','顶边与柱内面相接','檐底饰条外缘','朝门帘的一边',[0, .15, .8, 1, 1]],
  sill:['base','保留整排下部护面','护片下边','护片上边',[0, 0, 0, .2, 1]],
  cutback:['entry','在门柱下端让出横边','下段饰面中部','护片上方',[0, 0, .1, .75, 1]],
  pier:['entry','让柱面沿高度保持等宽','门柱外边','门柱内边',[1, 0, 0, 0, 1]],
  lintel:['canopy','让两柱之间的横边退后','檐底饰条前边','檐底饰条后边',[0, .8, 1, .8, 0]],
  hinge:['entry','把明暗分界折向外侧','靠门的饰面边','朝机身外侧的边',[1, .6, 0, 0, .25]],
  echo:['side','让侧板前边接上转向','外框前边','靠信息面的一边',[.25, 0, 0, .6, 1]],
  undercut:['base','把接地处藏进阴影','护片上边','护片底边',[0, 0, .5, 1, 1]],
  reveal:['side','把板底折回去','下框上沿','下框末端',[0, .05, .25, .75, 1]],
  bezel:['side','在侧板边缘分出两层','板框外缘','板框内缘',[0, .7, 1, .7, 0]],
  bezelSmall:['control','把操作面围出一圈窄边','终端饰面外缘','固定框外侧',[0, .7, 1, .7, 0]],
  hand:['control','用短边交代手边的范围','面板外缘','按键区外侧',[0, .2, 1, .2, 0]],
  light:['canopy','收掉檐底第一道厚边','檐底饰条前边','檐底饰条后边',[1, .35, .05, 0, 0]],
  wash:['base','给刷子一段顺坡','护片上边','护片竖面',[1, .65, .3, .05, 0]],
  travel:['entry','让门帘的行程有参照','柱外边','导轨外的收口',[0, 0, .2, 1, 1]],
  quiet:['side','让侧框的厚度转到背面','饰边外缘','后折端',[0, 0, .05, .5, 1]]
};

const briefs = {
  scale:{
    cut:'hand', angle:'从远处朝操作位走', ratio:'近看时，比较终端周边的可见宽度和整根门柱的宽度。',
    group:'操作区只占其中一小段，靠近才显出独立轮廓。',
    add:'屏旁另留一道短折面，走到手边才看清。', flat:'屏旁保持平整，保留原有开口和手边的尺度。',
    tip:'给手指和工具留足空间，屏幕正面保持原位。', test:'再走近，能否找到手要触碰的位置？'
  },
  weight:{
    cut:'light', angle:'从侧前方看', ratio:'比较檐口露出的厚度和檐下可见的纵深。',
    group:'让前檐最薄的边停在主体之前。',
    add:'檐底最前一小段向上收，后面仍看得见厚度。', flat:'前檐没有退深时，保持原有前沿。',
    tip:'从檐下核对饰条收口，不能挡住排水与检修。', test:'哪一块看起来托住了最前端？'
  },
  clean:{
    cut:'wash', angle:'从清扫人员靠近的一侧看', ratio:'比较上方完整大面和下方可逐片清理的区域各有多高。',
    group:'把接近地面的几片护面看成能逐片清洗的一组。',
    add:'护面上边向内收成斜面，朝下过渡到竖板。', flat:'下缘沿用原有平面，另查板缝能否刷到。',
    tip:'用两片相邻样件冲洗，水要避开电器与通行面。', test:'实际冲洗时哪一条交界还会存水？'
  },
  motion:{
    cut:'travel', angle:'对着门看它开合', ratio:'对照全开、半开和闭合时露出的固定边宽度。',
    group:'门口两边各保留一段不动的窄面。',
    add:'在导轨外侧让柱面往里转，停在门帘经过的位置之前。', flat:'靠导轨的边维持原状，不增加凹槽。',
    tip:'检查门帘全行程，不能把装饰边误认成净边。', test:'门停在一半时，哪里还会动？'
  },
  calm:{
    cut:'quiet', angle:'从街边沿机身走过', ratio:'比较远看时侧框占的宽度和玻璃露出的范围。',
    group:'让信息板留在长侧面里，远看不单独跳出来。',
    add:'侧板的金属边沿视线转向背后，正面只留一条窄边。', flat:'侧板原样保留，先检查现有玻璃倒影。',
    tip:'在日照和背光下各走一遍，保留全部必要信息。', test:'经过转角时会不会被碎亮边吸引？'
  }
};

// The first two cuts are indispensable for a route. The five purpose-specific
// choices describe which property the same structural rule should protect.
const plans = [
  {
    id:'nest',title:'大壳里露出操作面',cuts:['pocket','cheek'],metric:'width',
    signature:['竖向','人手位置','内外嵌套','原样保留','原样落地','向内折回'],
    aims:{
      scale:'大门和人手各有自己的边界，小的那层要走近才看清。',
      weight:'把最深的折面留在柱身内侧，前缘只露窄边，让分量留在后面。',
      clean:'把手常碰的地方从大外壳里单独分出来，让清擦范围一眼可见。',
      motion:'让固定的操作面留在门的活动边界之外，门升起时仍有清楚的参照。',
      calm:'从街边收起小面板的厚边，只有走到正面才看见内层。'
    },
    pose:'整机像一块立起的厚壳，右下方露出一小片内层。',
    mass:'左右柱的外侧都与长机身看成一块，右柱只在操作位让开一小段，里面嵌着原来的终端。',
    section:'横切两柱，外侧保持平直，靠门一边逐渐转入。到终端高度，只有屏旁饰面再往里退一步。',
    surface:'大面的亮带保持竖直。小折面靠近屏幕时回平，上下两端收回柱面。',
    detail:'面板的接缝藏在转折处，不能把操作面一起压斜。',
    tradeoff:'允许左右近看的层次不同，放弃两边完全相同的装饰。',
    opposite:'让终端周边和柱面齐平，比较小面板会不会混进大门框。',
    test:'从正面和斜侧各试一次。若折边挡屏或让操作位像另一道入口，就撤回内层。'
  },
  {
    id:'span',title:'薄檐从厚身向前伸',cuts:['lip','gap'],metric:'overhang',
    signature:['向前伸出','檐口前缘','上下叠合','檐柱分开','原样落地','横向止住'],
    aims:{
      scale:'让远看的一整片檐，到人站在下面时变成随手可辨的细边。',
      weight:'前端只露一片薄边，把厚度留在靠近机身的地方。',
      clean:'把接水的上沿和人会碰到的柱面分开，检查水会落在哪里。',
      motion:'让固定的前檐始终完整，门帘在它后面升降，前后不混成一层。',
      calm:'让屋面最前端只留一道水平边，下面的接头退到阴影中。'
    },
    pose:'上面一片向前伸出，下面的支撑从檐底后方才显出来。',
    mass:'长机身和柱面合成后面的大块，原檐单独横跨开口。檐与柱在视觉上断开。',
    section:'沿前檐纵切，前端向上收，往后回平。再竖切柱顶饰板，让柱顶的最后一小段退进檐下。',
    surface:'檐底的反光从左到右走直，到两头停下。柱顶留出短阴影，不把亮线拐下去。',
    detail:'末端接头留在檐底的折回面，既不降低净高，也不改变外挑。',
    tradeoff:'放弃包住整个门洞的厚门套，支撑件仍按原位置工作。',
    opposite:'让檐口的亮面向下接上门柱，检查上面一片是否仍能单独看见。',
    test:'在檐下和远处各看一次。若只有从下往上看才薄，远看仍像厚梁，只算檐底改良。'
  },
  {
    id:'mouth',title:'把入口折进机身',cuts:['wall','soffit'],metric:'opening',
    signature:['朝里延伸','门洞深处','三面围合','檐柱相接','原样落地','向内折回'],
    aims:{
      scale:'远处先看到能通过的大口，靠近才看清内壁在操作高度怎样收住。',
      weight:'把入口的厚度藏在内壁，正面只露窄边，斜看才有纵深。',
      clean:'把朝向作业区的三块面归在一起，检查工具能否从一块刷到下一块。',
      motion:'让不动的内壁围住运动的门帘，门在三个位置都能看出入口有多深。',
      calm:'把复杂边缘都折回通道一侧，路边看到的是一整块安静的侧身。'
    },
    pose:'前面像从厚机身里挖出一处深口，视线沿三面内壁向里走。',
    mass:'左右柱朝向门的面与檐底看作一套内壁，朝外的面留给长机身。底部通道完全敞开。',
    section:'横切柱内侧，再纵切檐底。两处先露窄平面，再沿相近的折法向里收，均停在活动范围以外。',
    surface:'让柱内侧的明暗接上檐底，到操作位前回平。两片饰面分别固定，接角不加盖块。',
    detail:'两边折角各自收在导轨之外，检修时先拆哪一件都不需要动门帘。',
    tradeoff:'整体朝向更强，侧面和檐口不再各自抢眼。',
    opposite:'在两侧柱顶切断明暗过渡，比较入口会不会散成两根柱和一块盖板。',
    test:'从正前方走到侧前方。若看到的是一圈贴条，或转折侵入通道，就放弃这套内壁。'
  },
  {
    id:'rail',title:'贴地的一条长护面',cuts:['sill','cutback'],metric:'length',
    signature:['沿长边','近地护面','上下叠合','原样保留','低位实边','绕到长侧'],
    aims:{
      scale:'用整条下缘对比近处一块块可独立拆下的小护片。',
      weight:'让重量贴地向后走，上方前伸的部分保持轻薄。',
      clean:'把经常需要冲洗的地方连成一排，脏到哪一块就清理哪一块。',
      motion:'下缘沿两侧走到开口停止，卷帘升起后，空出来的通道仍然一眼可见。',
      calm:'只保留下部的一条长边，让沿街视线越过许多短接缝。'
    },
    pose:'一排低而长的护面贴着地面走，较高的机身稳稳落在它上面。',
    mass:'下部从长侧面绕到柱脚，在通道两边分别收住。上部只看到完整机身，不做两只加宽的脚。',
    section:'竖切下护片，让垂直面占大半，上端斜收。柱脚饰面在同一高度退入，露出下部的完整横边。',
    surface:'把连续的亮面留给竖直护片。到前角只改变方向，不在转角突然加厚。',
    detail:'每片仍能单拆。下缘避开地脚、防撞件和原有排水位置。',
    tradeoff:'把视觉分量交给低处，牺牲从上到下一整面的感觉。',
    opposite:'把护片上沿藏平，只突出两侧柱脚，检查整座设备还会不会显得低而长。',
    test:'按实际板缝分开一块再装回去。若横边明显错台，或伸向门口形成绊脚感，就缩短这段边界。'
  },
  {
    id:'pair',title:'两柱夹住开口',cuts:['pier','lintel'],metric:'vertical',
    signature:['竖向','门洞两侧','左右分立','檐柱分开','双侧着地','竖向止住'],
    aims:{
      scale:'远处先看一对高柱，近处只在其中一根发现操作面。',
      weight:'用两条从上到下的直面把视线落到地面，中间的横檐显得轻一些。',
      clean:'让容易擦拭的长直面贯穿柱身，细缝尽量留在侧边。',
      motion:'用两边不动的长直面衬托中间门帘的上下变化。',
      calm:'把细碎的门框和接缝归到两道竖向窄面里，长侧面保持安静。'
    },
    pose:'两根等宽的直立面各自落地，夹住中间的开口。',
    mass:'两侧柱面从机身里显出来，柱顶在檐下各自结束，檐底横边往后退。',
    section:'横切两柱，保留中间的平面，两边向内折。沿檐底纵切，把中段饰条向上收，露出柱顶边界。',
    surface:'柱面高光从上到下保持近似等宽，两侧折面各自转暗。檐下的亮面不跨过柱顶。',
    detail:'右柱遇固定终端就断开，终端上下恢复原来的直线。左右警示区都保留。',
    tradeoff:'开口被突出，愿意接受侧面看不到连续环绕的外壳。',
    opposite:'把两根柱顶用等亮的横边连起来，检查两柱会不会合成一圈门框。',
    test:'用设备挡住开口中部。若两侧竖边引人误判实际可通过的宽度，就取消这道强调。'
  },
  {
    id:'fold',title:'从正面折向侧面',cuts:['hinge','echo'],metric:'side',
    signature:['绕前角','前侧交界','转角相接','原样保留','原样落地','绕到长侧'],
    aims:{
      scale:'让整机转角的大折面在近处变成侧板边缘的一道小折面。',
      weight:'从正面的短折边转到沿机身展开的长侧面，让视线向后走。',
      clean:'转角只保留便于擦到的外折面，不在两处饰件之间加一条积灰的连接槽。',
      motion:'门帘开合时，固定外折面把视线带向长侧，活动面仍留在正面。',
      calm:'把正面的收口转向侧面，经过前角时只出现一次明暗变化。'
    },
    pose:'正面向两边展开，绕过前角，视线顺着长侧面继续向后。',
    mass:'门柱的外折面与侧板前边看起来像一张折过去的壳。两处金属饰件仍然分开，中间不加实体。',
    section:'水平切过柱面和侧板边，前一片露出侧向窄面，后一片用朝向相近的面接住视线。',
    surface:'让亮面先出现在柱外侧，再落到侧框前边。中间的玻璃只保留原有倒影。',
    detail:'侧边只用独立的金属框收口，安装点和玻璃周围的间隙原样保留。',
    tradeoff:'最完整的关系出现在走过转角时，正对入口时只看得见一半。',
    opposite:'把侧框前边翻向相反方向，比较哪一种能让视线平顺地绕过转角。',
    test:'沿街从两个方向经过。若两处折面相隔太远，或被玻璃反射分成多道亮线，就取消呼应。'
  },
  {
    id:'float',title:'机身下留一道暗缝',cuts:['undercut','reveal'],metric:'length',
    signature:['沿长边','机身中段','上下叠合','原样保留','下缘内收','向内折回'],
    aims:{
      scale:'让机身显得完整而轻，靠近时才读出侧板下边同样细小的层次。',
      weight:'让长侧面悬在一条窄暗边上，前檐下也保留清楚的间隙。',
      clean:'让容易沾泥的低处退到光线下方，先验证退进去的地方能否刷到。',
      motion:'保留侧面的横向阴影，和正面开合时变化的大片空处拉开区别。',
      calm:'把下沿的分件藏进阴影，明亮的机身从侧面看只剩一块。'
    },
    pose:'主体像抬离了地面，长侧面下面只露一条窄暗边。',
    mass:'把原裙板下沿收进上面的大面之后，侧板下框也往背面让开。上面显得完整，支承结构不动。',
    section:'分别竖切护片和侧板下框，两处都让外面先直走，再向内折回。底边保持原有离地高度。',
    surface:'沿侧面比较前、中、后三处。让暗带走得平直，遇到必要的地脚和防护件就停下。',
    detail:'回折面不能形成朝上的积水槽，侧框不接触玻璃，下沿避开原有设施。',
    tradeoff:'减轻视觉重量的同时，暗处可能更难清洁，也更容易显出地面不平。',
    opposite:'让下护片和上表面齐平，比较机身看起来是浮起来还是压在地上。',
    test:'站着看完再蹲下看。若暗缝变成容易积泥的深槽，或看成真实悬空的危险缺口，就撤回。'
  },
  {
    id:'panel',title:'两块面板隔角相望',cuts:['bezel','bezelSmall'],metric:'panel',
    signature:['绕前角','两处功能面','隔角呼应','原样保留','原样落地','各自闭合'],
    aims:{
      scale:'远处读大板，近处用小屏。用同一种边缘让两种尺寸看起来属于一套。',
      weight:'让小屏留在前方，侧面的大片信息面把视觉分量带回机身。',
      clean:'把需要单独擦拭的两块面各自收边，保留外框下方的清理路径。',
      motion:'固定终端与侧板独立成组，不让门帘的开合打断人找信息的路线。',
      calm:'把必要信息集中在两块独立面板上，空白处不再加穿过转角的装饰。'
    },
    pose:'高大的机身作为背景，正面一小块和侧面一大块隔着转角呼应。',
    mass:'侧板和操作面各自保留一层完整窄框。前角维持原样，不用新饰条把它们连起来。',
    section:'横切两道金属边，各自在中段轻轻凹入，再回到固定框边。保留两块功能面原有的朝向。',
    surface:'把弯折安排在金属框内，正面窄边收得更短。沿角部还原原来的平面。',
    detail:'让两处接头各自避开手指和读字范围，玻璃不打孔，两处饰件分别拆装。',
    tradeoff:'接受正面略有偏重，放弃绕整机一圈的完整边框。',
    opposite:'让大板和小屏改用完全不同的收边，看两处是否仍然像一套。',
    test:'从侧板走到终端。若有人把侧板当成第二个按钮区，或两处边缘抢过警示信息，就减弱侧框。'
  }
];

function round(n,precision=2) {
  const mul=10**precision;
  return Math.round(n*mul)/mul;
}
function pct(a,b) { return round(100*a/b,1)+'%'; }
function measurements(f) {
  const free=round(f.bodyWidth-f.doorWidth);
  return {
    width:'开口占整宽的'+pct(f.doorWidth,f.bodyWidth)+'，两边合计还剩'+free+' mm，包含结构和导轨。',
    opening:'门宽占整宽的'+pct(f.doorWidth,f.bodyWidth)+'，门高占总高的'+pct(f.doorHeight,f.totalHeight)+'。',
    overhang:'前伸长度相当于机身深度的'+pct(f.canopyProjection,f.bodyDepth)+'，只在檐底现有空间里收边。',
    length:'机身深度是正面宽度的'+round(f.bodyDepth/f.bodyWidth)+'倍，先沿长侧看下缘，再回到正面。',
    vertical:'开口高宽比约为'+round(f.doorHeight/f.doorWidth)+'，两侧竖边要和门洞一起比较。',
    panel:'侧板宽高比约为'+round(f.sidePanelWidth/f.sidePanelHeight)+'，只比较两处金属边相对面板的宽度。',
    side:'侧板宽度相当于机身深度的'+pct(f.sidePanelWidth,f.bodyDepth)+'，先检查板前边与柱外面能否同时看见。'
  };
}

// Choose sample depths relative to each zone's measured allowance. The three
// coefficients encode visual precedence, not a structural safety factor.
function profile(op,ratio,allow,part) {
  const [zone,role,from,to,nodes]=cuts[op];
  const stations=nodes.map((n,i)=>{
    const q=round(n*ratio,4);
    return {u:i/(nodes.length-1),ratio:q,mm:allow===null?null:Math.min(allow,Math.floor(q*allow*1000+1e-8)/1000)};
  });
  return {zone,part,role,from,to,depth:allow,
    peak:allow===null?null:Math.max(...stations.map(s=>s.mm)),stations};
}
const fixedFields=['bodyWidth','bodyDepth','totalHeight','doorWidth','doorHeight','sidePanelWidth','sidePanelHeight','canopyProjection','roofSlopeDeg'];
function validate(f) {
  for (const key of fixedFields) {
    const x=f[key];
    if (!Number.isFinite(x)||x<0||(!x&&key!=='canopyProjection'&&key!=='roofSlopeDeg'))
      throw Error('固定尺寸不完整或无效 '+key);
  }
  if(f.doorWidth>f.bodyWidth||f.doorHeight>f.totalHeight||f.sidePanelWidth>f.bodyDepth||f.sidePanelHeight>f.totalHeight||f.roofSlopeDeg>=90)
    throw Error('开口、侧板或坡度超出机身范围');
}

function generate({product,intent,limits={}}) {
  if(!Object.hasOwn(briefs,intent))throw Error('未识别的整机意图');
  if(!product?.fixed)throw Error('缺少产品尺寸');
  validate(product.fixed);
  if(!limits||Array.isArray(limits)||typeof limits!=='object'||Object.keys(limits).some(k=>!keys.includes(k)))throw Error('部位余量格式无效');
  const depth={},unavailable={};
  for(const z of keys) {
    const d=limits[z]??null;
    if(d!==null&&(!Number.isFinite(d)||d<0))throw Error('内退余量须为非负毫米数或待测 '+z);
    depth[z]=d;
  }
  if(!product.fixed.canopyProjection)unavailable.canopy='前伸长度为零，缺少可折回的檐底。';
  if(product.fixed.bodyWidth===product.fixed.doorWidth)unavailable.entry='门洞已占整宽，没有两侧柱饰面的空间。';
  const brief=briefs[intent],focus=cuts[brief.cut][0],metric=measurements(product.fixed);
  return plans.map(plan=>{
    const ops=plan.cuts.slice(),belongs=ops.some(op=>cuts[op][0]===focus);
    const add=!belongs&&depth[focus]!==0&&!unavailable[focus];
    if(add)ops.push(brief.cut);
    // Where a task affects an existing face, adjust its priority rather than
    // applying two mutually incompatible cuts to the same patch of trim.
    const profiles=ops.map((op,i)=>{
      const z=cuts[op][0];
      const name=product.parts?.[z]??product.zones?.[z]?.name??labels[z];
      const ratio=belongs ? (z===focus ? 0.8 : i===0 ? 0.65 : 0.4) : [0.7,0.5,0.35][i];
      return profile(op,ratio,depth[z],name);
    });
    const zones=profiles.map(s=>s.zone);
    const blocked=profiles.filter(p=>p.depth===0).map(p=>p.part+'没有内退余量，不能做这段折回。');
    for(const zone of zones)if(unavailable[zone])blocked.push(unavailable[zone]);
    const pending=profiles.filter(p=>p.depth===null).map(p=>'量取'+p.part+'可用的内退深度。');
    const [axis,main,group,junction,ground,turn]=plan.signature;
    const anchor=profiles.find(p=>p.zone===focus);
    const signature={axis,focus:main,group,junction,ground,return:turn,accent:anchor?.role??'原样保留'};
    const lead=anchor??profiles[0];
    const testDepth=lead.depth===null?'先量'+lead.part+'的可退深度。':
      lead.depth===0?'该处不能内退。':lead.part+'最深处试退'+lead.peak+' mm，实际装配须复核。';
    return {
      id:plan.id,title:plan.title,principle:plan.aims[intent],
      pose:brief.angle+'，'+plan.pose,mass:plan.mass+(add?brief.group:''),
      proportion:metric[plan.metric]+brief.ratio,
      section:plan.section+(add?brief.add:belongs?'':brief.flat)+testDepth,
      surface:plan.surface,detail:plan.detail+brief.tip,
      tradeoff:plan.tradeoff,opposite:plan.opposite,test:plan.test+brief.test,
      zones,signature,profiles,blocked,pending
    };
  });
}

// A weighted Hamming distance over declared composition decisions. It is not
// an estimate of visual difference measured from pixels, nor of preference.
function compare(a,b) {
  let cost=0;
  const changes=[];
  for(const [key,[label,weight]] of Object.entries(axes)){
    const left=a?.signature?.[key],right=b?.signature?.[key];
    if(typeof left!=='string'||typeof right!=='string')throw Error('缺少体块关系 '+label);
    if(left!==right) {
      cost+=weight;
      changes.push({label,left,right});
    }
  }
  return {distance:cost/100,changes};
}
module.exports={generate,compare};
