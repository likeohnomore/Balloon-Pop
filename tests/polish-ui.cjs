// Run from the revision directory after node build.cjs. Prepared end states use
// isolated profiles. Touch events, navigation and the running clock are real.
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const offline=pathToFileURL('BalloonPop_Rev_12_05_13_Test.html').href;
const source=pathToFileURL('index.html').href;
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  const errors=[];
  async function visit(url,width=360,height=740){
    const p=await browser.newPage({viewport:{width,height},locale:'ru-RU',isMobile:true,hasTouch:true});
    p.setDefaultTimeout(15000);
    p.on('pageerror',err=>errors.push(err.message));
    await p.goto(url,{waitUntil:'domcontentloaded'});
    await p.locator('#app').waitFor();
    return p;
  }
  async function capture(p){
    await p.evaluate(()=>{
      const f=BalloonPop.Art.Field.prototype,draw=f.draw;
      f.draw=function(g,...args){if(g)window.current=g;return draw.call(this,g,...args)};
    });
  }
  try{
    // Reject a late decode from a cancelled trip into the holiday menu.
    const menu=await visit(offline+'?level=1.1');
    for(const cancel of [true,false]){
      await menu.reload();
      await menu.waitForFunction(()=>BalloonPop.sceneryImage('A.png'));
      await menu.evaluate(()=>{
        const h=HTMLImageElement.prototype,decode=h.decode;
        h.decode=function(){
          const ready=decode.call(this);
          return this.src===BalloonPop.inlineScenery['winter-0.webp']?
            ready.then(()=>new Promise(resolve=>window.release=()=>{h.decode=decode;resolve()})):ready;
        };
        window.painted=[];
        const c=CanvasRenderingContext2D.prototype,draw=c.drawImage;
        c.drawImage=function(image,...rest){
          if(this.canvas.id==='sky')painted.push(image.src===BalloonPop.inlineScenery['winter-0.webp']?'winter':'regular');
          return draw.call(this,image,...rest);
        };
      });
      await menu.tap('#winter');
      await menu.waitForFunction(()=>typeof window.release==='function');
      await menu.waitForTimeout(720);
      assert.deepEqual(await menu.evaluate(()=>painted),[]);
      assert(await menu.locator('#fadeSky').isHidden());
      if(cancel){
        await menu.tap('#holidayClose');
        await menu.waitForFunction(()=>!document.body.classList.contains('holiday'));
      }
      await menu.evaluate(()=>release());
      await menu.waitForTimeout(120);
      assert.equal(await menu.evaluate(()=>painted.includes('winter')),!cancel);
      if(!cancel)await menu.tap('#holidayClose');
    }
    const choose=async i=>{
      await menu.tap('#backdrop');
      assert.equal(await menu.locator('#sceneChoices button').count(),3);
      await menu.tap('#sceneChoices [data-style="'+i+'"]');
    };
    for(const i of [1,0,2])await choose(i);
    const regular=await menu.innerText('#backdropName');
    const toggle=async()=>{
      await menu.tap('#winter');await menu.tap('#holidayToggle');await menu.tap('#holidayClose');
      await menu.waitForFunction(()=>!document.querySelector('#holidayPanel').open);
      await menu.waitForTimeout(150);
    };
    await toggle();await choose(1);
    const winter=await menu.innerText('#backdropName');
    assert.notEqual(winter,regular);
    await toggle();assert.equal(await menu.innerText('#backdropName'),regular);
    await menu.reload();await toggle();assert.equal(await menu.innerText('#backdropName'),winter);
    await menu.close();
    console.log('Delayed and cancelled loads, 3 previews and separate scenery settings OK');

    const p=await visit(offline+'?winter=1',320,568);
    await capture(p);
    await p.tap('#seasonPlay');await p.tap('#continue');
    await p.waitForFunction(()=>current.balls.some(b=>b.type==='gold'&&b.y>80&&b.y<current.h-100));
    const [x,y]=await p.evaluate(()=>{
      const g=current,b=g.balls.find(b=>b.type==='gold'&&b.y>80&&b.y<g.h-100);
      const r=document.querySelector('#field').getBoundingClientRect();
      return [r.left+b.x*r.width/g.w,r.top+b.y*r.height/g.h];
    });
    await p.touchscreen.tap(x,y);
    await p.waitForFunction(()=>current.gathered===1);
    const time=await p.evaluate(()=>current.time);
    await p.reload();await p.locator('#resume').waitFor();
    const before=await p.innerText('#pauseCard');
    assert.match(before,/1 \/ 12/);
    await p.waitForTimeout(1120);
    assert.equal(await p.innerText('#pauseCard'),before);
    await capture(p);await p.tap('#resume');await p.waitForFunction(()=>window.current?.winter);
    assert(await p.evaluate(t=>current.chapter===0&&current.gathered===1&&current.lives===3&&
      current.time<=t+.1&&current.time>t-2,time));
    await p.setViewportSize({width:568,height:320});
    await p.locator('#resume').waitFor();await p.tap('#resume');
    await p.evaluate(()=>{current.gathered=12;current.finishDelay=.05});
    await p.tap('#winterNext');await p.locator('#brief').waitFor();
    assert(await p.evaluate(()=>document.body.classList.contains('holiday')&&!document.querySelector('#holidayPanel').open));
    assert.equal(await p.locator('#brief button:visible').count(),1);
    await p.tap('#continue');
    assert(await p.evaluate(()=>current.chapter===1));
    await p.tap('#pause');await p.tap('#leave');
    if(await p.locator('#confirmAbandon').isVisible())await p.tap('#confirmAbandon');
    await p.locator('#play').waitFor();
    assert(await p.evaluate(()=>!document.body.classList.contains('holiday')&&
      !Object.keys(localStorage).some(k=>k.endsWith('.winterRound'))));
    await p.close();
    console.log('Winter restore after tap, rotation, next stage and exit OK');

    for(const boost of [false,true]){
      const q=await visit(source+'?lang=ru',360,720);
      await capture(q);
      await q.tap('#play');await q.tap('#continue');
      await q.evaluate(useBoost=>{
        Object.assign(current,{score:7400,bestBurst:10,bestBolt:25,bombHits:Number(useBoost)});
        Object.assign(current.counters,{pops:84,chain:84,gold:11});
      },boost);
      if(boost){await q.tap('#resultBoost');await q.tap('#useNow')}
      await q.locator('#next').waitFor();
      await q.tap('#rewards');
      const use=q.locator('#newRewards .rewardUse').first();
      await use.tap();assert.match(await use.innerText(),/Выбрано/);
      await q.tap('#studioClose');await q.tap('#back');await q.tap('.tile[data-level="0"]');
      const play=async diamond=>{
        await q.tap(diamond?'#diamondMode':'#starMode');
        await q.tap('#play');await q.tap('#continue');
        assert.equal(await q.evaluate(()=>!!current.challenge),diamond);
        await q.evaluate(()=>{
          if(current.challenge){current.challenge.best=current.challenge.now=32}
          current.time=0;
        });
        await q.locator('#back').waitFor();assert(await q.locator('#resultBoost').isHidden());
        await q.tap('#back');await q.tap('.tile[data-level="0"]');
      };
      await play(false);await play(true);await play(false);
      await q.reload();await q.tap('.tile[data-level="0"]');
      assert.equal(await q.getAttribute('#starMode','aria-pressed'),'true');
      assert.match(await q.innerText('#target'),/7\s?200/);
      const saved=await q.evaluate(()=>JSON.parse(localStorage['balloon-pop.fair.v1203.local']).trials[0]);
      assert(saved.done&&saved.best===7400&&saved.stars===5);
      await q.close();
    }
    console.log('Rewards, first five with and without boost, ordinary replays before and after a diamond OK');
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
