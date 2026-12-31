'use strict';
// Fictional outdoor service bay for testing the design workflow. All units in mm.
const station={
  name:'公共设备维护舱',
  source:'公开教学样例。假设园区设置多台维护舱，供工作人员检修移动机具。下列尺寸与使用场景均为虚构。',
  reported:{sidePanelPitch:1000,approxCornerRadius:80,approxRearInnerRadius:45},
  fixed:{bodyWidth:3600,bodyDepth:5500,totalHeight:4300,doorWidth:2600,doorHeight:3300,canopyProjection:950,roofSlopeDeg:7,sidePanelWidth:1250,sidePanelHeight:850},
  keep:['舱体宽 3600 mm、深 5500 mm、高 4300 mm，顶面排水坡度 7°，雨篷伸出 950 mm。','卷帘门净口 2600 × 3300 mm，保留两侧导轨、检修盖、门前终端和安全装置。','侧面舱号与操作说明共用 1250 × 850 mm 的信息板，透明保护玻璃与安装点固定。'],
  zones:{
    control:{name:'维护终端',work:'终端外圈金属面板',lock:'原显示器保持齐平。刷卡口和实体键原位保留。',check:'戴工作手套读小字、刷卡和返回，检查手背与面板的距离。',prefer:'H1 H2 H3 H4 H5 H6 D3 E7 F4 F7 I8',role:'operator'},
    entry:{name:'机具通道',work:'门框导轨外侧的可拆盖件与邻接饰面',lock:'保留卷帘门全行程、检修开口、紧固点与原有防夹设施。',check:'核对推车最宽处及工具操作范围，测试独立拆盖。',prefer:'C1 G1 D4 C2 D6 I2 B8 F8',role:'driver'},
    side:{name:'舱号与使用说明',work:'信息板外围的金属结构与标识布局',lock:'保留信息板安装尺寸及保护玻璃，不删减安全说明。',check:'比较从园路寻找舱号和贴近阅读说明时的遮挡情况。',prefer:'I1 I2 I5 I7 E4 F3 F8 B5 A6',role:'street'},
    base:{name:'底部防护',work:'维护舱下部的防磨护片',lock:'不改设备基础、接地端子和通风孔。',check:'核对备用件安装间隙与清扫工具的可达性。',prefer:'J1 J2 J4 J7 J8 A4 C5 F6 F7',role:'service'},
    canopy:{name:'雨篷',work:'原雨篷内的边缘薄板',lock:'保持悬臂跨度、连接件、排水坡度与门前净高。',check:'分别检查侧光下的外观平直度和连接件的实际承载。',prefer:'C7 I5 I6 B3 E4 E6 I1 D5',role:'street'}
  },
  roles:{
    driver:{name:'机具推送员',question:'推送工具车进门时能否看清可用宽度？',view:'工具车后方及侧方',metric:'推送途中停下修正方向的次数',prefer:'C1 D4 G1 H7 B8 C2 I2 F8'},
    operator:{name:'领用人员',question:'戴手套能否完成领用登记？',view:'站在终端前抬手操作',metric:'首次准确操作的比例与读错信息的次数',prefer:'H1 H2 H3 H5 H6 D3 E7 B7 H4'},
    street:{name:'园区访客',question:'能否找到指定的维护舱并辨认使用规则？',view:'园路入口及信息板前',metric:'正确认舱所需距离与复述说明的准确率',prefer:'I1 I2 I5 I7 I8 C7 F3 E4 H4 A8'},
    service:{name:'维保技师',question:'能否确认拆盖起点和所需工具？',view:'近距侧视与打开检修盖后',metric:'首次定位时间和误拆件数',prefer:'J1 J2 J3 J5 J7 J8 G7 F6 F2'}
  }
};
const families={A:'体量',B:'空间',C:'方向',D:'截面',E:'曲面',F:'边界',G:'秩序',H:'识别',I:'整体',J:'构造'};
const kinds={layout:'平面分区',seam:'分缝',fold:'折面',curve:'曲面',rib:'加强特征',step:'层差',groove:'凹槽',array:'平面排列'};
// 所引用的是推导方法，关联原理是本项目的工程转译，不是论文提供的因果模型。
const methods={
  A:[2,6,8],B:[3,6,7],C:[1,9,10],D:[6,9,12],E:[2,10,12],F:[7,8,11],G:[8,13,15],H:[4,13,14],I:[2,5,7],J:[1,4,16]
};
const stages=[
 ['界定任务',[1,2],'先确定观察者、冲突和允许变动的局部。'],
 ['抽取关系',[3,4,5],'保留来源的组织关系，去掉具象符号。相互独立地提出候选。'],
 ['设计假设',[6,7,8],'列出中间视觉属性、形式原理和不希望出现的误读。'],
 ['几何试验',[9,10,11,12],'冻结功能与基准，单变量三档，保留原状和中间状态。'],
 ['分开验证',[13,14,15,16],'先看感知与任务，再记录配色、偏好、表现和局部修改。']
];
if(typeof module!=='undefined')module.exports={station,families,kinds,methods,stages};
