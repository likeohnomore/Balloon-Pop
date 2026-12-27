// Looking past two close silhouettes towards the stationary painted landscape.
// Inverse depth controls apparent size and displacement from the same camera.
BalloonPop.depth = (() => {
  const tones=[
    ['#639937','#205d41','#cde978'],
    ['#268875','#064d56','#7bd6a0'],
    ['#694579','#312e60','#ffbf80'],
    ['#547eb0','#183967','#daefff'],
    ['#663679','#251d51','#ffbd6b']
  ];
  function foliage(c,world,wind,accent){
    const palm=world===1;
    for(let i=-2;i<9;i++){
      const a=i/8, x=6+a*(i<0?68:palm?12:65);
      const h=(palm?76:49)*(1-.68*a)*(1+.18*Math.cos(4*i));
      const tip=x+(palm?85*a:18*a-6)+wind*(1-a*.5);
      const b=palm?13:5;
      c.beginPath();c.moveTo(x-b,6);
      c.quadraticCurveTo(x+b,-h,tip,-h*(palm?1-.6*a:1));
      c.quadraticCurveTo(x+b*1.6,-h*.64,x+b,6);c.fill();
      if(i%3===0){
        c.beginPath();c.moveTo(x,4);c.quadraticCurveTo(x+b,-h*.78,tip,-h*(palm?1-.6*a:1));
        c.strokeStyle=accent;c.lineWidth=.85;c.stroke();
      }
    }
  }
  function skyline(c,accent){
    c.fillRect(-14,-38,15,40);
    for(let i=0;i<5;i++){
      const h=[45,27,34,16,10][i];
      c.fillRect(i*17,-h,18,h+2);
      c.save();c.fillStyle=accent;
      for(let j=0;j<3;j++)if(h>9+j*7)c.fillRect(i*17+4+(i+j)%2*6,5-h+j*7,3,3);
      c.restore();
    }
  }
  function pines(c,accent){
    for(let i=-1;i<3;i++){
      c.save();c.translate(12+i*24,3);c.scale(1-Math.abs(i)*.29,1-Math.abs(i)*.29);
      for(let j=0;j<4;j++){
        const r=10+j*5,y=-72+j*13;
        c.beginPath();c.moveTo(0,y);c.lineTo(r,y+34);c.lineTo(-r,y+34);c.fill();
        c.beginPath();c.moveTo(-r,y+34);c.quadraticCurveTo(0,y+26,r,y+34);
        c.strokeStyle=accent;c.lineWidth=3;c.stroke();
      }
      c.restore();
    }
  }
  function tents(c,accent){
    for(let i=0;i<2;i++){
      const x=16+i*39,y=-47+18*i;
      c.beginPath();c.moveTo(x-32,3);c.lineTo(x-32,y+26);
      c.quadraticCurveTo(x-7,y+20,x,y);c.quadraticCurveTo(x+7,y+20,x+32,y+26);
      c.lineTo(x+32,3);c.fill();
      c.save();
      for(let j=-2;j<=2;j++)BalloonPop.Art.circle(c,x+10*j,y+23+Math.abs(j),1.6,accent);
      c.restore();
    }
  }
  return (c,{clock,menu,w,h,world,illustrated})=>{
    const unit=Math.min(w,h)/480;
    const camera=Math.sin(clock*.32)*(menu?8:3);
    const [far,near,accent]=tones[world];
    const opacity=[.92,1,.75][illustrated.style]*(menu?1:.56);
    for(const side of [1,-1]){
      for(const depth of [.55,1]){
        c.save();
        const offset=depth===1?0:50;
        c.translate((side===1?0:w)+unit*(side*offset+camera*depth),h);
        c.scale(side*unit*depth,unit*depth);
        c.globalAlpha=opacity*(depth===1?.92:.72);
        c.fillStyle=depth===1?near:far;
        if(world<=1)foliage(c,world,Math.sin(clock*.76+side+depth)*3,accent);
        else if(world===2)skyline(c,accent);
        else if(world===3)pines(c,accent);
        else tents(c,accent);
        c.restore();
      }
    }
  };
})();
