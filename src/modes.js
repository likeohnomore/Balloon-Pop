BalloonPop.Modes=(()=>{
  'use strict';
  const unit=86400000;
  const today=(d=new Date())=>Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/unit;
  const first=Date.UTC(2026,0,1)/unit;
  const format=(day,lang)=>new Date(day*unit).toLocaleDateString(lang==='ru'?'ru-RU':'en-GB',
    {day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  const rules=[
    ['Золотая лихорадка','Только золото и бомбы.','Gold rush','Only gold and bombs.',6000,0],
    ['Невесомость','Медленный поток. Собирайте цепочки взрывов.','Weightless','Slow balloons. Link the blasts.',4200,1],
    ['Бесконечная гроза','Ловите молнии, когда экран заполнен.','Thunderstorm','Wait for a crowd before striking.',5400,4],
    ['Великаны и крохи','Размеры шаров чередуются.','Big and small','Alternating balloon sizes.',3800,3],
    ['Разгон','Скорость растёт до конца раунда.','Acceleration','Balloons accelerate throughout the round.',3900,2],
    ['Фестиваль','Много шаров, ни одной бомбы.','Festival','A dense stream without bombs.',6900,4],
    ['Последний шанс','Сложное испытание. Всего одна жизнь!','Last chance','Hard challenge. Only one life!',3500,0]
  ];
  function challenge(day){
    const kind=(day+3)%7;
    const [ru,info,en,description,goal,world]=rules[kind];
    return {day,kind,ru,en,info,description,goal,world};
  }
  // One independent stream per balloon. Popping and particle effects cannot change future spawns.
  function randomFor(day,index){
    let state=(Math.imul(day,2654435761)^Math.imul(index+1,2246822519))>>>0;
    return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  }
  class Session extends BalloonPop.Round {
    constructor(sound,{day,world=0,speed=1}){
      const daily=day==null?null:challenge(day);
      super((daily?daily.world:world)*5,sound);
      this.daily=daily;this.zen=!daily;this.speed=speed;
      this.lives=daily?.kind===6?1:3;
      this._waveConfig={...this.config,city:false,windy:false,task:'score',duration:45};
    }
    get finale(){return false;}
    get stage(){return this.zen?0:super.stage;}
    get fever(){return !this.zen&&super.fever;}
    get earned(){return 0;}
    get value(){return this.score;}
    spawn(){
      const i=this.spawned++,kind=this.daily?.kind;
      const rng=this.zen?Math.random:randomFor(this.daily.day,i);
      const roll=rng();
      let type='normal';
      if(this.daily){
        if(kind===0)type=i>1&&roll<.22?'bomb':'gold';
        else if(kind===2&&i%11===7)type='bolt';
        else if(kind===1&&i%6===4)type='pulse';
        else if(kind===5)type=['normal','neon','normal','gold','normal','rocket'][i%6];
        else if(i>1&&roll<(kind===6 ? .21:.12))type='bomb';
        else if(roll>.8)type='gold';
      }
      const saved=this.random;
      this.random=rng;
      const b=this.ball(type,0,0);
      this.random=saved;
      if(type==='pulse'||type==='bolt')b.color=BalloonPop.Round.powers[type];
      if(kind===3)b.r*=i%2 ? .72:1.42;
      const pad=Math.min(this.w*.46,b.r+b.amp);
      const lane=(i*3+Math.floor(rng()*2))%7;
      b.x=b.base=pad+(this.w-2*pad)*(lane+.5)/7;
      b.y=i?this.h+b.r:this.h*.74;
      const speed=[.66,1,1.42][this.speed];
      b.vy=this.zen?(74+36*rng())*speed:
        kind===1?73+40*rng():kind===4?95+2.35*i:122+93*rng();
      this.balls.push(b);
      this.spawnIn=this.zen?1.15/speed:[.54,.48,.39,.61,.52,.33,.61][kind];
    }
    emit(dt){
      this.spawnIn-=dt;
      if(this.spawnIn<=1e-8){
        const remainder=this.spawnIn;
        this.spawn();this.spawnIn+=remainder;
      }
    }
    award(b,delay,single,waiting){
      if(!this.zen)return super.award(b,delay,single,waiting);
      this.sound('zen',this.counters.pops++,0);
      this.spray(b,0,false);
    }
  }
  return {today,first,format,challenge,Session};
})();
