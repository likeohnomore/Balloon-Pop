// From the revision root after node build.cjs. All state belongs to temporary
// Chrome contexts. Optional first argument is the directory for screenshots.
'use strict';
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const source=pathToFileURL('index.html').href;
const test=pathToFileURL('BalloonPop_Rev_12_05_13_Test.html').href;
const output=process.argv[2];
if(output)fs.mkdirSync(output,{recursive:true});
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  const errors=[];
  async function visit(url,width=390,height=844,lang='ru'){
    const p=await browser.newPage({viewport:{width,height},locale:lang,hasTouch:true,isMobile:true});
    p.setDefaultTimeout(15500);
    p.on('pageerror',err=>errors.push(err.message));
    await p.goto(url+(url.includes('?')?'&':'?')+'lang='+lang,{waitUntil:'domcontentloaded'});
    await p.locator('#play').waitFor();
    return p;
  }
  async function hook(p){
    await p.evaluate(()=>{
      const f=BalloonPop.Art.Field.prototype,draw=f.draw;
      f.draw=function(g,...args){if(g)window.game=g;return draw.call(this,g,...args)};
    });
  }
  async function start(p,button='play'){
    await hook(p);
    await p.tap('#'+button);
    await p.tap('#continue');
    await p.waitForFunction(()=>window.game?.elapsed>.15);
  }
  async function save(p,key){
    if(output)await p.screenshot({path:path.join(output,key+'.png')});
  }
  async function fit(p,selectors){
    const bad=await p.evaluate(selectors=>Array.from(document.querySelectorAll(selectors)).filter(o=>{
      const r=o.getBoundingClientRect();
      return r.width&&(r.left< -1||r.right>innerWidth+1||r.bottom>innerHeight+1||r.top< -1||
        o.scrollWidth>o.clientWidth+2||o.scrollHeight>o.clientHeight+2);
    }).map(o=>[o.id,o.innerText,o.scrollWidth,o.clientWidth,o.scrollHeight,o.clientHeight]),selectors);
    assert.deepEqual(bad,[]);
  }
  async function audio(){
    for(const url of [source,test,pathToFileURL('BalloonPop_Rev_12_05_13_Web.html').href]){
      const p=await visit(url);
      const failures=[];
      p.on('requestfailed',r=>failures.push(r.url().slice(0,100)));
      const info=await p.evaluate(async()=>{
        const ctx=new AudioContext(),clip=BalloonPop.decodeClip;
        const buffers=await Promise.all([clip(ctx,'inlineAtmos',0,'atmos'),
          clip(ctx,'classics','garden','classics'),clip(ctx,'piano','A2','piano')]);
        await ctx.close();
        return [buffers.every(x=>x.duration>0),document.querySelectorAll('script[src$="local-audio.js"]').length];
      });
      assert.deepEqual(info,[true,url===test?0:1]);
      assert.deepEqual(failures,[]);await p.close();
    }
    console.log('Local index, Web and standalone Test decode three audio banks');
  }
  async function scenes(lang){
    const p=await visit(source,320,568,lang);
    await p.waitForFunction(()=>!!BalloonPop.sceneryImage('A.png'));
    await p.evaluate(()=>{
      const proto=HTMLImageElement.prototype,decode=proto.decode;
      window.releaseImage=new Map();
      proto.decode=function(){
        if(!/[BC]\.png$/.test(this.src))return decode.call(this);
        return new Promise(resolve=>releaseImage.set(this.src.slice(-5),()=>decode.call(this).then(resolve)));
      };
    });
    await p.tap('#backdrop');
    const btn=p.locator('#sceneChoices [data-style="1"]');
    await p.waitForFunction(()=>window.releaseImage.size===2);
    assert.equal(await btn.getAttribute('aria-busy'),'true');
    assert.match(await btn.getAttribute('aria-label'),lang==='ru'?/Загрузка/:/Loading/);
    assert(await btn.locator('small').isVisible());
    assert(await btn.isDisabled());
    await p.waitForTimeout(330);await save(p,'loading-'+lang);
    await p.evaluate(()=>{for(const resolve of releaseImage.values())resolve()});
    await p.waitForFunction(()=>document.querySelectorAll('#sceneChoices button:enabled').length===3);
    assert.equal(await btn.getAttribute('aria-busy'),'false');
    assert(await btn.locator('small').isHidden());
    assert.doesNotMatch(await btn.getAttribute('aria-label'),/Загрузка|Loading/);
    await save(p,'loaded-'+lang);await btn.tap();await p.close();
  }
  async function ice(lang){
    const p=await visit(test,390,844,lang);
    await p.tap('#mute');
    await p.evaluate(()=>{
      const k='balloon-pop.fair.preview.v1203.local',profile=JSON.parse(localStorage[k]);
      profile.winter=BalloonPop.Winter.chapters.map(x=>x.goal);
      localStorage[k]=JSON.stringify(profile);
    });
    await p.reload();await p.tap('#winter');await p.tap('#parcels button[data-stage="1"]');
    await start(p,'seasonPlay');
    const label=p.locator('#questText');
    const hit=async()=>{
      const [x,y]=await p.evaluate(()=>{
        const g=game,b=g.balls.find(b=>b.type==='frozen'),r=document.querySelector('#field').getBoundingClientRect();
        return [r.left+b.x*r.width/g.w,r.top+b.y*r.height/g.h];
      });
      await p.touchscreen.tap(x,y);
    };
    await p.waitForFunction(()=>game.balls.some(b=>b.type==='frozen'&&b.y<640));
    assert.match(await label.innerText(),/дважды|twice/);await save(p,'shield-'+lang);
    await hit();
    await p.waitForFunction(()=>/трещине|crack/.test(document.querySelector('#questText').textContent));
    assert.equal(await p.evaluate(()=>game.gathered),0);
    await save(p,'crack-'+lang);await p.reload();await p.locator('#resume').waitFor();
    await hook(p);await p.tap('#resume');await p.waitForFunction(()=>!!window.game);
    assert.match(await label.innerText(),/трещине|crack/);
    await hit();await p.waitForFunction(()=>game.gathered===1);
    assert.match(await label.innerText(),/дважды|twice/);
    await p.close();
  }
  async function day(lang,w,h,retro){
    const p=await visit(test,w,h,lang);
    if(retro)await p.tap('[data-theme=retro]');
    await p.tap('#daily');await start(p);
    const notice=p.locator('#notice');
    assert.doesNotMatch(await notice.textContent(),/рекорд|record/);
    await p.evaluate(()=>{game.score=game.daily.goal;game.stageAt=-10;game.slow=0});
    await p.waitForFunction(()=>document.querySelector('#notice').offsetWidth>0);
    assert.match(await notice.innerText(),lang==='ru'?/Цель взята · играйте на рекорд/:/Goal met · go for a record/);
    await fit(p,'#notice,#notices,#stats');await save(p,'day-'+lang);
    await p.evaluate(()=>{game.recordTarget=game.score+100;game.slow=3.5;game.score+=10});
    await p.waitForFunction(()=>document.querySelector('#slow').offsetWidth>0);
    await fit(p,'#notice,#notices,#slow,#stats');
    assert.match(await p.locator('#earned').innerText(),/90/);
    await save(p,'day-slow-'+lang);await p.close();
  }
  async function heart(lang,w,h,level,stars){
    const p=await visit(test+'?level='+level,w,h,lang);
    await p.tap('#mute');
    await p.evaluate(({stars,level})=>{
      const k='balloon-pop.fair.preview.v1203.local',profile=JSON.parse(localStorage[k]);
      const i=BalloonPop.levels.findIndex(l=>l.id===level);
      const best=BalloonPop.levels[i].goals[stars-1]||0;
      profile.tap[i]=best;profile.trials[i]={stars,done:false,best};
      localStorage[k]=JSON.stringify(profile);
    },{stars,level});
    await p.reload();if(lang==='en')await p.tap('[data-theme=retro]');
    if(stars===5)await p.tap('#starMode');
    await start(p);
    await p.evaluate(()=>{
      Object.assign(game,{score:11190,lives:1,bombHits:2,time:37,spawnIn:10,nextGroup:100,nextPulse:90});
      Object.assign(game.counters,{slowPop:17,chain:65});
      const b=game.ball('bomb',game.w/2,360);
      Object.assign(b,{base:game.w/2,vy:0,amp:0,bend:0});game.balls=[b];
    });
    if(level==='3.5'){
      await p.waitForFunction(()=>/выживите|stay alive/i.test(document.querySelector('#questText').textContent));
      assert.match(await p.locator('#closing').innerText(),/рекорд|record|best/i);
      await fit(p,'#accuracy,#closing,#quest');await save(p,'final-'+lang);
    }
    const rect=await p.locator('#field').boundingBox();
    await p.touchscreen.tap(rect.x+rect.width/2,rect.y+rect.height/2);
    await p.locator('#boostRescue').waitFor();await p.waitForTimeout(360);
    const rule=await p.locator('#boostRule').innerText();
    assert.match(rule,level==='3.5'?/11190 \/ 11000/:level==='3.4'?/65 \/ 80/:/17 \/ 88/);
    if(level==='3.3')assert.doesNotMatch(rule,/11190/);
    if(stars>=3){
      const note=await p.locator('#rescueNote').innerText();
      assert.ok(note.includes(stars+' ★'));assert.match(note,stars===5?/тренировки|practice/:/рекорд|best/);
    }
    assert.equal(await p.locator('#useHeart').getAttribute('class'),stars>=3?'secondary':'primary');
    await fit(p,'#boostPicker,#useHeart,#skipHeart,#boostRule,#rescueNote');
    await save(p,'heart-'+level+'-'+stars+'-'+lang);
    await p.tap('#useHeart');
    await p.waitForFunction(()=>game.rescued&&game.lives===1);
    assert.deepEqual(await p.evaluate(()=>[game.starLimit,game.score,game.combo,game.boost]),[3,11190,0,'heart']);
    await p.close();
  }
  try{
    await audio();
    for(const lang of ['ru','en']){
      await scenes(lang);await ice(lang);await day(lang,320,568,lang==='en');
      await heart(lang,320,568,'3.3',4);
      await heart(lang,568,320,'3.4',0);
      await heart(lang,568,320,'3.4',4);
      await heart(lang,320,568,'3.4',5);
      await heart(lang,390,844,'3.5',3);
      console.log(lang,'scenes, shield, daily record, finals, spare heart OK');
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
