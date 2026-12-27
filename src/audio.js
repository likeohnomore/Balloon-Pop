// File origins cannot fetch adjacent MP3s in Chrome. Only loose local pages
// need this shared pack. Hosted audio stays on demand and Test is self-contained.
BalloonPop.decodeClip=(()=>{
  let localPack;
  return async(ctx,bank,key,folder)=>{
    if(globalThis.location?.protocol==='file:'&&!BalloonPop[bank]){
      localPack??=new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.onload=resolve;
        script.onerror=()=>reject(Error('Missing local audio pack'));
        script.src='local-audio.js';
        document.head.append(script);
      });
      await localPack;
    }
    const url=BalloonPop[bank]?.[key]||'src/'+folder+'/'+key+'.mp3';
    const response=await fetch(url);
    if(!response.ok)throw Error(String(key));
    return ctx.decodeAudioData(await response.arrayBuffer());
  };
})();

BalloonPop.Sound = class Sound {
  constructor() {
    this.feedbackVolume=35;
    this.voices = new Set();
    this.samples=new Map();
    this.sounds=[1,1,2];
    this.resetMix();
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
  static reward({world,badge,record,daily,stars}){
    if(world)return 'world';
    if(badge)return 'badge';
    if(daily)return 'daily';
    if(record)return 'best';
    return stars?'stars':null;
  }
  feedback(kind,pixel=false,stars=3){
    const c=this.ctx;
    if(!this.feedbackVolume||this.silent||!this.master||c.state==='closed')return false;
    const t=c.currentTime,volume=this.feedbackVolume/100;
    if(kind==='tap'){
      if(t<this.tapUntil||t<this.prizeUntil)return false;
      this.tapUntil=t+.14;
      this.tone(t,pixel?392:380,pixel?294:175,.063,volume*(pixel?.032:.087),pixel?'square':'sine');
      if(!pixel)this.hiss(t,1150,.026,volume*.022);
      return true;
    }
    // One short accent replaces the old win cue, even for several unlocks.
    const notes={
      stars:[330,440,554].slice(0,Math.min(3,Math.ceil(stars/2))),
      badge:[494,659],world:[330,494,659],daily:[392,523],best:[440,554,659]
    }[kind];
    if(!notes?.length)return false;
    const gap=kind==='world'?.139:.098;
    notes.forEach((hz,i)=>{
      const start=t+.045+i*gap,tail=i===notes.length-1;
      const length=pixel?.108:tail?.36:.215;
      this.tone(start,hz,hz,length,volume*(pixel?.039:.103),pixel?'square':'sine');
      if(!pixel)this.tone(start,hz*2.01,hz*2,.089,volume*.019,'sine');
    });
    this.prizeUntil=t+.045+(notes.length-1)*gap+.36;
    return true;
  }
  resetMix(){
    this.echoes=[];
    this.chainNotes=0;
    this.busyUntil=0;
    this.accentUntil=0;
    this.beat=.25;
    this.root=0;
  }
  music(enabled){
    if(!enabled)this.pauseTrack?.();
    this.ducked=false;
    if(this.musicBus){
      this.musicBus.gain.cancelScheduledValues(this.ctx.currentTime);
      this.musicBus.gain.value=enabled?1:0;
    }
  }
  stopVoices(){
    this.stopAtmosphere?.();
    this.pauseTrack?.();
    for(const voice of this.voices){voice.disconnect();voice.stop();}
    this.voices.clear();
    this.resetMix();
  }
  silence(value) {
    this.silent = value;
    if (!this.master) return;
    this.master.gain.value = value ? 0 : 1;
    if (value) {
      this.stopVoices();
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
  prepare(){
    if(this.ready)return;
    const bank=this.ready=new Map(),synth=BalloonPop.Synth;
    // Prepare the selected chain first. Other styles stay available for the sound lab.
    const keys=[];
    for(const style of new Set([this.sounds[2],...this.sounds,0,1,2]))
      for(let i=0;i<9;i++)keys.push(style*9+i);
    const keep=(key,data)=>{if(!this.samples.has(key))bank.set(key,data);};
    let worker,url;
    const finish=()=>{
      worker?.terminate();
      if(url)URL.revokeObjectURL(url);
    };
    const fallback=()=>{
      finish();
      // A host can forbid workers. Never synthesize a whole chord on the input thread.
      const idle=window.requestIdleCallback?.bind(window)||((fn)=>setTimeout(fn,32));
      const next=()=>{
        const key=keys.shift();
        if(!bank.has(key)&&!this.samples.has(key))keep(key,synth.sample(key));
        if(keys.length)idle(next);
      };
      idle(next);
    };
    try{
      if(location.protocol==='file:'||document.documentElement.hasAttribute('data-playtest'))
        url=URL.createObjectURL(new Blob([synth.workerSource()],{type:'text/javascript'}));
      worker=new Worker(url||'src/synth.js');
      worker.onerror=event=>{event.preventDefault();fallback();};
      worker.onmessage=({data:{key,samples}})=>{
        keep(key,samples);
        if(key===keys[keys.length-1])finish();
      };
      worker.postMessage(keys);
    }catch{fallback();}
  }
  pop(t,style,index,level){
    const {rate,sample}=BalloonPop.Synth;
    const key=style*9+index;
    if(!this.samples.has(key)){
      const data=this.ready?this.ready.get(key):sample(key);
      // A tap immediately after startup still gets a short pop while the worker is busy.
      if(!data){
        this.hiss(t,1300,.035,level*.18);
        this.tone(t,320,90,.085,level*.36);
        return;
      }
      const buffer=this.ctx.createBuffer(1,data.length,rate);
      buffer.getChannelData(0).set(data);
      this.ready?.delete(key);
      this.samples.set(key,buffer);
    }
    const source=this.ctx.createBufferSource(),gain=this.ctx.createGain();
    source.buffer=this.samples.get(key);
    gain.gain.value=level;
    source.connect(gain);gain.connect(this.master);
    this.voices.add(source);
    source.onended=()=>{this.voices.delete(source);source.disconnect();gain.disconnect();};
    source.start(t);
  }
  // One gesture owns the lead. Schedule only sparse tails, even when two
  // cascades overlap or rocket arrivals come out of chronological order.
  cascade(t,delay,pixel){
    if(!delay){
      this.chainNotes=0;
      this.busyUntil=Math.max(this.busyUntil,t+.45);
    }
    if(delay&&this.chainNotes>=5)return false;
    this.echoes=this.echoes.filter(at=>at>this.ctx.currentTime-.08);
    if(delay&&this.echoes.some(at=>Math.abs(at-t)<.078))return false;
    this.echoes.push(t);
    if(delay){
      const step=++this.chainNotes;
      if(!pixel)this.pop(t,this.sounds[2],step,.19-step*.015);
      this.busyUntil=Math.max(this.busyUntil,t+.18);
    }
    return true;
  }
  accent(t,stage){
    const patterns=[[],[12],[12,16],[12,19],[12,16,19],[12,19,24],[12,16,19,24],[12,19,24,28,31]];
    const gap=this.beat*.5;
    const start=Math.max(t+.045,this.busyUntil-.11);
    const notes=patterns[stage];
    notes.forEach((n,i)=>{
      const hz=261.625565*2**((this.root+n)/12);
      this.tone(start+i*gap,hz,hz,i===notes.length-1?.34:.17,.063,'sine');
    });
    this.accentUntil=start+gap*notes.length+.1;
  }
  modern(type,t,combo,scene){
    const level=scene===2?.29:.48;
    const index=Math.max(0,combo-1)%9;
    if(type==='bomb'){
      this.hiss(t,650,.18,.37);
      this.tone(t,210,41,.37,.31,'triangle');
      this.tone(t+.04,95,38,.44,.17);
      return;
    }
    this.pop(t,this.sounds[scene],index,level);
    const bell=(delay,hz,duration=.28)=>this.tone(t+delay,hz,hz,duration,level*.17);
    switch(type){
      case 'bolt':
        for(const [d,f] of [[0,4200],[.045,2400],[.102,5300]]){
          this.hiss(t+d,f,.085,.23);this.tone(t+d,f*.42,142,.105,.067,'triangle');
        }
        break;
      case 'heart': [523,659,784,1047].forEach((f,i)=>bell(.065*i,f,.46));break;
      case 'ice': case 'frozen':
        this.hiss(t,5400,.07,.17);bell(.012,1760);bell(.047,2637);bell(.092,2093);break;
      case 'vortex':
        for(const f of [145,217,290])this.tone(t,f,f*4,.62,.066,'sine');
        for(let i=0;i<4;i++)this.hiss(t+i*.078,580+i*530,.17,.065+i*.025);
        break;
      case 'pulse': this.tone(t,128,680,.26,.17,'triangle');this.hiss(t,950,.2,.16);break;
      case 'rocket':this.tone(t,260,1650,.34,.12,'triangle');this.hiss(t,1900,.18,.14);break;
      case 'rainbow':[523,659,784,988].forEach((f,i)=>bell(.045*i,f));break;
      case 'gold':bell(.01,1319);bell(.062,1976);break;
      case 'neon':this.tone(t,990,1980,.19,.075,'triangle');break;
    }
  }
  play(type,combo,retro,delay=0,scene=0){
    const c=this.ctx;
    if(this.silent||!this.master||c.state==='closed'||this.voices.size>96)return;
    const t=c.currentTime+delay;
    if(scene===2){
      if(type==='crack'||!this.cascade(t,delay,retro))return;
      if(delay&&!retro)return;
    }
    if(!retro&&type==='milestone')return this.accent(t,combo);
    // The result screen handles records together with other unlocks.
    if(type==='record')return;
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
    if(type==='wave'){
      const notes=[523,784];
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
    if(!retro)return this.modern(type,t,combo,scene);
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
