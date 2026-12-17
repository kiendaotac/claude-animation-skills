// A sea-level planetary fracture, steam column and ejecta.
function bolt(x,y,dx,dy,s,weight){
 let R=rnd(s*951+7),points=[x,y]
 for(let i=1;i<=9;i++){let u=i/9;points.push(x+dx*u+(R()-.5)*abs(dy)*.41*sin(pi*u),y+dy*u+(R()-.5)*abs(dx)*.29*sin(pi*u))}
 poly(points,'#ff318abf',weight*4);poly(points,'#fffbce',weight)
}
function ocean(t,amount){
 let R=rnd(31998)
 const d=t-34.5,v=S(35,37.6,t)
 save(960,475-55*v,.07-.125*S(34.4,39.8,t))
 // bright atmospheric layers at the horizon
 const rad=2350
 for(let [a,f] of [[172,'#4a3fff0b'],[129,'#565bff14'],[85,'#6481ff21'],[65,'#48b5ff3a'],[32,'#61e5ff77'],[17,'#8afdffc9'],[8,'#fffedf']])dot(0,rad,rad+a,f)
 el(0,rad,rad);fill(grad(0,0,0,790,'#8bffe2','#08c6d7','#0555ba','#191281','#100a41'));c.clip()
 for(let i=0;i<435;i++){
 let dep=R()**1.6,y=dep*822,xx=mod(R()*3400-(t-34.5)*42*(1+dep),3400)-1700
 let h=y+xx*xx/(rad*2)
 if(h>845)continue
 save(xx,h,xx/rad,.28+dep*2,.18+dep*1.7)
 let col=['#6affdc','#ecdffd','#1748b7','#103c8f','#44f7de','#37b5e2','#1c63bb'][i%7]
 fade(.52+R()*.42)
 path('M-131 2 Q-89 -8 -48 -6 Q45 -16 102 4 Q26 0 27 9 Q-3 9 -80 4Z',col)
 if(i%3===0)dot(-96,8,42,'#fffaca',1.4);end()
 }
 // accelerated continental rifting advancing along the eye line
 for(let i=0;i<26;i++){
 let x=R()*2370-1185,y=R()*509
 let a=mod(t*.07+R(),1)
 save(x,y+x*x/(2*rad),x/rad,.5+y/230,.3+y/670)
 poly([-154,13,-84,-2,-60,-22,40,-18,68,-31,143,-22,226,-1,95,19,0,11,-39,14,-43,2],'#00ba9b')
 poly([-115,0,-62,-15,42,-10,66,-25,135,-16,153,-8,98,0,120,6,0,-1,-27,8],'#8de76e')
 end()
 }
 glow(0,334,888,'#ff3067',amount*.71)
 // branching faults follow the curvature 
 for(let j=0;j<10;j++){
 let side=j%2===1?1:-1,startY=130+R()*480,a=j<4?.34:.86
 let pts=[0,startY],b=S(34.53+R()*1.91,37.31,t)
 for(let i=1;i<=12;i++){
 let xx=(i-1+R())*side*109*b, yy=startY+xx*xx/4900+R()*71-38+xx*side*(R()-.56)*.12
 pts.push(xx,yy)}
 let w=b*(4+21*R())*a
 if(w>0){poly(pts,'#6d175a',w*2.16);poly(pts,'#ff5437',w*1.43);poly(pts,'#fff276',w*.52)}
 }
 let A=[],B=[]
 for(let i=0;i<24;i++){
 let y=122+i*31,u=i/24,x=(sin(i*1.65)+sin(i*.42)*1.67)*61*u+22*u,w=(25+(273+93*sin(i*.78))*u**1.3)*amount
 A.push(x-w,y);B.unshift(x+w,y)
 }
 save();fade(amount)
 poly([...A,...B],grad(0,200,0,805,'#ffe857','#f73039','#8b0f63'))
 for(let pts of [A,B]){
 poly(pts,'#721652',58);poly(pts,'#ff6419',38);poly(pts,'#fff888',14)
 }
 for(let j=0;j<5;j++){
 let y=144+mod(d*193+j*151,690),x=17*sin(j+d)+28
 dot(x,y,y*.16*amount,'#ff6546',y*.025);dot(x-20,y-4,y*.11*amount,'#ffb125',y*.013)}
 end()
 end()
}
function plume(t,dt,side){
 let R=rnd(side*85+54354),u=S(0,.7,dt)
 if(!u)return
 save(960+side*526,639+(side===-1?82:43))
 if(side===0){
 save(0,-210*u)
 glow(0,-49,732,'#ff303e',.89*u);end()}
 if(side!==0)fade(.91);if(side===1)c.scale(.84,.91);if(side===-1)c.scale(1.17,.77)
 for(let i=0;i<68;i++){
 let k=R(),w=side===0?1:.65
 let frac=mod(k+t*(.182+R()*.104),1),dy=frac*u
 let radius=(23+93*dy+R()*69)*w*u*sin(frac*pi)**.54
 let x=(R()-.5)*(252+680*frac)*u*w+side*frac*216,y=-dy*963*w
 if(y<-1050||radius<1)continue
 let hot=side===0?['#641463','#fe4b55','#ff9a37']:['#7e50ca','#f98999','#ffea9d']
 dot(x,y+14,radius*1.08,hot[1]);dot(x,y,radius*1.07,hot[2])
 dot(x-4,y-13,radius,grad(x,y-radius,x,y+radius,side===0?'#2b164f':'#6850ac',hot[0],hot[1]))
 dot(x-radius*.42,y-radius*.62,radius*.52,hot[0])
 }
 for(let i=0;i<33;i++){
 let q=R(),x=(R()-.5)*226*widen(dt),dir=R()-.5,l=(192+R()*482)*u*(side===0?1:.57)*(.85+.15*sin(t*6+i))
 let r=(22+R()*81)*u,y=8+R()*23
 path('M'+(x-r)+' '+y+' Q'+(x+dir*l*.4)+' '+(-l*.66)+' '+(x+dir*l)+' '+(-l)+' Q'+(x+dir*l*.5)+' '+(-l*.42)+' '+(x+r)+' '+y,grad(0,-l,0,0,side===0?'#ff276900':'#ffbcce42',side===0?'#ff6341':'#ffbac2','#fff787'))
 }
 // rounded boiling base, suspended jets, reflected light
 glow(0,-12,366,'#ff7131',u*.62)
 dot(0,12,261*u,'#ff6442',57*u)
 dot(0,7,238*u,'#ffaf31',41*u)
 dot(0,3,194*u,'#fff794',36*u)
 for(let j=0;j<21;j++){
 let x=(R()-.5)*347*u,y=sin(6*t+j)*16*u,rx=(25+R()*79)*u,ry=(8+R()*35)*u
 dot(x,y+9,rx,'#ff9938',ry);dot(x,y,rx,'#fff58a',ry)
 }
 for(let j=0;j<72;j++){
 let a=R()*tau,v=mod(R()+2.7*t/(5+R()*4),1),h=R()*912,xx=cos(a)*v*h*.68,yy=-v*h*u+v*v*271
 let r=(2+R()*14)*sin(pi*v)*u
 dot(xx,yy,r,j%3?'#ffb839':'#fffee8',r*1.9,atan2(xx,-yy))
 }
 end()
}
function widen(dt){return S(0,.4,dt)}
function shatter(t){
 let dt=t-34.51,U=S(34.5,36.5,t),blast=S(37.3,40.8,t),R=rnd(991)
 save(960+sin(50*t)*(4+9*bell(t,34.78,.32)),540+cos(55*t)*(3+8*bell(t,34.78,.32)),.014*sin(t*2.8),1.05+.13*blast-.068*S(34.5,36.4,t))
 c.translate(-960,-540)
 space(t,t*28)
 glow(911,800,1340,'#bc2b85',.4*U)
 ocean(t,S(34.42,35.38,t))
 for(let j=0;j<6;j++){
 let f=(t-34.48)*.52-.18*j
 if(f<0||f>1)continue
 save(960,592,.02);fade(sin(f*pi)*.88);ring(0,0,110+f*1631,cream,3+10*(1-f),41+f*331);ring(0,0,124+f*1650,'#ff9d50',4,42+f*335);end()}
 plume(t,dt-1.25,-1);plume(t,dt-1.62,1);plume(t,dt,0)
 for(let i=0;i<6;i++){
 let a=mod(t*.94+i*.364,1)
 if(a<.18&&t>35.05){
 save();fade(sin(a/.18*pi));let side=i%2===0?-1:1
 bolt(960+side*72,570,side*(181+58*i),-254-i*91,i+floor(t*8),4);end()}}
 // ejecta: staggered start, ballistic arcs, foreshortening 
 for(let i=0;i<185;i++){
 let side=R()<.5?-1:1,life=dt-.13-R()*4.1,dx=side*(130+R()*585),vy=269+R()*1088,z=.13+R()*.77,r=5+R()**4*53
 if(life<0)continue
 let a=life,front=1/(1-.23*a*z)
 let x=960+dx*a*front,y=679-a*vy+208*a*a
 if(x< -110||x>2060||y>1210||y< -100)continue
 let rad=r*z*front*S(0,.2,a);save(x,y,atan2(vy-416*a,-dx))
 poly([0,-rad*.7,rad*4.3,0,0,rad*.55],grad(0,0,max(1,rad*4),0,'#ffb448','#ff384100'));end()
 asteroid(x,y,rad,i+t*z*4,i,i%3===0?3:1)
 }
 for(let i=0;i<19;i++){
 let v=S(37.49+rnd(i*43665+3054)()*2.64,41.52,t)
 if(v>0){
 let R=rnd(i*85123+223);let side=i%2===0?1:-1,depth=1/(1-v*.91)
 let x=960+side*(80+R()*224)*depth,y=936-v*(592+R()*1158)
 let r=(60+R()*110)*depth*v
 asteroid(x,y,r,i+v*2,i,i%3===0?2:3)
 }}
 end()
 glow(960,563,1430,'#fff5cd',.94*bell(t,34.66,.128))
}
// Orbit in camera space. Depth ordering is recomputed every frame.
const rubble=(()=>{
 let R=rnd(713)
 return Array.from({length:1750},(_,i)=>{
 let q=R(),r=332+q*1092+48*sin(q*9),size=1.7+R()**5*30
 return [r,R()*tau,(R()-.5)*(42+q*107),size,Math.floor(R()*4),R()*.55+.54]
 })
})()
function orbit(t){
 let dt=t-40.45,u=S(40.21,44.43,t),v=S(44.12,48.93,t)
 let zoom=1.84-.99*out(lin(40.25,45.66,t))-.08*v
 let pitch=.066+u*.427+.082*v,roll=-.366+u*.245+.14*v
 let X=960+328*(1-u),Y=571+170*v-196*(1-u)
 space(t,82*(t-40),.89+zoom*.16)
 save(X,Y,roll,zoom)
 glow(0,0,1045,'#5b1ed8',.67)
 save(0,0,0,1,sin(pitch))
 for(let j=0;j<30;j++){
 let R=369+j*33.5
 ring(0,0,R,['#2e378542','#23208452','#4141c22e'][j%3],34)
 arc(0,0,R,dt*.15+j*4,dt*.15+j*4+1.93,['#01fcffbf','#a26df679','#7d83de85'][j%3],2.2+(j%7===0?6:0))}
 for(let i=0;i<88;i++){
 let r=298+mod(i*246.14,1138),a=i*4.69+dt*(.082+pow(480/r,1.5)*.25)
 arc(0,0,r,a,a+.42+(i%4)*.3,['#ee44fe82','#5e54dbd9','#9f46e966','#158dde99'][i%4],i%3?2:6)}
 end()
 let objects=[]
 for(let i=0;i<rubble.length;i++){
 let [r,a,h,s,p,w]=rubble[i];a+=dt*.42*(544/r)**1.5
 let z=r*sin(a)*cos(pitch)-h*sin(pitch),k=2560/(2560-z)
 let x=r*cos(a)*k,y=(r*sin(a)*sin(pitch)+h*cos(pitch))*k
 if(abs(x)>2200||abs(y)>1480)continue
 objects.push([z,x,y,s*k,a+i+t*w,i,p])
 }
 objects.sort((a,b)=>a[0]-b[0])
 let done=false
 for(let [z,x,y,s,a,i,p] of objects){
 if(!done&&z>=0){
 done=true
 glow(0,0,362,'#fd4c4f',.54)
 singularity(0,0,74-29*S(42,46,t),t,1.2,-.04*sin(t))
 }
 if(s<6){dot(x,y,s,['#7775ef','#ff9863','#3fefe4','#9866ed'][p],s*.68,a);continue}
 asteroid(x,y,s,a,i,p)
 if((i%19)===0)shine(x-s*.5,y-s*.35,s*(.68+.45*sin(t*3+i)),cream)
 }
 end()
 // A familiar object from the desk passes the camera
 let w=lin(41,49,t)
 let x=mix(-443,1470,out(w)),y=804+59*cos(5.83*w)-35*sin(w*4.76)
 if(x>-375){
 let r=2.36-1.33*S(41.1,45.41,t)
 save(x,y,0,r)
 cup(0,0,-1.7+1.94*w+.17*sin(3*t),1,0,t)
 for(let i=0;i<4;i++){let a=.82*t+i*.25;dot(145*cos(a)-125-i*18,-106+sin(a)*64,10-i*1.1,'#ff8556');dot(145*cos(a)-128-i*18,-108+sin(a)*64,3,cream)}
 end()}
 let title=S(45.04,46.16,t)
 if(title>0){
 save(960,227-51*(1-title),0,.92+.08*title);fade(title)
 text('1 MILLIMETER',3,7,147,'#120744')
 text('1 MILLIMETER',0,0,147,cream)
 badge(0,92,'THE MASS OF A PLANET',S(45.67,46.36,t),lime,43)
 end()}
}
function finale(t){
 let u=S(34.44,34.69,t),v=S(40.09,41.48,t)
 if(t<35){
 if(u<1)earth(t,corePos(t))
 overlay(u,()=>shatter(t));if(t<34.96){save();fade(.91*bell(t,34.558,.094));rect(0,0,W,H,grad(0,0,0,H,'#ff5e8d','#fff6cc','#ffae36'));end()}
 }else if(v<.001)shatter(t)
 else{
 orbit(t)
 if(v<1){
 into(cross,()=>{c.clearRect(0,0,W,H);shatter(t);c.globalCompositeOperation='destination-in'
 let d=1880*(1-v)**1.21+1;rect(0,0,W,H,radial(960,570,d,'#000','#000','#0005','#0000'));let a=1-S(0,.28,v),col='rgba(0,0,0,'+a+')';for(let g of [grad(0,0,0,1080,col,'#000','#000','#000',col),grad(0,0,W,0,col,'#000','#000','#000',col)]){fade(1);rect(0,0,W,H,g)}})
 save(960,567,-.29*v*v,1-v*v*.68,1-.86*v*v);fade(1-.35*v);c.drawImage(cross,-960,-567);end()
 glow(1092,492,1482,'#ff9043',bell(t,40.69,.19))}
 }
}
