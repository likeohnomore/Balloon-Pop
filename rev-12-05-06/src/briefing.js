// Tiny illustrated instructions. The demo has its own clock and no game state.
BalloonPop.Briefing=(()=>{
  'use strict';
  const {Art}=BalloonPop;
  const tips={
    score:['Нажимайте на шары. За хлопки подряд дают больше очков.','Tap balloons. Each pop in a streak is worth more.'],
    pops:['Нажимайте на шары до того, как они улетят. Черепа пропускайте.','Tap balloons before they float away. Skip the skulls.'],
    gold:['Нажимайте только на шары со звездой. Остальные пропускайте.','Tap only balloons with a star. Skip the rest.'],
    chain:['Одно нажатие — один шаг серии. Промах или череп прервёт серию.','One step per tap. Missing or hitting a skull breaks the streak.'],
    survive:['Лопайте шары и избегайте черепов. До конца нужна хотя бы одна жизнь.','Pop balloons and avoid skulls. Keep at least one life until time runs out.'],
    gust:['Дождитесь стрелок ветра. Только в это время хлопки идут в зачёт.','Wait for the wind arrows. Only pops while they are visible count.'],
    ice:['Нажимайте на шары со снежинкой. Они замедляют остальные.','Tap snowflake balloons. They slow down the others.'],
    bonus:['Лопайте шары со звездой или снежинкой. Они идут в общий зачёт.','Tap stars or snowflakes. Both count towards the same goal.'],
    slowPop:['Сначала нажмите на снежинку. Затем лопайте другие шары в течение 3,5 с.','Tap a snowflake first. Then pop other balloons within 3.5 seconds.'],
    frozen:['Коснитесь щита, чтобы снять броню. Нажмите на тот же шар ещё раз.','Tap the shield twice. The first tap breaks the armor, the second pops the balloon.'],
    neon:['Ищите шары с ромбом в центре. Лопайте их одним касанием.','Find balloons with a diamond and pop them with one tap.']
  };
  function campaign(cfg,diamond,mission,lang){
    const task=cfg.task;
    if(!diamond){
      const count=cfg.goals[0];
      const goal=lang?(task==='gold'?'Pop '+count+' star balloons':mission):({
        gold:'Лопните '+count+' шаров со звездой',chain:'Попадите '+count+' раз подряд',
        gust:'Лопните '+count+' шаров на ветру',ice:'Соберите '+count+' снежинок',
        bonus:'Соберите '+count+' звёзд и снежинок',slowPop:'Лопните '+count+' шаров при замедлении',
        frozen:'Разбейте '+count+' шаров в броне',neon:'Лопните '+count+' неоновых шаров'
      }[task]||mission);
      return {scene:task,goal,how:tips[task][lang]};
    }
    const [kind,n]=cfg.extra,clean=kind==='clean',gold=task==='gold';
    const goal=clean?['Попаданий подряд · '+n,'Land '+n+' taps in a row']:
      kind==='points'?['Наберите '+n+' очков','Score '+n+' points']:['Лопните '+n+' шаров','Pop '+n+' balloons'];
    const how=gold?['Нажимайте только на ★ подряд. Доживите до конца.','Tap only gold stars in a row. Survive to the end.']:
      clean?['Не промахивайтесь, пропускайте черепа. Доживите до конца.','Keep your streak, skip skulls and survive to the end.']:
      ['Лопайте шары и доживите до конца. Каскады тоже в зачёт.','Pop balloons and survive to the end. Chain reactions count too.'];
    return {scene:gold?'goldStreak':clean?'chain':kind==='points'?'score':'pops',goal:'◆ '+goal[lang],how:how[lang]};
  }
  const winter=['gold','frozen','bolt','heart','rocket','chain','slowPop','blizzard','mosaic','pulse','score','midnight'];
  const daily=['goldRush','pulse','bolt','sizes','score','festival','survive'];
  // Each tap has a time, a balloon index and visible feedback. Indexes repeat
  // on armor so the hand clearly taps the very same balloon a second time.
  const scenes={
    score:['normal bomb gold',[0,'+10'],[2,'+100']],
    pops:['normal bomb normal',[0,'+1'],[2,'+1']],
    gold:['normal gold bomb',[1,'+1']],
    chain:['normal bomb normal',[0,'×1'],[2,'×2']],
    goldStreak:['gold normal gold',[0,'×1'],[2,'×2']],
    survive:['gold bomb normal',[0,'+50'],[2,'+20']],
    gust:['normal gold normal',[0,'+1'],[1,'+1']],
    ice:['gold ice normal',[1,'+1']],
    bonus:['gold normal ice',[0,'+1'],[2,'+1']],
    slowPop:['ice normal gold',[0,'❄'],[1,'+1'],[2,'+1']],
    frozen:['normal frozen gold',[1,'①'],[1,'+1']],
    neon:['normal neon gold',[1,'+1']],
    bolt:['normal bolt normal',[1,'⚡']],
    heart:['normal heart normal',[1,'+1']],
    rocket:['normal rocket gold',[1,'✦']],
    blizzard:['normal neon normal',[1,'+1']],
    mosaic:['gold bomb frozen',[0,'+1'],[2,'①'],[2,'+1']],
    pulse:['normal pulse normal',[1,'✦']],
    midnight:['gold bolt frozen',[1,'⚡']],
    goldRush:['gold bomb gold',[0,'+50'],[2,'+100']],
    sizes:['normal bomb normal',[0,'+10'],[2,'+20']],
    festival:['normal neon gold',[0,'+10'],[1,'+60'],[2,'+150']]
  };
  const clamp=x=>Math.max(0,Math.min(x,1));
  const ease=a=>a*a*(3-2*a);
  function example(canvas,scene,retro,skin,lang){
    const c=canvas.getContext('2d'),[row,...steps]=scenes[scene],balls=row.split(' ');
    const cascade=['pulse','bolt','rocket','midnight'].includes(scene);
    const windy=scene==='gust'||scene==='blizzard';
    const taps=steps.map(([index,label],i)=>({index,label,time:.94+i*1.04}));
    const hits=taps.slice();
    if(cascade)hits.push({time:1.26,index:0,label:'+1'},{time:1.38,index:2,label:'+1'});
    const period=hits.at(-1).time+1.12;
    const frozen=i=>balls[i]==='frozen'&&!cascade;
    const strikesByBall=balls.map((_,i)=>hits.filter(h=>h.index===i));
    const colors=retro?['#cde8ff','#e1f4ff','#153760']:['#242152','#43316a','#fff6be'];
    const bg=c.createLinearGradient(0,0,0,132);
    bg.addColorStop(0,colors[0]);bg.addColorStop(1,colors[1]);
    c.setTransform(2,0,0,2,0,0);
    c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
    function ring(x,y,r,color,w){
      c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.strokeStyle=color;c.lineWidth=w;c.stroke();
    }
    function hand(x,y,k){
      c.save();c.translate(x,y);c.scale(k,k);c.rotate(-.29);
      c.fillStyle='#fffcf0';c.strokeStyle='#271946';c.lineWidth=2.7;
      c.beginPath();c.moveTo(-4,19);c.lineTo(-4,2);c.bezierCurveTo(-4,-5,4,-5,4,2);
      c.lineTo(4,12);c.quadraticCurveTo(10,9,12,15);c.quadraticCurveTo(18,13,19,19);
      c.quadraticCurveTo(27,18,25,27);c.lineTo(22,39);c.lineTo(3,39);c.lineTo(-13,21);
      c.bezierCurveTo(-17,15,-11,11,-4,19);c.closePath();c.fill();c.stroke();
      c.restore();
    }
    function frame(t){
      const slow=scene==='slowPop'&&t>=.94;
      const x=i=>76+104*i+(windy?26*Math.sin(2*t-2.7):0);
      const y=i=>61+5*Math.sin((slow?1.88+(t-.94)*.6:t*2)+i*2);
      c.fillStyle=bg;c.fillRect(0,0,360,132);
      c.fillStyle=colors[2];
      for(let i=0;i<24;i++){
        c.globalAlpha=.16+.18*Math.cos(t*2+i);
        c.fillRect((i*139+18)%360,(i*73+17)%132,i%2+1,i%2+1);
      }
      c.globalAlpha=clamp(Math.min(t,period-t)*6);
      if(windy||slow){
        c.font='900 17px Arial';c.fillStyle=retro?'#155482':'#97edff';
        c.fillText(slow?'❄  '+(t<1.44?(lang?'3.5':'3,5'):Math.ceil(3.5-(t-.94)))+(lang?' s':' с'):Math.cos(2*t-2.7)>0?'→ → →':'← ← ←',180,14);
      }
      if(cascade&&t>=.94&&t<1.46){
        c.strokeStyle=colors[2];c.lineWidth=3;
        for(const i of [0,2]){
          c.beginPath();c.moveTo(x(1),y(1));c.lineTo((x(1)+x(i))/2,45);
          c.lineTo(x(i),y(i));c.stroke();
        }
      }
      balls.forEach((type,i)=>{
        const strikes=strikesByBall[i],last=strikes.at(-1),first=strikes[0];
        if(!last||t<last.time){
          const radius=scene==='sizes'?[19,26,34][i]:26;
          Art.exampleBall(c,type,x(i),y(i),radius,frozen(i)?t<first.time:type==='frozen',retro,skin,t);
        }
        for(const h of strikes){
          const age=t-h.time;
          if(age<0||age>.76)continue;
          c.save();c.globalAlpha*=clamp((.76-age)*3.5);
          const cx=x(i),cy=y(i),s=clamp(age*3);
          if(s<1){
            c.save();c.globalAlpha*=1-s;ring(cx,cy,9+s*34,colors[2],3);
            for(let a=0;a<Math.PI*2;a+=Math.PI/4){
              c.fillStyle=a<3?'#ffc249':'#91ecff';
              c.fillRect(cx+Math.cos(a)*(22+s*25),cy+Math.sin(a)*(22+s*25),5,5);
            }
            c.restore();
          }
          c.fillStyle=colors[2];c.font='900 22px Arial';
          c.fillText(h.label,cx,cy-age*20-(h===last?0:30));
          c.restore();
        }
      });
      const step=taps.findIndex(h=>h.time>t-.15),n=step<0?taps.length-1:step;
      const tap=taps[n],a=tap.time-t,from=taps[n-1]?.index??tap.index;
      const u=ease(clamp(1-(a-.2)/.63));
      const hx=x(from)*(1-u)+x(tap.index)*u;
      const hy=y(from)*(1-u)+y(tap.index)*u+Math.sin(u*Math.PI)*19;
      c.globalAlpha*=clamp((taps.at(-1).time+.48-t)*4);
      if(a>0&&a<.52)ring(hx,hy,32,colors[2],2);
      hand(hx,Math.min(88,hy+5+Math.min(14,Math.abs(a)*44)),.84+.16*clamp(Math.abs(a)*5));
      c.globalAlpha=1;
    }
    const start=performance.now();
    let id=0;
    function tick(now){
      frame(((now-start)*.001+.18)%period);
      id=requestAnimationFrame(tick);
    }
    if(Art.reduced)frame(.81);else tick(start);
    return ()=>cancelAnimationFrame(id);
  }
  return {campaign,winter,daily,example};
})();
