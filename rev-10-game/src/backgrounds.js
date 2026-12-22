// Each sheet contains five worlds, in columns for phones and rows for landscape.
BalloonPop.backgrounds = (() => {
  const sheets = new Map();
  return (style, w, h, world, ctx, refresh) => {
    const wide = w >= h;
    const file = 'ABC'[style] + (wide ? '-wide.png' : '.png');
    let img = sheets.get(file);
    if (!img) {
      img = new Image();
      sheets.set(file, img);
      img.src = BalloonPop.inlineScenery?.[file] || 'src/backgrounds/' + file;
    }
    if (!img.complete) {
      img.addEventListener('load', refresh, {once:true});
      return false;
    }
    if (!img.naturalWidth) return false;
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
})();