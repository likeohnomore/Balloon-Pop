// node tests/boost-balance.cjs <balance-dir> [baseline-dir]
// Compare the complete baseline, then replay a strategy accepting each useful offer with
// a fresh inventory for every ordered list of 25 levels. No retries or gates.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [out,prior]=process.argv.slice(2);
const source=['levels','flow','round','winter','progress'].map(n=>
  fs.readFileSync(path.resolve(__dirname,'../src',n+'.js'),'utf8')).join('\n');
const {levels,Progress}=new Function(source+'\nreturn BalloonPop;')();
const profiles=['slow','top','aim','steady','fast','ref'];
const keys=[...profiles,...['aim','steady'].flatMap(k=>[320,676,568].map(w=>k+'-'+w))];
const read=(dir,k)=>JSON.parse(fs.readFileSync(path.join(dir,k+'.json'),'utf8')).rows;
const sum=(a,f)=>a.reduce((n,r)=>n+Number(f(r)),0);
function stats(rows){
  return {
    rounds:rows.length,base5:sum(rows,r=>r.r===5),stock5:sum(rows,r=>r.limited===5),
    always5:sum(rows,r=>r.r5===5),charged:sum(rows,r=>r.limited>r.r),
    fatal:sum(rows,r=>r.d),survived:sum(rows,r=>r.d-r.dh),
    passedAfterRescue:sum(rows,r=>r.r===0&&r.rh>0)
  };
}
const all=[],byLevel=levels.map(()=>[]),base=[],summary={};
for(const key of keys){
  const rows=read(out,key),plain=rows.map(level=>level.map(({rh,dh,r5,...row})=>row));
  if(prior)assert.deepEqual(plain,read(prior,key),key);
  assert.equal(rows.length,25);
  for(let seed=0;seed<rows[0].length;seed++){
    const p=new Progress({sdk:{local:true},storage:{setItem(){}}},()=>{});
    for(const [index,level] of rows.entries()){
      const r=level[seed];
      assert.equal(r.s,seed);
      assert.ok(r.rh>=r.r&&(!r.d?r.rh===r.r:r.rh<=3));
      // An earned refill on round five is available for that round's offer.
      p.settleBoost({campaign:true,ratingRules:true,ended:true});
      r.limited=r.r5>r.r&&p.spendBoost('errors')?r.r5:r.r;
    }
  }
  summary[key]=stats(rows.flat());all.push(...rows.flat());
  if(profiles.includes(key)){
    base.push(...rows.flat());
    rows.forEach((v,i)=>byLevel[i].push(...v));
  }
}
console.table(summary);
console.table({standard:stats(base),all:stats(all)});
console.table(Object.fromEntries(levels.map((cfg,i)=>[cfg.id,stats(byLevel[i])])));
if(prior)console.log('All unassisted rows match the previous revision.');
