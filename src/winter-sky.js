// The static village and decorated tree are painted only on scene changes.
// Snow uses the existing scenery clock, including its reduced-motion and busy modes.
BalloonPop.WinterSky=(()=>{
  const {path,circle,gradient,sparkle}=BalloonPop.Art;
  const frac=n=>n-Math.floor(n);
  function halo(c,x,y,r,tint){
    const glow=c.createRadialGradient(x,y,0,x,y,r);
    glow.addColorStop(0,tint+'ac');glow.addColorStop(1,tint+'00');
    circle(c,x,y,r,glow);
  }
  function paint(c,{w,h,s,retro,menu,color:f,winter}){
    const {tier,hero}=winter;
    const rect=(x,y,w,h,fill)=>{c.fillStyle=fill;c.fillRect(x,y,w,h)};
    const snow=f('#e6faff',5),shade=f('#85badf',3),pine=f('#0d4969',1);
    const light=f('#ffe68f',5),ink=f('#152955',0);
    c.save();
    rect(0,0,w,h,gradient(c,0,h*.88,f('#10183f',0),f('#234b85',2),f('#277fab',3),f('#ffb9ad',4)));
    if(!retro){
      c.save();c.scale(w/1000,h/700);
      path(c,'M-40 0Q180 360 470 120T1040 -20V0H-40Z',gradient(c,0,205,'#18e7be00','#55f5cd18','#61facb63'));
      path(c,'M1000 0Q830 320 480 210T0 130V0Z',gradient(c,0,256,'#7affda00','#2aedbd0a','#4ee9de3d'));
      c.restore();
    }
    for(let i=0;i<94;i++){
      const x=w*frac(i*.618),y=h*frac(i*.419)*.76;
      if(i%11===1&&!retro)sparkle(c,x,y,4*s,'#fff6ca');
      else circle(c,x,y,(i%3*.55+.9)*s,f('#d2faff85',5));
    }
    const moonX=w*(hero&&w>h*1.2 ? .9 : .81),moonY=h*.226,R=Math.min(w,h)*.058;
    if(!retro)halo(c,moonX,moonY,4.2*R,'#ffecb3');
    circle(c,moonX,moonY,R,light);
    if(!retro)for(const [x,y,a] of [[-.35,.4,.18],[.5,-.1,.12],[-.18,.16,.07]])circle(c,moonX+x*R,moonY+y*R,a*R,'#f2cd84');
    if(hero){
      // Warm bulbs at the margins frame the tree without crossing the playfield.
      for(const side of [0,1]){
        c.save();if(side){c.translate(w,0);c.scale(-1,1)}
        const span=Math.min(w*.41,430),dip=Math.min(h*.11,86);
        c.beginPath();c.moveTo(-2,0);c.quadraticCurveTo(span*.5,2*dip,span,-10);
        c.strokeStyle=pine;c.lineWidth=3;c.stroke();
        for(let i=0;i<8;i++){
          const a=(i+.45)/8,x=span*a,y=4*dip*a*(1-a)-10*a*a;
          const col=f(['#ffa67a','#7fffe8','#ffed95','#ff667f'][i%4],i%2?5:3);
          if(!retro)halo(c,x,y+7,15*s,col);
          rect(x-2,y-1,4,6,pine);circle(c,x,y+7,Math.max(2.5,4.7*s),col);
        }
        c.restore();
      }
    }
    function at(x,y,k,draw){
      c.save();c.translate(x,y);c.scale(k,k);draw();c.restore();
    }
    // A ridge of ice, two layers of firs, then the lighted village.
    for(let i=0;i<10;i++){
      const k=(.38+.48*frac(i*.687))*Math.max(w/960,h/800);
      at((i-.5)*w/8,h*.87,k,()=>{
        path(c,'M-315 0L-55 -251L0 -308L168 -148L298 0Z',f('#527fba',2));
        path(c,'M0 -308L168 -148L298 0H-19L32 -173Z',f('#395d9a',1));
        path(c,'M-118 -186L0 -308L130 -183L54 -220L66 -179L-9 -244L-69 -183L-54 -220Z',f('#b0e1fc',5));
      });
    }
    function fir(x,y,k){
      at(x,y,k,()=>{
        rect(-4,-26,8,26,pine);
        for(let j=0;j<3;j++)at(0,-5-j*23,1-j*.16,()=>{
          path(c,'M0 -64L-34 -8Q-15 2 0 -7Q19 2 34 -8Z',pine);
          path(c,'M0 -64L-26 -21L-10 -25L-5 -19L7 -25L24 -23Z',shade);
          path(c,'M0 -66L-22 -30L-10 -34L-4 -28L8 -34L22 -29Z',snow);
        });
      });
    }
    for(let i=0;i<36;i++)fir(w*i/35,h*(.78+.038*Math.cos(i*.72)),s*(.38+frac(i*.571)*.78));
    rect(0,h*.77,w,h*.23,gradient(c,h*.77,h,snow,shade));
    function cottage(x,y,k,accent){
      at(x,y,k,()=>{
        rect(-52,-60,104,61,f('#72516c',1));rect(18,-60,34,61,f('#473d66',0));
        rect(26,-98,13,38,accent);rect(23,-102,19,7,snow);
        path(c,'M-68 -56L-17 -108H17L68 -56Z',accent,ink,3);
        path(c,'M-56 -55L-17 -103L24 -55Z',f('#986175',2));
        path(c,'M-65 -58L-17 -108H17L66 -59H26L-17 -104Z',null,snow,9);
        path(c,'M-63 -56L-17 -105L25 -56',null,snow,9);
        for(const a of [-38,-9,34]){
          if(!retro)halo(c,a,-33,33,'#ff933b');
          rect(a-10,-46,20,27,ink);rect(a-8,-44,16,23,light);
          rect(a-1,-44,2,23,accent);rect(a-8,-35,16,2,accent);rect(a-11,-21,22,4,snow);
        }
        circle(c,-17,-74,9,ink);circle(c,-17,-74,6,light);
      });
    }
    for(let i=0;i<7;i++)cottage(w*(i+.22)/6.7,h*(.8+.027*Math.sin(i*12)),Math.min(w/945,s)*(.74+frac(i*.39)*.55),i%2?f('#ca4762',1):pine);
    c.save();c.scale(w/1000,h/700);
    path(c,'M0 562Q270 529 561 588T1000 540V706H0Z',gradient(c,535,696,snow,f('#7ea6e0',3)));
    path(c,'M0 610Q293 694 580 606T1000 630V705H0Z',gradient(c,559,700,snow,shade));
    c.restore();
    for(let i=0;i<3;i++)fir(w-(10+i*48)*s,h*(.98-.045*i),s*(2.5-i*.45));
    function tree(){
      rect(-14,-49,28,50,f('#813946',1));
      for(let j=0;j<4;j++)at(0,-j*44-4,1-j*.15,()=>{
        path(c,'M0 -129Q-40 -58 -96 -29Q-88 -10 -54 -14Q-39 3 -12 -10Q10 10 35 -9Q81 -6 96 -29Q51 -50 0 -129Z',
          gradient(c,-124,0,f('#34c8ac',3),f('#078174',2),f('#004459',0)),pine,3);
        path(c,'M-83 -37Q-34 -55 0 -120Q33 -58 84 -37Q69 -25 44 -36Q32 -17 13 -25Q-4 -14 -29 -29Q-48 -19 -61 -33Z',shade);
        path(c,'M-83 -37Q-34 -62 0 -122Q29 -64 84 -37Q66 -34 48 -46Q28 -31 10 -41Q-5 -25 -29 -40Q-46 -30 -59 -42Z',snow);
        path(c,'M-68 -49Q0 -7 68 -49',null,light,2.4);
        for(let a=-2;a<=2;a++){
          const x=a*29,y=-27-4*a*a;
          const color=f(['#ff4972','#ffe052','#73ffe2','#fa6687','#ffdc4c'][(a+2+j)%5],a%2?5:3);
          if(tier===3&&!retro)halo(c,x,y,19,color);
          circle(c,x,y,4,tier===3?light:color);
          if(j<3&&(a+j)%2===0&&Math.abs(a)<2&&tier>0){
            circle(c,x,y+11,8,ink);circle(c,x,y+10,7,tier===1?light:color);
            circle(c,x-2,y+7,2,snow);
          }
        }
        if(tier>=2){
          const x=[-37,32,-24,14][j],y=j===3?-68:-51;
          circle(c,x,y,9,pine);
          circle(c,x,y,8,f('#54aeef',2));
          sparkle(c,x,y,7,snow);
        }
      });
      if(!retro)halo(c,0,-214,tier===3?68:32,'#ffd74d');
      path(c,'M0 -238L7 -221L26 -220L11 -207L16 -190L0 -200L-16 -190L-11 -207L-26 -220L-7 -221Z',
        tier===3?light:f('#ffb737',4),f('#fffdd3',5),3);
      if(tier===3)sparkle(c,0,-214,13,snow);
      for(const [x,y,k,col] of [[-75,-8,.9,'#ff4460'],[46,-2,1.1,'#da3566'],[78,1,.74,'#09bead']]){
        at(x,y,k,()=>{
          rect(-20,-24,42,30,f(col,1));rect(-20,-24,42,8,f('#81114a50',0));
          rect(-23,-29,48,9,f(col,2));rect(-3,-29,9,35,light);
          if(!retro){rect(-23,-29,48,2,'#fffa');rect(14,-20,8,26,'#2b114133');}
          path(c,'M0 -29C-32 -32 -12 -53 0 -29C8 -53 32 -32 0 -29',null,light,4);
        });
      }
    }
    if(hero){
      const {x,bottom,size}=hero;
      if(!retro)halo(c,x,bottom-size*.45,size*.7,'#3accca');
      c.beginPath();c.ellipse(x,bottom,size*.51,size*.05,0,0,Math.PI*2);c.fillStyle=snow;c.fill();
      at(x,bottom,size/250,tree);
    }else at(w*.133,h*.93,Math.min(w/390,h/610),tree);
    c.restore();
  }
  function snow(c,{w,h,clock,menu,retro,color,winter}){
    if(winter.hero&&winter.tier===3&&!retro){
      const {x,bottom,size}=winter.hero,k=size/250;
      for(let j=0;j<4;j++)for(let a=-2;a<=2;a++){
        const scale=k*(1-j*.15);
        const y=bottom-k*(4+44*j)-(27+4*a*a)*scale;
        sparkle(c,x+29*a*scale,y,scale*(6+4*Math.sin(clock*2.7+j+a*2)),'#fffadb');
      }
    }
    const n=menu?54:31;
    c.fillStyle=color(menu?'#edffffbc':'#edffff70',5);
    for(let i=0;i<n;i++){
      const x=w*frac(i*.382+Math.sin(clock*.58+i)*.016);
      const y=h*frac(i*.7549+clock*(.019+.006*(i%4)));
      const r=1+i%3*.47;
      if(retro)c.fillRect(x,y,3,3);
      else{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();}
    }
  }
  return {paint,snow};
})();
