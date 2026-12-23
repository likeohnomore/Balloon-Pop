// Собственная восьмитактовая тема. Значения — полутоны от до, null — пауза.
// Бас, мелодия, ритм и подголосок звучат через один регулятор музыки.
BalloonPop.Music=(()=>{
  const modern=[
    [4,null,7,9,null,7,4,null], [2,4,0,null,null,4,7,null],
    [5,null,9,12,null,9,7,null],[4,2,null,0,2,null,7,null],
    [9,7,null,4,0,null,4,7],[9,null,5,4,null,2,0,null],
    [2,5,9,null,7,5,2,null],[7,null,11,9,7,null,null,2]
  ];
  const retro=[
    [0,7,12,null,7,4,7,null],[4,11,14,null,11,7,4,null],
    [5,9,12,17,null,12,9,null], [7,11,14,null,12,11,7,null],
    [9,null,12,16,14,null,12,9],[5,9,12,null,9,5,4,null],
    [2,5,9,null,12,9,5,null],[7,11,14,17,14,11,7,null]
  ];
  const roots=[0,4,5,7,-3,5,2,7];
  const hz=n=>261.625565*2**(n/12);
  return class Music{
    constructor(sound){this.sound=sound;this.index=0;this.next=0;}
    reset(){this.index=0;this.next=0;this.sound.resetMix();}
    update(game,pixel,enabled){
      const s=this.sound,c=s.ctx;
      if(!enabled||s.silent||!s.master||c.state!=='running')return;
      if(this.next<c.currentTime)this.next=c.currentTime+.012;
      if(game.zen){
        if(this.next<c.currentTime+.085){
          const bass=[0,-5,-3,-5][Math.floor(this.index/4)%4];
          s.tone(this.next,hz(bass-12),hz(bass-12),2.6,.038,'sine',s.musicBus);
          s.tone(this.next+.05,hz(bass+7),hz(bass+7),2.2,.015,'sine',s.musicBus);
          this.next+=2.1;this.index++;
        }
        return;
      }
      const intense=game.festival>0||game.finale||!!game.special;
      const bpm=104+Math.min(14,(game.wave||game.config.world)*2)+(intense?23:0)+game.stage*3;
      const step=30/bpm;
      if(!pixel){
        s.beat=step;
        const quiet=c.currentTime<Math.max(s.busyUntil,s.accentUntil);
        if(quiet!==s.ducked){
          const gain=s.musicBus.gain;
          gain.cancelScheduledValues(c.currentTime);
          gain.setTargetAtTime(quiet?.36:1,c.currentTime,quiet?.016:.105);
          s.ducked=quiet;
        }
      }
      // Планируем лишь ближайшую восьмую. В фоне тактовый счётчик стоит.
      while(this.next<c.currentTime+.085){
        const beat=this.index%8,bar=Math.floor(this.index/8)%8;
        const t=this.next,root=roots[bar];
        const quiet=!pixel&&t<Math.max(s.busyUntil,s.accentUntil);
        if(!pixel)s.root=root;
        const note=(pixel?retro:modern)[bar][beat];
        const voice=(pitch,duration,vol,shape)=>s.tone(t,hz(pitch),hz(pitch),duration,vol,shape,s.musicBus);
        if(beat%4===0){
          voice(root-12,step*2.15,.087,'triangle');
          s.tone(t,127,53,.14,.088,'sine',s.musicBus);
        }else if(beat%4===2){
          voice(root-5,step*1.27,.052,'triangle');
          s.hiss(t,2100,.075,.042,s.musicBus);
        }
        if(quiet){
          this.next+=step;this.index++;continue;
        }
        // In the last measures trade the high counterline for a rising pulse.
        if(!pixel&&game.finale&&beat%2===0){
          const lift=game.time<=3?12:game.time<=6?7:0;
          voice(root+lift,step*.86,.052,'triangle');
        }
        if(note!==null)voice(note,pixel?step*.78:step*1.4,pixel ? .016:.058,pixel?'square':'sine');
        if(beat%2===1){
          s.hiss(t,6200,.053,intense ? .042:.021,s.musicBus);
          if(game.stage>=3&&(pixel||!game.finale))voice(root+[19,24,19,26][(beat-1)/2],step*.82,pixel ? .008:.034,pixel?'square':'triangle');
        }
        if(game.stage>=4&&beat%4===0)voice(root+7,step*1.6,pixel ? .008:.021,'triangle');
        if(game.stage>=6&&beat===6)voice(root+24,step*1.8,pixel ? .009:.026,'sine');
        if(intense&&beat%4===3)s.tone(t,112,57,.09,.055,'sine',s.musicBus);
        this.next+=step;this.index++;
      }
    }
  };
})();
