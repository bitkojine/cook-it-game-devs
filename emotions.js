// Display-only: expressions never influence simulation, movement, or debt.
// A small pixel display supports new expressions without new model assets.
export const faces={
 calm:{label:'Calm',color:0x9af8ee,rows:['.........','..#...#..','..#...#..','.........','...###...']},
 joy:{label:'Delighted',color:0xc2ff73,rows:['..#...#..','.#.#.#.#.','.........','..#...#..','...###...']},
 focus:{label:'Focused',color:0x70e8ff,rows:['.#.....#.','..##.##..','..#...#..','.........','...###...']},
 determination:{label:'Determined',color:0xffce68,rows:['.#.....#.','..#...#..','..##.##..','.........','...###...']},
 relief:{label:'Relieved',color:0xc2ff73,rows:['.........','.........','.###.###.','..#...#..','...###...']},
 concern:{label:'Concerned',color:0xffba70,rows:['...#.#...','..#...#..','..#...#..','....#....','...#.#...']},
 curiosity:{label:'Curious',color:0xb8a7ff,rows:['.........','..#..##..','..#..##..','.........','....#....']},
}
export function emotion(worker,state,time){
 const job=worker.job
 if(worker.happy>time)return job?'joy':'relief'
 if(job?.kind==='build'||job?.kind==='remove'||job?.kind==='wire')return 'determination'
 if(job?.kind==='haul'&&job.item==='burger'&&state.due-time<24)return 'concern'
 if(job)return 'focus'
 return (Math.floor(time/8)+worker.id)%3===0?'curiosity':'calm'
}
function computePixels(kind,blink=false){
 const rows=faces[kind].rows,result=[]
 for(let row=0;row<rows.length;row++)for(let col=0;col<rows[row].length;col++){
  const on=blink&&row<3?row===2&&[1,2,3,5,6,7].includes(col):rows[row][col]==='#'
  if(on)result.push({x:(col-4)*.125,y:(2-row)*.125})
 }
 return result
}

const pixels=Object.fromEntries(Object.keys(faces).map(kind=>[kind,[computePixels(kind),computePixels(kind,true)]]))
export function facePixels(kind,blink=false){return pixels[kind][Number(blink)]}
