// Import a local take or explicitly choose online neural speech for script.txt.
const fs=require('node:fs'),{execFileSync:run}=require('node:child_process')
process.chdir(__dirname)
let [src,voice='en-GB-RyanNeural',rate='+6%']=process.argv.slice(2)
if(!src)throw Error('Pass a recorded file, or --edge for online synthesis of script.txt')
if(fs.existsSync('voice.wav'))throw Error('Archive voice.wav before replacing your take')
if(src==='--edge'){
 if(!fs.readFileSync('script.txt','utf8').trim())throw Error('Missing script')
 if(fs.existsSync('take.mp3'))throw Error('Archive take.mp3 first')
 run('edge-tts',['--voice',voice,'--rate='+rate,'--file','script.txt','--write-media','take.mp3'],{stdio:'inherit'})
 src='take.mp3'
}
const audio=run('ffmpeg',['-v','error','-nostdin','-i',src,'-af','highpass=f=65,loudnorm=I=-17:TP=-2:LRA=9','-ac','2','-ar','48000','-f','s16le','-'],{maxBuffer:64000000})
const duration=audio.length/192000
if(duration<1||duration>180)throw Error('Check take duration '+duration)
run('ffmpeg',['-v','error','-n','-f','s16le','-ar','48000','-ac','2','-i','pipe:0','voice.wav'],{input:audio})
const pauses=[]
let gap=0
for(let i=0;i<audio.length;i+=1920){
 let peak=0
 for(let j=i;j<Math.min(i+1920,audio.length);j+=2)peak=Math.max(peak,Math.abs(audio.readInt16LE(j)))
 if(peak<400)gap++
 else{if(gap>=13)pauses.push([+(i/192000-gap/100).toFixed(2),i/192000]);gap=0}
}
fs.writeFileSync('timing.json',JSON.stringify({duration,pauses},null,2))
console.log('Take',duration,'seconds. Inspect timing.json for pause candidates and mark stressed words by ear.')
