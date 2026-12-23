// Run from the revision root: node audit/sim.cjs [trials per level] [workers].
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {Worker,isMainThread,parentPort}=require('node:worker_threads');
const root=path.join(__dirname,'..');
const files=['levels','flow','round','modes','workshop','progress'];
const {Round,Flow,Modes,levels,gate}=new Function(files.map(f=>
 fs.readFileSync(path.join(root,'src',f+'.js'),'utf8')).join('\n')+'\nreturn BalloonPop;')();
const profiles=[
 {name:'slow',gap:96,delay:18,sigma:.36,risk:.06},
 {name:'steady',gap:64,delay:12,sigma:.28,risk:.03},
 {name:'focus',gap:64,delay:12,sigma:.28,risk:.03,focus:true},
 {name:'fast',gap:40,delay:7,sigma:.19,risk:.01}
];
const sizes=[[390,741.15625],[675.828125,708.09375],[844,308.390625]];
function rng(s){
 return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296};
}
function play(kind,id,p,seed,size=0){
 const rand=rng(seed^0x9e3779b9),stream=rng(seed),silent=()=>{};
 const g=kind==='daily'?new Modes.Session(silent,{day:id}):kind==='run'?Round.endless(silent,0,stream):new Round(id,silent,stream);
 g.resize(...sizes[size]);g.spawn();
 let tick=0,next=54,pending=null,one=null,five=null,taps=0,at15=0,t1=0,best=0;
 const task=g.config.task;
 function priority(b){
   if(!p.focus)return 0;
   if(b.type==='bolt')return 5;
   if(b.type===task||task==='bonus'&&['ice','gold'].includes(b.type)||task==='slowPop'&&b.type==='ice')return 4;
   if(['pulse','rocket'].includes(b.type))return 3;
   if(['score','survive'].includes(task)&&b.type==='gold')return 2;
   return 0;
 }
 while(!g.ended && tick<120*180){
   if(tick===next){
     const risk=rand()<p.risk;
     let pick=null,weight=-Infinity;
     for(const b of g.balls){
       if(b.y<b.r*.55||b.y>720-b.r*.55||g.hidden(b.x,b.y)||b.type==='bomb'&&!risk)continue;
       if(p.careful&&g.balls.some(o=>o.type==='bomb'&&Math.hypot(o.x-b.x,o.y-b.y)<o.r+b.r))continue;
       const w=priority(b)*1000-b.y;
       if(w>weight){pick=b;weight=w}
     }
     if(pick){
       const r=p.sigma*pick.r*Math.sqrt(-2*Math.log(1-rand())),angle=rand()*2*Math.PI;
       pending={x:pick.x+r*Math.cos(angle),y:pick.y+r*Math.sin(angle),at:tick+p.delay};
       next=tick+p.gap;
     }else next=tick+6;
   }
   if(pending&&pending.at===tick){
     const {x,y}=pending;pending=null;
     if(x>=0&&x<g.w&&y>=0&&y<720){taps++;g.input(x,y)}
     if(kind==='campaign'){
       if(g.earned&&one===null){one=tick/120;t1=taps}
       if(g.earned===5&&five===null)five=tick/120;
     }
   }
   g.step(1/120);tick++;
   if(tick===1800)at15=g.score;
   best=Math.max(best,g.balls.length);
 }
 return {stars:g.earned,score:g.score,value:g.value,one,five,taps,t1,at15,best,life:g.lives,
   time:tick/120,combo:g.counters.chain,burst:g.bestBurst,gold:g.counters.gold,pops:g.counters.pops,
   bombs:g.bombHits,empty:g.emptyHits,wave:g.wave};
}
const pct=(rows,fn)=>Math.round(1000*rows.filter(fn).length/rows.length)/10;
const median=xs=>{const a=xs.filter(x=>x!=null).sort((a,b)=>a-b);return a.length?Math.round(a[Math.floor(a.length/2)]*10)/10:null};
const summarize=rows=>Object.fromEntries(Object.keys(rows[0]).map(k=>[k,median(rows.map(r=>r[k]))]));
function batch({kind,id,profile,size,n}){
 const p=profiles[profile],daily=kind==='daily';
 const day0=Modes.first+(id-Modes.challenge(Modes.first).kind+7)%7;
 const rows=Array.from({length:n},(_,i)=>play(kind,daily?day0+i*7:id,p,(Math.imul(1009+i,2654435761)+id*7919)>>>0,size));
 const pass=r=>daily?r.score>=Modes.challenge(day0).goal:kind==='run'?r.wave>=4:r.stars>0;
 const result={kind,id,profile:p.name,size,n,pass:pct(rows,pass),full:pct(rows,r=>r.stars===5),
   dead:pct(rows,r=>!r.life),med:summarize(rows)};
 if(daily)return {...result,goal:Modes.challenge(day0).goal,title:Modes.challenge(day0).ru};
 if(kind==='run')return {...result,wave2:pct(rows,r=>r.wave>=2),wave5:pct(rows,r=>r.wave>=5),capped:pct(rows,r=>r.life>0)};
 const level=levels[id];
 const wins=rows.filter(pass);
 const loot=rows.map(r=>Number(r.stars>0)+[10,35,50,100].filter(n=>r.combo>=n).length+
   [6,12,16].filter(n=>r.burst>=n).length+Number(r.gold>=10)+Number(r.stars>0&&!r.bombs)+Number(r.stars>0&&!r.bombs&&!r.empty));
 return {...result,level:level.id,task:level.task,goals:level.goals,counts:[0,1,2,3,4,5].map(s=>rows.filter(r=>r.stars===s).length),
    first:median(wins.map(r=>r.one)),maxed:median(rows.filter(r=>r.stars===5).map(r=>r.five)),lootFloor:median(loot),
    by15:pct(rows,r=>r.one!==null&&r.one<=15&&pass(r)),lostAfter:pct(rows,r=>r.one!==null&&!pass(r)),stars:rows.map(r=>r.stars)};
}
module.exports={play,profiles,Flow,Modes,levels,pct,median};
if(!isMainThread){
 // No DOM. Pose springs are never read by game logic. Check parity separately below.
 Flow.flex=()=>{};
 parentPort.on('message',job=>parentPort.postMessage(batch(job)));
}else if(require.main===module){
 const n=Number(process.argv[2]||100),workers=Number(process.argv[3]||6);
 assert.ok(Number.isInteger(n)&&n>0&&Number.isInteger(workers)&&workers>0);
 const control=()=>[0,4,12,24].map(i=>play('campaign',i,profiles[1],55555+i));
 const expected=control();Flow.flex=()=>{};assert.deepEqual(control(),expected);
 const jobs=[];
 for(let profile=0;profile<profiles.length;profile++){
   for(const size of profile===1?[0,1,2]:[0])for(let id=0;id<25;id++)jobs.push({kind:'campaign',id,profile,size,n});
   for(let id=0;id<7;id++)jobs.push({kind:'daily',id,profile,size:0,n:52});
   jobs.push({kind:'run',id:0,profile,size:0,n});
 }
 function finish(data){
   const gates=[];
   for(let i=0;i<jobs.length;i+=1){
     const row=data[i];if(row.kind!=='campaign'||row.id%5!==0)continue;
     const world=data.slice(i,i+5);
     const sums=Array.from({length:n},(_,j)=>{
       let sum=0;
       for(const l of world){const k=l.stars[j];sum+=k;if(!k)break}
       return sum;
     });
     const early=sums.map((_,j)=>world.slice(0,3).every(l=>l.stars[j])&&world.slice(0,3).reduce((a,l)=>a+l.stars[j],0)>=gate);
     gates.push({world:row.id/5+1,profile:row.profile,size:row.size,early:pct(early,Boolean),gate:pct(sums,s=>s>=gate),
       clear:pct(sums,(_,j)=>world.every(l=>l.stars[j]))});
   }
   for(const row of data)delete row.stars;
   const results={n,sizes,profiles,gate,gates,data};
   fs.writeFileSync(path.join(__dirname,'results.json'),JSON.stringify(results,null,1)+'\n');
   console.log('Campaign, daily, endless:',data.reduce((s,r)=>s+r.n,0),'runs');
 }
 const results=[];let cursor=0,count=0;
 for(let i=0;i<workers;i++){
    const worker=new Worker(__filename);let at;
    const dispatch=()=>{at=cursor++;if(at<jobs.length)worker.postMessage(jobs[at]);else worker.terminate()};
    worker.on('message',r=>{results[at]=r;count++;if(count===jobs.length)finish(results);dispatch()});
    dispatch();
 }
}
