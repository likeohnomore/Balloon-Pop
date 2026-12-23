// One decoded loop per active landscape, independent of the music switch.
BalloonPop.Atmosphere=class {
  constructor(sound){
    this.sound=sound;
    this.volume=30;
    sound.stopAtmosphere=()=>this.stop();
  }
  stop(fade=false){
    const live=this.live;
    if(!live)return;
    this.live=null;
    const t=this.sound.ctx.currentTime;
    if(fade)live.gain.gain.setTargetAtTime(0,t,.09);
    live.source.stop(t+(fade?.55:0));
  }
  update(world,music,pixel=false){
    const s=this.sound,c=s.ctx;
    if(pixel||!this.volume||s.silent||!s.master||c.state!=='running'){
      this.stop(!s.silent);
      return;
    }
    if(this.clip?.world!==world){
      this.stop(true);
      const clip=this.clip={world};
      fetch(BalloonPop.inlineAtmos?.[world]||'src/atmos/'+world+'.mp3')
        .then(r=>{if(!r.ok)throw Error(world);return r.arrayBuffer();})
        .then(data=>c.decodeAudioData(data))
        .then(buffer=>{clip.buffer=buffer;})
        .catch(()=>{clip.failed=true;});
    }
    if(!this.clip.buffer)return;
    const t=c.currentTime;
    if(!this.live){
      const source=c.createBufferSource(),gain=c.createGain();
      source.buffer=this.clip.buffer;source.loop=true;
      source.connect(gain);gain.connect(s.master);
      gain.gain.value=0;
      source.onended=()=>{source.disconnect();gain.disconnect();};
      source.start(t);
      this.live={source,gain};
    }
    const quiet=t<Math.max(s.busyUntil,s.accentUntil);
    const target=this.volume/100*(music?.12:.20)*(quiet?.28:1);
    const live=this.live;
    if(target===live.target)return;
    live.gain.gain.setTargetAtTime(target,t,quiet?.035:.45);
    live.target=target;
  }
};
