BalloonPop.Round = (() => {
  'use strict';
  const {levels,worlds,stars,Flow} = BalloonPop;
  // Update effect lists in place. These objects never participate in hit testing.
  function retain(list,active){
    let out=0;
    for(let i=0;i<list.length;i++)if(active(list[i]))list[out++]=list[i];
    list.length=out;
  }
  const visibleBurst=b=>b.age<.5,alive=item=>item.life>0;
  const colors=['#ff436e','#388cff','#a16aff','#0ecaa4','#ff8843'];
  const points={normal:10, gold:50, ice:20, bomb:0, neon:30, frozen:25, bolt:50,heart:20,pulse:30, vortex:20, rocket:30, rainbow:30};
  const stages=Object.freeze([5,10,20,35,50,100,150]);
  const PULSE_TIMES=[4,18,37,52];
  const FINAL=9, H=720, clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
  // Та же геометрия используется для отрисовки и проверки попадания.
  const roofs=[[0,.18,.79],[.81,.19,.73]];
  const counters=['pops','gold','ice','chain','bonus','frozen','neon','gust','slowPop'];
  class Round {
    static thresholds=stages;
    // The salute tracks deliberate hits, independent of cascades and score multipliers.
    static salutes=Object.freeze([20,35,50,75,100,150]);
    constructor(level,sound,random=Math.random) {
      Object.assign(this,{level,sound,random,w:400,h:H,scale:1,
        missionRules:true,ratingRules:true,lostTargets:0,closingHits:0,
        boost:'',rescued:false,boostPaid:false,lastLoss:'',initialStars:0,
        overtime:0,keptStars:0,
        challenge:null,score:0,combo:0,lives:3,time:levels[level].duration,slow:0,shake:0,
        emptyHits:0,wrongHits:0,hitRun:0,saluteAt:-20,bestBolt:0,bombHits:0,bestBurst:0,festival:0,stageAt:-20,wave:0,misses:0,recordTarget:0,recordAt:-20,lifeAt:-20,
        speeds:[],groups:0,nextGroup:3.6,windOffset:0,spawned:0,spawnIn:0,nextPulse:PULSE_TIMES[0]+random()*1.5,
        bag:[], balls:[],bursts:[],particles:[],labels:[],waves:[],
        counters:Object.fromEntries(counters.map(k=>[k,0]))});
    }
    static endless(sound,record=0,random=Math.random,first=1){
      const game=new Round(0,sound,random);
      game.recordTarget=record;
      game.beginWave(first);
      return game;
    }
    beginWave(n){
      this.wave=n;
      this._waveConfig=Flow.waveConfig(n);
      this.time=Flow.duration;
      this.bag=[];
      this.nextPulse=this.special==='storm'?1.1:4+this.random();
      this.nextGroup=3.6;
      this.spawnIn=Math.min(this.spawnIn,.28);
      if(this.special==='festival'){
        for(const b of this.balls)if(b.type==='bomb'){b.type='gold';b.color='#ffbd15';}
      }
    }
    get campaign(){return !this.wave&&!this.daily&&!this.zen;}
    get precision(){return this.missionRules&&this.config.task==='gold';}
    get manual(){return this.missionRules&&this.config.task==='chain';}
    get scoreTask(){
      if(!this.campaign)return true;
      return this.challenge?this.challenge.kind==='points':['score','survive'].includes(this.config.task);
    }
    get actionCount(){
      return this.challenge?this.challenge.now:this.manual?this.combo:this.value;
    }
    front(b){return Round.foreground(b.type)||(this.precision&&b.type==='gold');}
    // Both drawing and picking use these layers. Star-only rounds already
    // put gold above everything else. Do not promote their decoys over skulls.
    layer(b){
      if(this.front(b))return 2;
      return b.type==='bomb'&&this.campaign&&this.ratingRules&&!this.precision?0:1;
    }
    breakStreak(){
      this.combo=0;this.hitRun=0;this.saluteAt=-20;
      if(this.challenge?.kind==='clean')this.challenge.now=0;
    }
    // Eligibility is frozen at launch. A high score mid-round cannot unlock ◆.
    startChallenge(savedStars,diamond=true){
      if(!this.campaign||!this.ratingRules||this.challenge||this.elapsed||this.spawned)return;
      this.initialStars=savedStars;
      if(savedStars!==5||!diamond)return;
      const [kind,goal]=this.config.extra;
      this.boost='';
      this.challenge={kind,goal,now:0,best:0};
    }
    progressExtra(points,pops){
      if(!this.campaign||!this.missionRules)return;
      if(this.finale)this.closingHits++;
      const task=this.challenge;
      if(task){
        task.now+=task.kind==='points'?points:task.kind==='pops'?pops:1;
        task.best=Math.max(task.best,task.now);
      }else if(!this.ratingRules&&this.earned===5){
        const [kind,goal]=this.config.legacyExtra;
        this.challenge={kind,goal,now:0,best:0};
      }
    }
    get mastered(){
      const task=this.challenge;
      return !!task&&task.best>=task.goal&&
        (this.ratingRules?this.time===0&&this.lives>0:this.earned===5);
    }
    get config(){return this._waveConfig||levels[this.level];}
    get special(){return this.wave&&this.elapsed<Flow.bonusTime?this.config.event:'';}
    get clock(){return (this.wave?this.wave-1:0)*Flow.duration+this.elapsed;}
    get newBest(){return this.wave>0&&this.recordTarget>0&&this.score>this.recordTarget;}
    get scene(){return this.wave?this.config.world*5+this.config.slot:this.level;}
    get elapsed(){return this.config.duration+this.overtime-this.time;}
    get normalGoal(){return this.campaign&&this.missionRules&&this.ratingRules&&!this.challenge&&!this.practice;}
    get target(){return this.config.goals?.[4];}
    // End only after a complete tap, including all pops in its cascade.
    // World finals and diamonds explicitly include survival.
    get goalMet(){return this.normalGoal&&this.lives>0&&this.config.task!=='survive'&&this.value>=this.target;}
    get ended(){return this.time<=0||this.lives<=0||this.goalMet;}
    get timeOffer(){
      if(this.time!==0||this.lives<=0||!this.normalGoal||this.settled||this.boostPaid||
         this.overtime||this.rescued||this.config.task==='survive')return null;
      const best=Math.max(this.initialStars,this.rating);
      // A guaranteed improvement takes priority over an uncertain overtime.
      if(best>=this.starLimit||this.ratingFor(this.discountedErrors)>best)return null;
      const task=this.config.task,goal=this.config.goals[best];
      const need=goal-(this.manual?this.combo:this.value);
      // Typical five-second gaps, estimated separately for each task.
      // An active fast streak or a near-perfect run can close a larger gap.
      const reach={score:this.combo>=5?550:250,pops:this.value>=75?8:4,gold:2,
        chain:this.combo>=60?8:4,gust:3,ice:1,bonus:3,slowPop:this.value>=75?7:4,frozen:1,neon:2};
      if(need<=0||need>reach[task])return null;
      return {need,stars:best+1,goal};
    }
    get waiting(){return this.canRevive||!!this.timeOffer;}
    extend(){
      if(!this.timeOffer)return false;
      this.keptStars=this.rating;
      this.boost='time';this.boostPaid=true;
      this.overtime=5;this.time=5;
      return true;
    }
    get canRevive(){
      return this.campaign&&this.missionRules&&this.ratingRules&&!this.challenge&&
        this.lives===0&&this.time>0&&this.bombHits>0&&!this.rescued&&!this.boostPaid&&!this.settled;
    }
    rescue(){
      this.lives=1;
      this.boost='heart';
      this.rescued=true;
      this.lastLoss='rescue';
      this.lifeAt=this.clock;
    }
    get fever(){return this.combo>=5;}
    get stage(){return stages.reduce((count,n)=>count+(this.combo>=n),0);}
    get finale(){return !this.wave && this.time<=FINAL && !this.ended;}
    get radius(){return clamp(this.w*.22,172*this.scale,370*this.scale);}
    get value(){
      if(this.config.task==='survive' && this.lives===0) return 0;
      return this.counters[this.config.task] ?? this.score;
    }
    get earned(){return this.wave?0:stars(this.level,this.value);}
    // Numeric thresholds feed the next-goal display. Only rating is banked.
    // Only forbidden hits count for campaign stars. Empty taps can break
    // a streak, and escaped targets consume time, without a second penalty.
    get mistakes(){return this.bombHits+(this.precision?this.wrongHits:0);}
    get closingNeed(){return this.precision?1:3;}
    // The allowance is applied to the rating, never to the event counters.
    get allowance(){return this.boost==='errors'&&this.boostPaid;}
    get discountedErrors(){return Math.max(0,this.mistakes-5);}
    get ratingErrors(){return this.allowance?this.discountedErrors:this.mistakes;}
    limitFor(errors){return this.rescued||errors>3?3:errors?4:5;}
    get starLimit(){return this.limitFor(this.ratingErrors);}
    get finishOK(){return this.lives>0&&(this.time===0||this.goalMet);}
    ratingFor(errors){
      if(!this.campaign||!this.ratingRules)return this.earned;
      return Math.max(this.keptStars,Math.min(this.earned,this.lives>0?this.limitFor(errors):3));
    }
    get rating(){return this.ratingFor(this.ratingErrors);}
    get wind(){
      if(this.special==='hurricane')return Math.floor(this.elapsed/2)%2?-1:1;
      if(!this.config.windy) return 0;
      const t=this.elapsed;
      return t%8<3.6 ? 0 : (Math.floor(t/8)%2 ? -1 : 1);
    }
    get towers(){return this.config.city?roofs:[];}
    hidden(x,y){return this.towers.some(([a,width,top])=>x>=a*this.w && x<=(a+width)*this.w && y>=top*H);}
    visible(b){
      if(b.y+b.r<=0||b.y-b.r>=H)return false;
      return !this.towers.some(([a,width,top])=>b.y-b.r>=top*H&&
        (!a||b.x-b.r>=a*this.w)&&(a+width>=1||b.x+b.r<=(a+width)*this.w));
    }
    resize(width,height) {
      if(width<=0 || height<=0) return;
      const w=clamp(width*H/height,220,2400),scale=clamp(465/height,1,2.4);
      const k=w/this.w, ratio=scale/this.scale;
      for(const b of this.balls){
        b.r*=ratio;
        if(b.pull)b.pull.x*=k;
        if(b.bend)b.bend=Math.min(b.bend*k,w*.56);
        b.amp=Math.min(b.amp*ratio,w*.11);
        b.base=clamp(b.base*k,b.r+b.amp,w-b.r-b.amp);
        b.x=clamp(b.x*k,b.r,w-b.r);
      }
      for(const {b} of this.bursts){b.x*=k;b.r*=ratio;}
      for(const p of [...this.waves,...this.labels,...this.particles]){
        p.x*=k;
        for(const end of p.links||[])end.x*=k;
        if(p.ghost){p.ghost.x*=k;p.ghost.r*=ratio;}
        if(p.r) p.r*=ratio;
      }
      this.windOffset*=k;
      this.w=w;this.scale=scale;
    }
    refill(){
      // Квоты на каждые 12 шаров исключают задания, зависимые от случайной удачи.
      const {world,task,cold,night}=this.config;
      const bag=[], put=(type,n)=>{for(let i=0;i<n;i++)bag.push(type);};
      // Ease the transition to two bombs per bag in the first city final.
      const ease=!this.wave&&this.level===14&&Math.floor((this.spawned-2)/12)%2===0;
      put('bomb',this.wave?this.config.bombs:ease?1:worlds[world].bombs);
      put('gold',task==='gold'?4:task==='bonus'?3:2);
      if(!this.precision)put('ice',['ice','slowPop','bonus'].includes(task)?3:1);
      if(cold)put('frozen',task==='frozen'?4:2);
      if(night)put('neon',task==='neon'?4:2);
      while(bag.length<12)bag.push('normal');
      this.bag=Flow.shuffle(bag,this.random);
      // Spread the same three snowflakes across the bag. Avoid long empty
      // stretches while keeping the other balloons and their order intact.
      if(task==='slowPop'&&this.normalGoal){
        this.bag=this.bag.filter(type=>type!=='ice');
        for(const slot of [2,6,10])this.bag.splice(slot,0,'ice');
      }
    }
    ball(type,base,y){
      const color={bomb:'#303754',gold:'#ffbd15',ice:'#65eaff',neon:'#ff4cc2',frozen:'#5395fb'}[type]||
        colors[Math.floor(this.random()*colors.length)];
      const r=(type==='normal'?30+this.random()*4:type==='gold'?25:28)*this.scale;
      const phase=this.random()*Math.PI*2;
      // Reuse a draw, so changing paint never shifts the next target or daily seed.
      const dangerTone=type==='bomb'?Math.floor(phase*3/(2*Math.PI)):0;
      return {type,color,x:base,base,y,phase,dangerTone,r,vy:160,
        amp:(8+this.random()*12)*this.scale,shell:type==='frozen',route:'sway',dir:1,bend:0,band:1};
    }
    nextType(){
      const n=this.spawned;
      switch(this.special){
        case 'goldRush':return n%3?'gold':'normal';
        case 'minefield':return n%5===1||n%5===3?'bomb':'normal';
        case 'glacier':return ['frozen','normal','frozen','ice'][n%4];
        case 'festival':return ['normal','neon','normal','gold','normal'][n%5];
      }
      if(n===0&&this.normalGoal&&this.config.task==='slowPop')return 'ice';
      if(n<2)return this.precision&&n===0?'gold':'normal';
      if(!this.bag.length)this.refill();
      return this.bag.pop();
    }
    spawn(){
      const b=this.ball(this.festival>0&&this.spawned%2?'normal':this.nextType(),0,0);
      b.y=this.spawned?H+b.r:H*.72;
      const margin=b.r+b.amp+3;
      let best=-1;
      for(let n=0;n<12;n++){
        const x=margin+this.random()*(this.w-2*margin);
        const d=this.balls.reduce((min,o)=>Math.min(min,Math.hypot(o.y-b.y,o.x-x-this.windOffset)),Infinity);
        if(d>best){best=d;b.base=x;}
        if(d>3.1*b.r)break;
      }
      if(this.spawned<2)b.base=this.w*(this.spawned ? .68:.32);
      Flow.profile(this,b,this.spawned);
      b.x=clamp(b.base+Math.sin(b.phase)*b.amp+this.windOffset,b.r,this.w-b.r);
      this.balls.push(b);
      this.spawnIn=this.spawned===0 ? .34:Flow.pace(this);
      this.spawned++;
    }
    // Спецшары не расходуют квоты целевых шаров. Крайние
    // шары чуть выше центра, чтобы их было видно уже при первом касании.
    spawnPulse(){
      const r=31*this.scale, spread=Math.min(2.65*r,this.w*.31);
      const margin=Math.min(this.w/2,spread+r*1.6+Math.abs(this.windOffset));
      let center=this.w/2,best=-1;
      for(let j=0;j<10;j++){
        const x=margin+this.random()*(this.w-2*margin);
        const clearance=this.balls.reduce((min,b)=>Math.min(min,
          Math.hypot(b.x-this.windOffset-x,b.y-H-r)/(b.r+r)),Infinity);
        if(clearance>best){best=clearance;center=x;}
        if(best>2.8)break;
      }
      const vy=155*Math.min(1.35,this.config.speed+.12),phase=this.random()*Math.PI*2;
      // A trailing fan makes waiting for the vortex worthwhile.
      if(this.special!=='storm'){
        const count=this.finale?5:3;
        const tint=colors[Math.floor(this.random()*colors.length)];
        for(let i=0;i<count;i++){
          const side=2*i/(count-1)-1;
          const x=clamp(center+side*Math.min(this.w*.39,r*6),r,this.w-r);
          const b=this.ball('normal',x,H+r*(3+Math.abs(side)*1.6));
          b.vy=vy*1.22;
          if(i%2===0)b.color=tint;
          this.balls.push(b);
        }
      }
      for(const side of [-1,1,0]){
        const type=side===0?'pulse':side===1?'rocket':this.finale||this.elapsed>12?'rainbow':'vortex',base=center+side*spread;
        const color=Round.powers[type];
        this.balls.push({type,color,x:base,base,y:H+r-(side?r*.92:0),phase,
          r:side?r*.88:r,vy,amp:7*this.scale,shell:false,route:'sway',dir:1,bend:0,band:1});
      }
      if(this.wave){
        this.nextPulse=this.special==='storm'&&this.elapsed<9?this.elapsed+2.55:
          this.elapsed<18?21+this.random()*2:Flow.duration+1;
        return;
      }
      // Последняя тройка всегда появляется внутри финального ускорения.
      const next=PULSE_TIMES.find(time=>time>this.nextPulse);
      this.nextPulse=next===undefined?this.config.duration+1:next+this.random()*1.5;
    }
    static foreground=type=>type==='heart'||!!Round.powers[type];
    static colors=colors;
    static powers={bolt:'#1268ed',pulse:'#713bff',rocket:'#ff5134',vortex:'#087ba6',rainbow:'#bc38ac'};
    input(x,y){
      if(this.ended)return;
      if(this.hidden(x,y))return;
      // Pending strikes are still drawn above live balloons.
      if(this.waves.some(w=>w.delay>0&&w.ghost?.type==='bomb'&&Math.hypot(x-w.ghost.x,y-w.ghost.y)<=w.ghost.r))return;
      let hit=-1,nearest=1.27,layer=-1;
      for(let i=this.balls.length-1;i>=0;i--){
        const b=this.balls[i],d=Math.hypot(x-b.x,y-b.y)/b.r;
        if(!this.visible(b))continue;
        if(d<=1){
          const z=this.layer(b);
          if(z>layer){hit=i;layer=z;}
          if(layer===2)break;
        }else if(layer<0&&d<nearest&&b.type!=='bomb'){
          // A touch margin never shields an exposed skull or other body.
          hit=i;nearest=d;
        }
      }
      // A generous hit box may help with a star, never turn empty space
      // beside a decoy into a forbidden hit. Direct contacts have a layer.
      if(hit>=0&&(layer>=0||!this.precision||this.balls[hit].type==='gold'))return this.pop(hit);
      if(!this.bursts.some(p=>p.age<0&&Math.hypot(x-p.b.x,y-p.b.y)<=p.b.r)){
        this.emptyHits++;this.breakStreak();
      }
    }
    pop(index){
      const first=this.balls[index];
      if(this.precision&&first.type!=='gold'&&first.type!=='bomb'){
        this.wrongHits++;this.breakStreak();
        if(!this.labels.some(l=>l.miss))this.labels.push({x:first.x,y:clamp(first.y,65,H-32),delay:0,life:.55,text:'★ ✕',bad:true,miss:true});
        return;
      }
      if(first.shell){
        first.shell=false;
        this.crack(first,0);
        return;
      }
      // Фиксируем цели в момент касания. Даже на пересечении двух волн
      // один шар учитывается только один раз. Задержка касается лишь эффектов.
      const queue=[first], seen=new Set(queue),times=new Map();
      let lastStrike=0;
      for(const [indexInChain,source] of queue.entries()){
        if(source.type==='bolt'){
          // Snapshot once. Each jump selects the nearest remaining visible centre.
          const pool=this.balls.filter(b=>this.visible(b)&&!seen.has(b));
          this.bestBolt=Math.max(this.bestBolt,pool.filter(b=>b.type!=='bomb').length);
          let from=source;
          const dt=Math.min(.09,.75/Math.max(1,pool.length));
          const start=Math.min(.35,indexInChain*.035);
          let hop=0;
          while(pool.length){
            // Stable ties follow drawing order. Squared distances need no square root.
            let index=0,nearest=Infinity;
            for(let j=0;j<pool.length;j++){
              const dx=from.x-pool[j].x,dy=from.y-pool[j].y,d=dx*dx+dy*dy;
              if(d<nearest){nearest=d;index=j;}
            }
            const next=pool[index];
            pool.splice(index,1);
            hop++;
            const delay=start+hop*dt;
            lastStrike=Math.max(lastStrike,delay);
            this.waves.push({type:'bolt',x:from.x,y:from.y,links:[{x:next.x,y:next.y}],
              life:.46,delay,ghost:{...next}});
            seen.add(next);
            if(next.type!=='bomb'){
              queue.push(next);
              times.set(next,delay);
            }
            from=next;
          }
          break;
        }
        if(!Round.powers[source.type])continue;
        const distance=b=>(source.x-b.x)**2+(source.y-b.y)**2;
        const visible=this.balls.filter(b=>b.type!=='bomb'&&this.visible(b));
        visible.sort((a,b)=>distance(a)-distance(b));
        let near=visible.filter(b=>!seen.has(b));
        const wave={x:source.x,y:source.y,r:this.radius,life:.46,type:source.type,delay:Math.min(.35,indexInChain*.035)};
        switch(source.type){
          case 'pulse':
            near=near.filter(b=>distance(b)<=this.radius**2);
            break;
          case 'rocket':
            near=near.slice(0,3);
            break;
          case 'rainbow': {
            const pick=visible.find(b=>b.type==='normal');
            near=pick?near.filter(b=>b.type==='normal'&&b.color===pick.color):[];
            break;
          }
          case 'vortex':
            wave.r*=source===first?1.8:1;
            near=near.filter(b=>distance(b)<=wave.r**2);
            if(source===first){
              // A manual pull leaves the blast available for a second tap.
              for(const b of near)b.pull={x:source.x,y:source.y,left:1.55};
              near=[];
            }
            break;
        }
        // Keep ordinary targets visible until a travelling spark reaches them.
        if(source.type==='rocket'||source.type==='rainbow'){
          for(const b of near)if(!Round.powers[b.type]){
            const arrival=wave.delay+.285;
            times.set(b,arrival);
            lastStrike=Math.max(lastStrike,arrival);
          }
        }
        wave.links=near.map(b=>({x:b.x,y:b.y,color:b.color}));
        this.waves.push(wave);
        for(const target of near){seen.add(target);queue.push(target);}
      }
      this.balls=this.balls.filter(b=>!seen.has(b));
      const before=this.score,progress=this.actionCount;
      const interval=Math.min(.045,.42/queue.length);
      const beforeStage=this.stage;
      queue.forEach((b,i)=>this.award(b,times.get(b)??i*interval,queue.length===1,times.has(b),i===0));
      if(first.type!=='bomb'){
        this.progressExtra(this.score-before,queue.length);
        if(this.campaign&&Round.salutes.includes(++this.hitRun))this.saluteAt=this.clock;
      }
      // A cascade can cross more than one threshold. Celebrate only the highest.
      if(this.stage>beforeStage){
        this.stageAt=this.clock+lastStrike;
        this.sound('milestone',this.stage,lastStrike);
      }
      if(this.newBest&&before<=this.recordTarget){
        this.recordAt=this.clock;
        this.sound('record',0,.12);
      }
      if(queue.length>1)this.bestBurst=Math.max(this.bestBurst,queue.length);
      const delta=this.scoreTask?this.score-before:this.actionCount-progress;
      if(delta>0&&(queue.length>1||(!this.scoreTask&&(first.type!=='heart'||this.winter)))){
        this.labels.push({x:first.x,y:clamp(first.y,90,H-38),text:'+'+delta,
          count:this.scoreTask?queue.length:0,life:queue.length>1?.85:.66,delay:lastStrike?lastStrike+.08:.08});
      }
      // Only direct, successful taps can complete the visual tutorial.
      return first;
    }
    crack(b,delay,chain=false){
      this.sound('crack',this.combo,delay,chain?2:0);
      const fragments=chain?2:9;
      for(let i=0;i<fragments&&this.particles.length<128;i++)this.particles.push({x:b.x,y:b.y,vx:Math.cos(i*.7)*190,
        vy:Math.sin(i*.7)*190,life:.30,color:'#ddffff',r:5,delay});
    }
    award(b,delay,single,waiting=false,direct=true){
      if(b.shell)this.crack(b,delay,!single);
      const bad=b.type==='bomb';
      let label,gained=false;
      if(bad){
        this.lastLoss='bomb';this.bombHits++;this.lives--;this.lifeAt=this.clock;this.breakStreak();this.shake=.21;label='−1 ♥';
      }else{
        if(!this.manual||direct){
          this.combo++;
          if(this.combo===50||this.combo===100)this.festival=3;
        }
        const n=this.counters;
        n.pops++;n.chain=Math.max(n.chain,this.combo);
        if(Object.prototype.hasOwnProperty.call(n,b.type))n[b.type]++;
        if(this.wind)n.gust++;
        if(this.slow>0)n.slowPop++;
        if(b.type==='ice'||b.type==='gold')n.bonus++;
        const value=points[b.type]*Math.min(5,this.combo);
        this.score+=value;label='+'+value;
        if(b.type==='heart'){
          if(this.lives<5){this.lives++;gained=true;label='+1 ♥';}
          if(!single&&gained)this.labels.push({x:b.x,y:clamp(b.y,65,H-32),delay,life:.95,text:label});
        }
        if(b.type==='ice')this.slow=3.5;
      }
      const scene=!single?2:this.clock-this.lastPopTime<.42?1:0;
      this.lastPopTime=bad?undefined:this.clock;
      this.sound(b.type,this.combo,delay,scene);
      if(single&&(bad||gained&&!this.winter||this.scoreTask))this.labels.push({x:b.x, y:clamp(b.y,65,H-32), delay:delay+.085, life:.66, text:label, bad});
      this.spray(b,waiting?delay:0,bad,gained);
    }
    spray(b,delay,bad,gained=false){
      this.bursts.push({b,age:-delay,gained});
      // Every balloon gets its own burst. Only decorative shrapnel shares a budget.
      const count=Math.min(128-this.particles.length,this.bursts.length>24?1:this.bursts.length>10?2:5);
      // Consume the same random draws as Rev_07 so visuals do not change gameplay.
      for (let i = 0; i < 13; i++) {
        const a = i * 2.4, speed = 80 + this.random() * 130;
        const life=.23+this.random()*.16,r=2.5+this.random()*3;
        if(i>=count)continue;
        const k=this.zen ? .65:1;
        this.particles.push({x:b.x,y:b.y,vx:Math.cos(a)*speed*k,vy:Math.sin(a)*speed*k,
          delay:delay+(bad?0:.075),life,color:bad?'#ff455e':b.color,r,normal:b.type==='normal'});
      }
    }

    emit(dt){
      this.spawnIn-=dt*(this.finale?1.45:1);
      if(!this.precision&&!this.overtime&&this.elapsed>=this.nextPulse)this.spawnPulse();
      if(this.elapsed>=this.nextGroup && this.time>2.7 && this.special!=='storm'){
        Flow.group(this);
        this.nextGroup+=this.wave?Math.max(4.4,8.5-this.wave*.23):8.5;
        this.spawnIn=Math.max(this.spawnIn,.55);
      }
      if(this.spawnIn<=0)this.spawn();
    }
    step(dt){
      if(this.ended)return;
      const previous=this.elapsed;
      if(!this.zen)this.time=Math.max(0,this.time-dt);
      if(this.normalGoal&&this.time<1e-8)this.time=0;
      if(!this.precision&&!this.zen&&!this.daily&&!this.winter)for(const [at,type] of [[11,'bolt'],[25,'heart']]){
        if(previous>=at||this.elapsed<at||(type==='heart'&&this.wave&&this.wave%3!==1))continue;
        const b=this.ball(type,this.w*(type==='bolt' ? .43:.57),H+32);
        Object.assign(b,{color:type==='bolt'?Round.powers.bolt:'#ee2265',r:32*this.scale,vy:130});
        this.balls.push(b);
      }
      if(this.wave && this.time<1e-8)this.beginWave(this.wave+1);
      if(this.ended)return;
      this.shake=Math.max(0,this.shake-dt);this.slow=Math.max(0,this.slow-dt);
      const motion=dt*(this.slow>0 ? .49:1);
      this.festival=Math.max(0,this.festival-dt);
      this.emit(dt);
      const gust=this.wind;
      const storm=this.special==='hurricane';
      this.windOffset+=(gust*Math.min(this.w*(storm ? .26:.145),(storm?225:114)*this.scale)-this.windOffset)*motion*(storm?2.45:1.5);
      for(let i=this.balls.length-1;i>=0;i--){
        const b=this.balls[i];
        const ox=b.x,oy=b.y;
        Flow.travel(this,b,motion);
        if(b.pull){
          const p=b.pull;
          p.left-=dt;
          const weight=.78*clamp(Math.min((1.55-p.left)*3,p.left*2),0,1);
          b.x+=(p.x-b.x)*weight;
          b.y+=(p.y-b.y)*Math.min(1,weight*dt*9);
          if(p.left<=0)delete b.pull;
        }
        Flow.flex(b,b.x-ox,b.y-oy,dt,gust);
        if(b.y< -b.r){
          this.balls.splice(i,1);
          if(this.campaign&&this.ratingRules&&this.config.required.includes(b.type)){
            this.lostTargets++;
          }
          if(b.type!=='bomb'&&!this.manual&&(!this.precision||b.type==='gold'))this.combo=0;
          if(this.wave&&b.type==='normal'&&++this.misses===5){
            this.lastLoss='escape';this.misses=0;this.lives--;this.lifeAt=this.clock;this.shake=.17;
            this.sound('lost',0);
            if(!this.lives)return;
          }
        }
      }
      this.advanceEffects(dt);
    }
    advanceEffects(dt){
      for(const burst of this.bursts)burst.age+=dt;
      retain(this.bursts,visibleBurst);
      for(const w of this.waves){if(w.delay>0)w.delay-=dt;else w.life-=dt;}
      retain(this.waves,alive);
      for (const p of this.particles) {
        if(p.delay>0){p.delay-=dt;continue;}
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 295 * dt; p.life -= dt;
      }
      for (const l of this.labels) {
        if(l.delay>0){l.delay-=dt;continue;}
        l.life -= dt; l.y -= 73 * dt;
      }
      retain(this.particles,alive);retain(this.labels,alive);
    }

    snapshot(){
      const {sound,random,bursts,particles,labels,waves,_waveConfig,...state}=this;
      if(this.canRevive)state.pendingHeart=true;
      if(this.timeOffer)state.pendingTime=true;
      return state;
    }
    static restore(s,canOpen,sound,hasFive=()=>false,session=null){
      if(!s||!Number.isInteger(s.level)||!levels[s.level]||
         !Number.isSafeInteger(s.wave)||s.wave<0||!Number.isSafeInteger(s.recordTarget)||s.recordTarget<0||
         (s.wave?s.level!==0:!canOpen(s.level))||!Number.isInteger(s.misses)||s.misses<0||s.misses>=5||
         !Array.isArray(s.speeds)||s.speeds.length>20||s.speeds.some(k=>![0,1,2,3].includes(k))||
         s.h!==H||s.w<220||s.w>2400||s.scale<1||s.scale>2.4||
         s.time<0||(s.time===0&&s.pendingTime!==true)||s.time>(s.wave?Flow.duration:levels[s.level].duration)||![0,1,2,3,4,5].includes(s.lives)||s.score<0||!Number.isSafeInteger(s.score)||(!s.wave&&s.score>50000)||
         !Array.isArray(s.balls)||s.balls.length>100||
         !Array.isArray(s.bag)||s.bag.length>12||!s.bag.every(v=>Object.prototype.hasOwnProperty.call(points,v))||
         !counters.every(k=>Number.isSafeInteger(s.counters?.[k])&&s.counters[k]>=0&&(s.wave||s.counters[k]<500)))return null;
      const game=session||(s.wave?Round.endless(sound,s.recordTarget,Math.random,s.wave):new Round(s.level,sound));
      // In-flight pre-12.01 gold/chain rounds finish under their original rules.
      const legacy=s.ratingRules===undefined;
      s={wrongHits:0,hitRun:0,saluteAt:-20,overtime:0,keptStars:0,boost:'',rescued:false,boostPaid:false,lastLoss:'',initialStars:0,...s,missionRules:s.missionRules??!['gold','chain'].includes(game.config.task),challenge:s.challenge??null,
        ratingRules:legacy?false:s.ratingRules,lostTargets:legacy?0:s.lostTargets,closingHits:legacy?0:s.closingHits};
      if(!Number.isInteger(s.initialStars)||s.initialStars<0||s.initialStars>5||
         typeof s.missionRules!=='boolean'||typeof s.ratingRules!=='boolean'||
         ![s.emptyHits,s.wrongHits,s.hitRun,s.bombHits,s.lostTargets,s.closingHits].every(n=>Number.isSafeInteger(n)&&n>=0))return null;
      if(!['','bomb','rescue','escape'].includes(s.lastLoss)||!['','heart','errors','time'].includes(s.boost)||typeof s.rescued!=='boolean'||typeof s.boostPaid!=='boolean'||
         (s.boost&&(s.wave||s.challenge||!s.ratingRules||!s.missionRules||s.daily||s.zen||s.winter))||
         (s.rescued&&(s.boost!=='heart'||!s.bombHits))||s.boostPaid!==(s.rescued||s.boost==='time'))return null;
      if(![0,5].includes(s.overtime)||!Number.isInteger(s.keptStars)||s.keptStars<0||
        s.keptStars>4||(s.overtime===5)!==(s.boost==='time')||
        (s.overtime?(s.time>5||s.time===0||levels[s.level].task==='survive'):s.keptStars!==0))return null;
      if(s.challenge!==null){
        const {kind,goal,now,best}=s.challenge;
        if(s.ratingRules&&!hasFive(s.level))return null;
        const expected=s.ratingRules?levels[s.level].extra:levels[s.level].legacyExtra;
        if(s.wave||!s.missionRules||kind!==expected[0]||goal!==expected[1]||!Number.isSafeInteger(now)||now<0||
          !Number.isSafeInteger(best)||best<now||best>50000)return null;
      }
      for(const key of Object.keys(game.snapshot())){
        if(typeof game[key]==='number'&&!Number.isFinite(s[key]))return null;
        game[key]=s[key];
      }
      if(game.challenge&&!game.ratingRules&&game.earned!==5)return null;
      if(game.keptStars>game.earned||game.goalMet||(game.time===0&&!game.timeOffer)||
        (s.pendingTime===true&&game.time!==0))return null;
      // Only a pending choice may survive a reload with zero lives.
      if(!game.lives&&(s.pendingHeart!==true||!game.canRevive||game.lastLoss!=='bomb'||
         game.boost==='heart'||s.daily||s.zen||s.winter||s.settled))return null;
      // In revisions 06–08 an unspent boost could be armed in a checkpoint.
      // Keep paid rescues, but ask again before using any remaining stock.
      if(!game.boostPaid)game.boost='';
      const valid=(o,keys)=>o&&keys.every(k=>Number.isFinite(o[k]))&&o.r>0&&o.r<100;
      if(!s.balls.every(b=>valid(b,['x','y','r','vy','amp','phase','base','bend','dir'])&&Flow.tracks.includes(b.route)&&
         (!b.pull||['x','y','left'].every(k=>Number.isFinite(b.pull[k])))&&typeof b.shell==='boolean'&&Object.prototype.hasOwnProperty.call(points,b.type)&&typeof b.color==='string'))return null;
      return game;
    }
  }
  return Round;
})();
