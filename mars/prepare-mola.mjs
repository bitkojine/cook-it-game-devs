// Reproducible, lossless NASA MOLA import. No resampling or invented relief.
import {mkdirSync,existsSync,readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
const dir=fileURLToPath(new URL('./.mola/',import.meta.url))
// Source: https://pds-geosciences.wustl.edu/mgs/urn-nasa-pds-mgs_mola_topography_derived/meg004/megt90n000cb.img
// The pinned public-domain science input ships with the repository; builds never fetch it.
const expected='25f16fb7aaf857898dcf98bc4f841341a24f8b9f7e98453ca083bc45d897ca2c'
const raw=fileURLToPath(new URL('./data/megt90n000cb.img',import.meta.url)),output=dir+'elevation.generated.mjs'
mkdirSync(dir,{recursive:true})
const valid=b=>b.length===1440*720*2&&createHash('sha256').update(b).digest('hex')===expected
const bytes=readFileSync(raw)
if(!valid(bytes))throw new Error('Invalid NASA MOLA data: expected MEGT90N000CB v2.0 exact SHA-256')
const data=new Int16Array(1440*720),packed=[]
for(let i=0;i<data.length;i++){
 const x=i%1440,y=(i/1440)|0
 const v=bytes.readInt16BE(i*2),p=x&&y?data[i-1]+data[i-1440]-data[i-1441]:x?data[i-1]:y?data[i-1440]:0
 let n=((v-p)<<1)^((v-p)>>31)
 while(n>127){packed.push((n&127)|128);n>>>=7}
 packed.push(n);data[i]=v
}
const source='// Generated from NASA MOLA MEGT90N000CB.IMG, SHA-256 '+expected+'\nexport default '+JSON.stringify(Buffer.from(packed).toString('base64'))+'\n'
if(!existsSync(output)||readFileSync(output,'utf8')!==source)writeFileSync(output,source)
console.log('Verified NASA MOLA: 1,036,800 measured/interpolated elevation cells, lossless import.')
