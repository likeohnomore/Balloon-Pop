const {play,profiles,Flow,Modes,levels,pct,median}=require('./sim.cjs');
const output=[];
Flow.flex=()=>{};
for(const [kind,id,base] of [['daily',6,1],['campaign',14,1],['campaign',23,0],['campaign',23,1],['campaign',0,1]]){
 const p=profiles[base],n=kind==='daily'?52:100;
 const day0=Modes.first+(id-Modes.challenge(Modes.first).kind+7)%7;
 for(const [strategy,params] of Object.entries({original:{},recognize:{risk:0},safe:{risk:0,careful:true},focus:{focus:true},carefulFocus:{risk:0,careful:true,focus:true}})){
   const rows=Array.from({length:n},(_,i)=>play(kind,kind==='daily'?day0+i*7:id,{...p,...params},(Math.imul(1009+i,2654435761)+id*7919)>>>0));
   output.push({level:kind==='daily'?'daily':levels[id].id,base:p.name,strategy,n,
      passed:rows.filter(r=>kind==='daily'?r.score>=Modes.challenge(day0).goal:r.stars>0).length,
      dead:pct(rows,r=>!r.life),value:median(rows.map(r=>r.value)),bombs:median(rows.map(r=>r.bombs)),taps:median(rows.map(r=>r.taps))});
 }
}
console.table(output);
require('fs').writeFileSync(require('path').join(__dirname,'sensitivity.json'),JSON.stringify(output,null,1)+'\n');
