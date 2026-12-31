'use strict';
// fact records the published account. Rules, exceptions and transfer proposals
// are hypotheses for a designer to test, not findings about a new product.
const mazda = (year, no, page) =>
  'https://www.mazda.com/content/dam/mazda/corporate/mazda-com/ja/pdf/innovation/monozukuri/technology/tech-review/'+
  year+'/'+year+'_no'+no+'.pdf#page='+page;
const cases = [
  {
    id:'rf', title:'马自达 MX-5 RF · 留下两侧', url:mazda(2017,'010',3),
    source:'中山雅《Design of Roadster RF》2017，图 4、6–13',
    fact:'团队放弃把硬顶全收起来。头顶和后窗能打开，两侧仍留下从车顶滑向车尾的侧影。',
    rule:'把开合前后都值得保留的轮廓先定下来，分开研究中间和两侧的纵截面。',
    exception:'留下的轮廓若挡住动作路径，就先让出空间，重新选择保留哪一段。'
  },
  {
    id:'mazda3', title:'马自达 Mazda3 · 两块读成一块', url:mazda(2019,'002',2),
    source:'土田康刚《Design for All-New Mazda3》2019，图 1–8',
    fact:'两厢版削弱了原来突出车轮的肩部，座舱和下车身看起来更紧密。三厢版则让视线前后延伸。',
    rule:'想让两块连成一个体量时，先试着减弱中间横出的台阶，比较转动视角时的光影。',
    exception:'若需要突出支承的位置，就保留肩部的宽差，比较哪种处理更能显出支点。'
  },
  {
    id:'cx4', title:'马自达 CX-4 · 让支承显出来', url:mazda(2017,'020',3),
    source:'小泉巖《Design for CX-4》2017，图 7–13',
    fact:'座舱后半向内收，让后轮上方的体块显得饱满。同一个车角要从前后看稳，从侧面看轻快。',
    rule:'保持总尺寸，比较上部收进多少能让支承显出来。换到侧面复查是否显得笨重。',
    exception:'需要一整块平静的大面时，突出的支点会把它切碎。试着让转折融回主体。'
  },
  {
    id:'light', title:'马自达 · 让反光跨过零件', url:mazda(2019,'028',2),
    source:'马自达技术报告 2019，第 28 篇，图 2–4、12',
    fact:'团队分析相邻零件的表面朝向差和装配变形，在实车上检查一条反光能否跨过接缝。',
    rule:'除了缝宽，还要沿着相邻的面移动观察反光。若亮带在缝边跳动，就回看两边的截面。',
    exception:'需要人立刻找到活动边界时，允许亮带在真实的分界处停下。'
  },
  {
    id:'laview', title:'西武 Laview · 从两边看同一扇窗',
    url:'https://www.hitachihyoron.com/jp/archive/2020s/2020/04/04a02/index.html',
    source:'植木直治等《日立评论》2020 年第 4 期，图 4–8',
    fact:'车外希望玻璃融入金属，车内又要看得清风景。团队把几种网点玻璃样片带上行驶中的列车比较。',
    rule:'给同一道边界安排两条观看路线，分别说明从哪边应该看清、从哪边可以淡下去。',
    exception:'一旦妨碍读数、视野或辨认危险边界，就放弃让边界消失的做法。'
  },
  {
    id:'wii', title:'任天堂 Wii · 底座改变站姿',
    url:'https://iwataasks.nintendo.com/interviews/wii/wii_console/0/1/',
    source:'任天堂 Iwata Asks，Wii 硬件访谈第 2 节',
    fact:'放置空间限制了主机的厚度。团队保留规整的长方体，用底座改变站姿，以吸入式光驱减少上方需要的空间。',
    rule:'主机不能改时，比较它与支承面怎样相接。把使用时需要留空的区域一起考虑。',
    exception:'如果造型要求用户移动设备才能正常操作，先恢复操作空间。'
  },
  {
    id:'n02', title:'nendo N02 · 椅背的一道横折',
    url:'https://www.nendo.jp/en/works/n02-recycle/',
    source:'nendo 为 Fritz Hansen 设计的 N02 Recycle，2019',
    fact:'椅背横折既给腰部留出空间，又与桌面的水平方向呼应。椅子并排后，折线能从一把接到下一把。',
    rule:'在一个零件上推敲折线的截面，再退出几步看这道边如何跨越多个零件。',
    exception:'若使用或分件需要在某处中断，就让线停在那里，允许视线自己跨过空隙。'
  },
  {
    id:'gloo', title:'nendo GLOO · 方身与圆盖',
    url:'https://www.nendo.jp/en/works/gloo/',
    source:'nendo 为国誉设计的 GLOO，2018，01 Glue Stick',
    fact:'方形胶棒可以涂到纸角。方盖的密封性不足，团队改用圆盖，宽边方便单手盖回。',
    rule:'把手接触的部分单独试一遍，必要时允许它的形状打破外壳的统一。',
    exception:'若改变形状没有改善操作或维护，就减少额外的边界。'
  },
  {
    id:'paper', title:'nendo Cabbage Chair · 外层展开',
    url:'https://www.nendo.jp/en/works/cabbage-chair-2/',
    source:'nendo，Cabbage Chair，21_21 DESIGN SIGHT，2008',
    fact:'把褶皱纸卷的外层逐层翻开，中心仍保持紧实，纸的回弹参与承托。',
    rule:'从一种材料动作出发，比较保持原样和逐渐展开的两个部位，追踪它们之间的截面。',
    exception:'材料不能这样成形，或层间留缝会积污时，先用单层转面验证效果。'
  },
  {
    id:'bus', title:'伦敦 New Routemaster · 窗带沿楼梯上升',
    url:'https://heatherwick.com/project/new-routemaster/',
    source:'Heatherwick Studio，New Routemaster，2012',
    fact:'两条窗带随乘客从下层到上层的真实路线升高，原来暗窄的楼梯间也得到了采光。',
    rule:'在外壳上找到与真实使用路径对应的几处转折，再检查它们能否形成一条自然的方向。',
    exception:'找不到对应的移动路线时，取消带方向暗示的线条。'
  },
  {
    id:'aeron', title:'Herman Miller Aeron · 边框托住一片面',
    url:'https://www.hermanmiller.com/products/seating/office-chairs/aeron-chair/design-story/',
    source:'Herman Miller，Aeron 设计史，1987、1994、2016',
    fact:'初代把多向伸展的织物直接露在外面，省去传统的厚软垫。后续改款又细分了张力区域。',
    rule:'将一块体量分成负责支承的边界和被它托住的面，比较边有多厚、面有多轻。',
    exception:'需要密封或防护的外壳不能照搬透空结构，保持原有支承与防护。'
  }
];

// The short titles and lessons below are editorial summaries, linked to the
// original publication or its author manuscript. IDs match the research index.
const papers = [
  ['Dorst 与 Cross · 问题和方案共同演化（2001）','10.1016/S0142-694X(01)00009-6',
    '把同一个问题分别交给一个零件和整个系统处理，比较改变了哪些空间关系。'],
  ['Jagtap · 专家与新手怎样研究产品造型（2018）','10.21278/idc.2018.0159',
    '先说明产品与同类相比要让人认出什么，再比较端部、接缝和嵌件。'],
  ['Yilmaz 与 Seifert · 从设计师的连续草图找变化（2011）','10.1016/j.destud.2011.01.003',
    '把相邻两稿放在一起，标出合并、反转或减少零件后，人的动作怎样改变。'],
  ['Brun 等 · 草图怎样改变可用的知识（2016）','10.1017/dsj.2016.13',
    '保留草图中意外发现的关系。连同因安装或材料问题被放弃的方向一并记录。'],
  ['Cila · 产品设计中的隐喻（2013）','10.4233/uuid:b7484b0f-9596-4856-ae9d-97c696f9de79',
    '从参照物提取一种动作，指出由目标产品的哪一个部分来完成它。'],
  ['Crilly 等 · 产品外形由哪些因素决定（2009）','10.1016/j.destud.2008.08.001',
    '同时记录外观意图和制造、使用、检修要求，出现冲突就说明做了什么取舍。'],
  ['Ranscombe 等 · 拆开汽车外形看品牌识别（2012）','https://purehost.bath.ac.uk/ws/files/268225/paper1.pdf',
    '分开查看轮廓、开口、面和图形。能认出某种特征，并不能说明更喜欢它。'],
  ['Ranscombe 等 · 比较同系列产品的比例关系（2012）','https://purehost.bath.ac.uk/ws/files/202503/2._A_METHOD_FOR_EXPLORING_SIMILARITIES_AND_VISUAL_REFERENCES_TO_BRAND.pdf',
    '找一组保持的比例和一组主动改变的比例，避免只靠外观相似推测设计动机。'],
  ['Bi 等 · 汽车侧影对安全与环保印象的影响（2017）','10.1017/dsj.2017.22',
    '整体尺寸固定时，分别比较实体和开口各占多少，重新测试目标产品上的感受。'],
  ['Valencia-Romero 与 Lugo · 瓶形与视觉组织（2017）','10.1017/dsj.2017.12',
    '沿不同高度和方向检查相邻截面的变化。瓶身实验不能直接决定别的产品该用多大的圆角。'],
  ['Honda 与 Yanagisawa · 新奇、复杂度与兴趣（2023）','10.1017/pds.2023.316',
    '分开记录第一眼的注意点和细看后的喜好。问题和观察时长都可能影响答案。'],
  ['Ranscombe 等 · 虚拟环境中的汽车造型推敲（2025）','10.1017/dsj.2025.10023',
    '回到人体尺度，按真实动作检查进出，发现冲突时允许修改整条轮廓。'],
  ['Kelly 与 Gero · 从设计过程记录寻找思路转折（2025）','10.1017/pds.2025.10301',
    '找到重新定义任务的时刻，再检查之后的形体变化。措辞的距离无法替代造型差异。'],
  ['Prats 等 · 草图中的形状变换（2009）','https://strathprints.strath.ac.uk/13637/6/strathprints013637.pdf',
    '把同一条线分别读成局部截面、体块交界和俯视布局，比较是否形成新的组合。'],
  ['Alcaide-Marzal 等 · 跨产品迁移三维造型方法（2020）','https://riunet.upv.es/bitstreams/f2c7dc07-0d7f-4f8c-988b-126bd61e2774/download',
    '保留体块之间的关系，重新分配比例。转到另一个产品后仍要重查功能和工艺。']
].map(([title,link,lesson],i)=>({id:'P'+(i+1),title,url:link.startsWith('10.')?'https://doi.org/'+link:link,lesson}));

// A route must still have the required editable regions and component
// relationships. For each geometry, a different intent can change which
// precedent matters. The order is an editorial fallback when cases are disabled.
const routes = {
  nest: {
    requires:['control','entry'], group:'内外嵌套',
    methods:[
      ['gloo',['scale','clean'],
        '把手指会碰到的窄边与外壳分开推敲，用戴手套的手从两侧试按固定按键。',
        '若手指或抹布卡在边缘，先把贴手处改平。','P3'],
      ['mazda3',['calm'],
        '让柱面上通长的台阶减弱，比较终端附近保留一小段内收时，正面能否读成完整一块。',
        '若收平后设备的操作边界难找，先恢复手边的局部落差。','P7'],
      ['paper',['weight'],
        '保留柱面的大轮廓，只在靠近终端处展开一小片折面。对比上端、手边和下端三道横截面。',
        '不要增加层层叠片。折边若需要跨过按键，就让它早点收住。','P5'],
      ['rf',['motion'],
        '叠看门帘开闭两种状态，让人手附近的小边界在两次观察中都保持完整。',
        '不把新的分缝延伸到门帘或导轨上。','P12']
    ]
  },
  span: {
    requires:['canopy','entry'], group:'上下叠合', junction:'檐柱分开',
    methods:[
      ['wii',['weight','scale'],
        '前挑长度不动，比较柱顶饰面齐平和稍退两种接法。分别从远处和檐下看支点落在哪里。',
        '若只在仰视时才显得轻，保留原接法，不再加深柱顶。','P8'],
      ['light',['calm','clean'],
        '让亮带沿檐底横向走到端头，在柱顶停下。换到斜向检查接缝是否又把两处连成一圈。',
        '亮带需要在檐柱之间中断，不要为追求反光连续堵住滴水口。','P10'],
      ['rf',['motion'],
        '比较门全开和闭合时檐底固定横边与活动边的前后次序，两种状态都应能指出固定的前端。',
        '不能借门帘上的一条线补齐檐底轮廓。','P7']
    ]
  },
  mouth: {
    requires:['entry','canopy'], group:'三面围合', junction:'檐柱相接',
    methods:[
      ['rf',['motion','weight'],
        '分别读门洞中心和靠柱处的纵截面。中心留空，外侧用原固定饰面连成内壁。',
        '如果入口纵深必须靠增加门套厚度才能看清，就先保住现有通道。','P14'],
      ['light',['calm','scale'],
        '从正面走向侧前方，观察柱内侧的亮带能否拐进檐底。只调整外饰的转面方向。',
        '若连续的反光让人误判开口边界，优先露出真实边缘。','P10'],
      ['n02',['clean'],
        '在两根柱与檐底相接的位置各试一段可拆样件。检查刷子经过转角时会不会被一个突出的接头挡住。',
        '不要为了对齐而增加压住两个可拆件的盖板。','P6']
    ]
  },
  rail: {
    requires:['base','entry'], group:'上下叠合', ground:'低位实边',
    methods:[
      ['n02',['clean','calm'],
        '把一片护面暂时取下再装回，沿着整排护面检查上沿。让横边在门洞两侧各自停住。',
        '若拆装后常常错台，缩短连续段，保留分块清洗的条件。','P8'],
      ['cx4',['weight','scale'],
        '从长侧面和车道各看一次，保持柱脚尺寸，比较护面上端的斜收与直收对视觉重心的影响。',
        '如果前面看成两只鼓出的脚，收回柱脚附近过宽的边。','P9'],
      ['bus',['motion'],
        '顺着实际接近设备的路线看下护面，在真实通道两边收住，让人知道横向的边到哪里结束。',
        '不让护面跨过通道，也不让它把人引向移动的部件。','P12']
    ]
  },
  pair: {
    requires:['entry','canopy'], group:'左右分立', junction:'檐柱分开',
    methods:[
      ['cx4',['weight','scale'],
        '在原有两柱内部比较朝前可见面的宽度，保持柱线竖直，斜看时再核对支点是否仍清楚。',
        '不向外扩大柱脚，也不要为了对称挤掉操作空间。','P9'],
      ['rf',['motion','clean'],
        '把中间活动区域留空，比较两侧固定边在门帘移动前后能否独立交代各自的位置。',
        '不要加横向盖条跨过门洞来凑一个整框。','P3'],
      ['laview',['calm'],
        '从街边与接近门洞的路线各走一次。街边看两根柱的反光，正面看左右净边的可辨度。',
        '柱面不能因弱化反光而把警示信息同时藏掉。','P11']
    ]
  },
  fold: {
    requires:['entry','side'], group:'转角相接',
    methods:[
      ['bus',['motion','scale'],
        '沿人实际走过前角的路径，记录柱面折边从视野消失、侧框前缘开始出现的位置。',
        '如果两条边暗示通向不可通行的一侧，就中断方向提示。','P1'],
      ['light',['weight','calm'],
        '前柱与侧框之间保留原有间距，比较人在转角前后看到的两段亮边怎样先后出现。',
        '不跨过玻璃补线。亮边出现重影时先调整金属折面。','P7'],
      ['paper',['clean'],
        '将转角前后的饰件分别试折，保留各自可擦到的外露面，让两件在视线上接续。',
        '不要用叠片连接独立零件。转角形成积污夹层时应终止折回。','P4']
    ]
  },
  float: {
    requires:['base','side'], group:'上下叠合', ground:'下缘内收',
    methods:[
      ['aeron',['weight','calm'],
        '侧框下沿和近地护片各试一次向内折回，远看比较哪一处阴影能托出上方完整的大面。',
        '只调整护片的可见厚度，不在防护面开孔或移动支承。','P15'],
      ['wii',['scale','motion'],
        '比较护片底边退进前后，远处能否读出主体与地面的关系，近看能否辨认真实落脚位置。',
        '暗缝不能被看成供人伸脚或放工具的开口。','P12'],
      ['gloo',['clean'],
        '在靠地的背光处试擦一段退边，必要时让这里的截面比侧框下缘更平缓。',
        '若刷子伸不到底部，先缩浅退边，再重新看整机的轻重。','P6']
    ]
  },
  panel: {
    requires:['side','control'], group:'隔角呼应',
    methods:[
      ['laview',['scale','calm'],
        '从侧面读信息，再走到终端试操作。比较两处金属边的明暗，检查是否能看出两者承担不同任务。',
        '不在玻璃上添加图案，也不要让两处边框都像按键。','P2'],
      ['gloo',['clean','motion'],
        '分别模拟手指接近终端与工具拆下侧框，独立确定两处边缘该在哪一段让开。',
        '遇到盖板开合或刷洗冲突时，允许两处用不同深浅的截面。','P6'],
      ['n02',['weight'],
        '比较两处饰边正面可见宽度与各自开口宽度的比例，保持大面完整，让小边框更细。',
        '两块之间不加连接条，也不强求两道边宽度相同。','P8']
    ]
  }
};

const checks = {
  scale:['远看与走到手边时，注意力有没有从整机转向操作处？','P11'],
  weight:['换到侧面，前端显轻的同时，后方还能看出支承吗？','P9'],
  clean:['擦洗后，第一个残留水迹的地方在哪里？','P6'],
  motion:['门停在中途时，能否指出接下来会移动的部分？','P12'],
  calm:['沿街经过时，哪些小亮边仍抢过了主体？','P7']
};

function transfer(card,intent,exclude=[]) {
  if (!card || !Object.hasOwn(routes,card.id) || !Object.hasOwn(checks,intent) ||
      !Array.isArray(card.zones) || card.blocked?.length || !Array.isArray(exclude)) return null;
  const route=routes[card.id];
  if (!route.requires.every(zone=>card.zones.includes(zone))) return null;
  // Older callers may supply only a region list. If the current signature is
  // provided, a stale route ID must not restore a contradictory relationship.
  const sig=card.signature||{};
  for (const field of ['group','junction','ground']) {
    if (route[field] && sig[field]!==undefined && sig[field]!==route[field]) return null;
  }
  const available=route.methods.filter(([id])=>!exclude.includes(id));
  const selected=available.find(([,goals])=>goals.includes(intent)) || available[0];
  if (!selected) return null;
  const [caseId,goals,step,avoid,paper]=selected;
  const [question,method]=checks[intent];
  const paperIds=[...new Set([paper,method])];
  // When changing a source, compare the resulting form, not its new name.
  if (!goals.includes(intent)) {
    paperIds.push('P13');
    return {caseId,apply:step+question+'换用这条经验后，指出哪两块的关系真的变了。',avoid,paperIds};
  }
  return {caseId,apply:step+question,avoid,paperIds};
}

module.exports={cases,papers,transfer};
