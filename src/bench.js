// A fixed board for repeatable measurements on real displays and in Chrome.
BalloonPop.Bench=(()=>{
  function prepare(g,n,type='bolt'){
    let seed=1202;
    g.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    Object.assign(g,{balls:[],bursts:[],waves:[],labels:[],particles:[],
      practice:true,spawnIn:60,nextGroup:60,nextPulse:60,festival:0,combo:0,slow:0,
      score:0,stageAt:-20,time:g.config.duration,challenge:null,bestBurst:0});
    for(const k of Object.keys(g.counters))g.counters[k]=0;
    const cols=Math.ceil(Math.sqrt(n*g.w/g.h)),rows=Math.ceil(n/cols);
    const dx=g.w/cols,dy=g.h/rows;
    for(let i=0;i<n;i++){
      const b=g.ball(i===0?type:i%9===1?'gold':'normal',
        (i%cols+.5)*dx,(Math.floor(i/cols)+.5)*dy);
      b.r=Math.min(b.r,dx*.42,dy*.42);
      b.vy=b.amp=0;b.route='straight';
      if(i===0)b.color=BalloonPop.Round.powers[type];
      g.balls.push(b);
    }
    return g.balls[0];
  }
  function stats(list){
    if(!list.length)return null;
    const sorted=list.slice().sort((a,b)=>a-b);
    const q=n=>+sorted[Math.ceil(n*sorted.length)-1].toFixed(2);
    return {frames:list.length,p50:q(.5),p95:q(.95),max:q(1),over50:list.filter(x=>x>50.01).length};
  }
  class Run{
    constructor(){
      this.sizes=[30,100];
      this.size=this.sizes[0];
      this.results=[];
    }
    load(g,now){
      const size=this.sizes[this.results.length];
      prepare(g,size);
      this.size=size;
      this.shown=now;
      this.last=0;this.frames=[];
    }
    tick(g,now){
      if(!this.last){
        if(now-this.shown<1200)return;
        this.last=now;
        g.input(g.balls[0].x,g.balls[0].y);
        this.fired=now;
      }else{
        this.frames.push(now-this.last);
        this.last=now;
        if(now-this.fired<1320)return;
        const report=stats(this.frames);
        this.results.push({size:this.size,hit:g.counters.pops,...report});
        if(this.results.length===this.sizes.length)return true;
        this.load(g,now);
      }
    }
  }
  function report(dialog,english,rows,interrupted){
    const t=(ru,en)=>english?en:ru;
    const label=rows?t('Результаты','Results'):t('Проверка плавности','Smoothness test');
    const info=rows?
      t('Указано время между кадрами. Чем меньше, тем плавнее. Отдельно считаем паузы дольше 50 мс.',
        'Shorter frame times feel smoother. We also count gaps longer than 50 ms.'):
      t('Два автоматических разряда на 30 и 100 шарах. Около 5 секунд. Не касайтесь поля до появления результатов.',
        'Two automatic strikes on 30 and 100 balloons. About 5 seconds. Please leave the field untouched.');
    const data=rows?rows.map(r=>'<section><h3>'+t('Лопнуло ','Popped ')+r.hit+' / '+r.size+'</h3>'+
      '<div>'+t('Медиана','Median')+'<b>'+r.p50+' '+t('мс','ms')+'</b></div>'+
      '<div>'+t('95% кадров до','95% of frames within')+'<b>'+r.p95+' '+t('мс','ms')+'</b></div>'+
      '<div>'+t('Самый длинный кадр','Longest frame')+'<b>'+r.max+' '+t('мс','ms')+'</b></div>'+
      '<div>'+t('Пауз дольше 50 мс','Gaps over 50 ms')+'<b>'+r.over50+'</b></div></section>').join(''):'';
    dialog.innerHTML='<h2 id="measureTitle">'+label+'</h2><p>'+info+'</p>'+data+'<p>'+
      (interrupted?t('Проверка прервана. Можно запустить заново.','Interrupted. You can try again.'):
        t('Результаты остаются на устройстве. Прогресс не меняется.','Local results only. Your progress stays intact.'))+'</p>'+
      '<button class="primary">'+(rows?t('Повторить','Repeat'):t('Запустить','Start'))+'</button>'+
      '<button class="secondary">'+t('В меню','Menu')+'</button>';
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
  }
  return {prepare,stats,Run,report};
})();
