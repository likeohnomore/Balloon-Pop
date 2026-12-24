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
      if((name==='wheel'||name==='touchmove')&&e.target.closest?.('.dialog,.choose'))return;
      blockBrowser(e);
    },{passive:false});
  }
  document.addEventListener('keydown', e => {
    if(['backdrop','airVolume','feedbackVolume'].includes(e.target.id))return;
    if (['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','PageUp','PageDown','Home','End'].includes(e.code) ||
        (e.code === 'Space' && e.target.tagName !== 'BUTTON')) e.preventDefault();
  });

  const locks = new Set();
  const audio = new Sound();
  const feedbackKey='balloonPop.feedbackVolume';
  try{
    const v=localStorage.getItem(feedbackKey);
    if(v!==null&&Number.isFinite(+v)&&+v>=0&&+v<=100)audio.feedbackVolume=+v;
  }catch{}
  const music = new BalloonPop.Music(audio);
  const air=new BalloonPop.Atmosphere(audio);
  const airKey='balloonPop.atmosphere';
  try{
    const v=localStorage.getItem(airKey);
    if(v!==null&&Number.isFinite(+v)&&+v>=0&&+v<=100)air.volume=+v;
  }catch{}
  const {Flow}=BalloonPop;
  const samples=[1,5,10,15,20,25,30];
  let continuous=false,sampleIndex=0,lastWorld=-1;
  const initialWave=()=>platform.preview?samples[sampleIndex]:1;
  const scene=()=>round?round.scene:extra==='zen'?calm.world*5:extra==='daily'?modes.challenge(dayNumber()).world*5:continuous?Flow.waveConfig(initialWave()).world*5:selected;
  const platform = new Platform(setBlock);
  const field = new Art.Field($('field'));
  const scenery=new Scenery($('sky'),$('weather'));
  const motion=new BalloonPop.MenuMotion($('fadeSky'),Art.reduced);
  const config=()=>levels[selected];
  const mission=i=>t.missions[levels[i].task][1].replace('{n}',levels[i].goals[0]);
  const hint=i=>t.hints[levels[i].task] || t.features[levels[i].world];
  const worldName=w=>worlds[w][t.lang];
  let progress, t, round, selected = 0, page = 'loading', ready = false, inTransition = false;
  let playing = false, last = 0, lastSavedSecond = 0, frame = 0, lastHud = '';
  const retro = () => progress.data.theme === 'retro';
  const effect = (type, combo, delay, scene) => audio.play(type, combo, retro(), delay, scene);
  const style = () => document.body.classList.toggle('retro',retro());
  let pendingSave=0,trial=null;
  const checkpoint = () => {
    clearTimeout(pendingSave);pendingSave=0;
    if(!trial && !extra && round && !round.ended && (page==='game' || page==='pause')) {
      progress.store(round.snapshot(), '.round');
      lastSavedSecond = Math.ceil(round.time);
    }
  };

  function setBlock(key, on) {
    if (on) locks.add(key); else locks.delete(key);
    if (!ready) return;
    // Never resume an unattended round after switching apps or locking the phone.
    if(on&&trial)stopTrial(true);
    else if(on&&page==='game'&&(key==='hidden'||key==='page'))showPause();
    if (on) { checkpoint(); if(round?.wave)progress.rememberRun(round.score); progress.flush(); }
    sync();
  }
  function sync() {
    const blocked = locks.size > 0;
    const active = page==='game' && !blocked && !inTransition;
    $('app').inert = ['account','ad','sdk'].some(key => locks.has(key)) || inTransition;
    $('menu').classList.toggle('still',blocked);
    if(!active)scenery.busy=false;
    scenery.run(!blocked && (active||page==='menu'));
    $('arena').classList.toggle('live',active);
    const previewing=page==='menu'&&$('soundPanel').open&&!blocked&&!audio.silent;
    audio.silence((!active&&!previewing)||progress.data.muted);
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
    if(playing){
      if(!retro()&&!progress.data.muted)audio.prepare();
      audio.unlock();
    }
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
    $('rewardFx')._layout=null;
    const menu = page==='menu' || page==='help';
    show('decor',menu);
    if(!menu&&$('decor').width>1)$('decor').width=1;
    document.body.classList.toggle('dark',levels[scene()].night);
    lastWorld=levels[scene()].world;
    motion.beforeLayout($('sky'),menu&&!retro()?lastWorld+'-'+progress.data.backdrop:null);
    scenery.drawClusters=null;
    if(menu){
      Art.logo($('brand'),retro());
      scenery.drawClusters=Art.decor($('decor'),retro(),document.querySelector('.choose').getBoundingClientRect(),
        $('brand').getBoundingClientRect());
    }
    landscape(scene(),menu);
    if (round && !menu) {
      field.size(round);
      field.draw(round,retro());
    }
    if (page==='help') all('[data-ball]').forEach(el => Art.sample(el,el.dataset.ball,retro(),retro()?0:field.skin));
  }
  const shop=BalloonPop.Workshop;
  const en=()=>Number(t.lang==='en');
  const album=()=>shop.items(progress,en());
  const sample=new Scenery($('sampleSky'),$('sampleFx'));
  let tab=0,world=0,previewFrame=0;
  function equip(){
    field.skin=progress.choice('material');
    field.effect=progress.choice('effect');
  }
  function landscape(i,menu){
    scenery.layout(i,retro(),menu,shop.stage(progress,levels[i].world),progress.data.backdrop);
  }
  function preview(now){
    const sec=tab===0?(Art.reduced?0:now/1000):Art.reduced?1.18:(now/1000)%1.9;
    Art.preview($('sampleBall'),retro(),field.skin,field.effect,sec,tab===1);
    if(!Art.reduced&&$('studio').open&&tab<2)previewFrame=requestAnimationFrame(preview);
  }
  function display(){
    const lang=en(),count=shop.count(progress);
    const tabs=lang?['Material','Pop','Worlds','Mastery']:['Материал','Хлопок','Миры','Мастерство'];
    $('studioTitle').textContent=(lang?'Workshop':'Мастерская')+' · '+progress.total+' ★';
    $('studioClose').setAttribute('aria-label',t.close);
    $('tabs').innerHTML=tabs.map((name,i)=>'<button data-tab="'+i+'" aria-pressed="'+(i===tab)+'">'+name+'</button>').join('');
    const grid=$('choicesGrid');
    grid.dataset.tab=tab;
    let caption='',html='';
    const card=(id,name,hint,on,enabled)=>'<button data-id="'+id+'" aria-pressed="'+on+'" '+(enabled?'':'disabled')+'><b>'+name+'</b><small>'+hint+'</small></button>';
    if(tab<2){
      const key=tab?'effect':'material';
      const names=(tab?shop.effects:shop.materials)[lang].split(' ');
      caption=platform.preview?(lang?'Playtest · all styles available':'Тест · все стили доступны'):
        (lang?'Achievements: ':'Достижения: ')+count+'/'+album().length;
      html=names.map((name,i)=>{
        const ok=shop.allowed(progress,key,i),on=progress.choice(key)===i;
        const hint=on?(lang?'✓ Equipped':'✓ Выбрано'):ok?(lang?'Select':'Выбрать'):(lang?'Earn ':'Ещё ')+(shop.costs[key][i]-count)+(lang?' badges':' нагр.');
        return card(i,name,hint,on,ok);
      }).join('');
    }else if(tab===2){
      const stars=progress.worldStars(world);
      const landmarks=lang?['Windmill','Sailboat','Airship','Lodge','Big top']:['Мельница','Парусник','Дирижабль','Шале','Шатёр'];
      const options=lang?['Original',world<3?'Birds':'Stars',landmarks[world],'Kites','Twilight','Lights']:
        ['Исходный',world<3?'Птицы':'Звёзды',landmarks[world],'Змеи','Сумерки','Огоньки'];
      caption='<button data-step="-1">◀</button>'+worldName(world)+' · '+stars+'/25 ★<button data-step="1">▶</button>';
      html=card(-1,lang?'Auto':'Авто',options[Math.floor(stars/5)],progress.data.views[world]===-1,true)+
        options.map((name,i)=>card(i,name,i*5+' ★',progress.data.views[world]===i,stars>=i*5)).join('');
    }else{
      caption=(lang?'Achievements: ':'Достижения: ')+count+'/'+album().length;
      html=album().map(a=>'<div class="'+(a.open?'done':'')+'">'+medal(a.id)+'<b>'+(a.open?'✓ ':'')+a.name+'</b><small>'+a.hint+'</small></div>').join('');
    }
    $('caption').innerHTML=caption;
    grid.innerHTML=html;
    if(tab===3&&retro())BalloonPop.Badges.paint(grid);
    $('bench').hidden=tab===3;
    $('sampleBall').hidden=tab===2;
    cancelAnimationFrame(previewFrame);
    sample.run(false);
    if(tab<3){
      sample.layout(world*5,retro(),true,shop.stage(progress,world),progress.data.backdrop);
      sample.run(true);
      if(tab<2)preview(0);
    }
  }
  function openStudio(){
    equip();
    world=levels[scene()].world;
    $('studio').showModal();display();$('studio').scrollTop=0;
    if(!retro())motion.enter($('studio'),0,10);
  }
  $('studioClose').onclick=()=>$('studio').close();
  $('studio').onclose=()=>{sample.run(false);cancelAnimationFrame(previewFrame);redraw();};
  $('studioOpen').onclick=openStudio;
  $('rewards').onclick=()=>{
    if($('rewards').classList.contains('unlocked'))tab=3;
    openStudio();
  };
  $('studio').addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(!button||button.disabled)return;
    const d=button.dataset;
    if('tab' in d)tab=Number(d.tab);
    else if('step' in d)world=(world+Number(d.step)+5)%5;
    else if('id' in d){
      if(tab===2)progress.settings({world,view:Number(d.id)});
      else progress.settings({[tab?'effect':'material']:Number(d.id)});
      equip();
    }else return;
    display();
    if(!retro()&&'tab' in d)motion.enter($('choicesGrid'),0,6);
    const key=Object.keys(d)[0];
    $('studio').querySelector('[data-'+key+'="'+d[key]+'"]')?.focus({preventScroll:true});
  });
  const medal=id=>BalloonPop.Badges.mark(id,retro());
  function rewards(previous,total){
    let offer=null;
    progress.collect(round);
    const old=previous.filter(a=>a.open).length;
    const fresh=album().filter((a,i)=>a.open&&!previous[i].open);
    const prizes=fresh.map(a=>a.name);
    for(const key of ['material','effect']){
      const names=(key==='material'?shop.materials:shop.effects)[en()].split(' ');
      shop.costs[key].forEach((cost,i)=>{if(old<cost&&old+fresh.length>=cost){
        prizes.push(names[i]);offer??={key,id:i,name:names[i]};
      }});
    }
    const apply=$('equipPrize');
    show('equipPrize',!!offer&&!retro()&&!platform.preview);
    if(offer){
      apply.disabled=false;
      apply.textContent=local('Применить','Equip')+' · '+offer.name;
      apply.onclick=()=>{
        progress.settings({[offer.key]:offer.id});equip();
        apply.textContent=local('Выбрано','Equipped')+' · '+offer.name;
        apply.disabled=true;
      };
    }
    const now=progress.worldStars(round.config.world);
    if(Math.floor((now-progress.total+total)/5)<Math.floor(now/5))prizes.push(en()?'New scenery':'Новый пейзаж');
    const button=$('rewards');
    button.classList.toggle('unlocked',!!fresh.length);
    if(fresh.length){
      const label=local('Новый значок','New badge');
      button.innerHTML='<small>'+label+'</small><span class="prizeList">'+fresh.slice(0,1).map(a=>
        '<span>'+medal(a.id)+'<b>'+a.name+'</b></span>').join('')+'</span>';
      if(retro())BalloonPop.Badges.paint(button);
      const detail=document.createElement('span');
      const more=prizes.length-1;
      detail.textContent=(more?local('Ещё ','More rewards · ')+more+' · ':'')+local('Мастерская ›','Workshop ›');
      button.append(detail);
      return true;
    }
    button.textContent=(prizes.length?(en()?'Unlocked: ':'Открыто: ')+prizes.join(' · ')+' › ':'')+(en()?'Workshop':'Мастерская');
  }
  const modes=BalloonPop.Modes;
  let extra='',chosen=null,archivePage=0,dailyClock=0;
  const dayNumber=()=>chosen??modes.today();
  const dayName=d=>modes.format(d,t.lang);
  const local=(ru,eng)=>en()?eng:ru;
  const best=d=>Number(progress.load('.day.'+d))||0;
  let calm={world:0,speed:1,hide:false};
  function renderExtra(){
    const daily=extra==='daily';
    $('daily').textContent=local('Испытание дня','Daily challenge');
    $('daily').setAttribute('aria-pressed',String(daily));
    $('zen').setAttribute('aria-pressed',String(extra==='zen'));
    show('extra',!!extra);
    if(!extra)return;
    const el=$('extra');
    if(daily){
      const d=dayNumber(),q=modes.challenge(d);
      el.innerHTML='<h3>'+dayName(d)+' · 45 '+t.sec+'</h3><h2>'+q[t.lang]+'</h2><p>'+
        (en()?q.description:q.info)+'</p><b>'+local('Цель','Goal')+' '+q.goal+' · '+t.best+' '+best(d)+'</b>'+
        '<div class="actions"><button id="today" class="secondary">'+local('Сегодня','Today')+
        '</button><button id="history" class="secondary">'+local('Архив','Archive')+'</button></div>';
      $('today').onclick=()=>{chosen=null;select(selected);};
      $('history').onclick=openArchive;
    }else{
      el.innerHTML='<h2>Zen</h2><p>'+local('Без бомб, очков и таймера. Лопайте шары в своём ритме.','No bombs, score or timer. Pop at your own pace.')+
        '</p><div id="zenNav"><button id="zenPrev">◀</button><b>'+worldName(calm.world)+'</b><button id="zenNext">▶</button></div>'+
        '<div class="toggle">'+(en()?['Slow','Gentle','Brisk']:['Медленно','Плавно','Бодро']).map((v,i)=>'<button data-speed="'+i+'" aria-pressed="'+(i===calm.speed)+'">'+v+'</button>').join('')+
        '</div><label><input id="quiet" type="checkbox" '+(calm.hide?'checked':'')+'>'+local('Скрыть кнопки · пауза вверху справа','Hide buttons · tap top right to pause')+'</label>';
      $('zenPrev').onclick=()=>changeZen(-1);$('zenNext').onclick=()=>changeZen(1);
      all('[data-speed]').forEach(b=>b.onclick=()=>{calm.speed=Number(b.dataset.speed);saveZen();renderExtra();});
      $('quiet').onchange=()=>{calm.hide=$('quiet').checked;saveZen();};
    }
  }
  function saveZen(){progress.store(calm,'.zen');}
  function changeZen(n){calm.world=(calm.world+n+5)%5;saveZen();select(selected);}
  function openArchive(){
    archivePage=Math.max(0,Math.floor((modes.today()-dayNumber())/7));
    const input=$('pickDay'),iso=d=>new Date(d*86400000).toISOString().slice(0,10);
    $('jump').firstElementChild.textContent=local('Выбрать дату','Pick a date');
    input.min=iso(modes.first);input.max=iso(modes.today());input.value=iso(dayNumber());
    input.onchange=()=>{
      if(input.value&&input.validity.valid){
        chosen=input.valueAsNumber/86400000;
        $('archive').close();select(selected);
      }
    };
    $('archive').showModal();listDays();
    if(!retro())motion.enter($('archive'),0,10);
  }
  function listDays(){
    const now=modes.today(),start=now-archivePage*7;
    $('archiveTitle').textContent=local('Архив испытаний','Challenge archive');
    $('archiveClose').setAttribute('aria-label',t.close);
    $('older').textContent=local('Раньше','Older');$('newer').textContent=local('Позже','Newer');
    $('older').disabled=start-7<modes.first;$('newer').disabled=archivePage===0;
    $('days').innerHTML='';
    for(let d=start;d>=Math.max(modes.first,start-6);d--){
      const q=modes.challenge(d),b=document.createElement('button'),score=best(d);
      b.innerHTML='<span>'+dayName(d)+'<b>'+q[t.lang]+'</b></span><strong>'+(score>=q.goal?'✓ ':'')+score+' / '+q.goal+'</strong>';
      b.onclick=()=>{chosen=d;$('archive').close();select(selected);};
      $('days').append(b);
    }
    $('archive').scrollTop=0;
  }
  function startExtra(){
    dailyClock=0;
    equip();music.reset();lastHud='';
    round=new modes.Session(effect,extra==='zen'?calm:{day:dayNumber()});
    if(round.daily){chosen=round.daily.day;round.recordTarget=best(chosen);}
    $('hint').textContent=round.daily?(en()?round.daily.description:round.daily.info):'';
    screen('game');round.spawn();field.draw(round,retro());audio.unlock();
  }
  function finishDaily(){
    $('retry').querySelector('span').textContent=t.retry;
    const q=round.daily,record=best(q.day),score=round.score;
    if(score>record)progress.store(score,'.day.'+q.day);
    show('equipPrize',false);show('worldRoute',false);
    show('resultStars',false);show('rewards',false);show('next',false);
    $('resultLevel').textContent=dayName(q.day)+' · '+q[t.lang];
    $('resultTitle').textContent=score>=q.goal?local('Испытание пройдено!','Challenge complete!'):local('Попытка завершена','Round over');
    $('resultScore').textContent=score+' / '+q.goal;
    $('summary').textContent=(score>record?t.record:t.best)+' · '+Math.max(score,record);
    $('retry').className='primary';
    targets('result',0);screen('result');if(score>=q.goal)celebrate({daily:true});
  }
  let resultTimer;
  function screen(next) {
    clearTimeout(resultTimer);
    $('resultCard').inert=next==='result';
    if(next==='result')resultTimer=setTimeout(()=>{$('resultCard').inert=false;},260);
    const previous=page;
    page = next;
    show('rewardFx',false);
    show('loading',false);
    const menu=page==='menu' || page==='help', dialog=page!=='menu' && page!=='game';
    show('menu',menu); show('arena',!menu); show('overlay',dialog);
    $('menu').inert = !menu || dialog;
    $('arena').inert = dialog;
    for (const id of ['help','pause','result']) show(id+'Card',page===id);
    const zen=!!round?.zen;
    $('arena').classList.toggle('testing',!!trial);
    show('quest',!!round?.campaign);
    show('accuracy',!!round?.campaign&&round.ratingRules&&!trial);
    $('arena').classList.toggle('onMission',!!round?.campaign);
    show('hud',!zen);show('notices',!zen);
    show('tools',page!=='help'&&page!=='result'&&!(zen&&calm.hide&&page==='game'));
    if(zen)show('hint',false);
    show('studioOpen',page==='menu');
    show('music',page==='menu'||page==='pause');
    show('help',page==='menu'&&!extra); show('pause',page==='game');
    if (page==='menu') renderMenu();
    if (page==='game' || page==='pause') hud();
    muteIcon();
    redraw();
    sync();
    if(!retro()&&previous!==next){
      if(next==='game'){
        if(!zen)motion.enter($('hud'),0,0,160);
      }else if(dialog){
        motion.enter($('overlay'),0,0,170);
        motion.enter($(next+'Card'),0,12,250);
      }else{
        motion.enter($('menu'),0,0,220);
      }
    }
  }
  function renderMenu(){
    $('studioOpen').textContent=en()?'Workshop':'Мастерская';
    renderExtra();
    show('help',!extra&&page==='menu');
    $('campaign').setAttribute('aria-pressed',String(!continuous&&!extra));
    $('endless').setAttribute('aria-pressed',String(continuous));
    show('tour',!continuous&&!extra); show('marathon',continuous);
    $('highScore').textContent=progress.data.bestRun;
    show('testWave',platform.preview&&continuous);
    const sample=initialWave(), event=Flow.waveConfig(sample).event;
    $('wavePick').textContent=t.preview+' · '+t.wave+' '+sample+(event?' · '+t.events[event]:'');
    const {theme}=progress.data;
    const map=!retro()&&!continuous&&!extra;
    show('journey',map);
    $('menu').classList.toggle('map',map);
    if(map && $('levels').parentElement!==$('journey'))$('journey').append($('levels'));
    if(!map && $('levels').parentElement!==$('tour'))$('target').before($('levels'));
    showBackdrop();
    const cfg=config(),w=cfg.world;
    const starCount=progress.worldStars(w), allowed=progress.open(selected);
    const diamonds=progress.data.trials.filter(c=>c.done).length;
    $('worldNum').textContent=(platform.preview?t.preview+' · ':'')+t.world+' '+(w+1)+' / 5'+
      (retro()?'':'　◆ '+diamonds+'/25');
    $('worldName').textContent=worldName(w);
    $('total').textContent=starCount+' / 25';
    $('fill').style.width=starCount*4+'%';
    document.querySelector('.progressTrack i').hidden=w===worlds.length-1;
    $('access').textContent=w===4?t.star+' '+progress.total+' / 125':starCount>=gate?t.unlocked:t.unlock;
    title($('total').parentElement,t.star+' '+starCount+'/25');
    all('.tile').forEach((el,k)=>{
      const i=w*5+k, locked=!progress.open(i), count=progress.count(i);
      el.dataset.level=i;
      const done=progress.data.trials[i].done;
      el.classList.toggle('available',count===5&&!done);
      el.classList.toggle('mastered',done);
      el.classList.toggle('cleared',count>0);
      el.setAttribute('aria-pressed',String(i===selected));
      el.classList.toggle('locked',locked);
      el.innerHTML='<b>'+(k+1)+'</b>'+(locked?icon('lock'):'')+'<span class="rating">'+rating(count)+'</span>';
      title(el,t.level+' '+levels[i].id+' · '+mission(i)+' · '+t.star+' '+count+'/5'+
        (done?local(' · Бонус выполнен',' · Bonus complete'):count===5?local(' · Задание открыто',' · Challenge unlocked'):''));
    });
    all('[data-theme]').forEach(el => el.setAttribute('aria-pressed',String(theme===el.dataset.theme)));
    const unlocked=progress.count(selected)===5;
    $('objective').textContent=unlocked?diamondLabel(selected,progress.data.trials[selected].done):mission(selected);
    $('length').textContent=cfg.duration+' '+t.sec;
    if(extra){
      $('play').disabled=false;
      $('play').innerHTML=icon('play')+'<span>'+t.play+'</span>';
      title($('play'),t.play+' · '+$(extra).textContent);return;
    }
    const action=!continuous&&allowed&&unlocked&&!progress.data.trials[selected].done?
      local('К заданию ◆','Play for ◆'):continuous||allowed?t.play:progress.worldOpen(w)?t.openAfter(levels[selected-1].id):t.gate(w);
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
    if(!retro()){
      motion.enter($('worldName'),step*10);
      motion.enter($('journey'),step*14,0,260);
    }
  }
  function targets(id,i){
    const element=$(id+'Card').querySelector('.targets');
    element.hidden=!!round?.zen;
    if(round?.daily&&id==='pause'){
      element.textContent=t.best+' · '+best(round.daily.day);return;
    }
    if(continuous||id==='result'){
      const g=round;
      const boxes=ids=>'<div class="runStats">'+ids.map(([key,value])=>'<span>'+key+'<b>'+value+'</b></span>').join('')+'</div>';
      const stats=id==='help'?null:g.precision?
        [[t.score,g.score],[t.comboBest,g.counters.chain],[local('Промахи','Misses'),g.emptyHits+g.bombHits]]:
        [continuous?[t.wave,g.wave]:[t.totalPops,g.counters.pops],
          g.manual?[t.score,g.score]:[t.comboBest,g.counters.chain],[t.bestBurst,g.bestBurst]];
      element.innerHTML=id==='help'?'<div class="eventList">'+
        Flow.events.map((key,n)=>'<span><b>'+(n+1)*5+'</b> '+t.events[key]+'</span>').join('')+'</div>':
        boxes(stats)+
        (g?.campaign&&g.ratingRules?'<small class="resultAccuracy">'+
          local('Промахи','Misses')+' '+g.emptyHits+' · '+local('Черепа','Skulls')+' '+g.bombHits+' · '+
          local('Улетело целей','Targets lost')+' '+g.lostTargets+'</small>':'')+
        (!continuous&&!extra&&g.earned<5&&g.lives?
          '<progress max="'+g.config.goals[g.earned]+'" value="'+g.value+'"></progress>':'');
      return;
    }
    const levelBest=progress.records[i];
    const legacy=id==='pause'&&!round.missionRules;
    const goal=legacy?(levels[i].task==='gold'?t.gold:t.comboBest)+' · '+levels[i].goals[0]:mission(i);
    const old=id==='pause'&&!round.ratingRules;
    const bonus=legacy?'':old?'<br><small>'+local('Прежние правила','Previous rules')+'</small>':
      '<div class="ratingHelp">'+ratingHelp(i)+'</div><small class="diamondHelp">'+
      (progress.count(i)<5?local('◆ Откроется после завершения уровня на 5 ★','◆ Finish with 5 ★ to unlock'):
        diamondLabel(i,progress.data.trials[i].done)+local(' · Доживите до конца',' · Survive to the end'))+'</small>';
    element.innerHTML='<h3>'+goal+'</h3><div class="goals">'+
      levels[i].goals.map((goal,j)=>'<div><span>'+icon('star',progress.count(i)>j?'':'off')+'×'+(j+1)+'</span><b>'+goal+'</b></div>').join('')+'</div>'+
      '<small>'+t.best+' · '+(legacy?levelBest:progress.best(i))+'</small>'+bonus;
  }
  function help(){
    $('method').textContent=continuous?t.runIntro:t.tapHelp;
    const task=config().task,starsOnly=!continuous&&task==='gold';
    if(!continuous&&t.hints[task])$('method').textContent=hint(selected);
    $('feature').textContent=continuous?t.runHelp:starsOnly?
      local('Пропускайте обычные шары. Улетевшая звезда обрывает серию.','Skip regular balloons. An escaping star breaks your streak.'):
      task==='chain'?local('Промах или череп обрывает серию. Каскад даёт очки за все шары.','Misses and skulls break your streak. Cascades score for every pop.'):t.streak;
    $('tip').textContent=continuous?t.runTip:t.tip;
    const labels={normal:'+10',gold:'+50',ice:'+20 · '+t.effects.ice,
      frozen:'+25 · '+t.effects.frozen,neon:'+30',bomb:t.minus,
      bolt:'+50 · '+t.effects.bolt,heart:'+20 · '+t.effects.heart,vortex:'+20 · '+t.effects.vortex,rocket:'+30 · '+t.effects.rocket,rainbow:'+30 · '+t.effects.rainbow,pulse:'+30 · '+t.effects.pulse};
    if(starsOnly)labels.normal=local('Пропускайте','Skip');
    $('types').innerHTML=Object.entries(labels).filter(([type])=>!starsOnly||['gold','bomb','normal'].includes(type)).map(([type,label])=>
      '<div><canvas aria-hidden="true" data-ball="'+type+'"></canvas><b>'+t[type]+
      '</b><small>'+label+'</small></div>').join('');
    targets('help',selected);
    screen('help');
  }

  function extraLabel(kind){
    if(kind==='clean')return local('Попаданий подряд','Consecutive taps');
    if(kind==='pops')return local('Лопнуть шаров','Balloons popped');
    return local('Набрать очков','Points');
  }
  function diamondLabel(i,done=false){
    const [kind,goal]=levels[i].extra;
    return (done?'◆ ✓ ':'◆ ')+extraLabel(kind)+' · '+goal;
  }
  function targetRule(i){
    const required=levels[i].required;
    if(!required.length)return local('Шары можно пропускать','Skipping is allowed');
    const names={normal:['обычные шары','regular balloons'],gold:['шары со звездой','star balloons'],
      ice:['ледяные шары','ice balloons'],neon:['неоновые шары','neon balloons'],frozen:['шары в броне','armored balloons'],
      bonus:['золотые и ледяные шары','gold and ice balloons']};
    return local('Ловите все ','Catch all ')+names[required.length>1?'bonus':required[0]][en()];
  }
  function ratingHelp(i){
    const need=levels[i].task==='gold'?1:3;
    return local('4 ★ до 3 ошибок · 5 ★ без ошибок','4 ★ up to 3 errors · 5 ★ no errors')+'<br>'+
      local('Ошибки — промах, череп или упущенная цель. ','Errors include misses, skulls and escaped targets. ')+targetRule(i)+
      '.<br>'+local('Для 4–5 ★ доживите до конца. За последние 9 с нужно ','For 4–5 ★ survive to the end. In the last 9 s make ')+
      (need===1?local('1 попадание.','1 hit.'):local('3 попадания.','3 hits.'));
  }
  function accuracy(g){
    const cap=g.starLimit;
    $('errors').textContent=local('Ошибки','Errors')+' · '+g.mistakes+'　'+local('Макс. ','Max ')+cap+' ★';
    $('errors').classList.toggle('warn',g.mistakes>0);
    $('closing').textContent=g.time>9?local('Финиш · ','Finish · ')+g.closingNeed+local(' за 9 с',' in 9 s'):
      local('Финиш · ','Finish · ')+Math.min(g.closingHits,g.closingNeed)+' / '+g.closingNeed+(g.closingHits>=g.closingNeed?' ✓':'');
  }
  function showMission(g){
    const c=g.challenge,bar=$('questBar'),task=g.config.task;
    const final=task==='survive';
    let line;
    const reached=c&&c.best>=c.goal;
    show('questBar',!!c&&!reached);
    $('quest').classList.toggle('bonus',!!c);
    if(c){
      line=reached?'◆ ✓ '+extraLabel(c.kind)+' · '+c.best:
        '◆ '+extraLabel(c.kind)+' · '+c.now+' / '+c.goal;
      if(reached&&g.ratingRules)line=local('◆ Цель взята · доживите до конца','◆ Goal met · survive to the end');
      else if(final&&!g.ratingRules)line+=local(' · Выживите',' · Survive');
      bar.max=c.goal;bar.value=c.now;bar.setAttribute('aria-label',extraLabel(c.kind));
    }else if(!g.missionRules)line=local('Сохранённая игра · прежние правила','Saved round · previous rules');
    else if(g.ratingRules&&g.earned===5)line=g.mistakes>3?local('Порог взят · тренируйте точность','Target met · focus on accuracy'):
      local('Порог взят · звёзды на финише','Target met · stars at the finish');
    else if(final)line=local('Доживите до конца, чтобы сохранить ★','Survive to keep your stars');
    else if(g.manual)line=local('Сейчас ','Now ')+g.combo+local(' · Промах обрывает серию',' · Miss and start over');
    else if(g.precision)line=local('Ловите только ★ · пропускайте остальные','Only tap ★ · skip the rest');
    else if(task==='frozen')line=local('Два нажатия или один взрыв','Two taps or one blast');
    else line=g.ratingRules?targetRule(g.level):local('До ','To ')+(g.earned+1)+' ★ · '+(g.config.goals[g.earned]-g.value);
    $('questText').textContent=line;
  }

  function hud(){
    if(round.zen)return;
    const {score,combo,lives,time,slow,wind,value,rating:earned,config:cfg}=round;
    const sec=Math.ceil(time), nextGoal=cfg.goals?.[round.earned];
    const g=round, wave=g.wave;
    if(trial){
      const label=trial.size+'.'+g.counters.pops;
      if(lastHud===label)return;
      lastHud=label;
      $('rewardFx')._layout=null;
      $('number').textContent='Rev 12.03';
      $('mission').textContent=local('Тест','Test')+' · '+trial.size;
      $('questText').textContent=local('Молния · ','Lightning · ')+g.counters.pops+' / '+trial.size;
      $('points').textContent='';$('timer').textContent='';
      return;
    }
    const elapsed=g.elapsed;
    const close=g.recordTarget-score;
    const event=wave?g.special:'';
    const announce=wave&&elapsed<1.6?(event?t.events[event]:t.wave+' '+wave+' · '+worldName(cfg.world)):'';
    const teach=g.clock<9&&g.balls.some(b=>b.type==='vortex'&&b.y<680);
    const age=g.clock-g.stageAt;
    const milestone=g.stage>=3&&age>=0&&age<1?t.stages[g.stage]+' · '+Round.thresholds[g.stage-1]:'';
    const banner=teach?t.pullTip:wave&&g.clock-g.recordAt<2?t.record:
      announce||(g.finale&&sec===9?t.finale:milestone);
    BalloonPop.Combo.badge($('combo'),g,t);
    const near=wave&&g.recordTarget&&close===0?t.equal:
      wave&&close>0&&close<=500?t.near+' · '+close:'';
    const eventLabel=event?t.events[event]+' · '+Math.ceil(Flow.bonusTime-elapsed)+' '+t.sec:'';
    const notice=g.clock-g.lifeAt<1.25?t.minus:
      eventLabel&&near?(Math.floor(elapsed/2)%2?eventLabel:near):eventLabel||near;
    const intro=elapsed<(g.campaign?2.8:1.5) && score===0 && (!wave||wave===initialWave());
    const key=[wave,value,score,combo,lives,sec,Math.ceil(slow),wind,g.misses,notice,banner,intro,g.challenge?.now,g.mastered,g.mistakes,g.closingHits,earned].join('.');
    if(key===lastHud)return;
    lastHud=key;
    $('rewardFx')._layout=null;
    $('arena').classList.toggle('runningWaves',!!wave);
    if(g.daily){
      $('number').textContent=g.daily[t.lang];
      $('mission').textContent=score+' / '+g.daily.goal;
      $('points').textContent='';
      $('earned').textContent=score>=g.daily.goal?'✓':'';
      $('earned').classList.remove('danger');
      title($('earned'),t.best+' '+g.recordTarget);
    }else if(wave){
      $('number').textContent=t.wave+' '+wave;
      $('mission').textContent=t.score+' '+score;
      $('points').textContent='';
      $('earned').textContent=t.escaped+' '+g.misses+'/5';
      $('earned').classList.toggle('danger',g.misses===4);
      title($('earned'),t.penalty);
    }else{
    $('earned').classList.remove('danger');
    $('number').textContent=cfg.id;
    showMission(g);
    if(g.ratingRules)accuracy(g);
    const label=!g.missionRules&&cfg.task==='gold'?t.gold:g.manual?local('Лучшая серия','Best streak'):t.missions[cfg.task][0];
    $('mission').textContent=label+' '+value+(nextGoal?' / '+nextGoal:'');
    $('points').textContent=cfg.task==='score'||cfg.task==='survive'?'':t.score+' '+score;
    if($('earned')._count!==earned||!$('earned').childElementCount){
      $('earned').innerHTML=rating(earned);$('earned')._count=earned;
    }
    title($('earned'),t.star+' '+earned+'/5');
    }
    if($('hearts')._lives!==lives){
      $('hearts')._lives=lives;
      $('hearts').innerHTML=Array.from({length:Math.max(3,lives)},(_,n)=>icon('heart',n<lives?'':'off')).join('');
    }
    title($('hearts'),t.lives+' '+lives);
    $('arena').classList.toggle('fever',round.fever);
    $('arena').classList.toggle('finale',round.finale);
    show('rush',!!banner);
    $('rush').textContent=banner;
    $('rush').classList.toggle('comboStage',!!milestone&&banner===milestone);
    $('rush').classList.toggle('record',g.newBest&&g.clock-g.recordAt<2);
    show('notice',!!notice&&!banner&&!intro);
    show('sceneName',!!wave&&!slow&&$('notice').hidden);
    $('sceneName').classList.toggle('intro',intro);
    $('sceneName').textContent=wave?(intro?$('hint').textContent:worldName(cfg.world)):'';
    $('notice').textContent=notice;
    $('notice').classList.toggle('warning',g.clock-g.lifeAt<1.25);
    $('gust').textContent=wind?(wind>0?'→→':'←←'):'';
    $('timer').textContent=sec+' '+t.sec;
    $('time').classList.toggle('urgent',round.finale);
    $('meter').firstElementChild.style.transform='scaleX('+sec/cfg.duration+')';
    show('slow',slow>0);
    if(slow>0)$('slow').textContent=t.slow+' · '+Math.ceil(slow)+' '+t.sec;
    show('hint',intro&&!wave);
  }

  function start(i) {
    if(!continuous&&!progress.open(i))return home();
    selected=i;
    equip();
    const wave=initialWave();
    round=continuous?Round.endless(effect,progress.data.bestRun,Math.random,wave):new Round(i,effect);
    if(!continuous&&!trial)round.startChallenge(progress.count(i));
    $('hint').textContent=continuous?t.details[round.special]||t.penalty:hint(i);
    lastHud='';
    music.reset();
    screen('game');
    if(trial)trial.load(round,performance.now());
    else round.spawn();
    field.draw(round,retro());
    audio.unlock();
    checkpoint();
  }
  function showPause(){
    const cfg=round.config;
    $('pausedLevel').textContent=worldName(cfg.world)+' · '+(continuous?t.wave+' '+round.wave:cfg.id);
    $('pauseTip').textContent=continuous?(t.details[round.special]||t.penalty)+' '+t.best+' · '+
      Math.max(progress.data.bestRun,round.score):round.missionRules?hint(selected):t.tapHelp;
    if(extra){
      $('pausedLevel').textContent=round.zen?'Zen':round.daily[t.lang];
      $('pauseTip').textContent=round.zen?worldName(cfg.world):dayName(round.daily.day)+' · '+round.score+' / '+round.daily.goal;
    }
    targets('pause',selected);
    screen('pause');
  }
  function pause() {
    if(page!=='game')return;
    if(trial)return stopTrial(true);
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
    if(round.daily)return finishDaily();
    $('retry').querySelector('span').textContent=t.retry;
    show('worldRoute',false);show('rewards',true);
    const {level,lives,value,rating:count,config:cfg}=round;
    const previous=album(),total=progress.total;
    show('resultStars',!continuous);
    if(continuous){
      const won=round.score>round.recordTarget;
      progress.rememberRun(round.score);
      progress.store(null,'.round');
      $('resultLevel').textContent=t.run+' · '+worldName(cfg.world);
      $('resultTitle').textContent=won?(round.recordTarget?t.record:t.firstRecord):t.endRun;
      $('resultScore').textContent=t.score+' '+round.score;
      $('summary').textContent=t.personal+' · '+progress.data.bestRun+' · '+(round.lastLoss==='escape'?t.penalty:local('Попали в череп','Hit a skull'));
      const badge=rewards(previous,total);
      targets('result',0);
      show('next',false);
      $('retry').className='primary';
      hud();screen('result');
      celebrate({badge,record:won});
      return;
    }
    const w=cfg.world,wasOpen=progress.worldOpen(w+1);
    const unlocked=progress.count(level)===5,hadDiamond=progress.data.trials[level].done;
    const record=progress.finish(level,value,round.mastered,round.missionRules,count,!round.ratingRules);
    const newWorld=!wasOpen&&progress.worldOpen(w+1);
    const last=level===levels.length-1, allClear=levels.every((_,i)=>progress.count(i)>0);
    const canNext=count>0 && !last && progress.open(level+1);
    $('resultLevel').textContent=worldName(w)+' · '+cfg.id;
    $('resultTitle').textContent=!count?(lives?t.out:t.lost):allClear&&last?t.finish:
      newWorld?t.unlocked:count===5?t.perfect:t.won;
    $('resultStars').innerHTML=rating(count);
    title($('resultStars'),t.star+' '+count+'/5');
    const final=cfg.task==='survive';
    const metric=round.precision?local('Шары со звездой','Star balloons'):round.manual?t.comboBest:
      cfg.task==='gold'?t.gold:t.missions[cfg.task][0];
    $('resultScore').textContent=final?t.score+' '+round.score:metric+' · '+value;
    const summary=[record?t.record:t.best+' '+(round.missionRules?progress.best(level):progress.records[level])];
    const c=round.challenge;
    if(round.mastered)summary.push(hadDiamond?local('◆ Задание выполнено','◆ Challenge complete'):local('◆ Ромб получен','◆ Diamond earned'));
    else if(c)summary.push('◆ '+extraLabel(c.kind)+' · '+c.best+' / '+c.goal);
    else if(!unlocked&&count===5)summary.push(local('Открыто задание ◆','Challenge unlocked ◆')+' · '+extraLabel(cfg.extra[0])+' · '+cfg.extra[1]);
    if(final&&!lives)summary.push(local('Жизни закончились. ','No lives left. ')+t.keep);
    else if(!lives&&round.ratingRules)summary.push(t.lost);
    else if(round.ratingRules&&round.earned>=4&&round.mistakes>3)summary.push(local('Для 4 ★ допустимы 3 ошибки','Up to 3 errors for 4 ★'));
    else if(round.ratingRules&&round.earned>=4&&round.closingHits<round.closingNeed)
      summary.push(local('Финиш за 9 с · ','Last 9 s · ')+round.closingHits+' / '+round.closingNeed);
    else if(round.earned<5)summary.push((count?t.more:t.need)+' '+(cfg.goals[round.earned]-value));
    else if(count<5)summary.push(local('Для 5 ★ нужен раунд без ошибок','Play without errors for 5 ★'));
    if(cfg.slot===4 && !last && !progress.worldOpen(w+1))summary.push(t.gate(w+1));
    $('summary').textContent=summary.join(' · ');
    const badge=rewards(previous,total);
    targets('result',level);
    show('next',canNext);
    if(canNext)$('next').querySelector('span').textContent=(cfg.slot===4?t.nextWorld:t.level)+' '+levels[level+1].id;
    if(newWorld&&cfg.slot!==4){
      $('worldRoute').textContent=t.nextWorld+' · '+worldName(w+1);
      show('worldRoute',true);
    }
    $('retry').className=canNext?'secondary':'primary';
    $('retry').querySelector('span').textContent=progress.count(level)===5&&!hadDiamond&&!round.mastered?
      local('К заданию ◆','Play for ◆'):t.retry;
    hud();
    screen('result');
    celebrate({world:newWorld,badge,stars:count});
  }
  let idleFeedback;
  function playFeedback(kind,count){
    if(!kind||!audio.feedbackVolume||progress.data.muted||locks.size||inTransition||document.hidden)return;
    if(audio.silent)audio.tapUntil=audio.prizeUntil=0;
    audio.silence(false);audio.unlock();
    const sounded=audio.feedback(kind,retro(),count);
    if(!sounded&&idleFeedback)return;
    clearTimeout(idleFeedback);
    idleFeedback=setTimeout(()=>{
      idleFeedback=null;
      if(!playing&&!$('soundPanel').open)audio.silence(true);
    },kind==='tap'?180:810);
  }
  function celebrate(result){
    playFeedback(Sound.reward(result),result.stars);
  }
  document.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button||button.disabled||playing||button.closest('#soundPanel')||
       button.matches('#mute,#music,#pause,#soundOpen,[aria-disabled=true],.locked'))return;
    playFeedback('tap');
  });
  async function again(i) {
    if(page!=='result'||inTransition||locks.size||(!continuous&&!progress.open(i)))return;
    inTransition=true;
    sync();
    try { if(i!==round.level&&!continuous&&round.config.world>0)await platform.interstitial(); }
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
      landscape(round.scene,false);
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
    if(round.daily){
      dailyClock+=dt;
      while(dailyClock>=1/120&&!round.ended){round.step(1/120);dailyClock-=1/120;}
      dt=0;
    }
    while (dt>0 && !round.ended) {
      const step=Math.min(1/120,dt);
      round.step(step);
      dt-=step;
    }
    if(trial&&trial.tick(round,performance.now()))return stopTrial(false);
    if (round.ended) return end();
    if(before!==round.wave){
      progress.rememberRun(round.score);
      effect('wave',0);
      checkpoint();
    }else if(!extra&&!trial&&Math.ceil(round.time)!==lastSavedSecond)checkpoint();
    if(round.wave)updateWorld();
    music.update(round,retro(),progress.data.music);
    air.update(round.config.world,progress.data.music,retro());
    scenery.busy=round.bursts.length>=12||round.waves.length>=12;
    field.draw(round,retro());
    hud();
    if(!round.zen)BalloonPop.Special.rewards($('rewardFx'),pad,round,retro(),
      $('hearts').children[round.lives-1]||$('hearts'),$('points').textContent?$('points'):$('mission'));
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
  audio.sounds=progress.data.sounds;
  equip();
  style();
  const requested=platform.preview&&new URLSearchParams(location.search).get('level');
  const testLevel=levels.findIndex(l=>l.id===requested);
  selected=testLevel<0?progress.initialLevel:testLevel;
  let lastDay=modes.today();
  setInterval(()=>{
    const today=modes.today();
    if(today===lastDay)return;
    lastDay=today;
    if(page==='menu'&&extra==='daily'&&chosen===null)select(selected);
    if($('archive').open)listDays();
  },30000);
  const savedZen=progress.load('.zen');
  if(savedZen&&[0,1,2,3,4].includes(savedZen.world)&&[0,1,2].includes(savedZen.speed))calm=savedZen;
  for(const id of ['campaign','endless','daily','zen'])$(id).onclick=()=>{
    extra=['daily','zen'].includes(id)?id:'';
    if(extra==='daily')chosen=null;
    continuous=id==='endless';select(selected);
    if(!retro())motion.enter($(extra?'extra':continuous?'marathon':'tour'),0,7);
  };
  $('archiveClose').onclick=()=>$('archive').close();
  $('older').onclick=()=>{archivePage++;listDays();};
  $('newer').onclick=()=>{archivePage--;listDays();};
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
    button.onclick=()=>{
      select(config().world*5+i);
      if(!retro())motion.enter($('objective'),0,4,160);
    };
    $('levels').append(button);
  }
  const trackKey='balloonPop.musicTrack';
  try{music.select(localStorage.getItem(trackKey));}catch{}
  let previewTimer,previewFeedback=false;
  function stopPreview(){
    previewFeedback=false;
    clearInterval(previewTimer);
    all("#airScenes [aria-pressed]").forEach(b=>b.setAttribute("aria-pressed","false"));
    audio.stopVoices();
  }
  function trackNames(){
    return local(['Воздушный вальс','Сати · Гимнопедия № 1','Бах · Прелюдия до мажор','Таррега · Гитара','Летний сад · Оркестр','Вперемешку'],
      ['Air Waltz','Satie · Gymnopédie No. 1','Bach · Prelude in C','Tárrega · Guitar','Summer Garden · Orchestra','Shuffle']);
  }
  function airControls(){
    $('airTitle').textContent=local('Атмосфера локаций','Location ambience');
    $('airVolume').value=air.volume;
    $('airValue').textContent=air.volume+'%';
    $('airScenes').innerHTML=worlds.map((w,i)=>'<button data-air="'+i+'" aria-pressed="false">'+w[t.lang]+'</button>').join('')+
      '<button data-air="stop">'+local('Стоп','Stop')+'</button>';
  }
  $('airVolume').oninput=e=>{
    air.volume=Number(e.target.value);
    $('airValue').textContent=air.volume+'%';
    try{localStorage.setItem(airKey,air.volume);}catch{}
  };
  $('feedbackVolume').oninput=e=>{
    audio.feedbackVolume=Number(e.target.value);
    $('feedbackValue').textContent=audio.feedbackVolume+'%';
    if(!audio.feedbackVolume&&previewFeedback)stopPreview();
    try{localStorage.setItem(feedbackKey,audio.feedbackVolume);}catch{}
  };
  function soundSettings(){
    $('feedbackTitle').textContent=local('Интерфейс и награды','Interface & rewards');
    $('feedbackVolume').value=audio.feedbackVolume;
    $('feedbackValue').textContent=audio.feedbackVolume+'%';
    const labels=local(['Кнопка','Звёзды','Значок','Новый мир','Испытание','Рекорд'],
      ['Button','Stars','Badge','New world','Challenge','Record']);
    $('feedbackChoices').innerHTML=['tap','stars','badge','world','daily','best'].map((kind,i)=>
      '<button data-feedback="'+kind+'">'+labels[i]+'</button>').join('');
    airControls();
    $('trackTitle').textContent=local('Музыка · Modern','Music · Modern');
    const titles=trackNames();
    $('tracks').innerHTML=BalloonPop.Music.tracks.map((id,i)=>'<button data-track="'+id+'" aria-pressed="'+(music.mode===id)+'">'+titles[i]+'</button>').join('');

    const names=local(['Натуральный','Сочный','Музыкальный'],['Natural','Juicy','Musical']);
    const scenes=local(['Один хлопок','Быстрая серия','Цепная реакция'],['Single pop','Quick streak','Chain reaction']);
    $('soundHeading').textContent=local('Музыка и звуки','Music & sounds');
    $('soundHint').textContent=progress.data.muted?local('Звук выключен. Выбор сохраняется без прослушивания.','Muted. Choices are saved silently.'):
      local('Нажмите на вариант, чтобы послушать и выбрать его.','Tap a style to preview and select it.');
    $('soundChoices').innerHTML=scenes.map((name,i)=>'<fieldset><legend>'+name+'</legend><div>'+
      names.map((label,j)=>'<button data-row="'+i+'" data-style="'+j+'" aria-pressed="'+(audio.sounds[i]===j)+'"><b>'+'ABC'[j]+'</b>'+label+'</button>').join('')+'</div></fieldset>').join('');
    $('specialHeading').textContent=local('Послушать особые шары','Preview special balloons');
    $('specialSounds').innerHTML=['bolt','bomb','ice','heart','vortex','pulse','rocket','rainbow','gold','neon','frozen'].map(type=>
      '<button data-test="'+type+'" '+(progress.data.muted?'disabled':'')+'><canvas aria-hidden="true"></canvas>'+t[type]+'</button>').join('');
    $('soundPanel').showModal();
    all('#specialSounds button').forEach(b=>Art.sample(b.firstChild,b.dataset.test,false,retro()?0:field.skin));
    motion.enter($('soundPanel'),0,8);
  }
  $('soundOpen').onclick=soundSettings;
  $('soundClose').onclick=()=>{$('soundPanel').close();sync();};
  $('soundPanel').onclose=()=>{stopPreview();if(page==='menu')sync();};
  $('soundPanel').addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(!button||button.disabled||button.id==='soundClose')return;
    stopPreview();
    if(button.dataset.feedback){
      previewFeedback=true;
      audio.tapUntil=audio.prizeUntil=0;
      playFeedback(button.dataset.feedback,5);
      return;
    }
    const scene=button.dataset.air;
    if(scene!==undefined){
      if(scene==='stop'||progress.data.muted||locks.size)return;
      button.setAttribute('aria-pressed','true');
      audio.silence(false);audio.unlock();
      previewTimer=setInterval(()=>{
        if(audio.silent||!$('soundPanel').open){stopPreview();return;}
        air.update(Number(scene),false);
      },50);
      return;
    }
    const {row,style,test,track}=button.dataset;
    if(track){
      if(track==='shuffle'&&music.mode===track)music.advance();
      else music.select(track);
      $('trackTitle').textContent=local('Музыка · Modern','Music · Modern');
      try{localStorage.setItem(trackKey,track);}catch{}
      all('#tracks button').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
      $('tracks').lastElementChild.textContent=track==='shuffle'?local('Следующая ↻','Next ↻'):trackNames().at(-1);
      if(progress.data.muted||locks.size)return;
      if(!progress.data.music){$('soundHint').textContent=local('Выбор сохранён. Включите музыку кнопкой с нотой.','Saved. Enable music with the note button.');return;}
      audio.silence(false);audio.unlock();
      previewTimer=setInterval(()=>{
        if(audio.silent||!$('soundPanel').open){stopPreview();return;}
        const label=track==='shuffle'?local('Играет · ','Playing · ')+trackNames()[BalloonPop.Music.tracks.indexOf(music.track)]:local('Музыка · Modern','Music · Modern');
        if($('trackTitle').textContent!==label)$('trackTitle').textContent=label;
        music.update({config:{world:1},stage:1},false,true);
      },40);
      return;
    }
    if(row!==undefined){
      const sounds=audio.sounds.slice();
      sounds[row]=Number(style);
      progress.settings({sounds});
      audio.sounds=progress.data.sounds;
      for(const b of button.parentElement.children)b.setAttribute('aria-pressed',String(b===button));
    }
    if(progress.data.muted||locks.size)return;
    audio.silence(false);audio.unlock();
    if(test)audio.play(test==='frozen'?'crack':test,1,false);
    else BalloonPop.Synth.scores[row].forEach((time,i)=>audio.play('normal',i+1,false,time,Number(row)));
  });
  function showBackdrop(){
    $('soundOpen').textContent=local('Звуки','Sounds');
    const i=progress.data.backdrop;
    const name=local(['Игрушечный мир','Бумажный театр','Свет и воздух'],['Toy world','Paper theatre','Light and air'])[i];
    $('backdropName').textContent=name;
    $('backdrop').value=i;
    $('backdrop').setAttribute('aria-label',local('Стиль фона','Background style'));
    $('backdrop').setAttribute('aria-valuetext',name);
  }
  $('backdrop').oninput=e=>{
    progress.settings({backdrop:Number(e.target.value)});
    showBackdrop();
    redraw();
  };
  all('[data-theme]').forEach(el=>{ el.onclick=()=>{
    progress.settings({theme:el.dataset.theme});
    if(!retro()&&!progress.data.muted)audio.prepare();
    style(); renderMenu(); redraw();
  }; });
  $('play').onclick=()=>{
    if (page!=='menu' || locks.size || (!extra&&!continuous&&!progress.open(selected))) return;
    platform.fullscreen();
    if(extra)startExtra();else start(selected);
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
  $('retry').onclick=()=>round.daily?startExtra():again(selected);
  $('next').onclick=()=>again(selected+1);
  $('worldRoute').onclick=()=>again((round.config.world+1)*5);
  $('mute').onclick=()=>{
    progress.settings({muted:!progress.data.muted});
    if(!retro()&&!progress.data.muted)audio.prepare();
    muteIcon(); sync();
    if (playing) audio.unlock();
  };
  window.addEventListener('keydown',e=>{
    if ($('measure').open||$('studio').open||$('archive').open||$('soundPanel').open)return;
    if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || locks.size) return;
    if (e.code==='KeyP' || e.code==='Escape') {
      if (page==='game') pause();
      else if (page==='pause') resume();
      else if (page==='help') screen('menu');
    } else if (e.code==='KeyM' && !$('tools').hidden) $('mute').click();
  });
  const pad=$('field');
  pad.addEventListener('pointerdown',e=>{
    if(!playing||trial||e.button!==0)return;
    e.preventDefault();
    const rect=pad.getBoundingClientRect();
    if(round.zen&&calm.hide&&e.clientX>rect.right-64&&e.clientY<rect.top+64)return pause();
    const record=round.newBest;
    round.input((e.clientX-rect.left)*round.w/rect.width,(e.clientY-rect.top)*round.h/rect.height);
    if(round.ended)return end();
    if(!record&&round.newBest)progress.rememberRun(round.score);
    hud();
    // Coalesce rapid taps. Pause, page hide and the one-second checkpoint flush immediately.
    if(!extra&&!pendingSave)pendingSave=setTimeout(checkpoint,120);
  });
  let landscapeView=innerWidth>innerHeight,resizeFrame=0;
  function resized(){
    if(resizeFrame)return;
    resizeFrame=requestAnimationFrame(()=>{
      resizeFrame=0;
      const wide=innerWidth>innerHeight;
      if(wide!==landscapeView&&page==='game'&&matchMedia('(pointer:coarse)').matches){
        landscapeView=wide;
        pause();
      }else{
        landscapeView=wide;
        redraw();if($('studio').open)display();
      }
    });
  }
  window.addEventListener('resize',resized);
  document.addEventListener('fullscreenchange',resized);
  ready=true;
  const diagnostic=platform.preview&&new URLSearchParams(location.search).get('stress')==='1';
  function measure(rows=null,interrupted=false){
    const panel=$('measure');
    BalloonPop.Bench.report(panel,en(),rows,interrupted);
    panel.querySelector('.primary').onclick=()=>{
      if(locks.size)return;
      panel.close();
      trial=new BalloonPop.Bench.Run();
      start(0);
    };
    panel.querySelector('.secondary').onclick=()=>panel.close();
  }
  function stopTrial(interrupted){
    const rows=trial.results;
    trial=null;round=null;
    screen('menu');
    measure(interrupted?null:rows,interrupted);
  }
  const suspended=!diagnostic&&testLevel<0&&Round.restore(progress.load('.round'),i=>progress.open(i),effect,i=>progress.count(i)===5);
  if(suspended){
    round=suspended;
    continuous=!!round.wave;
    if(!continuous)selected=round.level;
    $('hint').textContent=continuous?t.details[round.special]||t.penalty:round.missionRules?hint(selected):t.tapHelp;
    showPause();
  }else screen('menu');
  if(diagnostic)measure();
  platform.ready();
  if(!retro()&&!progress.data.muted)audio.prepare();
})();
