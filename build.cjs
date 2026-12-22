const fs=require('node:fs');
const read=f=>fs.readFileSync(f,'utf8');
const html=read('index.html').replace('<html lang="ru">','<html lang="ru" data-playtest>')
 .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
 .replace(/^[ \t]*<script defer src="([^"]+)"><\/script>/gm,'')
 .replace('</body>',()=>Array.from(read('index.html').matchAll(/<script defer src="([^"]+)"/g),m=>'<script>'+read(m[1])+'</script>').join('\n')+'\n</body>');
fs.writeFileSync('BalloonPop_Rev_06_01_Test.html',html);
