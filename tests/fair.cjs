// Browser fixtures for the campaign. No debug hooks ship in the game.
'use strict';
const fs=require('node:fs'),path=require('node:path'),a=require('node:assert/strict');
const {chromium}=require('playwright');
const output=path.resolve(process.argv[2]||require('os').tmpdir(),'shots');
const source=require('node:url').pathToFileURL('BalloonPop_Rev_12_05_11_Preview_Test.html').href;
(async()=>{
  fs.mkdirSync(output,{recursive:true});
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--mute-audio']});
  const errors=[],geometry=[];
  try{
    async function open(id,retro=false,reduce=false){
      const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'ru',reducedMotion:reduce?'reduce':'no-preference'});
      p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(e.message));
      const el=id=>p.locator('#'+id),text=id=>el(id).innerText(),tap=async id=>{await el(id).tap();await p.waitForTimeout(260)};
      const shot=async n=>p.screenshot({path:path.join(output,n+'.png')});
      await p.goto(source+'?level='+id,{waitUntil:'domcontentloaded'});await el('play').waitFor();
      if(retro){await p.locator('[data-theme=retro]').tap();await p.waitForTimeout(250)}
      await p.evaluate(()=>{
        const f=BalloonPop.Art.Field.prototype,draw=f.draw;
        f.draw=function(g,...args){if(g)window.current=g;return draw.call(this,g,...args)};
        const r=BalloonPop.Round.prototype,step=r.step;
        r.step=function(dt){if(!window.frozen)return step.call(this,dt)};
      });
      await tap('target');a.match(await text('helpGoals'),/пустому месту/);
      if(!retro)await shot('guide-'+id);await tap('ok');
      await tap('play');a.match(await text('goalLadder'),/череп/);
      await shot('brief-'+id+(retro?'-retro':''));await tap('continue');
      await p.evaluate(()=>{window.frozen=true;current.balls=[];current.time=current.config.duration-6});
      const fire=async type=>{
        const [x,y]=await p.evaluate(k=>{
          const g=current,b=g.ball(k||'normal',g.w/2,g.h/2);b.vy=b.amp=0;g.balls=k?[b]:[];
          const r=document.getElementById('field').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];
        },type);
        await p.touchscreen.tap(x,y);await p.waitForTimeout(110);
      };
      return {p,el,text,tap,shot,fire};
    }
    for(const [id,n] of [['3.3',88],['3.5',12800]]){
      const {p,el,text,shot,tap,fire}=await open(id);
      await fire(null);await fire(null);
      await p.evaluate(()=>{const g=current;g.lives=4;if(g.level===12){g.slow=3.5;g.counters.slowPop=32;g.score=3100;g.time=28}else{g.score=12750;g.combo=5}});
      await p.waitForTimeout(150);
      if(id==='3.3'){
        a.match(await text('mission'),/32 \/ 88/);a.doesNotMatch(await text('hud'),/3100|Счёт/);
        await shot('focus-33');await tap('pause');a.doesNotMatch(await text('pauseCard'),/3100|Счёт/);
        a.match(await text('pauseCard'),/череп/);await shot('pause-33');await tap('resume');
        await p.evaluate(()=>{current.counters.slowPop=87});
      }
      await fire('normal');
      if(id==='3.5'){
        a.equal(await p.evaluate(()=>current.ended),false);
        await p.evaluate(()=>{current.time=.001;window.frozen=false});
      }
      await el('resultCard:not([inert])').waitFor();await p.waitForTimeout(480);
      a.deepEqual(await p.evaluate(()=>[current.emptyHits,current.value,current.rating,current.mistakes]),[2,n,5,0]);
      a.equal(await el('resultBoost').isVisible(),false);a.doesNotMatch(await text('resultCard'),/Промахи|Улетело/);
      await shot('result-'+id);await p.close();
    }
    {
      const {p,el,fire,tap,text,shot}=await open('3.4');
      await p.evaluate(()=>{
        for(let i=0;i<34;i++){current.balls=[current.ball('normal',160,320)];current.input(160,320)}
      });
      await fire('normal');await p.evaluate(()=>current.time-=.37);await p.waitForTimeout(120);
      a.ok(await el('streakFx').isVisible());await shot('awesome');
      await fire(null);a.ok(await el('streakFx').isHidden());
      a.match(await text('mission'),/0 \/ 80/);a.match(await text('closing'),/35/);
      await shot('streak-reset');await tap('pause');await shot('pause-34');await tap('resume');
      await p.evaluate(()=>{
        for(let i=0;i<79;i++){current.balls=[current.ball('normal',160,320)];current.input(160,320)}
      });
      await fire('normal');await el('resultCard:not([inert])').waitFor();
      a.deepEqual(await p.evaluate(()=>[current.value,current.mistakes,current.rating]),[80,0,5]);
      await shot('result-3.4');await p.close();
    }
    for(const [id,kind] of [['1.3','normal'],['3.3','bomb']]){
      const {p,el,fire,tap,text,shot}=await open(id);
      await fire(null);await fire(kind);
      const gold=kind==='normal';
      a.deepEqual(await p.evaluate(()=>[current.mistakes,current.lives,current.starLimit]),[1,gold?3:2,4]);
      await shot('violation-'+kind);
      await p.evaluate(()=>{const g=current;g.counters[g.config.task]=g.target-1;g.slow=2});
      await fire(gold?'gold':'normal');await el('resultCard:not([inert])').waitFor();await p.waitForTimeout(360);
      a.equal(await p.evaluate(()=>current.rating),4);a.match(await text('summary'),gold?/обычный шар/:/черепу/);
      await shot('cap-'+kind);await tap('resultBoost');await shot('review-'+kind);await tap('useNow');
      a.deepEqual(await p.evaluate(()=>[current.mistakes,current.rating,current.lives]),[1,5,gold?3:2]);await p.close();
    }
    for(const retro of [false,true]){
      const {p,shot}=await open('2.3',retro,retro);
      for(const [width,height] of [[320,568],[375,667],[390,844],[568,320],[844,390],[1024,576],[1366,768]]){
        await p.setViewportSize({width,height});await p.waitForTimeout(330);
        if(await p.locator('#resume').isVisible())await p.locator('#resume').tap();
        await p.locator('#pause').waitFor();
        await p.waitForTimeout(260);
        await p.evaluate(()=>{const g=current;g.time=45-5;g.lives=5;g.combo=150;g.score=7010;g.hitRun=150;g.saluteAt=g.clock-.35});
        await p.waitForTimeout(120);
        const row=await p.evaluate(()=>{
          const $=n=>document.getElementById(n),box=n=>$(n).getBoundingClientRect();
          const f=box('streakFx'),field=box('field'),canvas=$('streakFx');
          const overlap=name=>{const b=box(name);return f.left<b.right&&f.right>b.left&&f.top<b.bottom&&f.bottom>b.top&&b.width>0&&b.height>0};
          return {width:f.width,height:f.height,fieldY:field.top,blocked:['mission','earned','hearts','time','gust','pause','field','quest'].filter(overlap),
            clickable:getComputedStyle(canvas).pointerEvents,pixels:canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some(x=>x>20)};
        });
        if([320,568,1366].includes(width))await shot('fx-'+retro+'-'+width);
        await p.evaluate(()=>{current.time-=1.4});await p.waitForTimeout(80);
        row.stable=await p.evaluate(y=>document.getElementById('streakFx').hidden&&document.getElementById('field').getBoundingClientRect().top===y,row.fieldY);
        geometry.push({screen:[width,height],retro,...row});
      }
      await p.close();
    }
    fs.writeFileSync(path.join(output,'streak.json'),JSON.stringify(geometry,null,2));
    a.deepEqual(errors,[]);
    const bad=geometry.filter(o=>!o.stable||!o.pixels||o.clickable!=='none'||o.blocked.length||o.width<60);
    a.deepEqual(bad,[]);
    console.log('Offline Chrome: actual taps, 3.3, 3.4, 3.5, 1.3, boost and 14 HUD layouts OK');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
