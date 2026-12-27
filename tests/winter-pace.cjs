'use strict';
const fs=require('node:fs'),path=require('node:path');
const src=path.resolve(__dirname,'../src'),load=name=>fs.readFileSync(path.join(src,name+'.js'),'utf8');
const {Flow,Winter,Modes}=new Function(['levels','flow','round','winter','modes'].map(load).join('\n')+'\nreturn BalloonPop;')();
const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
function play(chapter,idx,size,all=false,day=null){
 const g=day?new Modes.Session(()=>{},{day}):new Winter.Session(()=>{},chapter-1);
 const seed=(chapter*277+83*idx+133729);g.random=rng(seed);
 g.resize(...size);g.spawn();
 let next=0,pending=null,n=0,first=-1,clicks=0;
 while(!g.ended&&n<5800){
  if(n>=next){
    const safe=g.balls.filter(b=>b.type!=='bomb'&&b.y>b.r*.9&&b.y<720-b.r*.85&&g.visible(b)&&!g.hidden(b.x,b.y)).sort((a,b)=>a.y-b.y);
    const get=type=>safe.find(o=>o.type===type);
    let b;
    if(all||day||[6,11].includes(chapter))b=get('bolt')||get('rocket')||get('pulse')||safe[0];
    else if(chapter===9)b=safe.find(o=>o.type==='gold'||o.type==='frozen');
    else if(chapter===12)b=get('bolt')||safe.find(o=>['gold','frozen'].includes(o.type)&&o.y<550);
    else if(chapter===7)b=get('ice')||(g.slow?safe[0]:null);
    else if(chapter===10||chapter===5||chapter===3)b=safe.find(o=>o.type===g.winter.ball&&o.y<500);
    else b=get(g.winter.ball);
    if(b){pending={x:b.x,y:b.y,t:n+7};next=n+42}else next=n+10;
  }
  if(pending&&n>=pending.t){g.input(pending.x,pending.y);clicks++;pending=null}
  if((day?g.value>=g.daily.goal:g.won)&&first<0)first=+(n/120).toFixed(2);
  g.step(1/120);n++;
 }
 return {first,value:g.value,goal:day?g.daily.goal:g.winter.goal,won:day?g.value>=g.daily.goal:g.won,clicks,lives:g.lives};
}
const rows=[];
for(const [w,h] of [[390,740],[1250,605]])for(const all of [false,true])for(let i=1;i<=12;i++){
 const arr=Array.from({length:32},(_,j)=>play(i,j,[w,h],all));
 const won=arr.filter(x=>x.won).map(x=>x.first).sort((a,b)=>a-b);
 rows.push({size:w,all,i,n:arr.length,w:won.length,t:won[won.length>>1]??null,min:won[0]??null,max:won.at(-1)??null,goal:arr[0].goal,actions:Math.round(arr.reduce((s,x)=>s+x.clicks,0)/arr.length)});
}
const daily=Array.from({length:7},(_,i)=>play(0,i,[390,740],true,20814+i));
const summary=(all)=>rows.filter(r=>r.all===all).reduce((a,r)=>({attempts:a.attempts+r.n,won:a.won+r.w}),{attempts:0,won:0});
console.log({targeted:summary(false),rapid:summary(true)});
if(process.argv[2]){
  fs.mkdirSync(process.argv[2],{recursive:true});
  fs.writeFileSync(path.join(process.argv[2],'winter-pace.json'),JSON.stringify({rows,daily},null,1));
}
