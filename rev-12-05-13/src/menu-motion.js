// Decorations and screen changes never gate input or own the game clock.
BalloonPop.MenuMotion = class {
  constructor(layer, reduced) {
    this.layer=layer;
    this.reduced=reduced;
    this.key=null;
    this.fade=null;
    this.running=new WeakMap();
  }
  enter(element,dx=0,dy=0,duration=210){
    if(this.reduced||!element?.animate||element.hidden)return;
    this.running.get(element)?.cancel();
    const animation=element.animate([
      {opacity:.35,translate:dx+'px '+dy+'px'},
      {opacity:1,translate:'0px 0px'}
    ],{duration,easing:'cubic-bezier(.2,.8,.25,1)'});
    this.running.set(element,animation);
  }
  clear(){
    const layer=this.layer;
    if(this.fade){
      this.fade.onfinish=null;
      this.fade.cancel();
      this.fade=null;
    }
    layer.hidden=true;
    layer.style.opacity='';
    if(layer.width>1)layer.width=1;
  }
  // The same canvas belongs to the endless wave transition outside the menu.
  beforeLayout(sky,key,duration=360){
    if(key===this.key)return;
    const changed=this.key!==null && key!==null;
    this.key=key;
    this.clear();
    if(!changed||this.reduced||!this.layer.animate||!sky.width||!sky.height)return;
    const layer=this.layer;
    layer.width=sky.width;layer.height=sky.height;
    layer.getContext('2d').drawImage(sky,0,0);
    layer.hidden=false;
    const fade=this.fade=layer.animate([{opacity:1},{opacity:0}],
      {duration,easing:'ease-in-out',fill:'forwards'});
    fade.onfinish=()=>{if(this.fade===fade)this.clear();};
  }
};
