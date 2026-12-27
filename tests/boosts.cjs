// Isolated Chrome profiles. The final skull uses the real pointer handler.
// Synthetic end-of-round states are for settlement tests only, not balance.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path');
const url=process.argv[2]||require('node:url').pathToFileURL('index.html').href;
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--mute-audio']});
  try{
    const errors=[];
    for(const [width,height,locale,retro] of [[390,844,'ru',false],[568,320,'ru',true],[320,568,'en',false],[844,390,'ru',false]]){
      const p=await browser.newPage({viewport:{width,height},locale,isMobile:true,hasTouch:true});
      p.setDefaultTimeout(9500);
      p.on('pageerror',e=>errors.push(e.message));
      const id=n=>p.locator('#'+n),tap=n=>id(n).tap(),read=n=>id(n).innerText();
      const shot=async n=>{
        if(!process.env.SHOTS)return;
        if(!n.startsWith('brief-'))await p.waitForTimeout(475);
        await p.screenshot({path:path.join(process.env.SHOTS,'boost-'+width+'-'+n+'.png')});
      };
      const hook=()=>p.evaluate(()=>{
        const f=BalloonPop.Art.Field.prototype,draw=f.draw;
        f.draw=function(g,...rest){if(g)window.current=g;return draw.call(this,g,...rest)};
      });
      const fit=async name=>{
        const dimensions=await id(name).evaluate(el=>[el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]);
        assert.ok(Math.max(...dimensions)<2,[width,name,dimensions].join(' '));
      };
      const start=async (action='play')=>{
        await tap(action);await id('brief[open]').waitFor();
        assert.equal(await id('brief button').count(),1);
        assert.equal((await read('continue')).toLowerCase(),locale==='ru'?'продолжить':'continue');
        assert.doesNotMatch(await read('brief'),/буст|boost|заряд|charge/i);
        assert.equal(await id('pause').isVisible(),false);
        await fit('brief');await tap('continue');
        await id('pause').waitFor();
        await p.waitForFunction(()=>window.current?.time>30&&!current.ended);
        assert.equal(await p.evaluate(()=>current.boost),'');
      };
      const finish=async (data,stars)=>{
        await p.evaluate(o=>{
          Object.assign(current,{balls:[],spawnIn:25,score:2610,closingHits:3,time:.01},o);
        },data);
        await id('resultCard:not([inert])').waitFor();
        assert.equal(await id('resultStars .star:not(.off)').count(),stars);
        await fit('resultCard');
      };
      await p.goto(url+'?preview=1',{waitUntil:'domcontentloaded',timeout:45000});
      await id('play').waitFor();await hook();
      if(retro)await p.locator('[data-theme=retro]').tap();
      // Confirm all menu goals using the actual tiles. Cancel should not make a round.
      if(width===390){
        for(let i=0;i<25;i++){
          if(i&&i%5===0)await tap('forward');
          const level=Math.floor(i/5)+1+'.'+(i%5+1);
          await p.locator('.tile[data-level="'+i+'"]').tap();
          await tap('play');await id('brief[open]').waitFor();
          assert.ok((await read('briefInfo')).includes(level));
          assert.ok((await read('briefGoal')).replace(/[\s,]/g,'').includes(''+await p.evaluate(i=>BalloonPop.levels[i].goals[0],i)));
          assert.equal(await id('brief button').count(),1);
          await fit('brief');
          const frame=()=>id('example').evaluate(c=>c.toDataURL());
          const first=await frame();await p.waitForTimeout(177);
          assert.ok(first!==(await frame()),'frozen animation '+level);
          if([2,5,12,15,20].includes(i))await shot('brief-'+level);
          await p.keyboard.press('Escape');
          await p.waitForFunction(()=>!document.querySelector('dialog[open]'));
          assert.equal(await p.evaluate(()=>!!window.current||!!localStorage.getItem('balloon-pop.preview.v1203.local.round')),false);
        }
        await tap('forward');await p.locator('.tile[data-level="0"]').tap();
        console.log('25 animated goals, no early start or save');
      }
      await tap('pickBoost');await fit('boostPicker');await shot('picker');
      assert.deepEqual(await id('storeStock b').allTextContents(),['×1','×1']);
      await tap('storeBack');await start();
      await p.waitForTimeout(430);
      const [x,y]=await p.evaluate(()=>{
        const pad=document.getElementById('field').getBoundingClientRect();
        const g=current,b=g.ball('bomb',g.w/2,g.h/2);
        b.vy=b.amp=0;
        Object.assign(g,{balls:[b],spawnIn:25,lives:1,bombHits:2,combo:14});
        return [pad.x+pad.width/2,pad.y+pad.height/2];
      });
      await p.touchscreen.tap(x,y);
      await id('boostRescue').waitFor();
      assert.deepEqual(await p.evaluate(()=>[current.lives,current.boost,current.boostPaid]),[0,'',false]);
      await tap('useHeart');
      assert.deepEqual(await p.evaluate(()=>[current.lives,current.combo,current.bombHits,current.boostPaid,current.rescued]),[1,0,3,true,true]);
      await shot('rescue');
      await tap('pause');await p.reload({waitUntil:'domcontentloaded',timeout:45000});
      await id('resume').waitFor();await hook();await tap('resume');
      await id('pause').waitFor();
      assert.equal(await id('brief').isVisible(),false);
      assert.ok(await p.evaluate(()=>current.rescued&&current.boostPaid));
      await finish({},3);await shot('heart');
      assert.match(await read('resultCard'),/3 ★/);
      assert.ok(await id('resultBoost').isHidden());
      await start('retry');await finish({emptyHits:2,closingHits:2},3);
      assert.ok(await id('resultBoost').isHidden());
      await start('retry');await finish({lostTargets:7,emptyHits:1},3);
      assert.match(await read('resultBoost'),/3 → 5 ★/);
      await tap('resultBoost');await tap('useNow');await id('resultCard:not([inert])').waitFor();await shot('errors');
      assert.equal(await id('resultStars .star:not(.off)').count(),5);
      assert.match(await read('resultCard'),/5 → 0/);
      assert.ok(await id('resultBoost').isHidden());
      await tap('retry');assert.match(await read('briefGoal'),/◆/);
      await tap('continue');await id('pause').waitFor();
      assert.ok(await p.evaluate(()=>current.challenge&&!current.boost));
      await tap('pause');await tap('leave');
      if(await id('abandon').isVisible())await tap('confirmAbandon');
      await id('play').waitFor();await tap('pickBoost');
      assert.deepEqual(await id('storeStock b').allTextContents(),['×0','×0']);await tap('storeBack');
      await p.locator('.tile[data-level="1"]').tap();
      await start();await finish({},0);
      await start('retry');await finish({},0);
      assert.ok(await id('resultBoost').isHidden());
      assert.match(await id('newRewards').textContent(),/1 заряду|1 of each/);
      await tap('back');await tap('pickBoost');
      assert.deepEqual(await id('storeStock b').allTextContents(),['×1','×1']);
      assert.deepEqual(errors,[]);
      console.log(width,height,locale,retro?'Retro':'Modern','boosts, restart, save, ◆, refill OK');
      await p.close();
    }
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
