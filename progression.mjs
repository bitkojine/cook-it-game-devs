// Experience belongs to an operator, not the shared district. Construction
// earns XP on completion, not on preview, rejection or repeated polling.
export function experience(s,id){
 const saved=s.experience?.[id]
 // Preserve meaningful progress from the original clean-slate release.
 const legacy=s.harvest?.[id]?.status==='delivered'||s.book?.operators?.[id]?.last||s.contracts?.some(c=>c.id===id)?80:0
 const xp=saved??legacy
 return {xp,level:1+Math.floor(xp/20),next:20-xp%20}
}
export function earn(s,id,amount){
 if(!id)return
 const {xp}=experience(s,id)
 s.experience??={}
 s.experience[id]=xp+amount
}
export function rememberBuild(s,id,key,amount){
 s.buildCredits??={}
 s.buildCredits[key]={id,amount}
}
export function finishBuild(s,key){
 const credit=s.buildCredits?.[key]
 if(!credit)return
 earn(s,credit.id,credit.amount)
 delete s.buildCredits[key]
}
export const toolLevels={farm:2,garden:3,mill:3,oven:3,grill:4,belt:4,remove:2,road:6,port:5,storage:6,garage:7}
export function availableTools(items,level){return items.filter(k=>level>=toolLevels[k])}
