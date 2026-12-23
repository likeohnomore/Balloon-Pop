// Targeted counterexamples. No writes to game storage or production levels.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {levels,Round,Flow,Modes,Progress,Workshop}=new Function(['levels','flow','round','modes','progress','workshop'].map(f=>fs.readFileSync(path.join(__dirname,'../src/'+f+'.js'),'utf8')).join('\n')+'\nreturn BalloonPop;')();
Flow.flex=()=>{};
const build=(id,seed)=>{
 const g=new Round(id,()=>{},()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296));
 g.resize(390,741.15625);g.spawn();return g;
};
function bolt(id,seed){
 const g=build(id,seed);
 for(let t=0;t<12.5*120;t++)g.step(1/120);
 const b=g.balls.find(b=>b.type==='bolt');assert.ok(b&&g.visible(b));
 g.input(b.x,b.y);
 const score=g.score,chain=g.counters.chain;
 while(!g.ended)g.step(1/120);
 assert.equal(g.score,score);
 return {stars:g.earned,score,chain};
}
const oneTap=[0,3,7,13].map(id=>{
 const runs=Array.from({length:100},(_,j)=>bolt(id,72000+j));
 return {level:levels[id].id,pass:runs.filter(r=>r.stars>0).length,
  median:runs.map(r=>r.score).sort((a,b)=>a-b)[50],min:Math.min(...runs.map(r=>r.score)),max:Math.max(...runs.map(r=>r.score)),chain:runs.map(r=>r.chain).sort((a,b)=>a-b)[50]};
});
function die(id){
 const g=build(id,8173);
 // Isolate how the result screen handles three bombs after the objective.
 const hit=type=>{const b=g.ball(type,185,300);g.balls=[b];g.input(b.x,b.y)};
 for(let i=0;i<10;i++)hit('gold');
 const before=g.earned;
 for(let i=0;i<3;i++)hit('bomb');
 return {id:levels[id].id,lives:g.lives,score:g.score,starsBefore:before,starsAfter:g.earned,value:g.value};
}
const progress=new Progress({sdk:{local:true},preview:false},()=>{});
progress.data.tap.splice(0,3,...levels.slice(0,3).map(l=>l.goals[3]));
assert.ok(progress.worldOpen(1)&&progress.open(5)&&!progress.open(4));
const open={stars:progress.worldStars(0),accessible:levels.slice(0,6).filter((l,i)=>progress.open(i)).map(l=>l.id),resume:levels[progress.initialLevel].id};
const days=Array.from({length:365},(_,i)=>{
 const s=new Modes.Session(()=>{},{day:Modes.first+i});
 let upper=0;const spawn=s.spawn.bind(s);s.spawn=()=>{spawn();const b=s.balls.at(-1);upper+=5*({gold:50,bomb:0,normal:10,neon:30,rocket:30,pulse:30,bolt:50}[b.type])};s.resize(390,741.15625);s.spawn();
 while(!s.ended)s.step(1/120);
 const ceiling=upper;
 return {name:s.daily.ru,id:i,spawned:s.spawned,upper:ceiling,goal:s.daily.goal};
});
const out={oneTap,die:[die(0),die(4)],open,days:days.slice(0,7),impossible:days.filter(d=>d.upper<d.goal)};
fs.writeFileSync(path.join(__dirname,'probes.json'),JSON.stringify(out,null,2)+'\n');
console.log(out);
