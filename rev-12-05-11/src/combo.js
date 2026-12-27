BalloonPop.Combo=(()=>{
  'use strict';
  const {reduced,sparkle}=BalloonPop.Art;
  const colors=['#ffdc59','#ff7996','#9bfff2','#fff6cb','#b799ff'];
  function badge(el,g,t){
    const stage=g.stage,n=g.combo;
    const text=g.campaign?(n>1?'×'+Math.min(n,5):''):g.challenge?.kind==='clean'||g.chapter===5?
      (n>1?'×'+Math.min(n,5):''):g.fever?(stage===7?'★ ':'')+'×5 · '+n:
      n>1?(g.config.task==='chain'?t.combo+' '+n:'×'+n):'';
    if(el.textContent!==text)el.textContent=text;
    const next=BalloonPop.Round.thresholds[stage];
    const start=BalloonPop.Round.thresholds[stage-1]||0;
    if(el.dataset.rank!==String(stage))el.dataset.rank=stage;
    if(el._combo!==n){
      el._combo=n;
      el.style.setProperty('--charge',((next?(n-start)/(next-start):1)*100)+'%');
    }
    const title=stage?t.stages[stage]+' · '+n+(next?' / '+next:''):'';
    if(el.title!==title)el.title=title;
    const pulse=g.clock-g.stageAt;
    if(!reduced&&stage&&pulse>=0&&pulse<.42){
      const k=pulse/.42;
      el.style.transform='scale('+(1+.18*Math.sin(Math.PI*k)*(1-k))+')';
    }else el.style.transform='';
  }
  function backdrop(c,g,retro){
    const stage=g.stage;
    if(stage<4||g.zen||g.campaign)return;
    const age=g.clock-g.stageAt;
    const w=g.w,h=g.h;
    const edge=Math.min(w*.075,54*g.scale);
    c.save();
    for(let side=0;side<2;side++){
      c.save();
      if(side){c.translate(w,0);c.scale(-1,1);}
      const shade=c.createLinearGradient(0,0,edge,0);
      const tone=retro?'#764310':stage===7?'#c690ff':stage>=5?'#ffbf35':'#47e8ff';
      shade.addColorStop(0,tone+'78');shade.addColorStop(1,tone+'00');
      c.fillStyle=shade;c.fillRect(0,0,edge,h);
      if(!reduced&&stage>=5&&age>=0&&age<1.6){
        const legend=stage>=6;
        for(let i=0;i<(legend?18:11);i++){
          const u=(age-i%4*.055)/1.32;
          if(u<0||u>1)continue;
          const x=edge*.24+w*(.035+.14*((7*i+side)%13)/13)*u;
          const y=h*(.66+.26*(i%3)/3-(1.14+i%5*.25)*u+1.6*u*u);
          c.save();c.translate(x,y);c.rotate(i+u*7);
          c.globalAlpha=Math.min(1,4*(1-u))*.87;
          c.fillStyle=retro?'#402806':colors[(i+side)%5];
          if(legend&&!retro&&i%2===0)sparkle(c,0,0,10*g.scale,c.fillStyle);
          else c.fillRect(-3*g.scale,-6*g.scale,6*g.scale,12*g.scale);
          c.restore();
        }
      }
      c.restore();
    }
    if(stage>=6&&!reduced&&age>=0&&age<1.35){
      // A fan of stars behind the field, leaving the central aiming area clear.
      c.globalAlpha=Math.sin(Math.PI*age/1.35);
      for(let j=-3;j<=3;j++){
        const x=w/2+j*Math.min(w/8,56*g.scale);
        const y=(33+Math.abs(j)*8+16*(1-age/1.35))*g.scale;
        const size=(j===0?19:11)*g.scale;
        if(retro){c.fillStyle='#422508';c.fillRect(x-size/2,y-size/2,size,size);}
        else sparkle(c,x,y,size,stage===7?'#e7cbff':'#fff3a4');
      }
    }
    c.restore();
  }
  return {badge,backdrop};
})();