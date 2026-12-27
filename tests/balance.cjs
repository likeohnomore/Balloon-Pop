// node tests/balance.cjs [output-dir] · deterministic paired campaign check with and without each boost.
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
function assess(i,g){
  const n=levels[i].goals.filter(v=>v<=g.value).length;
  const done=g.time===0&&g.lives>0&&g.closingHits>=(levels[i].task==='gold'?1:3);
  const e=g.emptyHits+g.bombHits+Math.ceil(g.lostTargets/(['pops','score','survive'].includes(levels[i].task)?2:1));
  const cost=g.boost==='errors'?Math.max(0,e-5):e;
  return Math.min(n,!done||g.rescued||cost>3?3:cost>0?4:5);
}
function play(i,s,k,size=base,rescue=false){
  const [,gap,lag,noise,risk,aim]=names[k], seed=7100427+s*9743+i*45179;
  const g=new Round(i,()=>{},rng(seed)),random=rng(seed^0x3971a2e8);
  const {task}=g.config;
  const weight=b=>rate(g,task,b);
  const p=new Progress({sdk:{local:true},storage:{setItem(){},removeItem(){}}},()=>{});
  g.resize(...size);g.spawn();
  let next=k==='ref'?0:60, pending, taps=0,lock=-1,one=-1,three=-1,five=-1;
  for(let n=0;!g.ended;n++){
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
        if(rescue&&g.canRevive)assert.ok(p.revive(g));
        if(one<0&&g.earned>=1)one=+t.toFixed(2);
        if(three<0&&g.earned>=3)three=+t.toFixed(2);
        if(five<0&&g.earned===5)five=+t.toFixed(2);
      }
    }
    if(lock<0&&g.mistakes>=4)lock=+t.toFixed(2);
    g.step(1/120);
  }
  assert.equal(g.rating,assess(i,g));
  if(rescue){
    assert.ok(g.rescued&&g.boostPaid&&g.rating<=3);
    return {rh:g.rating,dh:+(g.lives<=0)};
  }
  // Errors only changes settlement. A spare life can only diverge on death.
  const r=g.rating;
  p.settleBoost(g);p.finish(i,g.value,false,true,r);
  const offer=p.boostOffer(g);
  if(offer)assert.ok(p.applyOffer(g,offer));
  const r5=g.rating;
  assert.equal(r5,assess(i,g));
  assert.equal(g.boostPaid,r5>r);
  assert.ok(r5>=r&&r5-r<=2);
  const heart=g.lives<=0?play(i,s,k,size,true):{rh:r,dh:0};
  assert.ok(heart.rh>=r);
  return {s,r,n:g.earned,v:g.value,score:g.score,p:g.counters.pops,t:taps,
    x:g.emptyHits,b:g.bombHits,l:g.lostTargets,c:g.closingHits,d:+(g.lives<=0),
    one,three,five,lock,r5,...heart};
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
  for(let n=0;n<4;n++)run();
}
