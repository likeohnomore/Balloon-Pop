const fs=require('node:fs');
const read=f=>fs.readFileSync(f,'utf8');
const sheets=Object.fromEntries(fs.readdirSync('src/backgrounds').filter(f=>f.endsWith('.png'))
  .map(f=>[f,'data:image/png;base64,'+fs.readFileSync('src/backgrounds/'+f,'base64')]));
const piano='BalloonPop.piano='+JSON.stringify(Object.fromEntries(fs.readdirSync('src/piano').filter(f=>f.endsWith('.mp3')).map(f=>[f.slice(0,-4),'data:audio/mpeg;base64,'+fs.readFileSync('src/piano/'+f,'base64')])))+';\n';
const classics='BalloonPop.classics='+JSON.stringify(Object.fromEntries(['bach','satie','tarrega','garden'].map(id=>[id,'data:audio/mpeg;base64,'+fs.readFileSync('src/classics/'+id+'.mp3','base64')])))+';\n';
const atmos='BalloonPop.inlineAtmos='+JSON.stringify([0,1,2,3,4].map(i=>'data:audio/mpeg;base64,'+fs.readFileSync('src/atmos/'+i+'.mp3','base64')))+';\n';
const script=f=>(f==='src/atmosphere.js'?atmos:'')+(f==='src/music.js'?classics+piano:'')+(f==='src/backgrounds.js'?'BalloonPop.inlineScenery='+JSON.stringify(sheets)+';\n':'')+read(f);
const html=read('index.html').replace('<html lang="ru">','<html lang="ru" data-playtest>')
 .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
 .replace(/^[ \t]*<script defer src="([^"]+)"><\/script>/gm,'')
 .replace('</body>',()=>Array.from(read('index.html').matchAll(/<script defer src="([^"]+)"/g),m=>'<script>'+script(m[1])+'</script>').join('\n')+'\n</body>');
fs.writeFileSync('BalloonPop_Rev_12_01_Test.html',html);

const engine=['levels','sprites','flow','round','art','combo','special','scenery']
  .map(name=>read('src/'+name+'.js')).join('\n');
fs.writeFileSync('BalloonPop_Rev_12_01_Effects.html',
  read('tests/effects.html').replace('/*ENGINE*/',()=>engine));

const demo=read('tests/combo.html').replace('/*STYLE*/',()=>read('style.css'))
  .replace('/*ENGINE*/',()=>[engine,read('src/lang.js'),read('src/synth.js'),read('src/audio.js'),piano+read('src/music.js')].join('\n'));
fs.writeFileSync('BalloonPop_Rev_12_01_Combo.html',demo);

fs.writeFileSync('badges.html',read('tests/badges.html').replace('/*BADGES*/',()=>
  ['levels','workshop','badges'].map(name=>read('src/'+name+'.js')).join('\n')));

fs.writeFileSync('BalloonPop_Rev_12_01_Piano.html',read('tests/piano.html').replace('/*ENGINE*/',()=>
  ['synth','audio','atmosphere','music'].map(name=>script('src/'+name+'.js')).join('\n')));

fs.writeFileSync('BalloonPop_Rev_12_01_Feedback.html',read('tests/feedback.html').replace('/*ENGINE*/',()=>read('src/audio.js')));
