// Different subject, staging, palette, and camera. One continuous physical event.
function eclipseShot(t) {
  const cover=ramp(t,3.07,4.24,5.78,6.93), total=ramp(t,3.93,4.38,5.57,6.09)
  const k=1+.19*S(0,5,t)-.28*S(5,10,t)
  const body=(261+12*sin(.28*t)),moonX=21*(t-5)+3.46*(t-5)**3,radius=body*1.08
  space(t,t*9,k)
  save();fade(.84*(1-cover));rect(0,0,W,H,grad(0,0,0,H,'#2d2397','#ec4779','#ffbe56'));end()
  save(960,475-.18*moonX,-.13,k)
  const R=rnd(671)
  glow(0,0,880,'#fe523c',1-.69*cover)
  glow(0,0,564,'#ffcb50',1-.88*cover)
  for(let i=0;i<196;i++){
    let u=R(),v=R(),ang=i*tau/196+.052*t
    let d=(body+48+v*v*235)*(.97+.03*cos(t*3+u*24))
    save(0,0,ang);fade(.16+u*.54)
    poly([-9,-body+9,-1,-d,11,-body+8],grad(0,-d,0,-body+9,'#ffe68d00','#fff9ce'))
    end()
  }
  dot(0,0,body,radial(-74,-80,body*1.55,'#fffad0','#fff23a','#ff9626','#fe5244'))
  for(let i=0;i<35;i++){
    let a=R()*tau+t*.24
    arc(0,0,R()*(body-11),a,a+R()*2.3,'#fff7ab65',R()*9+2)
  }
  const align=1-S(0,1,Math.abs(t-5))
  ring(0,0,body*1.088,'#fff4dc',4+4*align)
  dot(moonX,0,radius,radial(moonX-43,-32,radius*1.2,'#110830','#090621','#211042'))
  save();fade(.15*(1-total));el(moonX,0,radius);c.clip()
  for(let i=0;i<23;i++)dot(moonX+R()*490-245,R()*496-248,5+R()*46,'#61418c')
  end()
  let spark=bell(t,4.20,.16)+bell(t,5.80,.16)
  save();fade(spark);let xx=t<5?body+3:-body-3
  glow(xx,0,313,'#fdf6b8',1);shine(xx,0,108);end()
  end()
  // near ridges hide the lower sky, then slide away from the observer
  for(let i=0;i<3;i++){
    let y=854+i*68,speed=13+18*i,s=rnd(800+i),p=[-400,1200]
    for(let j=0;j<31;j++){let x=j*120-490-speed*t;p.push(x,y+s()*82-100*cos(.003*x+i*1.1))}
    p.push(2470,1300)
    poly(p,['#663188','#351861','#110836'][i])
  }
  badge(960,933,'THE MOON MOVES IN',ramp(t,.13,.61,2.35,2.88),cream,46)
  badge(960,932,'TOTALITY',ramp(t,4.32,4.6,5.41,5.74),ice,51)
  badge(960,933,'DAYLIGHT RETURNS',ramp(t,7.04,7.5,9.55,9.94),lime,46)
}
