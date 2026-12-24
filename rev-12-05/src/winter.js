// The playtest has a separate profile. A round started before closing may finish.
BalloonPop.Winter=(()=>{
  'use strict';
  const start=Date.UTC(2026,11,15)/86400000,end=Date.UTC(2027,0,15)/86400000;
  const active=(day,preview=false)=>preview||day>=start&&day<end;
  const chapters=[
    {goal:12,ball:'gold',key:'effect',id:5,
      name:['Звёзды','Stars'],prize:['Снежинки','Snowflakes'],
      hint:['Лопните 12 золотых шаров со звездой.','Pop 12 gold star balloons.'],
      where:['Хлопок','Pop effect']},
    {goal:8,ball:'frozen',key:'material',id:8,
      name:['Лёд','Ice'],prize:['Леденец','Candy cane'],
      hint:['Разбейте 8 ледяных шаров. На каждый нужно два нажатия.','Break 8 frozen balloons. Tap each twice.'],
      where:['Материал','Material']},
    {goal:22,ball:'bolt',
      name:['Гирлянда','Lights'],prize:['Полярная ночь','Polar night'],
      hint:['Ловите молнии среди шаров. Поразите ими 22 шара за раунд.','Pop lightning in a crowd. Hit 22 balloons with it in one round.'],
      where:['Локация Zen','Zen scenery']}
  ];
  const complete=(records,i)=>records[i]>=chapters[i].goal;
  function level(records){
    const first=chapters.findIndex((_,i)=>!complete(records,i));
    return first===-1?chapters.length:first;
  }
  // Three independent challenges. Only secondary strikes count towards the lights.
  class Session extends BalloonPop.Round {
    constructor(sound,chapter){
      super(15,sound);
      this.winter=chapters[chapter];this.chapter=chapter;this.gathered=0;
      this.finishDelay=chapter===2?1.05:.45;
      this.time=45;
      this._waveConfig={...this.config,city:false,windy:false,night:false,task:'score',duration:this.time};
    }
    get campaign(){return false;}
    get earned(){return 0;}
    get value(){return this.gathered;}
    get won(){return this.gathered>=this.winter.goal;}
    get ended(){return this.won?this.finishDelay<=0:super.ended;}
    input(x,y){if(!this.won)super.input(x,y);}
    step(dt){
      if(!this.won)return super.step(dt);
      // Let the winning bolt reach its last target before the result covers it.
      this.advanceEffects(dt);
      this.finishDelay-=dt;
    }
    spawn(){
      const i=this.spawned++,lights=this.chapter===2;
      const goal=lights?i%10===6:i%(this.chapter?5:4)===0;
      const type=goal?this.winter.ball:i%11===7?'bomb':'normal';
      const b=this.ball(type,0,0);
      if(type==='bolt')b.color=BalloonPop.Round.powers.bolt;
      const pad=Math.min(this.w*.46,b.r+b.amp);
      const lane=(i*3+Math.floor(i/7))%7;
      b.x=b.base=pad+(this.w-2*pad)*(lane+.25+this.random()*.5)/7;
      b.y=i?this.h+b.r:this.h*.74;
      b.vy=(goal?107:131)+this.random()*47;
      this.balls.push(b);
      this.spawnIn=lights ? .39 : .54;
    }
    emit(dt){
      this.spawnIn-=dt;
      if(this.spawnIn<=0)this.spawn();
    }
    award(b,delay,single,waiting,direct){
      super.award(b,delay,single,waiting,direct);
      if(this.chapter===2?!direct&&b.type!=='bomb':b.type===this.winter.ball)
        this.gathered=Math.min(this.gathered+1,this.winter.goal);
    }
  }
  return {active,start,end,chapters,complete,level,Session};
})();
