// Local demo only. A single modal keeps the origin of a shop visit, including
// a frozen, zero-life round. No shop action consumes a boost on the player's behalf.
BalloonPop.Boosts=options=>{
  'use strict';
  const {progress,local,icon,boostName,retro,blocked,upgraded,rescued,decline}=options;
  const $=id=>document.getElementById(id);
  const dialog=$('boostPicker'),seconds=5,pack=BalloonPop.Progress.packSize;
  const set=(id,text)=>{$(id).textContent=text;};
  const back=local('Назад','Back'),cancel=local('Отмена','Cancel');
  let context,view,origin,clipFrame,pressed,armTimer;
  // The field consumes pointerdown, but mobile browsers can send its click
  // to a newly opened button under the finger. Only a fresh press may act.
  dialog.addEventListener('pointerdown',e=>{pressed=e.target.closest('button');});
  dialog.addEventListener('pointercancel',()=>{pressed=null;});
  dialog.addEventListener('click',e=>{
    if(e.detail&&(!pressed||e.target.closest('button')!==pressed)){
      e.preventDefault();e.stopPropagation();
    }
    pressed=null;
  },true);
  function show(id,title,info,receipt=''){
    cancelAnimationFrame(clipFrame);
    pressed=null;
    clearTimeout(armTimer);
    const panel=$(id);
    panel.inert=(id==='boostRescue'||id==='boostTime')&&!dialog.open;
    if(panel.inert)armTimer=setTimeout(()=>{panel.inert=false;},260);
    view=id;
    for(const section of dialog.querySelectorAll('section'))section.hidden=section.id!==id;
    set('boostTitle',title);
    set('boostRule',info);
    set('boostReceipt',receipt);
    $('boostReceipt').hidden=!receipt;
    if(!dialog.open)dialog.showModal();
    $('boostTitle').focus({preventScroll:true});
    dialog.scrollTop=0;
  }
  function close(){
    cancelAnimationFrame(clipFrame);
    view=origin=context=null;
    dialog.close();
  }
  function review(receipt=''){
    const {result:g,award}=context,n=progress.available('errors');
    const change=g.rating+' → '+award+' ★';
    $('upgradeStars').innerHTML=Array.from({length:5},(_,i)=>icon('star',i>=award?'off':i>=g.rating?'added':'')).join('');
    set('upgradeCost',n?local('Зарядов останется · ','Charges left after use · ')+(n-1):
      local('Зарядов нет. Можно получить в магазине.','Out of charges. Get one in the shop.'));
    set('useNow',n?local('Применить за 1 заряд','Use 1 charge'):local('Получить буст','Get a boost'));
    set('skipBoost',local('Оставить ','Keep ')+g.rating+' ★');
    show('boostReview',boostName('errors')+' · '+change,
      (g.precision?local('Черепа и шары без ★','Skulls and non-star hits'):local('Попадания по черепам','Skull hits'))+
      local('. Ошибки для звёзд · ','. Errors for stars · ')+g.mistakes+' → '+g.discountedErrors,
      receipt);
  }
  function rescue(receipt=''){
    const g=context.rescue,n=progress.available('heart');
    const saved=progress.count(g.level),forRecord=saved>=3;
    // At zero lives a final has a provisional value of zero. Rescue keeps the score.
    // A skull resets the current streak, but not the best one earned this round.
    const final=g.config.task==='survive';
    const label=g.manual?local('Лучшая серия','Best streak'):options.missions[g.config.task][0];
    const goal=label+' '+(final?g.score:g.value)+' / '+g.target;
    const notes=[];
    if(g.manual)notes.push(local('Серия начнётся с нуля.','The streak starts over.'));
    if(forRecord){
      notes.push(local('На карте останется '+saved+' ★.','You keep '+saved+' ★ on the map.'));
      // Ordinary goals can end the attempt before a higher record is possible.
      notes.push(!final&&progress.best(g.level)>=g.target?
        local('Продолжить для тренировки?','Continue for practice?'):
        local('Продолжить ради рекорда?','Play on for a new best?'));
    }else if(final)notes.push(local('Сохраните жизнь до конца.','Stay alive until time runs out.'));
    $('heartStock').innerHTML=icon('heart')+'<span>'+boostName('heart')+' ×'+n+'</span>';
    set('rescueLimit',local('Вернётся 1 жизнь. За попытку максимум 3 ★.',
      'Restore 1 life. Up to 3 ★ this round.'));
    set('rescueNote',notes.join(' '));
    $('rescueNote').hidden=!notes.length;
    $('useHeart').className=forRecord?'secondary':'primary';
    $('skipHeart').className=forRecord?'primary':'secondary';
    set('useHeart',n?local('Продолжить за 1 ♥','Continue for 1 ♥'):local('Получить сердце','Get a heart'));
    set('skipHeart',local('Завершить попытку','End attempt'));
    show('boostRescue',local('Жизни закончились','Out of lives'),
      goal+' · '+Math.ceil(g.time)+local(' с · пауза',' s · paused'),receipt);
  }
  function moreTime(receipt=''){
    const g=context.time,n=progress.available('time'),next=g.timeOffer;
    if(!next){close();decline();return;}
    $('timeStock').innerHTML=icon('time')+'<span>'+boostName('time')+' ×'+n+'</span>';
    set('timeRule',g.rating?local('Уже есть ','You keep ')+g.rating+local(' ★. Эти звёзды сохранятся.',' ★ even if you miss.'):
      local('Продолжите с того же места.','Resume right where you stopped.'));
    set('useTime',n?local('Ещё 5 с за 1 заряд','Play 5 s for 1 charge'):local('Получить буст','Get a boost'));
    set('skipTime',g.rating?local('Оставить ','Keep ')+g.rating+' ★':local('Завершить попытку','End attempt'));
    show('boostTime',local('Время вышло','Time’s up'),
      local('До ','For ')+next.stars+' ★ · '+(g.manual?g.combo:g.value)+' / '+next.goal+
      local(' · осталось ',' · need ')+next.need+(g.manual?local(' подряд',' in a row'):''),receipt);
  }
  const kinds=['heart','time','errors'];
  function stock(added=false){
    return kinds.map(k=>{
      const qty=added?'+'+pack:'×'+progress.available(k);
      const note=k==='heart'?local('Нет жизней','Out of lives'):k==='time'?local('Чуть не успели','Near a goal'):
        local('Спишет до 5 ошибок для ★','Forgive up to 5 errors for ★');
      return '<span><b>'+icon(k==='errors'?'star':k)+qty+'</b>'+boostName(k)+
        (added?'':'<small>'+note+'</small>')+'</span>';
    }).join('');
  }
  function shop(receipt=''){
    $('storeStock').innerHTML=stock();
    const n=progress.untilRefill;
    set('refill',local('Бесплатно по 1 заряду через '+n+' '+BalloonPop.Briefing.form(n,'попытку','попытки','попыток')+' в кампании.',
      'One of each free in '+n+(n===1?' campaign attempt.':' campaign attempts.')));
    const card=$('showPack');
    card.querySelector('b').textContent=local('Купить пакет','Buy a pack');
    card.querySelector('small').textContent=local('По '+pack+' зарядов каждого буста','Get '+pack+' of each boost');
    set('videoLabel',local('1 заряд за рекламу · ','1 charge per ad · ')+seconds+local(' с',' s'));
    const only=origin===review?'errors':origin===rescue?'heart':origin===moreTime?'time':'';
    for(const kind of kinds){
      const button=$(kind==='heart'?'watchHeart':kind==='time'?'watchTime':'watchErrors');
      button.hidden=!!only&&kind!==only;
      button.querySelector('span').textContent=boostName(kind);
    }
    set('storeBack',origin===shop?local('Готово','Done'):back);
    show('boostStore',local('Магазин бустов','Boost shop'),
      local('Демо · Без списания денег и реальной рекламы.','Demo · No real payments or ads.'),receipt);
  }
  function packPreview(){
    $('packItems').innerHTML=stock(true);
    set('confirmPack',local('Подтвердить покупку','Confirm purchase'));
    set('cancelPack',cancel);
    show('boostPack',local('Пакет бустов','Boost pack'),
      local('Тестовая покупка. Деньги не спишутся.','Test purchase. No money will be charged.'));
  }
  function grant(source,kind){
    const ok=progress.grantDemo(source,kind);
    const gained=source==='pack'?local('Начислено по '+pack+' зарядов','+'+pack+' of each boost'):
      boostName(kind)+local(' · +1 заряд',' · +1 charge');
    origin(ok?'✓ '+gained:local('Запас полон','Stock full'));
  }
  function video(kind){
    set('cancelClip',local('Прервать просмотр','Stop watching'));
    show('boostVideo',local('Деморолик','Demo ad'),
      local('Досмотрите до конца, чтобы получить один заряд «','Watch to the end for one “')+
      boostName(kind)+local('».','” charge.'));
    const art=BalloonPop.Art,tiles=[...$('clipScene').children];
    for(const [i,canvas] of tiles.entries())
      art.sample(canvas,i===1?(kind==='heart'?'heart':kind==='time'?'ice':'gold'):'normal',retro(),i*2);
    // Count only frames seen in the foreground. An interruption returns
    // to the shop with no credit. The timer never touches the round clock.
    let played=0,last=performance.now();
    const update=now=>{
      if(!dialog.open||view!=='boostVideo')return;
      if(!blocked()&&!document.hidden)played+=Math.max(0,Math.min(120,now-last));
      last=now;
      const t=played/(seconds*1000);
      if(t>=1)return grant('video',kind);
      $('clipProgress').value=t;
      set('clipTime',Math.ceil(seconds*(1-t))+local(' с',' s'));
      if(!art.reduced)tiles.forEach((canvas,i)=>{
        const lift=Math.sin(t*Math.PI*4+i*2)*9;
        canvas.style.transform='translateY('+lift+'px) rotate('+lift*.7+'deg)';
      });
      clipFrame=requestAnimationFrame(update);
    };
    update(last);
  }
  function goBack(){
    if(view==='boostVideo'||view==='boostPack')return shop();
    if(view==='boostStore'&&origin!==shop)return origin();
    const lost=view==='boostRescue'||view==='boostTime';
    close();
    if(lost)decline();
  }
  dialog.oncancel=e=>{e.preventDefault();goBack();};
  function on(id,panel,fn){
    $(id).onclick=()=>{if(dialog.open&&view===panel&&!blocked())fn();};
  }
  on('skipBoost','boostReview',goBack);
  on('useNow','boostReview',()=>{
    const {result,award}=context;
    if(!progress.available('errors'))return shop();
    if(!progress.applyOffer(result,award))return review();
    close();upgraded();
  });
  on('useHeart','boostRescue',()=>{
    if(!progress.available('heart'))return shop();
    if(!progress.revive(context.rescue))return rescue();
    close();rescued();
  });
  on('skipHeart','boostRescue',goBack);
  on('useTime','boostTime',()=>{
    if(!progress.available('time'))return shop();
    if(!progress.extendRound(context.time))return moreTime();
    close();rescued();
  });
  on('skipTime','boostTime',goBack);
  on('watchTime','boostStore',()=>video('time'));
  on('showPack','boostStore',packPreview);
  on('confirmPack','boostPack',()=>grant('pack'));
  on('cancelPack','boostPack',goBack);
  on('watchHeart','boostStore',()=>video('heart'));
  on('watchErrors','boostStore',()=>video('errors'));
  on('cancelClip','boostVideo',goBack);
  on('storeBack','boostStore',goBack);
  return request=>{
    if(dialog.open)return;
    progress.readDemo();
    const award=request.result?progress.boostOffer(request.result):0;
    origin=request.shop?shop:request.rescue?.canRevive?rescue:request.time?.timeOffer?moreTime:award?review:null;
    if(!origin)return;
    context={...request,award};
    origin();
  };
};
