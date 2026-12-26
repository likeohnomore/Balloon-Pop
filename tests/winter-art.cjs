// Run against the standalone test build or a Pages URL. Use a fresh profile.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const url=process.argv[2]||require('node:url').pathToFileURL('index.html').href+'?preview=1';
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--mute-audio']});
  try{
    const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,locale:'ru'});
    p.setDefaultTimeout(12500);
    const errors=[];
    p.on('pageerror',err=>errors.push(err.message));
    p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url().slice(0,120)])});
    const tap=id=>p.locator('#'+id).tap();
    const shot=async n=>{if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,n+'.png')})};
    await p.goto(url,{waitUntil:'domcontentloaded',timeout:45000});await p.locator('#play').waitFor();
    await p.evaluate(()=>{
      const draw=CanvasRenderingContext2D.prototype.drawImage;
      window.painted=new Set();
      CanvasRenderingContext2D.prototype.drawImage=function(img,...args){
        if(this.canvas.id==='sky'&&img instanceof HTMLImageElement&&img.naturalWidth){
          const key=img.src.startsWith('data:')?
            Object.keys(BalloonPop.inlineScenery).find(k=>BalloonPop.inlineScenery[k]===img.src):img.src.split('/').pop();
          if(key?.startsWith('winter-')){painted.add(key);window.currentImage=key;}
        }
        return draw.call(this,img,...args);
      };
    });
    await tap('winter');await tap('holidayToggle');await tap('holidayClose');
    for(const [width,height] of [[390,844],[1366,768]]){
      await p.setViewportSize({width,height});
      for(let i=0;i<5;i++){
        const key='winter-'+i+(width>height?'-wide':'')+'.webp';
        await p.waitForFunction(k=>window.currentImage===k,key);
        if(process.env.SHOTS){await p.waitForTimeout(420);await shot('snow-'+width+'-'+i);}
        await tap('forward');
      }
    }
    assert.equal(await p.evaluate(()=>painted.size),10);
    await p.click('[data-theme=retro]');
    await tap('winter');await tap('seasonPlay');await tap('continue');await p.locator('#pause').waitFor();
    assert.equal(await p.locator('body.retro:not(.holiday)').count(),1);
    const sky=()=>p.evaluate(()=>['weather','sky'].map(id=>document.getElementById(id).toDataURL()));
    const a=await sky();await p.waitForTimeout(430);assert.deepEqual(a,await sky());
    assert.equal(await p.evaluate(()=>document.getAnimations().length),0);
    await shot('retro-round');
    assert.deepEqual(errors,[]);
    console.log('All 10 paintings decoded and rendered. Retro quest uses a static background and no UI animations.');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
