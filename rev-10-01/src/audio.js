BalloonPop.Sound = class Sound {
  constructor() {
    this.voices = new Set();
    this.silent = true;
  }
  unlock() {
    if (this.silent) return;
    try {
      if (!this.ctx) {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.master = this.ctx.createGain();
        this.musicBus=this.ctx.createGain();
        this.musicBus.connect(this.master);
        const limiter=this.ctx.createDynamicsCompressor();
        limiter.threshold.value=-9;
        limiter.ratio.value=8;
        limiter.attack.value=.002;
        limiter.release.value=.09;
        this.master.connect(limiter);
        // Мягкое ограничение пиков при наложении нескольких быстрых серий.
        const ceiling=this.ctx.createWaveShaper();
        ceiling.curve=Float32Array.from({length:2049},(_,i)=>{
          const x=i/1024-1;
          return Math.abs(x)<.55?x:Math.sign(x)*(.55+.4*Math.tanh((Math.abs(x)-.55)/.4));
        });
        limiter.connect(ceiling);
        ceiling.connect(this.ctx.destination);
        const rate=this.ctx.sampleRate;
        this.noise=this.ctx.createBuffer(1,Math.ceil(rate*.2),rate);
        const samples=this.noise.getChannelData(0);
        for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
      }
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    } catch { /* Игровой процесс доступен и без Web Audio. */ }
  }
  music(enabled){
    if(this.musicBus)this.musicBus.gain.value=enabled?1:0;
  }
  silence(value) {
    this.silent = value;
    if (!this.master) return;
    this.master.gain.value = value ? 0 : 1;
    if (value) {
      for (const voice of this.voices) { voice.disconnect(); voice.stop(); }
      this.voices.clear();
      this.ctx.suspend().catch(() => {});
    } else this.ctx.resume().catch(() => {});
  }
  // Все слои используют одни часы Web Audio. Пауза отменяет и ещё
  // не прозвучавшие ноты цепочки, так что они не догонят игрока потом.
  voice(source,out,t,length,level,attack=.003,bus=this.master) {
    const gain=this.ctx.createGain();
    out.connect(gain);gain.connect(bus);
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(level,t+attack);
    gain.gain.exponentialRampToValueAtTime(.0001,t+length);
    this.voices.add(source);
    source.onended=()=>{
      this.voices.delete(source);
      source.disconnect();if(out!==source)out.disconnect();gain.disconnect();
    };
    source.start(t);source.stop(t+length);
  }
  tone(t,hz,end,seconds,level,shape='sine',bus){
    const osc=this.ctx.createOscillator();
    osc.type=shape;
    osc.frequency.setValueAtTime(hz,t);
    if(end!==hz)osc.frequency.exponentialRampToValueAtTime(end,t+seconds*.74);
    this.voice(osc,osc,t,seconds,level,.003,bus);
  }
  hiss(t,hz,seconds,level,bus){
    const src=this.ctx.createBufferSource(),filter=this.ctx.createBiquadFilter();
    src.buffer=this.noise;
    filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=.82;
    src.connect(filter);
    this.voice(src,filter,t,seconds,level,.001,bus);
  }
  play(type,combo,retro,delay=0){
    const c=this.ctx;
    if(this.silent||!this.master||c.state==='closed'||this.voices.size>96)return;
    const t=c.currentTime+delay;
    if(type==='milestone'){
      const tones=[659,830,988,1319,1661,1976];
      const size=[0,1,2,2,3,4,5,6][combo];
      for(let i=0;i<size;i++){
        const hz=tones[i]*(combo===7?1.12:1);
        this.tone(t+.065*(i+1),hz,hz,.23,retro ? .017:.047,retro?'square':'sine');
      }
      return;
    }
    if(type==='zen'){
      const note=[392,440,523,659,784,659,587,523,440,392,330,294][combo%12];
      this.tone(t,note,note,.78,.095,'sine');
      this.tone(t+.04,note*2,note*2,.48,.018,'sine');
      return;
    }
    if(type==='record'||type==='wave'||type==='win'){
      const notes=type==='wave'?[523,784]:type==='win'?[392,523,659,784,1047]:[659,784,988,1319];
      notes.forEach((f,i)=>this.tone(t+i*.092,f,f,i===notes.length-1 ? .46:.2,retro ? .032:.102,retro?'square':'sine'));
      return;
    }
    if(type==='lost'){
      this.tone(t,350,112,.3,.2,'triangle');
      return;
    }
    if(type==='crack'){
      // Короткий скол, два затухающих осколка и звон льда.
      for(const [d,f,v] of [[0,3200,.34],[.024,5250,.26],[.062,2180,.2]]){
        this.hiss(t+d,f,.065,v);
        this.tone(t+d,f*.73,f*.41,.048,v*.3,retro?'square':'triangle');
      }
      this.tone(t+.018,1620,1480,.19,.075);
      this.tone(t+.047,2760,2480,.17,.033);
      return;
    }
    if(type==='bomb'){
      this.hiss(t,460,.19,.4);
      this.tone(t,199,44,.32,.32,'triangle');
      return;
    }
    // До-мажорная гамма, затем короткие обороты в верхнем регистре.
    const step=Math.max(0,combo-1);
    const semitones=step<8?[0,2,4,5,7,9,11,12][step]:[9,12,16,19,16,12][(step-8)%6];
    const note=523.25*2**(semitones/12);
    const shape=retro?'square':'sine';
    this.hiss(t,1750,.043,retro ? .1:.22);
    const hit=delay>0 ? .64:1;
    this.tone(t,650,94,.092,hit*(retro ? .11:.32),retro?'triangle':'sine');
    this.tone(t+.018,note,note,combo===5 ? .31:.26,retro ? .059:.155,shape);
    if(type==='pulse'){
      this.tone(t+.092,note*1.25,note*1.25,.22,retro ? .013:.034,shape);
      this.tone(t+.13,note*1.5,note*1.5,.24,retro ? .012:.031,shape);
    }
    if(type==='bolt'){
      this.hiss(t,3500,.33,.23);this.tone(t,980,75,.38,.16,'triangle');
    }else if(type==='heart'){
      [660,830,990].forEach((hz,i)=>this.tone(t+.08*i,hz,hz,.19,.075,shape));
    }else if(type==='pulse'){
      this.tone(t,112,708,.22,.21,'triangle');
      this.hiss(t,910,.2,.2);
    }else if(type==='vortex'){
      this.tone(t,810,120,.35,.12,'triangle');
    }else if(type==='rainbow'||type==='rocket'){
      for(let i=0;i<3;i++)this.tone(t+i*.05,440+i*220,720+i*220,.14,.045,shape);
    }else if(type==='gold'||type==='neon'||type==='ice'){
      this.tone(t+.052,note*2,note*2,.24,retro ? .024:.049,shape);
    }
  }
};
