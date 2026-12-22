const fs=require('fs');process.chdir(__dirname);
const read=f=>fs.readFileSync(f,'utf8');
const art=read('../src/art.js');
const code='const BalloonPop={};'+art.slice(0,art.indexOf('  function bunting'))+'return {logo,balloon,reduced};})();\n'+read('synth.js');
let html=read('template.html').replace('/*ENGINE*/',()=>code);
for(const [key,file] of [['PAINT','A'],['WIDE','A-wide']]){
 html=html.replace(key,()=>'data:image/png;base64,'+fs.readFileSync('../src/backgrounds/'+file+'.png','base64'));
}
fs.writeFileSync('index.html',html);
new Function(html.split('<script>')[1].split('</script>')[0]);
