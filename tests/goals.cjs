// Run from the revision folder with Playwright and Chrome. No permanent profiles.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path');
const url=process.argv[2]||require('node:url').pathToFileURL('index.html').href;
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--mute-audio']});
  try{
    for(const lang of ['ru','en']){
      const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:lang,reducedMotion:'reduce'});
      const errors=[],ru=lang==='ru';
      p.on('pageerror',err=>errors.push(err.message));
      p.setDefaultTimeout(9500);
      const id=n=>p.locator('#'+n),tap=n=>id(n).tap(),read=n=>id(n).innerText();
      const shot=async n=>{
        if(!process.env.SHOTS)return;
        await p.waitForTimeout(100);
        await p.screenshot({path:path.join(process.env.SHOTS,'goals-'+lang+'-'+n+'.png')});
      };
      const home=url+'?preview=1&lang='+lang;
      await p.goto(home,{waitUntil:'domcontentloaded'});await id('play').waitFor();
      async function profile(stars,level='1.1'){
        await p.evaluate(s=>{
          const k='balloon-pop.fair.preview.v1203.local',v=JSON.parse(localStorage[k]);
          localStorage.removeItem(k+'.round');localStorage.removeItem(k+'.boosts06');
          v.tap=BalloonPop.levels.map(l=>l.goals[s-1]||0);
          v.trials=v.tap.map(best=>({stars:s,done:false,best}));
          v.winter=BalloonPop.Winter.chapters.map(x=>x.goal);
          v.boosts={rounds:0,errors:0,heart:0};v.muted=true;
          localStorage[k]=JSON.stringify(v);
        },stars);
        await p.goto(home+'&level='+level,{waitUntil:'domcontentloaded'});await id('play').waitFor();
        await p.evaluate(()=>{
          const f=BalloonPop.Art.Field.prototype,draw=f.draw;
          f.draw=function(g,...rest){if(g)window.current=g;return draw.call(this,g,...rest)};
        });
      }
      // Visit real menus, both help tabs, briefings, HUD and pause. Cancel each
      // round before any action or clock advance, preserving the seeded profile.
      for(let saved=0;saved<=5;saved++){
        await profile(saved);
        const count=await p.evaluate(({saved,ru})=>{
          const d=s=>document.getElementById(s),txt=s=>d(s).textContent,click=s=>d(s).click();
          const clean=s=>s.replace(/[\s,]/g,'');
          let count=0;
          for(const [i,l] of BalloonPop.levels.entries()){
            const check=(ok,name)=>{if(!ok)throw Error(l.id+' saved '+saved+' · '+name)};
            if(i&&i%5===0)click('forward');
            const tile=document.querySelector('.tile[data-level="'+i+'"]');tile.click();
            const diamond=saved===5,n=diamond?l.extra[1]:l.goals[4],prefix=diamond?'◆':'';
            const target=t=>clean(t).includes(prefix)&&clean(t).includes(String(n));
            check(target(txt('objective'))&&target(tile.title),'menu '+txt('objective'));
            click('target');check(target(d('helpGoals').querySelector('h3').innerText),'guide');
            if(!diamond){
              const goals=Array.from(d('helpGoals').querySelectorAll('.goals b'),el=>+el.innerText);
              check(goals.join()===l.goals.join(),'thresholds');
              check(/3 (ошибок|errors)/.test(txt('helpGoals'))&&/без ошибок|no errors/i.test(txt('helpGoals')),'standard requirements');
              check(!/8 (ошибок|errors)/.test(txt('helpGoals')),'no preselected offer');
            }else check(!d('helpGoals').querySelector('.goals'),'no competing goals');
            click('ballsTab');check(txt('method').length>0,'method');click('ok');
            click('play');check(d('brief').open&&target(txt('briefGoal')),'brief '+txt('briefGoal'));
            check(d('brief').querySelectorAll('button').length===1&&d('pause').hidden,'delayed start');
            if(!diamond){
              check(!d('goalLadder').hidden&&d('goalLadder').querySelectorAll('span').length===5,'ladder');
              const labels=Array.from(d('goalLadder').querySelectorAll('span'),row=>Number(row.lastChild.textContent));
              check(String(labels)===String(l.goals),'thresholds');
              check(/череп|skull/i.test(txt('goalLadder'))&&/ошиб|error/i.test(txt('goalLadder')),'visible error rule');
              check(/пустому месту|empty taps/i.test(txt('helpGoals')),'safe taps');
              if(l.task==='slowPop')check(/3.5/.test(txt('briefHow'))&&/пропускать|skip/.test(txt('briefHow')),'slowdown');
              if(l.task==='gust')check(/штиль|calm/.test(txt('briefHow')),'outside gusts');
            }else check(d('goalLadder').hidden,'diamond');
            click('continue');check(current.level===i&&!!current.challenge===diamond&&!current.boost,'active level');
            check(txt('mission').endsWith('/ '+n),'HUD '+txt('mission'));
            check(txt('points')===''&&d('combo').hidden!==current.scoreTask,'focus');
            if(diamond)check(!/9 [сs]|Макс|up to \d ★/.test(txt('accuracy')),'star text');
            click('pause');check(txt('pauseCard').includes('/ '+n),'pause');
            if(diamond){
              check(!/9 [сs]/.test(txt('pauseTip')),'star conditions');
              if(l.task==='gust')check(/штиль|calm/.test(txt('pauseTip')),'calm');
              if(l.extra[0]==='clean')check(/ропускать|Skips/.test(txt('pauseTip')),'skips');
            }else{
              if(l.task==='ice')check(/❄|снежин|snowflake/i.test(txt('pauseTip')),'ice');
              if(l.task==='bonus')check(/общий зачёт|one total/.test(txt('pauseTip')),'bonus');
              if(l.task==='gust')check(/Штиль|Calm/i.test(txt('questText')),'wind');
              check(!d('questBar').hidden&&d('questBar').max===n,'fixed bar');
            }
            click('leave');count++;
          }
          return count;
        },{saved,ru});
        assert.equal(count,25);
      }
      await profile(0);
      const extras=await p.evaluate(()=>{
        const d=id=>document.getElementById(id),t=id=>d(id).textContent,click=id=>d(id).click();
        const check=(ok,n)=>{if(!ok)throw Error('extra '+n)};
        for(const [i,c] of BalloonPop.Winter.chapters.entries()){
          click('winter');document.querySelector('[data-stage="'+i+'"]').click();const menu=t('winterGoal');
          click('seasonPlay');check(menu===t('briefHow')&&menu.replace(/[\s,]/g,'').includes(c.goal),i);
          click('continue');check(current.chapter===i&&t('mission').endsWith(' '+c.goal),i);
          click('pause');check(t('pauseTip')===menu,i);click('leave');
        }
        click('daily');const days=new Set();
        for(let i=0;i<7;i++){
          click('history');document.querySelectorAll('#days button')[i].click();
          const menu=t('extra');click('play');const how=t('briefHow'),goal=t('briefGoal');
          click('continue');const q=current.daily;days.add(q.kind);
          check(menu.includes(how)&&goal.includes(q.goal)&&t('mission').endsWith(' '+q.goal),q.kind);
          click('pause');check(t('pauseTip').includes(how),q.kind);click('leave');
        }
        return [BalloonPop.Winter.chapters.length,days.size];
      });
      assert.deepEqual(extras,[12,7]);
      const start=async (button='play')=>{
        await tap(button);await tap('continue');
        await p.waitForFunction(()=>window.current?.time>30&&!document.getElementById('pause').hidden);
      };
      const finish=async state=>{
        await p.evaluate(s=>Object.assign(current,{balls:[],spawnIn:50,time:.005},s),state);
        await id('resultCard:not([inert])').waitFor();
      };
      // Inspect the demonstration canvas at fixed times without starting a round.
      const frames=await p.evaluate(()=>{
        const {Art,Briefing}=BalloonPop,raf=window.requestAnimationFrame,reduced=Art.reduced;
        const canvas=document.createElement('canvas');canvas.width=720;canvas.height=264;
        const ctx=canvas.getContext('2d'),text=ctx.fillText.bind(ctx),arc=ctx.arc.bind(ctx);
        let labels=[],rings=[],frame;
        ctx.fillText=(label,...args)=>{labels.push(String(label));text(label,...args)};
        ctx.arc=(x,y,r,...args)=>{if(r===32)rings.push(Math.round(x));arc(x,y,r,...args)};
        const draw=(name,time)=>{
          labels=[];rings=[];const stop=Briefing.example(canvas,name,false,0,Number(document.documentElement.lang==='en'));
          const now=performance.now();labels=[];rings=[];frame(now+(time-.18)*1000);stop();
          return {labels,rings};
        };
        try{
          Art.reduced=false;window.requestAnimationFrame=f=>{frame=f;return 0};
          return {calm:draw('gust',.45),wind:draw('gust',1.45),transit:draw('score',1.52),
            left:draw('score',1.05),right:draw('score',2.08),chain:draw('chain',2.12),
            fire:draw(Briefing.winter[4],2.59),lights:draw(Briefing.winter[2],2.59),
            slow:draw('slowPop',1.08),pulse:draw(Briefing.daily[1],1.46),
            bolt:draw(Briefing.daily[2],1.46),fair:draw(Briefing.winter[10],1.46)};
        }finally{window.requestAnimationFrame=raf;Art.reduced=reduced}
      });
      assert.match(frames.calm.labels.join(),/Ждите|Wait/);
      assert.match(frames.wind.labels.join(),/→/);
      assert.deepEqual(frames.transit.rings,[]);
      assert.ok(frames.left.labels.includes('+10')&&frames.right.labels.includes('+20'));
      assert.match(frames.chain.labels.join(),/Серия 2|Streak 2/);
      for(const [scene,n] of [['fire',3],['lights',2]]){
        const labels=frames[scene].labels;
        assert.ok(labels.includes((ru?'В зачёт ':'Counted ')+n));
        assert.equal(labels.filter(x=>x==='+1').length,n);
      }
      assert.match(frames.slow.labels.join(),/3[,.]5/);
      for(const k of ['pulse','bolt','fair']){
        assert.deepEqual(frames[k].labels.filter(x=>x.startsWith('+')).sort(),['+20','+30',k==='bolt'?'+50':'+30']);
      }
      await profile(4);await tap('play');
      await shot('replay');await tap('continue');
      await p.evaluate(()=>Object.assign(current,{score:6000,bombHits:6,closingHits:3}));
      await p.waitForFunction(()=>document.querySelector('#errors').textContent.includes('6'));
      await shot('cap');await finish({});
      assert.deepEqual(await p.evaluate(()=>[current.rating,current.boostPaid,current.ratingErrors]),[3,false,6]);
      assert.ok(await id('resultBoost').isHidden());await shot('kept');
      await start('retry');await finish({score:7200,bombHits:5,closingHits:3});
      assert.deepEqual(await p.evaluate(()=>[current.rating,current.boostPaid,current.ratingErrors]),[3,false,5]);
      assert.match(await read('resultBoost'),/3 → 5 ★/);await tap('resultBoost');await shot('boost');await tap('useNow');
      await id('resultCard:not([inert])').waitFor();
      assert.deepEqual(await p.evaluate(()=>[current.rating,current.boostPaid,current.ratingErrors]),[5,true,0]);
      assert.ok(await id('resultBoost').isHidden());
      await start('retry');assert.equal(await p.evaluate(()=>current.boost),'');await finish({score:await p.evaluate(()=>current.config.goals[0])});
      assert.ok(await id('resultBoost').isHidden());
      await start('next');assert.equal(await p.evaluate(()=>current.boost),'');
      await tap('pause');await tap('leave');
      await profile(5,'1.4');
      for(const win of [false,true]){
        await start(win?'retry':'play');
        await p.evaluate(win=>{
          const g=current;g.challenge.best=g.challenge.now=g.counters.pops=win?107:8;
          g.counters.chain=win?6:8;
        },win);
        await finish({lives:win?3:0});
        assert.equal(await p.evaluate(()=>current.mastered),win);
        assert.match(await read('resultTitle'),win?/Ромб получен|Diamond earned/:/не выполнено|incomplete/);
        assert.match(await read('diamondResult'),win?/107 \/ 85/:/8 \/ 85/);
        assert.equal(await id('resultCard .ratingChecks').count(),0);
        await shot(win?'won':'failed');
      }
      await tap('back');await profile(5,'2.1');await start();
      await p.evaluate(()=>{const g=current;g.balls=[g.ball('normal',200,300)];g.input(200,300)});
      await p.waitForFunction(()=>document.getElementById('mission').textContent.includes('1 / 90'));
      assert.equal(await p.evaluate(()=>current.value),0);await shot('diamond');await tap('pause');await shot('pause');
      await tap('leave');await tap('confirmAbandon');
      await profile(0,'3.3');await start();
      await p.evaluate(()=>{const g=current;g.balls=[g.ball('ice',200,300)];g.input(200,300)});
      await p.waitForFunction(()=>document.getElementById('questText').textContent.includes('3'+(document.documentElement.lang==='ru'?',':'.')+'5'));
      await shot('slow');await tap('pause');await tap('leave');await tap('confirmAbandon');
      await tap('winter');await p.locator('[data-stage="5"]').tap();await start('seasonPlay');
      await p.evaluate(()=>{
        const g=current;
        for(let i=0;i<3;i++){g.balls=[g.ball('normal',200,300)];g.input(200,300)}
        g.input(200,300);
      });
      await tap('pause');assert.match(await read('pauseCard'),/0 \/ 18.*3/);await shot('winter');
      assert.deepEqual(errors,[]);await p.close();
      console.log(lang,'150 campaign states, 12 winter, 7 daily, both diamond outcomes, boost and timing OK');
    }
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
