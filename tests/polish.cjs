// Run on a regular release in a disposable Chrome profile. The first pop uses the
// live balloon. Later scenarios set up specific in-round states for UI checks.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const url=process.argv[2]||require('node:url').pathToFileURL('index.html').href;
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--mute-audio']});
  const errors=[];
  try{
    async function open(w,h,date='2026-12-26',lang='ru'){
      const page=await browser.newPage({viewport:{width:w,height:h},locale:lang,hasTouch:true,isMobile:true,reducedMotion:'reduce'});
      page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
      page.setDefaultTimeout(9500);
      await page.clock.setFixedTime(new Date(date+'T12:00:00'));
      await page.goto(url,{waitUntil:'domcontentloaded',timeout:45000});
      const by=id=>page.locator('#'+id),tap=id=>by(id).tap(),read=id=>by(id).innerText();
      const shot=async n=>{if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,n+'.png')})};
      async function observe(){
        await by('play').waitFor();
        await page.evaluate(()=>{
          const f=BalloonPop.Art.Field.prototype,draw=f.draw;
          f.draw=function(g,...args){window.game=g;window.pad=this;return draw.call(this,g,...args)};
        });
      }
      await observe();
      const result=async()=>{
        await page.locator('#resultCard:not([inert]):visible, #skipHeart:visible').first().waitFor();
        if(await by('skipHeart').isVisible())await tap('skipHeart');
        await by('resultCard:not([inert])').waitFor();
      };
      const play=async id=>{await tap(id);await tap('continue');await by('pause').waitFor();await page.waitForFunction(()=>window.game&&!game.ended)};
      const change=async data=>page.evaluate(values=>{
        game.balls=[];game.spawnIn=25;Object.assign(game,values);
      },data);
      const pop=async type=>{
        const point=await page.evaluate(type=>{
          const rect=document.querySelector('#field').getBoundingClientRect();
          const b=game.balls.find(o=>o.type===type);
          const x=rect.left+b.x*rect.width/game.w,y=rect.top+b.y*rect.height/game.h;
          if(type==='normal')return {x,y};
          // Use one frame for both reading and touching a rapidly pulled target.
          document.elementFromPoint(x,y).dispatchEvent(new PointerEvent('pointerdown',{
            clientX:x,clientY:y,button:0,pointerType:'touch',bubbles:true,cancelable:true
          }));
        },type);
        if(point)await page.touchscreen.tap(point.x,point.y);
      };
      return {page,by,tap,read,shot,observe,play,change,result,pop};
    }
    for(const [w,h,retro,gift,season] of [
      [568,320,true,true,true],[844,390,true,false,true],[960,510,true,true,true],
      [960,511,true,false,true],[568,320,true,false,false],[568,320,false,true,true],[844,390,false,false,true]
    ]){
      const {page,by,tap,read,shot,play,pop}=await open(w,h,season?'2026-12-26':'2027-01-17');
      if(retro)await page.locator('[data-theme=retro]').tap();
      assert.equal(await by('winter').isVisible(),season);
      if(season)assert.match(await read('giftLabel'),/12 заданий/);
      assert.doesNotMatch(await read('worldNum'),/◆/);
      assert.ok((await by('target').boundingBox()).height>=35);
      if(gift){
        await tap('winter');await by('seasonPlay').waitFor();
        assert.match(await read('seasonPlay'),/задание 1/i);
        await tap('holidayClose');assert.ok(await by('giftLabel').isHidden());
      }
      const fits=async()=>{
        assert.ok(await by('holidayPanel').isHidden());
        const box=await by('field').boundingBox();
        assert.ok(box.y>0&&box.height>140&&box.y+box.height<=(await page.evaluate(()=>innerHeight))+1,JSON.stringify(box));
      };
      await play('play');await fits();
      await page.waitForFunction(()=>game.balls.some(b=>b.type==='normal'&&b.y<550));
      await pop('normal');assert.equal(await page.evaluate(()=>game.score),10);
      if(w===568&&gift){
        if(retro)await shot('retro-horizontal');
        for(const [width,height] of [[h,w],[w,h]]){
          await page.setViewportSize({width,height});await by('resume').waitFor();await tap('resume');
          await by('pause').waitFor();await fits();
        }
      }
      await page.close();
      console.log(w,h,retro?'Retro':'Modern',gift?'after gift':'cold start','field and first hit OK');
    }

    for(const lang of ['ru','en'])for(const theme of ['modern','retro']){
      const {page,by,tap,shot}=await open(568,320,'2026-12-26',lang);
      if(theme==='retro')await page.locator('[data-theme=retro]').tap();
      await tap('zen');
      for(const [width,height] of [[568,320],[640,360],[844,390]]){
        await page.setViewportSize({width,height});
        // A locator tap would scroll a clipped play button into view automatically.
        const point=await by('play').evaluate(el=>{
          const box=el.getBoundingClientRect(),panel=el.closest('.choose');
          const rect=panel.getBoundingClientRect(),x=box.x+box.width/2,y=box.y+box.height/2;
          return panel.scrollTop===0&&box.top>=rect.top&&box.bottom<=Math.min(rect.bottom,innerHeight)
            &&el.contains(document.elementFromPoint(x,y))?{x,y}:null;
        });
        assert.ok(point,[lang,theme,width,'Zen play button clipped'].join(' '));
        if(width===568&&lang==='ru')await shot('zen-'+theme);
        await page.touchscreen.tap(point.x,point.y);
        await page.waitForFunction(()=>window.game?.zen&&document.querySelector('#arena').classList.contains('live'));
        await tap('pause');await tap('leave');await by('play').waitFor();
      }
      await page.close();
    }
    console.log('Zen starts without scrolling at 568, 640 and 844 px in both languages and styles');

    const {page:p,by,tap,read,shot,play,result,change,pop}=await open(390,844);
    await play('play');
    await p.evaluate(()=>{
      game.spawnIn=25;game.balls=[];game.spawnPulse();
      for(const b of game.balls)b.y-=225;
    });
    await p.waitForFunction(()=>pad.teach&&game.balls.some(o=>o.type==='vortex'));
    await pop('vortex');
    await p.waitForFunction(()=>game.balls.some(o=>o.type==='pulse'&&o.pull));
    await pop('pulse');
    assert.ok(await p.evaluate(()=>!pad.teach&&game.bestBurst>1));
    await change({score:500,bombHits:3,lives:0});await result();
    assert.match(await read('summary'),/сохранили 1 ★/);
    assert.doesNotMatch(await read('resultCard'),/Жизни закончились/);
    await play('retry');
    assert.ok(await p.evaluate(()=>!pad.teach));
    await change({score:30,lives:0,bombHits:3});await result();
    assert.equal((await read('resultCard')).match(/Жизни закончились/g).length,1);
    assert.match(await read('summary'),/470/);
    await play('retry');
    await change({score:3100,emptyHits:1,time:8,closingHits:1,slow:2});
    await p.waitForFunction(()=>document.querySelector('#closing').textContent.includes('1 из 3'));
    assert.match(await read('questText'),/3 ★ есть · ещё 1 ★/);
    const hud=await by('hud').boundingBox();
    assert.ok((await by('slow').boundingBox()).y>=hud.y+hud.height-1);
    await change({time:6,closingHits:3,emptyHits:0});
    await p.waitForFunction(()=>document.querySelector('#closing').textContent.includes('3 из 3 ✓'));
    assert.match(await read('questText'),/Для 5 ★ не упускайте цели/);
    await shot('closing-hits');
    await change({lostTargets:1});
    await p.waitForFunction(()=>document.querySelector('#questText').textContent.includes('Для 4 ★'));
    assert.doesNotMatch(await read('questText'),/5 ★/);
    await change({time:.02,lostTargets:0});await result();
    assert.match(await read('diamondResult'),/◆/);
    assert.match(await read('rewards'),/Все награды/);
    assert.ok(await by('equipPrize canvas').isVisible());
    await tap('equipPrize');
    assert.ok(await by('equipPrize').isDisabled());
    await tap('rewards');assert.match(await read('newRewards'),/Хром/);
    await p.locator('#tabs [data-tab="0"]').tap();
    await p.locator('#choicesGrid [data-id="1"]').tap();
    await tap('studioClose');
    await by('equipPrize:enabled').waitFor();
    assert.match(await read('equipPrize'),/Применить · Хром/);
    assert.ok(await by('equipPrize canvas').isVisible());
    await shot('prize-refreshed');
    await tap('equipPrize');
    assert.match(await read('equipPrize'),/Выбрано · Хром/);
    assert.ok(await by('equipPrize').isDisabled());
    await tap('back');assert.match(await read('worldNum'),/◆ 0\/25/);
    await play('play');
    await change({score:2100,emptyHits:4});
    await p.waitForFunction(()=>document.querySelector('#mission').textContent.includes('◆')&&document.querySelector('#mission').textContent.includes('32'));
    assert.match(await read('closing'),/Доживите/);
    assert.doesNotMatch(await read('hud'),/1000|Макс\.|9 с ·/);
    assert.doesNotMatch(await read('closing'),/попадания/);
    await change({time:.02});await result();
    await play('next');
    await p.evaluate(()=>{game.counters.pops=44;game.closingHits=3;game.time=.02});
    await result();await play('next');
    await change({score:900,bombHits:3,lostTargets:0,lives:0,counters:{pops:12,gold:12,chain:9}});
    await result();await shot('precision-summary');
    const stats=by('resultCard').locator('.runStats span').last();
    assert.match(await stats.textContent(),/Ошибки3/);
    assert.match(await read('resultCard'),/Промахи 0 · Черепа 3 · Улетело целей 0/);
    await play('retry');
    await change({score:900,emptyHits:1,bombHits:1,lostTargets:2,time:.02});
    await result();assert.match(await stats.textContent(),/Ошибки4/);
    await tap('back');await p.locator('.tile[data-level="3"]').tap();await play('play');
    await p.evaluate(()=>{game.counters.chain=14;game.time=.02});
    await result();assert.match(await read('next'),/Завершить долину/i);
    assert.ok(await by('worldRoute').isVisible());
    await play('next');
    await change({score:4920,time:29,lostTargets:10});
    await p.waitForFunction(()=>document.querySelector('#closing').textContent.includes('Доживите'));
    assert.doesNotMatch(await read('hud'),/Новый рекорд/);
    await shot('final-pending');
    await change({lives:0,bombHits:4});await result();
    assert.match(await read('summary'),/хотя бы одну жизнь/);
    assert.doesNotMatch(await read('summary'),/Новый рекорд/);
    assert.equal(await by('resultStars').locator('.star:not(.off)').count(),0);
    await play('retry');
    await change({score:4920,lostTargets:10,time:.02});await result();
    assert.match(await read('summary'),/Новый рекорд/);
    await play('retry');
    await change({score:5000,lostTargets:10,time:15});
    await p.waitForFunction(()=>document.querySelector('#closing').textContent.includes('Доживите'));
    await change({lives:0});await result();
    assert.match(await read('summary'),/Рекорд 4920/);
    await tap('back');await tap('daily');await play('play');
    await change({score:16000,time:.02});await result();
    await play('retry');await change({score:15470});
    await p.waitForFunction(()=>document.querySelector('#earned').textContent.includes('530'));
    await p.close();
    console.log('Pair, score, star limits, accuracy, rewards, both routes, survival and daily record OK');

    const winter=await open(320,568);
    await winter.tap('winter');await winter.play('seasonPlay');
    assert.match(await winter.read('mission'),/★ 0 из 12/);
    assert.equal(await winter.read('earned'),'Этап 1');
    await winter.page.evaluate(()=>{
      const k='balloon-pop.v1203.local.winter26plus';
      localStorage.setItem(k,JSON.stringify(BalloonPop.Winter.chapters.slice(0,2).map(q=>q.goal)));
    });
    await winter.page.reload();await winter.observe();
    await winter.tap('winter');await winter.play('seasonPlay');
    await winter.change({gathered:22,finishDelay:0});await winter.result();
    await winter.tap('seasonReward');await winter.page.waitForFunction(()=>game.zen);
    await winter.tap('pause');assert.match(await winter.read('pauseTip'),/Полярная ночь/);
    await winter.page.evaluate(()=>{
      const k='balloon-pop.v1203.local.winter26plus';
      localStorage.setItem(k,JSON.stringify(BalloonPop.Winter.chapters.slice(0,11).map(q=>q.goal)));
    });
    await winter.page.reload();await winter.observe();
    await winter.tap('winter');await winter.play('seasonPlay');
    await winter.change({gathered:36,finishDelay:0});await winter.result();
    assert.ok(await winter.by('treeCard').isVisible());
    assert.ok(await winter.by('treeCard').evaluate(el=>{
      const c=el.getContext('2d');
      return c.getImageData(380,77,1,1).data[3]>0&&c.getImageData(380,505,1,1).data[3]>0;
    }));
    await winter.tap('seasonReward');await winter.by('play').waitFor();
    assert.ok(await winter.page.locator('body.holiday').count());
    await winter.page.clock.setFixedTime(new Date('2027-01-17T12:00:00'));
    await winter.page.reload();await winter.by('play').waitFor();
    assert.ok(await winter.page.locator('body.holiday').count());
    await winter.page.close();
    console.log('Winter counters, Polar night shortcut, tree and year-round winter OK');
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
