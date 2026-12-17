// Extract a contact sheet from the encoded cut, including adjacent frames.
const fs=require('node:fs'),cp=require('node:child_process'),path=require('node:path')
process.chdir(__dirname)
const [file,at]=process.argv.slice(2)
if(!file||!fs.existsSync(file))throw Error('Pass an existing MP4, optionally followed by a point in seconds')
function call(program,args){
 const r=cp.spawnSync(program,args,{encoding:'utf8'})
 if(r.error||r.status)throw Error(r.error?.message||r.stderr)
 return r.stdout
}
const meta=JSON.parse(call('ffprobe',['-v','error','-show_streams','-of','json',file]))
const v=meta.streams.find(s=>s.codec_type==='video'),a=meta.streams.find(s=>s.codec_type==='audio'),duration=Number(v.duration)
if(!Number.isFinite(duration)||duration<=0)throw Error('No duration')
const detail=at!==undefined
if(detail&&!(+at>=0&&+at<duration))throw Error('Time lies outside this cut')
const from=detail?Math.max(0,Math.min(+at-.4,duration-.8)):0
const stem=file.replace(/\.mp4$/i,''),out=stem+(detail?'-at-'+Math.round(+at*1000):'-overview')+'.jpg'
const filter=(detail?'':'fps='+20/duration+',')+'scale=336:-2,tile='+(detail?'6x4':'5x4')+':padding=3:color=0x151329'
call('ffmpeg',['-v','error','-y','-ss',String(from),'-i',file,'-vf',filter,'-frames:v','1','-q:v','2',out])
console.log(out,'starts at',from.toFixed(3),'s',v.width+'x'+v.height,v.nb_frames,'frames',a?'A/V delta '+Math.abs(a.duration-v.duration).toFixed(3)+'s':'silent')
if(!detail){
 const report=call('ffmpeg',['-v','error','-i',file,'-an','-vf','blackdetect=d=0.08:pix_th=0.05,freezedetect=n=-45dB:d=0.45,metadata=mode=print:file=-','-f','null','-'])
 console.log(report||'No black or held frames flagged. Inspect the sheet and play the cut with audio.')
}
