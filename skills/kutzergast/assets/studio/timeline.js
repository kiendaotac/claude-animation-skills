const fps=30, temporal=layer()
let film,filmName
function selectFilm(key) {
  if(!Object.hasOwn(films,key))throw Error('Unknown film '+key+' (choose '+Object.keys(films).join(', ')+')')
  let f=films[key]
  if(!Number.isFinite(f.duration)||f.duration<=0||!f.shots.length||f.shots[0][0]!==0)throw Error('Set duration and a first shot at 0')
  for(let [i,[t,label,fn]] of f.shots.entries()){
    if(typeof fn!=='function'||!Number.isFinite(t)||t>=(f.shots[i+1]?.[0]??f.duration))throw Error('Invalid shot '+label)
  }
  film=f;filmName=key
  return {title:f.title,duration:f.duration,frames:Math.round(f.duration*fps),fps,markers:f.shots.map(([time,label])=>[time,label]),cues:f.cues||[]}
}
function draw(t){
  t=sat(t,0,film.duration-1e-6)
  let i=film.shots.findLastIndex(shot=>t>=shot[0])
  let [start,label,fn]=film.shots[i],stop=film.shots[i+1]?.[0]??film.duration
  save();rect(0,0,W,H,ink);fn(t,t-start,(t-start)/(stop-start));end()
  grain()
}
function expose(t,n=1){
  if(n===1||!(film.blur||[]).some(([a,b])=>t>a&&t<b)){draw(t);return}
  for(let i=0;i<n;i++){
    draw(t+((i+.5)/n-.5)*.018)
    into(temporal,()=>{fade(1/(1+i));c.drawImage(movie,0,0)})
  }
  c.drawImage(temporal,0,0)
}
