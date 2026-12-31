'use strict';
// Analytical elevation and parallel projection. The anchor locations that lack CAD
// coordinates are schematic and identical for every composition in a batch.
let serial=0;
function figure(c,project,mode='iso',small=false,door=0,blind=false) {
 const f=project.fixed,H=220,k=H/f.totalHeight,W=f.bodyWidth*k,D=f.bodyDepth*k,P=f.canopyProjection*k,
   a=(W-f.doorWidth*k)/2,w=W-2*a,top=H-f.doorHeight*k, cap=9, base=28,
   b=D*.12, slope=Math.tan(f.roofSlopeDeg*Math.PI/180),
   rear=b+Math.min(D*.24,48/slope), fall=slope*(rear-b),
   sw=k*f.sidePanelWidth,sh=k*f.sidePanelHeight, sx=D*.56-sw/2, sy=H*.51-sh/2;
 const id=c.id, only=mode==='front',side=mode==='side',u=side?0:only?1:.89,v=side?1:only?0:.612,
   j=only||side?0:.177,l=only||side?0:.207;
 const width=W*u+(P+D)*v, height=H+W*j+P*l+Math.max(b*l,D*l-fall);
 const start=(side?0:Math.max(b*l,D*l-fall)),x0=P*v;
 const n='f'+(++serial),fill=x=>'url(#'+n+x+')',ink='#586573', dark='#263645', trim='#a6b1ba',
   hot=blind?'#6b8092':'#fa642b',light=blind?'#91a4b1':'#ff9960',deep=blind?'#374e61':'#bc4119';
 const outline=small?1.6:.68;
 const poly=(p,color,stroke=ink,weight=outline)=>'<polygon points="'+p+'" fill="'+color+'" stroke="'+stroke+'" stroke-width="'+weight+'"/>',
 rect=(x,y,ww,hh,color,stroke='none',r=0,weight=outline)=>'<rect x="'+x+'" y="'+y+'" width="'+ww+'" height="'+hh+'" fill="'+color+'" stroke="'+stroke+'" rx="'+r+'" stroke-width="'+weight+'"/>',
 line=(x,y,X,Y,stroke=ink,weight=outline)=>'<path d="M'+x+' '+y+'L'+X+' '+Y+'" stroke="'+stroke+'" fill="none" stroke-width="'+weight+'"/>',
 point=(x,y,z)=>[x0+u*x+v*y,start+x*j-y*l+z].join(','),
 face=(coords,col,stroke=ink,weight=outline)=>poly(coords.map(p=>point(...p)).join(' '),col,stroke,weight),
 front=(dist=0)=>'<g transform="matrix('+[u,j,0,1,x0+v*dist,start-l*dist].join(' ')+')">',
 flank=()=>'<g transform="matrix('+[v,-l,0,1,x0+W*u,start+W*j].join(' ')+')">',
 grad=(id,a,b,d='x')=>'<linearGradient id="'+n+id+'" x2="'+(d==='x'?1:0)+'" y2="'+(d==='x'?0:1)+'"><stop stop-color="'+a+'"/><stop offset="1" stop-color="'+b+'"/></linearGradient>';
 let m='<defs>'+grad('glass','#273845','#607888','y')+grad('side','#dce3e7','#aab7c2')+grad('shell','#ffffff','#dde4e9','y')+
   grad('door','#83919c','#586a79','y')+grad('top','#fafcfd','#e0e6ed','y')+grad('rear','#eff4f7','#c3d0db','y')+
   '<filter id="'+n+'blur" x="-50%" y="-100%" width="200%" height="300%"><feGaussianBlur stdDeviation="5"/></filter></defs>';
 const gap=id==='float',rail=id==='rail',fold=id==='fold',nest=id==='nest',span=id==='span',mouth=id==='mouth',pair=id==='pair',panel=id==='panel';
 const cuts=Object.fromEntries((c.profiles||[]).map(p=>[p.zone,p]));
 // Emphasise the relief at workbench scale. A measured depth is enlarged
 // up to the illustrative cap. Unknown values use the relative section only.
 // Projection offsets are expressed in local (pre-transform) coordinates.
 const amount=(p,cap)=>p.depth==null?cap:Math.min(cap,Math.max(0,p.depth*k*8));
 const iso=!only&&!side;
 const delta=(d,onSide)=>!iso?[0,0]:onSide?[-u/v*d,-(j+l*u/v)*d]:[v/u*d,-(l+j*v/u)*d];
 let piece=0;
 function strip(zone,x,y,w,h,vertical=false,reverse=false,onSide=false,tint=true){
   const p=cuts[zone];
   if(!p||w<=0||h<=0)return '';
   const d=amount(p,Math.min(6,(vertical?h:w)*.30)),clip=n+'clip'+(++piece);
   const ends=p.stations.map(s=>{
     const r=reverse?1-s.u:s.u,[dx,dy]=delta(s.ratio*d,onSide);
     const X=x+dx+(vertical?0:r*w),Y=y+dy+(vertical?r*h:0);
     return [[X,Y],[X+(vertical?w:0),Y+(vertical?0:h)]];
   });
   let g='<clipPath id="'+clip+'">'+rect(x,y,w,h,'white')+'</clipPath><g data-cut="'+zone+'" clip-path="url(#'+clip+')">'+rect(x,y,w,h,dark);
   const palette=zone==='base'&&gap?[light,'#283b49',deep,'#192d3d']:tint?[light,hot,deep,dark]:['#f2f6fa','#c2ced7','#7e91a2','#435766'];
   for(let i=0;i<ends.length-1;i++){
     const [A,B]=ends[i],[C,D]=ends[i+1];
     const rise=(p.stations[i+1].ratio-p.stations[i].ratio)*(p.depth==null?1:Math.min(1,d/3));
     const shade=rise<-.08?0:rise>.28?3:rise>.07?2:1;
     g+=poly([A,B,D,C].join(' '),palette[shade],palette[shade],.35);
   }
   return g+'</g>';
 }
 function baseStrip(x,w,onSide){
   return strip('base',x,gap?H-19:H-base,w,gap?14:rail?base-5:9,true,rail,onSide,rail);
 }
 if(!small){
   m+='<g opacity=".26" filter="'+fill('blur')+'">'+(only||side?rect(x0,H-2,width-x0,6,ink):face([[0,0,H+2],[W,-5,H+4],[W+22,D,H+5],[2,D,H+4]],ink,'none'))+'</g>';
 }
 // Back-to-front: draw the lower roof before the side wall. In projection a
 // steep slope turns away, so its underside must not cover the visible wall.
 if(iso){
   m+='<g data-roof="rear">'+face([[0,rear,fall],[W,rear,fall],[W,D,fall],[0,D,fall]],fill('rear'))+'</g>';
   if(slope<l+j*v/u)m+='<g data-roof="slope">'+face([[0,b,0],[W,b,0],[W,rear,fall],[0,rear,fall]],fill('side'))+'</g>';
 }
 if(!only){
   m+=flank()+poly('0,2 '+b+',6 '+rear+','+(fall+6)+' '+D+','+(fall+6)+' '+D+','+H+' 0,'+H,fill('side'));
   m+=rect(0,H-5,D,5,dark)+rect(1,H-base,D-2,base-(gap?14:5),rail?hot:fill('shell'),ink,1);
   if(gap)m+=rect(3,H-14,D-6,10,dark)+rect(3,H-15,D-6,2,hot);
   if(rail)m+=poly('1,'+(H-base)+' '+(D-1)+','+(H-base)+' '+(D-1)+','+(H-base+4)+' 1,'+(H-base+4),light,deep);
   m+=baseStrip(1,D-2,true);
   for(let i=1;i<6;i++)m+=line(D*i/6,H-base+1,D*i/6,H-(gap?15:6),rail?deep:trim,.56);
   const gy=fall+15,gh=H-gy-base-10;
   m+=rect(12,gy,D-24,gh,fill('glass'),dark,5,1.2);
   m+='<path d="M18 '+(gy+1)+' h'+(D*.38)+' l'+(-D*.21)+' '+(gh-2)+' H18q-5 0-5-5V'+(gy+6)+'q0-5 5-5Z" fill="#effbff" opacity=".085"/>';
   for(let i=1;i<5;i++)m+=line(12+(D-24)*i/5,gy+1,12+(D-24)*i/5,gy+gh-1,'#263640',.83);
   m+=rect(sx-3,sy-3,sw+6,sh+6,panel?hot:dark,dark,3)+rect(sx,sy,sw,sh,'#e5e9ed',panel?light:ink,1.5);
   if(fold)m+=rect(sx-4,sy-2,7,sh+4,hot,deep,.8);
   if(gap)m+=rect(sx-1,sy+sh,sw+2,3,hot);
   if(fold)m+=strip('side',sx-9,sy-3,9,sh+6,false,false,true);
   else if(gap)m+=strip('side',sx-2,sy+sh,sw+4,6,true,false,true);
   else if(cuts.side){
     const edge=panel?7:4;
     m+=strip('side',sx-edge,sy-edge,edge,sh+2*edge,false,false,true,panel)+strip('side',sx+sw,sy-edge,edge,sh+2*edge,false,true,true,panel);
     m+=strip('side',sx,sy-edge,sw,edge,true,false,true,panel)+strip('side',sx,sy+sh,sw,edge,true,true,true,panel);
   }
   if(!small){
     m+=rect(sx+sw*.09,sy+sh*.2,sw*.28,sh*.095,'#80909a')+rect(sx+sw*.09,sy+sh*.39,sw*.5,sh*.036,trim)+rect(sx+sw*.09,sy+sh*.49,sw*.36,sh*.036,trim);
     for(let i=0;i<5;i++)m+=rect(sx+sw*(.65+i*.048),sy+sh*(.73-i*.071),sw*.029,sh*(.11+i*.071),'#9eacb7');
     m+=line(rear,fall+8,rear,gy-1,trim)+line(D-6,fall+7,D-6,H-6,ink,.53);
   }
   m+=rect(0,cap,fold?9:4,H-cap-base,fold?deep:'#becad3',ink,0,.5)+'</g>';
 }
 if(!side){
   const y=H*.745,lower=H-(H-top)*door;
   m+=front()+rect(0,cap,W,H-cap,fill('shell'),ink,1.6)+rect(a-.65,top-.7,w+1.3,H-top+.7,dark,ink);
   if(door>0)m+=rect(a+3,lower,w-6,H-lower,'#253440')+poly((a+3)+','+H+' '+(a+w-3)+','+H+' '+(a+w-14)+','+Math.max(lower,H-16)+' '+(a+14)+','+Math.max(lower,H-16),'#4f5c65','none');
   if(lower>top+3){
     m+='<g data-part="shutter">'+rect(a+1.8,top+2,w-3.6,lower-top-3,fill('door'));
     for(let z=top+6;z<lower-2;z+=small?14:6.5)m+=line(a+2,z,a+w-2,z,'#3d4f5d',small?1.45:.67)+(small?'':line(a+2,z+.8,a+w-2,z+.8,'#a8b5bd',.37));
     m+=rect(a,lower-2,w,2.3,dark)+'</g>';
   }
   m+=rect(a-1.2,top-19,w+2.4,14,'#33424e',ink,1.6);
   if(!small) m+=rect(a+4,top-14,w*.38,1.9,'#a2b0bc')+rect(a+w-10,top-14,5,2.3,'#dbe1e6');
   for(let i=0;i<2;i++){
     const x=i?W-a:0;
     m+=rect(x+1,cap+1,a-2,H-cap-2,fill('shell'),trim,1);
     m+=rect(i?x:x+a-4,top-3,4,H-top+3,'#a4b0bc',ink,.6,.5);
     if(pair)m+=rect(x+1.2,cap+3,a-2.4,H-cap-4,hot,deep,1.2)+rect(x+2,cap+4,2,H-cap-6,light);
     if(rail)m+=rect(x+.5,H-base,a-1,base-4,hot,deep,1);
     if(gap)m+=rect(x,H-13,a,12,dark);
     if(span)m+=strip('entry',x,cap,a,top-cap-6,true,true,false,false);
     else if(rail)m+=strip('entry',x,H-base-15,a,15,true,false,false,false);
     else if(cuts.entry){
       const edge=mouth?a*.64:pair||fold||nest?a-1:5;
       m+=strip('entry',i?x+.5:x+a-edge-.5,mouth?top-9:cap+1,edge,
         H-(mouth?top-9:cap+1)-(fold?base:4),false,fold?!i:!!i,false,!nest);
     }
     m+=baseStrip(x+.5,a-1,false);
     m+=rect(x,H-4,a,4,dark);
     if(!small&&!pair)m+=line(x+.9,H-base,x+a-1,H-base,rail?deep:trim,.58);
   }
   if(fold)m+=poly([[W-8,cap+1],[W,cap+1],[W,H-base],[W-3,H-base],[W-8,H-base-9]].join(' '),hot,deep,.5);
   if(nest){
     const x=W-a+.5;
     m+=poly(x+','+(y-32)+' '+(W-4)+','+(y-40)+' '+(W-.8)+','+(y-36)+' '+(W-.8)+','+(y+28)+' '+(x+6)+','+(y+36)+' '+x+','+(y+31),deep,deep,.5);
     m+=strip('control',x+1,y-30,a-3,60);
   }
   if(panel)m+=strip('control',W-a+.8,y-17,a-1.6,34,true);
   if(!panel&&!nest)m+=strip('control',W-a*.93,y-12,a*.86,24,false,false,false,false);
   m+=rect(W-a*.84,y-10,a*.68,20,dark,ink,1.3)+rect(W-a*.75,y-7.8,a*.5,7.6,'#9bacb7')+rect(W-a*.74,y+4,a*.2,1.6,'#fff');
   m+='</g>';
 }
 const roof=cuts.canopy;
 const e=roof?cap-roof.stations[0].ratio*amount(roof,7):cap;
 if(!only){
   const edge=roof&&P>0?roof.stations.map(s=>[-P+P*s.u,cap-s.ratio*amount(roof,7)]):[[-P,e]];
   m+=flank()+poly([[-P,0],[b,0],[rear,fall],[D,fall],[D,fall+7],[rear,fall+7],[b,8],...edge.slice().reverse()].join(' '),fill('shell'),ink);
   if(roof&&P>0){
     for(let i=1;i<edge.length;i++)m+=line(...edge[i-1],...edge[i],span||mouth?hot:deep,1.7);
   }
   m+=line(b,8,rear,fall+7,ink)+line(rear,fall+7,D,fall+7,ink)+'</g>';
 }
 if(!side){
   m+=front(-P)+rect(0,0,W,e,fill('shell'),ink,1.2);
   if(only&&e<cap)m+=rect(.5,e,W-1,cap-e,dark);
   if(mouth)m+=strip('canopy',a*.36,e-5,W-a*.72,5,true);
   else m+=rect(.8,e-2,W-1.6,span?3:2,span?hot:dark);
   m+='</g>';
 }
 if(iso){
   m+='<g data-roof="front">'+face([[0,-P,0],[W,-P,0],[W,b,0],[0,b,0]],fill('top'))+'</g>';
   if(!small)m+=line(...point(3,-P+5,0).split(','),...point(W-3,-P+5,0).split(','),'#c0c9d1',.48);
 }
 const pad=small?5:15;
 return '<svg class="machine" viewBox="'+[-pad,-pad,width+pad*2,height+pad*2].join(' ')+'" xmlns="http://www.w3.org/2000/svg" stroke-linejoin="round" role="img" aria-label="体块关系示意">'+m+'</svg>';
}
function sectionGraph(p){
 const before=p.before?'<polyline fill="none" points="'+p.before.map(s=>[15+270*s.u,17+62*s.ratio].join(',')).join(' ')+'" stroke="#596777" stroke-width="2" stroke-dasharray="5 4"/>':'';
 const pts=p.stations.map(s=>[15+270*s.u,17+62*s.ratio]),d=pts.map(v=>v.join(',')).join(' ');
 return '<svg class="profile" viewBox="0 0 300 103"><path d="M15 17h270M15 48h270M15 79h270" stroke="#ccd4db" fill="none" stroke-dasharray="4 4"/><polygon points="15,17 '+d+' 285,17" fill="#ffeee4"/>'+before+'<polyline fill="none" points="'+d+'" stroke="#ef622f" stroke-width="2"/>'+pts.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="3" fill="white" stroke="#ec6329" stroke-width="2"/>').join('')+'</svg>';
}
module.exports={figure,sectionGraph};
