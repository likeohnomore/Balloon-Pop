'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const out=process.argv[2]||fs.mkdtempSync(path.join(require('node:os').tmpdir(),'balloon-')),log=console.log;
(async()=>{
fs.mkdirSync(path.join(out,'preview'),{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--mute-audio']});
try {
let p, err=[]; async function open(w=390,h=844,url=require("node:url").pathToFileURL("index.html").href,touch=w<1000,opt={}){p=await b.newPage({viewport:{width:w,height:h},isMobile:touch,hasTouch:touch,locale:'ru-RU',...opt});p.setDefaultTimeout(6400); p.on('pageerror',e=>{err.push(e.message);log('ERROR',e.message)});p.on('response',r=>{if(r.status()>=400)log(r.status(),r.url().slice(0,120))});const res=await p.goto(url,{waitUntil:"domcontentloaded",timeout:25000});await wait(670);return res;}
const wait=ms=>p.waitForTimeout(ms), ev=(...a)=>p.evaluate(...a),L=s=>p.locator(s),tap=async(s,ms=300)=>{const el=typeof s==='string'?L(s):s; await (await ev(()=>navigator.maxTouchPoints)>0?el.tap():el.click());if(ms)await wait(ms)},shot=async(n,ms=0)=>{if(ms)await wait(ms);await p.screenshot({path:out+'/'+n+'.png',timeout:8000})},view=async()=>log((await L('body').innerText()).replaceAll('\n',' | ')),buttons=async()=>log(await L('button:visible').evaluateAll(bs=>bs.map(x=>[x.id||x.className,x.innerText||x.getAttribute('aria-label')]))), at=(x,y)=>p.touchscreen.tap(x,y);

const observe=async()=>await ev(()=>{const R=BalloonPop.Round.prototype,step=R.step;R.step=function(dt){window.playerRound=this;return step.call(this,dt)}})
const assert=require("node:assert/strict");const url=require('node:url').pathToFileURL(process.argv[3]||'BalloonPop_Rev_12_05_11_Preview_Test.html').href;
const fresh=async(w=390,h=844,lang='ru')=>{await open(w,h,url,true,{locale:lang});await L('#play').waitFor();await observe();await tap('#forward',210);await tap('.tile[data-level="17"]',150);assert.equal(await L('.tile[aria-pressed=true]').getAttribute('data-level'),'17')};
const visible=async s=>L(s+':visible').waitFor({timeout:9500});
const result=async()=>{await visible('#resultCard:not([inert])');await wait(320)};
const stars=async n=>assert.equal(await L('#resultStars .star:not(.off)').count(),n)
const start=async (id='#play')=>{await tap(id,320);await visible('#brief');assert.equal(await L('#brief button:visible').count(),1);await tap('#continue',380);await p.waitForFunction(()=>window.playerRound?.time>0)};
const clock=async (v=90,e=0)=>ev(([v,e])=>{
  const g=playerRound;Object.assign(g,{time:.06,score:v*80,bombHits:e||g.bombHits,slow:2,balls:[],spawnIn:2,nextPulse:90,nextGroup:95});
  Object.assign(g.counters,{pops:v+1,slowPop:v,chain:v});
},[v,e]);
const store=()=>ev(()=>{const k='balloon-pop.fair.preview.v1203.local';return [JSON.parse(localStorage[k]).boosts,JSON.parse(localStorage[k]).trials[17].stars]});
await fresh();await shot('preview/menu');await tap('#pickBoost');await shot('preview/shop');
assert.deepEqual(await L('#storeStock b').allTextContents(),['×1','×1','×1']);await tap('#storeBack');
await start();await clock(86);await visible('#useTime');await shot('preview/offer',400);
assert.equal((await store())[0].time,0);
await p.reload({waitUntil:'domcontentloaded'});await visible('#useTime');await observe();await wait(380);
await tap('#useTime',340);await p.waitForFunction(()=>window.playerRound?.overtime===5);
assert.ok(await ev(()=>playerRound.time>3&&playerRound.time<=5&&playerRound.keptStars===4&&playerRound.boostPaid&&playerRound.value===86));
await shot('preview/extended');await tap('#pause');await p.reload({waitUntil:'domcontentloaded'});await visible('#resume');await observe();await tap('#resume',300);await p.waitForFunction(()=>window.playerRound?.overtime===5);
assert.equal((await store())[0].time,1);
await clock(86,6);await result();await stars(4);assert.ok(await L('#resultBoost').isHidden());assert.equal((await store())[0].rounds,1);await shot('preview/kept');
await start('#retry');await clock(91);await visible('#useTime');await wait(350);await tap('#useTime');await visible('#boostStore');
assert.equal(await L('#boostStore .boostActions button:visible').count(),1);assert.ok(await L('#watchTime').isVisible());
await tap('#watchTime',600);await tap('#cancelClip');assert.equal((await L('#storeStock b').allTextContents())[1],'×0');await tap('#watchTime');
await visible('#useTime');await shot('preview/refilled');assert.match(await L('#timeStock').innerText(),/×1/);
await tap('#useTime');await p.waitForFunction(()=>window.playerRound?.overtime===5);
const pt=await ev(()=>{
  const g=playerRound,b=g.ball('normal',g.w/2,g.h/2);b.vy=b.amp=0;g.balls=[b];g.slow=3.5;
  const r=document.getElementById('field').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]
});
await at(...pt);await result();await stars(5);await shot('preview/extended-win');
let [wallet,rating]=await store();assert.equal(rating,5);assert.equal(wallet.rounds,2);assert.equal(wallet.time,1);
assert.ok(await L('#resultBoost').isHidden());await tap('#back');await tap('#pickBoost');assert.equal((await L('#storeStock b').allTextContents())[1],'×0');await tap('#showPack');await tap('#confirmPack');assert.deepEqual(await L('#storeStock b').allTextContents(),['×6','×5','×6']);
await tap('#storeBack');await start();assert.ok(await ev(()=>!!playerRound.challenge));await ev(()=>{const g=playerRound;g.score=11500;g.counters.slowPop=99;g.challenge.best=g.challenge.now=g.challenge.goal;g.time=24;});await wait(180);assert.equal(await ev(()=>playerRound.ended),false);
await ev(()=>{playerRound.time=.04});await result();assert.ok(await L('#resultBoost').isHidden());await p.close();
log('4.3 offline · resume pending and active +5, preserved rating, ad cancel and retry, paid once, diamond OK');
await fresh(568,320,'en-US');await tap('[data-theme=retro]');await tap('#play');await shot('preview/brief-en');await tap('#continue');await p.waitForFunction(()=>window.playerRound?.time>0);await clock(90);await visible('#skipTime');await shot('preview/offer-en',400);await tap('#skipTime');await result();await stars(4);
assert.equal((await store())[0].time,0);
await start('#retry');await clock(92,2);await result();await stars(4);assert.match(await L('#resultBoost').innerText(),/4 → 5/);
await tap('#resultBoost');await tap('#useNow');await result();await stars(5);assert.equal((await store())[0].errors,1);
log('4.3 EN Retro · decline, no debit, -5 errors OK');await p.close();
await fresh();await start();const skull=await ev(()=>{const g=playerRound,b=g.ball('bomb',g.w/2,g.h/2);b.vy=b.amp=0;g.balls=[b];g.lives=1;g.bombHits=2;const r=document.getElementById('field').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]});await at(...skull);await visible('#useHeart');await wait(360);await tap('#useHeart');await clock(91);await result();await stars(3);assert.ok(await L('#resultBoost').isHidden());assert.equal((await store())[0].heart,1);
log('4.3 last life, no stacking OK');assert.deepEqual(err,[]);
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1})