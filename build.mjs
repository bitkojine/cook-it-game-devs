import {build} from 'esbuild'
const bundle=await build({entryPoints:['scene.js'],bundle:true,format:'esm',target:'safari15',minify:true,write:false})
const sceneSource=bundle.outputFiles[0].text
import {mkdirSync, readFileSync as read, writeFileSync as write} from 'node:fs'
mkdirSync('dist/server',{recursive:true})
const html=read('index.html','utf8').replace('</script><script src="client.js"></script><script>',()=>read('client.js','utf8'))
const extract=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)))
write('dist/server/index.js','const sceneSource='+JSON.stringify(sceneSource)+';\nconst page='+JSON.stringify(html)+';\nconst '+extract('maps=[','let state')+'\n'+read('worker.js','utf8')
.replace('// GRID',extract('for(let r=-3','select(0);update()'))
.replace('// ROUTE',extract('function route','function update')))
