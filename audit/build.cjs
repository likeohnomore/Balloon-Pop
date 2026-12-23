// Generate a static, local-file-friendly version of the review. No HTTP requests.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const results=require('./results.json'),lab=require('./thresholds.json'),probes=require('./probes.json'),extra=require('./sensitivity.json');
const {data,gates}=results;
assert.equal(data.reduce((s,x)=>s+x.n,0),16856);
assert.equal(data.filter(x=>x.kind==='campaign').length,150);
assert.equal(gates.length,30);
for(const r of data.filter(r=>r.kind==='campaign')){
 assert.equal(r.counts.reduce((x,y)=>x+y),100);
 assert.equal(100-r.counts[0],r.pass);
 assert.equal(r.counts[5],r.full);
}
assert.equal(probes.oneTap[1].pass,90);
assert.deepEqual(data.find(x=>x.level==='3.5'&&x.profile==='steady'&&!x.size).counts,[41,0,0,0,0,59]);
for(const [profile,{runs,now,proposal}] of Object.entries(lab.byProfile)){
 assert.equal(runs.length,100);
 for(const [goals,result] of [[lab.cuts,now],[lab.alt,proposal]]){
   const sum=runs.map(run=>run.reduce((n,x,i)=>n+goals[i].filter(y=>y<=x).length,0));
   assert.equal(sum.filter(n=>n>=12).length,result.gate);
 }
 assert.equal(now.gate,gates.find(g=>g.world===1&&g.profile===profile&&!g.size).early);
}
for(const r of extra.filter(x=>x.strategy==='original'&&x.level!=='daily')){
 assert.equal(data.find(x=>x.profile===r.base&&x.level===r.level&&!x.size).pass,r.passed);
}
const html=fs.readFileSync(path.join(__dirname,'report.html.in'),'utf8')
 .replace('/*DATA*/',()=>JSON.stringify({data,gates})).replace('/*LAB*/',()=>JSON.stringify(lab));
for(const m of html.matchAll(/(?:src|href)="(screens\/[^"]+)"/g))assert.ok(fs.existsSync(path.join(__dirname,m[1])));
fs.writeFileSync(path.join(__dirname,'index.html'),html);
console.log('Data and screenshots verified.');
