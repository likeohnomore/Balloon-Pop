const fs=require('node:fs');
const read=f=>fs.readFileSync(f,'utf8');
const sheets=Object.fromEntries(fs.readdirSync('src/backgrounds').filter(f=>/\.(png|webp)$/.test(f))
  .map(f=>[f,'data:image/'+f.split('.').pop()+';base64,'+fs.readFileSync('src/backgrounds/'+f,'base64')]));
const piano='BalloonPop.piano='+JSON.stringify(Object.fromEntries(fs.readdirSync('src/piano').filter(f=>f.endsWith('.mp3')).map(f=>[f.slice(0,-4),'data:audio/mpeg;base64,'+fs.readFileSync('src/piano/'+f,'base64')])))+';\n';
const classics='BalloonPop.classics='+JSON.stringify(Object.fromEntries(['bach','satie','tarrega','garden'].map(id=>[id,'data:audio/mpeg;base64,'+fs.readFileSync('src/classics/'+id+'.mp3','base64')])))+';\n';
const atmos='BalloonPop.inlineAtmos='+JSON.stringify([0,1,2,3,4].map(i=>'data:audio/mpeg;base64,'+fs.readFileSync('src/atmos/'+i+'.mp3','base64')))+';\n';
const holiday='BalloonPop.inlineHoliday='+JSON.stringify(Object.fromEntries(['snowfall','gift','sleigh','bell'].map(id=>[id,'data:audio/mpeg;base64,'+fs.readFileSync('src/holiday/'+id+'.mp3','base64')])))+';\n';
const script=f=>(f==='src/holiday.js'?holiday:'')+(f==='src/atmosphere.js'?atmos:'')+(f==='src/music.js'?classics+piano:'')+(f==='src/backgrounds.js'?'BalloonPop.inlineScenery='+JSON.stringify(sheets)+';\n':'')+read(f);
// Pages loads the rules, styles and UI together. Images and music remain on demand.
// The loose local index and Web pages share a file-only audio pack.
fs.writeFileSync('local-audio.js',atmos+classics+piano);
function assemble(source,preview){
  const html=read('index.html');
  const scripts=Array.from(html.matchAll(/<script defer src="([^"]+)"/g),m=>'<script>'+source(m[1])+'</script>');
  return html.replace('<html lang="ru">',preview?'<html lang="ru" data-playtest>':'<html lang="ru">')
    .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
    .replace(/^[ \t]*<script defer src="([^"]+)"><\/script>/gm,'')
    .replace('</body>',()=>scripts.join('\n')+'\n</body>');
}
fs.writeFileSync('BalloonPop_Rev_12_05_13_Web.html',assemble(read,false));
fs.writeFileSync('BalloonPop_Rev_12_05_13_Test.html',assemble(script,true));

const engine=['levels','sprites','flow','round','art','combo','special','scenery']
  .map(name=>read('src/'+name+'.js')).join('\n');
fs.writeFileSync('BalloonPop_Rev_12_05_13_Effects.html',
  read('tests/effects.html').replace('/*ENGINE*/',()=>engine));

const demo=read('tests/combo.html').replace('/*STYLE*/',()=>read('style.css'))
  .replace('/*ENGINE*/',()=>[engine,read('src/lang.js'),read('src/synth.js'),read('src/audio.js'),piano+read('src/music.js')].join('\n'));
fs.writeFileSync('BalloonPop_Rev_12_05_13_Combo.html',demo);

fs.writeFileSync('badges.html',read('tests/badges.html').replace('/*BADGES*/',()=>
  ['levels','workshop','badges'].map(name=>read('src/'+name+'.js')).join('\n')));

fs.writeFileSync('BalloonPop_Rev_12_05_13_Piano.html',read('tests/piano.html').replace('/*ENGINE*/',()=>
  ['synth','audio','atmosphere','music'].map(name=>script('src/'+name+'.js')).join('\n')));

fs.writeFileSync('BalloonPop_Rev_12_05_13_Feedback.html',read('tests/feedback.html').replace('/*ENGINE*/',()=>read('src/audio.js')));

fs.writeFileSync('BalloonPop_Rev_12_05_13_Streaks.html',read('tests/streaks.html')
  .replace('/*DEMO*/',()=>[engine,read('src/streak.js')].join('\n')));
