// Deliberate test fixtures: score and timer, then lives, are injected in an isolated profile.
const {chromium}=require('playwright');
const output=require('fs').mkdtempSync(require('path').join(require('os').tmpdir(),'balloon-edge-'));
console.log('Screenshots',output);
const url=require('url').pathToFileURL('index.html').href;
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--mute-audio']});
try{
async function open(w,h,m=true){
const page=await browser.newPage({viewport:{width:w,height:h},isMobile:m,hasTouch:m,locale:'ru-RU'});
page.on('pageerror',e=>console.log(e.message));await page.goto(url);await page.waitForTimeout(1000);return page}
async function shot(p,n,t=400){await p.waitForTimeout(t);await p.screenshot({path:output+'/'+n+'.png'})}
const p=await open(390,844);p.setDefaultTimeout(3000);await p.evaluate(()=>{let f=BalloonPop.Art.Field.prototype,draw=f.draw; f.draw=function(g,...a){window.observed=g;return draw.call(this,g,...a)};window.log=[];document.addEventListener('pointerdown',e=>log.push([e.target.id,Math.round(performance.now()-window.endTime)]),true);new MutationObserver(()=>{if(!document.querySelector('#resultCard').hidden)window.endTime=performance.now()}).observe(document.querySelector('#resultCard'),{attributeFilter:['hidden']})});
await p.locator('#play').tap();await p.waitForTimeout(500);
await p.evaluate(()=>{observed.score=660;observed.time=.04;});
await p.waitForFunction(()=>window.endTime>0);const r=await p.locator('#next').boundingBox();await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);await p.waitForTimeout(750);console.log(await p.evaluate(()=>[window.log,observed.level,document.querySelector('#arena').className]));
await p.evaluate(()=>{observed.score=2200;observed.counters.pops=44;observed.lives=0;});
await shot(p,'died',1450);console.log(await p.locator('#resultCard').innerText());
await p.locator('#back').click();await p.locator('#endless').click();await p.locator('#play').click();await p.waitForTimeout(900);console.log('endless hint',await p.locator('body').innerText());await shot(p,'waveOpen',0);}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1})
