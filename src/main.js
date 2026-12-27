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
  // Keep native keyboard control for dates, checkboxes, sliders and scrolling panels.
  // Only game-specific keys and the selectors below consume navigation keys.

  const locks = new Set();
  const audio = new Sound();
  const feedbackKey='balloonPop.feedbackVolume';
  try{
    const v=localStorage.getItem(feedbackKey);
    if(v!==null&&Number.isFinite(+v)&&+v>=0&&+v<=100)audio.feedbackVolume=+v;
  }catch{}
  const music = new BalloonPop.Music(audio);
  const holidaySound=new BalloonPop.HolidaySound();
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
  const scene=()=>winterFocus!=null?Winter.chapters[winterFocus].world*5:round?round.scene:extra==='zen'?calm.world*5:extra==='daily'?modes.challenge(dayNumber()).world*5:continuous?Flow.waveConfig(initialWave()).world*5:selected;
  const platform = new Platform(setBlock);
  const field = new Art.Field($('field'));
  const scenery=new Scenery($('sky'),$('weather'));
  const motion=new BalloonPop.MenuMotion($('fadeSky'),Art.reduced);
  const config=()=>levels[selected];
  const examples=BalloonPop.Briefing;
  const diamondMode=i=>progress.count(i)===5&&progress.load('.goal.'+i)!=='stars';
  const objective=(i,saved=diamondMode(i)?5:0)=>examples.campaign(levels[i],saved,en());
  const worldName=w=>worlds[w][t.lang];
  let progress, t, round, selected = 0, page = 'loading', ready = false;
  let playing = false, last = 0, lastSavedSecond = 0, frame = 0, lastHud = '';
  const retro = () => progress.data.theme === 'retro';
  const effect = (type, combo, delay, scene) => {
    audio.play(type, combo, retro(), delay, scene);
    if(!delay&&type==='milestone')holidaySound.cue('bell');
  };
  const style = () => document.body.classList.toggle('retro',retro());
  let pendingSave=0,trial=null;
  const checkpoint = () => {
    clearTimeout(pendingSave);pendingSave=0;
    if(trial||!round||!['game','pause'].includes(page))return;
    if(round.winter){
      if(round.ended&&!round.won)return;
      progress.store({state:round.snapshot(),from:previousMode},'.winterRound');
      lastSavedSecond=Math.ceil(round.time);
    }else if(!extra&&(!round.ended||round.waiting)){
      progress.store(round.snapshot(), '.round');
      lastSavedSecond = Math.ceil(round.time);
    }
  };

  function setBlock(key, on) {
    if (on) locks.add(key); else locks.delete(key);
    if (!ready) return;
    // Never resume an unattended round after switching apps or locking the phone.
    if(on&&trial)stopTrial(true);
    else if(on&&page==='game'&&!round.waiting&&['hidden','page','focus'].includes(key))showPause();
    if (on) { checkpoint(); if(round?.wave)progress.rememberRun(round.score); progress.flush(); }
    sync();
  }
  function sync() {
    const blocked = locks.size > 0;
    const active = page==='game' && !blocked && !round.waiting;
    $('app').inert = ['account','ad','sdk'].some(key => locks.has(key));
    $('menu').classList.toggle('still',blocked);
    if(!active){scenery.busy=false;scenery.wind=0;}
    scenery.run(!blocked && (active||page==='menu'));
    $('arena').classList.toggle('live',active);
    const previewing=page==='menu'&&$('soundPanel').open&&!blocked&&!audio.silent;
    audio.silence((!active&&!previewing)||progress.data.muted);
    audio.music(progress.data.music);
    syncHoliday();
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
    if (ready && !document.hidden && !watcher) watchBack();
  }
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('blur', () => setBlock('focus',true));
  window.addEventListener('focus', () => setBlock('focus',false));
  window.addEventListener('pagehide', () => setBlock('page',true));
  window.addEventListener('pageshow', () => { setBlock('page',false); visibility(); });
  window.addEventListener('pointerdown', () => {
    if (locks.has('focus') && !document.hidden) setBlock('focus',false);
    if(ready&&holidaySound.active)syncHoliday();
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
    const snowy=winterScene();
    document.body.classList.toggle('holiday',!!snowy);
    show('decor',menu&&!retro()&&!snowy);
    if(!menu&&$('decor').width>1)$('decor').width=1;
    document.body.classList.toggle('dark',levels[scene()].night);
    lastWorld=levels[scene()].world;
    scenery.drawClusters=null;
    if(menu){
      Art.logo($('brand'),retro());
      if(!snowy&&!retro())scenery.drawClusters=Art.decor($('decor'),false,document.querySelector('.choose').getBoundingClientRect(),
        $('brand').getBoundingClientRect());
    }
    landscape(scene(),menu);
    if (round && !menu) {
      field.size(round);
      field.snow=!!snowy;
      field.teach=!trial&&!progress.load('.pairLearned')&&(round.campaign||!!round.wave);
      $('arena').style.setProperty('--field-top',$('field').offsetTop+'px');
      field.draw(round,retro());
    }
    if (page==='help'&&!$('helpBalls').hidden)drawBallGuide();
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
  function landscape(i,menu,duration=360){
    let winter=null;
    if(winterScene()||polarZen()){
      winter={tier:Math.min(3,winterTier()),variant:winterStyle,
        panelTop:menu?document.querySelector('.choose').getBoundingClientRect().top:0,
        polar:polarZen(),onFly:()=>holidaySound.cue('sleigh')};
    }
    const style=winter?winterStyle:progress.data.backdrop;
    const key=retro()?null:[winter?'winter':'regular',levels[i].world,style,!!winter?.polar,menu&&!!winter].join('/');
    scenery.layout(i,retro(),menu,shop.stage(progress,levels[i].world),style,winter,
      ()=>motion.beforeLayout($('sky'),key,duration));
  }
  function preview(now){
    const sec=tab===0?(Art.reduced?0:now/1000):Art.reduced?1.18:(now/1000)%1.9;
    Art.preview($('sampleBall'),retro(),field.skin,field.effect,sec,tab===1);
    if(!retro()&&!Art.reduced&&$('studio').open&&tab<2)previewFrame=requestAnimationFrame(preview);
  }
  function display(){
    const lang=en(),count=shop.count(progress);
    const tabs=lang?['Material','Pop','Worlds','Mastery']:['Материал','Хлопок','Миры','Мастерство'];
    $('studioTitle').textContent=(lang?'Workshop':'Мастерская')+' · '+progress.total+' ★';
    $('studioClose').setAttribute('aria-label',t.close);
    $('tabs').innerHTML=tabs.map((name,i)=>'<button data-tab="'+i+'" aria-pressed="'+(i===tab)+'">'+name+'</button>').join('');
    show('newRewards',page==='result'&&tab===3&&$('newRewards').childElementCount>0);
    const grid=$('choicesGrid');
    grid.dataset.tab=tab;
    let caption='',html='';
    const card=(id,name,hint,on,enabled)=>'<button data-id="'+id+'" aria-pressed="'+on+'" '+(enabled?'':'disabled')+'><b>'+name+'</b><small>'+hint+'</small></button>';
    if(tab<2){
      const key=tab?'effect':'material';
      const names=(tab?shop.effects:shop.materials)[lang].split(' ');
      const base=names.length;
      for(const prize of Winter.chapters)if(prize.key===key&&shop.allowed(progress,key,prize.id))
        names.push(prize.prize[lang]);
      caption=platform.preview?(lang?'Playtest · all styles available':'Тест · все стили доступны'):
        (lang?'Badges · ':'Значки · ')+count+'/'+album().length;
      html=names.map((name,i)=>{
        const ok=shop.allowed(progress,key,i),on=progress.choice(key)===i;
        const hint=on?(lang?'✓ Equipped':'✓ Выбрано'):i>=base?winterTitle():ok?(lang?'Select':'Выбрать'):(lang?'Earn ':'Ещё ')+(shop.costs[key][i]-count)+(lang?' badges':examples.form(shop.costs[key][i]-count,' значок',' значка',' значков'));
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
      caption=(lang?'Badges · ':'Значки · ')+count+'/'+album().length;
      html=album().map(a=>'<div class="'+(a.open?'done':'')+'">'+medal(a.id)+'<b>'+(a.open?'✓ ':'')+a.name+'</b><small>'+a.hint+'</small></div>').join('');
    }
    if(retro()&&tab<2)caption=local('Выбор для мультяшного режима','Selected for Cartoon mode');
    $('caption').innerHTML=caption;
    grid.innerHTML=html;
    if(tab===3&&retro())BalloonPop.Badges.paint(grid);
    $('bench').hidden=tab===3||retro()&&tab<2;
    $('sampleBall').hidden=tab===2;
    cancelAnimationFrame(previewFrame);
    sample.run(false);
    if(!$('bench').hidden){
      const snow=tab<2&&winterScene()?{tier:Math.min(3,winterTier()),variant:winterStyle,polar:polarZen()}:null;
      sample.layout(world*5,retro(),true,shop.stage(progress,world),progress.data.backdrop,snow);
      sample.run(true);
      if(tab<2)preview(0);
    }
  }
  function openStudio(){
    equip();
    world=levels[scene()].world;
    title($('studioClose'),t.close);
    $('studio').showModal();display();$('studio').scrollTop=0;
    if(!retro())motion.enter($('studio'),0,10);
  }
  $('studioClose').onclick=()=>$('studio').close();
  $('studio').onclose=()=>{
    sample.run(false);cancelAnimationFrame(previewFrame);
    if(page==='result')paintPrize();
    redraw();
  };
  $('studioOpen').onclick=openStudio;
  $('rewards').onclick=()=>{
    refreshPrizeButtons();
    if($('newRewards').childElementCount)tab=3;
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
  let prizeOffer=null;
  $('equipPrize').onclick=()=>{
    if(!prizeOffer)return;
    progress.settings({[prizeOffer.key]:prizeOffer.id});
    equip();paintPrize();
  };
  function paintPrize(){
    const button=$('equipPrize');
    if(!prizeOffer||button.hidden)return;
    const {key,id,name}=prizeOffer,material=key==='material';
    button.disabled=progress.choice(key)===id;
    const action=button.disabled?local('Выбрано','Equipped'):retro()?local('Для мультяшного режима','For Cartoon mode'):
      material?local('Применить','Equip'):local('Применить эффект','Equip effect');
    const label=document.createElement('span');
    label.textContent=action+' · '+name;
    button.replaceChildren(label);
    title(button,label.textContent+' · '+(material?local('Материал','Material'):local('Хлопок','Pop effect')));
    if(material&&!retro()){
      const ball=document.createElement('canvas');
      ball.setAttribute('aria-hidden','true');
      button.prepend(ball);
      Art.sample(ball,'normal',false,id);
    }
  }
  function refreshPrizeButtons(){
    for(const button of all('#newRewards .rewardUse')){
      button.disabled=progress.choice(button.dataset.equip)===Number(button.dataset.item);
      button.textContent=button.disabled?local('✓ Выбрано','✓ Equipped'):local('Применить','Equip');
    }
  }
  function rewards(previous,total){
    let offer=null;
    const old=previous.filter(a=>a.open).length;
    const fresh=album().filter((a,i)=>a.open&&!previous[i].open);
    const prizes=fresh.map(a=>[local('Значок','Badge'),a.name]);
    if(refilled())prizes.push([boostName(''),local('По 1 заряду каждого вида','1 of each boost')]);
    if(!$('diamondResult').hidden&&$('diamondResult').dataset.fresh==='true')
      prizes.unshift([t.level+' '+round.config.id,$('diamondResult').textContent]);
    for(const key of ['material','effect']){
      const names=(key==='material'?shop.materials:shop.effects)[en()].split(' ');
      shop.costs[key].forEach((cost,i)=>{if(old<cost&&old+fresh.length>=cost){
        prizes.push([key==='material'?local('Материал','Material'):local('Хлопок','Pop effect'),names[i],{key,id:i}]);
        offer??={key,id:i,name:names[i],cost};
      }});
    }
    // Keep the level result focused. All new cosmetics can be equipped in the drawer.
    show('equipPrize',false);
    prizeOffer=null;
    const now=progress.worldStars(round.config.world);
    if(Math.floor((now-progress.total+total)/5)<Math.floor(now/5))
      prizes.push([local('Новый пейзаж','New scenery'),worldName(round.config.world)]);
    const list=$('newRewards');
    list.replaceChildren();
    if(prizes.length){
      const head=document.createElement('h3');
      head.textContent=local('За этот раунд','This round');
      list.append(head);
      for(const [type,name,prize] of prizes){
        const row=document.createElement('div'),label=document.createElement('b');
        label.textContent=name;row.append(type,label);list.append(row);
        if(prize&&!retro()){
          const use=document.createElement('button');
          use.dataset.equip=prize.key;use.dataset.item=prize.id;
          use.className='rewardUse';
          use.onclick=()=>{
            progress.settings({[prize.key]:prize.id});equip();refreshPrizeButtons();
          };
          row.append(use);
        }
      }
    }
    refreshPrizeButtons();
    const button=$('rewards'),highlight=!!fresh.length&&!offer&&$('diamondResult').hidden;
    button.classList.toggle('unlocked',highlight);
    if(highlight){
      const a=fresh[0];
      button.innerHTML='<span class="prizeList"><span>'+medal(a.id)+'<b>'+a.name+'</b></span></span>';
      if(retro())BalloonPop.Badges.paint(button);
    }else if(offer&&!retro()&&!platform.preview){
      const reason=document.createElement('b');
      reason.className='prizeReason';
      reason.textContent=offer.name+local(' · за ',' · ')+offer.cost+
        (en()?' badges':examples.form(offer.cost,' значок',' значка',' значков'));
      button.replaceChildren(reason);
    }else button.replaceChildren();
    const detail=document.createElement('span');
    detail.textContent=prizes.length?local('Все награды','All rewards')+' · '+prizes.length+' ›':local('Мастерская ›','Workshop ›');
    button.append(detail);
    return !!fresh.length;
  }
  const modes=BalloonPop.Modes, Winter=BalloonPop.Winter;
  const winterOpen=()=>Winter.active(modes.today(),platform.preview);
  const winterTier=()=>Winter.level(progress.data.winter);
  const winterTitle=()=>local('Ёлка желаний','Wishing Tree');
  const winterCount=Winter.chapters.length;
  const mayDecorate=()=>winterOpen()||winterTier()===winterCount;
  const polarZen=()=>extra==='zen'&&calm.polar&&winterTier()>=3;
  const winterScene=()=>!retro()&&(winterFocus!=null||extra==='winter'||polarZen()||decorated);
  const offerGift=()=>retro()?winterOpen():mayDecorate();
  const zenName=()=>polarZen()?Winter.chapters[2].prize[en()]:worldName(calm.world);
  let winterStyle=0,chapter=0,winterFocus=null,decorated=false,winterMusic=true,winterVolume=45,previousMode=null;
  function syncHoliday(){
    const active=ready&&winterScene()&&!progress.data.muted&&!document.hidden&&!locks.size&&
      !$('soundPanel').open&&!trial&&(page==='menu'||page==='game'&&!round.waiting);
    holidaySound.sync(active,winterMusic&&progress.data.music,page==='game',audio.feedbackVolume,winterVolume);
  }
  let extra='',chosen=null,archivePage=0,dailyClock=0;
  const dayNumber=()=>chosen??modes.today();
  const dayName=d=>modes.format(d,t.lang);
  const local=(ru,eng)=>en()?eng:ru;
  const best=d=>Number(progress.load('.day.'+d))||0;
  let calm={world:0,speed:1,hide:false};
  function renderExtra(){
    const daily=extra==='daily';
    if(!mayDecorate())decorated=false;
    show('winter',offerGift()&&page==='menu');
    const season=winterOpen();
    title($('winter'),season?(retro()?local('Зимние задания','Winter quests'):local('Зимняя тема и задания','Winter theme and quests'))+
      ' · '+winterTier()+'/'+winterCount:local('Зимняя тема','Winter theme'));
    $('giftLabel').innerHTML=local('Зима','Winter')+'<span> · </span>'+winterCount+local(' заданий',' quests');
    $('winter').classList.toggle('seen',!season||!!progress.load('.giftSeen'));
    $('daily').textContent=local('Испытание дня','Daily challenge');
    $('daily').setAttribute('aria-pressed',String(daily));
    $('zen').setAttribute('aria-pressed',String(extra==='zen'));
    $('menu').classList.toggle('zen',extra==='zen');
    show('extra',!!extra);
    if(!extra)return;
    const el=$('extra');
    if(daily){
      const d=dayNumber(),q=modes.challenge(d);
      el.innerHTML='<h3>'+dayName(d)+' · 45 '+t.sec+'</h3><h2>'+q[t.lang]+'</h2><p>'+
        (en()?q.description:q.info)+'</p><b>'+local('Цель','Goal')+' '+q.goal+' · '+t.best+' '+best(d)+'</b>'+
        '<div class="actions"><button id="today" class="secondary">'+local('Сегодня','Today')+
        '</button><button id="history" class="secondary">'+local('Архив','Archive')+'</button></div>';
      $('today').onclick=()=>{chosen=null;select(selected);focusOn('today');};
      $('history').onclick=openArchive;
    }else{
      el.innerHTML='<h2>Zen</h2><p>'+local('Без бомб, очков и таймера.','No bombs, score or timer.')+
        '<span> '+local('Лопайте шары в своём ритме.','Pop at your own pace.')+'</span></p>'+
        '<div id="zenNav"><button id="zenPrev">◀</button><b>'+zenName()+'</b><button id="zenNext">▶</button></div>'+
        '<div class="toggle">'+(en()?['Slow','Gentle','Brisk']:['Медленно','Плавно','Бодро']).map((v,i)=>'<button data-speed="'+i+'" aria-pressed="'+(i===calm.speed)+'">'+v+'</button>').join('')+
        '</div><label><input id="quiet" type="checkbox" '+(calm.hide?'checked':'')+'>'+local('Скрыть кнопки · пауза вверху справа','Hide buttons · tap top right to pause')+'</label>';
      title($('zenPrev'),t.previous);title($('zenNext'),t.forward);
      $('zenPrev').onclick=()=>changeZen(-1);$('zenNext').onclick=()=>changeZen(1);
      all('[data-speed]').forEach(b=>b.onclick=()=>{
        calm.speed=Number(b.dataset.speed);saveZen();
        all('[data-speed]').forEach(item=>item.setAttribute('aria-pressed',String(item===b)));
      });
      $('quiet').onchange=()=>{calm.hide=$('quiet').checked;saveZen();};
    }
  }
  function saveZen(){progress.store(calm,'.zen');}
  function changeZen(n){
    const count=winterTier()>=3?6:5;
    const index=((polarZen()?5:calm.world)+n+count)%count;
    calm.polar=index===5;
    calm.world=calm.polar?3:index;
    saveZen();select(selected);syncHoliday();focusOn(n<0?'zenPrev':'zenNext');
  }
  function holidayPanel(){
    const lang=en(),tier=winterTier(),q=Winter.chapters[chapter];
    const box=$('holidayPanel');
    $('holidayTitle').textContent=retro()?local('Зимние задания','Winter quests'):local('Зимний праздник','Winter holidays');
    show('holidayToggle',!retro());show('holidayMusic',!retro());
    show('snowMix',!retro()&&winterMusic);
    $('snowMix').querySelector('label').textContent=local('Громкость','Volume');
    $('snowLevel').value=winterVolume;
    $('snowValue').value=winterVolume+'%';
    $('holidayToggle').querySelector('span').textContent=local('Зима во всей игре','Winter throughout the game');
    $('holidayMusic').querySelector('span').textContent=local('Музыка «Тихий снег»','Music · Quiet Snow')+
      (!progress.data.music||progress.data.muted?local(' · звук выключен',' · muted'):'');
    $('holidayToggle').setAttribute('aria-checked',String(decorated));
    $('holidayMusic').setAttribute('aria-checked',String(winterMusic));
    title($('holidayMusic'),local('Включать «Тихий снег» вместо обычной музыки зимой','Use Quiet Snow instead of the usual music in winter'));
    show('seasonQuest',winterOpen());
    if(!winterOpen())return;
    box.querySelector('h3').textContent=local('Задания','Quests')+' · '+tier+'/'+winterCount;
    box.querySelector('#seasonHead span').textContent=Winter.active(modes.today())?local('По 14 января','Through 14 Jan'):t.preview;
    $('parcels').innerHTML=Winter.chapters.map((item,i)=>
      '<button data-stage="'+i+'" aria-pressed="'+(chapter===i)+'" aria-label="'+
        (i+1)+' · '+item.name[lang]+(i<tier?' ✓':'')+'" '+(i>tier?'disabled':'')+'>'+
        (i<tier?'✓':i>tier?icon('lock'):i+1)+'</button>').join('');
    $('seasonName').textContent=(chapter+1)+'. '+q.name[lang]+'  ·  45 '+t.sec;
    if(progress.data.winter[chapter])$('seasonName').textContent+='  ·  '+progress.data.winter[chapter]+'/'+q.goal;
    $('winterGoal').textContent=q.hint[lang];
    const next=Winter.chapters.slice(chapter).find(item=>item.prize);
    const label=next.where[lang]+' · '+next.prize[lang];
    $('winterPrize').textContent=(q.prize?(tier>chapter?'✓ ':local('Награда · ','Reward · ')):
      local('После этапа ','After stage ')+(Winter.chapters.indexOf(next)+1)+' · ')+label;
    $('seasonPlay').textContent=(tier>chapter?local('Повторить задание ','Replay quest '):local('Начать задание ','Start quest '))+(chapter+1);
    title($('seasonPlay'),$('seasonPlay').textContent+' · '+q.hint[lang]);
    Art.sample($('seasonBall'),q.ball,retro());
  }
  function focusWinter(i){
    if(winterFocus===i)return;
    winterFocus=i;
    showBackdrop();redraw();syncHoliday();
  }
  $('holidayPanel').addEventListener('close',()=>{
    if(!brief.open&&!$('holidayPanel').open&&extra!=='winter')focusWinter(null);
  });
  function openWinter(i){
    if(!mayDecorate()||page!=='menu')return;
    chapter=Math.min(i,winterCount-1);
    progress.store(true,'.giftSeen');
    $('winter').classList.add('seen');
    focusWinter(chapter);
    $('holidayPanel').showModal();holidayPanel();
    $('holidayPanel').scrollTop=0;
    holidaySound.cue('gift');
  }
  $('winter').onclick=()=>openWinter(winterTier());
  $('holidayClose').onclick=()=>$('holidayPanel').close();
  $('holidayToggle').onclick=()=>{
    if(!mayDecorate())return $('holidayPanel').close();
    decorated=!decorated;
    progress.store(decorated,'.festive');
    showBackdrop();redraw();syncHoliday();holidayPanel();
    if(decorated)holidaySound.cue('gift');
  };
  $('holidayMusic').onclick=()=>{
    winterMusic=!winterMusic;
    saveWinterMusic();syncHoliday();holidayPanel();
  };
  function saveWinterMusic(){
    progress.store({enabled:winterMusic,volume:winterVolume},'.winterMusic');
  }
  $('snowLevel').oninput=e=>{
    winterVolume=Number(e.target.value);
    $('snowValue').value=$('snowPercent').value=winterVolume+'%';
    $('snowLevel').value=$('snowRange').value=winterVolume;
    syncHoliday();
  };
  $('snowRange').oninput=$('snowLevel').oninput;
  $('snowLevel').onchange=$('snowRange').onchange=saveWinterMusic;
  $('snowMusic').onclick=()=>{
    stopPreview();
    winterMusic=!winterMusic;
    saveWinterMusic();snowControls();
  };
  $('parcels').onclick=e=>{
    const button=e.target.closest('button');
    if(!button||button.disabled)return;
    chapter=Number(button.dataset.stage);
    focusWinter(chapter);holidayPanel();
    $('parcels').querySelector('[aria-pressed=true]').focus({preventScroll:true});
  };
  $('seasonPlay').onclick=()=>{
    $('holidayPanel').close();
    if(!winterOpen())return select(selected);
    platform.fullscreen();startWinter(chapter);
  };
  function startWinter(i,confirmed=false){
    if(!winterOpen()||!Winter.chapters[i]||i>winterTier())return home();
    if(!confirmed){
      focusWinter(i);
      const q=Winter.chapters[i],lang=en();
      const how=q.hint[lang];
      return showBrief(Winter.groups[lang][Math.floor(i/3)]+' · '+(i+1)+' · 45 '+t.sec,
        {goal:q.name[lang],how,scene:examples.winter[i]},()=>startWinter(i,true));
    }
    if(extra!=='winter')previousMode={extra,continuous};
    extra='winter';continuous=false;chapter=i;winterFocus=null;
    equip();music.reset();lastHud='';
    round=new Winter.Session(effect,i);
    screen('game');round.spawn();field.draw(round,retro());audio.unlock();
    checkpoint();
  }
  function finishWinter(){
    progress.store(null,'.winterRound');
    const {won,winter:q,gathered,chapter:i}=round,lang=en();
    const fresh=progress.finishWinter(i,gathered);
    for(const id of ['worldRoute','resultStars','rewards','next'])show(id,false);
    const open=winterOpen(),last=i===Winter.chapters.length-1;
    $('resultLevel').textContent=Winter.groups[lang][Math.floor(i/3)]+' · '+q.name[lang];
    $('resultTitle').textContent=won?(last?local('Ёлка зажглась!','The tree is lit!'):local('Этап пройден!','Stage clear!')):
      (round.lives?t.out:t.lost);
    $('resultScore').textContent=(i===5?t.comboBest+' · ':'')+gathered+' / '+q.goal;
    $('summary').textContent=!won?q.hint[lang]:last?
      local('Зима теперь доступна круглый год','Winter is now available all year')+
        (retro()?local(' в мультяшном режиме',' in Cartoon mode'):''):q.prize?
      (fresh?local('Открыто · ','Unlocked · '):'✓ ')+q.where[lang]+' «'+q.prize[lang]+'»':
      local('Дальше · ','Next · ')+Winter.chapters[i+1].name[lang];
    targets('result',0);
    show('equipPrize',won&&!!q.key);
    if(won&&q.key)prizeOffer={key:q.key,id:q.id,name:q.prize[lang]};
    show('seasonReward',won&&(i===2||last&&!retro()));
    if(i===2){
      $('seasonReward').textContent=local('В Zen · Полярная ночь','Zen · Polar night');
      $('seasonReward').onclick=()=>{
        previousMode=null;extra='zen';continuous=false;
        calm.world=3;calm.polar=true;saveZen();
        startExtra();
      };
    }else if(last&&won){
      show('treeCard',true);
      show('back',retro()||!decorated);
      $('seasonReward').textContent=decorated?local('В зимнее меню','Winter menu'):local('Включить зиму во всей игре','Enable winter everywhere');
      $('seasonReward').onclick=()=>{
        decorated=true;progress.store(true,'.festive');home();
      };
    }
    show('winterNext',won&&open);
    $('winterNext').className=last&&!retro()?'secondary':'primary';
    $('seasonReward').className=last?'primary':'secondary';
    $('winterNext').textContent=last?local('Все задания','All quests'):local('К этапу ','Stage ')+(i+2);
    $('winterNext').onclick=()=>{
      if(!last)return startWinter(i+1);
      home();openWinter(i);
    };
    show('retry',open);
    $('retry').className=won?'secondary':'primary';
    $('retry').querySelector('span').textContent=t.retry;
    screen('result');
    if(last&&won)BalloonPop.WinterSky.postcard($('treeCard'),retro());
    if(won)celebrate({daily:true});
  }
  function chooseDay(d){
    chosen=d===modes.today()?null:d;
    $('archive').close();select(selected);focusOn('play');
  }
  function openArchive(){
    archivePage=Math.max(0,Math.floor((modes.today()-dayNumber())/7));
    const input=$('pickDay'),iso=d=>new Date(d*86400000).toISOString().slice(0,10);
    $('jump').firstElementChild.textContent=local('Выбрать дату','Pick a date');
    input.min=iso(modes.first);input.max=iso(modes.today());input.value=iso(dayNumber());
    input.onchange=()=>{
      if(input.value&&input.validity.valid){
        chooseDay(input.valueAsNumber/86400000);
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
      b.setAttribute('aria-pressed',String(d===dayNumber()));
      b.onclick=()=>chooseDay(d);
      $('days').append(b);
    }
    $('archive').scrollTop=0;
  }
  function startExtra(day=dayNumber(),confirmed=false){
    if(extra==='daily'&&!confirmed){
      const q=modes.challenge(day);
      return showBrief(q[t.lang]+' · 45 '+t.sec,{goal:t.missions.score[1].replace('{n}',q.goal),
        how:en()?q.description:q.info,scene:examples.daily[q.kind]},()=>startExtra(day,true));
    }
    dailyClock=0;
    equip();music.reset();lastHud='';
    round=new modes.Session(effect,extra==='zen'?calm:{day});
    if(round.daily){chosen=round.daily.day;round.recordTarget=best(chosen);}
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
    $('summary').textContent=(score>record?t.record:t.best)+' · '+Math.max(score,record)+
      (record>score&&score>=q.goal?' · '+recordGap(score,record):'');
    $('retry').className='primary';
    targets('result',0);screen('result');if(score>=q.goal)celebrate({daily:true});
  }
  let resultTimer,helpOrigin='help',watcher;
  function focusOn(id){
    const el=$(id);
    if(!el||!el.getClientRects().length)return;
    el.focus({preventScroll:true});
    const panel=el.closest('.dialog,.choose');
    if(panel){
      const box=el.getBoundingClientRect(),clip=panel.getBoundingClientRect();
      if(box.top<clip.top||box.bottom>clip.bottom)el.scrollIntoView({block:'nearest'});
    }
  }
  // Close the active layer on a system Back gesture where supported. No history entries.
  function back(){
    if(locks.size)return;
    if(page==='game')pause();
    else if(page==='pause')resume();
    else if(page==='help')screen('menu');
    else if(page==='result'&&!$('resultCard').inert)home();
  }
  function watchBack(){
    if(page==='menu'||document.hidden||typeof window.CloseWatcher!=='function')return;
    try { watcher=new window.CloseWatcher(); }
    catch { return; } // A page being suspended may no longer be fully active.
    watcher.addEventListener('close',()=>{
      watcher=null;
      back();
      if(!watcher)watchBack();
    });
  }
  function navigate(previous,next){
    watcher?.destroy();watcher=null;
    watchBack();
    if(next==='menu'){
      if(previous!=='loading')focusOn(previous==='help'?helpOrigin:'play');
      return;
    }
    if(next==='game'){focusOn('field');return;}
    $(next+'Card').scrollTop=0;
    if(next==='pause')focusOn('resume');
    if(next==='help')focusOn($('helpGoals').hidden?'ballsTab':'goalsTab');
  }
  function screen(next) {
    clearTimeout(resultTimer);
    $('resultCard').inert=next==='result';
    if(next==='result')resultTimer=setTimeout(()=>{
      $('resultCard').inert=false;
      focusOn('resultTitle');
    },260);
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
    show('quest',!!(round?.campaign||round?.winter));
    show('accuracy',!!round?.campaign&&round.ratingRules&&!trial);
    $('arena').classList.toggle('onMission',!!(round?.campaign||round?.winter));
    show('hud',!zen);show('notices',!zen);
    show('tools',page!=='help'&&page!=='result'&&!(zen&&calm.hide&&page==='game'));
    show('quietPause',zen&&calm.hide&&page==='game');
    show('studioOpen',page==='menu');
    show('winter',page==='menu'&&offerGift());
    show('music',page==='menu'||page==='pause');
    show('help',page==='menu'&&!extra); show('pause',page==='game');
    if (page==='menu') renderMenu();
    if (page==='result'){boostChips();paintPrize();}
    if (page==='game' || page==='pause') hud();
    muteIcon();
    redraw();
    sync();
    navigate(previous,next);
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
    boostChips();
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
    if(!map && $('levels').parentElement!==$('tour'))$('missionRow').before($('levels'));
    showBackdrop();
    const cfg=config(),w=cfg.world;
    const starCount=progress.worldStars(w),route=progress.route(selected);
    const diamonds=progress.data.trials.filter(c=>c.done).length;
    $('worldNum').textContent=(platform.preview?t.preview+' · ':'')+t.world+' '+(w+1)+' / 5'+
      (retro()||!diamonds&&!levels.some((_,i)=>progress.count(i)===5)?'':'　◆ '+diamonds+'/25');
    $('worldName').textContent=worldName(w);
    $('total').textContent=starCount+' / 25';
    $('fill').style.width=starCount*4+'%';
    document.querySelector('.progressTrack i').hidden=w===worlds.length-1;
    $('access').textContent=route?.remaining?
      t.world+' '+(route.world+1)+local(' · ещё ',' · need ')+route.remaining+' ★':
      w===4?t.star+' '+progress.total+' / 125':starCount>=gate?t.unlocked:t.unlock;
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
      title(el,t.level+' '+levels[i].id+' · '+(locked?local('Закрыт · ','Locked · '):'')+objective(i).goal+' · '+t.star+' '+count+'/5'+
        (done?local(' · Бонус выполнен',' · Bonus complete'):count===5?local(' · Задание открыто',' · Challenge unlocked'):''));
    });
    all('[data-theme]').forEach(el => el.setAttribute('aria-pressed',String(theme===el.dataset.theme)));
    const aim=objective(selected),unlocked=aim.diamond;
    const canChoose=progress.count(selected)===5;
    show('goalMode',canChoose);
    if(canChoose){
      $('goalMode').setAttribute('aria-label',local('Выбор задания','Choose goal'));
      title($('starMode'),local('Обычный уровень','Regular level')+' · '+objective(selected,0).map);
      title($('diamondMode'),objective(selected,5).goal);
      $('starMode').setAttribute('aria-pressed',String(!unlocked));
      $('diamondMode').setAttribute('aria-pressed',String(unlocked));
    }
    $('objective').textContent=aim.map;
    $('starGuide').textContent=canChoose?local('Правила','Rules'):local('Как получить ★','How to earn ★');
    title($('target'),$('starGuide').textContent+' · '+t.goals+' · '+cfg.id+' · '+aim.goal);
    $('length').textContent=cfg.duration+' '+t.sec;
    if(extra){
      $('play').disabled=false;
      $('play').innerHTML=icon('play')+'<span>'+t.play+'</span>';
      title($('play'),t.play+' · '+$(extra).textContent);return;
    }
    if(!continuous&&route){
      const action=local('К уровню ','Go to level ')+levels[route.to].id;
      if(!route.remaining)$('access').textContent=t.openAfter(levels[route.to].id);
      $('play').innerHTML=icon('next')+'<span>'+action+'</span>';
      title($('play'),action+' · '+$('access').textContent);
      return;
    }
    const action=!continuous&&unlocked&&!progress.data.trials[selected].done?local('К заданию ◆','Play for ◆'):t.play;
    $('play').innerHTML=icon('play')+'<span>'+action+'</span>';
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
  const ratingText=()=>local('4 ★ до 3 ошибок · 5 ★ без ошибок','4 ★ up to 3 errors · 5 ★ no errors');
  const errorRule=task=>task==='gold'?
    local('Ошибка — череп (−1 ♥) или обычный шар.','Skull (−1 ♥) or regular hit = 1 error.'):
    local('Ошибка — только череп (−1 ♥).','Only skulls count as errors (−1 ♥).');
  function violations(g){
    return local('Черепа ','Skulls ')+g.bombHits+
      (g.precision?' · '+local('Обычные шары ','Regular hits ')+g.wrongHits:'');
  }
  function ratingDetails(g){
    const limit=Math.max(g.rating,g.initialStars)>=4?5:4,goal=g.config.goals[limit-1];
    const allowed=limit===5?0:3;
    // The survival check can zero the banked value. The score line still
    // describes what was actually scored before the last life was lost.
    const achieved=g.config.task==='survive'?g.score:g.value;
    const cell=(label,actual,need,ok)=>'<span class="'+(ok?'met':'short')+'">'+label+
      '<b>'+actual+(need?' / '+need:'')+(ok?' ✓':' ×')+'</b></span>';
    const final=g.config.task==='survive';
    const checks='<div class="ratingChecks"><strong>'+local('Для ','For ')+limit+' ★'+'</strong>'+
      cell(local('Цель','Target'),Math.min(achieved,goal),goal,achieved>=goal)+
      cell(g.allowance?local('Ошибки ★','Errors ★'):g.precision?local('Ошибки','Errors'):local('Черепа','Skulls'),g.ratingErrors,allowed,g.ratingErrors<=allowed)+
      cell(final?local('Выжить','Survive'):local('Жизни','Lives'),g.lives,0,g.lives>0)+'</div>';
    const status=g.rescued?local('♥ Спасение · максимум 3 ★','♥ Rescued · 3 ★ maximum'):
      g.overtime?local('+5 секунд · ','+5 seconds · ')+g.keptStars+' → '+g.rating+' ★':
      g.allowance?local('−5 ошибок · ','−5 errors · ')+g.mistakes+' → '+g.ratingErrors:'';
    return (g.rescued?'':checks)+(status?'<strong class="boostStatus">'+status+'</strong>':'')+
      (g.mistakes&&(g.precision||g.allowance||g.rescued)?'<small class="resultAccuracy">'+violations(g)+'</small>':'');
  }
  function targets(id,i){
    const element=$(id+'Card').querySelector('.targets');
    element.hidden=!!round?.zen;
    if(round?.winter&&id==='pause'){
      const g=round;
      element.textContent=(g.chapter===5?local('Сейчас ','Now ')+g.streak+' / '+g.winter.goal+' · '+t.comboBest+' '+g.gathered:
        g.gathered+' / '+g.winter.goal)+' · '+Math.ceil(g.time)+' '+t.sec;return;
    }
    if(round?.daily&&id==='pause'){
      element.textContent=t.best+' · '+best(round.daily.day);return;
    }
    if(continuous||id==='result'){
      const g=round;
      const boxes=ids=>'<div class="runStats">'+ids.map(([key,value])=>'<span>'+key+'<b>'+value+'</b></span>').join('')+'</div>';
      const stats=id==='help'?null:g.campaign&&g.ratingRules?
        (g.challenge?[[t.lives,g.lives],[t.time,Math.ceil(g.elapsed)+' '+t.sec],[local('Черепа','Skulls'),g.bombHits]]:null):
        g.winter?[[local('Время','Time'),g.elapsed.toFixed(1).replace('.',en()?'.':',')+' '+t.sec],
          [g.chapter===5?t.comboBest:local('В зачёт','Counted'),g.gathered],[t.lives,g.lives]]:
        [continuous?[t.wave,g.wave]:[t.totalPops,g.counters.pops],[t.comboBest,g.counters.chain],[t.bestBurst,g.bestBurst]];
      element.innerHTML=id==='help'?'<div class="eventList">'+
        Flow.events.map((key,n)=>'<span><b>'+(n+1)*5+'</b> '+t.events[key]+'</span>').join('')+'</div>':
        (stats?boxes(stats):'')+
        (g?.campaign&&g.ratingRules&&!g.challenge?ratingDetails(g):'')+
        (!continuous&&!extra&&!g.challenge&&(!g.ratingRules||g.rating<3)&&nextThreshold(g)&&g.lives?
          '<progress max="'+nextThreshold(g)+'" value="'+g.value+'"></progress>':'');
      return;
    }
    if(id==='pause'){
      const g=round,c=g.challenge;
      const first=c?[extraLabel(c.kind),c.best]:g.manual?[t.comboBest,g.value]:[t.star,g.rating+' / 5'];
      const stats=[first,[t.time,Math.ceil(g.time)+' '+t.sec],[t.lives,g.lives]];
      const task=g.config.task,goal=g.normalGoal?g.target:nextThreshold(g),done=c&&c.best>=c.goal;
      const current=c?'◆ '+extraLabel(c.kind)+' · '+(done?'✓ '+c.best:c.now)+' / '+c.goal:
        !g.ratingRules?local('Прежние правила','Previous rules'):
        t.missions[task][0]+' · '+(g.manual?g.combo:g.value)+(goal?' / '+goal:' ✓');
      const note=!g.ratingRules?'':c?t.keep:
        errorRule(task)+'<br>'+(g.mistakes?violations(g)+' · '+local('до ','up to ')+g.starLimit+' ★':finishLine(g));
      element.innerHTML='<div class="runStats">'+stats.map(([k,n])=>'<span>'+k+'<b>'+n+'</b></span>').join('')+
        '</div><div class="currentGoal">'+current+'</div><small>'+note+'</small>';
      return;
    }
    const aim=objective(i);
    if(aim.diamond){
      element.innerHTML='<h3>'+aim.goal+'</h3><p>'+aim.how+'</p><div class="ratingHelp">'+diamondNote(i)+'</div>'+
        '<small class="diamondHelp">'+local('На карте сохранено 5 ★','Saved on the map · 5 ★')+
        (progress.data.trials[i].done?local(' · ◆ получен',' · ◆ earned'):'')+'</small>';
      return;
    }
    const bonus='<div class="ratingHelp">'+ratingHelp(i)+'</div><small class="diamondHelp">'+
      (progress.count(i)===5?local('5 ★ сохранены · задание ◆ доступно','5 ★ saved · ◆ available'):
        local('◆ Задание откроется после 5 ★','◆ Finish with 5 ★ to unlock'))+'</small>';
    element.innerHTML='<h3>'+aim.goal+'</h3><p>'+aim.tip+'</p><div class="goals">'+
      levels[i].goals.map((goal,j)=>'<div><span>'+icon('star',progress.count(i)>j?'':'off')+'×'+(j+1)+'</span><b>'+goal+'</b></div>').join('')+'</div>'+
      '<small>'+t.best+' · '+progress.best(i)+'</small>'+bonus;
  }
  function diamondNote(i){
    const c=levels[i];
    if(c.task==='gold')return local('Пропуски безопасны. Нажатие мимо ★ обрывает серию ◆. Череп ещё и отнимает жизнь.',
      'Skips are safe. Tapping anything except ★ breaks the ◆ streak. A skull also costs a life.');
    if(c.extra[0]==='clean')return local('Пропуски безопасны. Промах или череп обрывает серию ◆. Каскад даёт один шаг.',
      'Skips are safe. A miss or skull breaks the ◆ streak. A cascade counts once.')+
      (c.cold?local(' Снятие брони не даёт шага.',' Cracking armor alone gives no hit.'):'');
    return local('Выполните цель ◆ и сохраните хотя бы одну жизнь до конца. Звёзды на карте сохранятся.',
      'Reach the diamond goal and keep a life until the end. Your map stars are safe.');
  }
  function drawBallGuide(){
    all('[data-ball]').forEach(el=>Art.sample(el,el.dataset.ball,retro(),retro()?0:field.skin));
  }
  function offerLesson(id,task){
    const armor=task==='frozen';
    show(id,armor||task==='chain');
    $(id).textContent=armor?local('Попробовать разбить броню','Try breaking armor'):
      local('Потренировать серию','Practice a streak');
  }
  // A tiny, untimed example uses real hits and cascades in an isolated round.
  // It never replaces the live round, touches its RNG or writes any progress.
  function lesson(){
    const demo=new Round(selected,()=>{},()=>.34),armor=demo.config.task==='frozen';
    const types=armor?['frozen','pulse','frozen']:['normal','bomb','normal'];
    const box=$('lessonBalloons'),text=$('lessonText');
    const balloons=types.map((type,i)=>demo.ball(type,100+i*100,300));
    demo.balls=balloons.slice();
    $('lessonMode').textContent=local('Пример · без таймера и наград','Practice · no timer or rewards');
    $('lessonTitle').textContent=armor?local('Снимите броню','Break the armor'):local('Два хлопка подряд','Two pops in a row');
    text.textContent=armor?local('Дважды нажмите на щит или взорвите шар в центре.','Tap a shield twice or set off the blast in the middle.'):
      local('Лопните два шара. Пропустите бомбу между ними.','Pop both balloons. Skip the bomb between them.');
    box.replaceChildren();
    if(!$('lesson').open)$('lesson').showModal();
    const buttons=balloons.map((b,i)=>{
      const el=document.createElement('button');
      el.innerHTML='<canvas aria-hidden="true"></canvas><span></span>';
      el.onclick=()=>{
        demo.input(b.x,b.y);
        const done=armor?demo.value===2:demo.combo===2||!!demo.bombHits;
        if(armor){
          text.textContent=b.type==='pulse'?
            local('Взрыв лопнул шары прямо в броне.','The blast popped the balloons through their armor.'):
            demo.balls.includes(b)?local('Броня треснула. Нажмите на этот же шар ещё раз.','Armor cracked. Tap the same balloon again.'):
            done?local('Готово! Взрыв тоже может разбить оба щита.','Well done! A blast can break both shields too.'):
            local('Шар лопнул! Теперь попробуйте взрыв в центре.','One popped! Now try the blast in the middle.');
        }else text.textContent=demo.bombHits?
          local('Череп отнимет жизнь и даст ошибку. Промах по пустому месту только обрывает серию.','A skull costs a life and counts as an error. An empty tap only resets the streak.'):
          done?local('Серия из двух! Каскад от одного нажатия дал бы только один шаг.','Two in a row! A cascade from one tap adds just one step.'):
          local('Один хлопок! Пропустите бомбу и лопните второй шар.','One pop! Skip the bomb and pop the other balloon.');
        paint(done);
        if(done)$('lessonReset').focus({preventScroll:true});
        else if(el.disabled)buttons.find((e,n)=>!e.disabled&&types[n]!=='bomb')?.focus({preventScroll:true});
      };
      box.append(el);
      return el;
    });
    function paint(done){
      buttons.forEach((el,i)=>{
        const b=balloons[i],hit=!demo.balls.includes(b),canvas=el.firstChild;
        el.disabled=done||hit;
        canvas.hidden=hit;
        const label=b.type==='frozen'?(b.shell?local('Щит','Shield'):local('Ещё раз','Tap again')):
          b.type==='normal'?local('Шар','Balloon'):t[b.type];
        el.lastChild.textContent=hit?(b.type==='bomb'?'×':'✓'):label;
        if(!hit)Art.sample(canvas,b.type,retro(),retro()?0:field.skin,0,.32,b.shell);
      });
    }
    paint(false);
    buttons[0].focus({preventScroll:true});
  }
  function guide(balls){
    show('helpBalls',balls);show('helpGoals',!balls);
    $('ballsTab').setAttribute('aria-pressed',String(balls));
    $('goalsTab').setAttribute('aria-pressed',String(!balls));
    $('helpBody').scrollTop=0;
    $('helpBody').setAttribute('aria-labelledby',balls?'ballsTab':'goalsTab');
    requestAnimationFrame(()=>{
      if(page==='help')$('helpBody').tabIndex=$('helpBody').scrollHeight>$('helpBody').clientHeight?0:-1;
    });
    if(balls&&page==='help')drawBallGuide();
  }
  function help(event){
    helpOrigin=event.currentTarget.id;
    $('goalsTab').textContent=continuous?local('Волны','Waves'):t.level+' '+config().id;
    $('ballsTab').textContent=local('Шары','Balloons');
    $('method').textContent=continuous?t.runIntro:t.tapHelp;
    const task=config().task,starsOnly=!continuous&&task==='gold',aim=objective(selected);
    offerLesson('tryHelp',!continuous&&!aim.diamond&&task);
    if(!continuous)$('method').textContent=aim.tip;
    $('feature').textContent=continuous?t.runHelp:aim.diamond?diamondNote(selected):errorRule(task)+' '+safeActions(task);
    $('tip').textContent=continuous?t.runTip:aim.diamond?local('В испытаниях ◆ бусты отключены.','Boosts are off for ◆ challenges.'):t.tip;
    const labels={normal:'+10',gold:'+50',ice:'+20 · '+t.effects.ice,
      frozen:'+25 · '+t.effects.frozen,neon:'+30',bomb:t.minus,
      bolt:'+50 · '+t.effects.bolt,heart:'+20 · '+t.effects.heart,vortex:'+20 · '+t.effects.vortex,rocket:'+30 · '+t.effects.rocket,rainbow:'+30 · '+t.effects.rainbow,pulse:'+30 · '+t.effects.pulse};
    const points=continuous||(aim.diamond?config().extra[0]==='points':['score','survive'].includes(task));
    if(!points){
      for(const type of Object.keys(labels)){
        if(type==='bomb')continue;
        labels[type]=t.effects[type]||'';
      }
      if(!aim.diamond&&task==='neon')labels.neon=local('Ромб в центре','Diamond inside');
    }
    if(!continuous&&!aim.diamond)labels.bomb=local('−1 ♥ · 1 ошибка','−1 ♥ · 1 error');
    if(starsOnly){
      labels.normal=aim.diamond?local('Сброс серии','Streak reset'):local('1 ошибка','1 error');
      labels.gold='+1';
    }
    $('types').innerHTML=Object.entries(labels).filter(([type])=>!starsOnly||['gold','bomb','normal'].includes(type)).map(([type,label])=>
      '<div><canvas aria-hidden="true" data-ball="'+type+'"></canvas><b>'+t[type]+
      '</b><small>'+label+'</small></div>').join('');
    targets('help',selected);
    guide(helpOrigin==='help');
    screen('help');
  }

  function extraLabel(kind){
    if(kind==='clean')return local('Серия','Streak');
    if(kind==='pops')return local('Шары','Balloons');
    return local('Очки','Points');
  }
  function safeActions(task){
    const safe=local('Нажатия по пустому месту и улетевшие шары не добавляют ошибок.',
      'Empty taps and escaped balloons do not count as errors.');
    if(task==='chain')return safe+local(' Начните серию заново. Лучшая серия сохранится.',
      ' Start a new streak. Your best streak is kept.');
    if(task==='survive')return safe+local(' Промах или пропущенный шар без черепа сбросит множитель.',
      ' A miss or a non-skull balloon escaping resets the multiplier.');
    return safe;
  }
  function ratingHelp(i){
    const {task}=levels[i];
    return '<b>'+ratingText()+'</b>'+errorRule(task)+' '+safeActions(task)+
      '<br>'+(task==='survive'?local('Сохраните жизнь до конца таймера.','Stay alive until time runs out.'):
        local('Полная цель завершает раунд. Когда время выйдет, вы получите звёзды за пройденные этапы.',
          'Reaching the full goal ends the round. When time runs out, you earn stars for the milestones reached.'));
  }
  function nextThreshold(g){
    let index=g.earned;
    if(g.ratingRules){
      if(index>=g.starLimit)return;
      // Aim for the next new star while it is still within reach.
      const saved=progress.count(g.level);
      if(saved<g.starLimit)index=Math.max(index,saved);
    }
    return g.config.goals?.[index];
  }
  function recordGap(value,best){
    if(value>best)return t.record;
    if(value===best)return local('Рекорд повторён','Best matched');
    return t.near+' · '+(best-value);
  }
  function finishLine(g){
    if(g.overtime)return local('+5 с · сохранено ','+5 s · kept ')+g.keptStars+' ★';
    if(g.manual&&g.combo<g.value)return t.comboBest+' '+g.value;
    if(g.config.task==='survive'&&g.value>=g.target){
      const best=progress.best(g.level);
      if(!best)return local('Играйте на рекорд','Go for a record');
      // The final's score only becomes a record if the player survives.
      return g.score>best?local('Выше рекорда','Ahead of best'):recordGap(g.score,best);
    }
    const k=Math.min(g.earned,g.starLimit);
    if(k>=g.starLimit)return g.starLimit===5?local('Цель достигнута','Goal reached'):
      local('До финиша ','To finish ')+Math.max(0,g.target-g.value);
    return local('До ','To ')+(k+1)+' ★ · '+(g.config.goals[k]-(g.manual?g.combo:g.value));
  }
  function accuracy(g){
    const cap=g.starLimit;
    $('errors').textContent=g.rescued?local('♥ Спасение · до 3 ★','♥ Rescued · up to 3 ★'):
      g.mistakes?(g.precision?local('Ошибки ','Errors '):local('Черепа ','Skulls '))+g.mistakes+local(' · до ',' · up to ')+cap+' ★':
      g.precision?local('Шар без ★ = ошибка','Non-star hit = error'):local('Череп = 1 ошибка','Skull = 1 error');
    $('errors').classList.toggle('warn',g.mistakes>0);
    $('closing').textContent=finishLine(g);
  }
  function showDiamond(g){
    const c=g.challenge,done=c.best>=c.goal,bar=$('questBar'),clean=c.kind==='clean';
    const label=clean?local('Серия','Streak'):c.kind==='points'?local('Очки','Points'):local('Шары','Pops');
    const actual=done?c.best:c.now;
    $('mission').textContent='◆ '+label+' '+actual+' / '+c.goal;
    $('points').textContent='';
    $('earned').textContent=done?'✓':'';
    title($('earned'),done?t.keep:extraLabel(c.kind));
    $('earned').classList.remove('danger');
    $('quest').classList.add('bonus');
    bar.max=c.goal;bar.value=actual;bar.setAttribute('aria-label',extraLabel(c.kind));show('questBar',!done);
    $('questText').textContent=done?local('◆ Цель взята · доживите до конца','◆ Goal met · survive to the end'):
      clean?(g.precision?local('Только ★ · пропускать можно','Only ★ · skips are safe'):
        local('Одно нажатие с хлопком — один шаг','One step per tap that pops a balloon')):
      c.kind==='points'?local('Набирайте очки · множитель до ×5','Score points · multiplier up to ×5'):
      g.config.task==='gust'?local('Лопайте в штиль и на ветру','Pop in calm air or wind'):
        local('В каскаде считается каждый шар','Every pop in a chain counts');
    $('errors').classList.remove('warn');
    $('errors').textContent=clean?t.comboBest+' '+c.best:local('На карте 5 ★','Saved 5 ★');
    $('closing').textContent=done?local('Цель достигнута ✓','Target met ✓'):t.keep;
  }
  function showMission(g,cracked){
    const c=g.challenge,bar=$('questBar'),task=g.config.task;
    let line;
    const final=task==='survive', reached=c&&c.best>=c.goal;
    show('questBar',g.normalGoal||!!c&&!reached);
    $('quest').classList.toggle('bonus',!!c);
    $('quest').classList.toggle('counting',!!(g.normalGoal&&(task==='slowPop'&&g.slow||task==='gust'&&g.wind)));
    if(g.normalGoal){
      bar.max=g.target;bar.value=g.manual?g.combo:g.value;
      bar.setAttribute('aria-label',t.missions[task][0]);
    }
    if(c){
      line='◆ '+extraLabel(c.kind)+' · '+c.now+' / '+c.goal;
      bar.max=c.goal;bar.value=c.now;bar.setAttribute('aria-label',extraLabel(c.kind));
    }else if(!g.missionRules)line=local('Сохранённая игра · прежние правила','Saved round · previous rules');
    else if(final)line=g.value>=g.target?local('Цель взята · выживите до конца','Target met · stay alive'):
      local('Набирайте очки и сохраните жизнь','Score points and stay alive');
    else if(task==='gust')line=g.wind?local('Ветер · каждый шар в зачёт','Wind · every pop counts'):local('Штиль · ждите стрелок','Calm · wait for arrows');
    else if(task==='slowPop')line=g.slow?
      '❄ '+examples.slowTime(g.slow,en())+' '+t.sec+local(' · каждый шар в зачёт',' · every pop counts'):
      local('Лопните ❄ для замедления','Pop ❄ to slow time');
    else if(task==='bonus')line=local('★ или ❄ · оба вида в общий зачёт','★ or ❄ · both count together');
    else if(g.manual)line=g.combo===0&&(g.emptyHits||g.bombHits)?
      local('Серия прервана · лучшая сохранена','Streak reset · best kept'):
      local('Одно нажатие с хлопком = один шаг','One tap that pops = one step');
    else if(g.precision)line=local('Ловите только ★','Tap only ★');
    else if(task==='frozen')line=cracked?
      local('Снова нажмите на трещину','Tap the crack again'):
      local('Щит × 2 или взрыв рядом','Tap twice or blast nearby');
    else if(task==='pops')line=local('В каскаде каждый шар в зачёт','Every pop in a chain counts');
    else if(task==='neon')line=local('Ищите шары с ромбом','Look for the diamond');
    else if(task==='ice')line=local('В зачёт идут только ❄','Only snowflakes count');
    else line=local('Лопайте подряд для множителя ×5','Pop in a row for ×5');
    $('questText').textContent=line;
  }

  const winterTips=[
    ['Ловите золотые ★','Pop gold stars'],
    ['Нажмите на щит дважды','Tap the shield twice'],
    ['Оставьте шары для молнии','Let balloons gather for lightning'],
    ['Каждое сердце в зачёт','Every heart counts'],
    ['Фейерверк заденет до трёх соседей','Fireworks hit up to three neighbours'],
    ['Попадайте подряд','Keep a streak'],
    ['Лопните ❄ для замедления','Pop ❄ to slow time'],
    ['Ловите шары с ромбом','Pop diamond balloons'],
    ['★ или щит · оба в зачёт','Stars and shields count'],
    ['Взрывайте в группе шаров','Blast a group of balloons'],
    ['Лопайте подряд для ×5','Keep a combo for ×5'],
    ['★ или щит · используйте ⚡','Collect stars and shields with ⚡']
  ];
  function winterMission(g,slowText,cracked){
    const i=g.chapter,bar=$('questBar'),slow=i===6&&g.slow>0;
    let line=winterTips[i][en()];
    if(i===1&&cracked)line=local('Ещё раз по трещине','Tap the crack again');
    if(slow)line='❄ '+slowText+' '+t.sec+local(' · каждый шар в зачёт',' · every pop counts');
    if(i===5&&g.streak<g.gathered)line=t.comboBest+' · '+g.gathered;
    if(g.emptyCasts>=3)line=local('Подождите, пока соберутся шары','Wait for a group of balloons');
    $('questText').textContent=line;
    $('quest').classList.remove('bonus');
    $('quest').classList.toggle('counting',slow);
    show('questBar',true);
    bar.max=slow?3.5:g.winter.goal;
    bar.value=slow?g.slow:g.actionCount;
    bar.setAttribute('aria-label',slow?t.slow:g.winter.name[en()]);
  }
  function hud(){
    if(round.zen)return;
    const {score,combo,lives,time,slow,wind,value,rating:earned,config:cfg}=round;
    const sec=Math.ceil(time),slowText=examples.slowTime(slow,en()),nextGoal=round.normalGoal?round.target:round.campaign?nextThreshold(round):undefined;
    const g=round, wave=g.wave;
    if(trial){
      const label=trial.size+'.'+g.counters.pops;
      if(lastHud===label)return;
      lastHud=label;
      $('rewardFx')._layout=null;
      $('number').textContent='Rev 12.05.13 • тест';
      $('mission').textContent=local('Тест','Test')+' · '+trial.size;
      $('questText').textContent=local('Молния · ','Lightning · ')+g.counters.pops+' / '+trial.size;
      $('points').textContent='';$('timer').textContent='';
      return;
    }
    const elapsed=g.elapsed;
    const close=g.recordTarget-score;
    const event=wave?g.special:'';
    const announce=wave&&elapsed<1.6?(event?t.events[event]:t.wave+' '+wave+' · '+worldName(cfg.world)):'';
    const age=g.clock-g.stageAt;
    const milestone=!g.campaign&&g.scoreTask&&g.stage>=3&&age>=0&&age<1?t.stages[g.stage]+' · '+Round.thresholds[g.stage-1]:'';
    const banner=wave&&g.clock-g.recordAt<2?t.record:
      announce||(g.finale&&sec===9?t.finale:milestone);
    if($('combo').hidden===g.scoreTask)show('combo',g.scoreTask);
    if(g.scoreTask)BalloonPop.Combo.badge($('combo'),g,t);
    else if($('combo').textContent)$('combo').textContent='';
    BalloonPop.Streak.show($('streakFx'),g,retro());
    const near=wave&&g.recordTarget&&close===0?t.equal:
      wave&&close>0&&close<=500?t.near+' · '+close:'';
    const eventLabel=event?t.events[event]+' · '+Math.ceil(Flow.bonusTime-elapsed)+' '+t.sec:'';
    const dailyMet=g.daily&&score>=g.daily.goal;
    const notice=g.clock-g.lifeAt<1.25?(g.lastLoss==='rescue'?local('♥ Спасение · до 3 ★','♥ Rescued · max 3 ★'):t.minus):
      dailyMet?(slow>0?local('На рекорд!','Go for a record!'):local('Цель взята · играйте на рекорд','Goal met · go for a record')):
      eventLabel&&near?(Math.floor(elapsed/2)%2?eventLabel:near):eventLabel||near;
    const intro=!!wave&&elapsed<1.5&&score===0&&wave===initialWave();
    const cracked=(cfg.task==='frozen'||g.chapter===1)&&g.balls.some(b=>b.type==='frozen'&&!b.shell);
    const key=[g.streak,g.emptyCasts,wave,value,score,combo,lives,sec,slowText,wind,g.misses,notice,banner,intro,g.challenge?.now,g.mastered,g.mistakes,g.emptyHits,cracked,g.closingHits,earned].join('.');
    if(key===lastHud)return;
    lastHud=key;
    $('rewardFx')._layout=null;
    $('arena').classList.toggle('runningWaves',!!wave);
    $('stats').classList.toggle('sideQuest',!!(g.daily||g.winter));
    if(g.winter){
      winterMission(g,slowText,cracked);
      $('number').textContent=g.winter.name[en()];
      $('mission').textContent=(g.chapter===0?'★ ':'')+(g.chapter===5?g.streak:g.gathered)+local(' из ',' of ')+g.winter.goal;
      $('points').textContent='';
      $('earned').textContent=local('Этап ','Stage ')+(g.chapter+1);
      $('earned').classList.remove('danger');
      title($('earned'),winterTitle()+' · '+g.winter.hint[en()]);
    }else if(g.daily){
      $('number').textContent=g.daily[t.lang];
      const chasing=dailyMet&&g.recordTarget>0;
      $('mission').textContent=chasing?'✓ '+score:score+' / '+g.daily.goal;
      $('points').textContent='';
      $('earned').textContent=chasing?recordGap(score,g.recordTarget):dailyMet?'✓':'';
      $('earned').classList.remove('danger');
      title($('earned'),t.best+' '+g.recordTarget);
    }else if(wave){
      $('number').textContent=t.wave+' '+wave;
      $('mission').textContent=t.score+' '+score;
      $('points').textContent='';
      $('earned').textContent=t.escaped+' '+g.misses+'/5';
      $('earned').classList.toggle('danger',g.misses===4);
      title($('earned'),t.penalty);
    }else if(g.challenge&&g.ratingRules){
      $('quest').classList.remove('counting');
      showDiamond(g);
    }else{
    $('earned').classList.remove('danger');
    $('number').textContent=cfg.id;
    showMission(g,cracked);
    if(g.ratingRules)accuracy(g);
    const label=!g.missionRules&&cfg.task==='gold'?t.gold:t.missions[cfg.task][0];
    $('mission').textContent=label+' '+(g.manual?g.combo:value)+(nextGoal?' / '+nextGoal:'');
    $('points').textContent='';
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
    show('sceneName',!!wave&&!banner&&!slow&&$('notice').hidden);
    $('sceneName').classList.toggle('intro',intro);
    $('sceneName').textContent=wave?(intro?t.details[g.special]||t.penalty:worldName(cfg.world)):'';
    $('notice').textContent=notice;
    $('notice').classList.toggle('warning',g.clock-g.lifeAt<1.25);
    $('gust').textContent=wind?(wind>0?'→→':'←←'):'';
    $('timer').textContent=sec+' '+t.sec;
    $('time').classList.toggle('urgent',round.finale);
    $('meter').firstElementChild.style.transform='scaleX('+sec/(g.overtime||cfg.duration)+')';
    show('slow',slow>0&&g.chapter!==6&&!(g.normalGoal&&cfg.task==='slowPop'));
    if(slow>0)$('slow').textContent=t.slow+' · '+slowText+' '+t.sec;
  }

  let openBoosts;
  const boostName=kind=>kind==='heart'?local('Запасное сердце','Spare heart'):
    kind==='time'?local('+5 секунд','+5 seconds'):
    kind==='errors'?local('−5 ошибок','−5 errors'):local('Бусты','Boosts');
  const refilled=()=>round?.campaign&&round.settled&&progress.untilRefill===5;
  function boostChips(){
    // The menu is an inventory shortcut only. The result button can affect
    // this finished attempt only and never reserves anything for a replay.
    show('pickBoost',page==='menu'&&!extra&&!continuous);
    const el=$('resultBoost'),award=page==='result'&&progress.boostOffer(round);
    el.hidden=!award;
    if(!award){
      el.replaceChildren();
      el.removeAttribute('title');
      el.removeAttribute('aria-label');
      return;
    }
    const caption=boostName('errors')+' · '+round.rating+' → '+award+' ★';
    el.innerHTML=icon('star')+'<span>'+caption+'</span>';
    title(el,local('Улучшить этот результат','Improve this result')+' · '+caption);
  }
  $('pickBoost').onclick=()=>openBoosts({shop:true});
  $('resultBoost').onclick=()=>{if(page==='result')openBoosts({result:round});};
  // No round, RNG, timer, debit or checkpoint until the single confirmation.
  const brief=$('brief');
  let stopExample;
  function showBrief(info,{goal,how,scene,goals},startRound){
    if(brief.open)return;
    $('briefInfo').textContent=info;
    $('briefGoal').textContent=goal;
    $('briefHow').textContent=how;
    const ladder=$('goalLadder');
    ladder.hidden=!goals;
    ladder.innerHTML=goals?
      goals.map((target,i)=>'<span><b>'+(i+1)+' ★</b>'+target+'</span>').join('')+
      '<small><strong>'+errorRule(scene)+'</strong>'+ratingText()+'</small>':'';
    $('continue').textContent=local('Продолжить','Continue');
    $('continue').onclick=()=>{
      if(!brief.open||locks.size)return;
      brief.close();
      stopExample?.();
      startRound();
    };
    brief.showModal();
    stopExample=examples.example($('example'),scene,retro(),retro()?0:progress.choice('material'),en(),winterScene());
  }
  brief.addEventListener('close',()=>{
    if(!brief.open){
      stopExample?.();stopExample=null;$('continue').onclick=null;
      if(winterFocus!=null&&!$('holidayPanel').open)focusWinter(null);
    }
  });
  function start(i,confirmed=false) {
    if(!continuous&&!progress.open(i))return home();
    if(!continuous&&!trial&&!confirmed){
      const cfg=levels[i];
      const finish=cfg.task==='survive'||diamondMode(i)?
        local('До конца таймера','Survive the timer'):local('Цель = финиш','Finish at target');
      const info=t.level+' '+cfg.id+' · '+cfg.duration+' '+t.sec+' · '+finish;
      return showBrief(info,objective(i),()=>start(i,true));
    }
    selected=i;
    equip();
    const wave=initialWave();
    round=continuous?Round.endless(effect,progress.data.bestRun,Math.random,wave):new Round(i,effect);
    if(!continuous&&!trial)round.startChallenge(progress.count(i),diamondMode(i));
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
    if(round.winter&&round.won)return end();
    const cfg=round.config;
    offerLesson('tryPause',round.campaign&&round.missionRules&&!round.challenge&&cfg.task);
    $('pausedLevel').textContent=worldName(cfg.world)+' · '+(continuous?t.wave+' '+round.wave:cfg.id);
    $('pauseTip').textContent=continuous?(t.details[round.special]||t.penalty)+' '+t.best+' · '+
      Math.max(progress.data.bestRun,round.score):round.campaign&&round.missionRules?
        objective(round.level,round.challenge&&round.ratingRules?5:0).tip:t.tapHelp;
    if(round.winter){
      $('pausedLevel').textContent=Winter.groups[en()][Math.floor(round.chapter/3)]+' · '+round.winter.name[en()];
      $('pauseTip').textContent=round.winter.hint[en()];
    }else if(extra){
      $('pausedLevel').textContent=round.zen?'Zen':round.daily[t.lang];
      $('pauseTip').textContent=round.zen?zenName():(en()?round.daily.description:round.daily.info)+' '+t.score+' · '+round.score+' / '+round.daily.goal;
    }
    show('restart',!round.zen);
    $('restart').querySelector('span').textContent=local('Заново','Restart');
    targets('pause',selected);
    screen('pause');
  }
  function pause() {
    if(page!=='game'||round.waiting)return;
    if(trial)return stopTrial(true);
    checkpoint();
    showPause();
  }
  function resume() {
    if (page!=='pause') return;
    screen('game');
    audio.unlock();
  }
  function exitPause(restart){
    if(page!=='pause'||locks.size)return;
    if(round.zen||(!round.score&&!round.bombHits&&!round.emptyHits&&!round.wrongHits&&round.clock<5))return finishExit(restart);
    const dialog=$('abandon');
    $('abandonTitle').textContent=restart?local('Начать заново?','Start over?'):local('Выйти в меню?','Return to menu?');
    $('abandonNote').textContent=round.wave?
      local('Текущий забег завершится. Рекорд сохранится.','This run will end. Your best score will be saved.'):
      local('Текущая попытка прервётся. Прошлые результаты сохранятся.','This attempt will end. Previous results will be kept.');
    $('cancelAbandon').textContent=local('Отмена','Cancel');
    $('confirmAbandon').textContent=restart?local('Заново','Restart'):t.home;
    $('confirmAbandon').onclick=()=>{dialog.close();finishExit(restart);};
    dialog.showModal();
  }
  function finishExit(restart){
    if(!restart)return home();
    if(round.wave){progress.rememberRun(round.score);progress.collect(round);}
    if(round.winter)startWinter(round.chapter);
    else if(round.daily)startExtra(round.daily.day);
    else start(selected);
  }
  function home() {
    winterFocus=null;
    if(round?.winter)progress.store(null,'.winterRound');
    if(round?.wave){progress.rememberRun(round.score);progress.collect(round);}
    if(!extra)progress.store(null,'.round');
    if(previousMode){
      ({extra,continuous}=previousMode);
      previousMode=null;
    }
    round=null;
    style();
    screen('menu');
  }
  let campaignSummary;
  function end() {
    if(page!=='game')return;
    if(!trial&&round.waiting){
      sync();checkpoint();hud();field.draw(round,retro());
      openBoosts(round.canRevive?{rescue:round}:{time:round});
      return;
    }
    finishRound();
  }
  function finishRound(){
    if (page!=='game') return;
    prizeOffer=null;
    $('back').className='secondary';
    $('back').textContent=t.home;
    $('resultCard').classList.toggle('winterResult',!!round.winter);
    show('retry',true);show('back',true);
    for(const id of ['winterNext','treeCard','seasonReward','diamondResult','tryResult'])show(id,false);
    if(round.winter)return finishWinter();
    if(round.daily)return finishDaily();
    $('retry').querySelector('span').textContent=t.retry;
    show('worldRoute',false);show('rewards',true);
    if(round.campaign)progress.settleBoost(round);
    const {level,value,rating:count,config:cfg}=round;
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
      progress.collect(round);
      const badge=rewards(previous,total);
      targets('result',0);
      show('next',false);
      $('retry').className='primary';
      hud();screen('result');
      celebrate({badge,record:won});
      return;
    }
    const w=cfg.world,wasOpen=progress.worldOpen(w+1);
    const previousStars=progress.count(level),unlocked=previousStars===5,hadDiamond=progress.data.trials[level].done;
    const record=progress.finish(level,value,round.mastered,round.missionRules,count,!round.ratingRules);
    progress.collect(round);
    campaignSummary={previous,total,wasOpen,previousStars,unlocked,hadDiamond,record};
    showCampaignResult();
  }
  // Repaint from the original pre-round milestones after a late upgrade.
  // Never finish the round twice or increment its refill counter twice.
  function showCampaignResult(){
    const {previous,total,wasOpen,previousStars,unlocked,hadDiamond,record}=campaignSummary;
    const {level,lives,value,rating:count,config:cfg}=round,w=cfg.world;
    show('worldRoute',false);
    const newWorld=!wasOpen&&progress.worldOpen(w+1);
    // The last missing level may be in an earlier world.
    const completed=!previousStars&&count>0&&levels.every((_,i)=>progress.count(i)>0);
    const last=level===levels.length-1;
    const canNext=count>0 && !completed && !last && progress.open(level+1);
    $('resultLevel').textContent=worldName(w)+' · '+cfg.id;
    $('resultTitle').textContent=!count?(lives?t.out:t.lost):completed?t.finish:
      !lives?local('Цель выполнена!','Goal reached!'):newWorld?t.unlocked:count===5?t.perfect:t.won;
    $('resultStars').innerHTML=rating(count);
    title($('resultStars'),t.star+' '+count+'/5');
    const final=cfg.task==='survive';
    const metric=cfg.task==='slowPop'?local('При замедлении','While slowed'):round.precision?local('Шары со звездой','Star balloons'):round.manual?t.comboBest:
      cfg.task==='gold'?t.gold:t.missions[cfg.task][0];
    $('resultScore').textContent=final||cfg.task==='score'?t.score+' '+round.score:
      metric+' · '+(round.normalGoal?Math.min(value,round.target)+' / '+round.target:value);
    const personalBest=round.missionRules?progress.best(level):progress.records[level];
    const summary=round.goalMet?[local('Финиш за ','Finished in ')+round.elapsed.toFixed(1).replace('.',en()?'.':',')+' '+t.sec]:record?[t.record]:personalBest?[t.best+' '+personalBest]:[];
    const c=round.challenge;
    let diamond='';
    if(round.mastered)diamond=hadDiamond?local('◆ Задание выполнено','◆ Challenge complete'):local('◆ Ромб получен','◆ Diamond earned');
    else if(c)diamond='◆ '+extraLabel(c.kind)+' · '+c.best+' / '+c.goal+
      (c.best>=c.goal&&!lives?local(' · Выживите',' · Survive'):'');
    else if(!unlocked&&count===5){
      const [kind,goal]=cfg.extra;
      const task=extraLabel(kind)+' · '+goal;
      diamond=local('◆ Новое задание','◆ New challenge')+' · '+task;
    }
    show('diamondResult',!!diamond);
    $('diamondResult').textContent=diamond;
    $('diamondResult').dataset.fresh=String((!unlocked&&count===5)||(round.mastered&&!hadDiamond));
    if(final&&!lives)summary.push(local('В финале мира сохраните хотя бы одну жизнь','Keep at least one life in a world final'));
    else if(!lives&&count){
      summary.unshift(local('Вы сохранили ','You kept ')+count+' ★');
      if(round.ratingRules&&count===3)summary.push(local('Для 4–5 ★ сохраните жизнь','Keep a life to earn 4–5 ★'));
    }
    else if(!count)summary.unshift(t.need+' · '+(cfg.goals[0]-value));
    else if(count<5&&(!round.ratingRules||count<3))summary.push(t.more+' · '+(cfg.goals[count]-value));
    else if(!round.rescued&&count<5&&round.earned===count)summary.push(local('До ','To ')+(count+1)+' ★ · '+(cfg.goals[count]-value));
    else if(!round.rescued&&count<round.earned&&round.ratingErrors){
      const why=round.precision&&round.wrongHits?
        (round.bombHits?local('Череп и шары без ★','Skulls and non-star hits'):local('Нажатие на обычный шар','Regular balloon hit')):
        local('Попадание по черепу','Skull hit');
      summary.push(why+' · '+local('максимум ','max ')+round.starLimit+' ★');
    }
    const gap=cfg.slot===4&&!last&&!progress.worldOpen(w+1)?gate-progress.worldStars(w):0;
    if(gap)summary.push(local('До нового мира ещё ','Next world needs ')+gap+' ★');
    $('summary').textContent=summary.join(' · ');
    if(c&&round.ratingRules){
      // A ◆ run has its own success condition even when this attempt earns
      // zero ordinary stars. The five stored stars are never at risk.
      $('resultTitle').textContent=round.mastered?
        (hadDiamond?local('Задание ◆ выполнено!','◆ Challenge complete!'):local('Ромб получен!','Diamond earned!')):
        local('Задание ◆ не выполнено','◆ Challenge incomplete');
      $('diamondResult').textContent='◆ '+extraLabel(c.kind)+' · '+c.best+' / '+c.goal;
      show('resultStars',false);
      $('resultScore').textContent=round.mastered?'':
        !lives?local('Нужно было дожить до конца','Survive to the end'):
        local('Не хватило · ','Short by ')+(c.goal-c.best);
      $('summary').textContent=local('На карте сохранено 5 ★','Saved on the map · 5 ★')+
        (hadDiamond&&!round.mastered?local(' и ◆',' and ◆'):'');
      title($('resultStars'),$('summary').textContent);
    }
    const badge=rewards(previous,total);
    if(!c&&diamond)show('diamondResult',false);
    targets('result',level);
    offerLesson('tryResult',!c&&count<5&&round.missionRules&&cfg.task);
    show('next',canNext);
    if(canNext)$('next').querySelector('span').textContent=(cfg.slot===4&&newWorld?t.nextWorld:t.level)+' '+levels[level+1].id;
    const twoRoutes=canNext&&cfg.slot===3&&w<4&&progress.worldOpen(w+1);
    $('next').classList.toggle('twoRoutes',twoRoutes);
    if(twoRoutes){
      const names=local(['Завершить долину','Завершить побережье','Завершить город','Завершить горы'],
        ['Finish the valley','Finish the seaside','Finish the city','Finish the peaks']);
      $('next').querySelector('span').textContent=levels[level+1].id+' · '+names[w];
    }
    if(completed){
      $('back').className='primary';
      $('back').textContent=retro()?t.home:local('К карте','Back to map');
    }else if((newWorld&&cfg.slot!==4)||twoRoutes){
      $('worldRoute').textContent=t.nextWorld+' · '+worldName(w+1);
      show('worldRoute',true);
    }else if(gap&&count){
      $('worldRoute').textContent=local('Улучшить результат · ','Improve level ')+levels[progress.suggest(w)].id;
      show('worldRoute',true);
    }
    $('retry').className=canNext||completed?'secondary':'primary';
    $('retry').querySelector('span').textContent=!unlocked&&progress.count(level)===5&&!hadDiamond&&!round.mastered?
      local('К заданию ◆','Play for ◆'):t.retry;
    hud();
    screen('result');
    if(!c||!round.ratingRules||round.mastered)celebrate({world:newWorld,badge,stars:round.mastered?5:count});
  }
  let idleFeedback;
  function playFeedback(kind,count){
    if(!kind||!audio.feedbackVolume||progress.data.muted||locks.size||document.hidden)return;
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
  function again(i) {
    if(page!=='result'||locks.size||(!continuous&&!progress.open(i)))return;
    start(i);
  }
  // Переход меняет только пейзаж. Таймер, шары и комбо идут непрерывно.
  let preparedWave=0;
  function updateWorld(){
    if(lastWorld!==round.config.world){
      lastWorld=round.config.world;
      document.body.classList.toggle('dark',round.config.night);
      landscape(round.scene,false,1350);
    }
    if(!retro()&&winterScene()&&round.wave%3===0&&round.time<5&&preparedWave!==round.wave){
      preparedWave=round.wave;
      const next=Flow.waveConfig(round.wave+1).world;
      BalloonPop.sceneryImage(BalloonPop.sceneryFile(winterStyle,next,innerWidth>=innerHeight,true));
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
    }else if((!extra||round.winter)&&!trial&&Math.ceil(round.time)!==lastSavedSecond)checkpoint();
    if(round.wave)updateWorld();
    if(!winterScene()||!winterMusic)music.update(round,retro(),progress.data.music);
    air.update(winterScene()?3:round.config.world,progress.data.music,retro());
    scenery.wind=round.wind;
    scenery.busy=round.bursts.length>=12||round.waves.length>=12;
    field.draw(round,retro());
    hud();
    if(!round.zen&&!retro())BalloonPop.Special.rewards($('rewardFx'),pad,round,false,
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
  $('pickBoost').innerHTML=icon('heart')+'<span>'+boostName('')+'</span>';
  title($('pickBoost'),local('Бусты · запас и пополнение','Boosts · stock and refills'));
  openBoosts=BalloonPop.Boosts({progress,local,icon,boostName,retro,missions:t.missions,blocked:()=>locks.size>0,
    upgraded(){lastHud='';showCampaignResult();},
    rescued(){
      lastHud='';
      round.labels=round.labels.filter(entry=>!entry.bad);
      hud();field.draw(round,retro());focusOn('field');audio.unlock();sync();
    },
    decline:finishRound
  });
  decorated=mayDecorate()&&progress.load('.festive')===true;
  const winterSetting=progress.load('.winterStyle');
  winterStyle=[0,1,2].includes(winterSetting?.index)?winterSetting.index:decorated?progress.data.backdrop:0;
  const winterAudio=progress.load('.winterMusic');
  winterMusic=winterAudio?.enabled!==false;
  if(Number.isFinite(winterAudio?.volume))winterVolume=Math.min(100,Math.max(0,winterAudio.volume));
  audio.sounds=progress.data.sounds;
  equip();
  style();
  const requested=platform.preview&&new URLSearchParams(location.search).get('level');
  const testLevel=levels.findIndex(l=>l.id===requested);
  selected=testLevel<0?(platform.preview?12:progress.initialLevel):testLevel;
  let lastDay=modes.today();
  setInterval(()=>{
    const today=modes.today();
    if(today===lastDay)return;
    lastDay=today;
    if(page==='menu'){
      if($('holidayPanel').open){
        if(mayDecorate())holidayPanel();else $('holidayPanel').close();
      }
      select(selected);syncHoliday();
    }
    if($('archive').open)listDays();
  },30000);
  const savedZen=progress.load('.zen');
  if(savedZen&&[0,1,2,3,4].includes(savedZen.world)&&[0,1,2].includes(savedZen.speed))calm=savedZen;
  for(const id of ['campaign','endless','daily','zen'])$(id).onclick=()=>{
    extra=['daily','zen'].includes(id)?id:'';
    continuous=id==='endless';select(selected);
    syncHoliday();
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
  const trackGroup=()=>winterScene()&&winterMusic?local('Музыка без зимней темы','Music outside winter'):local('Музыка · Modern','Music · Modern');
  function snowControls(){
    show('snowAudio',winterScene());
    $('trackTitle').textContent=trackGroup();
    if(!winterScene())return;
    const muted=progress.data.muted||!progress.data.music;
    $('snowTitle').textContent=local('Зимняя музыка','Winter music')+(muted?local(' · звук выключен',' · muted'):'');
    $('snowMusic').textContent=(winterMusic?'✓ ':'')+local('Тихий снег','Quiet Snow')+
      (winterMusic?'':local(' · выкл.',' · off'));
    $('snowMusic').setAttribute('aria-pressed',String(winterMusic));
    $('snowVolume').textContent=local('Громкость','Volume');
    $('snowRange').value=winterVolume;
    $('snowPercent').value=winterVolume+'%';
  }
  function soundSettings(){
    $('feedbackTitle').textContent=local('Интерфейс и награды','Interface & rewards');
    $('feedbackVolume').value=audio.feedbackVolume;
    $('feedbackValue').textContent=audio.feedbackVolume+'%';
    const labels=local(['Кнопка','Звёзды','Значок','Новый мир','Испытание','Рекорд'],
      ['Button','Stars','Badge','New world','Challenge','Record']);
    $('feedbackChoices').innerHTML=['tap','stars','badge','world','daily','best'].map((kind,i)=>
      '<button data-feedback="'+kind+'">'+labels[i]+'</button>').join('');
    airControls();
    snowControls();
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
    syncHoliday();
    $('soundPanel').scrollTop=0;
    all('#specialSounds button').forEach(b=>Art.sample(b.firstChild,b.dataset.test,false,retro()?0:field.skin));
    motion.enter($('soundPanel'),0,8);
  }
  $('soundOpen').onclick=soundSettings;
  $('soundExit').onclick=$('soundClose').onclick=()=>{$('soundPanel').close();sync();};
  $('soundPanel').onclose=()=>{stopPreview();if(page==='menu')sync();};
  $('soundPanel').addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(!button||button.disabled||button.id==='soundClose'||button.id==='soundExit'||button.id==='snowMusic')return;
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
      $('trackTitle').textContent=trackGroup();
      try{localStorage.setItem(trackKey,track);}catch{}
      all('#tracks button').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
      $('tracks').lastElementChild.textContent=track==='shuffle'?local('Следующая ↻','Next ↻'):trackNames().at(-1);
      if(progress.data.muted||locks.size)return;
      if(!progress.data.music){$('soundHint').textContent=local('Выбор сохранён. Включите музыку кнопкой с нотой.','Saved. Enable music with the note button.');return;}
      audio.silence(false);audio.unlock();
      previewTimer=setInterval(()=>{
        if(audio.silent||!$('soundPanel').open){stopPreview();return;}
        const label=track==='shuffle'?local('Играет · ','Playing · ')+trackNames()[BalloonPop.Music.tracks.indexOf(music.track)]:trackGroup();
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
  function backdropNames(snow){
    return snow?local(['Снежный вечер','Рассвет','Сияние'],['Snowy dusk','Sunrise','Aurora']):
      local(['Игрушечный мир','Бумажный театр','Свет и воздух'],['Toy world','Paper theatre','Light and air']);
  }
  function showBackdrop(){
    $('soundOpen').textContent=local('Звуки','Sounds');
    const snow=winterScene(),i=snow?winterStyle:progress.data.backdrop;
    $('backdropName').textContent=local('Фон · ','Scene · ')+backdropNames(snow)[i];
    title($('backdrop'),$('backdropName').textContent);
  }
  function sceneChoices(){
    const snow=winterScene(),current=snow?winterStyle:progress.data.backdrop;
    const world=levels[scene()].world,wide=innerWidth>=innerHeight;
    const panel=$('scenes'),grid=$('sceneChoices');
    $('scenesTitle').textContent=snow?local('Зимний фон','Winter scenery'):local('Фон игры','Game scenery');
    grid.replaceChildren();
    backdropNames(snow).forEach((label,i)=>{
      const button=document.createElement('button'),pic=document.createElement('canvas'),name=document.createElement('span');
      const preview=document.createElement('div'),status=document.createElement('small');
      preview.append(pic,status);
      preview.setAttribute('aria-hidden','true');
      pic.width=300;pic.height=260;pic.setAttribute('aria-hidden','true');
      button.dataset.style=i;
      button.setAttribute('aria-pressed',String(i===current));
      name.textContent=label;
      button.append(preview,name);grid.append(button);
      const file=BalloonPop.sceneryFile(i,world,wide,snow);
      function paint(){
        if(!panel.open||!button.isConnected)return;
        const image=BalloonPop.sceneryImage(file,paint);
        status.hidden=!!image;
        status.textContent=image===null?local('Загрузка…','Loading…'):image===false?local('Недоступно','Unavailable'):'';
        button.setAttribute('aria-busy',String(image===null));
        button.setAttribute('aria-label',image?label:label+' · '+status.textContent);
        button.disabled=!image;
        if(!image)return;
        const c=pic.getContext('2d');
        // Paint at the screen's orientation so a preview reuses the loaded sheet.
        const w=wide?310:270,h=wide?260:300;
        c.setTransform(pic.width/w,0,0,pic.height/h,0,0);
        if(snow)BalloonPop.WinterSky.paint(c,{w,h,world,winter:{variant:i},menu:false,refresh:paint});
        else BalloonPop.backgrounds(i,w,h,world,c,paint);
      }
      button.onclick=()=>{
        if(snow){winterStyle=i;progress.store({index:i},'.winterStyle');}
        else progress.settings({backdrop:i});
        panel.close();showBackdrop();redraw();
      };
      paint();
    });
    grid.querySelector('[aria-pressed="true"]:enabled')?.focus({preventScroll:true});
  }
  $('backdrop').onclick=()=>{
    $('scenes').showModal();sceneChoices();
    motion.enter($('scenes'),0,8);
  };
  $('scenesClose').onclick=()=>$('scenes').close();
  all('[data-theme]').forEach(el=>{ el.onclick=()=>{
    progress.settings({theme:el.dataset.theme});
    if(!retro()&&!progress.data.muted)audio.prepare();
    style(); renderMenu(); redraw(); sync();
  }; });
  $('play').onclick=()=>{
    if (page!=='menu' || locks.size) return;
    const route=!extra&&!continuous&&progress.route(selected);
    if(route){
      select(route.to);
      if(!retro())motion.enter($('journey'),0,8);
      focusOn('play');
      return;
    }
    platform.fullscreen();
    if(extra)startExtra();else start(selected);
  };
  for(const key of ['starMode','diamondMode'])$(key).onclick=()=>{
    if(page!=='menu'||progress.count(selected)!==5)return;
    progress.store(key==='starMode'?'stars':'diamond','.goal.'+selected);
    renderMenu();
  };
  $('waveHelp').onclick=$('help').onclick=$('target').onclick=help;
  for(const id of ['tryHelp','tryPause','tryResult','lessonReset'])$(id).onclick=lesson;
  $('lessonClose').onclick=()=>$('lesson').close();
  $('lesson').onclose=()=>$('lessonBalloons').replaceChildren();
  $('ballsTab').onclick=()=>guide(true);
  $('goalsTab').onclick=()=>guide(false);
  $('music').onclick=()=>{
    progress.settings({music:!progress.data.music});
    muteIcon();audio.music(progress.data.music);syncHoliday();
  };
  $('close').onclick=$('ok').onclick=()=>screen('menu');
  $('quietPause').onclick=$('pause').onclick=pause;
  $('resume').onclick=resume;
  $('cancelAbandon').onclick=()=>$('abandon').close();
  $('restart').onclick=()=>exitPause(true);
  $('leave').onclick=()=>exitPause(false);
  $('back').onclick=home;
  $('retry').onclick=()=>round.winter?startWinter(round.chapter):round.daily?startExtra(round.daily.day):again(selected);
  $('next').onclick=()=>again(selected+1);
  $('worldRoute').onclick=()=>{
    const w=round.config.world;
    if(progress.worldOpen(w+1))return again((w+1)*5);
    selected=progress.suggest(w);home();
  };
  $('mute').onclick=()=>{
    progress.settings({muted:!progress.data.muted});
    if(!retro()&&!progress.data.muted)audio.prepare();
    muteIcon(); sync();
    if (playing) audio.unlock();
  };
  window.addEventListener('keydown',e=>{
    if (document.querySelector('dialog[open]'))return;
    if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || locks.size) return;
    if(e.code==='Escape'&&page!=='menu'){e.preventDefault();back();return;}
    if(e.code==='KeyP'&&(page==='pause'||page==='game'))return back();
    if(e.code==='KeyM'&&!$('tools').hidden)return $('mute').click();
    if(e.code==='Tab'&&['help','pause','result'].includes(page)){
      const items=all('#tools button,#'+page+'Card :is(button,[tabindex="0"])').filter(b=>b.getClientRects().length&&!b.disabled&&!b.closest('[inert]'));
      const first=items[0],last=items.at(-1);
      if(!first||!items.includes(e.target)||(e.shiftKey?e.target===first:e.target===last)){
        e.preventDefault();(e.shiftKey?last:first)?.focus();
      }
      return;
    }
    if(e.target.tagName!=='BUTTON'||!['ArrowLeft','ArrowRight'].includes(e.code))return;
    const group=e.target.closest('#levels,.toggle');
    if(!group)return;
    const buttons=[...group.querySelectorAll('button:not(:disabled):not([hidden])')],n=buttons.indexOf(e.target);
    if(n<0)return;
    e.preventDefault();
    const target=buttons[(n+(e.code==='ArrowRight'?1:-1)+buttons.length)%buttons.length];
    target.focus();target.click();
  });
  const pad=$('field');
  pad.addEventListener('pointerdown',e=>{
    if(!playing||trial||e.button!==0)return;
    e.preventDefault();
    const rect=pad.getBoundingClientRect();
    const record=round.newBest;
    const hit=round.input((e.clientX-rect.left)*round.w/rect.width,(e.clientY-rect.top)*round.h/rect.height);
    if(field.teach&&hit?.type==='pulse'&&hit.pull){
      progress.store(true,'.pairLearned');
      field.teach=false;
    }
    if(round.ended||round.winter&&round.won&&Art.reduced)return end();
    if(!record&&round.newBest)progress.rememberRun(round.score);
    hud();
    // Coalesce rapid taps. Pause, page hide and the one-second checkpoint flush immediately.
    if((!extra||round.winter)&&!pendingSave)pendingSave=setTimeout(checkpoint,120);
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
        redraw();if($('studio').open)display();if($('scenes').open)sceneChoices();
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
  const winterSave=!diagnostic&&progress.load('.winterRound');
  const winterRound=winterSave&&Winter.Session.restore(winterSave.state,winterTier(),effect);
  if(winterRound){
    const from=winterSave.from;
    previousMode={extra:['daily','zen'].includes(from?.extra)?from.extra:'',continuous:from?.continuous===true};
    extra='winter';continuous=false;round=winterRound;chapter=round.chapter;
    if(round.won){screen('game');end();}else showPause();
  }else if(suspended){
    round=suspended;
    if(round.campaign)round.initialStars=progress.count(round.level);
    continuous=!!round.wave;
    if(!continuous)selected=round.level;
    if(round.waiting){screen('game');end();}
    else showPause();
  }else screen('menu');
  if(diagnostic)measure();
  else if(platform.preview&&page==='menu'&&new URLSearchParams(location.search).get('winter')==='1')openWinter(winterTier());
  platform.ready();
  if(!retro()&&!progress.data.muted)audio.prepare();
})();
