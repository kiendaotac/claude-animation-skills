// Editable original example. Replace this film with the requested new subject.
// The firefly's trajectory is a continuous function shared across all three shots.
films.custom={
  title:'Light Signals',duration:12,
  shots:[[0,'Blue hour',marsh],[3.5,'A flash',marsh],[7.1,'An answer',marsh]],
  blur:[[2.92,4.23],[6.65,7.89]],cues:[[3.63,'sweep'],[4.66,'ping'],[6.22,'ping'],[7.6,'sweep'],[8.54,'ping'],[10.27,'ping']]
}
function reed(x,y,h,a,shade,t,bud){
  save(x,y,a+.048*sin(t*1.8+x*.032),h/320)
  path('M-14 6 Q-6 -185 36 -320 Q8 -132 12 6Z',shade)
  path('M4 -35 Q-44 -206 -119 -222 Q-100 -138 4 -35',shade)
  path('M0 -14 Q38 -174 137 -177 Q103 -86 0 -14',shade)
  path('M0 -14 Q38 -174 137 -177 Q57 -140 0 -14','#a8ffe527')
  if(bud){save(35,-316,.18);rect(-17,-66,34,94,shade,17);path('M-13 6 Q-19 -66 -5 -62','#96edff44',5);end()}
  end()
}
function glowBug(x,y,s,a,flip,t,on){
  save(x,y,a,flip*s,s)
  glow(-94,20,440,'#aeff2a',on*.67)
  for(let j=0;j<3;j++){
    let u=j*25-19,d=sin(t*17+j*.61)*7
    poly([u,17,u-12,59,u-36+d,80+d],'#0e1036',8)
  }
  // The far wing folds behind the thorax.
  save(4,-14,-.08+.48*sin(49*t),1,.71)
  dot(-76,-68,106,'#81e5f488',40,.6);end()
  dot(-58,7,109,'#221238',66,-.18)
  save(-75,12,-.18)
  el(0,0,92,57);c.clip()
  rect(-105,-68,213,138,grad(-97,-24,54,36,'#8bbc31','#5a824e','#273762'))
  save();fade(on);rect(-105,-68,215,139,grad(-98,0,75,41,'#ffffdf','#edff47','#b7f52e'));end()
  for(let j of [-62,-19,22])arc(j-64,0,75,-1.2,1.19,'#1f255b60',8,97)
  end()
  glow(-126,21,138,'#ffffa2',on*.78)
  dot(-3,-3,67,grad(-24,-48,25,57,'#40479f','#0c1135'),64)
  dot(73,-39,75,grad(45,-113,68,33,'#755ad2','#29397f','#13173e'),72)
  arc(73,-39,73,3.72,5.85,'#91e9ff',6)
  for(let j of [-1,1]){
    let xx=67+j*36,yy=-50,blink=1-.97*bell(t,5.4,.057)
    dot(xx,yy,27,'#edfdff',32*blink)
    if(blink>.17){dot(xx+10,yy+4,13,'#120d39',19*blink);dot(xx+14,yy-4,4,'white',4*blink)}
    let ax=xx+23*j+7*sin(t*4+j)
    poly([xx,-99,xx+7*j,-131,ax,-154],'#181952',6);dot(ax,-154,10,lime)
  }
  arc(94,-12,14,.16,pi-.03,'#ffa7bf',5,9)
  dot(47,-13,12,'#fb6fa7',6);dot(126,-16,10,'#fb6fa7',6)
  save(3,-26,.75+.46*sin(t*49+.6))
  dot(-107,0,113,'#dcffffbd',38);ring(-107,0,113,'#b8e9fb',3,38)
  path('M-16 0 Q-94 -16 -189 -4 M-47 -4 L-128 25 M-74 -9 L-118 -31','#76a9d9',3);end()
  end()
}
function marsh(t){
  let zoom=S(2.65,4.36,t)-S(6.44,8.18,t),flight=S(0,3.4,t)
  let x=265+636*flight+91*zoom-263*S(6.78,8.21,t),y=545+116*cos(t*1.74)-76*sin(2.21*t)
  let pulse=(t,d)=>bell(t,d,.34)+.48*bell(t,d+.45,.18)
  let signal=sat(pulse(t,4.66)+pulse(t,6.22)+pulse(t,9.6)),answer=sat(pulse(t,8.54)+pulse(t,10.27))
  rect(0,0,W,H,grad(0,0,0,H,'#110c46','#282883','#8059b5','#fe8276'))
  let R=rnd(289)
  for(let i=0;i<185;i++){
    let a=R()*2160-t*7,b=R()*676
    if(i%13===0)shine(a,b,5+3*sin(t+i),ice)
    else dot(a,b,1+2*R(),'#d1e9ff99')
  }
  let moon=1470-35*flight+132*zoom
  glow(moon,286,414,'#91eaff',.65)
  dot(moon,286,144+13*zoom,grad(0,147,0,452,'#fffcd8','#92eaff'))
  for(let i=0;i<29;i++){
    let a=R()*2710-93*t-348,b=287+R()*330
    dot(a,b,53+R()*286,'#b38ad295',3+R()*11)
  }
  for(let j=0;j<2;j++){
    let p=[-126,840]
    for(let i=0;i<60;i++){
      let xx=i*61-650-t*(12+13*j)
      p.push(xx,619+58*j+65*cos(i*.62)+R()*51-zoom*22)
    }
    poly([...p,2220,854],j?'#121649':'#303171')
  }
  rect(0,751,W,349,grad(0,751,0,1100,'#1198be','#294ca7','#120e40'))
  for(let i=0;i<162;i++){
    let a=R()*1920,b=R()*348
    dot(a,751+b,16+R()*68+7*sin(3*t+i),abs(a-moon)<109+b*.82?'#8df7efb9':'#4632a765',1+R()*4)
  }
  for(let i=0;i<32;i++){
    let a=i*109-266-t*62-zoom*224
    reed(a,777,79+R()*201,(R()-.5)*.93,'#152055',t,i%3===0)
  }
  for(let i=0;i<44;i++){
    let a=R()*2180-160+31*sin(t+i),b=445+R()*448+31*cos(i+t*1.5)
    let p=.5+.5*sin(i*21+t*3)
    glow(a,b,17+12*p,'#bbff3a',p*.55);dot(a,b,2+3*p,lime)
  }
  let scale=.48+.39*flight+1.09*zoom
  glow(x-72,850,346,'#c8f544',signal*.31)
  let arrive=S(7.1,8.44,t)
  if(arrive>0)glowBug(2180-829*arrive+60*sin(t*3),489+51*sin(t*3.31),.75,.15*sin(t*3),-1,t+.16,answer)
  glowBug(x,y,scale,-.13+.18*sin(t*2.06),1,t,signal)
  for(let i=0;i<22;i++){
    let a=i*149-388-t*71+(i%2?-1:1)*37*zoom
    let h=177+R()*216+pow(abs(a-960)/1040,5)*770
    if(a<0||a>1920)h=min(1000,h)
    reed(a,1223,h,(R()-.5)*.9,'#0a0c2d',t,i%2===0)
  }
  badge(962,164,'ONE FLASH',ramp(t,4.04,4.47,6.22,6.58),lime,50)
  badge(962,161,'A REPLY',ramp(t,8.36,8.7,11.42,11.91),ice,50)
}
