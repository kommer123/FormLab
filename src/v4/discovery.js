'use strict';
// Each lens links a real constraint to two mutually testable arrangements.
// Scores below express editorial priorities, not user ratings.
const lenses={
 scale:{title:'走近时，变小了',short:'远近尺度',role:'operator',goal:'人性尺度',
  idea:'远看是一台完整的大设备。走近时，手边的小操作区才显出来。',
  habit:'同一圈醒目的边，必须同时告诉司机和操作者去哪里吗？',
  routes:['大外壳包住小界面，让接触面在近处才露出来。','把两个使用面分开，让人沿转角从大开口转向小界面。'],
  order:'nest panel fold mouth pair span float rail',match:/远近|走近|亲和|尺寸|小巧|大与小|尺度|触摸|温暖|人性|操作|亲切|距离|细腻|手边/},
 weight:{title:'前面轻轻探出，后面稳稳托住',short:'轻重对比',role:'street',goal:'轻盈',
  idea:'把重量留在机身后部，让伸出的前檐显得轻而薄。',
  habit:'想让设备显轻，是否需要把每条边都削薄？',
  routes:['薄檐在柱顶停住，前端比机身轻。','把下护面藏到主体后，利用底部的空隙托起整机。'],
  order:'span float rail fold pair nest mouth panel',match:/薄|悬|厚|稳|重|力量|扎实|轻|低伏|贴地|重心|漂/},
 clean:{title:'把容易弄脏的地方连起来',short:'清洁与维护',role:'service',goal:'易清洁感',
  idea:'把经常要刷洗的表面分成一组，让它和长期保留的机身各自完整。',
  habit:'更换一块磨损的护面，是否必须破坏整台设备的外观？',
  routes:['把易损区集中在作业口，靠近通道的面向内转。','把易损区留在靠地的一长条，上面的机身保持连贯。'],
  order:'rail mouth fold pair float panel nest span',match:/维护|检修|泥|清洁|卫生|干净|污|刷|清理|修理|换件|好洗|水痕/},
 motion:{title:'门开了，入口的形状还在',short:'开合与动势',role:'driver',goal:'入口明确',
  idea:'关门时看得到完整的前脸。门升起后，司机仍能看清两侧的边界。',
  habit:'中间的大门一消失，设备的正面就会散成两半吗？',
  routes:['把两侧和顶部合成一个连续的开口。','让两边各自站稳，即使中间完全空着也能指出入口。'],
  order:'pair mouth span fold nest rail panel float',match:/开合|闭合|开门|动作|运动|速度|司机|倒车|车辆|动势|引导|前进|行驶/},
 calm:{title:'从街边看，只有一整面',short:'沿街观感',role:'street',goal:'街面协调',
  idea:'从侧面经过时先看到完整机身。转到门前再看清界面和检修边界。',
  habit:'每个功能都需要从远处就被看见吗？',
  routes:['让前面与侧面的方向接起来，保留一条长边。','把信息压到两个小而深的局部，周围的大面保持安静。'],
  order:'fold panel span nest rail float mouth pair',match:/环境|整体|克制|简洁|街|安静|平静|城市|融入|极简|整齐|秩序|干扰|安宁/}
};
const observers={
 operator:['走近操作区','先看哪里能动手，再看操作区与外壳如何相接。','站在按钮前后各退三步，记录首先被认作操作面的地方。'],
 driver:['车辆接近','让空出的通道先于周围饰面被看见。','从偏左、正中、偏右三个位置复查通道边界和原警示。'],
 street:['沿街经过','从侧面绕到正面，大体块的前后顺序应当连贯。','从远处走到前角，指出主轮廓在什么位置被截断。'],
 service:['清洗检修','把需要反复触碰的部分同长期保留的外壳分开。','沿实际拆装路径逐块确认，记录第一处卡手或积水的地方。']
};
const forms={
 nest:['外壳内嵌','操作区是大壳里较小的一层','control','人性尺度'],
 span:['檐口悬挑','薄前檐伸出厚实机身','canopy','轻盈'],
 mouth:['入口内折','檐底与门柱围成一个深口','entry','深邃'],
 rail:['低位横带','长护面把重量留在下方','base','可替换感'],
 pair:['双柱支承','两侧柱独立托住上部','entry','支撑感'],
 fold:['转角延伸','正面与长侧面在前角交接','side','转角可见'],
 float:['底部内收','一道低位阴影让主体离地','base','悬浮'],
 panel:['双面呼应','两个小界面隔着转角呼应','control','层次感']
};
function choose(text,fallback='scale'){
 if(!Object.hasOwn(lenses,fallback))throw Error('请选择研究方向');
 const scores=Object.keys(lenses).map(k=>[k,(text.match(new RegExp(lenses[k].match,'g'))||[]).length]);
 const [id,n]=scores.sort((a,b)=>b[1]-a[1])[0];return n?id:fallback;
}
function discover(project,opts,model){
 const {intent,view,topic}=opts,L=lenses[intent],obs=observers[view],f=project.fixed;
 const target=model.data.goals.filter(g=>topic.includes(g.name)).sort((a,b)=>b.name.length-a.name.length)[0];
 const footprint=Math.round(f.doorWidth/f.bodyWidth*100);
 const facts={
  scale:'门洞占整机宽度约 '+footprint+'%，操作界面却只供一个人近距离使用。',
  weight:'前檐伸出 '+f.canopyProjection+' mm，主体深 '+f.bodyDepth+' mm。哪部分先被看作支撑？',
  clean:'入口宽 '+f.doorWidth+' mm，底边沿机身延伸 '+f.bodyDepth+' mm。',
  motion:'卷帘开合会改变正面约 '+footprint+'% 宽度上的可见内容。导轨的位置始终不变。',
  calm:'侧面长 '+f.bodyDepth+' mm。信息板宽约占它的 '+Math.round(f.sidePanelWidth/f.bodyDepth*100)+'%，与玻璃前后分层。'
 };
 return {title:topic||L.title,idea:L.idea,fact:facts[intent],habit:L.habit,routes:L.routes,view:obs[0],focus:obs[1],check:obs[2],
   goal:target?.name||L.goal,cue:target?.cue||model.target(L.goal).cue,match:target?.name||'',lens:L.short};
}
module.exports={lenses,observers,forms,discover,choose};
