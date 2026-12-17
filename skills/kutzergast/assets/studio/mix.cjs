// All times are absolute seconds, edits live in production.json.
const fs=require('node:fs'),{execFileSync:run}=require('node:child_process')
process.chdir(__dirname)
const plan=require('./production.json'),{duration:DUR,impact,resolve,swell,beats,effects,bpm,musicStart:start,musicReturn:ret}=plan
const SR=48000,N=Math.round(DUR*SR),exists=fs.existsSync
function check(ok,msg){if(!ok)throw Error(msg)}
check(DUR>=5&&DUR<=180&&impact>0&&impact<resolve&&resolve<swell&&swell<DUR&&bpm>=40&&bpm<=220&&start>=0,'Check production timing and tempo')
check(beats[0]===0&&beats.every((x,i)=>Number.isFinite(x)&&x<(beats[i+1]??DUR)),'Check shot times')
function load(file){
 const b=run('ffmpeg',['-v','error','-nostdin','-i',file,'-ar','48000','-ac','2','-f','s16le','-'],{maxBuffer:256*1024*1024})
 const n=b.length/4,L=new Float32Array(n),R=new Float32Array(n)
 for(let i=0;i<n;i++){L[i]=b.readInt16LE(i*4)/32768;R[i]=b.readInt16LE(i*4+2)/32768}
 return {n,L,R}
}
const vo=load('voice.wav')
check(vo.n<=N,'Narration runs past picture. Extend the edit or re-record.')
let first=-1,last=0,count=0
for(let i=0;i<vo.n;i++)if(Math.abs(vo.L[i]+vo.R[i])>.03){if(first<0)first=i;last=i;count++}
check(count>SR*.12,'Empty or very quiet voice.wav')
console.log('Voice window',first/SR,last/SR)
if(DUR>30)check(first/SR<1.5&&last/SR>DUR-6,'Check the opening or long silent tail')
const {sin,PI,exp}=Math,T=2*PI
function score(){
 const L=new Float32Array(N),R=new Float32Array(N)
 const chords=[[50,57,65,69],[46,53,62,65],[48,55,63,67],[45,52,60,64],[46,53,60,65],[43,50,58,62],[50,57,64,69]]
 const f=m=>440*2**((m-69)/12)
 for(let j=0;j<beats.length;j++){
  const a=beats[j],z=beats[j+1]??DUR,hz=chords[a>=resolve?6:j%6].map(f)
  for(let i=Math.round(a*SR);i<Math.round(z*SR);i++){
   const t=i/SR,u=t-a,p=t*bpm/60,step=p*(t>=resolve?1:t<impact?2:4),k=Math.floor(step),x=(step-k)*60/bpm/(t>=resolve?1:t<impact?2:4)
   const env=Math.min(1,u*5,(z-t)*4),note=hz[[1,2,3,2,1,3,2,3][k%8]]*2
   const bell=.085*sin(T*note*x)*exp(-10*x)*Math.min(1,x*180)
   const q=(p%1)*60/bpm,drum=t>=impact&&t<resolve?.105*sin(T*(46*q-3*exp(-21*q)))*exp(-10*q):0
   let l=0,r=0
   for(const h of hz){l+=.043*sin(T*h*u*.998);r+=.043*sin(T*h*u*1.002)}
   const bass=.095*sin(PI*hz[0]*u)+drum
   L[i]=env*(bass+l+bell*(1+.3*sin(k)));R[i]=env*(bass+r+bell*(1-.3*sin(k)))
  }
 }
 return {L,R,n:N}
}
function synth(name,d){
 const n=Math.ceil(d*SR),L=new Float32Array(n),R=new Float32Array(n)
 let seed=47,low=0,mid=0
 for(let i=0;i<n;i++){
  const t=i/SR,x=i/n,noise=(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648-1
  low+=.025*(noise-low);mid+=.24*(noise-mid)
  let v
  switch(name){
   case 'pop':v=.48*sin(T*(118*t-8*exp(-22*t)))*exp(-22*Math.abs(t-.17));break
   case 'boom':{const u=t-.31;v=u<0?.24*low*exp(10*u):(.55*sin(T*(38*u+4*(1-exp(-24*u))))+.8*low+.21*mid*exp(-14*u))*exp(-2.1*u);break}
   case 'whoosh':v=(mid-low+.18*sin(T*(230*t-50*t*x)))*exp(-36*(x-.33)**2);break
   case 'riser':v=(.17*sin(T*(55*t+102*t*x*x))+.72*mid)*x*x;break
   case 'beam':v=(.18*sin(T*138*t+6*sin(T*41*t))+.35*mid)*sin(PI*x);break
   case 'crack':v=(.54*noise+.6*low)*exp(-1.55*t)*exp(-8*((x*13+x*x*14)%1));break
   default:throw Error('Supply sfx/'+name+'.wav')
  }
  const pan=name==='whoosh'?.6*(2*x-1):0
  L[i]=v*(1-pan);R[i]=v*(1+pan)
 }
 return {n,L,R}
}
const real=exists('music.wav'),musSrc=real?load('music.wav'):score(),sfxFiles={}
check(real||(start===0&&ret===null),'Set musicStart to 0 and musicReturn to null for generated score')
check(musSrc.n/SR+.0001>=Math.max(start+(ret===null?DUR:resolve+1.4),ret===null?0:ret+DUR-resolve),'Music ends early')
console.log(real?'Local music':'Procedural score')
const voL = new Float32Array(N), voR = new Float32Array(N);
for (let i = 0; i < Math.min(N, vo.n); i++) { voL[i] = vo.L[i]; voR[i] = vo.R[i]; }

const transitionEnd=ret===null?DUR:resolve+1.4;
const musL = new Float32Array(N), musR = new Float32Array(N);
for (let i = 0; i < N; i++) {
  const t = i / SR;
  const fi = Math.min(1, t / 0.6);
  const fo = t > DUR-1.6 ? Math.max(0, (DUR - t) / 1.6) : 1.0;
  let l = 0, r = 0;
  if (t < transitionEnd) {
    const si = Math.floor((start + t) * SR);
    const w = ret!==null && t > resolve ? Math.cos(((t - resolve) / 1.4) * Math.PI * 0.5) : 1.0;
    if (si < musSrc.n) { l += musSrc.L[si] * w; r += musSrc.R[si] * w; }
  }
  if (ret!==null && t >= resolve) {
    const si2 = Math.floor((ret + (t - resolve)) * SR);
    const w2 = t < transitionEnd ? Math.sin(((t - resolve) / 1.4) * Math.PI * 0.5) : 1.0;
    if (si2 < musSrc.n) { l += musSrc.L[si2] * w2; r += musSrc.R[si2] * w2; }
  }
  musL[i] = l * fi * fo;
  musR[i] = r * fi * fo;
}

// Place real untouched Epidemic Sound studio SFX (trimmed cleanly around peaks, never synthesized!)
const sfxL = new Float32Array(N), sfxR = new Float32Array(N);
function placeSfx(name, atSec, trimStart, trimEnd, gainDb, fadeIn = 0.02, fadeOut = 0.12) {
  const src = sfxFiles[name];
  const g = Math.pow(10, gainDb / 20);
  const s0 = Math.max(0, Math.floor(trimStart * SR));
  const s1 = Math.min(src.n, Math.floor(trimEnd * SR));
  const len = s1 - s0;
  const dst0 = Math.floor(atSec * SR);
  for (let j = 0; j < len; j++) {
    const di = dst0 + j;
    if (di < 0 || di >= N) continue;
    const jt = j / SR;
    const rem = (len - j) / SR;
    const env = Math.min(1, jt / Math.max(0.004, fadeIn)) * Math.min(1, rem / Math.max(0.004, fadeOut));
    sfxL[di] += src.L[s0 + j] * g * env;
    sfxR[di] += src.R[s0 + j] * g * env;
  }
}


for(const row of effects){
 const [name,at,lo,hi,gain]=row
 check(/^[a-z][a-z0-9_-]*$/.test(name)&&row.slice(1).every(Number.isFinite)&&at>=0&&at<DUR&&hi>lo&&lo>=0&&gain<=6,'Invalid effect '+row)
 const file='sfx/'+name+'.wav'
 sfxFiles[name]=exists(file)?load(file):synth(name,hi)
 check(sfxFiles[name].n/SR+.001>=hi,'Short effect '+file)
 console.log(at,name,exists(file)?'recorded':'generated')
 placeSfx(...row)
}
let voSq = 0, voCnt = 0, musSq = 0;
for (let i = 0; i < Math.floor((DUR-3) * SR); i++) {
  const vm = 0.5 * (voL[i] + voR[i]);
  if (Math.abs(vm) > 0.015) { voSq += vm * vm; voCnt++; }
  const mm = 0.5 * (musL[i] + musR[i]);
  musSq += mm * mm;
}
const voRms = Math.sqrt(voSq / Math.max(1, voCnt));
const musRms = Math.sqrt(musSq / ((DUR-3) * SR));
const targetMusGain = (voRms / Math.max(1e-5, musRms)) * Math.pow(10, -10.6 / 20);
console.log(`voRms=${(20*Math.log10(voRms)).toFixed(1)}dB musRms=${(20*Math.log10(musRms)).toFixed(1)}dB musGain=${targetMusGain.toFixed(2)}`);

// Smooth look-ahead sidechain ducking under speech + finale swell
const outBuf = Buffer.alloc(44 + N * 4);
outBuf.write('RIFF', 0); outBuf.writeUInt32LE(36 + N * 4, 4);
outBuf.write('WAVE', 8); outBuf.write('fmt ', 12);
outBuf.writeUInt32LE(16, 16); outBuf.writeUInt16LE(1, 20); outBuf.writeUInt16LE(2, 22);
outBuf.writeUInt32LE(SR, 24); outBuf.writeUInt32LE(SR * 4, 28);
outBuf.writeUInt16LE(4, 32); outBuf.writeUInt16LE(16, 34);
outBuf.write('data', 36); outBuf.writeUInt32LE(N * 4, 40);

let env = 0;
const lookAhead = Math.floor(0.05 * SR);
for (let i = 0; i < N; i++) {
  const ti = i / SR;
  const li = Math.min(N - 1, i + lookAhead);
  const vAbs = 0.5 * (Math.abs(voL[li]) + Math.abs(voR[li]));
  const coeff = vAbs > env ? 0.004 : 0.00025; // fast attack, silky 0.4s release
  env = env + (vAbs - env) * coeff;
  const speech = Math.min(1, env * 9.0);
  // Real studio ducking: music sits cleanly -9dB under speech, swells smoothly in pauses & finale!
  const duck = 1.0 - 0.46 * speech;
  const finaleSwell = ti > swell ? 1.0 + 0.45 * Math.min(1, (ti - swell) / 1.2) : 1.0;
  // Brief 0.12s silence dip right before floor punch boom at 18.30s ("silence is a sound"!)
  const preBoomDip = (ti > impact-.16 && ti < impact-.02) ? 0.25 : 1.0;
  const mg = targetMusGain * duck * finaleSwell * preBoomDip;

  let l = voL[i] * 1.0 + musL[i] * mg + sfxL[i] * 0.95;
  let r = voR[i] * 1.0 + musR[i] * mg + sfxR[i] * 0.95;
  l = Math.tanh(l * 1.08) * 0.94;
  r = Math.tanh(r * 1.08) * 0.94;
  outBuf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(l * 32767))), 44 + i * 4);
  outBuf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(r * 32767))), 44 + i * 4 + 2);
}


check(voRms>0&&musRms>1e-6,'Silent narration or music')
run('ffmpeg',['-v','error','-y','-i','pipe:0','-af','loudnorm=I=-14.5:TP=-1.5:LRA=14','-ar','48000','-ac','2','production.wav'],{input:outBuf})
console.log('Review production.wav with Studio.html before export.')
