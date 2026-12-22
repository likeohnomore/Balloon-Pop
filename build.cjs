const fs=require('node:fs');
const read=f=>fs.readFileSync(f,'utf8');
const html=read('index.html').replace('<html lang="ru">','<html lang="ru" data-playtest>')
 .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
 .replace(/^[ \t]*<script defer src="([^"]+)"><\/script>/gm,'')
 .replace('</body>',()=>Array.from(read('index.html').matchAll(/<script defer src="([^"]+)"/g),m=>'<script>'+read(m[1])+'</script>').join('\n')+'\n</body>');
fs.writeFileSync('BalloonPop_Rev_08_02_Test.html',html);

const engine=['levels','sprites','flow','round','art','combo','special','scenery']
  .map(name=>read('src/'+name+'.js')).join('\n');
fs.writeFileSync('BalloonPop_Rev_08_02_Effects.html',
  read('tests/effects.html').replace('/*ENGINE*/',()=>engine));

const demo=read('tests/combo.html').replace('/*STYLE*/',()=>read('style.css'))
  .replace('/*ENGINE*/',()=>[engine,read('src/lang.js'),read('src/audio.js'),read('src/music.js')].join('\n'));
fs.writeFileSync('BalloonPop_Rev_08_02_Combo.html',demo);
