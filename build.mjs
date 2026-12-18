import {build} from 'esbuild'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
const assets={name:'blender',setup(ctx){
  ctx.onResolve({filter:/^blender:models$/},()=>({path:'models',namespace:'blender'}))
  ctx.onLoad({filter:/.*/,namespace:'blender'},()=>{
    const files=fs.readdirSync('art/models').filter(f=>f.endsWith('.glb')&&!/^(Ammo|Vector|Scatter|Rail|Launcher)/.test(f))
    if(files.length!==14)throw Error('Expected 14 Blender assets')
    const data=Object.fromEntries(files.map(f=>[f.slice(0,-4),fs.readFileSync('art/models/'+f).toString('base64')]))
    return {loader:'json',contents:JSON.stringify(data)}
  })
}}
await build({entryPoints:['src/main.js'],plugins:[assets],bundle:true,minify:true,outfile:'game.js',target:'es2022',legalComments:'eof'})
const read=file=>fs.readFileSync(file,'utf8')
const css=read('style.css').replace(/url\(['"]?([^'")]+)['"]?\)/g,(_,file)=>{
  const type=file.endsWith('.png')?'image/png':'font/woff2'
  return 'url(data:'+type+';base64,'+fs.readFileSync(file).toString('base64')+')'
})
const script=read('game.js').replace(/<\/script/gi,'<\\/script')
const licenses=['node_modules/three/LICENSE','node_modules/@dimforge/rapier3d-compat/LICENSE','fonts/anton-license.txt','fonts/barlow-condensed-license.txt'].map(read).join('\n')
const offline=read('index.html')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
  .replace('<script src="game.js"></script>',()=>'<script>'+script+'</script>\n<!--\n'+licenses+'\n-->')
fs.writeFileSync('BreakALeg.html',offline)
if(process.argv.includes('--serve')){
  http.createServer((req,res)=>{
    let file=path.resolve('.'+decodeURIComponent(req.url.split('?')[0]==='/'?'/index.html':req.url.split('?')[0]))
    if(!file.startsWith(process.cwd()+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile())return res.writeHead(404).end()
    res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html','.css':'text/css','.woff2':'font/woff2','.png':'image/png','.glb':'model/gltf-binary'})[path.extname(file)]||'application/octet-stream')
    fs.createReadStream(file).pipe(res)
  }).listen(4173,'127.0.0.1',()=>console.log('http://127.0.0.1:4173'))
}

