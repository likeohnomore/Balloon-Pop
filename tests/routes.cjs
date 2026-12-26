// Verify navigation with synthetic end-of-round states, not gameplay feasibility.
// Run in disposable profiles on the ordinary (locked) version of the game.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=process.argv[2]||require('node:url').pathToFileURL('index.html').href;

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--mute-audio']});
  try{
    for(const [width,height,stars,rounds,detour] of [[568,320,5,5],[320,568,1,5],[390,844,5,25],[390,844,5,25,true]]){
      const p=await browser.newPage({viewport:{width,height},locale:'ru-RU',hasTouch:true,isMobile:true,reducedMotion:'reduce'});
      const tap=async id=>{
        await p.locator('#'+id).tap();
        if(await p.locator('#brief[open]').count())await p.locator('#continue').tap();
      }, errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      p.setDefaultTimeout(7500);
      await p.goto(url,{waitUntil:'domcontentloaded'});
      await p.locator('#play').waitFor();
      await p.evaluate(()=>{
        const f=BalloonPop.Art.Field.prototype,draw=f.draw;
        f.draw=function(g,...args){if(g)window.current=g;return draw.call(this,g,...args)};
      });
      await tap('play');
      const order=Array.from({length:rounds},(_,i)=>i);
      if(detour)order.push(...order.splice(19,1)); // Visit the festival before the mountain final.
      for(const [step,i] of order.entries()){
        await p.waitForFunction(i=>window.current?.level===i&&current.time>0,i);
        await p.evaluate(n=>{
          const g=current,goal=g.config.goals[n-1];
          if(['score','survive'].includes(g.config.task))g.score=goal;
          else g.counters[g.config.task]=goal;
          g.closingHits=4;g.time=.015;
        },stars);
        await p.locator('#resultCard:not([inert])').waitFor();
        assert.equal(await p.locator('#resultStars .star:not(.off)').count(),stars);
        assert.equal(await p.evaluate(()=>document.activeElement.id),'resultTitle');
        const clipped=await p.evaluate(()=>{
          const panel=document.getElementById('resultCard').getBoundingClientRect();
          return [...document.querySelectorAll('#resultActions button')].filter(el=>{
            if(!el.getClientRects().length)return false;
            const r=el.getBoundingClientRect();
            return r.bottom>panel.bottom||r.top<panel.top||r.left<panel.left||r.right>panel.right;
          }).map(el=>el.id);
        });
        assert.deepEqual(clipped,[],width+'px level '+(i+1)+' clipped buttons: '+clipped);
        if(i===0){await tap('rewards');await tap('studioClose')}
        const complete=step===24;
        assert.equal(await p.locator('#resultTitle').innerText()==='Все уровни пройдены!',complete);
        if(complete){
          assert.ok(await p.locator('#next').isHidden());
          assert.ok(await p.locator('#worldRoute').isHidden());
          assert.equal(await p.locator('#back.primary').textContent(),'К карте');
          await tap('retry');
          await p.waitForFunction(()=>current.time>0);
          await p.evaluate(()=>{current.score=6000;current.closingHits=4;current.time=.015});
          await p.locator('#resultCard:not([inert])').waitFor();
          assert.notEqual(await p.locator('#resultTitle').innerText(),'Все уровни пройдены!');
          assert.ok(await p.locator('#back.secondary').isVisible());
          if(detour)assert.doesNotMatch(await p.locator('#next').textContent(),/Новый мир/);
        }else if(detour&&i===18)await tap('worldRoute');
        else if(detour&&i===24){
          await tap('back');await tap('prev');
          await p.locator('.tile[data-level="19"]').tap();await tap('play');
        }else if(step<rounds-1)await tap('next');
      }
      if(stars===1){
        assert.match(await p.locator('#summary').textContent(),/7 ★/);
        await tap('worldRoute');
        await p.locator('#play').waitFor();
        assert.equal(await p.locator('.tile[aria-pressed=true]').getAttribute('data-level'),'0');
      }else await p.keyboard.press('Escape');
      await p.locator('#play').waitFor();
      assert.deepEqual(errors,[]);await p.close();
      console.log(width+'×'+height,rounds,'levels,',stars,'star(s), routes OK',detour?'4.5 last':'');
    }
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
