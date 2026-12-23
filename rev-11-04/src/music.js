// Salamander Grand Piano, Alexander Holm, CC BY 3.0
// https://creativecommons.org/licenses/by/3.0/ • https://tonejs.github.io/audio/salamander/
// Pitch, dynamics and timing arranged for Balloon Pop.
BalloonPop.Music=(()=>{
  // 32 bars in 3/4. Scale degrees are semitones relative to middle C.
  const chords=[
    [-12,-5,4],[-13,-5,2],[-15,-8,0],[-17,-8,0],
    [-19,-12,-3],[-17,-10,-3],[-14,-7,-3],[-17,-10,-1]
  ];
  const harmony=[0,1,2,3,4,6,5,7, 0,1,2,3,4,5,7,0,
                 2,3,4,0,6,2,5,7, 0,1,2,3,4,6,7,0];
  // Each pair gives an eighth-note offset and a pitch. Leave space between phrases.
  const tune=[
    [0,4,3,7,4,9],[0,7,4,2],[0,4,2,0],[],
    [0,5,3,9,4,12],[0,9,4,5],[0,4,2,2],[4,-1],
    [0,0,2,4,4,7],[0,11,3,9,4,7],[0,9,4,4],[0,7],
    [0,5,2,4,4,0],[0,2,4,5],[0,4,2,2],[0,0],
    [2,0,4,4],[0,7,4,4],[0,5,3,4,4,0],[],
    [0,2,2,5,4,9],[0,12,4,9],[0,7,2,5],[0,2,4,-1],
    [0,4,3,7,4,9],[0,7,4,2],[0,4,2,0],[4,4],
    [0,5,2,9,4,7],[0,5,3,4,4,2],[0,0,2,-1],[0,0]
  ];
  const keys=[-15,-12,-6,0,6,12];
  const names=['A2','C3','Fs3','C4','Fs4','C5'];
  async function load(ctx){
    return Promise.all(names.map(async name=>{
      const response=await fetch(BalloonPop.piano?.[name]||'src/piano/'+name+'.mp3');
      if(!response.ok)throw Error(name);
      return ctx.decodeAudioData(await response.arrayBuffer());
    }));
  }
  const retro=[
    [0,7,12,null,7,4,7,null],[4,11,14,null,11,7,4,null],
    [5,9,12,17,null,12,9,null], [7,11,14,null,12,11,7,null],
    [9,null,12,16,14,null,12,9],[5,9,12,null,9,5,4,null],
    [2,5,9,null,12,9,5,null],[7,11,14,17,14,11,7,null]
  ];
  const roots=[0,4,5,7,-3,5,2,7];
  const hz=n=>261.625565*2**(n/12);
  const library=['waltz','satie','bach','tarrega','garden'];
  return class Music{
    static get tracks(){return [...library,'shuffle'];}
    advance(){
      this.pauseTrack();
      if(!this.queue.length){
        this.queue=library.slice();
        for(let i=this.queue.length-1;i>0;i--){
          const j=Math.floor(Math.random()*(i+1));
          [this.queue[i],this.queue[j]]=[this.queue[j],this.queue[i]];
        }
        if(this.queue[0]===this.track)this.queue.push(this.queue.shift());
      }
      this.track=this.queue.shift();
      this.offset=this.position=this.index=this.next=0;
    }
    constructor(sound){
      this.mode=this.track='waltz';
      sound.pauseTrack=()=>this.pauseTrack();
      this.sound=sound;this.index=0;this.next=0;}
    reset(){this.index=0;this.next=0;this.sound.resetMix();}
    select(id){
      this.pauseTrack();
      this.mode=library.includes(id)||id==='shuffle'?id:'waltz';
      this.queue=[];
      if(this.mode==='shuffle')this.advance();
      else this.track=this.mode;
      this.offset=0;
      this.reset();
    }
    pauseTrack(){
      if(!this.source)return;
      this.offset=(this.sound.ctx.currentTime-this.started)%this.source.buffer.duration;
      this.source.onended=null;this.source.stop();this.source.disconnect();this.level.disconnect();
      this.source=null;
    }
    recording(){
      const s=this.sound,c=s.ctx,id=this.track;
      if(this.clip?.id!==id){
        const clip=this.clip={id};
        fetch(BalloonPop.classics?.[id]||'src/classics/'+id+'.mp3')
          .then(r=>{if(!r.ok)throw Error(id);return r.arrayBuffer();})
          .then(data=>c.decodeAudioData(data))
          .then(buffer=>{clip.buffer=buffer;})
          .catch(()=>{clip.failed=true;});
      }
      if(this.clip.failed){
        if(this.mode==='shuffle'){this.advance();return;}
        return this.chamber();
      }
      if(this.source||!this.clip.buffer)return;
      const source=this.source=c.createBufferSource(),gain=this.level=c.createGain();
      source.buffer=this.clip.buffer;source.loop=this.mode!=='shuffle';
      if(!source.loop)source.onended=()=>{
        if(this.source!==source)return;
        this.source=null;source.disconnect();gain.disconnect();
        this.advance();
      };
      source.connect(gain);gain.connect(s.musicBus);
      gain.gain.setValueAtTime(0,c.currentTime);
      gain.gain.linearRampToValueAtTime(id==='bach'?.32:.26,c.currentTime+.18);
      this.started=c.currentTime-this.offset;
      source.start(0,this.offset);
    }
    piano(t,pitch,volume,length){
      const s=this.sound,c=s.ctx;
      const key=keys.reduce((a,b)=>Math.abs(pitch-b)<Math.abs(pitch-a)?b:a);
      const source=c.createBufferSource(),gain=c.createGain();
      source.buffer=this.bank[keys.indexOf(key)];
      source.playbackRate.value=2**((pitch-key)/12);
      source.connect(gain);gain.connect(s.musicBus);
      gain.gain.setValueAtTime(volume,t);
      gain.gain.setTargetAtTime(0,t+length,.10);
      s.voices.add(source);
      source.onended=()=>{s.voices.delete(source);source.disconnect();gain.disconnect();};
      source.start(t);source.stop(t+length+.7);
    }
    chamber(){
      const s=this.sound,c=s.ctx;
      if(!this.bank){
        if(!this.loading&&c.decodeAudioData){
          this.loading=load(c).then(bank=>{this.bank=bank;})
            .catch(error=>console.warn('Piano unavailable',error));
        }
        return;
      }
      while(this.next<c.currentTime+.085){
        if(this.mode==='shuffle'){
          if(this.position>=192){this.advance();return;}
          this.index=this.position++;
        }
        const bar=Math.floor(this.index/6)%32,i=this.index%6,t=this.next;
        const chord=chords[harmony[bar]],line=tune[bar];
        s.root=chord[0]+12;
        const step=30/(76+3*Math.sin(bar*Math.PI/8)-(bar%8===7?5:0));
        s.beat=step;
        if(t>=Math.max(s.busyUntil,s.accentUntil)){
          if(i===0)this.piano(t,chord[0],.19,step*4);
          if(i===1||i===3&&bar%4!==3)this.piano(t+.012,chord[(i+1)/2],.12,step*2.7);
          for(let j=0;j<line.length;j+=2){
            if(line[j]===i)this.piano(t+.018,line[j+1],i===0?.34:.26,step*((line[j+2]??6)-i+.35));
          }
        }
        this.next+=step;this.index++;
      }
    }
    update(game,pixel,enabled){
      const s=this.sound,c=s.ctx;
      if(!enabled||s.silent||!s.master||c.state!=='running')return;
      if(this.next<c.currentTime)this.next=c.currentTime+.012;
      if(pixel||game.zen)this.pauseTrack();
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
        const quiet=c.currentTime<Math.max(s.busyUntil,s.accentUntil);
        if(quiet!==s.ducked){
          const gain=s.musicBus.gain;
          gain.cancelScheduledValues(c.currentTime);
          gain.setTargetAtTime(quiet?.36:1,c.currentTime,quiet?.016:.105);
          s.ducked=quiet;
        }
        return this.track==='waltz'?this.chamber():this.recording();
      }
      // Планируем лишь ближайшую восьмую. В фоне тактовый счётчик стоит.
      while(this.next<c.currentTime+.085){
        const beat=this.index%8,bar=Math.floor(this.index/8)%8;
        const t=this.next,root=roots[bar];
        const note=retro[bar][beat];
        const voice=(pitch,duration,vol,shape)=>s.tone(t,hz(pitch),hz(pitch),duration,vol,shape,s.musicBus);
        if(beat%4===0){
          voice(root-12,step*2.15,.087,'triangle');
          s.tone(t,127,53,.14,.088,'sine',s.musicBus);
        }else if(beat%4===2){
          voice(root-5,step*1.27,.052,'triangle');
          s.hiss(t,2100,.075,.042,s.musicBus);
        }
        if(note!==null)voice(note,step*.78,.016,'square');
        if(beat%2===1){
          s.hiss(t,6200,.053,intense ? .042:.021,s.musicBus);
          if(game.stage>=3)voice(root+[19,24,19,26][(beat-1)/2],step*.82,.008,'square');
        }
        if(game.stage>=4&&beat%4===0)voice(root+7,step*1.6,.008,'triangle');
        if(game.stage>=6&&beat===6)voice(root+24,step*1.8,.009,'sine');
        if(intense&&beat%4===3)s.tone(t,112,57,.09,.055,'sine',s.musicBus);
        this.next+=step;this.index++;
      }
    }
  };
})();
