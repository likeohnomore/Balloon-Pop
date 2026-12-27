// Celebration painted entirely inside the HUD. Game time freezes it on pause.
// All motion is deterministic and independent of balloon physics and input.
BalloonPop.Streak=(()=>{
  'use strict';
  const tiers=BalloonPop.Round.salutes;
  const styles=[
    ['NICE!',      '#13cfda','#0055b7','#132454'],
    ['AWESOME!',   '#9079ff','#5935bb','#22165f'],
    ['RAMPAGE!',   '#ff694b','#cd154e','#540e39'],
    ['ON FIRE!',   '#ff9c27','#e32d17','#601332'],
    ['LEGENDARY!', '#ff58c5','#753ccb','#2e114e'],
    ['UNSTOPPABLE!','#35eced','#0c68ed','#081a4a']
  ];
  const clamp=n=>Math.min(1,Math.max(0,n)),lifetime=1.32;
  function paint(c,w,h,index,t,retro=false,reduced=false){
    const [label,light,base,dark]=styles[index],count=tiers[index];
    const ink=retro?'#49280d':dark, gold=retro?'#ffcd56':'#ffce44',paper=retro?'#ffe9a7':'#ffffff';
    c.clearRect(0,0,w,h);
    if(t<0||t>=lifetime)return;
    const age=reduced?.52:t, rise=clamp(age/.19),fall=clamp((lifetime-age)/.23);
    const enter=1-(1-rise)**3;
    c.save();
    c.globalAlpha=reduced?1:Math.min(clamp(age/.068),fall);
    c.translate(w*.5,h*.5);
    const size=h/40;
    const font=retro?'bold 24px monospace':'italic 1000 24px "Arial Black","Segoe UI",sans-serif';
    c.font=font;
    const tw=Math.ceil(c.measureText(label).width),a=tw/2+34;
    const sx=Math.min(size,w/(2*a+(retro?28:64)));
    c.scale(sx*(.58+.42*enter+.05*Math.sin(Math.PI*rise)),size*(.72+.28*enter+.04*Math.sin(Math.PI*rise)));
    c.translate(0,(1-enter)*6-(1-fall)*3);
    const poly=(p,fill,stroke,width=1)=>{
      c.beginPath();c.moveTo(p[0],p[1]);for(let k=2;k<p.length;k+=2)c.lineTo(p[k],p[k+1]);c.closePath();
      c.fillStyle=fill;c.fill();
      if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
    };
    const gradient=(...colors)=>{
      const g=c.createLinearGradient(0,-14,0,14);
      colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
    };
    c.lineJoin='round';
    const wing=retro?ink:gradient(light,base,dark),face=retro?gold:gradient('#fff7ab','#ffde46','#ff941d');
    for(const dir of [-1,1]){
      c.save();c.scale(dir,1);
      const length=(retro?14:22+index*2)*enter;
      for(let j=0;j<3;j++){
        const x=a-12,y=-11+j*9,end=x+length+9-j*4;
        poly([x,y,end,y-4,end-7,y+3,x,y+5],j===1?gold:wing,ink,1.3);
      }
      if(!retro)for(let j=0;j<10;j++){
        const f=clamp((age-.05*(j%4))/(.52+j%3*.16));
        if(!f||f===1)continue;
        c.save();c.translate(a+8+f*(28+7*j),((j*7)%29-14)*(1.3-.58*f));
        c.globalAlpha*=Math.sin(Math.PI*f);
        const r=j%3===0?5:3;
        if(j%2===0)poly([-r,0,-1,-1,0,-r,1,-1,r,0,1,1,0,r,-1,1],gold,ink,.9);
        else poly([0,-1,6+j,-2,5+j,1,-2,1],j%3?base:gold);
        c.restore();
      }
      c.restore();
    }
    const panel=[-a+9,-15,a,-15,a-10,15,-a,15];
    c.save();c.translate(0,1.8);poly(panel,ink,ink,2.4);c.restore();
    poly(panel,wing,ink,2.2);poly([-a+10,-13,a-3,-13,a-4,-11,-a+10,-10],retro?gold:light);
    c.textAlign='center';c.textBaseline='middle';
    const text=(s,x,y,fill,stroke,width)=>{
      c.lineWidth=width;c.strokeStyle=stroke;c.strokeText(s,x,y);
      c.fillStyle=fill;c.fillText(s,x,y);
    };
    const tx=17;
    text(label,tx,2,ink,ink,3.8);
    text(label,tx,.2,retro?gold:gradient(paper,'#fffce0','#ffc94a'),ink,2.7);
    if(!retro&&!reduced){
      // A single narrow highlight passes across the lettering.
      const pos=clamp((age-.16)/.65);
      if(pos>0&&pos<1){
        c.save();c.translate(-a+2*a*pos,0);c.beginPath();
        c.moveTo(-2,-14);c.lineTo(13,-14);c.lineTo(0,14);c.lineTo(-15,14);c.closePath();c.clip();
        c.translate(a-2*a*pos,0);c.fillStyle=paper;c.fillText(label,tx,.2);c.restore();
      }
    }
    c.translate(-a+21,0);
    if(!retro)c.rotate(-.07*(1-rise));
    poly([-15,-16,16,-16,19,-7,15,12,0,18,-16,13,-19,-6],face,ink,2.1);
    c.font=(retro?'bold ':'italic 1000 ')+(count>=100?16:21)+'px '+(retro?'monospace':'"Arial Black","Segoe UI",sans-serif');
    c.fillStyle=ink;c.fillText(count,-.4,.4,32);
    c.restore();
  }
  function show(el,g,retro){
    const age=g.clock-g.saluteAt;
    if(!g.campaign||!g.hitRun||age<0||age>=lifetime){
      if(!el.hidden)el.hidden=true;return;
    }
    const i=tiers.findLastIndex(n=>g.hitRun>=n);
    if(i<0){el.hidden=true;return}
    if(el.hidden)el.hidden=false;
    const dpr=Math.min(3,Math.max(2,window.devicePixelRatio||1)),w=Math.round(el.clientWidth*dpr),h=Math.round(el.clientHeight*dpr);
    if(!w||!h)return;
    if(el.width!==w||el.height!==h){el.width=w;el.height=h}
    paint(el.getContext('2d'),w,h,i,age,retro,BalloonPop.Art.reduced);
  }
  return {paint,show,styles,lifetime};
})();
