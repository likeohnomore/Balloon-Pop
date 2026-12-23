// Counterfactual scoring ONLY. No changes to the game or its saves.
const {play,profiles,Flow,levels,pct}=require('./sim.cjs');
const assert=require('node:assert/strict');
Flow.flex=()=>{};
const cuts=levels.slice(0,3).map(l=>l.goals);
const alt=[[500,800,1200,2400,5000],[20,25,31,50,80],[5,7,9,13,19]];
const out={cuts,alt,byProfile:{}};
for(const profile of profiles){
 const runs=Array.from({length:100},(_,i)=>cuts.map((_,id)=>play('campaign',id,profile,
   (Math.imul(1009+i,2654435761)+id*7919)>>>0).value));
 function score(goals){
   const stars=runs.map(run=>run.map((v,id)=>goals[id].filter(g=>v>=g).length));
   return {five:goals.map((_,id)=>pct(stars,s=>s[id]===5)),gate:pct(stars,s=>s.reduce((x,y)=>x+y)>=12)};
 }
 const now=score(cuts),proposal=score(alt);
 assert.deepEqual(now.five,require('./results.json').data.filter(x=>x.profile===profile.name&&x.kind==='campaign'&&x.size===0&&x.id<3).map(r=>r.full));
 out.byProfile[profile.name]={now,proposal,runs};
}
console.log("Profiles verified",Object.keys(out.byProfile));require('fs').writeFileSync(require('path').join(__dirname,'thresholds.json'),JSON.stringify(out,null,1)+'\n');
