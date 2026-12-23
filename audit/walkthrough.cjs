// Optional browser walk from the game root. Requires Playwright and Chrome.
const {chromium}=require('playwright');
const output=require('fs').mkdtempSync(require('path').join(require('os').tmpdir(),'balloon-walk-'));
console.log('Screenshots',output);
const url=require('url').pathToFileURL('index.html').href;
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--mute-audio']});
try{
async function open(w,h,m=true){
const page=await browser.newPage({viewport:{width:w,height:h},isMobile:m,hasTouch:m,locale:'ru-RU'});
page.on('pageerror',e=>console.log(e.message));await page.goto(url);await page.waitForTimeout(1000);return page}
async function shot(p,n,t=400){await p.waitForTimeout(t);await p.screenshot({path:output+'/'+n+'.png'})}
const p=await open(390,844);p.setDefaultTimeout(6000);
await p.evaluate(()=>{const f=BalloonPop.Art.Field.prototype,draw=f.draw; f.draw=function(g,...a){window.observed=g;return draw.call(this,g,...a)}});
await p.locator('#play').tap();
for(let i=1;i<=3;i++){
 let captures=new Set();let taps=0;
 for(let k=0;k<110;k++){
  const state=await p.evaluate(()=>{let g=window.observed;if(!g||!document.querySelector('#resultCard').hidden)return null;
    const r=document.querySelector('#field').getBoundingClientRect();
    let b=g.balls.filter(b=>b.y>0&&b.y<720-b.r/2&&b.type!=='bomb').sort((a,b)=>a.y-b.y)[0];
    return {t:g.elapsed,score:g.score,earned:g.earned,x:b&&b.x*r.width/g.w,y:b&&r.top+b.y*r.height/720}});
  if(!state||state.t>43)break;
  if((state.earned===1||state.earned===5||state.t>=6&&state.t<7)&&!captures.has(state.earned)){captures.add(state.earned);await shot(p,'round'+i+'star'+state.earned,0)}
  if(state.x){await p.touchscreen.tap(state.x,state.y);taps++}
  await p.waitForTimeout(655)
 }
 await p.locator('#resultCard').waitFor({state:'visible',timeout:8500});await shot(p,'safe'+i,550);console.log(i,taps,await p.locator('#resultCard').innerText());if(i<3){if(!await p.locator('#next').isVisible())break;await p.locator('#next').tap();}
}}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1})
