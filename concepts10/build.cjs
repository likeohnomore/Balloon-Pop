const fs=require('node:fs'),path=require('node:path');
process.chdir(__dirname);
const read=f=>fs.readFileSync(f,'utf8');
const logo=read('../src/art.js');
const code=logo.replace('return {preview,decor,logo','return {balloon,preview,decor,logo');
const html=read('gallery.html')
.replace('/*LOGO*/',()=> 'const BalloonPop={};'+code)
.replace('SCENERY',()=> 'data:image/png;base64,'+fs.readFileSync('../src/backgrounds/A.png','base64'));
fs.writeFileSync('index.html',html);
