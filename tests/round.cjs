// Run from the preview directory with node --test tests/round.cjs.
'use strict';
const fs=require('node:fs'),path=require('node:path'),test=require('node:test'),a=require('node:assert/strict');
const game=new Function(['levels','flow','round','winter','progress','modes'].map(n=>fs.readFileSync(path.join(__dirname,'../src',n+'.js'),'utf8')).join('\n')+'\nreturn BalloonPop;')();
const {Round,Progress,levels}=game;
const round=i=>new Round(i,()=>{},()=>.39);
const wallet=()=>new Progress({sdk:{local:true},storage:{getItem(){return null},setItem(){},removeItem(){}}},()=>{});
const value=(g,v)=>{const k=g.config.task;if(k==='score'||k==='survive')g.score=v;else g.counters[k]=v;if(k==='chain')g.combo=v;return g};
const saved=g=>Round.restore(JSON.parse(JSON.stringify(g.snapshot())),()=>true,()=>{},()=>true);
function hit(g,type){g.balls=[g.ball(type,160,320)];g.input(160,320)}
for(const [i,l] of levels.entries()){
  const survive=l.task==='survive';
  test(l.id+' · four milestones, finish and accuracy',()=>{
    const g=round(i);a.equal(g.config.goals.length,5);a.equal(g.target,l.goals[4]);g.time=6;
    for(let n=0;n<4;n++){
      value(g,l.goals[n]);a.equal(g.ended,false);a.equal(g.earned,n+1);
      const h=saved(g);a.equal(h.value,g.value);a.equal(h.target,g.target);
      h.time=0;a.equal(h.rating,n+1);
    }
    value(g,g.target);a.equal(g.ended,!survive);
    if(survive){a.equal(g.timeOffer,null);g.time=0}
    a.ok(g.finishOK);a.equal(g.rating,5);a.equal(g.timeOffer,null);
    const t=g.time;g.step(.4);a.equal(g.time,t);
    g.emptyHits=5;g.lostTargets=7;a.equal(g.rating,5);a.equal(wallet().boostOffer(g),0);
    g.bombHits=1;a.equal(g.rating,4);g.bombHits=4;a.equal(g.rating,3);
    const p=wallet();p.settleBoost(g);p.finish(i,g.value,false,true,g.rating);
    a.equal(p.boostOffer(g),5);a.ok(p.applyOffer(g,5));a.equal(p.count(i),5);a.equal(g.rating,5);
    a.equal(p.applyOffer(g,5),false);a.equal(g.timeOffer,null);a.equal(p.available('errors'),0);
  });
  test(l.id+' · overtime eligibility, spending and persistence',()=>{
    const g=value(round(i),l.goals[4]-1);g.time=0;
    if(survive){a.equal(g.timeOffer,null);return}
    a.equal(g.timeOffer.need,1);a.equal(g.timeOffer.stars,5);
    const h=saved(g),p=wallet();
    a.equal(h.timeOffer.need,1);a.ok(p.extendRound(h));a.equal(h.time,5);
    a.equal(p.available('time'),0);a.equal(h.elapsed,l.duration);a.equal(h.rating,4);
    a.equal(p.extendRound(h),false);a.equal(h.ended,false);
    const r=saved(h);a.equal(r.overtime,5);r.time=3;a.equal(r.elapsed,l.duration+2);
    value(r,r.target);a.equal(r.ended,true);a.equal(r.rating,5);
    p.settleBoost(r);p.settleBoost(r);a.equal(p.data.boosts.rounds,1);
    h.bombHits=9;h.time=0;a.equal(h.rating,4);a.equal(h.timeOffer,null);a.equal(p.boostOffer(h),0);
    g.bombHits=1;a.equal(g.timeOffer,null);
    g.bombHits=0;g.initialStars=5;a.equal(g.timeOffer,null);
    const f=round(i);f.time=0;a.equal(f.timeOffer,null);
    const k=round(i);k.startChallenge(5);value(k,l.goals[4]);a.equal(k.ended,false);k.time=0;a.equal(k.timeOffer,null);
  });
}
test('4.3 · first snowflake, skip, normal pops, renewal, end of effect',()=>{
 const g=round(17);a.equal(g.nextType(),'ice');hit(g,'normal');a.equal(g.value,0);a.ok(g.score>0);a.equal(g.mistakes,0);
 hit(g,'ice');a.equal(g.slow,3.5);a.equal(g.value,0);hit(g,'normal');a.equal(g.value,1);
 g.slow=.15;hit(g,'ice');a.equal(g.value,2);a.equal(g.slow,3.5);g.slow=0;hit(g,'gold');a.equal(g.value,2);
 g.balls=[g.ball('normal',160,-90)];g.step(1/120);a.equal(g.mistakes,0);
});
test('2.1 and 5.3 · gusts and calm',()=>{
 for(const i of [5,22]){const g=round(i);hit(g,'normal');a.equal(g.value,0);g.time=40;hit(g,'normal');a.equal(g.value,1);g.time=37;hit(g,'normal');a.equal(g.value,1)}
});
test('4.1 · only a popped shield counts',()=>{
 const g=round(15);hit(g,'frozen');a.equal(g.value,0);g.input(160,320);a.equal(g.value,1)
});
test('1.3 · only stars count',()=>{
 const g=round(2);hit(g,'normal');a.equal(g.value,0);a.equal(g.mistakes,1);hit(g,'gold');a.equal(g.value,1)
});
test('1.4 · best streak survives a miss, but the live streak starts over',()=>{
 const g=round(3);value(g,77);g.input(120,200);a.equal(g.combo,0);a.equal(g.value,77);g.time=0;a.equal(g.timeOffer,null)
});
test('one boost at most, protected rating, no resume after settlement',()=>{
 const p=wallet(),g=value(round(17),91);g.lives=0;g.bombHits=3;g.lastLoss='bomb';a.ok(p.revive(g));
 g.time=0;a.equal(g.timeOffer,null);a.equal(g.rating,3);p.settleBoost(g);a.equal(p.boostOffer(g),0);
 const h=value(round(17),91);h.time=0;a.ok(p.extendRound(h));h.lives=0;h.bombHits=3;
 a.equal(h.canRevive,false);a.equal(h.rating,4);a.equal(p.extendRound(h),false)
});
test('shop and refill · same timing and separate inventory for all three',()=>{
 const p=wallet();for(const kind of ['time','heart','errors']){a.equal(p.available(kind),1);a.ok(p.spendBoost(kind));a.equal(p.available(kind),0)}
 for(let i=0;i<5;i++){const g=round(i);g.time=0;p.settleBoost(g);p.settleBoost(g)}
 a.equal(p.data.boosts.rounds,5);a.equal(p.available('time'),1);p.grantDemo('pack');p.grantDemo('video','time');
 for(const k of ['heart','time','errors'])a.equal(p.available(k),k==='time'?7:6);
});

// Campaign fairness. Use real hit tests, then satisfy only the objective.
for(const [i,l] of levels.entries()){
  test(l.id+' · blank, escape, skull, replay and boost',()=>{
    const g=round(i),p=wallet();
    const ordinary=l.task==='gold'?'gold':'normal';
    hit(g,ordinary);
    g.balls=[g.ball(l.required[0]||ordinary,180,-110)];
    g.step(1/120);
    a.equal(g.lostTargets,l.required.length?1:0);
    a.equal(g.mistakes,0);
    a.equal(g.labels.some(x=>x.edge),false);
    g.balls=[];g.input(100,256);g.input(100,256);
    a.equal(g.emptyHits,2);a.equal(g.mistakes,0);
    a.equal(g.hitRun,0);a.equal(g.combo,0);
    const ok=saved(g);value(ok,ok.target);
    if(l.task==='survive')ok.time=0;
    p.settleBoost(ok);a.equal(ok.rating,5);a.equal(p.boostOffer(ok),0);
    hit(g,'bomb');
    a.deepEqual([g.lives,g.mistakes,g.wrongHits,g.bombHits],[2,1,0,1]);
    const b=saved(g);
    a.deepEqual([b.emptyHits,b.mistakes,b.lives],[2,1,2]);
    value(b,b.target);if(l.task==='survive')b.time=0;
    a.equal(b.rating,4);p.settleBoost(b);a.equal(p.boostOffer(b),5);
    a.ok(p.applyOffer(b,5));a.equal(b.lives,2);a.equal(b.mistakes,1);
    a.equal(b.rating,5);a.equal(b.bombHits,1);a.equal(b.ratingErrors,0);
  });
}
for(const i of [2,11])test(levels[i].id+' · a decoy tap is different from empty space',()=>{
  const g=round(i);
  g.input(45,180);hit(g,'normal');hit(g,'bomb');hit(g,'gold');
  const h=saved(g);
  a.deepEqual([h.mistakes,h.emptyHits,h.wrongHits,h.bombHits,h.lives,h.value],[2,1,1,1,2,1]);
  hit(h,'normal');a.equal(h.starLimit,4);hit(h,'normal');a.equal(h.starLimit,3);
  const tampered=h.snapshot();tampered.wrongHits=-1;
  a.equal(Round.restore(tampered,()=>true,()=>{}),null);
});
test('3.4 · 35 hits, miss, 80 new taps still earn five',()=>{
 const g=round(13);
 for(let i=0;i<35;i++)hit(g,'normal');
 a.equal(g.saluteAt,g.clock);a.equal(g.hitRun,35);
 g.input(34,184);a.equal(g.value,35);a.equal(g.combo,0);
 a.equal(g.mistakes,0);a.equal(g.saluteAt,-20);
 for(let i=1;i<=80;i++){
   hit(g,'normal');a.equal(g.hitRun,i);a.equal(g.combo,i);a.equal(g.value,Math.max(i,35));
   a.equal(g.ended,i===80);
 }
 a.equal(g.rating,5);
});
test('3.3 and 3.5 · two blank taps are harmless at full objective',()=>{
 for(const [i,n] of [[12,88],[14,12800]]){
   const g=round(i),p=wallet();g.input(80,230);g.input(70,245);g.lives=4;
   if(i===12){hit(g,'ice');for(let j=0;j<n;j++)hit(g,'normal')}
   else {g.score=n;a.equal(g.ended,false);g.time=0}
   p.settleBoost(g);
   a.equal(g.value,n);a.equal(g.ended,true);a.equal(g.emptyHits,2);
   a.deepEqual([g.mistakes,g.rating,p.boostOffer(g)],[0,5,0]);
 }
});
test('Pop labels match the active task, blasts do not multiply successful taps',()=>{
 for(const i of [0,1,12,13,14]){
   const g=round(i);g.balls=['bolt','normal','normal','bomb'].map((t,j)=>g.ball(t,50+80*j,320));
   g.input(50,320);
   a.equal(g.hitRun,1);a.equal(g.counters.pops,3);a.equal(g.mistakes,0);
   a.equal(g.labels.at(-1)?.text,i===12?undefined:i===13?'+1':i===1?'+3':'+'+g.score);
 }
 const g=round(12);hit(g,'ice');a.equal(g.labels.length,0);hit(g,'gold');a.equal(g.labels.at(-1).text,'+1');
});
test('Salutes are single, saved and cleared by a miss',()=>{
 const g=round(14);let at=-20;
 for(let n=1;n<=151;n++){
   g.time-=.3;hit(g,'normal');
   if(Round.salutes.includes(n))at=g.clock;
   a.equal(g.saluteAt,at);a.equal(g.hitRun,n);
 }
 const h=saved(g);a.equal(h.hitRun,151);a.equal(h.saluteAt,at);
 h.input(38,399);a.equal(h.hitRun,0);a.equal(h.saluteAt,-20);
});
test('Diamond streak and survival remain independent of the star cap',()=>{
 const g=round(2);g.startChallenge(5);
 hit(g,'gold');hit(g,'normal');a.equal(g.challenge.now,0);a.equal(g.challenge.best,1);
 for(let i=0;i<g.challenge.goal;i++)hit(g,'gold');
 a.equal(g.mastered,false);hit(g,'bomb');a.equal(g.lives,2);a.equal(g.challenge.now,0);
 g.time=0;a.equal(g.mastered,true);
});
test('The touch margin helps collect stars but never costs a star or a life',()=>{
  for(const i of [2,11]){
    const g=round(i);
    for(const type of ['normal','bomb','gold']){
      const b=g.ball(type,160,320);g.balls=[b];g.input(b.x+b.r*1.12,b.y);
      a.equal(g.mistakes,0);a.equal(g.lives,3);
    }
    a.equal(g.value,1);a.equal(g.emptyHits,2);
  }
});
