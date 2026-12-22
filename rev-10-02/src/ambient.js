// Modern scenery only. Positions follow the illustration, sizes follow the viewport.
BalloonPop.ambient = (c,{illustrated,world,clock:t,menu,w,h}) => {
  const {wide,style,left,top,width,height}=illustrated;
  const x=u=>left+width*u, y=v=>top+height*v;
  const unit=Math.min(w,h)/480;
  const strength=menu?1:.42;
  const wave=a=>.5+.5*Math.sin(a);
  const fraction=a=>a-Math.floor(a);
  function glow(cx,cy,rx,ry,rgb,alpha){
    c.save();
    c.translate(cx,cy);
    c.scale(rx,ry);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,'rgba('+rgb+',1)');
    g.addColorStop(1,'rgba('+rgb+',0)');
    c.globalAlpha=strength*alpha;
    c.fillStyle=g;
    c.fillRect(-1,-1,2,2);
    c.restore();
  }
  c.save();
  if(world===0){
    // Pollen rises from the flowers and fades before reaching the open sky.
    for(let i=0;i<14;i++){
      const p=fraction(i*.618+t/(12+i%5));
      const u=(i%2?.78:.02)+.2*fraction(i*.387)+.015*Math.sin(t*.6+i);
      c.globalAlpha=strength*.76*Math.sin(Math.PI*p)**2;
      BalloonPop.Art.circle(c,x(u),y(.99-.24*p),unit*(1.1+i%3*.45),'#ffffc6');
    }
  }else if(world===1||world===2){
    // Short, staggered glints below the shoreline or the bridge.
    const sea=world===1;
    const horizon=sea?(wide?[.78,.81,.76]:[.86,.85,.85]):(wide?[.87,.85,.9]:[.86,.9,.88]);
    c.strokeStyle=sea?'#ecffff':'#ffce87';
    c.lineWidth=Math.max(1,unit*1.35);
    for(let i=0;i<24;i++){
      const phase=t*(sea?.87:.65)+i*2.4;
      const u=(sea?.39:.13)+(sea?.58:.62)*fraction(i*.382);
      const cx=x(u+.012*Math.sin(phase*.6));
      const cy=y(horizon[style]+(sea?.073:.068)*fraction(i*.73)+.003*Math.sin(phase));
      const pulse=wave(phase);
      const r=unit*(2+5*pulse)*(sea?1.55:1);
      c.globalAlpha=strength*(sea?.65:.82)*pulse**2;
      c.beginPath();c.moveTo(cx-r,cy);c.lineTo(cx+r,cy);c.stroke();
    }
  }else if(world===3){
    // Slowly changing northern light, with sparse snow near the treeline.
    const u=.49+.24*Math.sin(t*.21);
    glow(x(u),y(.23-.18*u),width*.32,height*.09,'85,255,224',.29*wave(t*.46));
    for(let i=0;i<16;i++){
      const p=fraction(i*.618+t/(13+i%4));
      const side=.015+.17*fraction(i*.411)+.012*Math.sin(t*.58+i);
      c.globalAlpha=strength*.72*Math.sin(Math.PI*p);
      BalloonPop.Art.circle(c,w*(i%2?side:1-side),h*(.56+.42*p),unit*(1+i%3*.38),'#fff');
    }
  }else{
    // Warm pools of light on the fairground, without additional fireworks.
    const wheel=wide?[[.13,.57],[.13,.66],[.11,.58]]:[[.24,.67],[.29,.76],[.72,.68]];
    const [u,v]=wheel[style];
    const radius=height*(wide?.19:.115);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      glow(x(u)+radius*Math.cos(a),y(v)+radius*Math.sin(a),radius*.52,radius*.52,
        '255,202,79',.45*wave(t*.8-a));
    }
    glow(x(u>.5?.17:.85),y(.77),width*.17,height*.12,'255,174,64',.24*wave(t*.59));
  }
  c.restore();
};
