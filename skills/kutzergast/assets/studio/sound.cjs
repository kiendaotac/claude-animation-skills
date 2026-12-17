// Offline cue track. No bundled recordings. Stereo 48 kHz PCM.
const fs=require('node:fs')
module.exports=function cueTrack(info,out){
 const rate=48000,n=Math.round(info.frames/info.fps*rate),buf=Buffer.alloc(44+n*4)
 buf.write('RIFF');buf.writeUInt32LE(buf.length-8,4);buf.write('WAVEfmt ',8)
 buf.writeUInt32LE(16,16);buf.writeUInt16LE(1,20);buf.writeUInt16LE(2,22)
 buf.writeUInt32LE(rate,24);buf.writeUInt32LE(rate*4,28);buf.writeUInt16LE(4,32);buf.writeUInt16LE(16,34);buf.write('data',36);buf.writeUInt32LE(n*4,40)
 const data=new Float32Array(n*2),{sin,cos,exp,PI}=Math,TAU=PI*2
 let state=18
 for(let [j,[time,kind]] of info.cues.entries()){
  if(!['sweep','hit','ping'].includes(kind)||!Number.isFinite(time))throw Error('Invalid cue '+j)
  let lo=kind==='sweep'?-.8:0,noise=0,m=0
  for(let k=Math.floor(lo*rate);k<rate*2.1;k++){
   let t=k/rate,i=Math.round(time*rate)+k
   if(i<0||i>=n)continue
   state=(Math.imul(state,1664525)+1013904223)>>>0
   let v=(state/2147483648-1)
   noise+=.17*(v-noise);m+=.021*(noise-m)
   let pan=.14*sin(j*27),s=0
   if(kind==='ping'){
    let hz=[659.26,880,987.77,1318.51][j%4]
    s=.143*(sin(TAU*(hz*t-2*exp(-44*t)))+.31*sin(TAU*hz*1.503*t)+.16*sin(TAU*hz*2.01*t))*exp(-5*t)
   }else if(kind==='hit'){
    s=.41*(.85*sin(TAU*(54*t-3*exp(-31*t)))+.26*sin(TAU*79*t)+1.17*m)*exp(-3.9*t)+.5*noise*exp(-14*t)
   }else{
    let env=exp(-9*t*t)
    s=env*(1.56*m+.31*noise+.08*sin(TAU*(177*t-32*t*t)));pan=.77*Math.tanh(t*4)
   }
   s*=Math.min(1,(t-lo)*180,(2.1-t)*11,(n-i)/1800,i/750)
   data[i*2]+=s*(1-pan);data[i*2+1]+=s*(1+pan)
  }
 }
 for(let i=0;i<data.length;i++)buf.writeInt16LE(Math.round(30000*Math.tanh(data[i])),44+i*2)
 fs.writeFileSync(out,buf)
}
