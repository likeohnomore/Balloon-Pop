'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const out=process.argv[2]||fs.mkdtempSync(path.join(require('node:os').tmpdir(),'balloon-')),log=console.log;
(async()=>{
fs.mkdirSync(path.join(out,'preview'),{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--mute-audio']});
try {
let p, err=[]; async function open(w=390,h=844,url=require("node:url").pathToFileURL("index.html").href,touch=w<1000,opt={}){p=await b.newPage({viewport:{width:w,height:h},isMobile:touch,hasTouch:touch,locale:'ru-RU',...opt});p.setDefaultTimeout(6400); p.on('pageerror',e=>{err.push(e.message);log('ERROR',e.message)});p.on('response',r=>{if(r.status()>=400)log(r.status(),r.url().slice(0,120))});const res=await p.goto(url,{waitUntil:"domcontentloaded",timeout:25000});await wait(670);return res;}
const wait=ms=>p.waitForTimeout(ms), ev=(...a)=>p.evaluate(...a),L=s=>p.locator(s),tap=async(s,ms=300)=>{const el=typeof s==='string'?L(s):s; await (await ev(()=>navigator.maxTouchPoints)>0?el.tap():el.click());if(ms)await wait(ms)},shot=async(n,ms=0)=>{if(ms)await wait(ms);await p.screenshot({path:out+'/'+n+'.png',timeout:8000})},view=async()=>log((await L('body').innerText()).replaceAll('\n',' | ')),buttons=async()=>log(await L('button:visible').evaluateAll(bs=>bs.map(x=>[x.id||x.className,x.innerText||x.getAttribute('aria-label')]))), at=(x,y)=>p.touchscreen.tap(x,y);

const assert=require("node:assert/strict");const checks=[],defects=[];
const url=require('node:url').pathToFileURL('index.html').href;
for(const lang of ['ru','en']){
 await open(390,844,url+'?preview=1&lang='+lang,true,{locale:lang});await L('#play').waitFor();await p.addStyleTag({content:'#play::after{display:none!important}'});
 for(const theme of ['modern','retro']){
  await tap('[data-theme='+theme+']',190);
  for(const [width,height] of [[320,568],[360,640],[390,844],[375,667],[412,892],[568,320],[640,360],[844,390],[800,480],[960,510],[1024,576],[1100,620],[1024,768],[1366,768]]){
   await p.setViewportSize({width,height});await wait(140);
   const v=await ev(()=>{
    const $=n=>document.getElementById(n),c=n=>$(n).click(),rows=[],problems=[];
    const over=n=>{const el=$(n);return Math.round(Math.max(el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight))};
    const check=(id,els)=>{for(const n of els)if(over(n)>1)problems.push([id,n,over(n)])};
    check('menu',['play','pickBoost']);c('pickBoost');check('shop',['boostPicker']);c('showPack');check('pack',['boostPicker']);c('confirmPack');check('receipt',['boostPicker']);c('storeBack');
    for(let j=0;j<5&&!document.querySelector('.tile[data-level="0"]');j++)c('forward');
    const seen=new Set();
    for(const [i,l] of BalloonPop.levels.entries()){
      if(i&&i%5===0)c('forward');
      document.querySelector('.tile[data-level="'+i+'"]').click();

      seen.add(l.task);
      c('play');
      if(!$('brief').open||$('brief').querySelectorAll('button').length!==1)throw Error('brief '+l.id);
      if($('goalLadder').children.length!==6||!$('briefGoal').textContent.replace(/[\s,]/g,'').includes(String(l.goals[4])))throw Error('threshold '+l.id);
      check(l.id,['brief','goalLadder','continue']);
      c('continue');check(l.id,['quest','mission','stats','accuracy']);const orig=$('mission').textContent;$('mission').textContent=orig.replace(' 0 / ', ' '+(l.goals[4]-1)+' / ');check(l.id+'-max',['stats','mission']);$('mission').textContent=orig;
      if(!$('mission').textContent.endsWith('/ '+l.goals[4])||$('questBar').hidden||+$('questBar').max!==l.goals[4])throw Error('HUD '+l.id);
      c('pause');if(!$('pauseCard').textContent.includes('/ '+l.goals[4]))throw Error('pause '+l.id);
      check(l.id,['pauseCard']); c('leave');rows.push(l.id);
    }
    return {rows,problems};
   });
   checks.push({lang,theme,width,height,...v});if(v.problems.length)defects.push([lang,theme,width,v.problems]);
   if((width===320&&theme==='modern'||width===568&&theme==='retro'||width===390&&theme==='modern')&&lang==='ru'){
    await tap('#pickBoost');await shot('preview/shop-'+width);await tap('#storeBack');
   }
  }
 }
 await p.close();
}
fs.writeFileSync(out+'/geometry.json',JSON.stringify(checks));log(['count',checks.length,defects.length,err]);log(JSON.stringify(defects.slice(0,4)).slice(0,600));assert.deepEqual(err,[]);assert.deepEqual(defects,[])
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1})