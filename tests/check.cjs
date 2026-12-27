// Запуск из Rev_12_05_09 командой node tests/check.cjs. Внешние пакеты не нужны.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const test=require('node:test');
const context=vm.createContext({setTimeout,clearTimeout,console,URLSearchParams});
for(const name of ['levels','lang','badges','workshop','flow','round','modes','winter','platform','progress','sprites']){
  const filename=path.resolve(__dirname,'..','src',name+'.js');
  vm.runInContext(fs.readFileSync(filename,'utf8'),context,{filename});
}
const {worlds,levels,stars,gate,language,Round,Platform,Progress,sprites}=vm.runInContext('BalloonPop',context);
function make(i=0){return new Round(i,()=>{},()=>.34);}
function platform(preview=false,store=new Map()){
  return Object.assign(new Platform(()=>{}),{preview,sdk:{local:true},storage:{
    getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)
  }});
}
const init=async p=>{const progress=new Progress(p,()=>{});await progress.init();return progress;};
const Winter=vm.runInContext('BalloonPop.Winter',context);
test('Winter gate is inclusive through Jan 14, with a separate playtest',()=>{
  const day=(month,date)=>Date.UTC(2026,month,date)/86400000;
  assert.equal(Winter.active(day(11,14)),false);
  assert.equal(Winter.active(day(11,15)),true);
  assert.equal(Winter.active(day(12,14)),true);
  assert.equal(Winter.active(day(12,15)),false);
  assert.equal(Winter.active(day(12,15),true),true);
});
test('Winter unlocks are ordered, persistent and independent from campaign and daily records',async()=>{
  const db=new Map(),p=await init(platform(false,db));
  p.store(1100,'.day.1');p.store({level:4},'.round');
  p.settings({material:8,effect:5});
  assert.equal(p.choice('effect'),0);
  assert.equal(p.finishWinter(1,8),false);
  assert.equal(p.finishWinter(0,8),false);
  assert.equal(p.finishWinter(0,7),false);
  assert.equal(p.data.winter[0],8);
  assert.equal(p.finishWinter(0,12),true);
  assert.equal(p.finishWinter(0,12),false);
  p.settings({material:8,effect:5});
  assert.equal(p.choice('effect'),5);assert.equal(p.choice('material'),0);
  assert.equal(p.finishWinter(1,8),true);
  assert.equal(p.finishWinter(2,22),true);
  p.settings({material:8});
  const saved=JSON.parse(db.get(p.key));delete saved.winter;db.set(p.key,JSON.stringify(saved));
  const reloaded=await init(platform(false,db));
  assert.equal(Winter.level(reloaded.data.winter),3);
  assert.equal(reloaded.choice('material'),8);assert.equal(reloaded.choice('effect'),5);
  assert.equal(reloaded.total,0);assert.equal(reloaded.data.bestRun,0);
  assert.equal(reloaded.load('.day.1'),1100);assert.equal(reloaded.load('.round').level,4);
  assert.equal(Winter.level((await init(platform(true,db))).data.winter),0);
});
test('Old winter records and new rewards coexist across versions and seasons',async()=>{
  const db=new Map(),initial=await init(platform(false,db));
  initial.store([12,8,22],'.winter26');
  const p=await init(platform(false,db));
  assert.equal(Winter.level(p.data.winter),3);
  for(let i=3;i<12;i++){
    assert.ok(p.finishWinter(i,Winter.chapters[i].goal));
    p.settings({material:9,effect:6});
    assert.equal(p.choice('effect'),i>=5?6:0);
    assert.equal(p.choice('material'),i>=8?9:0);
  }
  const older=p.load();older.winter=older.winter.slice(0,3);p.store(older);
  const reload=await init(platform(false,db));
  assert.equal(Winter.level(reload.data.winter),12);
  assert.equal(reload.choice('effect'),6);assert.equal(reload.choice('material'),9);
});
test('Winter ice needs two taps and only secondary lightning hits light the tree',()=>{
  const g=new Winter.Session(()=>{},1);
  g.spawn();g.pop(0);assert.equal(g.gathered,0);g.pop(0);assert.equal(g.gathered,1);
  const z=new Winter.Session(()=>{},2);
  z.balls=['normal','bolt','bomb','normal','normal'].map((type,i)=>z.ball(type,i*50+50,300));
  z.pop(0);assert.equal(z.gathered,0);
  z.pop(0);assert.equal(z.gathered,2);assert.equal(z.lives,3);
  z.step(1);assert.equal(z.campaign,false);assert.equal(z.won,false);
});
test('A winning cascade plays to the end and extra taps cannot lose the prize',()=>{
  const g=new Winter.Session(()=>{},2);
  g.gathered=21;
  g.balls=['bolt','normal'].map((type,i)=>g.ball(type,i*150+80,300));
  g.input(80,300);
  assert.ok(g.won&&!g.ended&&g.waves.length);
  g.balls.push(g.ball('bomb',190,300));g.input(190,300);
  assert.equal(g.lives,3);
  const time=g.time;
  for(let n=0;n<150;n++)g.step(1/120);
  assert.ok(g.ended&&g.won);assert.equal(g.time,time);
});
test('All winter stages can be completed using timed taps at desktop and mobile sizes',()=>{
  for(const [w,h] of [[320,440],[390,740],[675,640],[568,235]])for(let i=0;i<Winter.chapters.length;i++){
    const g=new Winter.Session(()=>{},i);
    g.random=()=>.38;g.resize(w,h);g.spawn();
    for(let n=0;n<5500&&!g.ended;n++){
      g.step(1/120);
      if(n%36===0){
        const live=g.balls.filter(b=>b.type!=='bomb'&&b.y<g.h-b.r&&b.y>b.r);
        const b=live.find(b=>b.type===g.winter.ball)||
          ([5,6,10].includes(i)?live[0]:i===8?live.find(b=>b.type==='gold'):null);
        if(b)g.input(b.x,b.y);
      }
    }
    assert.ok(g.won&&g.time>0&&g.lives>0,[w,h,i,g.gathered,g.time]);
    assert.equal(g.earned,0);
  }
});
test('Закрытые уровни всегда ведут к доступной цели, в том числе через несколько закрытых миров',async()=>{
  const p=await init(platform());
  for(let i=0;i<25;i++){
    const r=p.route(i);
    if(i===0)assert.equal(r,null);
    else {assert.equal(r.to,0);assert.equal(r.remaining,i>=5?12:0);}
  }
  for(let i=0;i<5;i++)p.finish(i,levels[i].goals[1]);
  assert.equal(p.route(24).remaining,2);assert.equal(p.route(24).to,0);
  p.finish(0,levels[0].goals[3]);
  assert.equal(p.route(5),null);assert.equal(p.route(24).to,5);
  p.finish(5,levels[5].goals[0]);assert.equal(p.route(9).to,6);
  const preview=await init(platform(true));assert.ok(levels.every((_,i)=>!preview.route(i)));
});
test('Пять миров, 25 уровней и 125 порогов',()=>{
  assert.equal(worlds.length,5);assert.equal(levels.length,25);
  assert.equal(new Set(levels.map(v=>v.task)).size,11);
  assert.equal(levels.reduce((n,l)=>n+l.duration,0),1200);
  levels.forEach(({world,slot,task,goals,duration},i)=>{
    assert.equal(world,Math.floor(i/5));assert.equal(slot,i%5);
    assert.equal(duration,slot===4?60:45);assert.equal(goals.length,5);
    for(const lang of ['ru','en'])assert.ok(language(lang).missions[task][1].includes('{n}'));
    goals.forEach((g,j)=>{
      assert.equal(stars(i,g-1),j);assert.equal(stars(i,g),j+1);
    });
  });
  assert.equal(language('ru-RU').lang,'ru');assert.equal(language('de').lang,'en');
  for(const rows of Object.values(sprites))assert.ok(rows.every(row=>/^[0123]{12}$/.test(row)));
});
test('Открытие мира ровно за 12 звёзд и сохранение лучшего результата',async()=>{
  const sdk=platform(),p=await init(sdk);
  assert.ok(p.open(0));assert.ok(!p.open(1));assert.equal(gate,12);
  for(let w=0;w<4;w++){
    const i=w*5;
    p.finish(i,levels[i].goals[4]);
    p.finish(i,levels[i].goals[3]);
    p.finish(i+1,levels[i+1].goals[4]);
    p.finish(i+2,levels[i+2].goals[0]);
    assert.equal(p.worldStars(w),11);
    assert.ok(!p.open(i+5));assert.ok(p.open(i+3));assert.ok(!p.open(i+4));
    p.finish(i+2,levels[i+2].goals[1]);
    assert.equal(p.worldStars(w),12);assert.ok(p.open(i+5));
    p.finish(i+2,0);assert.equal(p.worldStars(w),12);
  }
  p.settings({theme:'retro',muted:true});
  const restored=await init(sdk);
  assert.ok(restored.open(20));assert.ok(restored.data.muted);assert.equal(restored.total,48);
  assert.equal(restored.data.theme,'retro');assert.ok(!restored.open(25));
});
test('Пробный режим и старое сохранение не меняют результаты основной кампании',async()=>{
  const db=new Map(),old=JSON.stringify({tap:[5000],theme:'retro',muted:true});
  db.set('balloon-pop.v1.local',old);
  const p=await init(platform(true,db));
  assert.equal(p.data.mode,undefined);assert.ok(p.open(24));p.finish(0,5000);
  const normal=await init(platform(false,db));
  assert.equal(normal.total,0);assert.ok(!normal.open(24));assert.equal(normal.data.theme,'retro');
  assert.equal(db.get('balloon-pop.v1.local'),old);
});
test('Перенос лучших рекордов из Rev_02, без переноса старой попытки',async()=>{
  const db=new Map(),record=Array(25).fill(0),other=Array(25).fill(0);
  record[0]=2200;record[1]=20;other[1]=50;other[2]=8;
  const legacy=JSON.stringify({tap:record,cannon:other,mode:'cannon',theme:'retro',muted:true});
  db.set('balloon-pop.v2.local',legacy);
  db.set('balloon-pop.v2.local.round','{"time":32}');
  const p=await init(platform(false,db));
  assert.equal(p.worldStars(0),12);assert.ok(p.open(5));assert.equal(p.load('.round'),null);
  assert.equal(p.data.theme,'retro');assert.ok(p.data.muted);
  const keys=['backdrop','bestRun','boosts','effect','feats','material','modified','music','muted','sounds','tap','theme','trials','views','winter'];
  assert.deepEqual(Object.keys(p.data).sort(),keys);
  assert.deepEqual([...p.data.winter],Array(12).fill(0));
  assert.equal(db.get('balloon-pop.v2.local'),legacy);
  p.finish(1,21);assert.equal(p.records[1],50);
  p.settings({mode:'anything',theme:'modern'});
  assert.equal(p.load().mode,undefined);
  const remote=platform(false);
  let written;
  Object.assign(remote,{player:{},read:async()=>JSON.parse(legacy),write:async data=>{written=data;}});
  const q=await init(remote);await q.flush();clearTimeout(q.timer);
  assert.deepEqual(Object.keys(written).sort(),keys);
  assert.deepEqual([...written.winter],Array(12).fill(0));
  assert.equal(written.tap[1],50);
});
function put(g,type,x,y=320){
  const b={x,y,base:x,r:28,color:'#f80',phase:0,amp:0,vy:100,type,shell:type==='frozen'};
  g.balls.push(b);return b;
}
test('Цепочка двух волн, броня, замедление и бомба',()=>{
  const g=make(15),heard=[];
  g.sound=(...args)=>heard.push(args);
  g.resize(720,720);
  put(g,'pulse',100);put(g,'bomb',136);put(g,'ice',170);put(g,'frozen',220);
  put(g,'pulse',260);put(g,'gold',391);put(g,'neon',412);put(g,'normal',480);
  g.input(100,320);
  assert.equal(g.labels.length,1);assert.equal(g.labels[0].count,6);assert.equal(g.labels[0].text,'+665');
  assert.equal(g.waves.length,2);assert.equal(g.lives,3);
  assert.equal(g.balls.length,2);assert.equal(g.balls[0].type,'bomb');assert.equal(g.balls[1].type,'normal');
  assert.equal(g.combo,6);assert.ok(g.fever);assert.equal(g.score,30+40+75+120+250+150);
  assert.equal(g.counters.pops,6);assert.equal(g.counters.bonus,2);assert.equal(g.counters.frozen,1);
  assert.equal(g.counters.slowPop,4);assert.equal(g.counters.neon,1);
  assert.ok(heard.some(([type])=>type==='crack'));assert.ok(heard.some(([,n,t])=>n===6&&t>0));
  g.input(136,320);assert.equal(g.lives,2);assert.ok(!g.fever);
  for(let i=0;i<130;i++)g.step(1/120);
  assert.equal(g.waves.length+g.labels.length+g.particles.length,0);
});
test('Кураж начинается с пятого попадания, обрывается промахом или упущенным шаром',()=>{
  const g=make();g.spawnIn=9;
  for(let i=1;i<=6;i++){
    put(g,'normal',150);g.input(150,320);assert.equal(g.fever,i>=5);
  }
  assert.equal(g.score,200);g.input(230,300);assert.ok(!g.fever);
  g.combo=5;put(g,'bomb',200,-28);g.step(.05);assert.ok(g.fever);
  put(g,'gold',210,-28);g.step(.05);assert.ok(!g.fever);assert.equal(g.lives,3);
});
test('Ускорение полёта и появления за 9 секунд, совместимость со льдом',()=>{
  for(const time of [14,9,5])for(const ice of [true,false]){
    const g=make();g.time=time;g.slow=ice?2:0;g.spawnIn=1;g.nextPulse=50;
    const b=put(g,'normal',120);g.step(.1);
    assert.equal(g.finale,time<=9);
    assert.ok(Math.abs((320-b.y)-10*(time<=9?1.25:1)*(ice?.49:1))<.001);
    assert.ok(Math.abs(g.spawnIn-(time<=9?.855:.9))<.001);
    assert.equal(g.time,time-.1);
  }
});
test('У каждой молнии есть соседи. Одна из них всегда попадает в финальную волну',()=>{
  for(const i of [0,4,10,19,23,24]){
    const g=make(i);let count=0,last;
    const original=g.spawnPulse.bind(g);
    g.spawnPulse=()=>{
      original();count++;last=g.finale;
      const b=g.balls.at(-1),side=g.balls.at(-2);
      assert.equal(b.type,'pulse');assert.ok(Math.hypot(b.x-side.x,b.y-side.y)<g.radius);
    };
    while(!g.ended)g.step(1/60);
    assert.equal(count,g.config.duration===60?4:3);assert.ok(last);
  }
});
test('Броня, бонусы, замедление и лучшая серия',()=>{
  const g=make(15);
  g.spawn();const b=g.balls[0];b.type='frozen';b.shell=true;
  g.input(b.x,b.y);assert.equal(g.value,0);assert.equal(b.shell,false);
  g.input(b.x,b.y);assert.equal(g.value,1);
  for(const type of ['ice','gold','neon']){
    g.spawn();g.balls[0].type=type;g.pop(0);
  }
  assert.equal(g.counters.chain,4);assert.equal(g.counters.bonus,2);
  assert.equal(g.counters.slowPop,2);assert.equal(g.counters.neon,1);
  assert.equal(g.slow,3.5);
  g.input(0,0);assert.equal(g.combo,0);assert.equal(g.counters.chain,4);
});
test('Порывы ветра, укрытия и обязательное выживание в финалах',()=>{
  const g=make(5);
  g.spawn();g.pop(0);assert.equal(g.value,0);
  g.time-=4;g.spawn();g.pop(0);assert.equal(g.value,1);
  assert.equal(g.wind,1);g.time-=8;assert.equal(g.wind,-1);
  const city=make(10);assert.ok(city.hidden(13,640));assert.ok(!city.hidden(200,640));
  city.spawn();Object.assign(city.balls[0],{x:13,y:641});
  city.input(13,641);assert.equal(city.balls.length,1);
  for(const i of [4,9,14,19,24]){
    const final=make(i);final.score=6000;assert.equal(final.earned,5);
    for(let j=0;j<3;j++){final.spawn();final.balls[0].type='bomb';final.pop(0);}
    assert.ok(final.ended);assert.equal(final.earned,0);
    const time=final.time;final.step(.3);assert.equal(final.time,time);
  }
});
test('Восстановление попытки не дублирует волну или её награды',()=>{
  const g=make(23);g.spawn();g.step(.12);g.counters.frozen=5;g.combo=5;
  put(g,'pulse',100);g.input(100,320);g.time=8;
  const state=JSON.parse(JSON.stringify(g.snapshot()));
  const r=Round.restore(state,i=>i===23,()=>{});
  assert.equal(r.time,g.time);assert.equal(r.value,5);assert.ok(r.fever&&r.finale);
  assert.equal(r.score,g.score);assert.equal(r.waves.length,0);assert.equal(r.nextPulse,g.nextPulse);
  for(const key of ['mode','shots','gunX','held','axis','cooldown'])assert.ok(!(key in state));
  r.resize(844,310);assert.equal(r.balls[0].y,g.balls[0].y);
  assert.equal(Round.restore(state,()=>false,()=>{}),null);
  assert.equal(Round.restore({...state,balls:[null]},()=>true,()=>{}),null);
});
test('Синхронизация лучших результатов и защита от ошибок чтения',async()=>{
  let written=null, failure=false;
  const p=new Progress({
    sdk:{},user:'g',player:{},storage:{
      getItem:()=>JSON.stringify({tap:[500,15]}),setItem:()=>{},removeItem:()=>{}
    },
    read:async()=>{if(failure) throw new Error('test');return {tap:[100,40]};},
    write:async data=>{written=data;}
  },()=>{});
  await p.init();await p.flush();
  assert.equal(written.tap[0],500);assert.equal(written.tap[1],40);
  clearTimeout(p.timer);
  written=null;failure=true;p.haveCloud=false;p.dirty=true;p.lastWrite=0;
  await p.flush();clearTimeout(p.timer);
  assert.equal(written,null);assert.equal(p.dirty,true);
});
test('Сигналы SDK и завершение рекламы при ошибке',async()=>{
  const events=[];
  const p=new Platform((key,on)=>events.push(key+on));
  p.sdk={
    features:{
      LoadingAPI:{ready:()=>events.push('ready')},
      GameplayAPI:{start:()=>events.push('start'),stop:()=>events.push('stop')}
    },
    adv:{showFullscreenAdv({callbacks}){callbacks.onOpen(); callbacks.onError(); callbacks.onClose(false);}}
  };
  p.ready();p.ready();p.gameplay(true);p.gameplay(true);p.gameplay(false);p.gameplay(false);
  await p.interstitial();
  assert.deepEqual(events,['ready','start','stop','adtrue','adfalse']);
});
// Автоматическая игра используется только при проверке. Тесты не входят в сборку.
function simulate(level,seed,wide){
 const g=new Round(level,()=>{},()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296));
 g.resize(...(wide?[1366,668]:[390,750]));g.spawn();
 for(let i=0;i<7300&&!g.ended;i++){
  if(i%18===0){
   const b=g.balls.find(b=>(!g.precision||b.type==='gold')&&b.type!=='bomb'&&b.y>0&&b.y<620&&!g.hidden(b.x,b.y));
   if(b)g.input(b.x,b.y);
  }
  g.step(1/120);
 }
 return g.value;
}

test('Пять звёзд достижимы во всех 50 сочетаниях уровня и формы экрана',()=>{
  for(let i=0;i<25;i++)for(const wide of [false,true]){
    let best=0;
    for(let seed=588;seed<600&&best<levels[i].goals[4];seed++) {
      best=Math.max(best,simulate(i,seed,wide));
    }
    assert.equal(stars(i,best),5,levels[i].id+' '+wide+' best '+best);
  }
});

const {Flow}=vm.runInContext('BalloonPop',context);
function endless(wave=1,best=0){return Round.endless(()=>{},best,()=>.46,wave);}
function advance(g,t){
  for(let i=0;i<Math.round(120*t)&&!g.ended;i++)g.step(1/120);
}

test('В начале гарантирован обгон, в наборе скоростей ровно 20/45/25/10 процентов',()=>{
  const g=make();
  g.spawn();const first=g.balls[0];
  advance(g,.5);const second=g.balls[1];
  assert.ok(first.y<second.y);assert.ok(first.vy<second.vy);
  assert.ok(720/first.vy>=6&&720/first.vy<=7);
  assert.ok(720/second.vy>=2.5&&720/second.vy<=3);
  advance(g,2);assert.ok(second.y<first.y);
  const hist=[0,0,0,0];
  const sample=make();
  for(let n=0;n<20;n++)hist[Flow.nextBand(sample)]++;
  assert.deepEqual(hist,[4,9,5,2]);
  assert.equal(Flow.tracks.length,5);
});
test('Волны по 30 секунд. Смена мира без сброса серии, очков, шаров и жизней',()=>{
  const g=endless(3);g.time=.25;g.spawnIn=8;g.nextPulse=31;g.nextGroup=31;
  g.score=750;g.combo=8;g.lives=2;g.misses=4;
  const b=g.ball('neon',130,522);g.balls.push(b);
  advance(g,.25);
  assert.equal(g.wave,4);assert.equal(g.config.world,1);assert.equal(g.time,30);
  assert.equal(g.score,750);assert.equal(g.combo,8);assert.equal(g.lives,2);assert.equal(g.misses,4);
  assert.equal(g.balls[0],b);assert.ok(b.y<522);
  for(let n=1;n<80;n++)assert.equal(Flow.waveConfig(n).world,Math.floor((n-1)/3)%5);
  assert.equal(Flow.waveConfig(150).speed,Flow.waveConfig(2000).speed);
  assert.equal(Flow.waveConfig(150).gap,Flow.waveConfig(2000).gap);
});
test('Только пропуск обычного шара заполняет штраф. Без действий игра заканчивается',()=>{
  const g=endless();g.spawnIn=20;
  for(const type of ['gold','ice','neon','bomb','frozen','pulse']){
    put(g,type,120,-32);g.step(.01);
  }
  assert.equal(g.misses,0);assert.equal(g.lives,3);
  for(let i=1;i<=5;i++){
    put(g,'normal',120,-32);g.step(.01);
    assert.equal(g.misses,i%5);assert.equal(g.lives,i===5?2:3);
  }
  const b=put(g,'bomb',150);g.input(b.x,b.y);
  assert.equal(g.lives,1);
  const idle=endless();advance(idle,100);assert.ok(idle.ended);assert.equal(idle.lives,0);
});
test('Шесть особых волн по 12 секунд и новый цикл. На фестивале нет бомб',()=>{
  Flow.events.forEach((key,i)=>{
    const g=endless((i+1)*5);
    assert.equal(g.special,key);
    const count={};let windy=false;
    const spawn=g.spawn.bind(g);g.spawn=()=>{spawn();const b=g.balls.at(-1);count[b.type]=(count[b.type]||0)+1;};
    let bolts=0;const zap=g.spawnPulse.bind(g);g.spawnPulse=()=>{bolts++;zap();};
    for(let n=0;n<12*60-1;n++){
      g.step(1/60);
      windy||=g.wind!==0;
      if(key==='festival')assert.ok(g.balls.every(b=>b.type!=='bomb'));
      g.balls=[];
    }
    assert.equal(g.special,key);
    if(key==='goldRush')assert.ok(count.gold>count.normal);
    if(key==='glacier')assert.ok(count.frozen>count.normal&&count.ice);
    if(key==='minefield')assert.ok(count.bomb>7);
    if(key==='hurricane')assert.ok(windy);
    if(key==='storm')assert.ok(bolts>=4);
    if(key==='festival')assert.ok(!count.bomb&&count.normal>10);
    g.step(.05);assert.equal(g.special,'');
  });
  assert.equal(endless(35).special,'goldRush');
  const g=endless(29);put(g,'bomb',120);g.beginWave(30);assert.equal(g.balls[0].type,'gold');
});
test('Рекорд в ходе игры отмечается один раз. Восстановление не теряет длинную попытку',()=>{
  const g=endless(20,80000);const sounds=[];
  g.score=80000;g.counters.pops=950;g.misses=3;g.sound=t=>sounds.push(t);
  for(let i=0;i<3;i++){g.balls.push(g.ball('normal',140,240));g.input(140,240);}
  assert.ok(g.newBest);assert.equal(sounds.filter(x=>x==='record').length,1);
  g.spawn();advance(g,.1);
  const state=JSON.parse(JSON.stringify(g.snapshot()));
  const r=Round.restore(state,()=>false,()=>{});
  assert.equal(r.wave,20);assert.equal(r.special,'storm');assert.equal(r.misses,3);
  assert.equal(r.counters.pops,953);assert.equal(r.score,g.score);assert.equal(r.recordTarget,80000);
  for(const key of ['wave','score','misses','recordTarget'])assert.equal(Round.restore({...state,[key]:-2},()=>true,()=>{}),null);
});
test('Перенос Rev_03, музыка и автономный рекорд не меняют звёзды',async()=>{
  const data=new Map(),old=JSON.stringify({tap:[2150,20],theme:'retro',muted:true});
  data.set('balloon-pop.v3.local',old);
  const p=await init(platform(false,data));assert.equal(p.total,6);
  p.settings({music:false});p.rememberRun(163090);p.rememberRun(250);
  const q=await init(platform(false,data));
  assert.equal(q.data.music,false);assert.equal(q.data.bestRun,163090);assert.equal(q.total,6);
  assert.equal(data.get('balloon-pop.v3.local'),old);
  const demo=await init(platform(true,data));assert.equal(demo.data.bestRun,0);
});

test('Вихрь собирает цели, молния запускает фейерверк, бомба остаётся',()=>{
  const g=make();g.spawnIn=9;g.w=800;
  for(const [type,x] of [['vortex',300],['pulse',380],['rocket',470],['normal',600],['bomb',310]])
    g.balls.push(g.ball(type,x,320));
  g.input(300,320);
  assert.equal(g.balls.length,4);
  assert.ok(!g.balls.at(-1).pull);
  for(let i=0;i<24;i++)g.step(1/60);
  const r=Round.restore(JSON.parse(JSON.stringify(g.snapshot())),()=>true,()=>{});
  assert.ok(r.balls[2].x<470);
  r.pop(0);
  assert.equal(r.bestBurst,3);assert.equal(r.counters.pops,4);
  assert.equal(r.balls[0].type,'bomb');assert.equal(r.lives,3);
});
test('Радуга выбирает ближайший цвет и не затрагивает скрытые цели',()=>{
  const g=make();put(g,'rainbow',100);put(g,'normal',110);put(g,'normal',380);
  put(g,'normal',130).color='blue';put(g,'normal',90,800);g.pop(0);
  assert.equal(g.bestBurst,3);assert.equal(g.balls.length,2);
});
test('Пересечение фейерверков не дублирует награду',()=>{
  const g=make();for(let i=0;i<6;i++)put(g,'rocket',100+i*35);
  g.pop(0);assert.equal(g.bestBurst,6);assert.equal(g.score,600);assert.equal(g.balls.length,0);
});
test('Фестиваль на 50 и 100, множитель ограничен',()=>{
  const g=make();
  for(let i=1;i<=100;i++){
    put(g,'normal',100);g.pop(0);
    if(i===50||i===100){assert.equal(g.festival,3);g.festival=0;}
  }
  assert.equal(g.stage,6);assert.equal(g.score,4900);
});

test('Переход с Rev_04 сохраняет рекорд и тему, оставляя прежнее сохранение',async()=>{
  const data=new Map(),old=JSON.stringify({theme:'retro',bestRun:25000,tap:[1900]});
  data.set('balloon-pop.v4.local',old);
  const p=await init(platform(false,data));
  assert.equal(p.data.theme,'retro');assert.equal(p.data.bestRun,25000);
  assert.equal(p.records[0],1900);assert.equal(data.get('balloon-pop.v4.local'),old);
});

test('Открытая часть над крышей и сбоку доступна, сама стена не кликабельна',()=>{
  const g=make(14);
  put(g,'normal',40,580);put(g,'normal',330,640);put(g,'normal',35,660);
  g.input(40,580);assert.equal(g.counters.pops,0);
  g.input(40,560);g.input(315,640);
  assert.equal(g.counters.pops,2);assert.equal(g.balls.length,1);
});
test('Разряд проходит через видимые цели и обезвреживает бомбу без потери жизни',()=>{
  const g=make(10);
  put(g,'bolt',200);put(g,'bomb',210);put(g,'frozen',290);
  put(g,'heart',40,580);put(g,'normal',35,660);put(g,'normal',250,820);
  g.input(200,320);
  assert.equal(g.lives,4);assert.equal(g.bestBurst,3);assert.equal(g.balls.length,2);
  assert.equal(g.waves.length,3);assert.equal(g.waves[0].links[0].x,210);
  assert.ok(g.waves[2].delay>g.waves[1].delay);
  g.input(290,320);assert.equal(g.combo,3);
});
test('Пять жизней сохраняются при перезагрузке, шестая не добавляется',()=>{
  const g=make();
  for(let i=0;i<3;i++){put(g,'heart',100);g.pop(0);}
  assert.equal(g.lives,5);
  assert.equal(Round.restore(g.snapshot(),()=>true,()=>{}).lives,5);
});
test('Бонусы появляются в первом раунде по одному разу',()=>{
  const g=make();let hearts=0,bolts=0;
  const ball=g.ball.bind(g);
  g.ball=(type,x,y)=>{if(type==='heart')hearts++;if(type==='bolt')bolts++;return ball(type,x,y);};
  while(!g.ended)g.step(1/60);
  assert.equal(hearts,1);assert.equal(bolts,1);
});

const Workshop=vm.runInContext('BalloonPop.Workshop',context);
test('Rev_05 → Rev_06: звёзды открывают достижения, сохраняя исходные данные',async()=>{
  const db=new Map(),old=JSON.stringify({tap:[2150],theme:'retro',bestRun:9000});
  db.set('balloon-pop.v5.local',old);
  const p=await init(platform(false,db));
  assert.equal(p.total,5);assert.equal(p.data.theme,'retro');assert.equal(p.data.bestRun,9000);
  assert.equal(Workshop.items(p,0).filter(i=>i.open).length,1);
  p.settings({material:2});assert.equal(p.choice('material'),0);
  p.settings({material:1});assert.equal((await init(platform(false,db))).choice('material'),1);
  assert.equal(db.get('balloon-pop.v5.local'),old);
  assert.equal((await init(platform(true,db))).total,0);
});
test('Повторный результат не удваивает звёзды',async()=>{
  const p=await init(platform());
  levels.forEach((l,i)=>p.finish(i,l.goals[4]));
  p.finish(0,2500);assert.equal(p.total,125);
  assert.equal(Workshop.items(p,0).filter(i=>i.open).length,31);
  const g=make();g.score=2200;g.bestBolt=20;g.counters.chain=100;g.counters.gold=10;g.bestBurst=16;
  p.collect(g);p.collect(endless(20));p.collect(make());
  for(const lang of [0,1]){
    const all=Workshop.items(p,lang);
    assert.equal(all.length,45);assert.ok(all.every(i=>i.open&&i.name&&i.hint));
  }
});
test('Возвращённая сердцем жизнь не скрывает попадание в бомбу',async()=>{
  const p=await init(platform()),g=make();
  put(g,'bomb',100);g.pop(0);put(g,'heart',100);g.pop(0);
  g.score=1500;p.collect(g);assert.equal(p.data.feats.clean,0);
});
test('Синхронизация объединяет достижения по лучшим результатам',async()=>{
  const db=new Map();
  db.set('balloon-pop.v6.local',JSON.stringify({feats:{burst:14,streak:8}}));
  const remote=platform(false,db);
  Object.assign(remote,{player:{},read:async()=>({feats:{burst:6,streak:38}}),write:async()=>{}});
  const p=await init(remote);clearTimeout(p.timer);
  assert.equal(p.data.feats.burst,14);assert.equal(p.data.feats.streak,38);
});

test('Rev_06: старые наклейки сняты, достижения и лучшие результаты остаются',async()=>{
  const db=new Map(),old=JSON.stringify({skin:4,tap:[2150],feats:{burst:14,streak:35}});
  db.set('balloon-pop.v6.local',old);
  const p=await init(platform(false,db));
  assert.equal(Workshop.count(p),5);assert.equal(p.choice('material'),0);
  assert.equal(Workshop.stage(p,0),1);assert.equal(Workshop.stage(p,1),0);
  p.settings({material:2,effect:2,world:0,view:0});
  p.settings({material:7,effect:9,world:0,view:5});
  const restored=await init(platform(false,db));
  assert.equal(restored.choice('material'),2);assert.equal(restored.choice('effect'),2);
  assert.equal(Workshop.stage(restored,0),0);
  restored.settings({world:0,view:-1});assert.equal(Workshop.stage(restored,0),1);
  assert.equal(db.get('balloon-pop.v6.local'),old);
});
test('Во всех мирах пять ступеней, выбор пейзажей независим',async()=>{
  const p=await init(platform());
  for(let w=0;w<5;w++){
    for(let i=0;i<5;i++){
      p.finish(w*5+i,levels[w*5+i].goals[4]);assert.equal(Workshop.stage(p,w),i+1);
    }
    p.settings({world:w,view:w});
  }
  for(let w=0;w<5;w++)assert.equal(Workshop.stage(p,w),w);
  for(const key of ['material','effect'])
    Workshop.costs[key].forEach((_,i)=>assert.ok(Workshop.allowed(p,key,i)));
});

test('Промах не даёт Снайпера, молния учитывает безопасные цели',async()=>{
  const p=await init(platform()),g=make();
  g.input(200,100);put(g,'bolt',100);
  for(let i=0;i<20;i++)put(g,'normal',150+i*9);
  put(g,'bomb',110);g.pop(0);p.collect(g);
  assert.equal(p.data.feats.precise,0);assert.equal(p.data.feats.lightning,20);
});

const Modes=vm.runInContext('BalloonPop.Modes',context);
const monday=Modes.today(new Date(2026,11,21));
test('Местная дата переключает правила в полночь, семь дней дают семь вариантов',()=>{
  assert.equal(Modes.today(new Date(2026,11,20,23,59)),monday-1);
  for(let i=0;i<7;i++)assert.equal(Modes.challenge(monday+i).kind,i);
  assert.equal(Modes.challenge(monday+7).kind,0);
});
function replay(day,active){
  const g=new Modes.Session(()=>{},{day}),log=[];
  const emit=g.spawn.bind(g);
  g.spawn=()=>{
    emit();const b=g.balls.at(-1);
    log.push([b.type,b.color,b.base,b.vy,b.r,b.phase]);
  };
  g.spawn();
  for(let t=0;t<5410&&!g.ended;t++){
    g.step(1/120);
    if(active&&!g.ended){
      for(let j=g.balls.length-1;j>=0;j--){
        const b=g.balls[j];
        if(b&&b.type!=='bomb'&&b.y<600)g.pop(j);
      }
    }
  }
  assert.ok(g.ended);
  return {log,g};
}
test('Действия игрока не меняют расклад. Все семь целей достижимы',()=>{
  for(let i=0;i<7;i++){
    const {g,log}=replay(monday+i,true);
    assert.deepEqual(log,replay(monday+i,false).log);
    assert.ok(g.score>=g.daily.goal,'day '+i+' score '+g.score);
    assert.equal(g.earned,0);
    if(i===0)assert.ok(log.every(([type])=>type==='gold'||type==='bomb'));
    if(i===2)assert.ok(log.filter(([type])=>type==='bolt').length>=8);
    if(i===5)assert.ok(!log.some(([type])=>type==='bomb'));
    if(i===6)assert.equal(g.lives,1);
  }
  assert.notDeepEqual(replay(monday,false).log,replay(monday+7,false).log);
});
test('Воскресная бомба завершает попытку, при повторе снова есть жизнь',()=>{
  const g=new Modes.Session(()=>{},{day:monday+6});
  put(g,'bomb',100);g.pop(0);assert.ok(g.ended);
  assert.equal(new Modes.Session(()=>{},{day:monday+6}).lives,1);
});
test('Zen не заканчивается, не начисляет очков и не создаёт опасных целей',()=>{
  const counts=[];
  for(let speed=0;speed<3;speed++){
    let notes=0;
    const g=new Modes.Session(type=>{assert.equal(type,'zen');notes++;},{world:2,speed});
    for(let i=0;i<7200;i++){
      g.step(1/30);
      if(i%90===0&&g.balls.length)g.pop(0);
      assert.ok(g.balls.every(b=>b.type==='normal'));
    }
    assert.ok(notes>50);assert.equal(g.lives,3);assert.equal(g.score,0);
    assert.ok(!g.ended&&!g.fever&&!g.finale);assert.equal(g.labels.length,0);
    assert.equal(g.towers.length,0);counts.push(g.spawned);
  }
  assert.ok(counts[0]<counts[1]&&counts[1]<counts[2]);
});

test('Упругость следует движению, не меняя координаты и зону попадания',()=>{
  const {Flow}=vm.runInContext('BalloonPop',context);
  const g=make(),b=g.ball('normal',200,300);
  const before=JSON.stringify(b);
  for(let i=0;i<60;i++)Flow.flex(b,2,-3,1/120,0);
  const p=Flow.pose(b);
  assert.ok(p.lean.value>0&&p.stretch.value>0&&p.links[5].value<0);
  for(let i=0;i<90;i++)Flow.flex(b,-2,-1,1/120,1);
  assert.ok(p.lean.value<0&&p.links[5].value>0);
  assert.equal(JSON.stringify(b),before);
});
test('Хлопок сразу убирает цель, не закрывает соседнюю и не попадает в сохранение',()=>{
  const g=make();put(g,'normal',200);put(g,'gold',200);g.input(200,320);
  assert.equal(g.balls.length,1);assert.equal(g.score,50);
  assert.equal(g.bursts.length,1);assert.equal(g.particles.length,5);
  assert.equal(g.snapshot().bursts,undefined);
  g.input(200,320);assert.equal(g.score,70);
  g.resize(800,720);assert.equal(g.bursts[0].b.x,400);
  advance(g,.7);assert.equal(g.bursts.length+g.particles.length,0);
});
test('Молния откладывает итог цепи до последнего удара',()=>{
  const g=make();put(g,'bolt',100);
  for(let i=0;i<10;i++)put(g,'normal',120+i*20);
  g.pop(0);assert.equal(g.counters.pops,11);
  assert.ok(g.labels[0].delay>g.waves.at(-1).delay);
  advance(g,2);assert.equal(g.bursts.length+g.labels.length+g.waves.length,0);
});

test('Сердце летит в HUD только при фактической прибавке жизни',()=>{
  const g=make();g.lives=4;
  for(let i=0;i<2;i++){put(g,'heart',100);g.pop(0);}
  assert.equal(g.lives,5);
  assert.equal(g.bursts[0].gained,true);assert.equal(g.bursts[1].gained,false);
  assert.equal(g.snapshot().bursts,undefined);
});
test('Три ракеты сохраняют цели до прилёта, повторный тап не сбивает серию',()=>{
  const g=make();put(g,'rocket',50);
  for(let i=1;i<=4;i++)put(g,'normal',50+i*70);
  g.pop(0);assert.equal(g.waves[0].links.length,3);assert.equal(g.combo,4);
  assert.equal(g.bursts.filter(p=>p.age<0).length,3);
  g.input(120,320);assert.equal(g.combo,4);
  advance(g,1);assert.equal(g.waves.length+g.bursts.length,0);
});
test('Вспышка бомбы появляется при нажатии, но не при разряде молнии',()=>{
  const g=make();put(g,'bolt',100);put(g,'bomb',200);g.pop(0);
  assert.equal(g.bursts.length,1);assert.equal(g.lives,3);
  put(g,'bomb',200);g.pop(0);assert.equal(g.lives,2);
  assert.equal(g.bursts.at(-1).b.type,'bomb');
});

test('Семь ступеней до 150, фестиваль только на 50 и 100, очки ограничены ×5',()=>{
  const g=make(),heard=[];
  g.sound=(type,stage)=>{if(type==='milestone')heard.push(stage);};
  for(let n=1;n<=151;n++){
    put(g,'normal',100);g.pop(0);
    assert.equal(g.stage,[5,10,20,35,50,100,150].filter(x=>x<=n).length);
    assert.equal(g.festival,n===50||n===100?3:0);g.festival=0;
  }
  assert.deepEqual(heard,[1,2,3,4,5,6,7]);assert.equal(g.score,7450);
  g.input(200,20);assert.equal(g.stage,0);
});
test('Разряд через два порога даёт один акцент после последнего удара',()=>{
  const g=make(),heard=[];g.combo=4;
  g.sound=(...args)=>{if(args[0]==='milestone')heard.push(args);};
  put(g,'bolt',100);
  for(let i=0;i<8;i++)put(g,'normal',145+i*20);
  g.pop(0);assert.equal(g.combo,13);assert.equal(heard.length,1);
  assert.equal(heard[0][1],2);assert.equal(heard[0][2],g.waves.at(-1).delay);
  assert.equal(g.stageAt,g.clock+heard[0][2]);
});
test('Сверхновая сохраняется на следующей волне и после восстановления',()=>{
  const g=endless(1);g.combo=149;g.time=.05;g.nextPulse=31;g.nextGroup=31;
  put(g,'normal',130);g.pop(0);advance(g,.1);
  const r=Round.restore(JSON.parse(JSON.stringify(g.snapshot())),()=>true,()=>{});
  assert.equal(r.wave,2);assert.equal(r.stage,7);assert.equal(r.stageAt,g.stageAt);
  assert.ok(r.clock>r.stageAt);assert.equal(r.festival,0);
});

test('Стиль Modern сохраняется независимо от Retro',async()=>{
  const db=new Map(), p=await init(platform(false,db));
  assert.equal(p.data.backdrop,0);
  for(const backdrop of [1,2,0]){
    p.settings({backdrop});p.settings({theme:'retro'});p.settings({backdrop:3});
    const restored=await init(platform(false,db));
    restored.settings({theme:'modern'});
    assert.equal(restored.data.backdrop,backdrop);
  }
});

test('Пейзажи Modern плавно меняются и приглушаются в раунде',()=>{
  const game={Art:{circle:()=>record()}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/ambient.js'),'utf8'),{BalloonPop:game});
  let samples;
  const record=()=>samples.push(ctx.globalAlpha);
  const ctx={save(){},restore(){},translate(){},scale(){},beginPath(){},moveTo(){},lineTo(){},
    stroke:record,fillRect:record,createRadialGradient:()=>({addColorStop(){}})};
  for(const wide of [true,false])for(let style=0;style<3;style++)for(let world=0;world<5;world++){
    const w=wide?800:400,h=wide?400:800;
    const illustrated={wide,style,width:w,height:h,left:0,top:0};
    function frame(clock,menu){
      samples=[];
      game.ambient(ctx,{illustrated,world,clock,menu,w,h});
      return samples;
    }
    const a=frame(1,true),b=frame(1,false);
    assert.ok(a.length&&a.length<=24);
    assert.notDeepEqual(a,frame(3,true));
    assert.deepEqual(a,frame(1,true));
    assert.ok(a.every((v,i)=>v>=0&&v<=1&&b[i]<=v*.5));
  }
});

test('Параллакс симметричен по краям, ближний план движется сильнее',()=>{
  const game={Art:{circle(){}}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/depth.js'),'utf8'),{BalloonPop:game});
  let stack=0,x;
  const ctx=new Proxy({save(){stack++},restore(){stack--},translate(v){if(stack===1)x.push(v)}},
    {get:(obj,key)=>obj[key]??(()=>{})});
  for(let world=0;world<5;world++)for(let style=0;style<3;style++){
    const frame=(clock,menu)=>{
      x=[];
      game.depth(ctx,{clock,menu,w:480,h:800,world,illustrated:{style}});
      assert.equal(stack,0);
      assert.equal(x.length,4);
      return x;
    };
    const start=frame(0,true);
    for(const menu of [true,false]){
      const delta=frame(Math.PI/.64,menu).map((v,i)=>v-start[i]);
      assert.ok(delta[0]>0&&delta[0]<delta[1]);
      assert.ok(Math.abs(delta[0]-delta[2])<1e-6);
      assert.equal(delta[1],menu?8:3);
      assert.equal(delta[1],delta[3]);
    }
  }
});

test('GitHub Pages запускает игру без SDK и отделяет тестовый прогресс',async()=>{
  for(const preview of [true,false]){
    const scope={BalloonPop:{},location:{hostname:'likeohnomore.github.io',pathname:'/Balloon-Pop/rev-11-04/',
      protocol:'https:',search:preview?'?preview=1':''},window:{},navigator:{language:'ru'},URLSearchParams,
      document:{documentElement:{hasAttribute:()=>false}}};
    vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/platform.js'),'utf8'),scope);
    const p=new scope.BalloonPop.Platform(()=>{});
    await p.init();
    assert.equal(p.sdk.local,true);
    assert.equal(p.preview,preview);
    assert.equal(new Progress(p,()=>{}).key.includes('.preview.'),preview);
  }
});

test('У каждого достижения есть значок с тем же номером в обеих локализациях',async()=>{
  const p=await init(platform()), shop=vm.runInContext('BalloonPop.Workshop',context);
  for(const lang of [0,1]){
    const items=shop.items(p,lang);
    const badges=vm.runInContext('BalloonPop.Badges',context);
    assert.equal(items.length,badges.count);
    assert.equal(new Set(items.map(item=>badges.svg(item.id))).size,45);
    assert.equal(new Set(items.map(item=>badges.pixelSource(item.id))).size,45);
    for(const item of items){
      assert.ok(item.name);
      assert.match(badges.mark(item.id,false),/<svg /);
      assert.ok(badges.mark(item.id,true).includes('data-pixel="'+item.id+'"'));
    }
    for(const id of [0,46,-1,1.5])assert.throws(()=>badges.svg(id),/Badge id/);
  }
});

function menuEffects(reduced=false){
  const game={};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/menu-motion.js'),'utf8'),{BalloonPop:game});
  const actions=[];
  const layer={width:1,style:{},hidden:true,getContext:()=>({drawImage(){}}),
    animate(){const a={cancel(){this.cancelled=true}};actions.push(a);return a;}};
  const motion=new game.MenuMotion(layer,reduced);
  const layout=key=>motion.beforeLayout({width:320,height:640},key);
  return {motion,layer,actions,layout};
}
test('Быстрый выбор мира и запуск игры освобождают слой перехода',()=>{
  const {motion,layer,actions,layout}=menuEffects();
  layout('0-0');layout('0-0');assert.equal(actions.length,0);
  layout('1-0');const stale=actions[0].onfinish;
  layout('2-0');stale();
  assert.ok(actions[0].cancelled);assert.equal(layer.hidden,false);
  assert.equal(motion.fade,actions[1]);
  layout(null);assert.ok(actions[1].cancelled&&layer.hidden);
  assert.equal(layer.width,1);assert.equal(layer.style.opacity,'');
  layout('2-0');layout('2-1');actions[2].onfinish();
  assert.equal(motion.fade,null);assert.ok(layer.hidden);
});
test('Уменьшение движения отключает переходы меню и фона',()=>{
  const {motion,layer,actions,layout}=menuEffects(true);
  layout('1-0');layout('2-1');motion.enter({...layer,hidden:false});
  assert.equal(actions.length,0);assert.ok(layer.hidden);
});
test('Повторное открытие панели заменяет незавершённый эффект',()=>{
  const {motion,layer,actions}=menuEffects();
  layer.hidden=false;motion.enter(layer);motion.enter(layer);
  assert.equal(actions.length,2);assert.ok(actions[0].cancelled);
});

test('Профили хлопков переживают смену темы и перезагрузку',async()=>{
 const db=new Map(),p=await init(platform(false,db));
 assert.deepEqual([...p.data.sounds],[1,1,2]);
 p.settings({sounds:[0,2,1],theme:'retro'});
 p.settings({sounds:[3,0,2]});
 const restored=await init(platform(false,db));
 restored.settings({theme:'modern'});
 assert.deepEqual([...restored.data.sounds],[0,2,1]);
});
test('Звук различает отдельный тап, быстрый повтор и все звенья цепи',()=>{
 const g=make(),events=[];
 g.sound=(type,n,t,scene)=>{if(scene!==undefined)events.push(scene)};
 for(const time of [0,.16,.9]){
   g.time=g.config.duration-time;put(g,'normal',120);g.pop(0);
 }
 put(g,'pulse',150);put(g,'normal',160);g.pop(0);
 assert.deepEqual(events,[0,1,0,2,2]);
});
test('Modern воспроизводит лабораторные образцы, Retro и Zen обходят их',()=>{
 const game={};
 for(const file of ['synth','audio'])vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/'+file+'.js'),'utf8'),{BalloonPop:game});
 const sound=new game.Sound(),heard=[];
 sound.silent=false;sound.ctx={currentTime:0};sound.master={};
 sound.pop=(t,style)=>heard.push(style);sound.tone=sound.hiss=()=>{};
 sound.sounds=[2,0,1];
 for(const scene of [0,1,2])sound.play('normal',1,false,0,scene);
 sound.play('normal',1,true);sound.play('zen',1,false);
 assert.deepEqual(heard,[2,0,1]);
 for(const style of heard){
   const data=game.Synth.render(style,0);
   assert.ok(data.every(v=>Number.isFinite(v)&&Math.abs(v)<1)&&data.some(v=>Math.abs(v)>.1));
 }
});

function soundProbe(){
 const lib={};
 for(const file of ['audio','music'])vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/'+file+'.js'),'utf8'),{BalloonPop:lib});
 const sound=new lib.Sound(),music=new lib.Music(sound),events=[];
 Object.assign(sound,{silent:false,ctx:{currentTime:0,state:'running'},master:{},musicBus:{gain:{
   cancelScheduledValues(){},setTargetAtTime(v){this.value=v}
 }}});
 for(const key of ['tone','pop','hiss'])sound[key]=(...args)=>events.push([key,...args]);
 return {sound,music,events};
}
test('Молния на 30 и 100 целях сохраняет счёт и ограничивает отклики',()=>{
 for(const size of [30,100]){
  const {sound,events}=soundProbe(),g=make();
  g.sound=(type,n,t,scene)=>sound.play(type,n,false,t,scene);
  put(g,'bolt',125);
  for(let i=1;i<size;i++)put(g,['gold','frozen','ice','vortex','heart'][i%5],100+i);
  g.pop(0);
  assert.equal(g.combo,size);
  const hits=events.filter(e=>e[0]==='pop');
  assert.equal(hits.length,6);
  assert.equal(events.filter(e=>e[0]==='hiss').length,3);
  assert.ok(hits.slice(1).every((e,i)=>e[1]-hits[i][1]>=.078&&e[4]<hits[i][4]));
  assert.ok(events.length<=16);
 }
});
test('Музыка отступает на время цепочки и возвращается после неё',()=>{
 const {sound,music}=soundProbe(),g=make();
 sound.play('pulse',2,false,0,2);music.update(g,false,true);
 assert.equal(sound.musicBus.gain.value,.36);
 sound.ctx.currentTime=1;music.update(g,false,true);
 assert.equal(sound.musicBus.gain.value,1);
 sound.music(false);sound.ctx.currentTime=2;music.update(g,false,false);
 assert.equal(sound.musicBus.gain.value,0);
 sound.stopVoices();assert.equal(sound.busyUntil,0);
});
test('Семь акцентов различаются, соседние разряды не дублируют отложенные ноты',()=>{
 const patterns=Round.thresholds.map((_,i)=>{
   const {sound,events}=soundProbe();sound.play('milestone',i+1,false);
   return events.map(e=>e[2]).join(',');
 });
 assert.equal(new Set(patterns).size,7);
 const {sound,events}=soundProbe();
 for(let i=0;i<2;i++)for(const d of [0,.1,.2,.3])sound.play('normal',1,false,d,2);
 assert.equal(events.length,5);
});

test('Modern plays a 32-bar piano cycle without oscillator or drum layers',()=>{
 const {sound,music,events}=soundProbe(),g=make(),notes=[];
 music.bank=[];music.piano=(...args)=>notes.push(args);
 for(let i=0;i<192;i++){
   sound.ctx.currentTime=music.next;music.update(g,false,true);
 }
 assert.equal(events.length,0);assert.equal(music.index,192);
 assert.ok(notes.length>100&&music.next>74&&music.next<79);
 assert.ok(notes.every(note=>note.every(Number.isFinite)));
 sound.busyUntil=music.next+1;
 const count=notes.length;sound.ctx.currentTime=music.next;music.update(g,false,true);
 assert.equal(notes.length,count);
});

test('CC0 playback resumes after pause and stops when music is disabled',()=>{
 const {sound,music}=soundProbe(),g=make(),starts=[];
 sound.ctx.createBufferSource=()=>({connect(){},disconnect(){},stop(){},start(t,offset){starts.push(offset);}});
 sound.ctx.createGain=()=>({connect(){},disconnect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(){}}});
 music.select('bach');music.clip={id:'bach',buffer:{duration:163}};
 music.update(g,false,true);music.update(g,false,true);
 sound.ctx.currentTime=5;sound.stopVoices();sound.ctx.currentTime=12;
 music.update(g,false,true);assert.deepEqual(starts,[0,5]);
 sound.music(false);assert.equal(music.source,null);
 music.select('unknown');assert.equal(music.track,'waltz');
});

test('Shuffle plays every piece once per cycle without adjacent repeats',()=>{
 const {music}=soundProbe();music.select('shuffle');
 let previous;
 for(let i=0;i<30;i++){
   const played=new Set();
   for(let j=0;j<5;j++){
     assert.notEqual(music.track,previous);previous=music.track;
     played.add(previous);music.advance();
   }
   assert.deepEqual([...played].sort(),['bach','garden','satie','tarrega','waltz']);
 }
});
test('Shuffle advances on natural endings including the waltz, never on pause',()=>{
 const {music,sound}=soundProbe(),g=make();
 sound.ctx.createBufferSource=()=>({connect(){},disconnect(){},stop(){},start(){}});
 sound.ctx.createGain=()=>({connect(){},disconnect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(){}}});
 music.select('shuffle');music.track='garden';music.queue=['waltz','tarrega'];
 music.clip={id:'garden',buffer:{duration:78}};
 music.update(g,false,true);assert.equal(music.source.loop,false);
 sound.stopVoices();assert.equal(music.track,'garden');
 music.update(g,false,true);music.source.onended();assert.equal(music.track,'waltz');
 music.bank=[];music.position=192;music.update(g,false,true);
 assert.equal(music.track,'tarrega');
});

test('Location ambience respects music, chains, pause, Retro and zero volume',()=>{
 const {sound}=soundProbe(),lib={};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/atmosphere.js'),'utf8'),{BalloonPop:lib});
 const air=new lib.Atmosphere(sound);
 let starts=0,stops=0;
 sound.ctx.createBufferSource=()=>({connect(){},disconnect(){},stop(){stops++},start(){starts++}});
 sound.ctx.createGain=()=>({connect(){},disconnect(){},gain:{setTargetAtTime(){}}});
 for(let world=0;world<5;world++){
   assert.ok(fs.statSync(path.join(__dirname,'../src/atmos/'+world+'.mp3')).size>100000);
   air.clip={world,buffer:{}};
   air.update(world,false);const solo=air.live.target;
   air.update(world,true);const normal=air.live.target;assert.ok(normal<solo);
   sound.busyUntil=1;air.update(world,true);assert.ok(air.live.target<normal/3);
   sound.stopVoices();assert.equal(air.live,null);
 }
 air.update(4,true,true);air.volume=0;air.update(4,true);
 assert.equal(starts,5);assert.equal(stops,5);
});

test('Only the highest priority round reward plays, including badges on a lost run',()=>{
 const {sound}=soundProbe(),pick=sound.constructor.reward;
 assert.equal(pick({world:true,badge:true,stars:5}),'world');
 assert.equal(pick({badge:true,stars:5}),'badge');
 assert.equal(pick({record:true,badge:true}),'badge');
 assert.equal(pick({stars:0}),null);
 assert.equal(pick({stars:1}),'stars');
 assert.equal(pick({record:true}),'best');
 assert.equal(pick({daily:true}),'daily');
});
test('Menu taps are rate limited and silent during a reward, mute and zero volume',()=>{
 const {sound,events}=soundProbe();
 assert.ok(sound.feedback('tap'));assert.equal(sound.feedback('tap'),false);
 sound.ctx.currentTime=.2;assert.ok(sound.feedback('world'));
 assert.equal(sound.feedback('tap'),false);
 const n=events.length;sound.feedbackVolume=0;sound.feedback('badge');
 sound.feedbackVolume=35;sound.silent=true;sound.feedback('daily');
 assert.equal(events.length,n);
});
test('Five stars use at most three soft attacks, Retro uses short square pulses',()=>{
 for(const retro of [false,true]){
   const {sound,events}=soundProbe();sound.feedback('stars',retro,5);
   assert.equal(new Set(events.map(e=>e[1])).size,3);
   assert.ok(events.every(e=>e[5]<.04&&e[6]===(retro?'square':'sine')));
 }
});

test('Record cue is reserved for the results screen',()=>{
 const {sound,events}=soundProbe();
 for(const pixel of [false,true])sound.play('record',0,pixel,.12);
 assert.equal(events.length,0);
 assert.ok(sound.feedback('best'));
});

test('На заданиях со звёздами цель всегда сверху, обычные шары пропускаются',()=>{
  for(const i of [2,11]){
    const g=make(i);g.spawn();
    assert.equal(g.balls[0].type,'gold');
    g.balls=[];put(g,'gold',100);put(g,'normal',100);
    g.input(100,320);assert.equal(g.value,1);assert.equal(g.combo,1);
    g.input(100,320);assert.equal(g.combo,0);assert.equal(g.emptyHits,1);
    assert.equal(g.lives,3);assert.equal(g.balls.length,1);assert.equal(g.score,50);
    put(g,'bomb',200);g.input(200,320);assert.equal(g.lives,2);
    g.balls=[];g.combo=4;g.spawnIn=1;
    put(g,'normal',155,-30);g.step(.02);assert.equal(g.combo,4);
    put(g,'gold',155,-30);g.step(.02);assert.equal(g.combo,0);
    const types=new Set();
    while(!g.ended){g.step(.05);for(const b of g.balls)types.add(b.type);}
    assert.deepEqual([...types].sort(),['bomb','gold','normal']);
  }
});
test('В заданиях на серию одно нажатие даёт один шаг даже при цепной молнии',()=>{
  for(const i of [3,13]){
    const g=make(i);put(g,'bolt',100);
    for(let n=0;n<12;n++)put(g,'normal',150+n*10);
    g.pop(0);
    assert.equal(g.value,1);assert.equal(g.combo,1);assert.equal(g.earned,0);
    assert.equal(g.counters.pops,13);assert.equal(g.score,170);
    put(g,'normal',100,-40);g.step(.01);assert.equal(g.combo,1);
    put(g,'normal',110);g.input(110,320);assert.equal(g.combo,2);
    g.input(0,0);assert.equal(g.combo,0);assert.equal(g.value,2);
    put(g,'normal',140);g.input(140,320);put(g,'bomb',230);g.input(230,320);
    assert.equal(g.combo,0);assert.equal(g.lives,2);assert.equal(g.value,2);
  }
});
test('Кампания прощает касание рядом с бомбой, сохраняет попадание в видимый корпус',()=>{
  const g=make();put(g,'bomb',170);
  g.input(200,320);assert.equal(g.lives,3);
  g.input(197,320);assert.equal(g.lives,2);
  const city=make(14);city.spawned=2;city.refill();assert.equal(city.bag.filter(v=>v==='bomb').length,1);
  city.spawned=14;city.refill();assert.equal(city.bag.filter(v=>v==='bomb').length,2);
});
test('Высший порог не запускает ◆. Пять звёзд на финише открывают задание со следующей попытки',async()=>{
  const g=make(0);g.score=2130;
  const p=await init(platform(true));g.startChallenge(p.count(0));
  put(g,'bolt',135);put(g,'gold',230);g.pop(0);
  assert.equal(g.earned,5);assert.equal(g.rating,3);assert.equal(g.challenge,null);
  g.time=8;for(let n=0;n<3;n++){put(g,'normal',100);g.pop(0);}
  assert.equal(g.rating,3);g.time=0;assert.equal(g.rating,5);assert.equal(g.challenge,null);
  p.finish(0,g.value,true,true,g.rating);assert.equal(p.count(0),5);assert.equal(p.data.trials[0].done,false);
  const replay=make(0);replay.startChallenge(p.count(0));
  assert.equal(replay.challenge.now,0);assert.equal(replay.score,0);
  const other=make(1);other.startChallenge(p.count(1));assert.equal(other.challenge,null);
});
test('Чистая серия ◆ учитывает только успешные касания. Цель сохраняется на паузе и требует финиша',()=>{
  const g=make(0);g.startChallenge(5);
  put(g,'pulse',135);put(g,'gold',200);g.pop(0);assert.equal(g.challenge.now,1);
  g.input(0,0);assert.equal(g.challenge.now,0);
  for(let n=0;n<g.challenge.goal;n++){put(g,'normal',100);g.pop(0);}
  g.input(0,0);assert.equal(g.challenge.now,0);assert.ok(!g.mastered);
  const snapshot=JSON.parse(JSON.stringify(g.snapshot()));
  assert.equal(Round.restore(snapshot,()=>true,()=>{}),null);
  const r=Round.restore(snapshot,()=>true,()=>{},()=>true);
  assert.equal(r.challenge.best,g.challenge.goal);r.time=0;assert.ok(r.mastered);
  for(const patch of [{now:-1},{best:NaN},{goal:1},{kind:'other'}]){
    assert.equal(Round.restore({...g.snapshot(),challenge:{...g.challenge,...patch}},()=>true,()=>{},()=>true),null);
  }
});
test('Бонусы за очки и шары учитывают цепь, финал требует выжить, отдельные режимы не получают бонус',()=>{
  for(const i of [1,3,4]){
    const g=make(i);g.startChallenge(5);
    g.score=6000;g.combo=40;g.counters.pops=44;
    assert.equal(g.challenge.now,0);
    put(g,'bolt',125);put(g,'gold',240);g.pop(0);
    assert.equal(g.challenge.now,i===1?500:i===3?2:1);
    if(i===4){
      for(let j=0;j<g.challenge.goal;j++){put(g,'normal',150);g.pop(0);}
      g.lives=0;assert.equal(g.earned,0);assert.ok(!g.mastered);
    }
  }
  for(const g of [endless(1),new Modes.Session(()=>{},{day:20600}),new Modes.Session(()=>{},{world:3})]){
    g.startChallenge(5);
    g.score=9000;put(g,'gold',160);g.pop(0);assert.equal(g.challenge,null);
  }
});
test('Обычные цели на десяти уровнях считаются парами. Первая потеря всегда исключает 5 звёзд',()=>{
  const pairs=['1.1','1.2','1.5','2.3','2.5','3.1','3.5','4.4','4.5','5.5'];
  for(const [i,l] of levels.entries()){
    const g=make(i),pair=pairs.includes(l.id);
    assert.equal(g.pairedLosses,pair,l.id);
    g.time=0;g.closingHits=g.closingNeed;g.score=l.goals[4];
    if(l.task in g.counters)g.counters[l.task]=g.score;
    for(let lost=0;lost<=8;lost++)for(let taps=0;taps<=4;taps++){
      g.bombHits=Math.floor(taps/2);g.emptyHits=taps-g.bombHits;g.lostTargets=lost;
      const failures=taps+(pair?Math.ceil(lost/2):lost);
      assert.equal(g.mistakes,failures);
      assert.equal(g.rating,failures===0?5:failures<=3?4:3,l.id);
      g.closingHits--;assert.equal(g.rating,3);g.closingHits++;
    }
  }
});
test('Пауза сохраняет сырые потери, вторая половина пары учитывается после перезапуска',()=>{
  const g=make();g.time=8;g.score=2400;g.closingHits=3;
  for(let n=0;n<5;n++)g.balls.push(g.ball('normal',150,-120));
  g.step(1/120);assert.equal(g.lostTargets,5);assert.equal(g.lossErrors,3);
  const resumed=Round.restore(JSON.parse(JSON.stringify(g.snapshot())),()=>true,()=>{});
  assert.equal(resumed.lostTargets,5);assert.equal(resumed.starLimit,4);
  resumed.balls.push(resumed.ball('normal',150,-120));resumed.step(1/120);
  assert.equal(resumed.lostTargets,6);assert.equal(resumed.starLimit,4);
  resumed.time=0;assert.equal(resumed.rating,4);
  resumed.emptyHits=1;assert.equal(resumed.rating,3);
  assert.ok(!endless(1).pairedLosses);
});
test('При перекрытии видимая цель выше черепа независимо от порядка появления',()=>{
  for(const reverse of [false,true])for(const type of ['normal','ice','gold','neon','frozen','heart']){
    const g=make(15),target=put(g,type,150),skull=put(g,'bomb',172);
    if(reverse)g.balls.reverse();
    assert.ok(g.layer(target)>g.layer(skull));
    g.input(150,320);
    if(type==='frozen'){
      assert.equal(target.shell,false);assert.equal(g.counters.pops,0);g.input(150,320);
    }
    assert.equal(g.counters.pops,1);assert.equal(g.lives,3+Number(type==='heart'));
    assert.equal(g.bombHits,0);assert.equal(g.balls[0],skull);
    g.input(172,320);assert.equal(g.bombHits,1);
  }
  const g=make();put(g,'normal',150);put(g,'bomb',172);
  g.input(187,320);assert.equal(g.bombHits,1,'exposed skull beats touch margin');
  const star=make(2);put(star,'gold',150);put(star,'bomb',150);star.input(150,320);
  assert.equal(star.value,1);assert.equal(star.mistakes,0);
  const wave=endless(1);put(wave,'normal',150);put(wave,'bomb',150);
  wave.input(150,320);assert.equal(wave.bombHits,1);
});
test('Оценка на финише зависит от задания, числа ошибок и активности в последние 9 секунд',()=>{
  for(let i=0;i<25;i++){
    const g=make(i);g.score=g.config.goals[4];g.counters[g.config.task]=g.score;
    g.time=0;assert.equal(g.rating,3);
    g.closingHits=g.precision?1:3;
    for(const [miss,result] of [[0,5],[1,4],[3,4],[4,3]]){
      g.emptyHits=miss;assert.equal(g.rating,result);
    }
    g.emptyHits=0;g.lives=0;assert.equal(g.rating,g.config.task==='survive'?0:3);
  }
  const g=make(2);g.time=8;
  g.balls.push(g.ball('normal',160,-150));g.step(1/120);assert.equal(g.lostTargets,0);
  g.balls.push(g.ball('gold',180,-150));g.step(1/120);assert.equal(g.lostTargets,1);
  put(g,'normal',140);g.input(140,320);assert.equal(g.mistakes,2);
  const h=make(15);h.time=8;put(h,'frozen',110);h.input(110,320);
  assert.equal(h.mistakes,0);assert.equal(h.closingHits,0);
  put(h,'bolt',220);put(h,'bomb',310);h.input(220,320);
  assert.equal(h.mistakes,0);assert.equal(h.closingHits,1);
});
test('Старое задание на паузе завершается по прежним правилам',()=>{
  const s=make().snapshot();delete s.ratingRules;delete s.closingHits;delete s.lostTargets;
  s.score=2300;s.challenge={kind:'clean',goal:12,now:11,best:11};
  const g=Round.restore(s,()=>true,()=>{});
  put(g,'normal',140);g.pop(0);
  assert.equal(g.rating,5);assert.ok(g.mastered);
});
test('Новый рекорд не подменяет оценку. Улучшение без рекорда и ромб переживают синхронизацию',async()=>{
  const store=new Map(),api=platform(false,store),p=await init(api);
  p.finish(0,9000,false,true,3);
  const q=await init(api);assert.equal(q.count(0),3);assert.equal(q.best(0),9000);
  q.finish(0,3000,false,true,5);q.finish(0,1700,true,true,4);
  const r=await init(Object.assign(api,{player:{},read:async()=>({tap:[9900],trials:[{stars:4}]}),write:async()=>{}}));
  clearTimeout(r.timer);assert.equal(r.count(0),5);assert.equal(r.best(0),9900);assert.ok(r.data.trials[0].done);
});
test('Три цвета опасности используют старую случайную фазу и не меняют тип или урон',()=>{
  for(let n=0;n<3;n++){
    const g=new Round(0,()=>{},()=>(n+.5)/3),b=g.ball('bomb',180,315);
    assert.equal(b.dangerTone,n);g.balls.push(b);
    const saved=Round.restore(g.snapshot(),()=>true,()=>{});assert.equal(saved.balls[0].dangerTone,n);
    saved.input(180,315);assert.equal(saved.lives,2);assert.equal(saved.mistakes,1);
  }
});
test('Один перенос старой паузы и оценок, общие архив и Zen, изоляция тестового профиля',async()=>{
  const db=new Map(),api=platform(false,db),key='balloon-pop.v601.local';
  const old=JSON.stringify({tap:[2150],trials:[{done:true}]});
  db.set(key,old);db.set(key+'.round',JSON.stringify({score:777}));
  db.set(key+'.day.111','3400');db.set(key+'.zen','{"speed":2}');
  const p=await init(api);
  assert.equal(p.load('.round').score,777);assert.equal(p.count(0),5);assert.ok(p.data.trials[0].done);
  p.finish(1,80,false,true,3);
  const q=await init(api);
  assert.equal(q.load('.round'),null);assert.equal(q.count(1),3);assert.equal(q.load('.day.111'),3400);
  assert.equal(q.load('.zen').speed,2);assert.equal(db.get(key),old);
  assert.equal((await init(platform(true,db))).total,0);
});
test('Старая пауза сохраняет прежнюю серию, новый старт использует точные нажатия',()=>{
  for(const i of [2,3,11,13]){
    const old=make(i).snapshot();delete old.missionRules;delete old.challenge;
    const g=Round.restore(old,()=>true,()=>{});
    assert.ok(!g.manual&&!g.precision);assert.ok(make(i).missionRules);
    put(g,'bolt',125);put(g,'normal',240);g.pop(0);
    assert.equal(g.combo,2);assert.equal(g.challenge,null);
  }
});
test('Старые 12 звёзд и миры сохраняются, новые рекорды и ромбы объединяются с облаком',async()=>{
  const db=new Map(),api=platform(false,db);
  const key='balloon-pop.v601.local';
  db.set(key,JSON.stringify({tap:[2150,43,13,65]}));
  const p=await init(api);
  assert.ok(p.open(5));assert.equal(p.best(3),0);
  assert.ok(p.finish(3,14));assert.equal(p.count(3),5);
  assert.equal(p.finish(3,12,true),false);
  assert.ok(p.load().trials[3].done);assert.equal(p.best(3),14);
  const q=await init(Object.assign(api,{player:{},read:async()=>({tap:[500],trials:[{done:true},null,null,{best:22}]}),write:async()=>{}}));
  clearTimeout(q.timer);
  assert.equal(q.best(3),22);assert.equal(q.count(3),5);assert.ok(q.open(5));
  assert.ok(q.data.trials[0].done&&q.data.trials[3].done);
  assert.equal(q.worldStars(0),20);
});

const perf=vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../src/bench.js'),'utf8')+'\nBalloonPop.Bench',context);
test('The phone test uses game input, counts all targets and reports frame gaps',()=>{
  const g=make(),run=new perf.Run();
  run.load(g,0);
  for(const [start,count,points] of [[0,30,2120],[2520,100,7020]]){
    assert.equal(g.balls.length,count);assert.equal(g.score,0);
    run.tick(g,start+1199);assert.equal(g.counters.pops,0);
    run.tick(g,start+1200);assert.equal(g.score,points);
    assert.equal(g.counters.pops,count);
    assert.equal(g.waves.length,count-1);assert.equal(g.bursts.length,count);
    for(let i=1;i<=132;i++)run.tick(g,start+1200+i*10);
  }
  assert.ok(run.results.every(r=>r.frames===132&&r.p95===10&&r.over50===0&&r.hit===r.size));
  const stats=perf.stats([8,16,16,33,65]);
  assert.equal(stats.p50,16);assert.equal(stats.p95,65);assert.equal(stats.over50,1);
});
test('Mass pops cap decoration, preserve the RNG and clear every transient effect',()=>{
  for(const size of [30,100]){
    const g=make();perf.prepare(g,size);
    let draws=0;g.random=()=>{draws++;return .13;};
    const lists=[g.particles,g.bursts,g.waves,g.labels];
    g.pop(0);
    assert.equal(draws,size*39);
    assert.equal(g.bursts.length,size);assert.ok(g.particles.length<=128);
    assert.equal(g.combo,size);assert.equal(g.bestBurst,size);
    assert.equal(g.balls.length,0);
    assert.ok(g.waves.every((w,i,a)=>i===0||w.delay>a[i-1].delay));
    assert.ok(!('particles' in g.snapshot()));
    advance(g,2);
    assert.ok(lists.every(a=>a.length===0));
  }
});
test('A mixed frozen chain keeps its hearts, armour, points and bomb immunity',()=>{
  const g=make(15);put(g,'bolt',120);
  for(let i=1;i<=90;i++)put(g,'frozen',120+i);
  put(g,'heart',260);put(g,'bomb',280);g.pop(0);
  assert.equal(g.lives,4);assert.equal(g.bombHits,0);
  assert.equal(g.counters.frozen,90);assert.equal(g.counters.pops,92);
  assert.equal(g.bursts.length,92);assert.equal(g.waves.length,92);
  assert.equal(g.score,50+25*(2+3+4+87*5)+20*5);
  assert.ok(g.particles.length<=128);
});
test('Retro retains square notes without starting hundreds of simultaneous voices',()=>{
  const {sound,events}=soundProbe(),g=make();
  g.sound=(type,n,t,scene)=>sound.play(type,n,true,t,scene);
  perf.prepare(g,100);g.pop(0);
  assert.equal(g.score,7020);
  assert.ok(events.some(e=>e[0]==='tone'&&e[6]==='square'));
  assert.ok(events.every(e=>e[0]!=='pop'));
  assert.ok(events.length<=38,events.length+' scheduled sounds');
});
test('Background preparation delivers the same PCM as the original three styles',()=>{
  const game={};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/synth.js'),'utf8'),{BalloonPop:game});
  const sent=new Map(),self={postMessage:({key,samples})=>sent.set(key,samples),close:()=>{}};
  vm.runInNewContext(game.Synth.workerSource(),{self});
  self.onmessage({data:[0,12,26]});
  for(const [key,sample] of sent){
    const i=key%9,style=Math.floor(key/9);
    const original=game.Synth.render(style,0,i,[1,.79,1.15,.88,1.04,.81,1.13,.91,.78][i]);
    assert.equal(sample.length,Math.round([.19,.25,.44][style]*44100));
    assert.ok(sample.every((v,n)=>v===original[n]));
  }
  assert.equal(sent.size,3);
});
test('When workers are disabled the first tap stays responsive and idle work is bounded',()=>{
  const idle=[],rendered=[],lib={Synth:{sample:i=>{rendered.push(i);return new Float32Array(2);}}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/audio.js'),'utf8'),{
    BalloonPop:lib,window:{requestIdleCallback:f=>idle.push(f)},location:{protocol:'https:'},
    document:{documentElement:{hasAttribute:()=>false}},Worker:class{constructor(){throw Error('disabled')}}
  });
  const a=new lib.Sound();
  a.hiss=a.tone=()=>{};
  a.prepare();a.prepare();a.pop(0,2,0,.2);
  assert.equal(rendered.length,0);assert.equal(idle.length,1);
  while(idle.length){assert.equal(idle.length,1);idle.shift()();}
  assert.equal(new Set(rendered).size,27);assert.equal(rendered[0],18);
});

test('−5 применяется после подсчёта пар и не меняет статистику, попадания и очки',async()=>{
  for(const [errors,expected] of [[0,5],[1,5],[5,5],[6,4],[8,4],[9,3],[34,3]]){
    const g=make();
    const p=await init(platform());
    Object.assign(g,{time:0,closingHits:3,score:2310,lostTargets:Math.max(0,errors*2-1)});
    p.settleBoost(g);p.finish(0,g.value,false,true,g.rating);
    assert.equal(g.boostPaid,false);
    assert.equal(p.applyOffer(g,p.boostOffer(g)),errors>0&&errors<9);
    assert.equal(g.mistakes,errors);assert.equal(g.rating,expected);
    assert.deepEqual([g.lostTargets,g.score,g.lives],[Math.max(0,errors*2-1),2310,3]);
  }
  const g=make(2),p=await init(platform());g.counters.gold=14;
  Object.assign(g,{lostTargets:2,emptyHits:2,bombHits:1,lives:2,time:0});
  p.settleBoost(g);assert.equal(g.mistakes,5);assert.equal(g.ratingErrors,5);
  assert.equal(p.boostOffer(g),0);g.closingHits=1;assert.equal(p.boostOffer(g),5);
  g.lives=0;assert.equal(p.boostOffer(g),0);
  g.lives=1;g.counters.gold=9;assert.equal(p.boostOffer(g),0);
});
test('Сердце срабатывает на последней жизни один раз и переживает перезагрузку',async()=>{
  const db=new Map(),p=await init(platform(false,db)),g=make();
  assert.ok(!p.revive(g));
  for(let i=0;i<3;i++){
    g.combo=12;put(g,'bomb',155);g.input(155,320);
    assert.equal(g.lives,2-i);assert.equal(p.available('heart'),1);
    assert.equal(p.revive(g),i===2);
    assert.equal(g.lives,Math.max(1,2-i));assert.equal(g.combo,0);
    assert.equal(g.bombHits,i+1);assert.equal(p.available('heart'),i<2?1:0);
  }
  assert.ok(!g.ended&&g.rescued&&g.boostPaid);
  const loaded=Round.restore(JSON.parse(JSON.stringify(g.snapshot())),()=>true,()=>{});
  assert.ok(loaded.rescued&&loaded.boostPaid);assert.equal(loaded.lastLoss,'rescue');
  Object.assign(g,{score:2700,closingHits:3,time:0});
  assert.equal(g.rating,3);p.settleBoost(g);p.settleBoost(g);
  assert.equal(p.untilRefill,4);
  put(loaded,'bomb',120);loaded.input(120,320);assert.ok(loaded.ended);assert.equal(loaded.lastLoss,'bomb');
  const q=await init(platform(false,db));assert.equal(q.available('heart'),0);
  assert.equal(q.available('errors'),1);
  assert.equal((await init(platform(true,db))).available('heart'),1);
});
test('Буст без эффекта сохраняется. Завершения, а не перезапуски, пополняют запас',async()=>{
  const p=await init(platform()),g=make();
  p.settleBoost(g);assert.equal(p.untilRefill,5);
  Object.assign(g,{time:0,closingHits:3,score:2430});p.settleBoost(g);
  assert.equal(g.rating,5);assert.equal(p.available('heart'),1);
  for(const [errors,hits,n] of [[0,3,1],[5,2,1],[2,3,0],[10,3,1]]){
    const f=make();Object.assign(f,{time:0,closingHits:hits,score:2500,emptyHits:errors});
    p.settleBoost(f);p.settleBoost(f);
    const offer=p.boostOffer(f);if(offer)assert.ok(p.applyOffer(f,offer));
    assert.equal(p.available('errors'),n);
  }
  assert.equal(p.available('heart'),2);assert.equal(p.untilRefill,5);
  // An older version on this origin may have rewritten the shared profile.
  const profile=p.load();delete profile.boosts;p.store(profile);
  const restored=await init(p.p);assert.equal(restored.available('errors'),1);assert.equal(restored.available('heart'),2);
});
test('Бусты исключены из ◆, зимы, дня, Zen и волн. Старый снимок восстанавливается',async()=>{
  const day=vm.runInContext('BalloonPop.Modes',context),p=await init(platform());
  const c=make();c.startChallenge(5);
  for(const g of [c,new Winter.Session(()=>{},0),Round.endless(()=>{}),new day.Session(()=>{},{day:20900}),new day.Session(()=>{},{})]){
    assert.ok(!p.revive(g));assert.equal(p.boostOffer(g),0);
    g.time=0;p.settleBoost(g);assert.equal(p.untilRefill,5);
  }
  const load=s=>Round.restore(s,()=>true,()=>{},()=>true);
  const g=make();
  for(const boost of ['heart','errors'])assert.equal(load({...g.snapshot(),boost}).boost,'');
  g.startChallenge(5);assert.equal(g.boost,'');
  assert.equal(load({...g.snapshot(),boost:'heart'}),null);
  const old=make().snapshot();delete old.boost;delete old.rescued;delete old.boostPaid;delete old.lastLoss;
  assert.equal(load(old).boost,'');
  assert.equal(load({...old,boost:'other'}),null);
  assert.equal(load({...old,rescued:true}),null);
  const late=make();late.spawn();assert.equal(p.revive(late),false);
});

test('−5 расходуется только за новую звезду на карте на каждом из 25 уровней',async()=>{
  for(const [i,cfg] of levels.entries()){
    for(const [saved,numeric,errors,hits,expected,paid] of [
      [4,5,6,true,3,false],[4,4,5,true,3,false],[4,4,1,true,4,false],
      [4,5,5,true,5,true],[4,5,0,true,5,false],[3,4,8,true,4,true],
      [3,5,8,true,4,true],[2,5,9,true,3,false],[4,5,1,false,3,false],
      [2,3,5,true,3,false],[0,4,2,true,4,false],[1,5,3,true,5,true]
    ]){
      const db=new Map(),p=await init(platform(false,db)),g=make(i);
      if(saved)p.finish(i,cfg.goals[4],false,true,saved);
      g.startChallenge(p.count(i));
      const score=cfg.goals[numeric-1];
      if(['survive','score'].includes(cfg.task))g.score=score;else g.counters[cfg.task]=score;
      g.emptyHits=errors;g.closingHits=hits?g.closingNeed:0;
      const r=Round.restore(JSON.parse(JSON.stringify(g.snapshot())),()=>true,()=>{});
      assert.equal(r.initialStars,saved);r.time=0;
      p.settleBoost(r);p.settleBoost(r);
      p.finish(i,r.value,false,true,r.rating);
      const offer=p.boostOffer(r);
      assert.equal(p.applyOffer(r,offer),paid);
      assert.equal(r.rating,expected,cfg.id+' saved '+saved+' errors '+errors);
      assert.equal(r.boostPaid,paid);assert.equal(r.allowance,paid);
      assert.equal(r.ratingErrors,paid?Math.max(0,errors-5):errors);
      assert.equal(r.mistakes,errors);assert.equal(p.available('errors'),paid?0:1);
      const restored=await init(platform(false,db));
      assert.equal(restored.count(i),Math.max(saved,expected));
      assert.equal(restored.available('errors'),paid?0:1);
    }
  }
});
test('Снимок 06 и обновлённый рекорд не приводят к списанию заряда без новой звезды',async()=>{
  const p=await init(platform()),g=make(0);
  g.closingHits=3;g.score=9010;g.emptyHits=6;
  const old={...g.snapshot(),boost:'errors'};delete old.initialStars;
  const resumed=Round.restore(old,()=>true,()=>{});
  p.finish(0,2150,false,true,4);resumed.time=0;
  p.settleBoost(resumed);assert.equal(resumed.rating,3);assert.equal(p.available('errors'),1);
  assert.equal(Round.restore({...old,initialStars:6},()=>true,()=>{}),null);
});
test('◆ на ветру и на серии не зависит от обычных порогов',()=>{
  for(const i of [5,22]){
    const g=make(i);g.startChallenge(5);put(g,'normal',125);g.pop(0);
    assert.deepEqual([g.wind,g.value,g.challenge.now],[0,0,1]);
  }
  for(const [i,c] of levels.entries()){
    if(c.extra[0]!=='clean')continue;
    const g=make(i),type=g.precision?'gold':'normal';g.startChallenge(5);
    put(g,type,120);g.pop(0);
    put(g,type,120);g.balls[0].y=-80;g.spawnIn=25;g.step(.01);
    assert.deepEqual([g.combo,g.challenge.now],[0,1]);
    g.input(300,120);assert.equal(g.challenge.now,0);
  }
});

test('Пакет и ролики пополняют отдельный локальный запас, затем сохраняется бесплатная выдача',async()=>{
  const db=new Map(),p=await init(platform(false,db));
  const stock=q=>[q.available('heart'),q.available('errors'),q.untilRefill];
  assert.deepEqual(stock(p),[1,1,5]);
  assert.ok(!p.grantDemo('video','other')&&!p.grantDemo('invalid','heart'));
  assert.ok(p.grantDemo('pack')&&p.grantDemo('video','heart'));
  assert.deepEqual(stock(p),[7,6,5]);
  assert.deepEqual(stock(await init(platform(true,db))),[1,1,5]);
  assert.equal(p.load().boosts.heart,0);assert.equal(p.load().boosts.errors,0);
  const local=await init(platform(false,db));
  assert.deepEqual(stock(local),[7,6,5]);
  for(let i=0;i<5;i++){
    const g=make(i);
    g.lives=1;put(g,'bomb',155);g.input(155,320);
    assert.ok(local.revive(g));assert.ok(!local.revive(g));
    assert.ok(g.boostPaid);
    g.time=0;local.settleBoost(g);local.settleBoost(g);
  }
  assert.deepEqual(stock(await init(platform(false,db))),[3,7,5]);
  assert.equal(local.load().boosts.heart,0);
  local.store({errors:-1,heart:2.5},'.demoBoosts08');
  assert.deepEqual(stock(await init(platform(false,db))),[2,2,5]);
});
test('Предложение −5 на каждом уровне учитывает результат попытки, финиш и рекорд',async()=>{
  for(const [i,cfg] of levels.entries())for(const saved of [0,4])for(const numeric of [3,4,5])
  for(const errors of [0,1,3,4,5,6,8,9])for(const hits of [false,true]){
    const p=await init(platform()),g=make(i);
    if(saved)p.finish(i,cfg.goals[4],false,true,saved);
    g.startChallenge(saved);
    const score=cfg.goals[numeric-1];
    if(['survive','score'].includes(cfg.task))g.score=score;else g.counters[cfg.task]=score;
    g.emptyHits=errors;g.closingHits=hits?g.closingNeed:0;
    assert.equal(p.boostOffer(g),0);
    g.time=0;
    const raw=Math.min(numeric,!hits||errors>3?3:errors?4:5);
    const improved=Math.min(numeric,!hits||errors>8?3:errors>5?4:5);
    const expected=improved>Math.max(saved,raw)?improved:0;
    p.settleBoost(g);p.finish(i,g.value,false,true,g.rating);
    assert.equal(g.rating,raw);
    assert.equal(p.boostOffer(g),expected,cfg.id);
    assert.equal(p.applyOffer(g,expected===5?4:5),false);
    assert.equal(p.applyOffer(g,expected),!!expected);
    assert.equal(p.applyOffer(g,expected),false);
    assert.deepEqual([p.count(i),g.rating,g.mistakes,p.available('errors'),p.untilRefill],
      [Math.max(saved,raw,expected),expected||raw,errors,expected?0:1,4]);
    assert.deepEqual([p.load().trials[i].stars,p.load().boosts.rounds],[p.count(i),1]);
  }
});
test('Последняя жизнь, отказ, перезагрузка, сохранение заряда −5 и запрет повторного спасения',async()=>{
  const p=await init(platform()),g=make(),load=raw=>Round.restore(raw,()=>true,()=>{});
  g.score=2300;g.lives=1;g.time=17.5;g.combo=10;
  assert.ok(!p.revive(g));
  put(g,'bomb',155);g.input(155,320);
  assert.ok(g.canRevive&&g.ended);
  const s=JSON.parse(JSON.stringify(g.snapshot()));
  for(const extra of [{pendingHeart:false},{time:0},{lastLoss:''},{settled:true},{boost:'heart'},{bombHits:0}])
    assert.equal(load({...s,...extra}),null);
  const a=load(s);assert.ok(a.canRevive);
  assert.ok(p.revive(a));assert.ok(!p.revive(a));
  assert.deepEqual([a.lives,a.score,a.time,a.combo,a.bombHits,a.rescued,a.boostPaid,a.boost,a.starLimit],
    [1,2300,17.5,0,1,true,true,'heart',3]);
  const q=await init(p.p),b=load(q.load('.round'));
  assert.ok(b.rescued&&!b.canRevive);
  assert.deepEqual([q.available('heart'),q.available('errors'),q.untilRefill],[0,1,5]);
  put(b,'bomb',155);b.input(155,320);assert.ok(!b.canRevive&&!q.revive(b));
  q.settleBoost(b);assert.equal(q.boostOffer(b),0);
  assert.deepEqual([q.available('heart'),q.available('errors'),q.untilRefill],[0,1,4]);
  const c=load(s);
  assert.ok(!q.revive(c));assert.equal(c.lives,0);
  q.settleBoost(c);
  assert.ok(!c.canRevive&&!q.revive(c));
  assert.deepEqual([q.available('heart'),q.available('errors'),q.untilRefill],[0,1,3]);
});
test('Нельзя улучшить ◆, другие режимы, результат без запаса или уже сохранённые звёзды',async()=>{
  const modes=vm.runInContext('BalloonPop.Modes',context),p=await init(platform());
  const c=make();c.startChallenge(5);
  for(const g of [c,new Winter.Session(()=>{},0),Round.endless(()=>{}),new modes.Session(()=>{},{day:20900}),new modes.Session(()=>{},{})]){
    g.lives=0;g.bombHits=1;
    assert.ok(!g.canRevive&&!p.revive(g));
    g.lives=1;g.time=0;g.emptyHits=2;g.score=2500;g.closingHits=3;g.settled=true;
    assert.equal(p.boostOffer(g),0);
  }
  const g=make();
  Object.assign(g,{time:0,closingHits:3,score:3000,emptyHits:2});
  p.data.boosts.errors=1;p.settleBoost(g);p.finish(0,g.value,false,true,g.rating);
  assert.equal(p.boostOffer(g),5);assert.ok(!p.applyOffer(g,5));
  p.grantDemo('video','errors');
  assert.ok(p.applyOffer(g,5));assert.equal(p.available('errors'),0);
  assert.equal(p.available('heart'),1);assert.equal(p.count(0),5);
  assert.equal((await init(p.p)).count(0),5);
});

test('Пауза 08 с заранее выбранным сердцем или скидкой требует нового согласия в 09',async()=>{
  for(const kind of ['heart','errors']){
    const p=await init(platform()),previous=make(0);
    Object.assign(previous,{time:18,lives:1,score:2920,bombHits:2,closingHits:3});
    const g=Round.restore({...previous.snapshot(),boost:kind},()=>true,()=>{});
    assert.deepEqual([g.boost,g.boostPaid,g.lives,g.time,g.score,g.ratingErrors],['',false,1,18,2920,2]);
    assert.deepEqual([p.available('heart'),p.available('errors')],[1,1]);
    if(kind==='heart'){
      put(g,'bomb',155);g.input(155,320);
      assert.ok(g.canRevive&&!g.rescued&&g.lives===0);
      assert.equal(p.available('heart'),1);
      assert.ok(p.revive(g));assert.equal(p.available('heart'),0);
      const again=Round.restore(g.snapshot(),()=>true,()=>{});
      assert.ok(again.rescued&&again.boostPaid&&again.lives===1);
    }else{
      g.time=0;p.settleBoost(g);p.finish(0,g.value,false,true,g.rating);
      assert.deepEqual([p.count(0),p.boostOffer(g),p.available('errors')],[4,5,1]);
      assert.ok(p.applyOffer(g,5));assert.equal(p.available('errors'),0);
    }
  }
});
