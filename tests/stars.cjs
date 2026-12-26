// Real browser input in temporary profiles. Prepare reproducible boundary
// states in the real Round to test the HUD, dialogs, scoring and persistence.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const url=process.argv[2]||require('node:url').pathToFileURL('index.html').href;
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--mute-audio']});
  try{
    for(const [width,height,lang,retro] of [[390,844,'ru',false],[568,320,'ru',true],[320,568,'en',false],[844,390,'en',true],[1366,768,'ru',false]]){
      const p=await browser.newPage({viewport:{width,height},locale:lang,hasTouch:true,isMobile:width<1000,reducedMotion:'reduce'});
      const errors=[],id=s=>p.locator('#'+s),tap=s=>id(s).tap(),read=s=>id(s).textContent();
      const shot=async label=>{if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,'stars-'+width+'-'+label+'.png')})};
      p.setDefaultTimeout(10500);
      p.on('pageerror',e=>errors.push(e.message));
      async function open(level){
        await p.goto(url+'?preview=1&level='+level,{waitUntil:'domcontentloaded',timeout:45000});
        await id('play').waitFor();
        if(retro)await p.locator('[data-theme=retro]').tap();
        await p.evaluate(()=>{
          const f=BalloonPop.Art.Field.prototype,draw=f.draw;
          f.draw=function(g,...rest){if(g)window.current=g;return draw.call(this,g,...rest)};
        });
      }
      async function play(action='play'){
        await tap(action);await tap('continue');
        await p.waitForFunction(()=>window.current?.time>30&&!document.getElementById('pause').hidden);
      }
      async function finish(values,stars){
        await p.evaluate(values=>{
          const g=current;g.balls=[];g.spawnIn=25;Object.assign(g,values,{time:.02});
        },values);
        await id('resultCard:not([inert])').waitFor();
        assert.equal(await id('resultStars .star:not(.off)').count(),stars);
        const overflow=await p.evaluate(()=>{
          const panel=document.querySelector('#resultCard'),box=panel.getBoundingClientRect();
          return [panel.scrollWidth-panel.clientWidth,...[...panel.querySelectorAll('button,.ratingChecks')].filter(o=>o.getClientRects().length)
            .map(o=>{const r=o.getBoundingClientRect();return Math.max(r.right-box.right,box.left-r.left,r.bottom-box.bottom,box.top-r.top)})];
        });
        assert.ok(Math.max(...overflow)<2,[width,values.lostTargets,overflow.join(',')].join(' '));
      }
      await open('1.1');await tap('target');
      assert.match(await read('helpGoals'),/1–2/);assert.ok(await id('tryHelp').isHidden());
      await shot('rules');await tap('ok');await play();
      await p.evaluate(()=>{current.lostTargets=3;current.score=1600;current.spawnIn=25;current.balls=[]});
      await p.waitForFunction(()=>document.querySelector('#closing').textContent.includes('3 → 2'));
      await p.evaluate(()=>current.lostTargets=4);
      await p.waitForFunction(()=>document.querySelector('#closing').textContent.includes('4 → 2'));
      await shot('pairs');await tap('pause');
      assert.match(await read('pauseCard'),/4 → 2/);await tap('resume');
      await finish({score:2400,lostTargets:6,closingHits:3},4);
      assert.match(await read('resultCard'),/6 → 3/);await shot('four');
      await play('retry');await finish({score:2400,lostTargets:7,closingHits:2},3);
      assert.equal(await id('resultCard .ratingChecks .short').count(),2);
      assert.match(await read('resultCard'),/7 → 4/);await shot('three');
      await tap('back');
      assert.equal(await p.locator('.tile[data-level="0"] .star:not(.off)').count(),4);
      for(const level of ['5.4','3.4']){
        const armor=level==='5.4';
        await open(level);await tap('target');await tap('tryHelp');
        await id('lesson[open]').waitFor();await shot(armor?'armor':'chain');
        const hit=n=>tap('lessonBalloons button:nth-child('+n+')');
        const done=()=>id('lessonBalloons button:disabled').count();
        await hit(1);const first=await read('lessonText');
        if(armor){
          assert.match(first,/треснула|cracked/i);await shot('cracked');
          await hit(1);assert.equal(await done(),1);await hit(2);assert.equal(await done(),3);
          await tap('lessonReset');await hit(2);assert.equal(await done(),3);
        }else{
          await hit(2);assert.match(await read('lessonText'),/сбросил|resets/);
          await tap('lessonReset');await hit(1);await hit(3);
          assert.match(await read('lessonText'),/Каскад|cascade/i);
        }
        await tap('lessonClose');await tap('ok');await play();
        await tap('pause');await tap('tryPause');
        const snapshot=()=>p.evaluate(()=>JSON.stringify(current.snapshot()));
        const before=await snapshot();await hit(1);await p.keyboard.press('Escape');
        await id('lesson').waitFor({state:'hidden'});assert.equal(await snapshot(),before);
        await tap('resume');
        await p.evaluate(armor=>{
          const g=current;g.balls=[];g.spawnIn=25;
          if(armor){g.counters.frozen=20;g.counters.chain=14}else g.counters.chain=22;
          g.counters.pops=30;g.bestBurst=12;
        },armor);
        await finish(armor?{score:2020,lostTargets:14,closingHits:2}:{score:4000,emptyHits:2,closingHits:1},3);
        assert.equal(await id('resultCard .ratingChecks .short').count(),2);
        if(armor){
          assert.match(await read('resultCard'),/14 \/ 3 ×/);
          assert.match(await read('resultCard'),/2 \/ 3 ×/);
          assert.doesNotMatch(await read('resultCard'),/14 →/);
        }
        await shot(armor?'both':'series');
        const result=await read('resultCard');await tap('tryResult');await hit(1);
        await tap('lessonClose');assert.equal(await read('resultCard'),result);
        await tap('back');
      }
      assert.deepEqual(errors,[]);await p.close();console.log(width,lang,retro?'Retro':'Modern','OK');
    }
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
