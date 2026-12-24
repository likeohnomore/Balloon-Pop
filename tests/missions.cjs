// Reproducible feasibility check. A precise bot can react every 0.3 seconds.
// It aims at visible centres, prioritising the current objective, and never aims at skulls.
const fs=require('node:fs'),path=require('node:path');
const {Round,levels,Flow}=new Function(['levels','flow','round'].map(name=>
  fs.readFileSync(path.resolve(__dirname,'../src/'+name+'.js'),'utf8')).join('\n')+'\nreturn BalloonPop;')();
Flow.flex=()=>{}; // decorative string physics only
function play(i,seed,size){
  const g=new Round(i,()=>{},()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296));
  g.startChallenge(5);
  g.resize(...size);g.spawn();
  const task=g.config.task;
  let fifth=null;
  for(let n=0;!g.ended;n++){
    if(n%36===0){
      const weight=b=>{
        if(task===b.type||task==='slowPop'&&b.type==='ice'||
           task==='bonus'&&['ice','gold'].includes(b.type))return 4;
        if(b.type==='bolt')return 3;
        if(['pulse','rocket','rainbow'].includes(b.type))return 2;
        return 0;
      };
      const target=g.balls.filter(b=>b.type!=='bomb'&&(!g.precision||b.type==='gold')&&
        b.y>b.r*.5&&b.y<720-b.r*.5&&!g.hidden(b.x,b.y))
        .sort((a,b)=>weight(b)-weight(a)||a.y-b.y)[0];
      if(target)g.input(target.x,target.y);
      if(fifth===null&&g.earned===5)fifth=Math.round(g.time);
    }
    g.step(1/120);
  }
  return {stars:g.rating,done:g.mastered,fifth,best:g.challenge.best};
}
for(const size of [[390,691],[676,660],[320,438]]){
  console.log('Field '+size.join('x')+' · 20 replays per level · 5 stars / diamond / median seconds left after threshold / median challenge value');
  levels.forEach((l,i)=>{
    const rows=Array.from({length:20},(_,seed)=>play(i,12001+seed,size));
    const five=rows.filter(r=>r.stars===5).map(r=>r.fifth).sort((a,b)=>a-b);
    const bonus=rows.filter(r=>r.done).length;
    console.log(l.id,five.length,bonus,five[Math.floor(five.length/2)]??'-',rows.map(r=>r.best).sort((a,b)=>a-b)[10]);
    if(!bonus||!five.length)process.exitCode=1;
  });
}
