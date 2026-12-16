const fs=require('fs'),data={}
for(let t of ['face','body','lift'])data[t]='data:image/jpeg;base64,'+fs.readFileSync('assets/'+t+'.jpg','base64')
data.mesh=fs.readFileSync('assets/sculpt.bin','base64')
require('esbuild').buildSync({entryPoints:['model.js'],bundle:true,globalName:'TomatoModel',outfile:'assets/model.bundle.js',minify:true,define:{textureData:JSON.stringify(data)},nodePaths:module.paths.concat((process.env.NODE_PATH||'').split(require('path').delimiter))})

