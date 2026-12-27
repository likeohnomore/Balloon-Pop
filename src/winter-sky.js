// The illustration is painted once per layout. Keep the low-cost vector village
// for offline image failures and the pixel version of the Polar Night reward.
// Snow uses the existing scenery clock, including its reduced-motion and busy modes.
BalloonPop.WinterSky=(()=>{
  const {path,circle,gradient,sparkle}=BalloonPop.Art;
  const frac=n=>n-Math.floor(n);
  function halo(c,x,y,r,tint){
    const glow=c.createRadialGradient(x,y,0,x,y,r);
    glow.addColorStop(0,tint+'ac');glow.addColorStop(1,tint+'00');
    circle(c,x,y,r,glow);
  }
  const palettes=[
    ['#21489b','#567fca','#c2d5ec','#ffb18e'],
    ['#063b60','#146588','#45b2bb','#ffe6cc'],
    ['#1a1849','#553883','#ac67a5','#ffbd97'],
    ['#10183f','#234b85','#277fab','#ffb9ad'],
    ['#161438','#3f226a','#913d89','#fe948d']
  ];
  function paint(c,scene){
    const {w,h,world,winter,retro,menu,refresh}=scene;
    if(retro)return village(c,scene);
    const wide=w>=h;
    const file='winter-'+world+(wide?'-wide':'')+'.webp';
    const image=BalloonPop.sceneryImage(file,refresh);
    winter.hero=null;
    if(image===false)return village(c,scene);
    if(!image){
      c.fillStyle=gradient(c,0,h,...palettes[world]);
      c.fillRect(0,0,w,h);
      return;
    }
    const iw=image.naturalWidth,ih=image.naturalHeight;
    c.save();
    c.imageSmoothingQuality='high';
    // On phones the menu occupies most of the lower half. Fit the skyline
    // above it while keeping the ornaments at the top and the logo in open sky.
    let bottom=h;
    if(menu&&!wide&&winter.panelTop>0){
      bottom=Math.min(h,Math.max(h*.5,winter.panelTop+w*.12));
      c.fillStyle='#102745';
      c.fillRect(0,0,w,h);
      // Only compress the empty strip between the crescent and the skyline.
      const upper=[.202,.27,.12,.24,.135][world],lower=.61;
      const top=Math.min(upper*w/iw*ih,bottom*.36);
      const low=Math.min((1-lower)*w/iw*ih,bottom*.53);
      c.drawImage(image,0,0,iw,ih*upper,0,0,w,top);
      c.drawImage(image,0,ih*upper,iw,ih*(lower-upper),0,top-.5,w,bottom-low-top+1);
      c.drawImage(image,0,ih*lower,iw,ih*(1-lower),0,bottom-low,w,low);
      c.fillStyle=gradient(c,bottom*.87,bottom,'#10274500','#102745');
      c.fillRect(0,bottom*.87,w,bottom*.13+1);
    }else{
      // Prioritize landmarks over a close centre crop on tablets and ultrawide displays.
      const sw=Math.min(iw,Math.max(iw*.95,ih*w/h));
      const sh=Math.min(ih,Math.max(ih*(wide?.85:.64),iw*h/w));
      c.drawImage(image,(iw-sw)*.5,(ih-sh)*(wide?.45:.94),sw,sh,0,0,w,h);
    }
    const variant=winter.polar?2:winter.variant;
    if(variant===1){
      c.fillStyle=gradient(c,0,bottom,'#ed85a855','#ffbf7885','#ffd59812');
      c.fillRect(0,0,w,bottom);
      halo(c,w*.6,bottom*.62,Math.min(w,bottom)*.51,'#ffd5a1');
    }else if(variant===2){
      c.fillStyle=gradient(c,0,bottom,'#050e50bc','#11146f5e','#061c5514');
      c.fillRect(0,0,w,bottom);
      c.globalCompositeOperation='screen';
      // Soft ribbons of light, painted into the backdrop only once per layout.
      const ribbon=gradient(c,0,bottom*.17,'#56baff00','#5ce8ff34','#4bffd960','#62fff100');
      c.fillStyle=ribbon;
      for(let x=0;x<w;x+=2){
        const u=x/w,y=.14+.06*Math.sin(u*6+.52)+.028*Math.cos(u*11);
        c.save();
        c.globalAlpha=.52+.19*Math.sin(u*23)+.1*Math.sin(u*43)+.11*frac(x*.272);
        c.translate(x,bottom*y);
        c.transform(1,0,-.38,1,0,0);
        c.fillRect(0,0,2.4,bottom*.17);
        c.restore();
      }
    }
    c.restore();
    if(!menu){
      c.fillStyle=gradient(c,0,h,'#0927580e','#09275814','#141d4d52');
      c.fillRect(0,0,w,h);
    }
  }
  function village(c,{w,h,s,retro,menu,color:f,winter,world}){
    const {tier,variant,polar}=winter;
    const hero=winter.hero=menu&&w>h*1.14?
      {x:w*.17,bottom:h*.925,size:Math.min(w*.285,h*.57)}:null;
    const rect=(x,y,w,h,fill)=>{c.fillStyle=fill;c.fillRect(x,y,w,h)};
    const snow=f('#e6faff',5),shade=f('#85badf',3),pine=f('#0d4969',1);
    const light=f('#ffe68f',5),ink=f('#152955',0);
    c.save();
    const sky=polar?palettes[3]:variant===1?['#664f9e','#d27796','#ffc6a5','#fdf8d3']:
      variant===2?['#071431','#16315d','#176479','#69e6cf']:palettes[world];
    rect(0,0,w,h,gradient(c,0,h*.88,f(sky[0],0),f(sky[1],2),f(sky[2],3),f(sky[3],4)));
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
    if(menu){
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
      at((i-.5)*w/8,h*.87,k*(world===3?1:.53),()=>{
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
    if(world===2){
      for(let i=0;i<17;i++){
        const x=i*w/16,bh=h*(.1+.24*frac(i*.73)),bw=w/18;
        const y=h*.85-bh;
        rect(x,y,bw,bh,i%2?ink:pine);rect(x-1,y,bw+2,5*s,snow);
        for(let j=0;j<7;j++)for(let n=0;n<3;n++)if((j+n+i)%3)
          rect(x+bw*(.1+n*.3),y+bh*(.12+j*.12),bw*.14,bh*.05,j%3?light:shade);
      }
    }else if(world===1){
      rect(0,h*.74,w,h*.15,gradient(c,h*.74,h*.88,f('#3c94bb',2),f('#a1f7ff',5)));
      for(let j=0;j<26;j++)rect(w*frac(j*.41),h*(.75+.098*frac(j*.61)),s*(14+j%6*7),2*s,snow);
    }else for(let i=0;i<7;i++)cottage(w*(i+.22)/6.7,h*(.8+.027*Math.sin(i*12)),Math.min(w/945,s)*(.74+frac(i*.39)*.55),i%2?f('#ca4762',1):pine);
    c.save();c.scale(w/1000,h/700);
    path(c,'M0 562Q270 529 561 588T1000 540V706H0Z',gradient(c,535,696,snow,f('#7ea6e0',3)));
    path(c,'M0 610Q293 694 580 606T1000 630V705H0Z',gradient(c,559,700,snow,shade));
    c.restore();
    for(let i=0;i<2;i++)fir(w-(10+i*48)*s,h*(.98-.045*i),s*(1.9-i*.45));
    const red=f('#cf3451',1);
    if(world===0)at(w*.857,h*.855,s*1.13,()=>{
      path(c,'M-45 0L-26 -115H26L45 0Z',f('#f8dfc7',4),pine,3);
      path(c,'M-43 -108Q0 -201 43 -108Z',red,pine,3);
      path(c,'M-43 -108Q0 -201 43 -108',null,snow,8);
      rect(-13,-40,26,40,pine);rect(-9,-36,18,16,light);
      c.translate(0,-101);c.rotate(.52);
      for(let i=0;i<4;i++){c.rotate(Math.PI/2);path(c,'M0 0V-77H19V-24H0',snow,pine,4);
        for(let j=0;j<3;j++)rect(3,-70+j*16,13,6,red);}
      circle(c,0,0,11,red);
    });
    if(world===1)at(w*.85,h*.79,s*1.28,()=>{
      path(c,'M-26 0L-13 -143H13L26 0Z',snow,pine,3);
      path(c,'M-21 -48L20 -71L22 -47L-24 -21Z M-16 -104L14 -121L16 -102L-18 -81Z',red);
      rect(-22,-158,44,31,ink);rect(-16,-155,32,22,light);
      path(c,'M-27 -156L0 -179L27 -156Z',red,pine,3);
      if(!retro)halo(c,0,-145,62,'#ffe9a7');
    });
    if(world===3)cottage(w*.85,h*.87,1.22*s,red);
    if(world===4)at(w*.83,h*.7,s,()=>{
      path(c,'M-55 106L0 0L55 106',null,pine,12);
      for(let i=0;i<12;i++){
        c.rotate(Math.PI/6);path(c,'M0 0V-77L39 -67',null,shade,3);
        circle(c,0,-77,11,i%2?red:pine);circle(c,0,-77,6,light);
      }
      circle(c,0,0,14,red);sparkle(c,0,0,11,light);
    });
    const tree=()=>drawTree(c,f,retro,tier);
    if(hero){
      const {x,bottom,size}=hero;
      if(!retro)halo(c,x,bottom-size*.45,size*.7,'#3accca');
      c.beginPath();c.ellipse(x,bottom,size*.51,size*.05,0,0,Math.PI*2);c.fillStyle=snow;c.fill();
      at(x,bottom,size/250,tree);
    }else at(w*.133,h*.93,Math.min(w/390,h/610),tree);
    c.restore();
  }
  function drawTree(c,f,retro,tier,lights=5){
    const rect=(x,y,w,h,fill)=>{c.fillStyle=fill;c.fillRect(x,y,w,h)};
    const snow=f('#e6faff',5),shade=f('#85badf',3),pine=f('#0d4969',1);
    const light=f('#ffe68f',5),ink=f('#152955',0);
    function at(x,y,k,draw){
      c.save();c.translate(x,y);c.scale(k,k);draw();c.restore();
    }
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
        const lit=tier===3&&j<lights;
        if(lit&&!retro)halo(c,x,y,22,color);
        circle(c,x,y,lit?5:4,lit?light:color);
        if(lit&&!retro)sparkle(c,x,y,8,snow);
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
    const star=tier===3&&lights>4;
    if(!retro)halo(c,0,-214,star?68:32,'#ffd74d');
    path(c,'M0 -238L7 -221L26 -220L11 -207L16 -190L0 -200L-16 -190L-11 -207L-26 -220L-7 -221Z',
      star?light:f('#ffb737',4),f('#fffdd3',5),3);
    if(star)sparkle(c,0,-214,13,snow);
    for(const [x,y,k,col] of [[-75,-8,.9,'#ff4460'],[46,-2,1.1,'#da3566'],[78,1,.74,'#09bead']]){
      at(x,y,k,()=>{
        rect(-20,-24,42,30,f(col,1));rect(-20,-24,42,8,f('#81114a50',0));
        rect(-23,-29,48,9,f(col,2));rect(-3,-29,9,35,light);
        if(!retro){rect(-23,-29,48,2,'#fffa');rect(14,-20,8,26,'#2b114133');}
        path(c,'M0 -29C-32 -32 -12 -53 0 -29C8 -53 32 -32 0 -29',null,light,4);
      });
    }
  }
  // Light one garland at a time, then leave the completed postcard on screen.
  function postcard(canvas,retro){
    const f=(color,i)=>retro?['#613c12','#945715','#cd821e','#efad32','#ffce58','#ffe993'][i]:color;
    const c=canvas.getContext('2d');
    const start=performance.now();
    let previous=-1;
    function frame(now){
      if(!canvas.getClientRects().length)return;
      const lights=BalloonPop.Art.reduced?5:Math.min(5,Math.floor((now-start)/190));
      if(lights<5)requestAnimationFrame(frame);
      if(previous===lights)return;
      previous=lights;
      c.setTransform(2,0,0,2,380,504);
      c.clearRect(-190,-252,380,270);
      if(!retro)halo(c,0,-91,145,'#147ba1');
      for(let i=1;i<=38;i++){
        const x=frac(i*.618)*348-174,y=frac(i*.419)*206-222;
        if(Math.abs(x)<105+y*.35)continue;
        if(i%3)circle(c,x,y,1+i%2,f('#d7f8ff',1));
        else sparkle(c,x,y,lights>3?7:4,f('#fff6c1',0));
      }
      c.beginPath();c.ellipse(0,0,126,11,0,0,Math.PI*2);c.fillStyle=f('#c2edff',4);c.fill();
      c.beginPath();c.ellipse(0,-2,111,8,0,0,Math.PI*2);c.fillStyle=f('#f2ffff',5);c.fill();
      drawTree(c,f,retro,3,lights);
    }
    frame(start);
  }
  // Match the winter preview without consuming any gameplay randomness.
  let seed=569;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const flakes=Array.from({length:190},(_,i)=>{
    const near=i<78?i>=58:i%4===0;
    return {near,x:rnd(),y:rnd(),r:near?2.15+1.4*rnd():.72+rnd()*1.08,
      speed:near?48+26*rnd():19+21*rnd(),phase:rnd()*Math.PI*2,
      opacity:near?.52+rnd()*.32:.22+rnd()*.37};
  });
  // Scale both layers independently so a short viewport never loses the near snow.
  const distantFlakes=flakes.filter(f=>!f.near),nearFlakes=flakes.filter(f=>f.near);
  function snow(c,{w,h,clock,menu,retro,color,winter}){
    if(winter.hero&&winter.tier===3&&!retro){
      const {x,bottom,size}=winter.hero,k=size/250;
      for(let j=0;j<4;j++)for(let a=-2;a<=2;a++){
        const scale=k*(1-j*.15);
        const y=bottom-k*(4+44*j)-(27+4*a*a)*scale;
        sparkle(c,x+29*a*scale,y,scale*(6+4*Math.sin(clock*2.7+j+a*2)),'#fffadb');
      }
    }
    if(retro)return;
    const t=BalloonPop.Art.reduced?0:clock;
    const n=Math.min(flakes.length,Math.max(58,Math.round((menu?87:78)*Math.sqrt(w*h/(390*742)))));
    const distantCount=n-Math.ceil(n/4),drift=winter.drift||0;
    c.save();
    for(let i=0;i<n;i++){
      const {near,x,y,r,speed,phase:p,opacity}=i<distantCount?distantFlakes[i]:nearFlakes[i-distantCount];
      const cy=(y*(h+18)+t*speed)%(h+18)-9;
      const px=x*w+7*t+Math.sin(.85*t+p)*(near?15:7)+Math.cos(.48*t+p)*4+drift*(near?1:.5);
      const cx=((px%(w+10))+w+10)%(w+10)-5;
      c.globalAlpha=opacity*(.93+.07*Math.sin(p+t));
      if(near){
        circle(c,cx,cy,r*1.67,'#dafcff28');circle(c,cx,cy,r*1.14,'#dcfaff63');
        circle(c,cx,cy,r*.84,'#fbffff');circle(c,cx-.4,cy-.6,r*.47,'#ffffff');
      }else circle(c,cx,cy,r,'#efffff');
    }
    c.restore();
  }
  // Count only visible winter play time. Gaps survive pauses, resizes and retries.
  function flight(c,scene,dt){
    const {w,h,color:f,winter,retro}=scene;
    const state=scene.sleigh??={wait:48+Math.random()*38,blue:Math.random()<.5,age:0};
    if(state.wait>0){
      state.wait-=dt;
      if(state.wait>0)return;
      winter.onFly?.();
    }
    state.age+=dt;
    const p=state.age/9;
    if(p>=1){state.blue=!state.blue;state.age=0;state.wait=160+Math.random()*115;return;}
    const blue=state.blue,scale=Math.min(w/720,h/560,1.1);
    const x=(w+380*scale)*p-190*scale;
    const y=h*(.39-.105*Math.sin(Math.PI*p))+(blue?-.02:.016)*h*Math.sin(p*7);
    const outline=f('#223452',0),white=f('#fff7e2',5),gold=f('#ffcb58',4);
    const coat=f(blue?'#2282e7':'#dd2846',1),body=f(blue?'#dfedff':'#a9683c',blue?4:2);
    c.save();c.translate(blue?w-x:x,y);c.scale(blue?-scale:scale,scale);
    c.globalAlpha=scene.menu ? .96 : .81;
    for(let i=0;i<9;i++)sparkle(c,-101-i*9,13+6*Math.sin(i+state.age*3),4-i*.32,white);
    path(c,'M-79 7L-71 21H-16L-6 8M-94 22H-2Q9 22 10 12',null,gold,4);
    for(let i=0;i<3;i++){
      c.fillStyle=[gold,coat,f('#19bf94',3)][i];c.fillRect(-94+7*i,-26-i*6,20,25);
      c.fillStyle=white;c.fillRect(-86+7*i,-26-i*6,4,25);
    }
    path(c,'M-69 -3Q-69 -51 -42 -43Q-23 -37 -21 4Z',coat,outline,2);
    circle(c,-43,-43,15,white);circle(c,-37,-43,11,f('#ffb898',4));
    path(c,'M-51 -41Q-40 -35 -26 -41Q-22 -26 -36 -16Q-52 -24 -51 -41Z',white);
    path(c,blue?'M-59 -51Q-49 -83 -28 -52Z':'M-61 -49Q-61 -76 -79 -56Q-54 -82 -28 -52Z',coat,outline,2);
    if(!blue)circle(c,-77,-57,5,white);
    path(c,'M-58 -51L-28 -52',null,white,6);circle(c,-33,-45,1.8,outline);
    circle(c,-24,-39,3,f('#e2614c',3));
    if(blue){path(c,'M-15 -11L-8 -65',null,white,3);sparkle(c,-8,-65,11,gold);}
    path(c,'M-101 -17Q-84 -23 -67 -5H-24Q-17 -20 2 -16L-7 12H-77Z',coat,outline,3);
    path(c,'M-99 -18Q-84 -23 -67 -5H-24Q-17 -20 2 -16',null,gold,4);
    sparkle(c,-53,3,6,gold);
    path(c,'M-16 -19Q24 -2 117 -28',null,gold,2);
    for(let i=0;i<2;i++){
      const t=state.age*7+i*2;
      c.save();c.translate(34+i*66,-14-i*9+4*Math.sin(t));
      for(const side of [-1,1])for(const flip of [-1,1]){
        c.save();c.translate(side*12,0);c.rotate(side*.56+flip*.5*Math.sin(t));
        path(c,'M0 0L-2 12L4 22',null,flip===1?body:outline,4);c.restore();
      }
      path(c,'M-15 -6L-31 1L-19 -1 M-18 -6Q-15 -15 5 -10L17 -26L30 -21L34 -14H23L17 2Q-4 10 -18 1Z',body,outline,2);
      if(blue)path(c,'M18 -28Q3 -29 1 -12L12 -16Z',white);
      else path(c,'M21 -25L10 -39M16 -31L7 -32M18 -29L19 -40',null,f('#713b35',1),3);
      circle(c,26,-20,1.7,outline);circle(c,34,-15,2.4,coat);
      path(c,'M9 -14L18 -7',null,gold,4);c.restore();
    }
    c.restore();
  }
  return {paint,snow,flight,postcard};
})();
