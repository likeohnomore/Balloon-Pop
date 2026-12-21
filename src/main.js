(async () => {
  'use strict';
  const {levels, worlds, gate, Platform, Progress, Round, Sound, Art, Scenery, language} = BalloonPop;
  const $ = id => document.getElementById(id);
  const all = selector => [...document.querySelectorAll(selector)];
  const show = (id, yes) => { $(id).hidden = !yes; };
  const icon = (name, state='') => '<svg class="icon '+name+' '+state+'" aria-hidden="true"><use href="#i-'+name+'"></use></svg>';
  const rating = n => Array.from({length:5},(_,i) => icon('star',i<n?'':'off')).join('');
  function title(el, text) {
    el.title = text;
    el.setAttribute('aria-label', text);
  }
  function blockBrowser(event) { event.preventDefault(); }
  for(const name of ['contextmenu','selectstart','dragstart','touchmove','wheel','gesturestart','gesturechange']) {
    document.addEventListener(name,e=>{
      if((name==='wheel'||name==='touchmove')&&e.target.closest?.('.dialog'))return;
      blockBrowser(e);
    },{passive:false});
  }
  document.addEventListener('keydown', e => {
    if (['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','PageUp','PageDown','Home','End'].includes(e.code) ||
        (e.code === 'Space' && e.target.tagName !== 'BUTTON')) e.preventDefault();
  });

  const locks = new Set();
  const audio = new Sound();
  const music = new BalloonPop.Music(audio);
  const {Flow}=BalloonPop;
  const samples=[1,5,10,15,20,25,30];
  let continuous=false,sampleIndex=0,lastWorld=-1;
  const initialWave=()=>platform.preview?samples[sampleIndex]:1;
  const scene=()=>round?round.scene:continuous?Flow.waveConfig(initialWave()).world*5:selected;
  const platform = new Platform(setBlock);
  const field = new Art.Field($('field'));
  const scenery=new Scenery($('sky'),$('weather'));
  const config=()=>levels[selected];
  const mission=i=>t.missions[levels[i].task][1].replace('{n}',levels[i].goals[0]);
  const hint=i=>t.hints[levels[i].task] || t.features[levels[i].world];
  const worldName=w=>worlds[w][t.lang];
  let progress, t, round, selected = 0, page = 'loading', ready = false, inTransition = false;
  let playing = false, last = 0, lastSavedSecond = 0, frame = 0, lastHud = '';
  const retro = () => progress.data.theme === 'retro';
  const effect = (type, combo, delay) => audio.play(type, combo, retro(), delay);
  const style = () => document.body.classList.toggle('retro',retro());
  const checkpoint = () => {
    if (round && !round.ended && (page==='game' || page==='pause')) {
      progress.store(round.snapshot(), '.round');
      lastSavedSecond = Math.ceil(round.time);
    }
  };

  function setBlock(key, on) {
    if (on) locks.add(key); else locks.delete(key);
    if (!ready) return;
    if (on) { checkpoint(); if(round?.wave)progress.rememberRun(round.score); progress.flush(); }
    sync();
  }
  function sync() {
    const blocked = locks.size > 0;
    const active = page==='game' && !blocked && !inTransition;
    $('app').inert = ['account','ad','sdk'].some(key => locks.has(key)) || inTransition;
    scenery.run(!blocked && (active||page==='menu'));
    $('arena').classList.toggle('live',active);
    audio.silence(!active || progress.data.muted);
    audio.music(progress.data.music);
    if (playing === active) return;
    playing = active;
    platform.gameplay(active);
    if (active) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    } else cancelAnimationFrame(frame);
  }
  function visibility() {
    setBlock('hidden',document.hidden);
    if (!document.hidden && document.hasFocus()) setBlock('focus',false);
  }
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('blur', () => setBlock('focus',true));
  window.addEventListener('focus', () => setBlock('focus',false));
  window.addEventListener('pagehide', () => setBlock('page',true));
  window.addEventListener('pageshow', () => { setBlock('page',false); visibility(); });
  window.addEventListener('pointerdown', () => {
    if (locks.has('focus') && !document.hidden) setBlock('focus',false);
    if (playing) audio.unlock();
  },true);
  visibility();

  function muteIcon() {
    const muted = progress.data.muted;
    const enabled=progress.data.music;
    $('music').setAttribute('aria-pressed',String(enabled));
    title($('music'),enabled?t.musicOff:t.musicOn);
    title($('mute'), muted?t.soundOn:t.soundOff);
    $('mute').setAttribute('aria-pressed',String(muted));
    $('mute').innerHTML = icon(muted?'mute':'sound');
  }
  function notifyStorage(key) {
    $('storageNote').textContent = key ? t[key] : '';
    show('storageNote', Boolean(key));
  }
  function redraw() {
    const menu = page==='menu' || page==='help';
    show('decor',menu);
    document.body.classList.toggle('dark',levels[scene()].night);
    lastWorld=levels[scene()].world;
    show('fadeSky',false);
    if(menu){
      Art.logo($('brand'),retro());
      Art.decor($('decor'),retro(),document.querySelector('.choose').getBoundingClientRect(),
        $('brand').getBoundingClientRect());
    }
    scenery.layout(scene(),retro(),menu);
    if (round && !menu) {
      field.size(round);
      field.draw(round,retro());
    }
    if (page==='help') all('[data-ball]').forEach(el => Art.sample(el,el.dataset.ball,retro()));
  }
  const park=BalloonPop.Park;
  const en=()=>Number(t.lang==='en');
  const album=()=>park.items(progress,en());
  function parkGoal(){
    const i=park.milestones.findIndex(n=>n>progress.total);
    if(i<0)return en()?'Festival complete!':'Фестиваль открыт!';
    return park.buildings[en()][i]+' · '+(en()?'need ':'ещё ')+(park.milestones[i]-progress.total)+' ★';
  }
  function showPark(){
    const items=album(),lang=en(),selectedSkin=progress.skin;
    $('parkTitle').textContent=(lang?'My park':'Мой парк')+' · '+progress.total+'/125 ★';
    $('parkClose').setAttribute('aria-label',t.close);
    $('parkView').innerHTML=park.scene(progress.total);
    $('parkNext').textContent=parkGoal();
    $('parkRoad').innerHTML=park.milestones.map((n,i)=>'<span class="'+(progress.total>=n?'built':'')+'">'+
      (progress.total>=n?'✓ ':'')+park.buildings[lang][i]+' · '+n+'★</span>').join('');
    $('albumTitle').textContent=(lang?'Balloon album':'Альбом шаров')+' · '+items.filter(i=>i.open).length+'/40';
    const basic={id:0,mark:'🎈',name:lang?'Classic':'Классика',open:true};
    $('album').innerHTML=[basic,...items].map(({id,mark,name,hint,open})=>
      '<button data-skin="'+id+'" aria-pressed="'+(selectedSkin===id)+'" '+(open?'':'disabled')+'>'+
      '<span>'+mark+'</span><b>'+name+'</b><small>'+
      (selectedSkin===id?(lang?'✓ Equipped':'✓ Выбрано'):open?(lang?'Equip':'Выбрать'):hint)+'</small></button>').join('');
    if(!$('park').open){
      $('park').showModal();
      $('park').scrollTop=0;
    }
  }
  $('parkClose').onclick=()=>$('park').close();
  $('parkOpen').onclick=$('rewards').onclick=showPark;
  $('album').onclick=e=>{
    const button=e.target.closest('button');
    if(!button||button.disabled)return;
    const skin=Number(button.dataset.skin);
    progress.settings({skin});
    field.skin=progress.skin;
    showPark();
    $('album').querySelector('[aria-pressed=true]').focus({preventScroll:true});
  };
  function rewards(previous,total){
    progress.collect(round);
    const fresh=album().filter((item,i)=>item.open&&!previous[i].open);
    const built=park.buildings[en()].filter((_,i)=>total<park.milestones[i]&&progress.total>=park.milestones[i]);
    const prizes=[...built,...fresh.map(item=>item.mark+' '+item.name)];
    $('rewards').textContent=(prizes.length?(en()?'Unlocked: ':'Открыто: ')+prizes.join(' · '):parkGoal())+
      (en()?'  › Park':'  › В парк');
  }
  function screen(next) {
    page = next;
    show('loading',false);
    const menu=page==='menu' || page==='help', dialog=page!=='menu' && page!=='game';
    show('menu',menu); show('arena',!menu); show('overlay',dialog);
    $('menu').inert = dialog;
    $('arena').inert = dialog;
    for (const id of ['help','pause','result']) show(id+'Card',page===id);
    show('tools', page!=='help' && page!=='result');
    show('parkOpen',page==='menu');
    show('music',page==='menu'||page==='pause');
    show('help',page==='menu'); show('pause',page==='game');
    if (page==='menu') renderMenu();
    if (page==='game' || page==='pause') hud();
    muteIcon();
    redraw();
    sync();
  }
  function renderMenu(){
    $('parkOpen').textContent=(en()?'Park':'Парк')+' · '+progress.total+' ★';
    $('campaign').setAttribute('aria-pressed',String(!continuous));
    $('endless').setAttribute('aria-pressed',String(continuous));
    show('tour',!continuous); show('marathon',continuous);
    $('highScore').textContent=progress.data.bestRun;
    show('testWave',platform.preview&&continuous);
    const sample=initialWave(), event=Flow.waveConfig(sample).event;
    $('wavePick').textContent=t.preview+' · '+t.wave+' '+sample+(event?' · '+t.events[event]:'');
    const {theme}=progress.data;
    const cfg=config(),w=cfg.world;
    const starCount=progress.worldStars(w), allowed=progress.open(selected);
    $('worldNum').textContent=(platform.preview?t.preview+' · ':'')+t.world+' '+(w+1)+' / 5';
    $('worldName').textContent=worldName(w);
    $('total').textContent=starCount+' / 25';
    $('fill').style.width=starCount*4+'%';
    document.querySelector('.progressTrack i').hidden=w===worlds.length-1;
    $('access').textContent=w===4?t.star+' '+progress.total+' / 125':starCount>=gate?t.unlocked:t.unlock;
    title($('total').parentElement,t.star+' '+starCount+'/25');
    all('.tile').forEach((el,k)=>{
      const i=w*5+k, locked=!progress.open(i), count=progress.count(i);
      el.dataset.level=i;
      el.setAttribute('aria-pressed',String(i===selected));
      el.classList.toggle('locked',locked);
      el.innerHTML='<b>'+(k+1)+'</b>'+(locked?icon('lock'):'')+'<span class="rating">'+rating(count)+'</span>';
      title(el,t.level+' '+levels[i].id+' · '+mission(i)+' · '+t.star+' '+count+'/5');
    });
    all('[data-theme]').forEach(el => el.setAttribute('aria-pressed',String(theme===el.dataset.theme)));
    $('objective').textContent=mission(selected);
    $('length').textContent=cfg.duration+' '+t.sec;
    const action=continuous||allowed?t.play:progress.worldOpen(w)?t.openAfter(levels[selected-1].id):t.gate(w);
    $('play').disabled=!allowed&&!continuous;
    $('play').innerHTML=icon(allowed||continuous?'play':'lock')+'<span>'+action+'</span>';
    title($('play'),action+' · '+(continuous?t.run:t.level+' '+cfg.id));
  }
  function select(i){
    selected=i;renderMenu();redraw();
  }
  function changeWorld(step){
    const w=(config().world+step+worlds.length)%worlds.length;
    select(progress.suggest(w));
  }
  function targets(id,i){
    const element=$(id+'Card').querySelector('.targets');
    if(continuous||id==='result'){
      const g=round;
      const boxes=ids=>'<div class="runStats">'+ids.map(([key,value])=>'<span>'+key+'<b>'+value+'</b></span>').join('')+'</div>';
      element.innerHTML=id==='help'?'<div class="eventList">'+
        Flow.events.map((key,n)=>'<span><b>'+(n+1)*5+'</b> '+t.events[key]+'</span>').join('')+'</div>':
        boxes([continuous?[t.wave,g.wave]:[t.totalPops,g.counters.pops],
          [t.comboBest,g.counters.chain],[t.bestBurst,g.bestBurst]])+
        (!continuous&&g.earned<5&&g.lives?
          '<progress max="'+g.config.goals[g.earned]+'" value="'+g.value+'"></progress>':'');
      return;
    }
    const best=progress.records[i];
    element.innerHTML='<h3>'+mission(i)+'</h3><div class="goals">'+
      levels[i].goals.map((goal,j)=>'<div><span>'+icon('star',best>=goal?'':'off')+'×'+(j+1)+'</span><b>'+goal+'</b></div>').join('')+'</div>'+
      '<small>'+t.best+' · '+best+'</small>';
  }
  function help(){
    $('method').textContent=continuous?t.runIntro:t.tapHelp;
    $('feature').textContent=continuous?t.runHelp:t.streak;
    $('tip').textContent=continuous?t.runTip:t.tip;
    const labels={normal:'+10',gold:'+50',ice:'+20 · '+t.effects.ice,
      frozen:'+25 · '+t.effects.frozen,neon:'+30',bomb:t.minus,
      bolt:'+50 · '+t.effects.bolt,heart:'+20 · '+t.effects.heart,vortex:'+20 · '+t.effects.vortex,rocket:'+30 · '+t.effects.rocket,rainbow:'+30 · '+t.effects.rainbow,pulse:'+30 · '+t.effects.pulse};
    $('types').innerHTML=Object.entries(labels).map(([type,label])=>
      '<div><canvas aria-hidden="true" data-ball="'+type+'"></canvas><b>'+t[type]+
      '</b><small>'+label+'</small></div>').join('');
    targets('help',selected);
    screen('help');
  }

  function hud(){
    const {score,combo,lives,time,slow,wind,value,earned,config:cfg}=round;
    const sec=Math.ceil(time), nextGoal=cfg.goals?.[Math.min(4,earned)];
    const g=round, wave=g.wave;
    const elapsed=g.elapsed;
    const close=g.recordTarget-score;
    const event=wave?g.special:'';
    const announce=wave&&elapsed<1.6?(event?t.events[event]:t.wave+' '+wave+' · '+worldName(cfg.world)):'';
    const teach=g.clock<9&&g.balls.some(b=>b.type==='vortex'&&b.y<680);
    const banner=teach?t.pullTip:g.stage&&g.clock-g.stageAt<1?t.stages[g.stage]+' · '+combo:wave?(g.clock-g.recordAt<2?t.record:announce):
      g.finale&&sec===9?t.finale:'';
    const near=wave&&g.recordTarget&&close===0?t.equal:
      wave&&close>0&&close<=500?t.near+' · '+close:'';
    const eventLabel=event?t.events[event]+' · '+Math.ceil(Flow.bonusTime-elapsed)+' '+t.sec:'';
    const notice=g.clock-g.lifeAt<1.25?t.minus:
      eventLabel&&near?(Math.floor(elapsed/2)%2?eventLabel:near):eventLabel||near;
    const intro=elapsed<1.5 && score===0 && (!wave||wave===initialWave());
    const key=[wave,value,score,combo,lives,sec,Math.ceil(slow),wind,g.misses,notice,banner,intro].join('.');
    if(key===lastHud)return;
    lastHud=key;
    $('arena').classList.toggle('runningWaves',!!wave);
    if(wave){
      $('number').textContent=t.wave+' '+wave;
      $('mission').textContent=t.score+' '+score;
      $('points').textContent='';
      $('earned').textContent=t.escaped+' '+g.misses+'/5';
      $('earned').classList.toggle('danger',g.misses===4);
      title($('earned'),t.penalty);
    }else{
    $('earned').classList.remove('danger');
    $('number').textContent=cfg.id;
    $('mission').textContent=t.missions[cfg.task][0]+' '+value+' / '+nextGoal;
    $('points').textContent=cfg.task==='score'||cfg.task==='survive'?'':t.score+' '+score;
    $('earned').innerHTML=rating(earned);
    title($('earned'),t.star+' '+earned+'/5');
    }
    $('hearts').innerHTML=Array.from({length:Math.max(3,lives)},(_,n)=>icon('heart',n<lives?'':'off')).join('');
    title($('hearts'),t.lives+' '+lives);
    $('arena').classList.toggle('fever',round.fever);
    $('arena').classList.toggle('finale',round.finale);
    $('combo').textContent=round.fever?'×5 · '+combo:
      combo>1?(cfg.task==='chain'?t.combo+' '+combo:'×'+combo):'';
    show('rush',!!banner);
    $('rush').textContent=banner;
    $('rush').classList.toggle('record',g.newBest&&g.clock-g.recordAt<2);
    show('notice',!!notice&&!banner&&!intro);
    $('notice').textContent=notice;
    $('notice').classList.toggle('warning',g.clock-g.lifeAt<1.25);
    $('gust').textContent=wind?(wind>0?'→→':'←←'):'';
    $('timer').textContent=sec+' '+t.sec;
    $('time').classList.toggle('urgent',round.finale);
    $('meter').firstElementChild.style.transform='scaleX('+sec/cfg.duration+')';
    show('slow',slow>0);
    if(slow>0)$('slow').textContent=t.slow+' · '+Math.ceil(slow)+' '+t.sec;
    show('hint',intro);
  }

  function start(i) {
    if(!continuous&&!progress.open(i))return home();
    selected=i;
    field.skin=progress.skin;
    const wave=initialWave();
    round=continuous?Round.endless(effect,progress.data.bestRun,Math.random,wave):new Round(i,effect);
    $('hint').textContent=continuous?t.details[round.special]||t.penalty:hint(i);
    lastHud='';
    music.reset();
    screen('game');
    round.spawn();
    field.draw(round,retro());
    audio.unlock();
    checkpoint();
  }
  function showPause(){
    const cfg=round.config;
    $('pausedLevel').textContent=worldName(cfg.world)+' · '+(continuous?t.wave+' '+round.wave:cfg.id);
    $('pauseTip').textContent=continuous?(t.details[round.special]||t.penalty)+' '+t.best+' · '+
      Math.max(progress.data.bestRun,round.score):hint(selected);
    targets('pause',selected);
    screen('pause');
  }
  function pause() {
    if(page!=='game')return;
    checkpoint();
    showPause();
  }
  function resume() {
    if (page!=='pause') return;
    screen('game');
    audio.unlock();
  }
  function home() {
    if(round?.wave){progress.rememberRun(round.score);progress.collect(round);}
    progress.store(null,'.round');
    round=null;
    style();
    screen('menu');
  }
  function end() {
    if (page!=='game') return;
    const {level,lives,value,earned:count,config:cfg}=round;
    const previous=album(),total=progress.total;
    show('resultStars',!continuous);
    if(continuous){
      const won=round.score>round.recordTarget;
      progress.rememberRun(round.score);
      progress.store(null,'.round');
      $('resultLevel').textContent=t.run+' · '+worldName(cfg.world);
      $('resultTitle').textContent=won?(round.recordTarget?t.record:t.firstRecord):t.endRun;
      $('resultScore').textContent=t.score+' '+round.score;
      $('summary').textContent=t.personal+' · '+progress.data.bestRun;
      rewards(previous,total);
      targets('result',0);
      show('next',false);
      $('retry').className='primary';
      hud();screen('result');
      if(won)celebrate();
      return;
    }
    const w=cfg.world,wasOpen=progress.worldOpen(w+1);
    const record=progress.finish(level,value);
    const newWorld=!wasOpen&&progress.worldOpen(w+1);
    const last=level===levels.length-1, allClear=levels.every((_,i)=>progress.count(i)>0);
    const canNext=count>0 && !last && progress.open(level+1);
    $('resultLevel').textContent=worldName(w)+' · '+cfg.id;
    $('resultTitle').textContent=!count?(lives?t.out:t.lost):allClear&&last?t.finish:
      newWorld?t.unlocked:count===5?t.perfect:t.won;
    $('resultStars').innerHTML=rating(count);
    title($('resultStars'),t.star+' '+count+'/5');
    $('resultScore').textContent=t.missions[cfg.task][0]+' '+value;
    const summary=[record?t.record:t.best+' '+progress.records[level]];
    if(cfg.task==='survive'&&!lives) summary.push(t.keep);
    else if(count<5)summary.push((count?t.more:t.need)+' '+(cfg.goals[count]-value));
    if(cfg.slot===4 && !last && !progress.worldOpen(w+1))summary.push(t.gate(w+1));
    $('summary').textContent=summary.join(' · ');
    rewards(previous,total);
    targets('result',level);
    show('next',canNext);
    $('next').querySelector('span').textContent=cfg.slot===4?t.nextWorld:t.next;
    $('retry').className=canNext?'secondary':'primary';
    hud();
    screen('result');
    if(count)celebrate();
  }
  function celebrate(){
    if(progress.data.muted||locks.size)return;
    audio.silence(false);audio.unlock();effect('win',0);
  }
  async function again(i) {
    if(page!=='result'||inTransition||locks.size||(!continuous&&!progress.open(i)))return;
    inTransition=true;
    sync();
    try { if(i!==round.level&&!continuous)await platform.interstitial(); }
    finally { inTransition=false; start(i); }
  }
  // Переход меняет только пейзаж. Таймер, шары и комбо идут непрерывно.
  function updateWorld(){
    if(lastWorld!==round.config.world){
      const old=$('fadeSky'),sky=$('sky');
      if(!Art.reduced){
        old.width=sky.width;old.height=sky.height;
        old.getContext('2d').drawImage(sky,0,0);
        show('fadeSky',true);
      }
      lastWorld=round.config.world;
      document.body.classList.toggle('dark',round.config.night);
      scenery.layout(round.scene,retro(),false);
    }
    if(!$('fadeSky').hidden){
      $('fadeSky').style.opacity=Math.max(0,1-round.elapsed/1.35);
      if(round.elapsed>=1.35){show('fadeSky',false);$('fadeSky').width=1;}
    }
  }
  function tick(now) {
    if (!playing) return;
    const before=round.wave;
    let dt=Math.min(.25, Math.max(0,(now-last)/1000));
    last=now;
    // Мелкие шаги сохраняют плавность порывов ветра и ускорения.
    while (dt>0 && !round.ended) {
      const step=Math.min(1/120,dt);
      round.step(step);
      dt-=step;
    }
    if (round.ended) return end();
    if(before!==round.wave){
      progress.rememberRun(round.score);
      effect('wave',0);
      checkpoint();
    }else if(Math.ceil(round.time)!==lastSavedSecond)checkpoint();
    if(round.wave)updateWorld();
    music.update(round,retro(),progress.data.music);
    field.draw(round,retro());
    hud();
    frame=requestAnimationFrame(tick);
  }

  await platform.init();
  t=language(platform.lang);
  field.cascade=t.cascade;
  document.documentElement.lang=t.lang;
  all('[data-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.icon);});
  all('[data-title]').forEach(el=>title(el,t[el.dataset.title]));
  all('[data-text]').forEach(el=>{el.textContent=t[el.dataset.text];});
  title($('field'),t.live);
  progress = new Progress(platform, notifyStorage);
  await progress.init();
  field.skin=progress.skin;
  style();
  selected=progress.initialLevel;
  continuous=platform.preview;
  $('campaign').onclick=()=>{continuous=false;select(selected);};
  $('endless').onclick=()=>{continuous=true;select(selected);};
  function chooseWave(d){
    sampleIndex=(sampleIndex+d+samples.length)%samples.length;
    renderMenu();redraw();
  }
  $('wavePrev').onclick=()=>chooseWave(-1);
  $('waveNext').onclick=()=>chooseWave(1);
  $('prev').onclick=()=>changeWorld(-1);
  $('forward').onclick=()=>changeWorld(1);
  for(let i=0;i<5;i++){
    const button=document.createElement('button');
    button.className='tile'; button.dataset.level=i;
    button.onclick=()=>select(config().world*5+i);
    $('levels').append(button);
  }
  all('[data-theme]').forEach(el=>{ el.onclick=()=>{
    progress.settings({theme:el.dataset.theme});
    style(); renderMenu(); redraw();
  }; });
  $('play').onclick=()=>{
    if (page!=='menu' || locks.size || (!continuous&&!progress.open(selected))) return;
    platform.fullscreen();
    start(selected);
  };
  $('waveHelp').onclick=$('help').onclick=$('target').onclick=help;
  $('music').onclick=()=>{
    progress.settings({music:!progress.data.music});
    muteIcon();audio.music(progress.data.music);
  };
  $('close').onclick=$('ok').onclick=()=>screen('menu');
  $('pause').onclick=pause;
  $('resume').onclick=resume;
  $('leave').onclick=$('back').onclick=home;
  $('retry').onclick=()=>again(selected);
  $('next').onclick=()=>again(selected+1);
  $('mute').onclick=()=>{
    progress.settings({muted:!progress.data.muted});
    muteIcon(); sync();
    if (playing) audio.unlock();
  };
  window.addEventListener('keydown',e=>{
    if ($('park').open)return;
    if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || locks.size) return;
    if (e.code==='KeyP' || e.code==='Escape') {
      if (page==='game') pause();
      else if (page==='pause') resume();
      else if (page==='help') screen('menu');
    } else if (e.code==='KeyM' && !$('tools').hidden) $('mute').click();
  });
  const pad=$('field');
  pad.addEventListener('pointerdown',e=>{
    if(!playing || e.button!==0)return;
    e.preventDefault();
    const rect=pad.getBoundingClientRect();
    const record=round.newBest;
    round.input((e.clientX-rect.left)*round.w/rect.width,(e.clientY-rect.top)*round.h/rect.height);
    if(round.ended)return end();
    if(!record&&round.newBest)progress.rememberRun(round.score);
    hud();checkpoint();
  });
  function resized(){redraw();}
  window.addEventListener('resize',resized);
  document.addEventListener('fullscreenchange',resized);
  ready=true;
  const suspended=Round.restore(progress.load('.round'),i=>progress.open(i),effect);
  if(suspended){
    round=suspended;
    continuous=!!round.wave;
    if(!continuous)selected=round.level;
    $('hint').textContent=continuous?t.details[round.special]||t.penalty:hint(selected);
    showPause();
  }else screen('menu');
  platform.ready();
})();
