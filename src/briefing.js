// Tiny illustrated instructions. The demo has its own clock and no game state.
BalloonPop.Briefing=(()=>{
  'use strict';
  const {Art}=BalloonPop;
  const number=(n,en)=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,en?',':'\u00a0');
  function form(n,one,few,many){
    if(n%100>=11&&n%100<=14)return many;
    return n%10===1?one:n%10>=2&&n%10<=4?few:many;
  }
  const slowTime=(s,en)=>s>3?(en?'3.5':'3,5'):Math.ceil(s);
  // One description feeds the tile, briefing, guide and pause. The shorter
  // map line avoids squeezing action text into the space next to the clock.
  function campaign(cfg,saved,en,boost=''){
    const {task,goals,extra}=cfg;
    const say=(ru,eng)=>en?eng:ru;
    const diamond=saved===5,[kind,required]=extra;
    const n=diamond?required:goals[saved],v=number(n,en);
    const gold=task==='gold',b=form(n,'шар','шара','шаров');
    if(diamond){
      let scene,goal,tip;
      if(kind==='clean'){
        scene=gold?'goldStreak':'chain';
        goal=say(v+' '+form(n,'попадание','попадания','попаданий')+' подряд'+(gold?' по ★':''),
          'Land '+v+(gold?' star taps':' taps')+' in a row');
        tip=gold?say('Ловите только ★. Пропускать можно. Промах или череп прервёт серию.',
          'Only tap ★. Skips are safe. A miss or skull breaks the streak.'):
          say('Каждое нажатие с хлопком даёт один шаг. Пропускать можно. Промах или череп прервёт серию.',
          'Each tap that pops a balloon counts once. Skips are safe. A miss or skull resets the streak.');
      }else if(kind==='points'){
        scene='score';
        goal=say('Наберите '+v+' очков','Score '+v+' points');
        tip=say('Все очки в зачёт. Лопайте шары подряд и запускайте каскады.',
          'All points count. Keep a combo going and trigger chain reactions.');
      }else{
        scene='pops';
        goal=say('Лопните '+v+' '+b,'Pop '+v+' balloons');
        tip=task==='gust'?say('Лопайте и в штиль, и на ветру. Каскады тоже в зачёт.',
          'Pop in calm air or wind. Chain reactions count too.'):
          say('Подходят любые шары без черепа. В каскаде считается каждый шар.',
          'Skip skulls. Every pop counts, including chain reactions.');
      }
      goal='◆ '+goal;
      const how=tip+say(' Доживите до конца.',' Survive to the end.');
      return {scene,goal,map:goal,how,tip,diamond};
    }
    const star=(saved+1)+' ★ · ';
    const pop='Лопните '+v+' '+b,ball='Pop '+v+' balloons';
    const rows={
      score:[say('Наберите '+v+' очков','Score '+v+' points'),say('Очки','Points'),
        say('Лопайте шары подряд. Множитель растёт до ×5. Черепа пропускайте.',
          'Pop balloons in a row for a multiplier up to ×5. Skip skulls.')],
      pops:[say(pop,ball),say('Шары','Balloons'),
        say('Лопайте шары до того, как они улетят. Каскады тоже в зачёт. Черепа пропускайте.',
          'Tap before balloons float away. Chain reactions count. Skip skulls.')],
      gold:[say(pop+' со звездой','Pop '+v+' star balloons'),say('Только ★','Stars only'),
        say('Нажимайте только на ★. Нажатие на обычный шар считается промахом.',
          'Tap only ★. Tapping a regular balloon counts as a miss.')],
      chain:[say('Попадите '+v+' '+form(n,'раз','раза','раз')+' подряд','Land '+v+' taps in a row'),say('Серия','Streak'),
        say('Одно нажатие — один шаг серии. Пропускать можно. Промах или череп прервёт серию.',
          'One step per tap. Skips are safe. A miss or skull breaks the streak.')],
      survive:[say('Выживите и наберите '+v+' очков','Survive and score '+v+' points'),say('Финал · очки','Final points'),
        say('Лопайте шары и избегайте черепов. Сохраните хотя бы одну жизнь до конца.',
          'Pop balloons and skip skulls. Keep at least one life until time runs out.')],
      gust:[say(pop+' на ветру',ball+' during gusts'),say('На ветру','In gusts'),
        say('Лопайте, пока видны стрелки ветра. Результаты всех порывов складываются.',
          'Pop while the wind arrows are visible. All gusts count together.')],
      ice:[say(pop+' со снежинкой','Pop '+v+' snowflake balloons'),say('Снежинки','Snowflakes'),
        cfg.cold?say('Ищите снежинки. Шары со щитом в зачёт не идут.',
          'Look for snowflakes. Shield balloons do not count.'):
          say('Ищите снежинки. Ловите их и в штиль, и на ветру.',
          'Look for snowflakes. Catch them in calm air or wind.')],
      bonus:[say(pop+' со звездой или снежинкой','Pop '+v+' star or snowflake balloons'),say('★ или ❄','★ or ❄'),
        say('Оба вида считаются вместе. Подойдёт любое сочетание.',
          'Both types add to the same total. Any mix works.')],
      slowPop:[say(pop+' за все замедления',ball+' across slowdowns'),say('Замедление','Slowed'),
        say('Снежинка замедляет шары на 3,5 с. Затем лопайте шары. Повторяйте до цели.',
          'A snowflake slows balloons for 3.5 s. Pop more while slowed. Repeat as needed.')],
      frozen:[say(pop+' со щитом','Pop '+v+' shield balloons'),say('Щиты','Shields'),
        say('Нажмите на один шар дважды или устройте взрыв рядом. Снять броню недостаточно.',
          'Tap the same balloon twice or blast it nearby. Cracking the armor alone does not count.')],
      neon:[say('Лопните '+v+' '+form(n,'неоновый шар','неоновых шара','неоновых шаров'),'Pop '+v+' neon balloons'),
        say('Неон','Neon'),say('Ищите шары с ромбом в центре. Лопайте их одним касанием.',
          'Find balloons with a diamond. Pop them with one tap.')]
    };
    const [goal,short,tip]=rows[task];
    let how=tip;
    if(saved>=3){
      const limit=(saved===3?3:0)+(boost==='errors'?5:0);
      how=(limit?say('Допустимо до '+limit+' ошибок.','Up to '+limit+' errors.'):say('Без ошибок.','No errors.'))+
        say(' Доживите до конца. За последние 9 с сами лопните ',' Survive to the end. In the last 9 s, pop ')+
        (gold?say('1 шар со звездой.','1 star balloon yourself.'):say('3 шара.','3 balloons yourself.'));
    }
    return {scene:task,goal:star+goal,map:star+short+' · '+v,how,tip,diamond};
  }
  const winter=['gold','frozen','bolt','heart','rocket','chain','slowPop','blizzard','mosaic','pulse','fair','midnight'];
  const daily=['goldRush','scorePulse','scoreBolt','sizes','score','festival','survive'];
  // Each tap has a time, a balloon index and visible feedback. Indexes repeat
  // on armor so the hand clearly taps the very same balloon a second time.
  const scenes={
    score:['normal bomb normal',[0,'+10'],[2,'+20']],
    pops:['normal bomb normal',[0,'+1'],[2,'+1']],
    gold:['normal gold bomb',[1,'+1']],
    chain:['normal bomb normal',[0,'step1'],[2,'step2']],
    goldStreak:['gold normal gold',[0,'step1'],[2,'step2']],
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
    fair:['normal rocket normal',[1,'+30']],
    scorePulse:['normal pulse normal',[1,'+30']],
    scoreBolt:['normal bolt normal',[1,'+50']],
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
    const areaPoints=['scorePulse','scoreBolt','fair'].includes(scene);
    const cascade=areaPoints||['pulse','bolt','rocket','midnight'].includes(scene);
    const gust=scene==='gust',startTap=gust?1.84:.94;
    const taps=steps.map(([index,label],i)=>({index,time:startTap+i*1.04,
      label:label.startsWith('step')?(lang?'Streak ':'Серия ')+label.slice(-1):label}));
    const hits=taps.slice();
    if(cascade)hits.push({time:1.26,index:0,label:areaPoints?'+20':'+1'},
      {time:1.38,index:2,label:areaPoints?'+30':'+1'});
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
      const calm=gust&&t<.95,windy=gust||scene==='blizzard';
      const drift=gust?-22+44*ease(clamp((t-.95)/2.3)):scene==='blizzard'?26*Math.sin(2*t-2.7):0;
      const x=i=>76+104*i+drift;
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
        c.fillText(slow?'❄  '+slowTime(3.5-(t-.94),lang)+(lang?' s':' с'):
          calm?(lang?'Wait for wind':'Ждите ветра'):gust||Math.cos(2*t-2.7)>0?'→ → →':'← ← ←',180,16);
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
          c.fillText(h.label,cx,cy-age*20-(h===last?0:30),100);
          c.restore();
        }
      });
      const step=taps.findIndex(h=>h.time>t-.15),n=step<0?taps.length-1:step;
      const tap=taps[n],a=tap.time-t,from=taps[n-1]?.index??tap.index;
      const u=ease(clamp(1-(a-.2)/.63));
      const hx=x(from)*(1-u)+x(tap.index)*u;
      const hy=y(from)*(1-u)+y(tap.index)*u+Math.sin(u*Math.PI)*19;
      c.globalAlpha*=clamp((taps.at(-1).time+.48-t)*4);
      if(a>0&&a<(from===tap.index ? .38 : .2))ring(x(tap.index),y(tap.index),32,colors[2],2);
      if(!calm){
        // Cross below the skull with a lifted hand and no touch marker.
        const lift=from!==tap.index?Math.sin(u*Math.PI)*15:0;
        hand(hx,Math.min(98,hy+5+lift+Math.min(14,Math.abs(a)*44)),.84+.16*clamp(Math.abs(a)*5));
      }
      c.globalAlpha=1;
    }
    const start=performance.now();
    let id=0;
    function tick(now){
      frame(((now-start)*.001+.18)%period);
      id=requestAnimationFrame(tick);
    }
    if(Art.reduced)frame(startTap-.13);else tick(start);
    return ()=>cancelAnimationFrame(id);
  }
  return {campaign,winter,daily,example,slowTime,form,number};
})();
