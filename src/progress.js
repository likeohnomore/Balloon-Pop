BalloonPop.Progress = (() => {
  'use strict';
  const {levels, stars, worlds, gate} = BalloonPop;
  const featKeys=['streak','burst','gold','clean','wave','precise','lightning'];
  const winterRecords=(...lists)=>BalloonPop.Winter.chapters.map(({goal},i)=>
    Math.max(0,...lists.map(a=>Number.isInteger(a?.[i])&&a[i]<=goal?a[i]:0)));
  // Monotonic totals keep an older tab/cloud copy from refunding spent boosts.
  const refill=5;
  const boostKinds=['heart','errors'];
  const demoKey='.demoBoosts08';
  function wallet(...sources){
    const max=k=>Math.max(0,...sources.map(s=>Number.isSafeInteger(s?.[k])&&s[k]>=0?s[k]:0));
    const rounds=max('rounds'),issued=1+Math.floor(rounds/refill);
    return {rounds,heart:Math.min(issued,max('heart')),errors:Math.min(issued,max('errors'))};
  }
  function clean(raw) {
    // В старом формате каждое поле-массив содержало 25 рекордов.
    // Сохраняем ровно тот максимум, по которому открывались миры.
    const lists = raw?.mode && Array.isArray(raw.tap)
      ? Object.values(raw).filter(a => Array.isArray(a) && a.length === levels.length)
      : [raw?.tap];
    const tap = levels.map((_, i) => lists.reduce((best,a) => {
      const n = a?.[i];
      return Number.isSafeInteger(n) && n > best && n <= 50000 ? n : best;
    },0));
    return {
      tap,
      winter:winterRecords(raw?.winter),
      boosts:wallet(raw?.boosts),
      trials:levels.map((_,i)=>{
        const trial=raw?.trials?.[i],best=trial?.best;
        const old=stars(i,tap[i]);
        const rating=Number.isInteger(trial?.stars)&&trial.stars>=0&&trial.stars<=5?
          Math.min(old,trial.stars):old;
        return {best:Number.isSafeInteger(best)&&best>0&&best<=50000?best:0,done:trial?.done===true,stars:rating};
      }),
      material:Number.isInteger(raw?.material)?raw.material:0,
      effect:Number.isInteger(raw?.effect)?raw.effect:0,
      views:worlds.map((_,i)=>Number.isInteger(raw?.views?.[i])&&raw.views[i]>=0&&raw.views[i]<=5?raw.views[i]:-1),
      feats:Object.fromEntries(featKeys.map(k=>[k,Number.isSafeInteger(raw?.feats?.[k])&&raw.feats[k]>0?raw.feats[k]:0])),
      bestRun:Number.isSafeInteger(raw?.bestRun)&&raw.bestRun>0?raw.bestRun:0,
      music:raw?.music!==false,
      sounds:[1,1,2].map((d,i)=>[0,1,2].includes(raw?.sounds?.[i])?raw.sounds[i]:d),
      backdrop:[0,1,2].includes(raw?.backdrop)?raw.backdrop:0,
      theme:raw?.theme === 'retro' ? 'retro' : 'modern',
      muted:raw?.muted === true,
      modified:Number.isSafeInteger(raw?.modified) ? raw.modified : 0
    };
  }

  function merge(a, b) {
    const data = clean(b.modified > a.modified ? b : a);
    for(const k of featKeys)data.feats[k]=Math.max(a.feats[k],b.feats[k]);
    data.tap = levels.map((_, i) => Math.max(a.tap[i], b.tap[i]));
    data.trials=levels.map((_,i)=>({
      stars:Math.max(a.trials[i].stars,b.trials[i].stars),
      best:Math.max(a.trials[i].best,b.trials[i].best),
      done:a.trials[i].done||b.trials[i].done
    }));
    data.bestRun=Math.max(a.bestRun,b.bestRun);
    data.winter=winterRecords(a.winter,b.winter);
    data.boosts=wallet(a.boosts,b.boosts);
    return data;
  }

  return class Progress {
    static packSize=5;
    constructor(platform, notify) {
      this.p = platform;
      this.notify = notify;
      const owner=platform.sdk.local?'local':platform.user||'offline';
      const prefix=platform.preview?'balloon-pop.preview.':'balloon-pop.';
      // Older versions calculate stars from the score and discard explicit ratings.
      this.key=prefix+'v1203.'+owner;
      this.previousKey=prefix+'v601.'+owner;
      this.data = clean();
      this.demo={heart:0,errors:0};
      this.lastWrite = 0;
      this.dirty = this.busy = this.haveCloud = false;
    }
    storageKey(suffix){
      // Zen preferences and archived daily records still have the same format.
      return (suffix==='.zen'||suffix.startsWith('.day.')?this.previousKey:this.key)+suffix;
    }
    load(suffix = '') {
      try { return JSON.parse(this.p.storage.getItem(this.storageKey(suffix))); }
      catch { return null; }
    }
    store(value, suffix = '') {
      try {
        if (value) this.p.storage.setItem(this.storageKey(suffix), JSON.stringify(value));
        else this.p.storage.removeItem(this.storageKey(suffix));
        this.local = true;
      } catch { this.local = false; }
    }
    async init() {
      let initial=this.load();
      if (!initial) {
        const previous=(version,suffix='')=>{
          try{return JSON.parse(this.p.storage.getItem(this.previousKey.replace('.v601.',version)+suffix)||'null');}
          catch{return null;}
        };
        initial=previous('.v601.');
        if(initial){
          const paused=previous('.v601.','.round');
          if(paused&&!this.load('.round'))this.store(paused,'.round');
        }else initial=previous('.v6.')||previous('.v5.')||previous('.v4.')||previous('.v3.')||previous('.v2.');
        if (!initial && !this.p.preview) {
          try { initial=this.p.preferences(previous('.v1.')); } catch {}
        }
      }
      this.data=clean(initial);
      this.data.boosts=wallet(this.data.boosts,this.load('.boosts06'));
      this.readDemo();
      // Older versions share this profile and discard unrecognised keys.
      this.data.winter=winterRecords(this.data.winter,this.load('.winter26'),this.load('.winter26plus'));
      if (this.p.player) {
        try {
          const saved = await this.p.read();
          const remote = clean(saved);
          this.haveCloud = true;
          this.data = merge(this.data, remote);
          this.dirty = !!saved?.mode || JSON.stringify(this.data) !== JSON.stringify(remote);
        } catch { this.dirty = true; }
      }
      this.store(this.data.boosts,'.boosts06');
      this.store(this.data);
      if(this.data.winter.some(Boolean))this.store(this.data.winter,'.winter26plus');
      this.status();
      if (this.dirty) this.schedule(1500);
    }
    status() {
      this.notify(!this.local && !this.haveCloud ? 'localOnly' :
        (!this.p.sdk.local && !this.haveCloud ? 'noCloud' : ''));
    }
    get records() { return this.data.tap; }
    count(i) {
      return this.data.trials[i].stars;
    }
    worldStars(w) {
      let sum=0;
      for(let i=w*5;i<w*5+5;i++) sum+=this.count(i);
      return sum;
    }
    get total() { return worlds.reduce((n,_,w)=>n+this.worldStars(w),0); }
    worldOpen(w) {
      if (w<0 || w>=worlds.length) return false;
      if (this.p.preview) return true;
      for(let k=0;k<w;k++) if(this.worldStars(k)<gate) return false;
      return true;
    }
    open(i) {
      if (!Number.isInteger(i) || i<0 || i>=levels.length) return false;
      if (this.p.preview) return true;
      const {world,slot}=levels[i];
      return this.worldOpen(world) && (slot===0 || this.count(i-1)>0);
    }
    // A locked tile is a preview. Its return button must always lead to a playable level.
    route(i) {
      if(this.open(i))return null;
      const {world}=levels[i];
      for(let w=0;w<world;w++){
        const remaining=gate-this.worldStars(w);
        if(remaining>0)return {to:this.suggest(w),world:w,remaining};
      }
      let to=i-1;
      while(to>0&&!this.open(to))to--;
      return {to,world,remaining:0};
    }
    suggest(w) {
      const first=w*5;
      for(let i=first;i<first+5;i++) if (!this.count(i)) return i;
      // После пяти побед предлагаем улучшить самый слабый результат.
      let pick=first;
      for(let i=first+1;i<first+5;i++) if(this.count(i)<this.count(pick)) pick=i;
      return pick;
    }
    get initialLevel() {
      if (this.p.preview) return 0;
      for(let w=0;w<worlds.length;w++) {
        const i=this.suggest(w);
        if (!this.count(i) || !this.worldOpen(w+1)) return i;
      }
      return 0;
    }
    collect(g){
      const values={streak:g.counters.chain,burst:g.bestBurst,gold:g.counters.gold,
        precise:!g.wave&&g.earned&&!g.bombHits&&!g.emptyHits?1:0,lightning:g.bestBolt,
        clean:!g.wave&&g.earned&&!g.bombHits?1:0,wave:g.wave};
      let changed=false;
      for(const k of featKeys)if(values[k]>this.data.feats[k]){
        this.data.feats[k]=values[k];changed=true;
      }
      if(changed)this.save(false);
    }
    choice(key){
      const id=this.data[key];
      return BalloonPop.Workshop.allowed(this,key,id)?id:0;
    }
    settings(changes) {
      for(const key of ['material','effect']){
        if(BalloonPop.Workshop.allowed(this,key,changes[key]))this.data[key]=changes[key];
      }
      const {world,view}=changes;
      if(Number.isInteger(world)&&worlds[world]&&Number.isInteger(view)&&view>=-1&&view<=Math.floor(this.worldStars(world)/5))
        this.data.views[world]=view;
      if(Array.isArray(changes.sounds)&&changes.sounds.length===3&&
         [0,1,2].every(i=>[0,1,2].includes(changes.sounds[i])))this.data.sounds=changes.sounds.slice();
      if ([0,1,2].includes(changes.backdrop)) this.data.backdrop=changes.backdrop;
      if (changes.theme==='modern' || changes.theme==='retro') this.data.theme=changes.theme;
      if (typeof changes.muted==='boolean') this.data.muted=changes.muted;
      if (typeof changes.music==='boolean') this.data.music=changes.music;
      this.data.modified=Date.now();
      this.save(false);
    }
    get untilRefill(){return refill-this.data.boosts.rounds%refill;}
    // Test credits belong to this browser and profile. They must never be
    // uploaded as purchases or counted as free campaign attempts.
    readDemo(){
      const saved=this.load(demoKey);
      if(!saved)return;
      for(const k of boostKinds){
        const n=saved[k];
        this.demo[k]=Number.isSafeInteger(n)&&n>=0&&n<=1e9?n:0;
      }
    }
    grantDemo(source,kind){
      const pack=source==='pack';
      if(!pack&&(source!=='video'||!boostKinds.includes(kind)))return false;
      this.readDemo();
      const keys=pack?boostKinds:[kind],amount=pack?Progress.packSize:1;
      if(keys.some(k=>this.demo[k]+amount>1e9))return false;
      for(const k of keys)this.demo[k]+=amount;
      this.store(this.demo,demoKey);
      return true;
    }
    available(kind){
      if(!boostKinds.includes(kind))return 0;
      const b=this.data.boosts;
      return this.demo[kind]+1+Math.floor(b.rounds/refill)-b[kind];
    }
    spendBoost(kind){
      this.readDemo();
      if(!this.available(kind))return false;
      if(this.demo[kind]){
        this.demo[kind]--;
        this.store(this.demo,demoKey);
      }else this.data.boosts[kind]++;
      return true;
    }
    // An unused heart can be put back. A rescue or a prior debit is final.
    // Only offer the exact award that equipping −5 before play would give.
    boostOffer(g){
      if(!g?.campaign||!g.settled||!g.ended||!g.ratingRules||!g.missionRules||
         g.challenge||g.rescued||g.boostPaid||!g.finishOK)return 0;
      const award=g.ratingFor(g.discountedErrors);
      return award>Math.max(g.rating,this.count(g.level))?award:0;
    }
    applyOffer(g,expected){
      if(!expected||expected!==this.boostOffer(g)||!this.spendBoost('errors'))return false;
      g.boost='errors';
      g.boostPaid=true;
      // The unassisted round already recorded its score, feats and free refill.
      this.data.trials[g.level].stars=expected;
      this.store(this.data.boosts,'.boosts06');
      this.save(true);
      return true;
    }
    revive(g){
      if(!g?.canRevive||!this.spendBoost('heart'))return false;
      g.rescue();
      g.boostPaid=true;
      this.store(this.data.boosts,'.boosts06');
      this.store(g.snapshot(),'.round');
      this.save(false);
      return true;
    }
    // A fatal skull spends the spare life immediately, even before a restart.
    // Compare the provisional award with both the unassisted round (boostUsed)
    // and the saved stars, before finish() updates the map. This also covers
    // a resumed Rev_12_05_06 round without changing the saved game format.
    settleBoost(g){
      if(!g.campaign||!g.ratingRules||g.challenge||g.settled)return;
      const improves=g.boost!=='errors'||(g.ended&&g.rating>this.count(g.level));
      if(improves&&g.boostUsed&&!g.boostPaid&&this.spendBoost(g.boost)){
        g.boostPaid=true;
      }else if(!g.ended)return;
      if(g.ended){
        this.data.boosts.rounds++;
        g.settled=true;
      }
      this.store(this.data.boosts,'.boosts06');
      this.save(false);
    }
    finishWinter(i,n){
      const {chapters,level}=BalloonPop.Winter;
      if(!Number.isInteger(i)||!chapters[i]||i>level(this.data.winter)||
         !Number.isInteger(n)||n<=this.data.winter[i]||n>chapters[i].goal)return false;
      this.data.winter[i]=n;
      this.store(this.data.winter,'.winter26plus');
      this.save(true);
      return n===chapters[i].goal;
    }
    rememberRun(score) {
      if(!Number.isSafeInteger(score)||score<=this.data.bestRun)return;
      this.data.bestRun=score;
      this.save(true);
    }
    // Old gold/chain scores still unlock stars. Compare like-for-like on new attempts.
    best(i){
      return ['gold','chain'].includes(levels[i].task)?this.data.trials[i].best:this.records[i];
    }
    finish(i,score,mastered=false,modernRules=true,rating=stars(i,score),legacy=false) {
      const trial=this.data.trials[i];
      const award=Number.isInteger(rating)?Math.min(stars(i,score),rating):0;
      const diamond=mastered&&(trial.stars===5||(legacy&&award===5));
      const record=score>(modernRules?this.best(i):this.records[i]);
      const changed=record||score>this.records[i]||award>trial.stars||(diamond&&!trial.done);
      trial.stars=Math.max(trial.stars,award);
      this.records[i]=Math.max(score,this.records[i]);
      if(modernRules)trial.best=Math.max(score,trial.best);
      if(diamond)trial.done=true;
      if(changed)this.save(true);
      this.store(null, '.round');
      return record;
    }
    save(now) {
      this.store(this.data);
      this.status();
      if (!this.p.player || this.p.accountOpen) return;
      this.dirty = true;
      if (now) this.flush();
      else this.schedule(650);
    }
    schedule(delay) {
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.flush(), delay);
    }
    async flush() {
      if (!this.dirty || this.busy || this.p.accountOpen || !this.p.player) return;
      const wait = this.lastWrite + 3300 - Date.now();
      if (wait > 0) return this.schedule(wait);
      this.busy = true;
      this.dirty = false;
      this.lastWrite = Date.now();
      let retry = false;
      try {
        // При ошибке чтения сначала повторяем чтение, чтобы не затереть удалённый рекорд.
        if (!this.haveCloud) {
          const remote = clean(await this.p.read());
          this.data = merge(this.data, remote);
          this.store(this.data.boosts,'.boosts06');
          this.store(this.data);
        }
        if (!this.p.accountOpen) await this.p.write(clean(this.data));
        this.haveCloud = true;
      } catch {
        this.haveCloud = false;
        this.dirty = retry = true;
      } finally {
        this.busy = false;
        this.status();
        if (this.dirty && !this.p.accountOpen) this.schedule(retry ? 15000 : 3300);
      }
    }
  };
})();
