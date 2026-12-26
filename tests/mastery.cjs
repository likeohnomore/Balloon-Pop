// Browser checks run in disposable profiles. Fast-forward only after checking the actual UI.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const url=process.argv[2]||require('node:url').pathToFileURL('index.html').href;
const out=process.env.SHOTS;
if(out)fs.mkdirSync(out,{recursive:true});
async function gallery(p){
 await p.setViewportSize({width:1450,height:832});
 const distinct=await p.evaluate(()=>{
   const {Art,Workshop}=BalloonPop;
   const box=document.createElement('section');
   box.id='samples';box.style.cssText='position:fixed;inset:0;z-index:50000;background:#292146;color:#fff;display:grid;grid-template-columns:125px repeat(14,1fr);align-items:center;text-align:center;padding:18px;font:700 15px Segoe UI,sans-serif';
   document.body.append(box);
   const names=['Материал','Обычный','Звезда','Лёд','Жизнь','Молния','Импульс','Вихрь','Радуга','Неон','Броня','Фейерверк','Чёрный','Бордо','Фиолет'];
   const types=['normal','gold','ice','heart','bolt','pulse','vortex','rainbow','neon','frozen','rocket','bomb','bomb','bomb'];
   function label(s){const txt=document.createElement('div');txt.textContent=s;box.append(txt)}
   names.forEach(label);
   const seen=types.map(()=>new Set());
   Workshop.materials[0].split(' ').forEach((mat,skin)=>{
     label(mat);
     types.forEach((type,i)=>{
       const canvas=document.createElement('canvas');
       canvas.style.cssText='width:86px;height:86px;display:block;margin:auto';
       box.append(canvas);Art.sample(canvas,type,false,skin,Math.max(0,i-11),.285);seen[i].add(canvas.toDataURL());
     });
   });
   const canvas=box.querySelector('canvas');
   function raster(type,skin,tone,retro){Art.sample(canvas,type,retro,skin,tone,.285);return canvas.toDataURL()}
   function variants(type,retro){return new Set(Array.from({length:8},(_,id)=>raster(type,id,id%3,retro))).size}
   const special=[...new Set(types.slice(1))];
   const sameRetro=special.every(type=>variants(type,true)===1);
   const allModern=special.every(type=>variants(type,false)===8);
   const skulls=new Set([0,1,2].map(n=>raster('bomb',0,n,false))).size;
   raster('normal',0,0,false);
   return {materials:seen.map(s=>s.size),sameRetro,allModern,skulls};
 });
 if(out)await p.locator('#samples').screenshot({path:path.join(out,'materials.png'),scale:'css'});
 assert.ok(distinct.sameRetro&&distinct.allModern,JSON.stringify(distinct));
 assert.equal(distinct.skulls,3);
 assert.ok(distinct.materials.every(n=>n===8));
 console.log('Materials and Retro OK');
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--mute-audio']});
 try{
 for(const [width,height,lang] of [[390,844,'ru'],[320,568,'en'],[1366,768,'ru']]){
  const p=await browser.newPage({viewport:{width,height},locale:lang,hasTouch:true,isMobile:width<600,reducedMotion:'reduce'});
  const errors=[];p.setDefaultTimeout(7500);p.on('pageerror',e=>{errors.push(e.message);console.log(String(e).slice(0,200))});
  const shot=async label=>{if(out)await p.screenshot({path:path.join(out,width+'-'+label+'.png'),scale:'css'})};
  async function hook(){
    await p.evaluate(()=>{const f=BalloonPop.Art.Field.prototype,draw=f.draw;
      f.draw=function(g,...rest){if(g)window.current=g;return draw.call(this,g,...rest)}});
  }
  async function result(){
   await p.locator('#resultCard').waitFor();
   await p.waitForTimeout(380);
   return p.locator('#resultStars .star:not(.off)').count();
  }
  const go=async selector=>{
    await p.locator(selector).tap();await p.locator('#continue').tap();
    await p.waitForFunction(()=>window.current?.time>30&&!document.getElementById('pause').hidden);
  };
  await p.goto(url+'?preview=1');await p.locator('#play').waitFor();await hook();
  await p.locator('#target').tap();await p.locator('#helpCard').waitFor();await shot('help');await p.locator('#ok').tap();
  await go('#play');
  await p.evaluate(()=>{const g=current;g.score=3300;g.time=8;g.emptyHits=1;
    for(let i=0;i<3;i++){g.balls=[g.ball('normal',200,300)];g.input(200,300)}});
  // Wait for the first simulation frame after the test input, even on a busy machine.
  await p.waitForFunction(()=>current.time<8);
  assert.equal(await p.locator('#earned .star:not(.off)').count(),3);
  assert.equal(await p.evaluate(()=>current.challenge),null);
  await p.evaluate(()=>current.time=.08);assert.equal(await result(),4);await shot('four');
  await go('#retry');
  await p.evaluate(()=>{const g=current;g.score=2200;g.time=8;
    for(let i=0;i<3;i++){g.balls=[g.ball('normal',200,300)];g.input(200,300)}});
  assert.equal(await p.evaluate(()=>current.challenge),null);
  await p.evaluate(()=>current.time=.08);assert.equal(await result(),5);
  await shot('unlock');assert.match(await p.locator('#diamondResult').textContent(),/◆/);
  await go('#retry');
  assert.equal(await p.evaluate(()=>current.challenge.now),0);
  await p.evaluate(()=>{const g=current;g.balls=[g.ball('normal',200,300)];g.input(200,300)});
  await p.waitForTimeout(100);await shot('trial');
  await p.locator('#pause').tap();await p.locator('#resume').waitFor();await p.reload();
  await p.locator('#resume').waitFor();await hook();await p.locator('#resume').tap();await p.waitForFunction(()=>window.current?.challenge);
  assert.equal(await p.evaluate(()=>current.challenge.now),1);
  await p.evaluate(()=>{const g=current;
    for(let i=1;i<g.challenge.goal;i++){g.balls=[g.ball('normal',200,300)];g.input(200,300)}
    g.time=.08;
  });
  assert.equal(await result(),3);
  await p.locator('#back').tap();await p.locator('#play').waitFor();
  assert.equal(await p.locator('.tile.mastered').count(),1);
  assert.equal(await p.locator('.tile[data-level="0"] .star:not(.off)').count(),5);
  await shot('done');
  if(width===390)await gallery(p);
  assert.deepEqual(errors,[]);await p.close();console.log(width,lang,'OK');
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
