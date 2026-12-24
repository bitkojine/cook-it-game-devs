import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {MOLA_WIDTH,MOLA_HEIGHT,MOLA_SHA256,molaGrid,elevation,coordinates,SEA_LEVEL} from '../../mars/mola.mjs'
import {surface,position,sampleVoxel,voxelAt} from '../../mars/planet.mjs'
import {landmarks} from '../../mars/landmarks.mjs'
test('the full decoded elevation grid is byte-identical to NASA MEGT90N000CB v2.0',()=>{
 const g=molaGrid(),b=Buffer.alloc(g.length*2)
 let min=Infinity,max=-Infinity
 for(let i=0;i<g.length;i++){b.writeInt16BE(g[i],i*2);min=Math.min(min,g[i]);max=Math.max(max,g[i])}
 assert.equal(g.length,MOLA_WIDTH*MOLA_HEIGHT)
 assert.equal(createHash('sha256').update(b).digest('hex'),MOLA_SHA256)
 assert.equal(min,-8068);assert.equal(max,21134)
})
test('MOLA sample centres preserve signed elevations, east longitude and polar continuity',()=>{
 const g=molaGrid()
 for(const [x,y] of [[0,0],[1439,719],[901,284],[280,530],[4,400],[740,2]])assert.ok(Math.abs(elevation(90-(y+.5)/4,(x+.5)/4)-g[y*MOLA_WIDTH+x])<1e-8)
 assert.equal(elevation(20,-180),elevation(20,180));assert.equal(elevation(0,0),elevation(0,360))
 assert.equal(elevation(90,0),elevation(90,145));assert.equal(elevation(-90,0),elevation(-90,145))
 const c=coordinates(position(-42.43,70.5));assert.ok(Math.abs(c.lat+42.43)<1e-9);assert.ok(Math.abs(c.lon-70.5)<1e-9)
})
test('Olympus Mons and Hellas use real elevations independently of fictional vegetation',()=>{
 const olympus=landmarks.find(l=>l.name==='Olympus Mons'),hellas=landmarks.find(l=>l.name==='Hellas Planitia')
 const p=position(olympus.lat,olympus.lon),q=position(hellas.lat,hellas.lon)
 const high=surface(p),low=surface(q)
 assert.ok(high.height>17000&&high.height<=21134)
 assert.ok(low.height< -5000&&low.height>= -8068)
 assert.equal(surface(p,99999).height,high.height)
 assert.equal(low.biome,'water');assert.ok(low.height<SEA_LEVEL)
 assert.equal(sampleVoxel(voxelAt(position(olympus.lat,olympus.lon,15000))),'rock')
 assert.equal(sampleVoxel(voxelAt(position(olympus.lat,olympus.lon,22001))),'air')
 assert.equal(sampleVoxel(voxelAt(position(hellas.lat,hellas.lon,-3500))),'water')
})
