// Independent depth planes for the observatory, flexible rig, and orbiting desk props.
function roomBack(t,dx,dy,pull){
 let h=t*.14
 save(-dx*.73,-dy*.57)
 rect(-1600,-1500,5500,5000,"#100838");space(t,56*t)
 save(364+25*sin(h),130+29*cos(h),-.34)
 const rr=354
 for(let i=0;i<22;i++){let a=rr*(1.19+i*.038);arc(0,0,a,pi,2*pi,i%3?'#8063c5':'#a1d9fe',i===8?12:3,a*.223)}
 glow(-200,-60,552,'#156aff',.64)
 ball(2,0,0,rr,.13*t+.3,.18,720)
 for(let i=0;i<22;i++){let a=rr*(1.19+i*.038);arc(0,0,a,0,pi,i%3?'#7966c1':'#ccf2ff',i===8?12:3,a*.223)}
 end()
 glow(1260,800,600,"#562cff",.65)
 ball(1,1480,185,72,.09*t,-.25,220)
 end()
 save(-dx*.38,-dy*.32)
 // Curved panoramic frame
 const P='M-200 787 Q-15 783 120 816 C520 920 1070 858 1430 698 Q1570 634 1620 473 L1780 -300 L2600 -300 L2600 1320 L-600 1320 L-600 741Z'
 path(P,'#100c4c',180);path(P,'#4c30a8',134);path(P,'#9262ed',120);path(P,'#281364',101);path(P,'#4e3198',64);path(P,'#8a74ff',47);path(P,grad(1650,0,1750,980,'#200c60','#352188','#150c49'))
 path('M-320 -230 L-120 795 Q-85 852 108 935 L-120 926 L-530 920 L-530 -230Z','#331576',146)
 path('M-320 -230 L-120 795 Q-85 852 108 935','#a989ff',16)
 path('M-160 -210 Q830 67 1690 -117 L1806 -296 L-200 -430Z','#48279f')
 path('M-160 -210 Q830 67 1690 -117','#7149e6',14)
 save(1757,252,.17)
 rect(-47,-528,360,1000,'#140c49',72);rect(-13,-408,298,824,grad(0,0,300,0,'#482899','#392580'),52)
 rect(9,-217,14,405,ice,9);glow(14,0,131,'#00dfff',.28)
 rect(66,-198,183,490,'#180c51',27)
 for(let i=0;i<8;i++){rect(83,-171+i*24,144,12,i<4?'#3e3092':'#23186b',6);rect(83,-171+i*24,20+100*(.5+.5*sin(4*t+i)),12,i<4?'#6feccd':'#936bfa',5)}
 for(let i=0;i<3;i++){dot(156,60+i*88,34,'#5235b6');dot(156,59+i*88,25,['#ff7953',lime,'#3eddb0'][i]);shine(147,47,10)}
 end()
 // gently reflected window light
 poly([940,-200,1020,-200,400,855,320,855],'#9abbff0b')
 poly([1040,-200,1240,-200,620,855,420,855],'#9abbff08')
 end()
}
function hand(x,y,rot,open,flip){
 save(x,y,rot,flip,1);let f='#ff936d'
 dot(0,0,28,f,31)
 for(let i=0;i<4;i++){let u=i/3;save(8+u*5,-19+u*13,(u-.48)*open*1.37+.04);rect(-6,-7,24+(1-abs(u-.45))*29*open,15,i===0?'#ffad73':f,8);end()}
 save(-9,-13,-1.01*open);rect(-8,-12,30+open*10,22,'#ffae7a',10);end();end()
}
function arm(x,y,x2,y2,side,open,a){
 // Circle-intersection elbow solve keeps sleeve joints connected during the pull
 let dx=x2-x,dy=y2-y,d=hypot(dx,dy),len=max(d*.507,161),h=sqrt(max(0,len*len-d*d/4))
 let ex=(x+x2)/2-side*h*dy/d,ey=(y+y2)/2+side*h*dx/d
 for(let [f,w,oy] of [['#092f61',85,4],['#329f9d',81,1],['#8de55a',70,-4],['#c9fa53',51,-11]])poly([x,y+oy,ex,ey+oy,x2,y2+oy],f,w)
 save(x2,y2,atan2(y2-ey,x2-ex));rect(-36,-43,39,86,'#281461',11);rect(-34,-41,8,80,'#7641ba',3);rect(-13,-29,6,32,ice,3);end()
 hand(x2,y2,a,open,side)
}
function pilot(t,alarm,pull,cupX,cupY){
 let jerk=bell(t,2.16,.19),breath=sin(3.1*t),strain=S(14.1,17.8,t)
 let x=646+12*breath-54*alarm-30*jerk+122*strain,y=555+7*breath-18*alarm-23*jerk-34*strain
 // seat
 rect(417,497,400,553,'#190d48',127);rect(443,516,348,550,'#5428aa',130);rect(457,538,311,550,'#3e1a7a',125)
 let lx=349-22*jerk+105*strain,ly=807-26*alarm-48*jerk-35*strain
 let grab=S(1.89,2.22,t)
 let rx=mix(cupX-70,825+29*jerk+110*strain,grab),ry=mix(cupY+8,696-80*jerk-82*strain+13*sin(t*4),grab)
 arm(x-99,y+167,lx,ly,-1,.35+alarm*.49,.1-.3*alarm)
 arm(x+98,y+164,rx,ry,1,.08+.88*grab,-.1-.53*grab)
 save(x,y,(-.082*alarm+.145*strain+.015*breath))
 // flight jacket, badge and collar
 path('M-171 430 L-154 205 C-154 68 138 72 143 193 L176 430Z',grad(-172,202,173,217,'#17949b','#87e75e','#efff77'))
 path('M-166 414 L-149 193 Q-126 329 114 366 L161 445Z','#25b481')
 path('M-113 128 Q-64 281 132 335','#290f62',39);path('M-113 119 Q-64 272 132 326','#793cb9',9)
 dot(3,109,108,'#14365c',55);dot(5,99,108,'#edff87',53);dot(8,100,93,'#281456',42);rect(-51,44,113,87,'#cc4d50',38)
 dot(80,212,32,ink);dot(80,212,24,'#3a88ce');ring(80,212,34,cream,5,9,-.43);shine(81,209,15)
 // Head with follow-through
 save(-2,-12+3*breath,-.064+.13*strain-.13*jerk-.016*alarm,1.11)
 const focus=S(.93,1.35,t),gazeY=12-4*focus+12*S(17.41,18.4,t),gaze=10+6*focus
 dot(-9,-57,145,'#26104e',153)
 dot(-121,4,34,'#dd5861',45);dot(-118,8,17,'#9f354f',26)
 dot(125,6,30,'#ffb464',42)
 dot(3,-10,131,grad(-120,39,135,-13,'#c24a5b','#fa7d60','#ffb16f'),136)
 dot(24,1,108,grad(-71,18,118,1,'#ff956a','#ffbc76'),119)
 // hair with sharply cut locks and a warm reflected rim
 const hair='M-120 25 Q-149 1 -144 -43 Q-185 -74 -145 -118 C-133 -174 -94 -212 -35 -206 Q-12 -250 52 -219 Q116 -242 132 -175 C190 -167 176 -94 136 -89 Q122 -51 72 -72 Q35 -49 -13 -91 Q-27 -58 -75 -57 Q-87 -13 -120 -23Z'
 path(hair,grad(-35,-221,7,-26,'#743577','#3a1458','#230e4a'))
 path('M-145 -117 Q-103 -216 -25 -188 Q14 -240 67 -193 Q97 -187 98 -164 Q78 -174 61 -157 Q24 -190 0 -156 Q-76 -179 -109 -124Z','#9c4280')
 path('M60 -218 Q115 -233 133 -175 Q182 -163 151 -112 Q145 -156 115 -146 Q105 -197 60 -218',alarm?'#ffac69':'#98edff')
 path('M-130 -95 Q-97 -131 -61 -132 Q-116 -106 -91 -88 Q-113 -88 -130 -95','#582269')
 for(let i of [-1,1]){
 let xx=32+i*54,yy=-13-(i===1?2:0)
 dot(xx+i*10,34,28,'#ed6956',14)
 let blink=max(bell(t,.765,.053),bell(t,3.85,.06),bell(t,14.71,.055),bell(t,16.78,.05))
 save(xx,yy)
 let rh=(28+alarm*11)*(1-blink)
 if(rh>4){
 el(0,0,31+alarm*4,rh);fill('#fff6e3');save();c.clip()
 dot(gaze,gazeY,16-5*alarm,'#270e47',19-5*alarm);dot(gaze+4,gazeY-7,4.6,'white');end()
 }else poly([-28,-1,0,3,26,-2],'#4f1d4d',6)
 save(0,-41-alarm*13-jerk*6,i*(.02+.27*alarm));path('M-22 1 Q0 -11 22 -2','#4a1746',12);end();end()
 }
 dot(39,18,12,'#ed7053',8)
 if(alarm<.17)path('M9 53 Q36 74 62 51','#7a284b',7)
 else{save(34,61,-.02);el(0,0,16+8*alarm,6+17*alarm+7*jerk);fill('#591642');c.clip();dot(2,23,20,'#ff6966',12);end()}
 end();end()
}
function cup(x,y,a,s,level,t){
 save(x,y,a,s)
 ring(-60,3,27,'#eb4a4a',16,32);arc(-60,3,27,pi,pi*1.56,'#ffb54b',9,32)
 path('M-60 -50 L-53 32 Q-51 64 -5 64 Q51 63 54 32 L61 -50Z',grad(-60,0,61,0,'#be275c','#ff5349','#ff942e','#ffdc57'))
 dot(0,-49,61,'#ffed99',16);dot(0,-49,54,'#bc3642',11);if(level>.1)dot(0,-46,51,'#63254a',9)
 for(let i of [-1,1])dot(3+19*i,-3,4.7,'#6e2051',8)
 arc(3,5,11,.2,pi-.2,'#6e2051',4,10)
 rect(43,-32,5,44,'#ffe488',4);end()
}
function foliage(x,y,s,p,t){
 save(x,y,0,s);for(let i=0;i<13;i++){
 let a=(i%2?1:-1)*(.1+1.32*i/13)-p*.8+.025*sin(t*2+i),l=109+(i*793)%103
 save(0,-20,a,1,l/176);path('M0 12 Q-84 -83 0 -176 Q64 -78 0 12',grad(0,0,0,-176,'#162365',['#03dbb6','#44bbd8','#70df88'][i%3]));path('M0 12 Q-84 -83 0 -176 Q-28 -83 0 12','#1868a294');end()}
 path('M-83 -34 H83 L62 71 Q59 105 0 105 Q-57 105 -63 71Z',grad(-80,0,80,0,'#7c37bc','#fa538d','#ff9c80'))
 rect(-91,-46,179,28,'#ffae82',14);rect(-70,1,137,12,'#a9338b',6);end()
}
function laptop(x,y,a,s,t){
 save(x,y,a,s)
 rect(-165,1,342,19,'#0d092f',8);rect(-161,-7,335,16,'#8655db',7)
 save(0,0);c.transform(1,0,.15,1,0,0);rect(-146,-187,295,181,'#170c52',18);rect(-133,-174,269,152,'#153967',10)
 for(let j=0;j<4;j++)ring(-55,-98,14+15*j,'#187381',3)
 dot(-55,-98,9,lime);save(-55,-98,t*2);poly([0,0,21,-49,48,-27],'#4af4b676');poly([0,0,48,-27],ice,2);end()
 for(let j=0;j<7;j++)rect(28,-155+17*j,44+40*(.5+.5*sin(t*5+j)),6,j<2?lime:'#42dbc5',3)
 end();end()
}
function room(t,closing=false){
 const p=closing?S(12,17.8,t):0,alarm=S(1.87,2.07,t)
 const lift=S(.05,1.37,t),release=S(1.98,4.9,t),swirl=S(11.46,13.96,t)
 let cx=930+lift*19+release*63+swirl*106,cy=777-lift*104-release*109+swirl*28
 let a=lift*.05+release*.75+swirl*3.75,sc=1-.17*release-.83*swirl
 if(closing){cx=1007+157*swirl;cy=569-131*sin(swirl*pi)+23*swirl}
 const pulse=bell(t,1.87,.12)
 const z=closing?1.01+.065*sin((t-12.2)*1.7)+.135*S(14.3,17.05,t)-.28*S(17.1,18.38,t):1.32-.31*S(0,2.62,t)+.085*S(2.33,4.34,t)-.02*pulse
 let dx=closing?(-12+100*S(11.7,16.6,t)+119*S(17,18.23,t)):mix(-161,-50,S(0,3.67,t)),dy=closing?39+176*S(17.1,18.5,t):42-33*S(0,4.3,t)
 let holeX=1164,holeY=592+14*sin(t*2.48)+(253-14*sin(t*2.48))*S(17.45,18.28,t)
 const hr=(40+8*pulse+6*sin(2*t)+15*p)*out(lin(1.68,1.93,t))
 let entry=S(17.75,18.30,t);dx=mix(dx,204,entry);dy=mix(dy,206,entry);
 let dive=closing?0:S(3.78,5.04,t),back=closing?S(11.93,10.65,t):0
 let zm=mix(z,4.8,dive+back),fx=mix(960+dx,holeX,dive+back),fy=mix(540+dy,holeY,dive+back)
 let cx0=960+(holeX-fx)*zm,cy0=540+(holeY-fy)*zm
 save(960,540,t>16?.009*sin(t*38)*p*(1-entry):.004*cos(t*2.4),zm)
 c.translate(-fx,-fy)
 roomBack(t,dx,dy,p)
 pilot(t,alarm,p,cx,cy)
 // work surface
 path('M-440 839 H2510 V1450 H-440Z',grad(0,839,0,1160,'#7049c0','#361f84','#1b1053'))
 rect(-450,838,2850,10,'#9486ec')
 poly([255,848,1085,848,1620,1050,540,1050],'#5bbfea29')
 for(let i=0;i<6;i++)poly([i*420-130,850,i*530-444,1100],'#a352fc50',3)
 rect(-480,1042,2980,105,'#100936');rect(-480,1042,2980,10,'#342376');rect(-100,1073,1200,6,'#3baac9')
 if(!closing||t<13.9){save();fade(1-lift);dot(930,847,73,'#281461',14);end()}
 let vac=(x,y,start,finish,angle,f)=>{
 let u=S(start,finish,t),v=u*u,xt=mix(x,holeX,v),yt=mix(y,holeY,u)-sin(pi*u)*(angle>4?-19:147+angle*13)
 if(u>.995)return
 save(x,y,0,1-u,1-u);dot(0,6,144,'#1f125896',24);end();save(xt,yt,angle*u*u,1-v);f();end()}
 vac(290-dx*.23,933,15.22,17.44,4.22,()=>laptop(0,0,0,1.17,t))
 vac(1635+dx*.11,836,14.53,16.28,-4.37,()=>foliage(0,0,1,p,t))
 for(let i=2;i>=0;i--)vac(1455+19*i,964-45*i,14.36-i*.51,15.77-i*.46,-2.83+i,()=>{rect(-122,-36,245,40,['#17b9a0','#9854fa','#fa5588'][i],10);rect(-105,-28,229,24,'#ffe7a0',3);rect(-122,-40,254,9,[ice,'#cc9dff','#ff9e5d'][i],3)})
 // foreground decks, glancing highlights and low elevation shadows
 save(-80+dx*.56,1120+dy*.32,-.09,2.3);foliage(0,0,1,p,t);end()
 save(1910+dx*.3,1089,.14,1.25)
 rect(-187,-97,451,239,'#0e0a35',69);rect(-171,-80,382,172,'#251060',59);rect(-151,-64,362,150,'#12093e',42)
 for(let j=0;j<6;j++)rect(-121+j*42,-38,29,18,j<2?'#7c4cff':'#9e88ff',9)
 end()
 if(sc>0.01){
 cup(cx,cy,a,sc,1,t)
 for(let i=0;i<7;i++){
 let u=S(2.14+i*.189,3.4+i*.164,t)
 if(u>0&&u<1){let x=mix(cx+30,holeX,u),y=mix(cy-46,holeY,u)-(72+41*sin(i))*sin(pi*u)
 dot(x,y,12*sin(pi*u),'#d75135',17*sin(pi*u),u*4);dot(x-2,y-6,4*sin(pi*u),'#ffa752')}
 }}
 let damage=S(17.62,18.28,t)
 if(damage>0){
 glow(holeX,843,230,'#ff6b18',damage);dot(holeX,846,142*damage,'#ff583a',42*damage);dot(holeX,846,124*damage,'#ffec70',33*damage);dot(holeX,846,110*damage,'#2f0c41',28*damage)}
 if(hr>0){
 let R=rnd(41);save(holeX,holeY)
 for(let i=0;i<78;i++){
 let u=mod(t*(.36+R()*.38)+R(),1),theta=R()*tau+u*.87,h=hr+(1-u)**2*690
 save();fade(sin(pi*u)*S(1.74,2.24,t)*(.37+p));dot(cos(theta)*h,sin(theta)*h*.65,2+R()*3,i%2?cream:'#86fbff',1.5+R()*(3+p*26),theta+pi/2);end()}
 end();glow(holeX,843,241,'#ff7750',.14+damage*.64)
 }
 end()
 // camera rotation compensated contact point
 let ca=t>16?.009*sin(t*38)*p*(1-entry):.004*cos(t*2.4)
 return [960+(cx0-960)*cos(ca)-(cy0-540)*sin(ca),540+(cx0-960)*sin(ca)+(cy0-540)*cos(ca),hr*zm]
}
