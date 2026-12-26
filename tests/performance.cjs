// Run from the revision root. Optional Playwright + installed Chrome.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
async function measure(browser,root,theme,rate,repeats){
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true,locale:'ru-RU'});
  page.setDefaultTimeout(15000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const client=await page.context().newCDPSession(page);
  if(rate>1)await client.send('Emulation.setCPUThrottlingRate',{rate});
  await page.goto(pathToFileURL(path.resolve(root,'index.html')).href+'?preview=1');
  await page.locator('#play').waitFor();
  if(theme==='retro')await page.locator('[data-theme=retro]').tap();
  await page.addScriptTag({content:fs.readFileSync('src/bench.js','utf8')});
  await page.evaluate(()=>{
    const f=BalloonPop.Art.Field.prototype,draw=f.draw,synth=BalloonPop.Synth;
    const render=synth.render;
    window.times=[];window.samples=[];
    synth.render=function(...args){
      const start=performance.now(),result=render.apply(this,args);
      samples.push(performance.now()-start);return result;
    };
    f.draw=function(g,...args){
      window.game=g;
      const start=performance.now();draw.call(this,g,...args);
      times.push(performance.now()-start);
    };
  });
  await page.locator('#play').tap();
  if(await page.locator('#brief[open]').count())await page.locator('#continue').tap();
  await page.waitForTimeout(1400);
  const reports=await page.evaluate(async count=>{
    const {prepare,stats}=BalloonPop.Bench,el=document.getElementById('field');
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const result={pixels:[el.width,el.height],runs:[]};
    for(let i=0;i<count;i++)for(const [n,kind] of [[30,'bolt'],[100,'bolt'],[30,'pulse']]){
      const lead=prepare(game,n,kind);
      if(kind==='pulse'){
        // Keep all targets within the burst radius.
        for(const b of game.balls){b.x=b.base=game.w/2+(b.x-game.w/2)*.24;b.y=360+(b.y-360)*.23;}
        lead.x=lead.base=game.w/2;lead.y=360;
      }
      // Let the browser present the test board before timing the interaction.
      const shown=performance.now();
      while(performance.now()-shown<1200)await frame();
      const rect=el.getBoundingClientRect();
      const event=new PointerEvent('pointerdown',{clientX:rect.left+lead.x*rect.width/game.w,
        clientY:rect.top+lead.y*rect.height/game.h,pointerType:'touch',bubbles:true,cancelable:true});
      times.length=samples.length=0;
      const start=performance.now();
      el.dispatchEvent(event);
      const tap=performance.now()-start,dt=[];
      let last=start;
      while(last-start<1320){
        await frame();
        const now=performance.now();dt.push(now-last);last=now;
      }
      if(game.counters.pops!==n)throw Error('Incorrect pop count '+game.counters.pops+' / '+n);
      result.runs.push({n,kind,tap:+tap.toFixed(2),synth:+samples.reduce((a,b)=>a+b,0).toFixed(2),
        score:game.score,draw:stats(times),frame:stats(dt)});
    }
    return result;
  },repeats);
  await page.close();
  if(errors.length)throw Error(errors.join('\n'));
  console.log(JSON.stringify({root,theme,rate,...reports}));
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--mute-audio']});
  try{
    for(const root of process.argv.slice(2).length?process.argv.slice(2):['.']){
      await measure(browser,root,process.env.THEME||'modern',Number(process.env.CPU)||1,Number(process.env.RUNS)||2);
    }
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1;});
