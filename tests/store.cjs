// Chrome with a fresh storage partition in each size. Prepare boundary states,
// then use real buttons and a real hit on a skull. No ads or SDK calls.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path');
const url=process.argv[2]||require('node:url').pathToFileURL('index.html').href;
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--mute-audio']});
  const errors=[];
  try{
    for(const [w,h,lang,retro] of [[390,844,'ru',false],[568,320,'ru',true],[320,568,'en',false],[844,390,'en',true],[1366,768,'ru',false]]){
      const p=await browser.newPage({viewport:{width:w,height:h},isMobile:w<1000,hasTouch:true,locale:lang});
      p.setDefaultTimeout(10500);
      p.on('pageerror',e=>errors.push(e.message));
      const id=n=>p.locator('#'+n),tap=n=>id(n).tap(),read=n=>id(n).innerText();
      const shot=async n=>{
        if(!process.env.SHOTS)return;
        await p.waitForTimeout(170);
        await p.screenshot({path:path.join(process.env.SHOTS,'store-'+w+'-'+n+'.png')});
      };
      const fit=async (n,box='boostPicker')=>{
        const sz=await id(box).evaluate(el=>[el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight,...[...el.querySelectorAll('button')].map(b=>b.scrollWidth-b.clientWidth)]);
        if(Math.max(...sz)>1)await shot('overflow-'+n);
        assert.ok(Math.max(...sz)<2,[w,n,sz].join(' '));
      };
      const start=async(action='play')=>{
        await tap(action);await tap('continue');
        await p.waitForFunction(()=>window.game&&!game.ended&&game.time>30);
        assert.equal(await p.evaluate(()=>game.boost),'');
      };
      const finish=async (values={})=>{
        await p.evaluate(o=>Object.assign(game,{balls:[],spawnIn:25,score:2600,time:.025,closingHits:3},o),values);
        await id('resultCard:not([inert])').waitFor();
      };
      const values=()=>p.evaluate(()=>{
        const k='balloon-pop.preview.v1203.local',v=JSON.parse(localStorage[k]);
        const {rounds,heart,errors}=v.boosts,d=JSON.parse(localStorage[k+'.demoBoosts08']||'{}');
        return [rounds,heart,errors,d.heart||0,d.errors||0,v.trials[0].stars];
      });
      const skull=async()=>{
        const [x,y]=await p.evaluate(()=>{
          const g=game,b=g.ball('bomb',g.w/2,g.h/2);
          b.vy=b.amp=0;
          Object.assign(g,{balls:[b],spawnIn:25,lives:1,bombHits:2,combo:14,score:1670});
          const r=document.getElementById('field').getBoundingClientRect();
          return [r.left+r.width/2,r.top+r.height/2];
        });
        await p.touchscreen.tap(x,y);
      };
      const hook=()=>p.evaluate(()=>{
        const f=BalloonPop.Art.Field.prototype,draw=f.draw;
        f.draw=function(g,...rest){if(g)window.game=g;return draw.call(this,g,...rest)};
      });
      await p.goto(url+'?preview=1&lang='+lang,{waitUntil:'domcontentloaded',timeout:45000});
      await id('play').waitFor();await hook();
      if(retro)await p.locator('[data-theme=retro]').tap();
      await shot('menu');
      assert.deepEqual(await p.locator('#launch button:visible').evaluateAll(bs=>bs.map(b=>b.id)),['pickBoost','play']);
      assert.equal(await p.locator('#shopBoost,#planBoost,#boostList,[data-boost],#briefBoost').count(),0);
      await tap('pickBoost');await id('boostStore').waitFor();
      assert.deepEqual(await id('storeStock b').allTextContents(),['×1','×1']);
      await fit('shop');await shot('shop');
      assert.match(await read('boostRule'),/Демо|Demo/);
      await tap('showPack');await fit('confirm');await shot('pack');
      await tap('cancelPack');
      await tap('watchErrors');await fit('clip');await shot('clip');
      await tap('cancelClip');
      assert.deepEqual(await values(),[0,0,0,0,0,0]);
      await tap('showPack');await tap('confirmPack');await fit('receipt');await shot('receipt');
      assert.deepEqual(await values(),[0,0,0,5,5,0]);
      // A stale confirmation and an escaped clip must never grant a second item.
      await p.evaluate(()=>document.querySelector('#confirmPack').click());
      await tap('watchHeart');await p.keyboard.press('Escape');
      await id('boostStore').waitFor();await tap('storeBack');
      await p.reload({waitUntil:'domcontentloaded',timeout:45000});await id('play').waitFor();await hook();
      assert.deepEqual(await values(),[0,0,0,5,5,0]);
      await tap('pickBoost');assert.deepEqual(await id('storeStock b').allTextContents(),['×6','×6']);
      await tap('storeBack');
      await start();await finish({emptyHits:2});
      await fit('first','resultCard');await shot('offer');
      assert.match(await read('resultBoost'),/4 → 5 ★/);
      await tap('resultBoost');assert.equal(await id('boostReview button:visible').count(),2);await fit('review');await shot('review');
      await tap('skipBoost');
      assert.deepEqual(await values(),[1,0,0,5,5,4]);
      await tap('resultBoost');await tap('useNow');
      await id('resultCard:not([inert])').waitFor();await shot('upgraded');
      assert.equal(await id('resultStars .star:not(.off)').count(),5);
      assert.match(await read('diamondResult'),/◆/);
      assert.deepEqual(await values(),[1,0,0,5,4,5]);
      assert.ok(await id('resultBoost').isHidden());
      await tap('back');await p.locator('.tile[data-level="1"]').tap();
      await start();assert.equal(await p.evaluate(()=>game.boost),'');
      await skull();await id('boostRescue').waitFor();await fit('rescue');await shot('heart');
      const time=await p.evaluate(()=>game.time);
      assert.deepEqual(await p.evaluate(()=>[game.score,game.lives,game.lastLoss]),[1670,0,'bomb']);
      // The tap that hit the skull can land directly over the newly drawn
      // rescue button in landscape. Let the synthesized click arrive.
      await p.waitForTimeout(380);
      assert.equal(await p.evaluate(()=>game.time),time);
      assert.deepEqual(await values(),[1,0,0,5,4,5]);
      await p.reload({waitUntil:'domcontentloaded',timeout:45000});await id('boostRescue').waitFor();
      await hook();await tap('useHeart');
      await p.waitForFunction(()=>window.game&&game.rescued&&game.time>0);
      assert.deepEqual(await p.evaluate(()=>[game.lives,game.score,game.combo,game.boost,game.boostPaid,game.starLimit]),[1,1670,0,'heart',true,3]);
      assert.deepEqual(await values(),[1,0,0,4,4,5]);
      await tap('pause');await p.reload({waitUntil:'domcontentloaded',timeout:45000});
      await id('resume').waitFor();await hook();await tap('resume');
      await p.waitForFunction(()=>window.game?.rescued);
      await skull();await id('resultCard:not([inert])').waitFor();
      assert.deepEqual(await values(),[2,0,0,4,4,5]);
      await start('retry');await skull();await tap('skipHeart');
      await id('resultCard:not([inert])').waitFor();
      assert.deepEqual(await values(),[3,0,0,4,4,5]);
      await tap('back');await p.locator('.tile[data-level="0"]').tap();
      // The inventory is accessible even while a completed level is selected.
      await tap('pickBoost');assert.deepEqual(await id('storeStock b').allTextContents(),['×5','×5']);
      await tap('storeBack');
      await start();await skull();await id('resultCard:not([inert])').waitFor();
      assert.deepEqual(await values(),[3,0,0,4,4,5]);
      // No stock. A video should restore the original decision, with no auto-spend.
      await p.evaluate(()=>{
        const k='balloon-pop.preview.v1203.local',v=JSON.parse(localStorage[k]);
        localStorage.removeItem(k+'.demoBoosts08');
        localStorage.removeItem(k+'.boosts06');
        v.boosts={rounds:0,heart:1,errors:1};
        v.tap[0]=0;v.trials[0]={stars:0,best:0,done:false};
        localStorage[k]=JSON.stringify(v);
      });
      await p.reload({waitUntil:'domcontentloaded',timeout:45000});await id('play').waitFor();await hook();
      await start();await skull();await tap('useHeart');await id('boostStore').waitFor();
      assert.ok(await id('watchErrors').isHidden());
      await tap('watchHeart');
      if(w===390){
        const paused=await p.evaluate(()=>game.time);
        await p.evaluate(()=>window.dispatchEvent(new Event('blur')));
        await p.waitForTimeout(600);
        const t=await id('clipProgress').evaluate(o=>o.value);
        await p.waitForTimeout(380);
        assert.equal(await id('clipProgress').evaluate(o=>o.value),t);
        await p.evaluate(()=>window.dispatchEvent(new Event('focus')));
        await id('useHeart').waitFor();assert.equal(await p.evaluate(()=>game.time),paused);
        assert.deepEqual(await values(),[0,1,1,1,0,0]);
      }else{
        await tap('cancelClip');await tap('showPack');await tap('confirmPack');
        assert.deepEqual(await values(),[0,1,1,5,5,0]);
      }
      await fit('refilled-heart');await shot('refilled-heart');
      await tap('useHeart');await p.waitForFunction(()=>game.rescued);
      await finish();assert.equal(await id('resultStars .star:not(.off)').count(),3);
      assert.ok(await id('resultBoost').isHidden());
      if(w===390){
        await start('retry');await finish({emptyHits:6});
        assert.match(await read('resultBoost'),/3 → 4 ★/);
        await tap('resultBoost');await tap('useNow');
        assert.ok(await id('watchHeart').isHidden());
        await tap('watchErrors');await id('useNow').waitFor();await fit('refilled-errors');
        assert.deepEqual(await values(),[2,1,1,0,1,3]);
        await tap('useNow');await id('resultCard:not([inert])').waitFor();
        assert.deepEqual(await values(),[2,1,1,0,0,4]);
        await start('retry');await finish({emptyHits:9});
        assert.ok(await id('resultBoost').isHidden());
        await shot('retry');
        await tap('back');await tap('pickBoost');await tap('showPack');await tap('confirmPack');
        await fit('refilled-list');await tap('storeBack');
      }
      assert.deepEqual(errors,[]);
      console.log(w,h,lang,retro?'Retro':'Modern','shop, upgrades, last life, restore, cancel, refill OK');
      await p.close();
    }
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
