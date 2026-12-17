// ONE MILLIMETER • original scene renderer. Time is in seconds, independent of playback rate.
const movie=document.querySelector('#movie'),W=1920,H=1080,pi=Math.PI,tau=pi*2,{sin,cos,abs,sqrt,pow,exp,floor,max,min,round,atan2,hypot}=Math
let c=movie.getContext('2d',{alpha:false,willReadFrequently:true});
const sat=(x,a=0,b=1)=>max(a,min(x,b)),mix=(a,b,u)=>a+(b-a)*u,lin=(a,b,x)=>sat((x-a)/(b-a)),ss=u=>u*u*(3-2*u),S=(a,b,t)=>ss(lin(a,b,t)),ramp=(t,a,b,d,e)=>S(a,b,t)*S(e,d,t),bell=(t,m,w)=>exp(-((t-m)**2)/(w*w)),out=u=>1-(1-sat(u))**3,mod=(x,n)=>((x%n)+n)%n
function rnd(s){return ()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)}
function layer(w=W,h=H){let a=document.createElement('canvas');a.width=w;a.height=h;return a}
function into(a,f){const old=c;c=a.getContext('2d');c.save();f();c.restore();c=old;return a}
function save(x=0,y=0,a=0,s=1,sy=s){c.save();c.translate(x,y);if(a)c.rotate(a);c.scale(s,sy)}
function end(){c.restore()}
function fade(a){c.globalAlpha*=sat(a)}
function fill(f){c.fillStyle=f;c.fill()}
function pen(f,w=2){c.strokeStyle=f;c.lineWidth=w;c.lineCap='round';c.lineJoin='round';c.stroke()}
function el(x,y,rx,ry=rx,a=0){c.beginPath();c.ellipse(x,y,max(.001,rx),max(.001,ry),a,0,tau)}
function dot(x,y,r,col,ry=r,rot=0){el(x,y,r,ry,rot);fill(col)}
function ring(x,y,r,col,w=2,ry=r,a=0){el(x,y,r,ry,a);pen(col,w)}
function arc(x,y,r,b,e,col,w=2,ry=r,a=0){c.beginPath();c.ellipse(x,y,r,ry,a,b,e);pen(col,w)}
function rect(x,y,w,h,f,r=0){c.fillStyle=f;if(!r)c.fillRect(x,y,w,h);else{c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}}
function poly(p,f,w=0){c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);if(w)pen(f,w);else fill(f)}
function path(d,f,w=0){let p=new Path2D(d);if(w){c.lineWidth=w;c.lineCap='round';c.lineJoin='round';c.strokeStyle=f;c.stroke(p)}else{c.fillStyle=f;c.fill(p)}}
function stops(g,cols){cols.forEach((f,i)=>g.addColorStop(i/(cols.length-1),f));return g}
function grad(x,y,x2,y2,...cols){return stops(c.createLinearGradient(x,y,x2,y2),cols)}
function radial(x,y,r,...cols){return stops(c.createRadialGradient(x,y,0,x,y,max(.01,r)),cols)}
function glow(x,y,r,col,k=1){if(r<1||k<=0)return;save(x,y);fade(k);rect(-r,-r,r*2,r*2,radial(0,0,r,col,col+'55',col+'00'));end()}
function shine(x,y,r,f='#fffdde'){save(x,y,0,r);path('M0 -1 Q.05 -.07 .73 0 Q.05 .07 0 1 Q-.05 .07 -.73 0 Q-.05 -.07 0 -1',f);end()}
function text(str,x,y,size,f='#fff',align='center',weight=900,font='Avenir Next'){c.font=weight+' '+size+'px "'+font+'",Arial,sans-serif';c.textAlign=align;c.fillStyle=f;c.fillText(str,x,y)}
const lime='#dcfc5d',ice='#80ffff',ink='#110a43',cream='#fff5ce',coral='#ff624a';
const dust=into(layer(512,512),()=>{let R=rnd(97),px=c.createImageData(512,512);for(let i=0;i<px.data.length;i+=4){let a=R();px.data[i]=px.data[i+1]=px.data[i+2]=a>.5?255:0;px.data[i+3]=round(abs(a-.5)*19)}c.putImageData(px,0,0)})
function grain(){save();rect(0,0,W,H,c.createPattern(dust,'repeat'));end()}
function space(t,drift=0,zoom=1){
 rect(-600,-600,W+1200,H+1200,grad(130,0,1580,1080,'#100935','#05041f','#100838'))
 glow(60,980,1190,'#2821a3',.44);glow(1750,160,820,'#351068',.44)
 let R=rnd(723)
 for(let i=0;i<740;i++){
 let d=R()**3,x=mod((R()-.5)*2440*(1+(zoom-1)*d)-drift*(.3+.7*d)+1100,2200)-140,y=mod((R()-.5)*1480*(1+(zoom-1)*d)+650,1300)-110,l=R(),size=(.5+2.1*d)*(.82+.17*sin(2*t+20*l)),f=['#5551b3','#444b99','#a398ff','#90eaff','#fee7ac'][i%5]
 if(i%27===0){glow(x,y,21,f,.23);shine(x,y,size*4.1,f)}else dot(x,y,size,f)
 }
}
// Paint the equirectangular maps once, then project and light the visible hemisphere per frame.
const maps={}
function paintMap(type){
 let R=rnd(1167),a=layer(2048,1024)
 into(a,()=>{
 if(type===0){
 rect(0,0,2048,1024,grad(0,0,0,1024,'#17dfe4','#0e64c6','#1835a8','#086dde','#00cdd9'))
 for(let i=0;i<900;i++)dot(R()*2048,R()*1024,8+R()*88,['#244ac680','#038ddb80','#03258e40'][i%3],1+R()*6)
 c.save();c.scale(2048/360,-1024/180);c.translate(180,-90);c.beginPath()
 for(const p of COASTS){c.moveTo(...p.slice(0,2));for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.closePath()}
 pen('#5ef2c9',1.9);pen('#37cbaa',1);fill('#2fdb9e');c.clip();c.setTransform(1,0,0,1,0,0)
 for(let i=0;i<2800;i++){
 let x=R()*2048,y=R()*1024;dot(x,y,6+28*R(),['#12b994','#64e989','#0ea392','#a1ed78','#50d683'][i%5],4+11*R(),.6*sin(x/85))
 }
 for(let i=0;i<260;i++){let x=R()*2048,y=R()*1024;poly([x-9,y+9,x,y-8,x+9,y+9],'#1db687');poly([x-9,y+9,x,y-8,x+3,y+4],'#b6f870')}
 c.restore()
 for(let i=0;i<230;i++){let x=R()*2048,y=R()*1024;save(x,y,.17*sin(y/50),R()*.85+.25);path('M-66 3 Q-40 -4 -13 -3 Q-9 -12 4 -9 Q12 -7 26 -10 Q32 -10 27 -5 L73 -7 Q83 -5 62 -3 L34 0 Q17 6 0 6Z','#deffffdd');dot(42,5,25,'#c6f8ffbb',2);end()}
 }else if(type===1){
 rect(0,0,2048,1024,'#ef8650')
 for(let i=0;i<1250;i++){let x=R()*2048,y=R()*1024;dot(x,y,5+R()**3*97,['#f59d58','#d66551','#fcb359','#e6754a'][i%4],3+R()*29)}
 for(let i=0;i<780;i++){let x=R()*2100-30,y=R()*1024,r=1.6+R()**4*42
 save(x,y,0,1+.4*abs(y-512)/512,1)
 dot(1,r*.14,r*1.1,'#ffc768');dot(0,0,r*1.09,'#c34f54');dot(0,0,r,grad(0,-r,0,r,'#a13456','#eb6b4c','#ffb653'))
 arc(0,0,r,.92*pi,1.79*pi,'#ffe082',max(1,r*.12));if(r>15)dot(0,3,r*.35,'#e7784d');end()}
 }else{
 rect(0,0,2048,1024,grad(0,0,0,1024,'#0a4d9d','#27cfde','#039ebb','#5be9c4','#1547a1'))
 for(let i=0;i<320;i++){let x=R()*2048,y=R()*1024;save(x,y,sin(y/50)*.035,R()+.3)
 path('M-180 4 Q-65 2 -45 -8 T60 -7 L210 -4 Q70 -1 21 5 T-180 4',['#80f6ca','#136bc0','#24cdd0','#2feeda','#0476af'][i%5]);end()}
 for(let i=0;i<40;i++){let x=R()*2048,y=R()*1024;dot(x,y,47,'#4de5bf',12);dot(x-7,y,36,'#009cb2',9);dot(x-10,y,19,'#1476ae',5)}
 }
 })
 return cRead(a)
}
function cRead(a){return a.getContext('2d').getImageData(0,0,a.width,a.height).data}
const spheres={}
function ball(type,x,y,r,rot,tilt,quality=900){
 let n=min(quality,max(220,round(r*2/96)*96)),key=type+'-'+n
 if(!maps[type])maps[type]=paintMap(type)
 if(!spheres[key]){
 const a=layer(n,n),ct=a.getContext('2d'),px=ct.createImageData(n,n),uv=new Int32Array(n*n),sh=new Uint8ClampedArray(n*n),rim=new Uint8ClampedArray(n*n)
 for(let i=0;i<n*n;i++){let X=((i%n)+.5)*2/n-1,Y=(floor(i/n)+.5)*2/n-1,D=X*X+Y*Y;if(D>1)continue
 let Z=sqrt(1-D),l=-.79*X-.55*Y+.19*Z,u=round(1024+Math.atan2(X,Z)*1024/pi),v=round(511.5+Math.asin(Y)*1023/pi)
 uv[i]=u+(v<<11);sh[i]=255*sat(.40+.36*l+.24*S(-.16,-.04,l)+.11*S(.34,.39,l));rim[i]=255*(1-Z)**3*sat(.4+l)
 px.data[i*4+3]=255}
 if(Object.keys(spheres).length>8)delete spheres[Object.keys(spheres)[0]]
 spheres[key]={a,ct,px,uv,sh,rim}
 }
 const {a,ct,px,uv,sh,rim}=spheres[key],src=maps[type],data=px.data,shift=round(rot*2048/tau),purple=type===1?35:9
 for(let i=0,j=0;i<n*n;i++,j+=4){let uvp=uv[i];if(!uvp)continue
 let k=((uvp&~2047)|((uvp+shift)&2047))*4,q=sh[i]/255,l=rim[i]
 data[j]=purple+(src[k]-purple)*q+l*.86
 data[j+1]=9+(src[k+1]-9)*q*q+l*.89
 data[j+2]=67+(src[k+2]-67)*q+l*.67
 }
 ct.putImageData(px,0,0);save(x,y,tilt);c.drawImage(a,-r,-r,2*r,2*r);end()
}
function singularity(x,y,r,t,p=1,angle=-.27){
 if(r<.05)return
 save(x,y,angle);glow(0,0,r*3.9,'#ff4380',.33*p);glow(0,0,2*r,'#ffc841',.67*p)
 // Lensed hot disk behind the photon sphere and its brighter near side
 for(let j=0;j<2;j++){
 if(j===1){
 dot(0,0,r*1.08,'#fff9bf');dot(0,0,r,'#04021a')
 arc(0,0,r*1.16,pi+.28,tau-.27,'#ffac36',r*.105);arc(0,0,r*1.29,3.23,5.49,'#ff6577',r*.055)
 }
 for(let i=0;i<7;i++){
 let s=1.06+i*.26,A=(i%2?1:-1)*.01
 arc(0,0,r*s,j?0:pi,j?pi:tau,['#ffffc3','#fff2a0','#ffcd4b','#ff8739','#ff555d','#ff525590','#fb52974d'][i],r*(.12-.012*i),r*(.12+.054*i),A)
 }
 }
 for(let i=0;i<26;i++){
 let a=t*(.85+i%6*.53)+i*6.8,b=1.9+i%8*.2
 if(sin(a)<0&&abs(cos(a)*b)<1.25)continue
 arc(0,0,r*b,a,a+.045+i%3*.07,i%2?'#fffaa1':'#ff9563',max(1,r*.021),r*b*.16)}
 glow(-1.55*r,0,.61*r,'#fff490',.73);shine(-1.68*r,0,r*.32,cream)
 end()
}
function badge(x,y,txt,u,col=lime,sz=46){
 if(u<=0)return
 save(x,y+(1-u)*16,0,.85+.15*u);fade(u)
 c.font='800 '+sz+'px "Avenir Next",sans-serif'
 const w=c.measureText(txt).width+sz*1.36,h=sz*1.7
 rect(-w/2,-h/2,w,h,'#0b082ee8',sz*.55);pen(col,3)
 text(txt,0,sz*.34,sz,col,'center',800);end()
}
function tag(x,y,t,start,finish,txt,dx,dy,col=ice){
 let u=ramp(t,start,start+.48,finish-.23,finish)
 if(u<=0)return
 save(x,y);fade(u)
 let v=out(u)
 poly([0,0,dx*v,dy*v,dx*v+43,dy*v],col,3.7);dot(0,0,8,col)
 badge(dx,dy-37,txt,u,col,49)
 end()
}
function asteroid(x,y,r,rot,seed,palette=0){
 let R=rnd(seed*3321+571),p=[]
 for(let i=0;i<7;i++){let a=(i+.2*R())*tau/7,d=(.73+.36*R());p.push(d*cos(a),d*sin(a))}
 let cols=[['#2a1779','#4031ad','#4fb9f3','#7066ef'],['#5b105c','#a1215c','#ff9e32','#ec3b53'],['#04499e','#0996bd','#dcffac','#28dfbc'],['#231345','#411863','#ec5281','#9b2986']][palette]
 save(x,y,rot,r,r*(.56+.38*R()));poly(p,cols[0])
 poly([...p.slice(4,14),.29,-.06],cols[1]);poly([...p.slice(6,12),-.11,.21],cols[3]);poly([...p.slice(8,14),-.32,-.32],cols[2])
 if(r>10){dot(.25,.05,.16,cols[0],.09);dot(-.3,-.21,.12,cols[1],.06)}
 end()
}
const cross=layer()
function overlay(alpha,fn){
 if(alpha<=0)return
 if(alpha>=.999){fn();return}
 into(cross,()=>{c.clearRect(0,0,W,H);fn()})
 save();fade(alpha);c.drawImage(cross,0,0);end()
}
