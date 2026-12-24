BalloonPop.Special=(()=>{
  'use strict';
  const {path,circle,sparkle,reduced,context}=BalloonPop.Art;
  const tau=Math.PI*2,ink='#382207',paper='#ffe391';
  const prism=['#ff6183','#ffbd49','#eaff74','#54ffe0','#7caaff','#ec93ff'];
  function arc(c,r,a,b,color,width){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(0,0,r,a,b);c.stroke();
  }
  function aura(c,x,y,r,color){
    const glow=c.createRadialGradient(x,y,0,x,y,r);
    glow.addColorStop(0,color);glow.addColorStop(1,color.slice(0,7)+'00');
    circle(c,x,y,r,glow);
  }
  function flight(c,b,retro,t){
    if(reduced||b.type==='normal'||!b.route)return;
    const light=retro?paper:'#fffad3',dark=retro?ink:'#153662';
    const a=t*3+b.phase,u=(1+Math.sin(a))*.5;
    c.save();c.lineCap='round';
    switch(b.type){
      case 'bomb':
        path(c,'M-2 -30Q-3 -46 13 -41',null,dark,4);
        if(!retro)aura(c,14,-41,13,'#ff9128ee');
        sparkle(c,14,-41,6+3*u,light);
        for(let i=0;i<3;i++){
          const k=(t*2+i/3)%1;
          circle(c,14+k*(i-1)*12,-41-12*k,2.4*(1-k),retro?ink:'#ffb42c');
        }
        break;
      case 'gold':
        sparkle(c,20*Math.cos(a*.7),-20*Math.sin(a*.7),3+6*u,light);
        break;
      case 'ice':
        for(let i=0;i<4;i++){
          const k=(t*.9+i/4)%1;
          c.globalAlpha=1-k;
          circle(c,Math.sin(a+i*4)*12,38+25*k,2+6*k,retro?ink:'#d9ffffae');
        }
        break;
      case 'frozen':
        sparkle(c,b.shell?28:-20,-21,3+5*u,light);break;
      case 'vortex':
        for(let i=0;i<3;i++)arc(c,34+3*u,-a+i*tau/3,-a+i*tau/3+1.15,retro?ink:'#baffff',2.4);
        break;
      case 'rocket':
        for(let i=0;i<5;i++){
          const k=(t*1.6+i*.2)%1;
          sparkle(c,Math.sin(i*9+a)*k*17,34+30*k,5*(1-k),retro?ink:prism[i]);
        }
        break;
      case 'rainbow':
        for(let i=0;i<6;i++)arc(c,29,a*.42+i*tau/6,a*.42+(i+1)*tau/6,retro?(i%2?ink:paper):prism[i],3);
        break;
      case 'neon':
        c.scale(.8+u*.36,.8+u*.36);
        path(c,'M0 -24L20 0L0 24L-20 0Z',null,retro?ink:'#ffe3ff',1.8);
        break;
      case 'bolt':
        c.rotate(Math.sin(a)*.5);
        path(c,'M-20 13L-25 1L-19 2L-22 -10M18 -17L24 -6L20 -6L23 5',null,retro?ink:'#b7ffff',1.4+u);
        break;
    }
    c.restore();
  }
  function links(c,w,retro,f){
    if(w.type==='vortex'){
      for(let j=0;j<3;j++){
        c.rotate(tau/3);
        c.beginPath();
        for(let i=0;i<=36;i++){
          const v=i/36,angle=v*4-(reduced?0:f*4),r=w.r*v*(reduced ? .65:1-.8*f);
          c.lineTo(Math.cos(angle)*r,Math.sin(angle)*r);
        }
        c.strokeStyle=retro?ink:'#b8ffff';c.lineWidth=3;c.stroke();
      }
      return;
    }
    if(!w.links.length&&(w.type==='rainbow'||w.type==='rocket')){
      for(let j=0;j<6;j++)arc(c,32+40*(reduced?0:f),j*tau/6,(j+.83)*tau/6,retro?ink:prism[j],4);
      return;
    }
    if(w.type==='pulse'){
      arc(c,w.r*(reduced?1:1-(1-f)**3),0,tau,retro?ink:'#ffe98d',6*(1-f)+1);
      arc(c,w.r*(reduced ? .86:1-(1-f)**2),0,tau,retro?paper:'#fff',2);
      return;
    }
    w.links.forEach((target,i)=>{
      const x=target.x-w.x,y=target.y-w.y;
      const rocket=w.type==='rocket',color=retro?ink:rocket?prism[i*2]:target.color;
      const end=reduced?1:Math.min(1,f*1.6);
      const bend=rocket?(i-1)*70:-Math.min(56,Math.hypot(x,y)*.22);
      const point=k=>[x*k+4*k*(1-k)*bend*.55,y*k+4*k*(1-k)*bend];
      c.beginPath();
      for(let j=0;j<=14;j++){
        const k=rocket?Math.max(0,end-(14-j)*.029):end*j/14;
        c.lineTo(...point(k));
      }
      c.lineWidth=rocket?6:8;c.strokeStyle=color;c.stroke();
      c.lineWidth=2;c.strokeStyle=retro?paper:'#fff';c.stroke();
      const [px,py]=point(end);
      sparkle(c,px,py,11,retro?ink:'#fff');
      if(rocket&&end===1&&!reduced)for(let j=0;j<8;j++){
        const r=(f-.625)*86;
        circle(c,px+r*Math.cos(j*tau/8),py+r*Math.sin(j*tau/8),3,color);
      }
    });
  }
  function impact(c,b,age,retro){
    if(age<0||age>.46)return;
    const k=age/.46,r=b.r;
    c.save();c.translate(b.x,b.y);c.globalAlpha=1-k;
    if(b.type==='bomb'){
      if(!retro)aura(c,0,0,r*(reduced?1:1+k*2),'#ff8024ff');
      for(let i=0;i<7;i++){
        c.rotate(tau/7);
        circle(c,r*(reduced?1:.4+k*1.7),0,r*(.27+.3*k),retro?ink:k<.28?'#ffba43':'#514568ac');
      }
    }
    if(b.type==='gold'||b.type==='heart'){
      for(let i=0;i<5;i++){
        c.rotate(tau/5);
        sparkle(c,r*(reduced?1:1+.8*k),0,7,retro?ink:b.type==='heart'?'#ff8baf':'#ffce32');
      }
    }
    if(b.type==='ice')arc(c,r*(reduced?1:1+5*k),0,tau,retro?ink:'#b3ffff',4);
    if(b.type==='bolt'&&!retro)aura(c,0,0,2.2*r,'#77eaffaf');
    if(b.type==='neon'||b.type==='frozen'){
      const d=r*(reduced?1:1+k);
      for(let i=0;i<6;i++){
        c.rotate(tau/6);
        c.save();c.translate(d,0);
        path(c,'M-7 0L0 -5L12 0L0 5Z',retro?ink:b.color,retro?paper:'#fff',1.6);c.restore();
      }
    }
    c.restore();
  }
  function backdrop(c,g,retro){
    if(g.slow>0){
      const k=reduced ? .6:Math.min(1,g.slow*1.6,(3.5-g.slow)*6);
      c.save();c.globalAlpha=.78;
      for(let side=0;side<2;side++){
        if(side){c.translate(g.w,0);c.scale(-1,1);}
        for(let i=0;i<34;i++){
          const y=g.h*i/33,x=(6+Math.sin(i*7)**2*16)*g.scale*k;
          c.beginPath();c.moveTo(0,y-18);c.lineTo(x,y-6);c.lineTo(0,y+18);
          c.fillStyle=retro?ink:i%2?'#e1ffff':'#76dfff';c.fill();
        }
      }
      c.restore();
    }
    if(!retro&&!reduced)for(const w of g.waves)if(w.type==='bolt'&&w.delay<=0&&w.life>(g.waves.length>24?.34:.23)){
      const end=w.links[0];c.save();c.globalAlpha=(w.life-.23)*3;
      aura(c,end.x,end.y,94*g.scale,'#81f5ffbd');c.restore();
    }
  }
  // An overlay spans both the playfield and the real HUD, including after a resize.
  function rewards(canvas,field,g,retro,heart,score){
    if(reduced)return;
    const active=canvas._active??=[];
    active.length=0;
    for(let i=g.bursts.length-1;i>=0&&active.length<4;i--){
      const p=g.bursts[i];
      if(p.age>=0&&p.age<.5&&(p.b.type==='gold'||p.gained))active.push(p);
    }
    if(!active.length){if(!canvas.hidden)canvas.hidden=true;return;}
    if(canvas.hidden){canvas.hidden=false;canvas._layout=null;}
    if(!canvas._layout){
      const rect=canvas.getBoundingClientRect(),area=field.getBoundingClientRect();
      canvas._layout={rect,area,life:heart.getBoundingClientRect(),points:score.getBoundingClientRect()};
      if(rect.width!==canvas._w||rect.height!==canvas._h){
        canvas._w=rect.width;canvas._h=rect.height;
        canvas._brush=context(canvas,1.5,750000).c;
      }
    }
    const {rect,area,life,points}=canvas._layout;
    const c=canvas._brush;c.clearRect(0,0,rect.width,rect.height);
    for(const {b,age,gained} of active){
      const target=gained?life:points;
      const x=area.left-rect.left+b.x/g.w*area.width,y=area.top-rect.top+b.y/g.h*area.height;
      const dx=target.left+target.width/2-rect.left-x,dy=target.top+target.height/2-rect.top-y;
      for(let i=0;i<(gained?1:3);i++){
        const k=Math.max(0,Math.min(1,(age-.04-i*.033)/.37));
        if(!k)continue;
        c.save();c.translate(x+k*dx+Math.sin(k*Math.PI)*(gained?48:-45+15*i),y+k*dy-20*Math.sin(k*Math.PI));
        const s=(gained ? .72:1)*(1-.48*k);c.scale(s,s);
        if(k===1)arc(c,22+(age-.41)*120,0,tau,retro?ink:gained?'#ff608a':'#ffe66a',3);
        else if(gained)path(c,'M0 19L-16 3C-29 -12 -10 -24 0 -12C10 -24 29 -12 16 3Z',retro?ink:'#ff3865',retro?paper:'#fff',3);
        else sparkle(c,0,0,10,retro?ink:'#ffda35');
        c.restore();
      }
    }
  }
  return {flight,links,impact,backdrop,rewards};
})();
