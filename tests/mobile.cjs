// Optional Playwright smoke tests. Uses isolated profiles, no real player data.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const url=process.argv[2]||require('node:url').pathToFileURL('index.html').href;
const out=process.env.SHOTS;
if(out)fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--mute-audio']});
 const errors=[];
 try{
  for(const [width,height,lang,retro] of [[390,844,'ru',false],[320,568,'en',true],[844,390,'ru',false],[1366,768,'en',false]]){
   const touch=width<1000;
   const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:true,locale:lang,deviceScaleFactor:touch?3:1});
   page.setDefaultTimeout(16000);
   page.on('pageerror',e=>errors.push(e.message));
   page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])});
   const shot=async n=>{if(out)await page.screenshot({scale:'css',path:path.join(out,width+'-'+n+'.png')})};
   const tap=async selector=>page.locator(selector).tap();
   await page.goto(url+'?preview=1&level=1.1',{waitUntil:'domcontentloaded',timeout:45000});
   await page.locator('#play').waitFor();
   if(retro)await tap('[data-theme=retro]');
   await page.evaluate(()=>{
     const field=BalloonPop.Art.Field.prototype,draw=field.draw;
     field.draw=function(g,...args){window.current=g;return draw.call(this,g,...args)};
     const s=BalloonPop.Sound.prototype,play=s.play;
     s.play=function(...args){window.sound=this;return play.apply(this,args)};
   });
   await tap('#play');await tap('#continue');await page.waitForTimeout(500);
   const area=await page.locator('#field').boundingBox();
   const button=await page.locator('#pause').boundingBox();
   if(touch)assert.ok(button.y+button.height<=area.y,'Pause overlaps the field');
   const pos=await page.evaluate(()=>{const g=window.current,b=g.balls[0];return [b.x/g.w,b.y/g.h]});
   await page.touchscreen.tap(area.x+area.width*pos[0],area.y+area.height*pos[1]);
   assert.equal(await page.evaluate(()=>current.counters.pops),1);
   await page.evaluate(()=>{
     const g=window.current;
     const b=BalloonPop.Bench.prepare(g,30);g.input(b.x,b.y);
   });
   await page.waitForTimeout(240);await shot('chain');
   assert.equal(await page.evaluate(()=>current.counters.pops),30);
   assert.ok(await page.evaluate(()=>sound.voices.size<65));
   if(!retro)assert.ok(await page.evaluate(()=>sound.samples.size>=5),'Missing prepared audio');
   if(touch){
     await page.setViewportSize({width:height,height:width});
     await page.locator('#resume').waitFor();
   }else await tap('#pause');
   const stopped=await page.evaluate(()=>[current.time,current.score,current.bursts.length]);
   await page.waitForTimeout(350);
   assert.deepEqual(await page.evaluate(()=>[current.time,current.score,current.bursts.length]),stopped);
   assert.ok(await page.evaluate(()=>sound.silent&&sound.voices.size===0));
   await tap('#resume');await page.waitForTimeout(260);
   assert.ok(await page.evaluate(()=>!sound.silent&&current.score===2120));
   await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
   await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
   await page.locator('#resume').waitFor();await page.reload();
   await page.locator('#play').waitFor(); // explicit level URL bypasses suspended test games
   const snapshot=await page.evaluate(()=>localStorage.getItem('balloon-pop.preview.v1203.local.round'));
   assert.equal(JSON.parse(snapshot).score,2120);
   await page.setViewportSize({width,height});
   await page.goto(url+'?preview=1&stress=1',{waitUntil:'domcontentloaded',timeout:45000});
   await page.locator('#measure[open]').waitFor();await page.waitForTimeout(380);await shot('prompt');
   await tap('#measure .primary');
   await page.waitForTimeout(600);await shot('board');
   await page.locator('#measure[open] section').first().waitFor();
   assert.deepEqual(await page.locator('#measure section h3').allTextContents().then(a=>a.map(s=>s.match(/\d+ \/ \d+/)[0])),['30 / 30','100 / 100']);
   await page.waitForTimeout(360);await shot('result');
   const bounds=await page.locator('#measure .secondary').boundingBox();
   assert.ok(bounds.y+bounds.height<=height,'Menu button is off screen');
   console.log(width,await page.locator('#measure section b').allTextContents());
   assert.equal(await page.evaluate(()=>localStorage.getItem('balloon-pop.preview.v1203.local.round')),snapshot);
   await tap('#measure .primary');await tap('#pause');
   await page.locator('#measure[open]').waitFor();assert.equal(await page.locator('#measure section').count(),0);
   await tap('#measure .secondary');await page.locator('#play').waitFor();
   await page.close();
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
