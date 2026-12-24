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
      a.loop=name==='waltz';
      this.clips.set(name,a);
    }
    return this.clips.get(name);
  }
  sync(active,music,game,volume){
    this.active=active;
    this.volume=volume/100;
    for(const [name,a] of this.clips){
      if(!active||(name==='waltz'?!music:!volume))a.pause();
    }
    if(!active||!music)return;
    const a=this.clip('waltz');
    a.volume=game ? .22 : .27;
    if(a.paused)a.play().catch(()=>{}); // A later user gesture can unlock autoplay.
  }
  cue(name){
    if(!this.active||!this.volume)return;
    const now=performance.now();
    if(name==='bell'&&now-this.lastBell<1650)return;
    this.lastBell=now;
    const a=this.clip(name);
    if(!a.paused)return;
    a.volume=this.volume*({bell:.27,gift:.65,sleigh:.27}[name]);
    a.currentTime=0;
    a.play().catch(()=>{});
  }
};
