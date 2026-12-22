const fs=require('node:fs'),assert=require('node:assert/strict');
process.chdir(__dirname);
const {rate,render}=new Function(fs.readFileSync('synth.js','utf8')+';return {rate,render}')();
const clips=[];
for(let style=0;style<3;style++){
 for(let scene=0;scene<3;scene++){
  const data=render(style,scene);
  assert.deepEqual(data,render(style,scene));
  assert(data.every(x=>Number.isFinite(x)&&Math.abs(x)<1));
  assert(data.some(x=>Math.abs(x)>.1));
  clips.push(data,new Float32Array(Math.round(rate*(scene===2?1:.1))));
 }
}
const samples=clips.reduce((n,a)=>n+a.length,0);
const b=Buffer.alloc(44+samples*2);
b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);
b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);
b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);
b.write('data',36);b.writeUInt32LE(b.length-44,40);
let pos=44;
for(const a of clips)for(const x of a){b.writeInt16LE(Math.round(23000*x),pos);pos+=2}
fs.writeFileSync('ABC.wav',b);
console.log('9 clips passed, duration',samples/rate);
