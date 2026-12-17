const fs=require('node:fs'),path=require('node:path')
if(!process.argv[2])throw Error('Pass a new project directory, e.g. node scripts/create.cjs aurora')
const dest=path.resolve(process.argv[2]),src=path.resolve(__dirname,'../assets/studio')
if(fs.existsSync(dest)||dest.startsWith(src+path.sep))throw Error('Choose a fresh directory outside the studio')
fs.mkdirSync(dest,{recursive:true})
for(const entry of fs.readdirSync(src,{withFileTypes:true})){
 if(entry.isFile()&&/\.(js|cjs|html|json)$/.test(entry.name)){
  fs.copyFileSync(path.join(src,entry.name),path.join(dest,entry.name),fs.constants.COPYFILE_EXCL)
 }
}
console.log('Created',dest,'\nEdit episode.js and open Studio.html. Run npm ci --ignore-scripts in the new folder before your first MP4 export.')
