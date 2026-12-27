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
    const panel=$('boostRescue');
    panel.inert=id==='boostRescue'&&!dialog.open;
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
      local('Улучшить этот результат без повтора? Ошибки для звёзд · ',
        'Improve this result without replaying? Errors for stars · ')+g.mistakes+' → '+g.discountedErrors,
      receipt);
  }
  function rescue(receipt=''){
    const g=context.rescue,n=progress.available('heart');
    $('heartStock').innerHTML=icon('heart')+'<span>'+boostName('heart')+' ×'+n+'</span>';
    set('rescueLimit',local('Вернётся 1 жизнь. После спасения максимум 3 ★.',
      'Restore 1 life. After rescue you can earn up to 3 ★.'));
    set('useHeart',n?local('Продолжить за 1 ♥','Continue for 1 ♥'):local('Получить сердце','Get a heart'));
    set('skipHeart',local('Завершить попытку','End attempt'));
    show('boostRescue',local('Жизни закончились','Out of lives'),
      local('Время остановлено · ','Time paused · ')+Math.ceil(g.time)+local(' с · Очки ',' s · Score ')+g.score,receipt);
  }
  function stock(added=false){
    return ['heart','errors'].map(k=>{
      const heart=k==='heart',qty=added?'+'+pack:'×'+progress.available(k);
      const note=heart?local('Когда жизни закончились','When out of lives'):
        local('На финише за новую ★','At the finish for a new ★');
      return '<span><b>'+(heart?icon('heart'):icon('star'))+qty+'</b>'+boostName(k)+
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
    const only=origin===review?'errors':origin===rescue?'heart':'';
    for(const kind of ['heart','errors']){
      const button=$(kind==='heart'?'watchHeart':'watchErrors');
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
      art.sample(canvas,i===1?(kind==='heart'?'heart':'gold'):'normal',retro(),i*2);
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
    const lost=view==='boostRescue';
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
    origin=request.shop?shop:request.rescue?.canRevive?rescue:award?review:null;
    if(!origin)return;
    context={...request,award};
    origin();
  };
};
