// Regular sheets and individual winter paintings share a bounded decoded cache.
BalloonPop.sceneryImage = (() => {
  const sheets = new Map();
  return (file,refresh) => {
    let img = sheets.get(file);
    if (!img) {
      img = new Image();
      // Bound decoded sheets after rotating or browsing all three styles.
      if(sheets.size>=3)sheets.delete(sheets.keys().next().value);
      sheets.set(file,img);
      img.decoding='async';
      img.pending=true;
      const ready=()=>{
        img.pending=false;
        for(const fn of img.waiters)fn();
        img.waiters.clear();
      };
      img.waiters=new Set();
      img.src=BalloonPop.inlineScenery?.[file]||'src/backgrounds/'+file;
      if(img.decode)img.decode().then(ready,ready);
      else img.onload=img.onerror=ready;
    }else if(sheets.size>1){
      sheets.delete(file);sheets.set(file,img);
    }
    if(img.pending){
      if(refresh)img.waiters.add(refresh);
      return null;
    }
    return img.naturalWidth ? img : false;
  };
})();

BalloonPop.sceneryFile=(style,world,wide,winter)=>winter?
  'winter-'+world+(wide?'-wide':'')+'.webp':'ABC'[style]+(wide?'-wide':'')+'.png';

// Each sheet contains five worlds, in columns for phones and rows for landscape.
BalloonPop.backgrounds = (style, w, h, world, ctx, refresh) => {
    const wide = w >= h;
    const file=BalloonPop.sceneryFile(style,world,wide,false);
    const img=BalloonPop.sceneryImage(file,refresh);
    if(!img)return false;
    // Inset the crop to keep neighbouring panels out of the filtered edges.
    const start = Math.round(world*1983/5)+3;
    const size = Math.round((world+1)*1983/5)-start-3;
    const sw = wide ? img.width : size, sh = wide ? size : img.height;
    const scale = Math.max(w/sw,h/sh);
    const cw = w/scale, ch = h/scale;
    // Keep landmarks near the edges on tablets and the horizon on ultrawide screens.
    const x = (wide ? 0 : start)+(sw-cw)*(world===3 ? .85 : .15);
    const y = (wide ? start : 0)+(sh-ch)*.92;
    ctx.drawImage(img,x,y,cw,ch,0,0,w,h);
    // Project normalized illustration coordinates onto the visible crop.
    return {wide,style,left:((wide?0:start)-x)*scale,top:((wide?start:0)-y)*scale,
      width:sw*scale,height:sh*scale};
};
