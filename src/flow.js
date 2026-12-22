// Ритм и траектории общие для кампании и бесконечной игры.
BalloonPop.Flow=(()=>{
  'use strict';
  const events=['goldRush','hurricane','minefield','storm','glacier','festival'];
  const duration=30, bonusTime=12;
  const tracks=['straight','slant','sway','ramp','dash'];
  const bands=[[6,7],[4,5],[2.5,3],[1.8,2.2]];
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
  // Visual springs follow the actual displacement, including wind, reflections and pulls.
  // Weak keys keep motion out of saves, collision checks and the spawn RNG.
  const poses=new WeakMap();
  function pose(b){return poses.get(b);}
  function flex(b,dx,dy,dt,wind){
    if(!(dt>0))return;
    let p=poses.get(b);
    if(!p){
      const joint=()=>({value:0,v:0});
      p={lean:joint(),stretch:joint(),links:Array.from({length:6},joint)};
      poses.set(b,p);
    }
    const vx=clamp(dx/dt,-420,420),rise=clamp(-dy/dt,0,490);
    const n=Math.ceil(Math.min(dt,.1)*120),h=Math.min(dt,.1)/n;
    const spring=(j,target,k,drag)=>{
      j.v+=((target-j.value)*k-j.v*drag)*h;
      j.value+=j.v*h;
    };
    const flow=clamp(wind*.26-vx*.002,-.76,.76);
    const lean=clamp(vx*.0012,-.25,.25)+.032*Math.sin(b.phase);
    const stretch=clamp((rise-145)*.00023,-.025,.062);
    for(let i=0;i<n;i++){
      spring(p.lean,lean,120,15);
      spring(p.stretch,stretch,210,18);
      let angle=-p.lean.value;
      for(let j=0;j<p.links.length;j++){
        const wave=.21*Math.sin(2.2*b.phase-.86*j);
        spring(p.links[j],.64*angle+.36*(flow+wave),220,21);
        angle=p.links[j].value;
      }
    }
  }
  function waveConfig(n){
    const world=Math.floor((n-1)/3)%5;
    return {
      world,duration,slot:(n-1)%3,night:world===4,city:world===2,windy:world===1,
      cold:world===3||world===4,task:'endless',
      event:n%5===0?events[(n/5-1)%events.length]:'',
      speed:Math.min(1.34,1+.019*(n-1)),gap:Math.max(.385,.75-.017*(n-1)),
      bombs:n>=19?3:n>=6?2:1
    };
  }
  function shuffle(list,random){
    for(let i=list.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));[list[i],list[j]]=[list[j],list[i]];
    }
    return list;
  }
  function pace(g){
    if(g.festival>0||g.special==='festival')return .32;
    const t=g.elapsed,d=g.config.duration;
    const gap=g.wave?g.config.gap:g.config.gap*.74;
    const beat=t<5 ? .98:t<d*.4 ? .88:t<d*.51 ? .68:t<d*.62 ? 1.38:.92;
    return gap*beat*(1-.18*t/d);
  }
  function nextBand(g){
    if(!g.speeds.length)g.speeds=shuffle([0,0,0,0,1,1,1,1,1,1,1,1,1,2,2,2,2,2,3,3],g.random);
    return g.speeds.pop();
  }
  function profile(g,b,index){
    // Первые два шара проходят один и тот же участок с заметным обгоном.
    const soft=b.type==='bomb'||b.type==='frozen';
    const band=index===0?0:index===1?2:soft?1:nextBand(g);
    let route=index===0?'straight':index===1?'slant':tracks[Math.floor(g.random()*tracks.length)];
    if(soft||band===3)route=route==='sway'?'sway':'slant';
    if(g.special==='hurricane')route=index%2?'sway':'slant';
    const [min,max]=bands[band];
    const factor=g.wave?g.config.speed:1+(.011*g.level);
    const speed=g.h/(min+(max-min)*g.random())*factor;
    b.band=band;b.route=route;b.vy=Math.min(395,speed);
    b.dir=b.base>g.w*.5?-1:1;
    b.bend=Math.min(g.w*(.14+.16*g.random()),216*g.scale);
    if(index===1)b.bend*=.45;
    if(route==='straight')b.amp=0;
    if(route==='sway')b.amp=Math.min(g.w*.105, (26+g.random()*22)*g.scale);
  }
  function travel(g,b,motion){
    const u=clamp(1-b.y/g.h,0,1);
    let k=1;
    if(b.route==='dash')k=u<.45 ? .76:1.55;
    if(b.route==='ramp')k=.68+.85*u;
    const top=b.type==='bomb'||b.type==='frozen'?285:448;
    b.y-=Math.min(top,b.vy*k*(g.finale?1.25:1))*motion;
    b.phase+=motion*(b.route==='sway'?2.45:1.95);
    let x=b.base+Math.sin(b.phase)*b.amp;
    if(b.route==='slant')x+=b.dir*b.bend*u;
    x+=g.windOffset;
    // Отражение у края вместо скопления шаров вдоль борта.
    const width=g.w-2*b.r;
    const p=((x-b.r)%(2*width)+2*width)%(2*width);
    b.x=b.r+Math.min(p,2*width-p);
  }
  function group(g){
    const pattern=g.groups++%3;
    const count=pattern===0?3:2;
    const span=Math.min(.29*g.w,174*g.scale);
    const mid=g.w/2+(g.random()-.5)*Math.max(0,g.w-2*span-135*g.scale);
    const speed=Math.min(246,175*g.config.speed+g.groups*3);
    for(let i=0;i<count;i++){
      const side=i*2/(count-1)-1;
      const base=mid+side*span*(pattern===0 ? .52:1);
      const b=g.ball('normal',base,g.h+32*g.scale+Math.abs(side)*25*g.scale);
      b.amp=0;b.route='slant';b.dir=pattern===0?side:-side;
      b.bend=pattern===0?span*.74:span*1.72;
      b.vy=pattern===0?speed:speed*(side===1?1.29:.81);
      if(pattern===2){b.route='sway';b.amp=span*.43;b.phase=side*Math.PI/2;}
      g.balls.push(b);
    }
  }
  return {flex,pose,events,duration,bonusTime,tracks,waveConfig,shuffle,pace,nextBand,profile,travel,group};
})();
