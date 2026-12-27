// Deterministic play of each campaign level. Opportunities for extra time are replayed after recording the base result.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {isMainThread,Worker,parentPort,workerData}=require('node:worker_threads');
const src=path.resolve(__dirname,'../src');
const source=['levels','flow','round','winter','progress'].map(n=>fs.readFileSync(path.join(src,n+'.js'),'utf8')).join('\n');
const {Round,Flow,levels,Progress}=new Function(source+'\nreturn BalloonPop;')();

const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const names={
  slow:   ['Спокойно',150,12,.27,.030,true],
  top:    ['По верхнему',120,10,.23,.020,false],
  aim:    ['По цели',120,10,.23,.020,true],
  steady: ['Ритмично',72,8,.20,.014,true],
  fast:   ['Быстро',48,6,.16,.007,true],
  ref:    ['Точный контроль',36,0,0,0,true]
};
const base=[390,694];
const special={bolt:7,rainbow:4,rocket:3,pulse:3,vortex:1};
const rate=(g,task,b)=>{
  if(g.precision)return 1;
  if(task==='slowPop'&&b.type==='ice')return 6;
  if(b.type===task||task==='bonus'&&['ice','gold'].includes(b.type))return 6;
  if(b.type==='heart'&&g.lives===1)return 5;
  return special[b.type]||0;
};
const uniform=(a,b)=>Math.sqrt(-2*Math.log(1-a))*Math.cos(2*Math.PI*b);
function play(i,s,k,size=base){
  const [,gap,lag,noise,risk,aim]=names[k], seed=7100427+s*9743+i*45179;
  const g=new Round(i,()=>{},rng(seed)),random=rng(seed^0x3971a2e8);
  const {task}=g.config;
  const weight=b=>rate(g,task,b);
  const mark=()=>({s,r:g.rating,v:g.value,errors:g.mistakes,b:g.bombHits,blank:g.emptyHits,wrong:g.wrongHits,skipped:g.lostTargets,d:+(g.lives<=0),t:+g.elapsed.toFixed(3),one,three,five});
  g.resize(...size);g.spawn();
  let next=k==='ref'?0:60, pending, taps=0,lock=-1,one=-1,three=-1,five=-1;
  let n=0;function run(){for(;!g.ended;n++){
    if(n>7500)throw Error('timeout');
    const t=n/120;
    if(n>=next){
      const balls=g.balls.filter(b=>b.y>b.r*.55&&b.y<720-b.r*.55&&g.visible(b)&&!g.hidden(b.x,b.y));
      const safe=balls.filter(b=>b.type!=='bomb'&&(!g.precision||b.type==='gold'));
      if(safe.length){
        // Keep the motor random stream independent from the game's own generator.
        const bad=random()<risk,dx=uniform(random(),random()),dy=uniform(random(),random());
        const first=safe.sort((a,b)=>(aim?weight(b)-weight(a):0)||a.y-b.y)[0];
        const b=(bad&&balls.find(b=>b.type==='bomb'))||first;
        const delay=lag;
        pending={x:b.x+noise*dx*b.r,y:b.y+noise*dy*b.r,at:n+delay};
        next=n+gap;
      } else next=n+6;
    }
    if(pending&&n>=pending.at){
      const {x,y}=pending;pending=null;
      if(x>=0&&x<=g.w&&y>=0&&y<720){
        taps++;g.input(x,y);

        if(one<0&&g.earned>=1)one=+t.toFixed(2);
        if(three<0&&g.earned>=3)three=+t.toFixed(2);
        if(five<0&&g.earned===5)five=+t.toFixed(2);
      }
    }
    if(lock<0&&g.mistakes>=4)lock=+t.toFixed(2);
    g.step(1/120);
  }
  }
  run();
  const data=mark();
  const errors=g.bombHits+(levels[i].task==='gold'?g.wrongHits:0);
  assert.equal(g.mistakes,errors);
  assert.equal(data.r,Math.min(levels[i].goals.filter(v=>data.v>=v).length,g.lives===0||errors>3?3:errors?4:5));
  if(g.goalMet)assert.ok(g.value>=levels[i].goals[4]&&g.time>0&&data.t<=levels[i].duration,JSON.stringify({i,k,data}));
  if(data.r===5)assert.ok(data.t>15);
  data.r5=g.finishOK?g.ratingFor(g.discountedErrors):g.rating;
  if(g.timeOffer){
    data.need=g.timeOffer.need;
    assert.ok(g.extend());run();
    data.extra=g.rating;data.extraTime=+(g.elapsed-levels[i].duration).toFixed(2);
    assert.ok(data.extra>=data.r&&data.extraTime<=5&&!g.timeOffer);
  }
  return data;
}
function sample({k,N,size=base,out}){
  Flow.flex=()=>{}; // decorative strings only, as in missions.cjs
  const rows=levels.map((_,i)=>Array.from({length:N},(_,s)=>play(i,s,k,size)));
  const key=k+(size===base?'':'-'+size[0]);
  if(out){
    fs.mkdirSync(out,{recursive:true});
    fs.writeFileSync(path.join(out,key+'.json'),JSON.stringify({job:{key,k,N,size},rows}));
  }
  const all=rows.flat(),total=rows.reduce((n,r)=>n+Math.max(...r.map(z=>z.r)),0);
  if(['fast','ref'].includes(k))assert.equal(total,125);
  if(k==='ref')assert.equal(all.filter(z=>z.b).length,0);
  return {key,count:all.length,stars:[0,1,2,3,4,5].map(x=>all.filter(z=>z.r===x).length),total};
}
if(!isMainThread)parentPort.postMessage(sample(workerData));
else{
  const jobs=Object.keys(names).map(k=>({k,N:96}));
  for(const k of ['aim','steady'])for(const size of [[320,438],[676,660],[568,208]])jobs.push({k,N:40,size});
  function run(){
    if(!jobs.length)return;
    const job=jobs.shift(),w=new Worker(__filename,{workerData:{...job,out:process.argv[2]}});
    w.on('message',e=>console.log(JSON.stringify(e)));
    w.on('exit',code=>{if(code)throw Error('Failed '+job.k);run()});
  }
  for(let n=0;n<3;n++)run();
}
