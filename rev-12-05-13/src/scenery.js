// Пейзажи рисуются один раз при изменении мира или размеров. Движение на отдельном холсте.
BalloonPop.Scenery = (() => {
  'use strict';
  const {path,circle,gradient,sparkle,cloud,reduced}=BalloonPop.Art;
  const tau=Math.PI*2;
  const skies=[
    ['#36baff','#93e8ff','#f9ffce'],
    ['#27b7ed','#8bedff','#ffefbf'],
    ['#776bdc','#ffaaa2','#ffe091'],
    ['#468bdd','#9fe8ff','#fffaf6'],
    ['#171b59','#5235a0','#ec73aa']
  ];
  const winds=['#fff5ce00','#fff1ad16','#fe8f8822','#ff80622d','#7452b732'];
  const frac=n=>n-Math.floor(n);
  const scene=(c,x,y,s,fn)=>{c.save();c.translate(x,y);c.scale(s,s);fn();c.restore();};
  function rect(c,x,y,w,h,fill){c.fillStyle=fill;c.fillRect(x,y,w,h);}
  function stroke(c,x,y,u,v,col,size=2){
    c.strokeStyle=col;c.lineWidth=size;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
  }
  function hill(c,w,h,base,amp,cycles,k,color){
    const y=x=>h*(base+amp*Math.sin(k+x/w*cycles)+amp*.3*Math.cos(x/w*15+k));
    c.beginPath();c.moveTo(0,h);for(let x=0;x<w+5;x+=4)c.lineTo(x,y(x));
    c.lineTo(w+5,h);c.fillStyle=color;c.fill();return y;
  }
  class Scenery {
    constructor(base,fx) {
      this.base=base;this.fx=fx;this.clock=0;this.last=null;this.frame=0;this.active=false;
      this.update=this.update.bind(this);
    }
    run(yes){
      yes=yes&&!reduced&&!this.retro;
      if(this.active===yes)return;
      this.active=yes;
      if(yes){this.last=null;this.frame=requestAnimationFrame(this.update);}
      else cancelAnimationFrame(this.frame);
    }
    update(now){
      if(!this.active)return;
      if(this.last===null)this.last=now;
      const dt=now-this.last;
      if(dt>=(this.busy?100:this.illustrated&&!this.stage?60:32)) {
        const elapsed=Math.min(.1,dt/1000);
        this.clock+=elapsed;
        this.last=now;
        this.animate(elapsed);
      }
      this.frame=requestAnimationFrame(this.update);
    }
    layout(level,retro,menu,stage=0,style=0,winter=null,before=null) {
      const refresh=this.refresh=()=>{
        if(this.refresh===refresh)this.layout(level,retro,menu,stage,style,winter,before);
      };
      const {world,slot}=BalloonPop.levels[level];
      const {width:w,height:h}=this.base.getBoundingClientRect();
      if(!w||!h)return;
      // Do not resize (and thereby erase) a painted canvas while its successor
      // is decoding. The latest layout owns the only live refresh callback.
      const file=!retro&&BalloonPop.sceneryFile?.(style,world,w>=h,!!winter);
      const image=file?BalloonPop.sceneryImage(file,refresh):true;
      if(!image&&this.painted)return;
      if(image!==null){
        before?.();
        this.painted=true;
      }
      this.stage=stage;
      const s=Math.max(.43,Math.min(w/580,h/740,1.8));
      for(const canvas of [this.base,this.fx]){
        const ratio=retro?1/Math.max(2,Math.round(4*s)):
          Math.min(devicePixelRatio||1,canvas===this.fx&&!menu?1.25:2,2600/w,Math.sqrt(2200000/(w*h)));
        canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
        const c=canvas.getContext('2d');c.scale(canvas.width/w,canvas.height/h);c.lineCap=c.lineJoin='round';
      }
      const pal=['#613c12','#945715','#cd821e','#efad32','#ffce58','#ffe993'];
      const color=(normal,i)=>retro?pal[i]:normal;
      Object.assign(this,{w,h,s,world,slot,menu,retro,color});
      const c=this.base.getContext('2d'), night=world===4;
      this.winter=winter;
      if(winter){
        this.illustrated=false;
        BalloonPop.WinterSky.paint(c,this);
        this.animate();
        return;
      }
      this.illustrated=!retro && BalloonPop.backgrounds?.(style,w,h,world,c,refresh);
      if(!this.illustrated){
        rect(c,0,0,w,h,gradient(c,0,h*.9,...(retro?[pal[3],pal[4],pal[3]]:skies[world])));
        const sx=(.81-.055*slot)*w,sy=h*(.19+.052*slot),r=Math.min(w,h)*.078;
        if(!retro){
          const g=c.createRadialGradient(sx,sy,r*.3,sx,sy,r*3.5);
          g.addColorStop(0,night?'#f7e8ff99':'#ffeba0aa');g.addColorStop(1,'#fffae000');
          rect(c,0,0,w,h,g);
        }
        circle(c,sx,sy,r,color(night?'#ffebc1':'#fff8c7',5));
        if(night) {
          circle(c,sx+r*.23,sy-r*.1,r*.14,color('#ecdcb9',4));
          circle(c,sx-r*.36,sy+r*.37,r*.2,color('#e8d5b3',4));
          for(let i=0;i<130;i++)circle(c,frac(i*.23457)*w,frac(i*.37835)*h*.72,s*(1+i%3*.42),color('#ffeac8aa',5));
        }else{
          for(let i=0;i<7;i++){
            const x=(i+.3)*w/6,y=(.32+.25*frac(i*.643))*h;
            if(retro) this.pixelCloud(c,x,y,.82*s);
            else cloud(c,x,y,s*(.63+i%3*.3),menu?.72:.46);
          }
        }
        [this.valley,this.coast,this.city,this.mountains,this.fair][world].call(this,c);
      }
      if(!retro)rect(c,0,0,w,h,winds[slot]);
      else {
        for(let i=0;i<h;i+=12*s)rect(c,0,i,w,1.25*s,'#85451310');
        rect(c,0,0,w,h,'rgba(127,74,0,'+slot*.024+')');
      }
      if(stage>=4){
        const tint=retro?'#78391044':['#ef675955','#ff8a354d','#48218866','#183b9677','#42119366'][world];
        rect(c,0,0,w,h,tint);
        if(!retro){
          const glow=gradient(c,0,h*.65,'#09144344',world===3?'#3effcc66':'#ffb38055','#ffea6500');
          rect(c,0,0,w,h*.65,glow);
        }
      }
      this.animate();
    }
    pixelCloud(c,x,y,s){
      scene(c,x,y,s,()=>{
        rect(c,-65,-9,131,12,'#ffec948a');rect(c,-47,-20,93,12,'#ffec948a');rect(c,-30,-31,47,12,'#ffec948a');
      });
    }
    pine(c,x,y,s,snow){
      const f=this.color;
      scene(c,x,y,s,()=>{
        rect(c,-3,-14,6,16,f('#926348',1));
        for(let j=0;j<3;j++){
          c.save();c.translate(0,-j*13);c.scale(1-j*.16,1-j*.13);
          path(c,'M-21 -10L0 -47L21 -10Z',f(snow?'#31738b':j===1?'#249a76':'#18b181',1));
          path(c,'M-21 -10L0 -47L0 -10Z',f(snow?'#538cac':'#67d068',2));
          if(snow)path(c,'M-16 -20L0 -47L16 -20L7 -23L2 -18L-5 -24Z',f('#eeffff',5));
          c.restore();
        }
      });
    }
    valley(c){
      const {w,h,s,color:f}=this;
      hill(c,w,h,.753,.043,8.5,.4,f('#94e0ba',3));
      hill(c,w,h,.823,.055,7.3,1.8,f('#50bc96',2));
      const y=hill(c,w,h,.88,.054,8,2.7,f('#b7e765',4));
      for(let i=0;i<Math.floor(w/(35*s));i++){
        const x=frac(i*.618+.07)*w;
        if(i%6===0){
          scene(c,x,y(x),s,()=>{
            rect(c,-20,-28,40,30,f('#fff5cc',5));rect(c,-6,-17,12,19,f('#547887',1));
            path(c,'M-26 -28L0 -51L26 -28Z',f('#fb5d52',1));
            circle(c,0,-36,4,f('#fff4be',4));
          });
        }else this.pine(c,x,y(x),s*(.55+i%5*.1),false);
      }
      const base=hill(c,w,h,.948,.037,10,3.8,f(gradient(c,h*.898,h,'#80da50','#25bf8b'),2));
      for(let i=0;i<65;i++){
        const x=frac(i*.843)*w;
        circle(c,x,base(x)+s*(7+i*19%45),s*(1.9+i%3),f(i%2?'#ffea70':'#fffbe5',5));
      }
    }
    coast(c){
      const {w,h,s,color:f}=this;
      hill(c,w,h,.693,.02,17,1.8,f('#91ddd3',3));
      rect(c,0,h*.716,w,h*.3,f(gradient(c,h*.71,h,'#159fd1','#2cddce','#9be9bc'),2));
      for(let i=0;i<40;i++)rect(c,frac(i*.587)*w,h*(.734+.168*frac(i*.344)),s*(11+i%6*5),s*2,f('#fffaba88',4));
      scene(c,w*.14,h*.747,s,()=>{
        path(c,'M-105 2Q-52 -30 -18 -14Q32 -24 72 3Z',f('#426995',1));
        path(c,'M-18 -12L-11 -98H11L18 -12Z',f('#fff9dc',5));
        path(c,'M-14 -74H14L15 -53H-15Z M-17 -32H17L18 -13H-18Z',f('#f4584b',2));
        rect(c,-15,-122,30,25,f('#335678',0));rect(c,-9,-118,18,16,f('#ffde56',5));
        path(c,'M-22 -122L0 -141L22 -122Z',f('#fe6b49',1));rect(c,-20,-100,40,6,f('#244575',0));
      });
      hill(c,w,h,.899,.027,6,1.3,f('#e7ffea',5));
      hill(c,w,h,.923,.027,6,1.3,f('#ffde8e',4));
      for(let i=0;i<18;i++)circle(c,w*frac(i*.831),h*(.96+.037*frac(i*.287)),s*(1+i%3),f('#eba55d',2));
      scene(c,w*.906,h*.968,s,()=>{
        path(c,'M-11 0Q-5 -80 -43 -155L-33 -157Q6 -75 11 0Z',f('#b36b3f',1));
        c.translate(-38,-154);
        for(let i=0;i<6;i++) {
          c.save();c.rotate(i*1.03+.23);
          path(c,'M0 0Q40 -51 101 4Q64 -8 51 3L49 -8L43 3Q19 -4 0 0Z',f(i%2?'#32bb78':'#0e9276',i%2?2:1));
          c.restore();
        }
        circle(c,0,6,8,f('#985934',0));
      });
    }
    city(c){
      const {w,h,s,color:f}=this;
      for(let row=0;row<3;row++){
        const step=s*(47+row*14);
        for(let i=0;i<w/step+1;i++){
          const x=i*step,y=h*(.51+row*.118+.18*frac(5.18*Math.sin(i*28+row*3.1)));
          const fill=f(['#ab87c5','#7f6eb1','#4f4b92'][row],3-row);
          rect(c,x,y,step+1,h-y,fill);rect(c,x+step*.67,y,step*.33,h-y,'#28205b28');
          if(i%3===0){
            rect(c,x+step*.25,y-14*s,step*.48,15*s,fill);
            stroke(c,x+step*.46,y-13*s,x+step*.46,y-40*s,fill,3*s);
          }
          for(let a=8;a<step/s-10;a+=15)for(let b=11;b<(h-y)/s;b+=20)
            rect(c,x+a*s,y+b*s,7*s,10*s,f((i+b+a)%7<3?'#ffe9a7':'#ffffff35',4));
        }
      }
      rect(c,0,.926*h,w,.08*h,f('#35365e',0));
      rect(c,0,.926*h,w,4*s,f('#e8c1af',4));
      for(let i=0;i<w;i+=50*s)rect(c,i,h*.975,25*s,3*s,f('#fff3bc99',3));
    }
    mountains(c){
      const {w,h,s,color:f}=this;
      for(let i=0;i<9;i++){
        const x=(i+.4)*w/8, y=h*(.38+.23*frac(i*.37+.2)),k=h*(.89-y/h);
        scene(c,x,y,k/300,()=>{
          path(c,'M-235 305L0 0L216 305Z',f('#82bbdf',3));
          path(c,'M0 0L216 305H37L-14 173L21 151Z',f('#5793cd',2));
          path(c,'M-88 115L0 0L83 116L39 95L21 121L-8 73L-29 102L-48 83Z',f('#f8ffff',5));
        });
      }
      hill(c,w,h,.747,.047,7.3,2,f('#cadaf9',4));
      const y=hill(c,w,h,.844,.062,8,1,f('#efffff',5));
      for(let i=0;i<27;i++){
        const x=w*frac(i*.627);
        this.pine(c,x,y(x),s*(.62+frac(i*.19)*1.07),true);
      }
      hill(c,w,h,.936,.034,12,2,f('#b8e4f8',4));
      hill(c,w,h,.963,.022,10,6,f('#f9fffe',5));
      stroke(c,0,h*.36,w,h*.68,f('#37618c',1),s*2);
    }
    fair(c){
      const {w,h,s,color:f}=this;
      hill(c,w,h,.797,.044,9,1,f('#49387d',2));
      for(let i=0;i<2;i++){
        const x=i?w*.85:w*.15,y=h*.8;
        stroke(c,x-s*40,h*.96,x,y,f('#242157',0),10*s);
        stroke(c,x+s*40,h*.96,x,y,f('#242157',0),10*s);
      }
      for(let i=0;i<w/(115*s)+1;i++){
        scene(c,(i+.4)*115*s,h*.974,s,()=>{
          rect(c,-42,-37,84,38,f('#442569',1));
          path(c,'M-55 -37L0 -92L55 -37Z',f('#ff6096',3));
          path(c,'M-32 -37L0 -92L-12 -37Z M32 -37L0 -92L12 -37Z',f('#fff1b7',5));
          rect(c,-34,-31,68,22,f('#ffbe59',4));
          stroke(c,0,-92,0,-115,f('#271b49',0),2);
          path(c,'M0 -115L23 -110L0 -104Z',f('#ffbf32',2));
        });
      }
      rect(c,0,h*.968,w,h*.04,f('#242057',0));
    }
    upgrades(c){
      const {stage,w,h,clock:t,world,color:f}=this;
      if(!stage)return;
      const s=Math.min(this.s,h/450);
      if(world<3){
        for(let i=0;i<5;i++){
          scene(c,w*frac(.22+t*.018)+s*(i-2)*28,h*.28+Math.abs(i-2)*10*s,s,()=>{
            c.scale(1,.7+.35*Math.sin(4*t+i));
            path(c,'M-13 -6Q-3 -6 0 2Q3 -6 13 -6',null,f('#254577',0),2.6);
          });
        }
      }else for(let i=0;i<22;i++)sparkle(c,w*frac(.41*i),h*frac(.23*i)*.42,s*(4+Math.sin(t+i)*2),f('#fffad0',5));
      if(stage<2)return;
      const cream=f('#fff4d2',5),red=f('#ec594e',1),ink=f('#35406e',0);
      if(world===0)scene(c,.73*w,.86*h,s,()=>{
        path(c,'M-26 0L-13 -84H13L26 0Z',cream,ink,2);
        path(c,'M-24 -76L0 -103L24 -76Z',red);
        rect(c,-7,-24,14,24,ink);
        c.translate(0,-73);c.rotate(t*.7);
        for(let i=0;i<4;i++){c.rotate(tau/4);path(c,'M0 0L-5 -54H10L5 -12Z',cream,ink,2);}
        circle(c,0,0,6,red);
      });
      if(world===1)scene(c,w*frac(.52+t*.017),.82*h,s,()=>{
        path(c,'M-42 0H43L29 14H-25Z',red,ink,2);
        path(c,'M0 -72V-5H-36Z M6 -60L34 -5H6Z',cream,ink,2);
      });
      if(world===2)scene(c,.73*w,.47*h+Math.sin(t)*6*s,s,()=>{
        path(c,'M-44 0L-67 -21V19Z',red);
        rect(c,-15,14,31,16,ink);
        c.scale(1,.44);circle(c,0,0,51,cream);rect(c,-47,-9,94,18,red);
      });
      if(world===3)scene(c,.26*w,.9*h,s,()=>{
        rect(c,-42,-45,84,45,f('#955448',1));
        path(c,'M-55 -41L0 -80L55 -41Z',cream,ink,3);
        for(const x of [-32,10])rect(c,x,-34,22,22,f('#ffcb53',5));
      });
      if(world===4)scene(c,.5*w,.91*h,s,()=>{
        path(c,'M-65 0L-52 -48L0 -104L52 -48L65 0Z',cream);
        path(c,'M-50 -47L0 -104L-20 -47L-28 0H-65Z M50 -47L0 -104L20 -47L28 0H65Z',red);
        path(c,'M-14 0L0 -42L14 0Z',ink);
      });
      if(stage<3)return;
      for(let i=0;i<3;i++)scene(c,w*(.12+i*.32),h*(.42+.1*Math.sin(i*4+t*.4)),s*.68,()=>{
        path(c,'M0 21Q-28 40 4 65T-4 110',null,cream,2);
        path(c,'M0 -24L21 -6L0 25L-21 -6Z',i===1?cream:red,ink,2);
        path(c,'M0 -24L21 -6L0 25Z',f('#ffcf42',3));
      });
      if(stage>=5){
        for(let i=0;i<36;i++){
          const x=w*i/35,y=h*.92+Math.sin(i*tau/14)*s*11;
          if(i)stroke(c,x-w/35,h*.92+Math.sin((i-1)*tau/14)*s*11,x,y,ink,1.5);
          circle(c,x,y,6*s,f(['#ff608a','#fff899','#95ffef'][i%3],i%2?5:1));
        }
      }
    }
    animate(elapsed=0){
      const {fx,clock:t,w,h,s,color:f,world,retro,menu}=this;
      if(retro)return;
      const c=fx.getContext('2d');c.clearRect(0,0,w,h);c.save();
      c.globalAlpha=menu?1:.8;
      if(this.winter){
        if(elapsed&&!reduced)this.winter.drift=(this.winter.drift||0)+elapsed*(this.wind||0)*52;
        BalloonPop.WinterSky.snow(c,this);
        if(!reduced&&elapsed)BalloonPop.WinterSky.flight(c,this,elapsed);
        c.restore();
        return;
      }
      if(this.illustrated){
        if(!reduced){
          BalloonPop.ambient(c,this);
          BalloonPop.depth(c,this);
        }
        this.upgrades(c);
        c.restore();
        this.drawClusters?.(c,t);
        return;
      }
      if(world<3){
        for(let i=0;i<4;i++){
          const x=frac(i*.28+t*(.008+i*.002))*(w+240*s)-120*s,y=h*(.19+i*.116);
          if(retro)this.pixelCloud(c,x,y,s*.74);else cloud(c,x,y,s*(.54+i*.08),menu?.79:.41);
        }
      }
      if(world===0){
        for(let i=0;i<8;i++){
          const x=w*frac(.186*i+t*.013),y=h*(.7+.129*Math.sin(.83*t+i*3.2));
          scene(c,x,y,s*.82,()=>{
            const spread=.4+.53*Math.abs(Math.sin(t*7+i));
            c.scale(spread,1);
            path(c,'M0 0Q-20 -17 -14 -2Q-12 8 0 0Q15 9 15 -7Q13 -16 0 0Z',f(i%2?'#f6804c':'#aa63db',1));
            stroke(c,0,-2,0,5,f('#673755',0),2);
          });
        }
        for(let i=0;i<12;i++)sparkle(c,frac(i*.61+.1)*w,frac(i*.41+.14)*h*.69,s*(5+3*Math.sin(t+i)),'#ffffffaa');
      }else if(world===1){
        for(let i=0;i<3;i++){
          scene(c,frac(i*.32+t*.025)*w,h*(.19+i*.06+.019*Math.cos(t+i)),s*.78,()=>{
            const d=9+Math.sin(4*t+i)*6;
            path(c,'M-23 -'+d+'Q-10 -12 0 0Q10 -12 23 -'+d,null,f('#315685',1),2.8);
          });
        }
        for(let i=0;i<2;i++){
          const x=frac(t*.032+i*.56+.23)*(w+130*s)-65*s;

          scene(c,x,h*(.799+i*.055)+Math.cos(t*2+i)*3*s,(i?.66:.95)*s,()=>{
            c.rotate(Math.sin(1.7*t+i)*.07);
            path(c,'M-42 -9H46L28 5H-29Z',f('#295780',0));
            path(c,'M-5 -16V-89L-39 -16Z',f('#fffdfa',5));
            path(c,'M0 -16V-82L37 -16Z',f(i?'#ffbb36':'#fa5d5d',1));
          });
        }
        for(let i=0;i<14;i++){
          const x=w*frac(.745*i+t*.025),y=h*(.73+.156*frac(i*.315));
          stroke(c,x,y,x+14*s,y,f('#ffffffcb',5),s*(2+Math.cos(i+t*2)));
        }
      }else if(world===2){
        scene(c,frac(t*.042+.14)*(w+180*s)-90*s,h*(.34+.035*Math.sin(t*.62)),s,()=>{
          path(c,'M-54 -1H25Q49 -1 52 6Q46 12 22 12H-46L-63 -16H-49Z',f('#fff7e2',5));
          path(c,'M-10 6L-32 31H-14L16 6Z M-47 0L-63 -16H-49L-33 0Z',f('#ed5059',1));
          for(let i=0;i<5;i++)circle(c,-24+i*10,4,2,f('#4a5d97',0));
        });
        for(let i=0;i<6;i++){
          const x=frac(t*(i%2?.13:-.09)+i*.173)*(w+100*s)-50*s;
          scene(c,x,h*(i%2?.98:.95),s*.9,()=>{
            if(!(i%2))c.scale(-1,1);
            path(c,'M-32 -3V-18L-20 -21L-9 -32H13L24 -19L34 -14V-3Z',f(i%2?'#ffd859':'#ed7591',4));
            rect(c,-9,-28,22,9,f('#5771ad',1));
            for(const dx of [-20,20])circle(c,dx,-3,6,f('#241b43',0));
            circle(c,31,-12,3,f('#fff',5));
          });
        }
      }else if(world===3){
        for(let i=0;i<3;i++){
          const k=frac(t*.031+i/3+.12);
          scene(c,k*w,h*(.36+.32*k),s,()=>{
            c.rotate(Math.sin(t*2+i)*.036);
            stroke(c,0,0,0,24,f('#2c4375',0),3);
            rect(c,-27,20,54,34,f('#fa5260',1));rect(c,-23,25,46,16,f('#acf5ff',5));rect(c,-2,24,4,18,f('#2a527b',0));
          });
        }
        for(let i=0;i<82;i++){
          const y=frac(.659*i+t*(.04+i%4*.012))*h;
          circle(c,frac(i*.723+t*.014+.02*Math.sin(t+i))*w,y,s*(1.35+i%3),f('#ffffffbc',5));
        }
      }else {
        for(let j=0;j<2;j++){
          scene(c,w*(j?.85:.15),h*.80,s*(j?.91:.73),()=>{
            c.strokeStyle=f('#e898ff',1);c.lineWidth=4;c.beginPath();c.arc(0,0,81,0,tau);c.stroke();
            for(let i=0;i<12;i++){
              const a=i*tau/12+t*.16,x=81*Math.cos(a),y=81*Math.sin(a);
              stroke(c,0,0,x,y,f('#ffdd99',1),2);
              circle(c,x,y,8,f(i%2?'#ff739a':'#ffe052',i%2?0:5));
            }
          });
        }
        for(let i=0;i<5;i++){
          const a=frac(t*.25+i*.237);
          if(a>.72)continue;
          const x=(.1+.2*i)*w,y=(.18+.31*frac(i*.37))*h;
          c.save();c.globalAlpha=(menu?1:.55)*(1-a/.72);
          for(let k=0;k<19;k++){
            const angle=tau*k/19+i,rad=s*(1-Math.exp(-a*3.8))*(56+11*i);
            const dx=rad*Math.cos(angle),dy=rad*Math.sin(angle);
            stroke(c,x+dx*.84,y+dy*.84+a*a*78*s,x+dx,y+dy+a*a*78*s,f(['#66fff0','#fff68c','#ff9bdf','#ffab54','#80d7ff'][i],i%2?1:5),3*s);
          }
          c.restore();
        }
        for(let i=0;i<25;i++)sparkle(c,frac(i*.628)*w,frac(i*.457)*h*.66,s*(4+Math.sin(t*2+i)*3),f('#fff6d8',5));
      }
      this.upgrades(c);
      c.restore();
      this.drawClusters?.(c,t);
    }
  }
  return Scenery;
})();
