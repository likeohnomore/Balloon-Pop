BalloonPop.Art = (() => {
  'use strict';
  const TAU = Math.PI * 2;
  const ink = '#163960', lcd = '#382207';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const circle = (c, x, y, r, color) => {
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = color; c.fill();
  };
  // Most contours are shared between every balloon and frame. Bound dynamic paths.
  const outlines=new Map();
  function path(c, d, fill, stroke, width = 1) {
    let p=outlines.get(d);
    if(!p){
      p=new Path2D(d);
      if(outlines.size<128)outlines.set(d,p);
    }
    if (fill) { c.fillStyle = fill; c.fill(p, 'evenodd'); }
    if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(p); }
  }
  function gradient(c, y, end, ...colors) {
    const g = c.createLinearGradient(0,y,0,end);
    colors.forEach((v,i) => g.addColorStop(i / (colors.length-1), v));
    return g;
  }
  function context(canvas,limit=2.5,pixels=Infinity) {
    const {width:w, height:h} = canvas.getBoundingClientRect();
    const dpr=Math.min(limit,window.devicePixelRatio||1,3200/Math.max(1,w),Math.sqrt(pixels/Math.max(1,w*h)));
    canvas.width = Math.max(1,Math.round(w*dpr)); canvas.height = Math.max(1,Math.round(h*dpr));
    const c = canvas.getContext('2d');
    c.setTransform(canvas.width/(w||1),0,0,canvas.height/(h||1),0,0); c.lineCap = c.lineJoin = 'round';
    return {c,w,h};
  }
  function sparkle(c,x,y,size,color='#fff') {
    c.save(); c.translate(x,y); c.scale(size,size);
    path(c,'M0 -1 Q.1 -.1 .8 0 Q.1 .1 0 1 Q-.1 .1 -.8 0 Q-.1 -.1 0 -1Z',color);
    c.restore();
  }

  // Собственная контурная надпись. Буквы рисуются слоями, чтобы тени не съедали обводку.
  const glyphs = {
    B:'M4 3H28Q50 3 50 21 Q50 31 42 34 Q54 37 54 51 Q54 70 30 70 H4Z M22 17V29H27Q33 29 33 23Q33 17 26 17Z M22 42V56H28Q36 56 36 49Q36 42 28 42Z',
    A:'M1 70 L18 4 H42 L59 70 H40L38 59H21L19 70Z M24 45H35L30 19Z',
    L:'M4 3H23V52H47V70H4Z',
    O:'M30 1C11 1 2 13 2 36C2 60 11 72 30 72C49 72 58 60 58 36C58 13 49 1 30 1Z M30 18Q39 18 39 36Q39 55 30 55Q21 55 21 36Q21 18 30 18Z',
    N:'M3 70V3H21L39 37V3H56V70H38L20 37V70Z',
    P:'M4 3 H29 Q55 3 55 27 Q55 51 29 51 H23 V70 H4Z M23 18V35H28Q36 35 36 26Q36 18 28 18Z'
  };
  function logo(canvas, retro) {
    const {c,w,h} = context(canvas);
    c.scale(w/444,h/212);
    if (retro) {
      // По пять бит на ряд, семь рядов на букву.
      const glyph={B:[30,17,17,30,17,17,30],A:[14,17,17,31,17,17,17],
        L:[16,16,16,16,16,16,31],O:[14,17,17,17,17,17,14],
        N:[17,25,25,21,19,19,17],P:[30,17,17,30,16,16,16]};
      c.fillStyle=lcd;
      for(const [word,y,s] of [['BALLOON',7,10],['POP',94,15]]){
        [...word].forEach((ch,i)=>glyph[ch].forEach((row,j)=>{
          for(let k=0;k<5;k++)if(row&(16>>k)){
            c.fillRect(222-(6*word.length-1)*s/2+(6*i+k)*s,y+j*s,s+.2,s+.2);
          }
        }));
      }
      return;
    }
    const letters = [];
    function line(word,xs,y,s) {
      [...word].forEach((letter,i) => {
        const x = xs[i], bend = x / 192;
        letters.push({p:new Path2D(glyphs[letter]),x:222+x,y:y+17*bend*bend,
          a:bend*.193, offset:letter === 'L' ? -25 : -29,s});
      });
    }
    line('BALLOON',[-169,-110,-54,-4,52,115,176],12,1);
    line('POP',[-85,0,85],80,1.42);
    for (const [dy,width,color] of [[4,21,'#fff'],[8,14,'#113465'],[4,14,'#19508c'],[0,13,'#153765'],[0,2.4,null]]) {
      for (const l of letters) {
        c.save(); c.translate(l.x,l.y+dy); c.rotate(l.a); c.scale(l.s,l.s); c.translate(l.offset,0);
        const fill = color || (l.s > 1 ? gradient(c,0,70,'#fff485','#ffda30','#ff9916') :
          gradient(c,0,70,'#fff','#fff','#ade9ff'));
        c.lineWidth=width/l.s; c.strokeStyle=c.fillStyle=fill; c.stroke(l.p); c.fill(l.p,'evenodd');
        c.restore();
      }
    }
    for (const flip of [-1,1]) {
      c.save(); c.translate(222,141); c.scale(flip,1);
      path(c,'M150 -10 L183 -33 L189 -17 L153 -3Z M155 6 L197 6 L192 23 L153 13Z M146 22 L176 35 L164 46 L142 28Z',
        '#ffdf39','#fff',3);
      c.restore();
    }
    sparkle(c,152,108,8); sparkle(c,311,111,6); sparkle(c,246,159,4);
  }

  function pixel(c,type,x,y,r,short=false) {
    const size = r/6, rows = BalloonPop.sprites[type];
    c.save(); c.translate(x-r,y-5.5*size);
    const palette = ['','#2c1a05','#86500b','#ffe085'];
    rows.forEach((row, i) => {
      if(short&&i>=12)return;
      for (let j = 0; j < row.length; j++) if (row[j] !== '0') {
        c.fillStyle = palette[row[j]];
        c.fillRect(j*size,i*size,size+.3,size+.3);
      }
    });
    c.restore();
  }
  function balloon(c,x,y,r,color,type='normal',tilt=0,tail=1) {
    c.save(); c.translate(x,y); c.rotate(tilt); c.scale(r/32,r/32);
    if(tail){
      c.save(); c.scale(1,tail);
      path(c,'M0 32 C-1 48 10 54 2 68 S-6 87 1 97',null,'rgba(39,87,121,.58)',1.55);
      c.restore();
    }
    path(c,'M0 29L-5 38Q0 41 5 38Z',color,'#18375470',1.8);
    const g = c.createRadialGradient(-10,-16,1,1,-5,40);
    g.addColorStop(0,tail?'#ffffff':color); g.addColorStop(.3,color); g.addColorStop(.66,color);
    g.addColorStop(1,({ '#ff436e':'#c30b52','#0ecaa4':'#058479','#388cff':'#3048c7',
      '#a16aff':'#7536ce','#ffbd15':'#f27509','#ff8843':'#e14627','#65eaff':'#169bd7' })[color] || '#171937');
    const outline='M0 -33C-17 -33 -30 -21 -30 -3C-30 15 -14 33 0 33C14 33 30 15 30 -3C30 -21 17 -33 0 -33Z';
    path(c,outline,g,'#16366666',1.5);
    if(tail){
      path(c,'M-23 -7Q-19 -25 -3 -26Q-17 -20 -17 -7Q-21 -1 -23 -7 M9 26 Q21 18 25 4 Q24 17 14 26Z','#ffffff9c');
      circle(c,-19,-1,1.9,'#ffffffcc');
    }
    c.restore();
  }
  // These badges must sit above metal, glass and glossy reflections.
  function badge(c,type){
    c.save();
    if (type === 'gold') {
      path(c,'M0 -17L5 -6L17 -5L8 4L11 16L0 10L-11 16L-8 4L-17 -5L-5 -6Z','#fffccc','#d7760e',2.4);
    } else if (type === 'ice') {
      for (let i=0;i<6;i++) {
        c.rotate(TAU/6);
        path(c,'M0 0V-18 M-5 -13L0 -9L5 -13',null,'#116d9f',3);
      }
    } else if (type === 'bomb') {
      path(c,'M-13 8L13 -6M-13 -6L13 8',null,'#ffb3af',5);
      circle(c,0,-1,13,'#fff9ed');
      path(c,'M-8 5H8V13H-8Z','#fff9ed');
      for (const k of [-1,1]) {
        circle(c,5.4*k,-2,3.8,'#393450');
        path(c,'M'+(k*3)+' 10v4',null,'#393450',2);
      }
    }
    c.restore();
  }
  function cloud(c,x,y,s,alpha) {
    c.save(); c.translate(x,y); c.scale(s,s); c.globalAlpha=alpha;
    path(c,'M-103 10Q-116 -3 -90 -6Q-86 -28 -60 -23Q-50 -54 -14 -49Q8 -49 21 -27Q62 -37 69 -8Q100 -9 102 10Z','#ebfaff');
    path(c,'M-105 5Q-116 -7 -92 -9Q-82 -35 -63 -28C-46 -72 6 -65 20 -35Q52 -48 66 -16Q112 -12 106 5Z','#fff');
    c.restore();
  }
  function bunting(c,w,h) {
    const n = Math.max(5,Math.round(w/60)), size = Math.min(1.35,h/730,w/730);
    const end = Math.min(w*.37, 440*size+50);
    const f = t => Math.sin(t*3.65)*h*.069-10 - t*18;
    c.save();
    c.beginPath();
    for(let i=0;i<=80;i++) c.lineTo(end*i/80,f(i/80));
    c.lineWidth=2.4; c.strokeStyle='#28739c'; c.stroke();
    const flags=['#ff5876','#ffd236','#06d9b2','#ad7af7','#ff8946'];
    const count=Math.min(11,Math.ceil(n*.54)+2);
    for(let i=0;i<count;i++) {
      const t=(i+.45)/count;
      c.save(); c.translate(end*t,f(t)); c.rotate(Math.atan((f(t+.01)-f(t))*100/end));
      const l = Math.min(size*18,end/count*.4);
      path(c,'M-'+l+' 0H'+l+'L1 '+l*2.35+'Z',flags[i%5],'#ffffff80',1.5);
      c.restore();
    }
    c.restore();
  }

  // Шары по краям меню рисуются поверх движущегося пейзажа.
  function decor(canvas,retro,panel,brand) {
    const {c,w,h}=context(canvas);
    if(!retro) {
      bunting(c,w,h); c.save(); c.translate(w,0); c.scale(-1,1); bunting(c,w,h); c.restore();
    }
    // Reuse the scenery's transparent layer and frame loop. Only the flags
    // need the separate static canvas when the balloons are moving.
    if(!retro&&!reduced)return (ctx,t)=>clusters(ctx,w,h,panel,brand,false,t);
    clusters(c,w,h,panel,brand,retro,0);
  }
  function clusters(c,w,h,panel,brand,retro,t){
    for (const sign of [-1,1]) {
      const left = sign === -1;
      const landscape = brand.right < panel.left;
      if (landscape && !left && panel.right+70 >= w) continue;
      const side = left ? panel.left : w-panel.right;
      const large = side > 111 && h>430 && !landscape;
      const radius = large ? Math.min(h*.084,side*.195,102) : Math.min(w*.065,brand.height*.2,side>65 ? 29:25);
      const ox = landscape && !left ? panel.right + (w - panel.right)*.38 : large ? w/2 + sign*(w/2-side*.49) : left ? brand.left*.58 : w-(w-brand.right)*.58;
      const oy = large ? h*(left ? .46:.49) : brand.top+brand.height*.53;
      const cluster = large ? [[.92,-.94,.79,left?'#0ecaa4':'#ff436e'],[-.65,-.08,1.06,left?'#ff436e':'#a16aff'],
        [.58,1.27,.85,left?'#ffbd15':'#0ecaa4']] : [[.15,-.6,1,left?'#ff436e':'#a16aff'],[-.17,.97,.72,left?'#ffbd15':'#0ecaa4']];
      for (const [dx,dy,k,color] of cluster) {
        const x=ox+sign*dx*radius,y=oy+dy*radius,r=k*radius;
        if(retro) pixel(c,'normal',x,y,r);
        else {
          const phase=t*(1.12+.09*k)+dy+sign*1.6;
          const sway=reduced?0:Math.sin(phase*.74);
          const rise=reduced?0:Math.sin(phase);
          balloon(c,x+r*.085*sway,y+r*.16*rise,r,color,'normal',
            sign*(dx*.21+.095)+sway*.055,large?1.27:.95);
        }
      }
      if(large && !retro) {
        sparkle(c,ox-sign*radius*1.56,oy-radius*1.4,14);
        sparkle(c,ox+sign*radius*1.66,oy+radius*.17,11,'#fffbab');
      }
    }
  }

  // Эффекты на краях поля сохраняют контраст вокруг самих целей.
  function ripple(c,w,retro,skin){
    if(w.delay>0){
      if(w.ghost?.type==='bomb')drawBall(c,w.ghost,retro,false,0,skin);
      return;
    }
    if(retro){
      // One short link shows a chain's destination without a flash or a halo.
      if(w.life>.32&&w.links?.length){
        c.save();c.strokeStyle=lcd;c.lineWidth=2;c.beginPath();
        for(const target of w.links){c.moveTo(w.x,w.y);c.lineTo(target.x,target.y);}
        c.stroke();c.restore();
      }
      return;
    }
    const f=1-w.life/.46;
    c.save();c.translate(w.x,w.y);c.globalAlpha=1-f;
    if(w.type==='bolt'){
      const dx=w.links[0].x-w.x,dy=w.links[0].y-w.y;
      const len=Math.hypot(dx,dy)||1;
      const n=Math.max(4,Math.ceil(len/16));
      c.rotate(Math.atan2(dy,dx));
      c.lineJoin='round';c.lineCap='round';
      c.beginPath();c.moveTo(0,0);
      const phase=reduced?0:Math.floor(f*7);
      for(let i=1;i<n;i++){
        const x=len*i/n,y=Math.sin(i*37.42+phase)*Math.min(11,len*.11);
        c.lineTo(x,y);
        if(i%5===3&&!reduced){
          c.lineTo(x+7,y*2.2);c.lineTo(x+15,y*1.7);c.lineTo(x+25,y*3.4);c.moveTo(x,y);
        }
      }
      c.lineTo(len,0);
      for(const [width,color] of [[15,'#3547ff66'],[7,'#29dfff'],[3,'white']]){
        c.lineWidth=width;c.strokeStyle=color;c.stroke();
      }
      sparkle(c,len,0,18*(1-f),'#fff');
      c.restore();return;
    }
    c.lineCap='round';
    BalloonPop.Special.links(c,w,retro,f);
    c.restore();
  }

  // Paint facades once per size. The four edges stay on the collision rectangles.
  const buildings=new Map();
  function facade(W,H,right,snow,scale){
    const canvas=document.createElement('canvas');
    canvas.width=Math.ceil(W*scale);canvas.height=Math.ceil(H*scale);
    const c=canvas.getContext('2d');
    c.scale(canvas.width/W,canvas.height/H);
    if(right){c.translate(W,0);c.scale(-1,1);}
    const rect=(x,y,w,h,paint)=>{c.fillStyle=paint;c.fillRect(x,y,w,h);};
    const edge=W*.78;
    rect(0,0,W,H,gradient(c,0,H,'#9577aa','#47559a','#253770'));
    rect(edge,0,W-edge,H,gradient(c,0,H,'#53669f','#30467e','#1c2958'));
    rect(edge-2,0,2,H,'#accaff99');
    const cols=Math.max(2,Math.floor(edge/24)),dx=edge/cols,dy=32;
    for(let row=0,y=20;y<H;y+=dy,row++){
      rect(0,y-6,W,2,'#19296355');rect(0,y-4,edge,1,'#a8cdff80');
      for(let col=0;col<=cols;col++){
        const side=col===cols,w=side?Math.min(W-edge-6,11):Math.min(dx*.6,16);
        const x=side?(edge+W-w)/2:dx*(col+.5)-w/2;
        const lit=(row*5+col*7+row*col+(right?4:1))%9<5;
        rect(x-1,y-1,w+2,20,'#253464');
        if(lit){
          const glow=c.createRadialGradient(x+w/2,y+9,0,x+w/2,y+9,18);
          glow.addColorStop(0,'#ffc177ad');glow.addColorStop(1,'#ffa75100');
          circle(c,x+w/2,y+9,18,glow);
        }
        rect(x,y,w,17,lit?gradient(c,y,y+17,'#ffb060','#fff3b1','#ffd693'):gradient(c,y,y+17,'#33417b','#6284c7'));
        rect(x,y+5,w,1.4,'#352f65a6');rect(x+w*.47,y,1.3,17,'#352f65a6');
        rect(x-2,y+18,w+4,2,lit?'#e7b5a3':'#94afdf');
        if(side)rect(x-1,y-1,w+2,21,'#182c6b55');
      }
    }
    rect(0,0,W,14,'#263567');
    rect(0,0,W,10,gradient(c,0,10,'#b4d7ff','#7188ce','#5060a0'));
    rect(0,11,edge,1.8,'#ffb985');
    if(snow){
      rect(0,0,W,6,'#daf5ff');
      for(let x=0;x<W+12;x+=11)circle(c,x,1,6+2*Math.cos(x*.17),'#e7faff');
      rect(0,0,W,3,'#fff');
      for(let x=6;x<W;x+=21){
        c.beginPath();c.moveTo(x,5);c.lineTo(x+2,12+4*Math.sin(x));c.lineTo(x+4,5);
        c.fillStyle='#cef7ff';c.fill();
      }
    }
    return canvas;
  }
  function towers(c,g,retro,snow){
    for(const [x,width,y] of g.towers){
      const X=x*g.w,Y=y*g.h,W=width*g.w,H=g.h-Y;
      if(!retro){
        const scale=Math.min(3,c.getTransform().a),key=[W,H,snow,scale].join('/');
        let art=buildings.get(key);
        if(!art){
          if(buildings.size>=4)buildings.clear();
          art=facade(W,H,x>0,snow,scale);buildings.set(key,art);
        }
        c.drawImage(art,X,Y,W,H);
        continue;
      }
      c.fillStyle='#93601e';c.fillRect(X,Y,W,H);
      c.fillStyle='#744007';c.fillRect(X+W*.73,Y,W*.27,H);
      c.fillStyle=lcd;c.fillRect(X,Y,W,6);
      for(let j=0;j<W-22;j+=24)for(let k=0;k<H-25;k+=28){
        c.fillStyle='#edb444';c.fillRect(X+9+j,Y+16+k,12,15);
      }
    }
  }
  function teachPair(c,g,retro){
    const blast=g.balls.find(b=>b.type==='pulse'&&g.visible(b));
    if(!blast)return;
    const b=blast.pull?blast:g.balls.find(o=>o.type==='vortex'&&g.visible(o));
    if(!b||g.hidden(b.x,b.y)||b.y>g.h-b.r*.45||b.y<b.r)return;
    const dark=retro?lcd:'#152453',light=retro?'#ffcd56':'#fffad1';
    const r=b.r*1.22,n=Math.max(13*g.scale,b.r*.38);
    c.save();
    c.translate(b.x,b.y);
    c.beginPath();c.arc(0,0,r,0,TAU);
    c.strokeStyle=dark;c.lineWidth=n*.37;c.stroke();
    c.strokeStyle=light;c.lineWidth=n*.18;c.stroke();
    c.translate((b.x>g.w*.5?-1:1)*r*.67,-r*.78);
    circle(c,0,0,n*1.14,dark);circle(c,0,0,n,light);
    c.fillStyle=dark;c.font='900 '+Math.round(n*1.58)+'px Arial,sans-serif';
    c.textAlign='center';c.textBaseline='middle';c.fillText(blast.pull?'2':'1',0,n*.08);
    c.restore();
  }
  const hazards=['#232435','#721e3e','#472361'];
  let materialBody;
  function finish(c,color,id,t,retro){
    c.save();
    if(retro){
      // Dither only around the rim, preserving the colour glyph.
      for(let y=-24;y<=24;y+=4)for(let x=-24;x<=24;x+=4){
        const d=Math.hypot(x,y);
        if(d>14&&d<26&&[(x+y)%8,y%12,x%12,d<22?1:0,(x-y)%12,(x+2*y)%16,y%8,(x+y)%16,(x-y)%8][id-1]===0){
          c.fillStyle=id%2?lcd:'#fff4bc';c.fillRect(x-2,y-2,4,4);
        }
      }
      c.restore();return;
    }
    const body=materialBody??=new Path2D('M0 -33C-17 -33 -30 -21 -30 -3C-30 15 -14 33 0 33C14 33 30 15 30 -3C30 -21 17 -33 0 -33Z');
    c.clip(body);
    const wash=(...colors)=>{
      const g=c.createLinearGradient(-7,-32,7,32);
      colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
      c.fillStyle=g;c.fillRect(-34,-34,68,68);
    };
    if(id===1){
      wash('#ffffffbd',color+'55','#ffffff13',color+'bb');
      path(c,'M-27 4Q-20 27 3 28M6 -29Q21 -27 25 -14',null,'#fff9',2);
    }else if(id===2){
      wash('#132851',color,'#ffffff','#93dafa','#182249',color,'#fffa','#112852');
      path(c,'M-31 -6Q-8 4 31 -10V-6Q-4 9 -31 -2Z','#182044');
    }else if(id===3){
      wash('#10152e',color,'#181330');
      c.strokeStyle=color;c.lineWidth=12;c.stroke(body);
      c.strokeStyle='#fffd';c.lineWidth=4;c.stroke(body);
    }else if(id===4){
      for(let i=0;i<9;i++){
        c.rotate(TAU/9);
        path(c,'M-5 3L-15 -36L15 -36Z',['#fff6','#03154842','#fff2'][i%3]);
      }
    }else if(id===5){
      wash('#161333',color+'aa','#18114b');
      for(let i=0;i<18;i++)sparkle(c,Math.sin(i*37)*24,Math.cos(i*13)*26,1.6+Math.sin(i+t*2),'#fff');
      path(c,'M-28 18Q-22 -8 19 -15Q-8 -3 -28 18','#fff5');
    }else if(id===6){
      wash('#fff5',color,'#fff9',color,'#14004966');
      path(c,'M-29 17Q-5 -14 29 -15Q5 -8 -24 25Z','#fff4');
    }else if(id===7){
      wash('#ac5710','#ffe548','#fffac8','#b9520b','#ffca24','#fff293','#b6660c');
      c.lineWidth=12;c.strokeStyle=color;c.stroke(body);
      sparkle(c,14,-14,8);
    }else if(id===8){
      for(let y=-48;y<=56;y+=22){
        c.save();c.translate(0,y);
        path(c,'M-34 7Q0 2 34 -24L34 -14Q0 13 -34 17Z','#fffcf0ea');
        path(c,'M-34 20Q0 15 34 -12',null,'#f64050',3);
        c.restore();
      }
      wash('#fff6','#fff0','#90244544');
    }else if(id===9){
      wash('#e1ffff','#82faff42',color,'#84dfff99','#fafaff');
      for(let j=0;j<10;j++){
        c.rotate(Math.PI/5);
        path(c,'M0 -34L0 -16M-6 -26L0 -20L6 -26M-6 -32L0 -26L6 -32',null,'#f3ffffde',1.65);
      }
    }

    c.restore();
  }

  let snowCrystal;
  function particle(c,p,retro,id){
    const {x,y,r}=p,col=retro?lcd:p.color;
    if(id===6){
      c.strokeStyle=retro?lcd:'#ffab34';c.lineWidth=r*.43;c.beginPath();c.moveTo(x,y);
      c.lineTo(x-p.vx*.052,y-p.vy*.052);c.stroke();
      return sparkle(c,x,y,1.42*r,retro?lcd:'#fff8b6');
    }
    if(id===5){
      snowCrystal??=new Path2D('M0 -7V7 M-6 -3.5L6 3.5 M-6 3.5L6 -3.5 M-2 -5L0 -3L2 -5 M-2 5L0 3L2 5');
      c.save();c.translate(x,y);
      if(!retro)c.rotate(p.life*4+p.vx);
      c.scale(r*.22,r*.22);
      c.lineWidth=retro?2.5:2;c.strokeStyle=retro?lcd:'#d5ffff';c.stroke(snowCrystal);
      c.restore();return;
    }
    if(id===3)return sparkle(c,x,y,r*1.6,retro?lcd:'#fff095');
    if(id===2){
      c.strokeStyle=col;c.lineWidth=r*.62;c.beginPath();c.moveTo(x,y);
      c.lineTo(x-p.vx*.085,y-p.vy*.085);c.stroke();return;
    }
    if(id===1){
      c.save();c.translate(x,y);c.rotate(p.life*13+p.vx);
      c.fillStyle=retro?lcd:[col,'#ffe637','#ff4277','#4adbee'][Math.floor(Math.abs(p.vx))%4];
      c.fillRect(-r,-r*.48,r*2,r);c.restore();return;
    }
    if(retro||id===4){c.fillStyle=col;c.fillRect(x,y,r*1.45,r*1.45);}
    else circle(c,x,y,r,col);
  }
  function preview(canvas,retro,material,effect,time,showPop=false){
    const {c,w,h}=context(canvas);
    const r=Math.min(w/9,h*.25);
    for(let i=0;i<3;i++){
      const b={type:'normal',x:w*(.24+i*.26),y:h*(.43+.06*Math.sin(time+i*3)),r,phase:i,color:BalloonPop.Round.colors[i]};
      if(!retro&&!showPop){
        if(i===1){b.type='gold';b.color='#ffbd15';}
        if(i===2){b.type='bomb';b.dangerTone=material%3;}
      }
      b.route='sway';
      b.phase+=time*1.7;
      if(!showPop||i!==1||time<1)drawBall(c,b,retro,false,time,material);
      else {
        pop(c,b,time-1,retro,material);
        const age=time-1.075;
        if(age>0)for(let j=0;j<5;j++){
          const a=j*2.4,k=age*r*4.5;
          c.globalAlpha=Math.max(0,1-age*2.8);
          const p={x:b.x+Math.cos(a)*k,y:b.y+Math.sin(a)*k,r:r*.13,vx:Math.cos(a)*130,vy:Math.sin(a)*130,life:.36-age,color:b.color};
          if(!retro&&!effect)shard(c,p,material);
          else particle(c,p,retro,effect);
        }
      }
      c.globalAlpha=1;
    }
  }
  function string(c,b,retro,p){
    const k=b.r/32,angle=p?.lean.value||0;
    let x=b.x-Math.sin(angle)*36*k,y=b.y+Math.cos(angle)*36*k;
    if(retro){x=b.x;y=b.y+33*k;}
    c.save();
    c.strokeStyle=retro?lcd:'#18335599';c.lineWidth=1.65*k;
    c.lineCap=c.lineJoin='round';c.beginPath();c.moveTo(x,y);
    for(let i=0;i<6;i++){
      const a=p?p.links[i].value:.19*Math.sin(b.phase-i*.9);
      const dx=Math.sin(a)*8*k,dy=Math.cos(a)*8*k;
      x+=dx;y+=dy;
      if(retro){
        c.fillStyle=lcd;
        c.fillRect(Math.round(x/(4*k))*4*k-2*k,y-5*k,4*k,8.5*k);
      }else c.lineTo(x,y);
    }
    if(!retro)c.stroke();
    c.restore();
  }

  function shine(c,b,p){
    const angle=(p?.lean.value||0)*-.9+(reduced?0:.24*Math.sin(b.phase));
    c.save();c.rotate(angle);
    const light=c.createRadialGradient(-15,-18,0,-15,-18,13);
    light.addColorStop(0,'#ffffffaa');light.addColorStop(1,'#ffffff00');
    circle(c,-15,-18,13,light);
    path(c,'M-23 -9Q-19 -24 -5 -26Q-15 -21 -19 -10Q-21 -6 -23 -9','#ffffffdb');
    circle(c,-22,-4,1.8,'#fff');
    path(c,'M9 26Q21 18 25 4Q24 17 14 26Z','#ffffff87');
    c.restore();
  }

  // Share the paint of static bodies during dense scenes. Keep posture,
  // strings and the position of every live target independent.
  const frozenPaint=new Map();
  function still(c,b,retro,skin,tail,snow=false){
    const key=Number(retro)+'/'+skin+'/'+b.type+'/'+b.color;
    let tile=frozenPaint.get(key);
    if(!tile){
      tile=document.createElement('canvas');
      tile.width=tile.height=160;
      const brush=tile.getContext('2d');
      brush.lineCap=brush.lineJoin='round';
      drawBall(brush,{type:b.type,color:b.color,x:80,y:72,r:60,phase:0},retro,false,0,skin,true);
      if(frozenPaint.size>=24)frozenPaint.delete(frozenPaint.keys().next().value);
      frozenPaint.set(key,tile);
    }
    const p=retro?null:BalloonPop.Flow.pose(b),k=b.r/60;
    if(tail&&b.route)string(c,b,retro,p);
    c.save();c.translate(b.x,b.y);
    if(p&&!retro){
      c.rotate(p.lean.value);
      const sy=1+p.stretch.value;
      c.scale(1/sy,sy);
    }
    if(retro)c.imageSmoothingEnabled=false;
    c.drawImage(tile,-80*k,-72*k,160*k,160*k);
    if(snow&&!retro)snowCap(c,b,true);
    c.restore();
  }

  function pop(c,b,age,retro,skin,zen,compact=false){
    if(age<0||age>.48)return;
    const r=b.r;
    if(retro){
      if(age>.12)return;
      const step=Math.max(2,Math.round(r/7)),d=age<.06?step*3:step*5;
      c.fillStyle=lcd;
      for(const sign of [-1,1]){
        c.fillRect(b.x+d*sign-step,b.y-step/2,step*2,step);
        c.fillRect(b.x-step/2,b.y+d*sign-step,step,step*2);
      }
      return;
    }
    c.save();c.translate(b.x,b.y);
    if(!reduced&&age<.075){
      const u=age/.075;
      const size=u<.45?1-.36*u:.838+.54*(u-.45);
      c.scale(size,size*(1-.09*Math.sin(u*Math.PI)));
      c.translate(-b.x,-b.y);
      if(compact)still(c,b,retro,skin,false);
      else drawBall(c,b,retro,false,0,skin,true);
    }else{
      const u=Math.max(0,(age-.075)/.39);
      c.globalAlpha=(1-u)**2*(zen ? .55:.9);
      const radius=r*(reduced?1:1+u*(zen ? .72:1.04));
      c.strokeStyle=retro?lcd:'#fff';c.lineWidth=Math.max(1,r*.084*(1-u));
      if(retro)c.setLineDash([6,5]);
      c.beginPath();c.arc(0,0,radius,0,TAU);c.stroke();
      if(!compact&&!retro&&!reduced&&!zen&&age<.21){
        for(let i=0;i<5;i++){
          c.rotate(TAU/5);c.beginPath();c.moveTo(0,radius*.79);c.lineTo(0,radius*1.14);c.stroke();
        }
      }
    }
    c.restore();
  }

  function shard(c,p,skin){
    c.save();c.translate(p.x,p.y);c.rotate(p.life*12+p.vx);c.scale(p.r/5,p.r/5);
    if(skin===1||skin===4)
      path(c,'M-5 -3L6 -6L1 7Z',skin===1?'#e1faff99':p.color,'#fff',1.1);
    else if(skin===2){
      circle(c,0,0,5,'#88a4c9');circle(c,-1,-2,2.4,'#fff');
    }else if(skin===3){
      c.strokeStyle=p.color;c.lineWidth=3;c.beginPath();c.arc(0,0,7,0,1.8);c.stroke();
    }else if(skin===5||skin===7)sparkle(c,0,0,8,skin===5?'#fffbff':'#ffdd43');
    else path(c,'M-7 -4Q-2 2 6 -4L4 3Q-2 8 -7 -4',p.color,'#ffffff80',1);
    c.restore();
  }
  const mound="M-26 -21 Q-24 -28 -17 -31 C-14 -36 -8 -37 -4 -36 Q4 -40 12 -35 C18 -35 24 -29 25 -24 Q29 -17 23 -16 C18 -15 20 -22 15 -22 Q10 -20 7 -24 C0 -22 -3 -28 -10 -23 C-13 -21 -11 -17 -15 -17 C-20 -17 -17 -22 -20 -21 Q-28 -14 -26 -21Z";
  function snowCap(c,b,atCenter=false){
   if(!['normal','gold','heart','ice','neon'].includes(b.type))return;
   const i=Math.floor((b.phase||0)*2);
   c.save();if(!atCenter)c.translate(b.x,b.y);c.scale((i%2?1:-1)*b.r/32,b.r/32);
   c.rotate(.05*Math.cos(i*2));c.scale(1,.98+.018*(i%3));c.translate(0,1.6);path(c,mound,'#16295447');c.translate(0,-1.6);
   path(c,mound,gradient(c,-36,-15,'#ffffff','#f0faff','#b5ddff'),'#5677ab92',1.25);
   path(c,'M-24 -22 Q-21 -29 -16 -29 Q-9 -37 -4 -34 Q5 -38 12 -33 Q19 -33 22 -26 C17 -30 11 -28 6 -29 Q2 -27 -1 -30 Q-11 -28 -12 -26 Q-18 -26 -24 -22Z','#ffffff');
   path(c,'M-8 -22 Q-3 -27 4 -24 M16 -21 Q18 -23 21 -20',null,'#9cc7ee',1.15);
   circle(c,-17,-28,1.6,'#fff');circle(c,8,-33,1.35,'#fff');c.restore()
  }
  function drawBall(c,b,retro,night,t,skin=0,popping=false,snow=false) {
    const {x,y,r,type}=b;
    const color=type==='bomb'&&!retro?(hazards[b.dangerTone]||hazards[0]):b.color;
    const p=retro||reduced?null:BalloonPop.Flow.pose(b);
    if(retro)t=0;
    if(!retro&&!popping&&(type==='neon'||BalloonPop.Round.powers[type]||(night&&type==='bomb'))){
      const a=1.6+.1*Math.sin(t*5+b.phase);
      const glow=c.createRadialGradient(x,y,.45*r,x,y,a*r);
      glow.addColorStop(0,retro?'#ffdf7b':b.type==='bomb'?'#ff6481':b.color); glow.addColorStop(1,'#ffffff00');
      circle(c,x,y,a*r,glow);
    }
    if(!popping&&b.route&&type!=='bomb')string(c,b,retro,p);
    c.save();
    if(p&&!retro){
      c.translate(x,y);
      c.rotate(p.lean.value);
      const sy=1+p.stretch.value;
      c.scale(1/sy,sy);c.translate(-x,-y);
    }
    if(retro)pixel(c,type==='pulse'||type==='frozen'||type==='neon'||(type!=='pulse'&&BalloonPop.Round.powers[type])||type==='heart'?'normal':type,x,y,r,true);
    else {
      c.save();
      if(skin===1&&type!=='bomb')c.globalAlpha*=type==='normal'?.35:.5;
      balloon(c,x,y,r,color,type,0,0);
      c.restore();
    }
    c.save();c.translate(x,y);c.scale(r/32,r/32);
    if(skin&&!retro&&!(type==='bomb'&&skin>=8)){
      // Keep the material on the rim while restoring the signal colour behind the icon.
      if(type==='normal')finish(c,color,skin,reduced?0:t,retro);
      else{
        c.save();
        c.globalAlpha*=type==='bomb'?.71:.82;
        finish(c,color,skin,reduced?0:t,false);
        c.restore();
        const core=c.createRadialGradient(0,0,12,0,0,28);
        core.addColorStop(0,color);core.addColorStop(.4,color+'df');core.addColorStop(1,color+'00');
        circle(c,0,0,28,core);
      }
    }
    if(!retro)shine(c,b,p);
    if(!retro&&(type==='gold'||type==='ice'||type==='bomb'))badge(c,type);
    if(retro&&type==='normal'){
      const glyphs=['M-9 0H9','M-9 0H9M0 -9V9','M-8 -8L8 8M-8 8L8 -8','M-8 -8H8V8H-8Z','M0 -10L10 8H-10Z'];
      const mark=glyphs[BalloonPop.Round.colors.indexOf(b.color)];
      if(mark)path(c,mark,null,lcd,4);
    }
    const light=retro?'#ffd66c':'#fff';
    if(!retro&&!popping)BalloonPop.Special.flight(c,b,false,t);
    if(type==='vortex'){
      c.rotate(reduced?0:-t*3);
      path(c,'M1 0C6 -5 11 4 4 9C-8 17 -20 1 -11 -10C0 -24 22 -13 19 5Q17 17 4 21',null,retro?lcd:light,5);
    }
    if(type==='rocket'){
      for(let j=0;j<8;j++){
        c.rotate(TAU/8);
        path(c,'M0 -7V-17',null,retro?lcd:light,3);
        circle(c,0,-21,2.4,retro?lcd:'#ffe858');
      }
      sparkle(c,0,0,9,light);
    }
    if(type==='rainbow'){
      for(const [i,color] of ['#ff7841','#fff451','#60ffde','#aacbff'].entries()){
        c.beginPath();c.arc(0,8,21-i*5,Math.PI,TAU);
        c.strokeStyle=retro?(i%2?light:lcd):color;c.lineWidth=5;c.stroke();
      }
      circle(c,-16,10,5,light);circle(c,16,10,5,light);
    }
    if(type==='heart'){
      if(!reduced){
        const beat=1+.13*Math.pow(Math.max(0,Math.sin(t*5)),6);
        c.scale(beat,beat);
      }
      path(c,'M0 19L-16 3C-29 -12 -10 -24 0 -12C10 -24 29 -12 16 3Z',light,retro?lcd:'#ac1444',3);
      path(c,'M0 -7V8M-7 0H7',null,retro?lcd:'#e91e56',4);
    }
    if(type==='pulse'){
      if(!reduced){
        const beat=1+.12*Math.sin(t*6);
        c.scale(beat,beat);
      }
      circle(c,0,0,15,retro?lcd:'#381d79');
      sparkle(c,0,0,14,light);
      c.beginPath();c.arc(0,0,21,0,TAU);c.strokeStyle=retro?lcd:'#ffe34a';c.lineWidth=3;c.stroke();
    }
    if(type==='bolt'){
      path(c,'M2 -22L-16 4H-3L-9 22L17 -5H4L13 -22Z',retro?'#fff492':'#ffed45',retro?lcd:'#022f99',2.8);
      c.rotate(reduced?0:t*2.7);
      c.strokeStyle=retro?lcd:'#fffcba';c.lineWidth=3;
      if(!retro)for(let i=0;i<3;i++){
        c.rotate(TAU/3);
        c.beginPath();c.arc(0,0,38,-.55,.55);c.stroke();
        sparkle(c,38,0,6,retro?lcd:'#fff');
      }
    }
    if(type==='neon'){
      path(c,'M0 -16L13 0L0 16L-13 0Z',retro?'#ffdc62':'#fff7c0',retro?lcd:'#8f126f',2.2);
      path(c,'M0 -7L6 0L0 7L-6 0Z',retro?lcd:'#fe43ca');
    }
    if(type==='frozen' && !b.shell) {
      // Надломленная оболочка отличает цель от обычного синего шара.
      path(c,'M-23 -20L-12 -14L-16 -5L-2 0L-5 12L4 18L-2 28',null,retro?'#ffdb68':'white',3);
      path(c,'M-2 0L9 -6L13 1L24 -5',null,retro?'#ffdb68':'white',2.4);
    }
    if(b.shell){
      const shell='M0 -39L29 -27L38 4L24 32L-4 39L-32 24L-38 -10L-24 -30Z';
      path(c,shell,retro?'#ffcf4950':'#bdeeff8a',retro?lcd:'#207799',4);
      path(c,shell,null,retro?'#ffcb51':'#edffff',2.2);
      path(c,'M-24 -29L-15 -16L-37 -10M29 -26L15 -16L37 4M-31 24L-20 12L-4 38',null,retro?lcd:'#fff',2.1);
      path(c,'M0 -15L14 -10V0Q13 11 0 17Q-13 11 -14 0V-10Z',retro?lcd:'#2b7dca',retro?'#ffd66a':'white',2.8);
      path(c,'M0 -8V9M-7 0H7',null,retro?'#ffda78':'#fff',3);
    }
    c.restore();
    if(snow&&!retro)snowCap(c,b);
    c.restore();
  }
  // Пара штрихов показывает быстрые цели, не добавляя новых типов.
  function trail(c,b,retro,charged){
    const speed=b.route==='dash'&&b.y<396?b.vy*1.55:b.vy;
    if(speed<232||reduced)return;
    const k=b.r/32;
    c.save();c.translate(b.x,b.y);c.scale(k,k);
    if(charged&&b.type!=='bomb'){
      const tail=c.createLinearGradient(0,24,0,108);
      const tone=retro?lcd:b.color;
      tail.addColorStop(0,tone+'b0');tail.addColorStop(1,tone+'00');
      c.fillStyle=tail;
      c.beginPath();c.moveTo(-20,21);c.lineTo(0,108);c.lineTo(20,21);c.fill();
    }
    c.strokeStyle=retro?lcd:'#fff';c.lineWidth=3;c.globalAlpha=.78;
    for(const x of [-16,16]){
      c.beginPath();c.moveTo(x,34);c.lineTo(x,34+(speed>315?34:18));c.stroke();
    }
    c.restore();
  }
  class Field {
    constructor(el) { this.el=el; }
    size(round) {
      const {c,w,h}=context(this.el,2,1100000);
      this.c=c; this.width=w; this.height=h;
      round.resize(w,h);
      c.scale(w/round.w,h/round.h);
    }
    draw(g, retro) {
      const c=this.c;
      c.clearRect(0,0,g.w,g.h);
      c.save();
      if(g.shake>0 && !retro&&!reduced) c.translate(Math.sin(g.time*144)*g.shake*22,0);
      // Accent stays behind all playable targets.
      let shade=0;
      for(const w of g.waves)if(w.type==='bolt')shade=Math.max(shade,Math.min(1,w.life/.32));
      if(shade&&!retro&&!reduced){
        c.fillStyle='rgba(10,14,44,'+(.32*shade)+')';c.fillRect(0,0,g.w,g.h);
      }
      if(!retro){
        BalloonPop.Combo.backdrop(c,g,false);
        BalloonPop.Special.backdrop(c,g,false);
      }
      const dense=g.bursts.length>=14;
      for(const {b,age} of g.bursts){
        const compact=dense&&(b.type==='normal'||b.type==='gold');
        if(age<0){
          if(compact)still(c,b,retro,this.skin,true,this.snow);
          else drawBall(c,b,retro,g.config.night,g.elapsed,this.skin,false,this.snow);
          continue;
        }
        if(retro||b.type!=='bomb')pop(c,b,age,retro,this.skin,g.zen,compact);
        if(!retro&&b.type!=='normal')BalloonPop.Special.impact(c,b,age,false);
      }
      if(!retro)for(const b of g.balls)trail(c,b,false,g.combo>=20);
      for(const b of g.balls)if(g.layer(b)===0)drawBall(c,b,retro,g.config.night,g.elapsed,this.skin,false,this.snow);
      for(const b of g.balls)if(g.layer(b)===1){
        if(g.precision&&b.type==='normal')c.globalAlpha=.48;
        if(g.balls.length>=24&&(b.type==='normal'||b.type==='gold'))still(c,b,retro,this.skin,true,this.snow);
        else drawBall(c,b,retro,g.config.night,g.elapsed,this.skin,false,this.snow);
        c.globalAlpha=1;
      }
      for (const b of g.balls) if(g.layer(b)===2)drawBall(c,b,retro,g.config.night,g.elapsed,this.skin,false,this.snow);
      for(const w of g.waves)if(w.delay>0&&w.ghost)ripple(c,w,retro,this.skin);
      towers(c,g,retro,this.snow);
      if(g.wind){
        c.save();c.globalAlpha=.5;c.lineWidth=2; c.strokeStyle=retro?lcd:'#fff';
        for(let i=0;i<8;i++){
          const x=((g.elapsed*280+i*317)%(g.w+140))-70;
          c.beginPath(); c.moveTo(g.wind>0?x:g.w-x,45+82*i);
          c.lineTo((g.wind>0?x:g.w-x)+g.wind*52,45+82*i);c.stroke();
        }
        c.restore();
      }
      // In long lightning chains shorten only the fading trail behind the leading arc.
      const crowded=g.waves.length>24;
      for(const w of g.waves)if(w.delay<=0&&(!crowded||w.type!=='bolt'||w.life>.22))
        ripple(c,w,retro);
      if(!retro)for (const p of g.particles) {
        if(p.delay>0)continue;
        c.globalAlpha=Math.min(1,p.life*3);
        if(!retro&&!this.effect&&p.normal&&!g.zen)shard(c,p,this.skin);
        else particle(c,p,retro,this.effect);
      }
      c.globalAlpha=1;
      if(this.teach)teachPair(c,g,retro);
      c.textAlign='center'; c.lineWidth=4;
      c.font='900 '+Math.round(23*g.scale)+'px '+(retro?'monospace':'"Segoe UI",sans-serif');
      for (const l of g.labels) {
        if(l.delay>0)continue;
        c.globalAlpha = Math.min(1,l.life*4);
        c.strokeStyle=retro?'#ffcb49':ink; c.fillStyle=retro?lcd:l.bad?'#ffa298':g.fever?'#ffea69':'#fff';
        if(l.edge){
          const r=15*g.scale,x=Math.max(r+2,Math.min(g.w-r-2,l.x));
          circle(c,x,r,r,retro?lcd:'#ae2348');
          c.save();c.fillStyle=retro?'#ffcd56':'#fff';c.textBaseline='middle';
          c.fillText(l.text,x,r);c.restore();
        }else if(l.count){
          const text=this.cascade+' '+l.count+'  ·  '+l.text;
          c.save();
          const width=c.measureText(text).width;
          const scale=Math.min(1,g.w*.86/(width+26));
          const half=(width/2+12)*scale;
          c.translate(Math.max(half,Math.min(g.w-half,l.x)),Math.max(31*g.scale,l.y));
          c.scale(scale,scale);
          c.lineWidth=7*g.scale;
          c.strokeStyle=retro?'#ffcd56':'#441b97';
          c.fillStyle=retro?lcd:'#fff89d';
          c.strokeText(text,0,0);c.fillText(text,0,0);
          c.restore();
        }else{
          const x=Math.max(32,Math.min(g.w-32,l.x)), y=Math.max(26,l.y);
          c.strokeText(l.text,x,y); c.fillText(l.text,x,y);
        }
      }
      c.restore();
    }
  }
  function exampleBall(c,type,x,y,r,shell,retro,skin,time=0,dangerTone=0,snow=false){
    drawBall(c,{type,x,y,r,phase:0,shell,dangerTone,
      color:BalloonPop.Round.powers[type]||{heart:'#ee2265',normal:'#ff436e',bomb:'#303754',gold:'#ffbd15',ice:'#65eaff',neon:'#ff4cc2',frozen:'#5395fb'}[type]},retro,false,time,skin,false,snow);
  }
  function sample(canvas, type, retro, skin=0, dangerTone=0, radius, shell=type==='frozen') {
    const {c,w,h} = context(canvas);
    const r = Math.min(w,h)*(radius??(type==='pulse' ? .34:.39));
    exampleBall(c,type,w/2,h*.45,r,shell,retro,skin,0,dangerTone);
  }
  return {preview,decor,logo,Field,sample,exampleBall,circle,path,gradient,cloud,sparkle,context,reduced};
})();
