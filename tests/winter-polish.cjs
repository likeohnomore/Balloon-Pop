'use strict';
const fs=require('node:fs'),path=require('node:path');
const test=require('node:test'),assert=require('node:assert/strict');
const {Round,Winter,Modes,levels,Progress}=new Function(
  ['levels','flow','round','winter','modes','progress'].map(f=>fs.readFileSync(path.join(__dirname,'../src',f+'.js'),'utf8')).join('\n')+
  '\nreturn BalloonPop;')();
const silent=()=>{};
const event=i=>new Winter.Session(silent,i);
const tap=(g,type,x=160)=>{
  g.balls=[g.ball(type,160,320)];
  g.input(x,320);
};
const day=20814+(6-Modes.challenge(20814).kind+7)%7;
for(const [mode,start] of Object.entries({
  regular:()=>new Round(0,silent),winter:()=>event(0),
  daily:()=>new Modes.Session(silent,{day}),endless:()=>Round.endless(silent)
})){
  test(mode+' · direct contact only for skulls, generous taps for targets',()=>{
    for(let i=90;i<=135;i++){
      const g=start(),lives=g.lives;
      const b=g.ball('bomb',165,315);g.balls=[b];
      g.input(b.x+b.r*i/100,b.y);
      assert.equal(g.lives,lives-Number(i<=100));
      assert.equal(g.bombHits,Number(i<=100));
    }
    const g=start();tap(g,'gold',190);assert.equal(g.counters.gold,1);
    const skull=g.ball('bomb',150,320),star=g.ball('gold',201,320);
    g.balls=[star,skull];g.input(186,320);
    assert.equal(g.bombHits,0);assert.equal(g.counters.gold,2);
  });
}
for(const [i,q] of Winter.chapters.entries()){
  test('winter '+(i+1)+' · save / restore a live round with its original rules',()=>{
    const g=event(i);g.resize(390,718);g.spawn();
    for(let t=0;t<117;t++)g.step(1/120);
    const type=q.ball;tap(g,type);
    if(type==='frozen')g.input(160,320);
    g.spawn();
    const s=JSON.parse(JSON.stringify(g.snapshot()));
    assert.ok(!s.winter);
    const saved=Winter.Session.restore(s,i,silent);
    assert.ok(saved instanceof Winter.Session);
    assert.deepEqual(saved.snapshot(),s);
    assert.equal(saved.winter,q);assert.equal(saved.config.duration,45);
    assert.equal(saved.scoreTask,i===10);
    assert.equal(saved.lives,g.lives);
    assert.equal(saved.wind,g.wind);
    if(i>0)assert.equal(Winter.Session.restore(s,i-1,silent),null);
    for(const override of [{time:100},{chapter:-1},{gathered:q.goal+1},{streak:1e6},{wave:1},{lives:0},{boost:'heart'},{balls:[{}]}])
      assert.equal(Winter.Session.restore({...s,...override},12,silent),null);
  });
}
test('winter · stars, hearts at the cap, lightning, misses, score and slow time',()=>{
  const stars=event(0);tap(stars,'normal');assert.equal(stars.labels.length,0);
  tap(stars,'gold');assert.deepEqual(stars.labels.map(l=>l.text),['+1']);
  const heart=event(3);heart.lives=5;tap(heart,'heart');
  assert.equal(heart.lives,5);assert.deepEqual(heart.labels.map(l=>l.text),['+1']);
  const chain=event(2);
  for(let n=0;n<3;n++)tap(chain,'bolt');
  assert.equal(chain.emptyCasts,3);assert.equal(chain.value,0);
  chain.balls=['bolt','normal','normal'].map((type,i)=>chain.ball(type,110+i*60,260));
  chain.input(110,260);
  assert.equal(chain.value,2);assert.equal(chain.emptyCasts,0);
  assert.deepEqual(chain.labels.map(l=>l.text),['+2']);
  const streak=event(5);tap(streak,'normal');tap(streak,'normal');streak.input(1,1);
  assert.equal(streak.actionCount,0);assert.equal(streak.value,2);
  tap(streak,'normal');assert.equal(streak.actionCount,1);assert.equal(streak.labels.at(-1).text,'+1');
  const ice=event(6);tap(ice,'normal');tap(ice,'ice');
  assert.equal(ice.value,0);tap(ice,'normal');assert.equal(ice.value,1);
  const fair=event(10);tap(fair,'gold');assert.equal(fair.value,50);assert.equal(fair.labels[0].text,'+50');
});
test('replays keep five stars and diamond without rating upgrade offers',()=>{
  const p=new Progress({sdk:{local:true},storage:{setItem(){},getItem(){return null},removeItem(){}}},silent);
  for(let i=0;i<levels.length;i++){
    const g=new Round(i,silent),q=new Round(i,silent);
    const v=levels[i].goals[4];
    p.finish(i,v,false,true,5);p.finish(i,v,true,true,5);g.startChallenge(p.count(i),false);
    assert.ok(g.normalGoal);assert.equal(g.initialStars,5);assert.equal(g.challenge,null);
    g.time=0;assert.equal(g.timeOffer,null);assert.equal(p.boostOffer(g),0);
    p.finish(i,0,false,true,0);assert.equal(p.count(i),5);assert.ok(p.data.trials[i].done);
    q.startChallenge(p.count(i));assert.equal(q.challenge.goal,levels[i].extra[1]);
  }
});

test('snowfall · both layers remain visible on short screens and freeze with reduced motion',()=>{
  const load=new Function('BalloonPop',fs.readFileSync(path.join(__dirname,'../src/winter-sky.js'),'utf8'));
  const api={Art:{circle:(c,x,y,r,color)=>c.dots.push([x,y,r,color])}};
  load(api);
  function paint(w,h,clock,drift=0){
    const c={dots:[],save(){},restore(){}};
    api.WinterSky.snow(c,{w,h,clock,winter:{drift}});
    return c.dots;
  }
  for(const [w,h] of [[320,454],[568,210],[390,742],[1366,668],[4096,2160]]){
    const dots=paint(w,h,0);
    const far=dots.filter(d=>d[3]==='#efffff'),near=dots.filter(d=>d[3]==='#fbffff');
    assert(near.length>=14&&far.length>=42);
    assert.equal(near.length+far.length,Math.min(190,Math.max(58,Math.round(78*Math.sqrt(w*h/(390*742))))));
    assert.notDeepEqual(dots,paint(w,h,1));
    assert.notDeepEqual(dots,paint(w,h,0,50));
  }
  api.Art.reduced=true;
  assert.deepEqual(paint(390,742,0),paint(390,742,9));
});
