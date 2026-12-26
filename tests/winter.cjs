// Run with Playwright + Chrome in fresh profiles. Accelerate the clock between taps,
// using the real spawn, hit testing, chain reactions and reward screens.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const url=process.argv[2]||require('node:url').pathToFileURL('index.html').href;
const out=process.env.SHOTS;
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--mute-audio']});
 try{
 for(const [width,height,lang,retro] of [[390,844,'ru',false],[568,320,'ru',false],[320,568,'en',true],[1366,768,'ru',false]]){
   const touch=width<1000,p=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:true,locale:lang,reducedMotion:'reduce'});
   const errors=[];
   p.setDefaultTimeout(9500);
   p.on('pageerror',err=>{errors.push(err.message);console.log(String(err).slice(0,200))});
   const by=id=>p.locator('#'+id), tap=async id=>{
     await by(id).tap();
     if(await by('brief[open]').count())await by('continue').tap();
   }, shown=id=>by(id).waitFor();
   const shot=async n=>{if(out)await p.screenshot({path:path.join(out,width+'-'+n+'.png'),scale:'css'})};
   const date=day=>p.clock.setFixedTime(new Date(day+'T12:00:00'));
   const load=async()=>{await p.goto(url,{waitUntil:'domcontentloaded',timeout:45000});await shown('play')};
   await date('2026-12-24');await load();
   const preview=await p.evaluate(()=>document.documentElement.hasAttribute('data-playtest')||location.search.includes('preview=1'));
   await p.evaluate(()=>{
     const f=BalloonPop.Art.Field.prototype,draw=f.draw;
     f.draw=function(g,...rest){if(g)window.current=g;return draw.call(this,g,...rest)};
   });
   if(retro)await p.locator('[data-theme=retro]').tap();
   const initial=await by('play').boundingBox();
   await tap('winter');await shown('parcels');await shot('start');
   if(retro){
     for(const id of ['holidayToggle','holidayMusic','snowMix'])assert.equal(await by(id).isVisible(),false);
   }else await tap('holidayToggle');
   await tap('holidayClose');
   assert.equal(await p.locator('body.holiday').count(),Number(!retro));
   assert.deepEqual(await by('play').boundingBox(),initial);
   assert.equal(await p.locator('#modes button').count(),4);
   await shot('holiday');
   await tap('winter');
   assert.equal(await p.locator('#parcels button:disabled').count(),11);
   const total=width===390||width===320?12:3;
   for(let i=0;i<total;i++){
     assert.equal(await p.locator('#parcels [aria-pressed=true]').getAttribute('data-stage'),String(i));
     assert.ok(await by('seasonPlay').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight));
     await tap('seasonPlay');await shown('pause');
     await p.waitForFunction(i=>window.current?.chapter===i&&current.time>0&&!current.ended,i);
     if(!i){
       await tap('pause');await tap('restart');await shown('pause');
       await p.waitForFunction(()=>window.current?.balls.length>0);
       await p.evaluate(()=>current.time=.001);await shown('resultCard:not([inert])');
       assert.equal(await by('equipPrize').isVisible(),false);assert.equal(await by('winterNext').isVisible(),false);
       await tap('retry');await p.waitForFunction(()=>window.current?.time>30);
     }
     const stats=await p.evaluate(()=>{
       const g=current;
       for(let n=0;n<5500&&!g.ended;n++){
         g.step(1/120);
         if(n%36===0){
           const live=g.balls.filter(b=>b.type!=='bomb'&&b.y<g.h-b.r&&b.y>b.r);
           const b=live.find(b=>b.type===g.winter.ball)||
             ([5,6,10].includes(g.chapter)?live[0]:g.chapter===8?live.find(b=>b.type==='gold'):null);
           if(b)g.input(b.x,b.y);
         }
       }
       return [g.gathered,g.winter.goal,Math.round(g.elapsed)];
     });
     assert.equal(stats[0],stats[1]);
     await shown('resultCard:not([inert])');await shot('win'+i);
     assert.ok(await by('winterNext').isVisible());
     if([0,1,5,8].includes(i)){await tap('equipPrize');assert.ok(await by('equipPrize').isDisabled())}
     await tap('winterNext');await shown('seasonPlay');await shot('tree'+(i+1));
   }
   await shot('complete');await tap('holidayClose');await tap('zen');await tap('zenPrev');
   assert.match(await by('zenNav').innerText(),/Полярная ночь|Polar night/);
   await tap('play');await shown('pause');await tap('pause');await tap('leave');
   await date('2027-01-15');await p.reload();await shown('play');
   assert.equal(await by('winter').isVisible(),preview||!retro&&total===12);
   assert.equal(await p.locator('body.holiday').count(),Number(!retro&&(preview||total===12)));
   await tap('studioOpen');
   const choice=async (tab,id)=>{
     await p.locator('#tabs [data-tab="'+tab+'"]').tap();
     assert.equal(await p.locator('#choicesGrid [data-id="'+id+'"]').getAttribute('aria-pressed'),'true');
   };
   await choice(0,total===12?9:8);await shot('skin');await choice(1,total===12?6:5);await shot('snowflakes');
   await tap('studioClose');await tap('zen');
   assert.match(await by('zenNav').innerText(),/Полярная ночь|Polar night/);
   await tap('zenNext');assert.doesNotMatch(await by('zenNav').innerText(),/Полярная ночь|Polar night/);
   await tap('zenPrev');assert.match(await by('zenNav').innerText(),/Полярная ночь|Polar night/);
   await tap('daily');await tap('play');await shown('pause');await tap('pause');await tap('leave');
   await tap('campaign');await tap('play');await shown('pause');await tap('pause');await tap('leave');
   assert.deepEqual(errors,[]);await p.close();
   console.log(width+'x'+height,lang,retro?'Retro':'Modern','winter, persistence and Zen OK');
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
