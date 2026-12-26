// Playwright + Chrome. Independent profiles, no saved stars or manual level unlocks.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const url=process.argv[2]||require('node:url').pathToFileURL('index.html').href;
const out=process.env.SHOTS;
if(out)fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--mute-audio']});
 try{
 for(const [width,height,lang,retro] of [[320,568,'ru',false],[844,390,'ru',false],[390,844,'en',true],[1366,768,'ru',false]]){
   const touch=width<1000,p=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:true,locale:lang,reducedMotion:'reduce'});
   const errors=[];p.setDefaultTimeout(7500);
   p.on('pageerror',err=>{errors.push(err.message);console.error(err.message.slice(0,200))});
   const by=id=>p.locator('#'+id), tap=async id=>{
     await by(id).tap();
     if(await by('brief[open]').count())await by('continue').tap();
   }, shown=async id=>by(id).waitFor();
   const active=()=>p.evaluate(()=>document.activeElement.id);
   const shot=async n=>{if(out)await p.screenshot({path:path.join(out,width+'-'+n+'.png'),scale:'css'})};
   const fits=async id=>{
     const ok=await by(id).evaluate(el=>{
       const {left,right,top,bottom,width:w,height:h}=el.getBoundingClientRect();
       return w>0&&h>0&&left>=-1&&right<=innerWidth+1&&top>=-1&&bottom<=innerHeight+1&&
         el.contains(document.elementFromPoint(left+w/2,top+h/2));
     });
     assert.ok(ok,width+' '+id+' is off screen or covered');
   };
   await p.goto(url,{waitUntil:'domcontentloaded',timeout:45000});await shown('play');
   await p.evaluate(()=>{
     const f=BalloonPop.Art.Field.prototype,draw=f.draw;
     f.draw=function(g,...rest){if(g)window.current=g;return draw.call(this,g,...rest)};
   });
   if(retro)await p.locator('[data-theme=retro]').tap();
   await shot('menu');
   for(const id of ['play','help','studioOpen','target','prev','forward'])await fits(id);
   assert.equal(await p.locator('.tile.locked').count(),4,'use the regular profile');
   await tap('prev');await shot('locked');
   assert.match(await by('play').innerText(),/1\.1/);await tap('play');
   assert.equal(await p.locator('.tile[aria-pressed=true]').getAttribute('data-level'),'0');
   await p.locator('.tile').last().tap();await tap('play');assert.ok(await by('menu').isVisible());
   await tap('target');await shown('helpGoals');await shot('goals');
   await fits('ok');await fits('close');assert.equal(await active(),'goalsTab');
   await p.keyboard.press('ArrowRight');await shown('helpBalls');
   assert.ok(await p.locator('[data-ball]').first().evaluate(c=>c.width>1));
   await by('helpBody').evaluate(el=>el.scrollTop=el.scrollHeight);await shot('guide');
   await fits('ok');await fits('close');await p.keyboard.press('Escape');
   assert.equal(await active(),'target');
   await tap('help');await shown('helpBalls');await tap('ok');
   assert.equal(await active(),'help');
   if(!retro){
     await tap('soundOpen');await shown('soundExit');
     await by('soundPanel').evaluate(el=>el.scrollTop=el.scrollHeight);await fits('soundExit');await shot('sound');
     await tap('soundExit');await tap('soundOpen');assert.equal(await by('soundPanel').evaluate(el=>el.scrollTop),0);
     await p.keyboard.press('Escape');
   }
   await tap('studioOpen');await p.locator('#tabs [data-tab="3"]').tap();
   await by('studio').evaluate(el=>el.scrollTop=el.scrollHeight);await fits('studioClose');await shot('studio');
   await tap('studioClose');await tap('play');await shown('pause');
   const point=await p.evaluate(()=>{
     const b=current.balls[0],r=document.getElementById('field').getBoundingClientRect();
     return [r.left+b.x*r.width/current.w,r.top+b.y*r.height/current.h];
   });
   await p.touchscreen.tap(...point);
   await tap('pause');await shown('resume');assert.equal(await active(),'resume');
   const before=await p.evaluate(()=>[current.score,current.time]);assert.ok(before[0]>0);
   await shot('pause');await fits('resume');await fits('leave');await fits('restart');
   await tap('leave');await shown('abandon');await shot('confirm');await p.keyboard.press('Escape');
   await shown('resume');assert.deepEqual(await p.evaluate(()=>[current.score,current.time]),before);
   await tap('restart');await tap('confirmAbandon');await shown('pause');assert.equal(await p.evaluate(()=>current.score),0);
   await p.keyboard.press('Escape');await shown('resume');
   await p.keyboard.press('KeyP');await shown('pause');
   await p.evaluate(()=>{
     Object.defineProperty(document,'hidden',{value:true,configurable:true});
     document.dispatchEvent(new Event('visibilitychange'));
     delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));
   });
   await shown('resume');await tap('resume');await shown('pause');
   await p.evaluate(()=>window.dispatchEvent(new Event('blur')));await shown('resume');
   await p.evaluate(()=>window.dispatchEvent(new Event('focus')));await tap('leave');
   if(await by('abandon').isVisible())await tap('confirmAbandon');
   await shown('play');await tap('daily');await tap('history');await tap('older');
   await by('archive').evaluate(el=>el.scrollTop=el.scrollHeight);await fits('archiveClose');
   await p.locator('#days button').last().tap();
   const name=await by('extra').innerText();await tap('campaign');await tap('daily');assert.equal(await by('extra').innerText(),name);
   await tap('play');await shown('pause');const day=await p.evaluate(()=>current.daily.day);
   await tap('pause');await tap('restart');await shown('pause');assert.equal(await p.evaluate(()=>current.daily.day),day);
   await tap('pause');await tap('leave');await shown('history');await tap('today');assert.notEqual(await by('extra').innerText(),name);
   await tap('endless');await tap('waveHelp');await shown('helpGoals');await tap('ok');
   await tap('play');await tap('pause');await tap('leave');await tap('zen');await tap('zenNext');
   await p.focus('#quiet');await p.keyboard.press('Space');assert.ok(await by('quiet').isChecked());
   await tap('play');await shown('quietPause');await p.touchscreen.tap(width-16,18);
   await shown('resume');assert.ok(!await by('restart').isVisible());await tap('leave');
   await shown('play');assert.deepEqual(errors,[]);await p.close();
   console.log(width+'x'+height,lang,retro?'Retro':'Modern','navigation OK');
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
