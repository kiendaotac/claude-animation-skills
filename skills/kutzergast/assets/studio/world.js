// Mercury fills the same patch of sky occupied by the event horizon.
function mercury(t){
 let a=S(5.01,6.84,t),k=S(8.25,10.34,t),spread=a*(1-k),x=960-318*spread,y=540-23*spread
 let R=66+349*spread+21*sin(t*2)*spread
 let bh=192-143*S(5.02,6.1,t)+130*S(9.58,10.75,t),merge=S(5.23,5.98,t)*(1-S(9.86,10.39,t))
 let d=230+338*spread
 space(t,t*26,1-.21*spread)
 save(x,y,-.24+.17*sin(t*.85))
 for(let i=0;i<4;i++){
 let r=d+22*i
 ring(0,0,r,i===0?'#7674da':'#5852b167',i===0?3:1.3)
 arc(0,0,r,i*2+t*.38,i*2+t*.38+.75,i%2?ice:'#cdaaff',3)
 }
 let rand=rnd(9037)
 for(let i=0;i<165;i++){
 let phase=rand()*tau+t*(rand()*.16+.06)+k*1.3,v=(d+115+rand()*856)*(1-.72*k),size=rand()**4*43+1
 let xx=cos(phase)*v,yy=sin(phase)*v
 save();fade(ramp(t,5.1,6.48,9.24,10.24))
 asteroid(xx,yy,size,phase+t*(.21+i%3*.3),i,i%4===0?1:0);end()
 }
 end()
 if(merge>.0001){
 save();fade(merge)
 glow(x,y,R*1.6,'#fb4f32',.69)
 dot(x,y,R+4,'#d65152');ball(1,x,y,R,t*.275-1.1,-.18,912)
 arc(x,y,R,pi*.91,pi*1.83,cream,7);arc(x,y,R+10,pi*1.1,pi*1.54,'#ff8353',4)
 // illuminated face, shadow boundary and lunar scale gauge
 save(x,y);fade(spread);let q=R+44
 for(let i=0;i<80;i++){let h=i*tau/80;poly([q*cos(h),q*sin(h),(q+(i%5?8:18))*cos(h),(q+(i%5?8:18))*sin(h)],'#cba7ff',2.6)}
 end();end()
 }
 let u=ramp(t,5.99,6.69,8.18,8.98)
 if(u>0){
 save(1218+(1-u)*107,418);fade(u)
 text('MERCURY',0,90,118,cream,'left')
 text('4,880 km across',5,166,51,'#b9b3ff','left',600)
 poly([4,206,492*u,206],'#9467ff',4);dot(4,206,9,lime);dot(492*u,206,9,lime)
 end()}
 let w=ramp(t,8.31,8.79,10.95,11.38)
 if(w>0){save(960,883+62*(1-w));fade(w);badge(0,0,'330 QUINTILLION TONS',w,lime,61);end()}
 return [x,y,bh*(1-merge)]
}
function interior(t){
 let on=t<6, q=on?S(4.43,5.09,t):S(11.82,10.91,t)
 let x,y,r
 if(q<1)[x,y,r]=room(t,!on)
 if(q>0){
 let pos;overlay(q,()=>{pos=mercury(t)})
 if(q>=1)[x,y,r]=pos
 else{x=mix(x,pos[0],q);y=mix(y,pos[1],q);r=mix(r,pos[2],q)}
 }
 singularity(x,y,r,t,1,-.23+sin(t*1.86)*.106)
 if(on)tag(x-24,y-40,t,1.75,4.23,'1 MILLIMETER',-116,-173)
 else{
 let u=ramp(t,12,12.58,15.75,16.18)
 if(u>0){
 save(x,y);fade(u)
 let dx=-423*min(u,1),dy=-216
 poly([0,-104,0,dy,dx,dy],ice,3)
 for(let a of [0,dx])poly([a,dy-11,a,dy+12],ice,5)
 text('1 m',dx*.5,dy-22,44,ice)
 end()}
 let v=ramp(t,13.45,14.07,16.7,17.15)
 badge(1000,165,'2 TRILLION × EARTH’S GRAVITY',v,lime,43)
 }
}
// Descent: continuous camera coordinate anchored to the falling object.
function rocks(t,scroll,heat,front){
 const near=front?1:0
 for(let side of [1,-1]){
 save(960,0,0,side,1)
 for(let layerNo of front?[2]:[0,1]){
 let speed=[.54,1,1.7][layerNo],offset=scroll*speed,base=[304,525,889][layerNo],stride=layerNo===2?430:292
 let start=floor(offset/stride)-2
 for(let i=start;i<start+9;i++){
 let R=rnd((i+427)*8079529+side*3907+layerNo*7293)
 let x=base+R()*170-120*heat-67*sin(i*1.7),y=i*stride-offset-78
 let d=(.2+R()*.5)*stride,h=stride*1.7,w=38+132*R(),tilt=R()*110
 let f=[['#fc413c','#9b134f','#621149'],['#99165a','#381339','#220f4b'],['#440f4a','#180b36','#0c0826']][layerNo]
 let hot=layerNo===0?'#ffcd3d':layerNo===1?'#ff523d':'#bd1866'
 save(x,y)
 poly([50,-30,1300,-91,1300,h,64,h+62,-41,h-56,19,d+52,-17,d,44,d*.35],grad(0,0,431,213,...f))
 poly([50,-30,380,-23,121,d*.27,49,d+5,-16,d],f[1])
 poly([-16,d,49,d,173,h*.82,61,h,-41,h-56,19,d+52],f[0])
 poly([55,-22,75,d*.4,1,d,44,d+53,-41,h-56,19,d+52,-17,d],hot)
 poly([176,d,321,d*.31,298,d,208,d+35,169,h*.9,183,d+33],f[2])
 if(layerNo===1||i%2===0){
 let rx=215+R()*151
 poly([rx,0,rx-35,d*.67,rx+17,d,rx-26,h-33,rx+1,h,rx-11,h+17,rx-56,h-21,rx-21,d+12,rx-65,d*.72],hot)
 poly([rx-30,d*.65,rx,d,rx-43,h-28],layerNo===0?cream:'#ffad43')
 glow(rx-11,d,132,hot,.31)}
 for(let j=0;j<7;j++)asteroid(78+R()*408,d+R()*(h-d),9+R()*23,R()*6,i*21+j,layerNo===0?1:3)
 if(i%3===0){
 for(let j=0;j<4;j++){
 save(27+j*21,d+60+j*19,-1.17+j*.11,.6+R()*.63)
 poly([-25,0,-21,-94,0,-144,19,-95,25,0],layerNo===2?'#7828a4':'#ff4c55')
 poly([0,-144,19,-95,25,0,0,-86],layerNo===2?'#401778':'#c8196d')
 poly([-25,0,-21,-94,0,-144,-9,-94],layerNo===2?'#d553db':'#ffec71');end()}}
 end()
 }
 }
 end()
 }
}
function heatTrail(x,y,r,t,l){
 save(x,y);let R=rnd(982)
 for(let i=0;i<23;i++){
 let k=R()-.5,d=-l*(R()*.7+.3)*(1+.08*sin(11*t+i))
 poly([k*2*r,0,k*r*.5+sin(t*16+i)*24,d,(k+.18)*2*r,0],i%2?'#fff6516e':'#ff752c8c')}
 poly([-r*.85,-r*.33,-.37*r,-l*.65,0,-l,.42*r,-l*.5,r*.82,0],grad(0,-l,0,0,'#ff702b00','#ffdc40','#fff4a4'))
 end()
}
function descent(t,pos){
 let dt=t-18.3,dist=4520*(dt-.49*(1-exp(-dt/.49))),u=S(18.3,19.31,t),heat=S(20.7,24,t)
 let x=pos[0],y=pos[1],r=pos[2]
 let ground=1140-dist
 save(960,540,.064*sin((t-18.3)*2.8)*u+.004*sin(56*t)*bell(t,18.44,.14));c.translate(-960,-540)
 if(ground>0){
 save(0,-dist)
 room(18.30,true)
 if(dt<.16){
 let g=lin(0,.16,dt)
 save(960,540+99*(1-g));dot(0,0,110,'#ff9a28',29);dot(0,0,96,'#3e0b4a',22);end()
 }
 end()
 }
 save();c.beginPath();c.rect(-300,ground-140,W+660,40000);c.clip()
 rect(-260,-280,2500,1700,grad(0,0,0,1080,'#8e1055','#f13434','#ff8832'))
 glow(960,1090,1190,'#ffea31',.96)
 rocks(t,dist*.39,heat,0);save();fade(.46*S(21,24.2,t));rect(-230,-220,2450,1690,grad(0,0,0,1090,'#ce1e3f','#ff4d22','#ffc242'));end()
 let R=rnd(991)
 for(let i=0;i<155;i++){
 let xx=R()*2260-158,yy=mod(R()*1590-dist*(.48+R()*.71),1590)-260
 let s=1+R()**3*9
 dot(xx,yy,s,i%3?'#ffcc53':'#fff7a8',s*(3+R()*6),.045*sin(i))
 }
 for(let i=0;i<31;i++){
 let xx=R()*2200-120,yy=mod(R()*2020-dist*(.37+R()*.75),2020)-470
 asteroid(xx,yy,R()**2*72+4,i+t*(.3+R()*1.1),i,i%2?1:3)}
 if(ground>-220){
 rect(-120,ground-145,2200,64,'#0c0b2d');rect(-120,ground-90,2200,34,'#43337e')
 for(let i=-1;i<16;i++){rect(i*160,ground-55,152,133,'#241744',6);rect(i*160,ground-55,150,38,'#6e469a',3)}
 glow(x,ground-122,246,'#ffae27',1);if(dt>.25)dot(x,ground-60,79*S(18.55,18.65,t),'#ffcb23',174)
 }
 glow(x,y,507,'#ffbe24',.75);end();end()
 if(dt>.025){
 let z=S(18.34,18.49,t)
 save();fade(z);heatTrail(x,y,r*1.35,t,min(833,dt*1900));end()
 }
 singularity(x,y,r,t,1.25,-.36+.18*sin(t*3.5))
 if(dt<.155){
 save(960,638-dist);let a=1-S(18.39,18.455,t);fade(a)
 path('M-103 1 Q0 45 103 1 Q0 75 -103 1','#ff7c1b')
 path('M-119 1 Q0 55 119 1',cream,9);end()}
 if(dt<.75){
 let R=rnd(8791)
 save();fade((1-S(18.46,18.95,t))*S(18.32,18.38,t))
 for(let i=0;i<66;i++){let a=R()*tau,d=dt*(R()*1250+720)
 asteroid(960+cos(a)*d,650+sin(a)*d-dist*.39,5+R()*33,a+dt*3,i,i%2?0:1)}
 end();glow(960,655,825,'#ffe46a',.98*bell(t,18.39,.071))}
 if(ground<0){save();fade(u*S(24.64,23.2,t));rocks(t,dist*.42,heat,1);end()}
 badge(367,198,'CRUST',ramp(t,19.05,19.41,20.78,21.03),cream,54)
 badge(1511,213,'MANTLE',ramp(t,21.33,21.72,23.22,23.69),cream,54)
}
function furnace(x,y,r,t,angle,opening){
 // Exposed radial face, spins a little with the camera. The latitude arcs have independent flows.
 save(x,y,angle,r/500)
 c.beginPath();c.arc(0,0,500,-pi/2,pi/2);c.closePath();c.clip()
 dot(0,0,500,'#10236e')
 dot(0,0,491,'#ff6442')
 dot(0,0,480,radial(0,0,488,'#ffcc32','#ffaf1b','#ff5e1a','#e51e47','#9e115c'))
 let R=rnd(881)
 for(let i=0;i<129;i++){
 let q=281+197*R(),a=R()*tau+t*(i%2?-.32:.2)*(1.26-q/500)
 arc(0,0,q,a,a+R()*.49,['#ff99437a','#fa2446a3','#7f0e5d51','#ffd34d79'][i%4],2+R()*13)
 }
 for(let i=0;i<14;i++){
 save(0,0,i*tau/14);let w=sin(t*1.7+6*i)
 path('M-12 -475 C-62 -430 75 -396 15 -326 Q0 -318 9 -294 C28 -356 120 -394 -12 -475',grad(-20,-475,33,-301,'#eb195706','#ff7947ad','#ffd52d66'))
 for(let j=0;j<5;j++)dot(w*17+23*sin(j+t),-458+mod(j*39+t*29,148),3.5,'#ffb748',8,w)
 end()}
 dot(0,0,287,'#ff9b14');dot(0,0,276,radial(0,0,274,'#fffcd3','#fff257','#ffcb13','#fb7410'))
 ring(0,0,277,'#ffe851',5)
 for(let i=0;i<40;i++){
 let q=126+R()*136,a=t*(i%3?.43:-.6)+R()*tau
 arc(0,0,q,a,a+R()*.9,'#fff8a34f',2+R()*6)
 }
 dot(0,0,117,radial(-30,12,146,'#fffffb','#ffffb0','#ffed43'))
 ring(0,0,114,'#fff8a6',6)
 rect(0,-507,49,1014,grad(0,0,49,0,'#4a004a50','#80003a00'))
 end()
}
function corePos(t){
 let zoom=S(24.18,26.4,t),tide=S(29.7,32.24,t),go=S(33.28,35.04,t)
 let r=pow(5.84,1-zoom)*(429+49*tide)*pow(3.6,go)
 let angle=.02+.21*sin((t-25.64)*.73)*zoom-.28*go
 let a=(t-24.05)*1.96,amp=(.89-.43*S(26.04,31.62,t))*(1-tide)
 let xx=.208+sin((t-27.1)*1.55)*.08,yy=-cos(a)*amp
 let xx1=xx*cos(angle)-yy*sin(angle),yy1=xx*sin(angle)+yy*cos(angle)
 let cy=540+go*r*.72, cx=960+go*r*.18
 let onscreen=S(25.23,26.3,t)
 let yo=mix(452+(t-24.18)*194,cy+r*yy1,onscreen),xo=mix(961+120*(t-24.17),cx+r*xx1,onscreen)
 if(t<24.18){xo=960+83*sin((t-18.3)*2.14)*S(18.4,19.4,t)*S(24.16,23.53,t)
 yo=639+251*S(18.32,18.78,t)-411*S(18.72,19.55,t)+69*sin((t-19.23)*2.2)*S(19,20,t)*S(24.16,23,t)-27*S(23.35,24.18,t)}
 return {cx:xo-xx1*r,cy:yo-yy1*r,r,angle,x:xo,y:yo,hr:t<19.49?mix(48,69,S(18.3,19.49,t)):69-30*zoom+16*tide}
}
function jet(t,x,y){
 let v=S(30.67,31.15,t),sz=1+sin(t*15)*.036
 if(t<30.23)return
 glow(x,y,500,'#fff6dc',bell(t,30.83,.19))
 if(v===0)return
 save(x,y,-.45+.091*sin((t-31)*2.6))
 let R=rnd(572)
 for(let k of [-1,1]){
 save(0,0,0,k,sz)
 let l=1960*v
 for(let [thick,col] of [[137,'#e92aba33'],[82,'#f834a366'],[46,'#ff468b'],[28,'#ffc2bd'],[14,'#fffee3']]){
 poly([0,-.32*thick,l,-thick,l,thick,0,.32*thick],col)}
 for(let i=0;i<50;i++){
 let dist=mod((t-30.73)*1690+R()*1500,1420),u=dist/1400
 if(dist<l)dot(dist,(R()-.5)*125*(.4+u),8+R()*137,cream,1+R()*3)}
 end()
 }
 end()
}
function earth(t,pos){
 let {cx,cy,r,angle,x,y,hr}=pos
 space(t,153+(t-27)*22,1+.63*S(33.2,35,t))
 let gr=min(1499,r*1.44)
 glow(cx,cy,gr,'#135aff',.83)
 ring(cx,cy,r+3,'#4ecaff',11)
 ball(0,cx,cy,r,.208*(t-26)+.468,angle-.18,1152)
 arc(cx,cy,r,pi*.91,pi*1.54,'#c3ffff',8)
 furnace(cx,cy,r,t,angle)
 if(t>26.07){
 let u=ramp(t,26.07,26.69,29.96,30.54)
 save(cx,cy,angle,r/500);fade(u);c.setLineDash([6,14])
 path('M 98 -419 Q155 7 62 411','#fffbab',4)
 c.setLineDash([])
 for(let i=0;i<9;i++)dot(104+17*sin(t*3+i),380-i*94,4,'#fff5b6')
 end()
 }
 if(t>28.84){
 let R=rnd(600),enter=S(28.84,30.55,t)
 for(let i=0;i<172;i++){
 let u=mod(t*(.28+R()*.18)+R(),1),a=R()*tau+u*1.8,d=hr+(.7+r*.93)*(1-u)
 let xx=x+d*cos(a),yy=y+d*sin(a)
 if(hypot(xx-cx,yy-cy)>r+3)continue
 save();fade(enter*sin(u*pi));asteroid(xx,yy,2+R()*15+10*S(32,33.88,t),a,i,i%3?1:3);end()}
 }
 jet(t,x,y)
 singularity(x,y,hr,t,1.2,-.39+.11*sin(t*3))
 let u=ramp(t,26.17,26.8,29.3,29.94)
 if(u>0){
 save();fade(u)
 poly([cx+r*.35,cy+109,1485,758,1639,758],cream,3.5);dot(cx+r*.35,cy+109,7,cream);badge(1639,758,'CORE',u,cream,46)
 end()}
 if(t>=31.12)badge(440,219,'RADIATION',ramp(t,31.12,31.57,32.94,33.46),'#ffb3dc',44)
}
function underworld(t){
 const p=corePos(t),q=S(24.12,25.21,t)
 if(q===0){descent(t,[p.x,p.y,p.hr]);return}
 earth(t,p)
 if(q<1){
 into(cross,()=>{c.clearRect(0,0,W,H);descent(t,[p.x,p.y,p.hr])
 c.globalCompositeOperation='destination-in'
 let f=1-q,d=1990*pow(f,1.54)+1
 rect(0,0,W,H,radial(p.x,p.y,d,'#000','#000','#000b','#0000'))})
 c.drawImage(cross,0,0)
 }
}
