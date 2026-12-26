// Browser checks for a returning player. These pages never use a real player profile.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const url=process.argv[2]||require('node:url').pathToFileURL('index.html').href;
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--mute-audio']});
 try{
  const p=await browser.newPage({viewport:{width:1366,height:768},locale:'ru'});
  p.setDefaultTimeout(11000);
  const errors=[];p.on('pageerror',err=>errors.push(err.message));
  p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url().slice(0,100)])});
  await p.clock.setFixedTime(new Date('2026-12-28T15:00:00'));
  await p.addInitScript(()=>{
    const Real=Audio;window.notes=[];
    window.Audio=class extends Real {constructor(...a){super(...a);window.notes.push(this)}};
  });
  const click=id=>p.locator('#'+id).click();
  const shot=async n=>{if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,n+'.png')})};
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:45000});await p.locator('#play').waitFor();
  await p.evaluate(()=>{
    const key='balloon-pop.'+(document.documentElement.hasAttribute('data-playtest')||location.search.includes('preview=1')?'preview.':'')+'v1203.local';
    localStorage.setItem(key+'.winter26','[12,8,22]');
  });
  await p.reload({waitUntil:'domcontentloaded'});await p.locator('#play').waitFor();
  await p.evaluate(()=>{
    const f=BalloonPop.Scenery.prototype,animate=f.animate;
    f.animate=function(dt){if(this.base.id==='sky')window.skyScene=this;return animate.call(this,dt)};
  });
  const music=playing=>p.waitForFunction(on=>notes.some(a=>a.loop&&a.readyState>=2&&a.paused!==on&&a.currentTime>0),playing);
  await click('winter');
  assert.equal(await p.locator('[data-stage][aria-pressed=true]').getAttribute('data-stage'),'3');
  await click('holidayToggle');await music(true);
  const volume=()=>p.evaluate(()=>notes.find(a=>a.loop).volume);
  const level=async v=>p.locator('#snowLevel').evaluate((el,n)=>{
    el.value=n;el.dispatchEvent(new Event('input'));el.dispatchEvent(new Event('change'));
  },v);
  assert.ok(await p.evaluate(()=>notes.find(a=>a.loop).duration>110));
  assert.equal(await volume(),.45*.55);
  await level(0);await music(false);
  await level(25);await music(true);assert.equal(await volume(),.25*.55);
  await click('holidayClose');
  await p.click('[data-theme=retro]');await music(false);
  assert.equal(await p.locator('body.holiday').count(),0);
  assert.ok(await p.evaluate(()=>!skyScene.active&&!skyScene.winter));
  await click('winter');assert.ok(await p.locator('#holidayToggle').isHidden());
  await click('holidayClose');
  await p.click('[data-theme=modern]');await music(true);
  await click('winter');assert.equal(await p.locator('#snowLevel').inputValue(),'25');
  await click('holidayMusic');await music(false);await click('holidayMusic');await music(true);
  await click('holidayClose');await shot('winter-home');
  await click('soundOpen');await music(false);
  assert.match(await p.locator('#snowMusic').innerText(),/Тихий снег/);
  assert.equal(await p.locator('#snowRange').inputValue(),'25');
  await p.locator('#snowRange').press('ArrowRight');
  await click('snowMusic');await click('soundExit');await music(false);
  await click('winter');
  assert.equal(await p.locator('#holidayMusic').getAttribute('aria-checked'),'false');
  await click('holidayMusic');assert.equal(await p.locator('#snowLevel').inputValue(),'30');
  await music(true);assert.equal(await volume(),.30*.55);
  await level(25);await click('holidayClose');
  await p.evaluate(()=>{
    const f=BalloonPop.Scenery.prototype,layout=f.layout;
    f.layout=function(...args){if(this.base.id==='sampleSky')window.sampleScene=this;return layout.apply(this,args)};
  });
  await click('studioOpen');
  assert.ok(await p.evaluate(()=>!!sampleScene.winter));
  await p.evaluate(()=>sampleScene.sleigh={age:0,wait:.001,blue:false});
  await p.waitForFunction(()=>sampleScene.sleigh.age>0);
  await click('studioClose');
  await click('mute');await music(false);await click('mute');await music(true);
  await click('music');await music(false);await click('music');await music(true);
  await click('play');await click('continue');await p.locator('#pause').waitFor();await music(true);
  assert.equal(await volume(),.25*.43);
  const cursor=async()=>p.locator('#field').evaluate(el=>getComputedStyle(el).cursor);
  assert.match(await cursor(),/22 22, crosshair/);
  await click('pause');await music(false);await click('resume');await music(true);
  await p.waitForFunction(()=>window.skyScene?.sleigh);
  assert.ok(await p.evaluate(()=>skyScene.sleigh.wait>35&&skyScene.sleigh.wait<=86));
  await p.evaluate(()=>Object.assign(skyScene.sleigh,{wait:.1,age:1.75,blue:false}));
  await p.waitForFunction(()=>skyScene.sleigh.age>2.12);
  await shot('santa');
  await p.evaluate(()=>skyScene.sleigh.age=9);
  await p.waitForFunction(()=>skyScene.sleigh.blue&&skyScene.sleigh.wait>=159);
  await p.evaluate(()=>Object.assign(skyScene.sleigh,{wait:.1,age:1.75}));
  await p.waitForFunction(()=>skyScene.sleigh.age>2.15);
  await shot('frost');
  await p.waitForFunction(()=>notes.some(a=>!a.loop&&a.duration>4&&a.currentTime>0));
  await click('pause');await click('leave');
  if(await p.locator('#abandon').isVisible())await click('confirmAbandon');
  await click('winter');await click('holidayToggle');await click('holidayClose');await music(false);
  await click('play');await click('continue');await p.locator('#pause').waitFor();
  assert.match(await cursor(),/20 20, crosshair/);
  assert.deepEqual(errors,[]);
  console.log('Legacy rewards, holiday score, previews, mute, pause, two flights, cooldown and cursor OK');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
