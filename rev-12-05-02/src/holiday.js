// The score and the three short cues are recordings. Keep them separate from
// the round's synthesizer so a single cascade can't start dozens of jingles.
BalloonPop.HolidaySound=class {
  constructor(){
    this.clips=new Map();
    this.lastBell=-Infinity;
  }
  clip(name){
    if(!this.clips.has(name)){
      const a=new Audio(BalloonPop.inlineHoliday?.[name]||'src/holiday/'+name+'.mp3');
      a.loop=name==='snowfall';
      this.clips.set(name,a);
    }
    return this.clips.get(name);
  }
  sync(active,music,game,volume,level){
    this.active=active;
    this.volume=volume/100;
    for(const a of this.clips.values()){
      if(!active||(a.loop?!music||!level:!volume))a.pause();
    }
    if(!active||!music||!level)return;
    const a=this.clip('snowfall');
    a.volume=level/100*(game ? .43 : .55);
    if(a.paused)a.play().catch(()=>{}); // A later user gesture can unlock autoplay.
  }
  cue(name){
    if(!this.active||!this.volume)return;
    const now=performance.now();
    if(name==='bell'&&now-this.lastBell<8000)return;
    this.lastBell=now;
    const a=this.clip(name);
    if(!a.paused)return;
    a.volume=this.volume*({bell:.14,gift:.35,sleigh:.19}[name]);
    a.currentTime=0;
    a.play().catch(()=>{});
  }
};
