import {generateIcons} from './render-icons.mjs'
import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
generateIcons()
const bundle=await build({entryPoints:['app.js'],bundle:true,format:'esm',target:'safari15',minify:true,write:false})
await build({entryPoints:['worker.js'],bundle:true,format:'esm',target:'es2022',outfile:'dist/server/index.js',
 define:{sceneSource:JSON.stringify(bundle.outputFiles[0].text),page:JSON.stringify(readFileSync('index.html','utf8'))}})
