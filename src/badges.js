// Enamel artwork in achievement order. All paths use the same 64-unit square.
BalloonPop.Badges=(()=>{
  'use strict';
  const ink='#24204c',white='#fffcde',gold='#ffd34c',orange='#ff8835',red='#ff4966',
    green='#72db65',mint='#3af0c9',blue='#47caff',violet='#ac83ff',pink='#ff97d6';
  const p=(d,fill=white,stroke=ink,width=2.5)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'"/>';
  const line=(d,color=ink,width=3)=>p(d,'none',color,width);
  const dot=(x,y,r,fill=ink,stroke='none',width=2)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'"/>';
  const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
  const rays=(n,shape)=>repeat(n,i=>'<g transform="rotate('+360*i/n+' 32 32)">'+shape+'</g>');
  const gleam=(x,y,k=1)=>'<g transform="translate('+x+' '+y+') scale('+k+')">'+p('M0 -9Q1 -1 8 0Q1 1 0 9Q-1 1 -8 0Q-1 -1 0 -9',white,'none')+'</g>';
  const eyes=(y=32)=>dot(25,y,2.4)+dot(39,y,2.4);
  const star='M32 6L40 23L58 25L45 38L48 56L32 47L16 56L19 38L6 25L24 23Z';
  const art=[
    // Valley
    rays(9,p('M26 30Q17 5 32 5T38 30',white,ink,1.7))+dot(32,32,12,gold,ink)+line('M26 29L29 26',white),
    p('M32 20Q11 10 10 32Q12 61 32 54Q52 61 54 32Q54 11 32 20',red)+line('M32 22Q29 13 24 9',ink,4)+p('M32 17Q35 3 51 7Q48 20 32 17',green)+line('M18 33Q18 26 23 25',white,4),
    p('M16 19Q3 32 15 53Q32 61 49 53Q61 32 48 19Z',orange)+p('M14 21Q10 35 21 29Q27 29 26 39Q32 48 36 36V28Q50 36 50 21Z',gold)+p('M12 12H52V21H12Z','#cb7946')+line('M19 48H30',white),
    p('M32 29C0 24 16 -5 32 21C48 -5 64 24 32 29',white)+p('M10 36L4 42L13 43C25 65 62 48 53 30C46 16 15 18 10 36',gold)+line('M21 27Q16 38 24 49M31 25Q26 38 34 49',ink,6)+dot(44,33,3)+line('M45 42L51 40'),
    rays(10,p('M28 12L32 3L36 12Z',orange,ink,1.6))+dot(32,32,18,gold,ink)+eyes()+line('M28 39Q32 43 36 39'),
    // Coast
    p('M4 45C26 46 12 3 44 14Q56 17 58 30Q39 20 39 36Q39 46 57 43Q38 66 4 45',blue)+p('M17 29Q34 -6 56 19L59 31Q48 20 38 31Q36 21 30 29Q24 23 17 29',white)+line('M16 47Q26 45 30 35',mint,4),
    p('M28 53Q6 42 6 24Q7 17 14 18Q16 9 23 13Q32 3 41 13Q50 9 51 18Q61 17 58 29L37 53Z',pink)+line('M32 44V16M28 45L18 21M36 45L46 21','#a02f70',2.5)+dot(32,49,7,white,ink),
    line('M19 37L9 45M18 43L13 52M45 37L55 45M46 43L51 52','#572247',4)+p('M17 33Q1 29 8 12L14 20L20 13Q26 21 17 33M47 33Q63 29 56 12L50 20L44 13Q38 21 47 33',red)+p('M12 37Q13 24 32 24T52 37Q49 50 32 50T12 37',red)+eyes(35)+line('M29 41Q32 44 35 41'),
    p('M43 32Q51 33 51 24Q44 19 46 12L53 17L60 13Q63 20 56 25Q60 54 28 54Q2 54 6 34C9 13 36 11 43 32',blue)+p('M7 42Q28 48 42 41Q38 54 24 54Q12 53 7 42',white)+dot(18,34,3)+line('M26 12L22 7M31 13L35 8',mint),
    dot(32,13,8,gold,ink)+dot(32,13,3,ink)+p('M28 21H36V42Q45 41 46 34L41 34L54 26L57 43L52 40Q47 52 32 58Q17 52 12 40L7 43L10 26L23 34L18 34Q19 41 28 42Z',white)+line('M21 25H43',gold,5),
    // City
    p('M25 14V8H39V14M10 29L17 14H47L54 29L58 32V48H6V32Z',gold)+p('M16 28L21 18H43L48 28Z',blue)+line('M14 49V53M50 49V53',ink,7)+dot(15,38,4,white,ink)+dot(49,38,4,white,ink)+line('M26 39H38'),
    p('M16 40L6 37L17 26L29 25M25 48L28 58L39 47L40 35',red)+p('M15 38Q25 7 56 7Q56 36 26 48Z',white)+dot(38,25,7,blue,ink)+p('M13 44L21 51L6 58Z',orange)+gleam(13,15,.7),
    p('M43 29Q63 24 55 39Q51 46 43 44',white)+p('M9 24H46Q48 52 29 52Q10 52 9 24',red)+line('M10 54H50',gold,4)+line('M20 17Q13 11 20 6M31 17Q24 11 31 6',white)+p('M27 44Q11 32 23 31L27 34Q32 28 35 34Q36 38 27 44',white,'none'),
    dot(32,32,24,blue,ink,3)+p('M10 25L17 15L30 10L32 17L25 22L29 30L22 35L14 31ZM31 36L43 31L54 37L45 47L38 53Z',green)+gleam(41,20,.8),
    p('M7 31L10 26L29 26Q47 5 55 9Q59 15 39 34L37 53L32 58L26 42L16 49L9 47L14 40Z',white)+line('M42 20L47 24',blue,4)+line('M7 55L12 50M7 44L9 42',gold),
    // Peaks
    dot(32,42,16,white,ink)+dot(32,22,13,white,ink)+p('M18 32L46 31L43 38H24L19 47L14 44Z',red)+dot(27,21,2)+dot(37,21,2)+p('M31 24L43 26L31 29Z',orange,ink,1)+dot(32,44,2)+dot(32,50,2),
    p('M27 47H37V58H27Z',orange)+p('M32 6L48 26H41L53 38H45L58 51H6L19 38H11L23 26H16Z',green)+line('M19 37L31 32L44 37',white)+dot(32,11,5,gold,ink),
    p('M13 32Q11 5 32 5T51 32Q62 55 32 55T13 32',ink)+p('M18 28Q18 13 32 20Q46 13 46 28Q53 51 32 51T18 28',white)+eyes(26)+p('M26 31L38 31L32 37Z',orange)+line('M18 55H26M38 55H46',orange,5),
    rays(6,line('M32 32V7M24 13L32 21L40 13',ink,7))+rays(6,line('M32 32V7M24 13L32 21L40 13','#caffff',3.6))+dot(32,32,6,blue,white),
    p('M8 11L23 19Q32 15 41 19L56 11L51 41L32 56L13 41Z',orange)+p('M11 33Q26 32 32 45Q38 32 53 33Q46 51 32 56Q18 51 11 33',white)+eyes(31)+dot(32,46,4),
    // Night fair
    p('M44 9Q21 27 43 42Q49 46 56 42C42 69 3 55 9 27Q16 3 44 9',gold)+gleam(44,26)+gleam(52,15,.5),
    p('M10 28L58 7L42 34L52 32L33 48Z',orange)+dot(23,40,16,gold,ink,3)+dot(18,36,5,white)+line('M30 31L45 19',white),
    p('M6 17L32 23L58 17L54 38Q47 52 32 39Q17 52 10 38Z',violet)+p('M14 27Q23 26 27 34Q16 37 14 27M50 27Q41 26 37 34Q48 37 50 27',ink)+dot(32,23,5,gold,ink),
    p('M20 43V15L51 8V40H45V21L26 25V46Z',gold)+dot(17,47,9,pink,ink)+dot(42,41,9,mint,ink),
    rays(8,line('M32 21V10',gold,4)+dot(32,5,2.4,pink))+gleam(32,32,1.45)+gleam(12,48,.65)+gleam(51,17,.6),
    // Completed worlds
    p('M8 16L22 29L32 10L42 29L56 16L50 49H14Z',gold)+line('M16 43H48','#c46230')+dot(32,32,5,red,ink)+dot(9,16,4,white,ink)+dot(55,16,4,white,ink)+dot(32,10,4,white,ink),
    p('M28 56V40Q9 38 11 19L6 21L13 8L22 21L17 19Q18 32 28 32V16L23 18L32 5L41 18L36 16V32Q46 32 47 19L42 21L51 8L58 21L53 19Q55 38 36 40V56Z',gold)+dot(32,37,5,mint,ink),
    p('M10 53V24H22V15H42V24H54V53Z',white)+p('M18 17L32 4L46 17ZM4 26L16 13L27 26ZM37 26L48 13L60 26Z',red)+p('M25 53V41Q32 29 39 41V53Z',violet)+line('M16 32V38M48 32V38'),
    p('M4 50L19 22L24 25L34 7L60 50Z',blue)+p('M20 33L34 7L46 30L36 24L33 32L29 25Z',white)+p('M34 7L38 32L54 50H59Z',violet,'none')+line('M15 54H47',white),
    line('M7 39L27 19M9 50L30 29M21 54L39 36',pink,4)+p('M43 7L46 18L58 22L48 28L48 40L38 33L26 37L30 25L24 16L36 17Z',gold)+gleam(17,16,.8)+gleam(47,48,.65),
    // Streaks and chain reactions
    p('M27 5Q30 29 50 32Q30 34 27 58Q24 35 6 32Q25 28 27 5',gold)+gleam(47,15,.9)+gleam(48,47,.65),
    p('M29 5C32 20 7 28 13 44C19 63 53 60 53 35L46 20L40 28Q41 13 29 5',red)+p('M33 53Q16 49 32 27Q50 46 33 53',gold,'none'),
    p('M6 24L17 10H47L58 24L32 55Z',mint)+p('M6 24H58L32 55Z',blue)+p('M21 24L32 10L43 24L32 55Z','#e7ffff')+line('M21 24H43')+gleam(16,18,.62),
    line('M17 39Q33 28 33 12Q48 23 47 39','#572247',4)+p('M33 13Q18 0 11 16Q24 23 33 13',green)+dot(19,41,12,red,ink)+dot(45,41,12,red,ink)+dot(15,37,3,white)+dot(41,37,3,white),
    line('M9 44A23 23 0 0 1 55 44',ink,13)+line('M9 44A23 23 0 0 1 55 44',red,9)+line('M15 44A17 17 0 0 1 49 44',gold,6)+line('M21 44A11 11 0 0 1 43 44',mint,6)+dot(13,46,8,white,ink)+dot(51,46,8,white,ink),
    p('M5 52L24 23H40L59 52Z',violet)+p('M16 35L24 23H40L50 39L38 34L34 45L27 31Z',orange)+line('M31 17V6M23 17L16 11M40 17L47 10',gold,5),
    // Special challenges
    line('M31 32Q33 47 21 55',ink,5)+rays(4,p('M32 32Q8 16 21 9Q29 5 32 13Q35 5 43 9Q56 16 32 32',green))+dot(32,32,5,gold,ink),
    p('M12 54V28Q12 8 32 8T52 28V54L42 47L32 55L22 47Z',white)+eyes(28)+dot(32,36,3)+line('M17 34H20M44 34H47',pink,3),
    dot(32,32,20,orange,ink)+line('M17 20L41 15M27 49L45 44',gold,3)+line('M12 30Q-3 40 7 43Q29 46 57 25Q63 18 51 20',ink,9)+line('M12 30Q-3 40 7 43Q29 46 57 25Q63 18 51 20',white,4),
    p('M19 18H6Q7 38 23 36M45 18H58Q57 38 41 36',orange)+p('M15 12H49Q49 36 36 39V48L47 51V56H17V51L28 48V39Q15 36 15 12Z',gold)+gleam(32,25,1.15),
    dot(30,34,23,red,ink)+dot(30,34,16,white)+dot(30,34,10,red)+dot(30,34,4,white)+line('M30 34L51 13',ink,4)+p('M43 21L44 11L54 5V13H61L52 22Z',gold),
    p('M29 5H51L36 26L53 24L21 59L27 36H11Z',gold)+line('M32 11L20 30',white)+gleam(50,45,.7),
    p('M12 14H52L46 44H18Z',violet)+p('M17 34H47V44H17Z',red)+p('M6 43H58Q54 54 32 54T6 43',white)+line('M24 33L46 8',ink,6)+line('M24 33L46 8',gold,3)+gleam(45,10,.88),
    dot(42,12,6,gold,ink)+line('M10 51L25 40L36 23L21 22L14 30M25 40L43 42L38 55M36 23L45 33L54 24',ink,10)+line('M10 51L25 40L36 23L21 22L14 30M25 40L43 42L38 55M36 23L45 33L54 24',mint,5)+line('M9 36H17',white),
    p('M30 23L3 15Q4 38 26 45M34 23L61 15Q60 38 38 45',white)+line('M10 27L23 31M54 27L41 31',orange)+p('M32 9L40 25L54 26L43 38L45 54L32 46L19 54L21 38L10 26L24 25Z',gold)+dot(32,33,6,red,ink)
  ];
  const enamel=['#008c7d','#1260bc','#6a40b2','#296499','#582377','#903a72','#bc402c','#303878','#51228a'];
  function svg(id){
    if(!Number.isInteger(id)||!art[id-1])throw new RangeError('Badge id');
    const base=enamel[Math.floor((id-1)/5)];
    return '<svg viewBox="-8 -8 80 80" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">'+
      dot(32,32,39,orange,ink,2)+dot(32,30.5,37,gold)+dot(32,31,33,base,white,2)+
      p('M1 30A31 31 0 0 1 63 30Q32 14 1 30','#ffffff26','none')+
      art[id-1]+line('M7 8Q18 -3 32 -4',white,2.4)+'</svg>';
  }
  // Rasterize once per design, then reuse the tiny two-tone sprite in Retro.
  const sprites=new Map();
  function pixelSource(id){
    // Use deliberate light and dark regions before downsampling. Red enamel
    // and the dark field otherwise collapse into the same colour.
    const lightDetails={
      2:[red],8:[red,'#572247'],13:[red],17:[green],19:[blue],
      23:[violet],32:[red],34:[red,'#572247'],43:[violet]
    };
    const darkDetails={2:[white],13:[white],32:[gold],34:[white]};
    let drawing=art[id-1];
    for(const color of darkDetails[id]||[])drawing=drawing.replaceAll(color,ink);
    for(const color of lightDetails[id]||[])drawing=drawing.replaceAll(color,white);
    return '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="-8 -8 80 80" stroke-linecap="round" stroke-linejoin="round">'+
      dot(32,32,39,white,ink,2)+dot(32,32,33,ink)+drawing+'</svg>';
  }
  function pixel(id){
    if(!sprites.has(id)){
      const image=new Image();
      const ready=new Promise(resolve=>{
        image.onload=()=>{
          const c=document.createElement('canvas');
          c.width=c.height=32;
          const ctx=c.getContext('2d');
          ctx.drawImage(image,0,0,32,32);
          const data=ctx.getImageData(0,0,32,32),a=data.data;
          for(let i=0;i<a.length;i+=4){
            const light=a[i]*.3+a[i+1]*.6+a[i+2]*.1>145;
            a[i]=light?255:57;a[i+1]=light?213:36;a[i+2]=light?101:5;
            a[i+3]=a[i+3]>128?255:0;
          }
          ctx.putImageData(data,0,0);resolve(c);
        };
        image.onerror=()=>resolve(null);
      });
      image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(pixelSource(id));
      sprites.set(id,ready);
    }
    return sprites.get(id);
  }
  function mark(id,retro){
    const graphic=retro?'<canvas width="32" height="32" data-pixel="'+id+'"></canvas>':svg(id);
    return '<span class="award" aria-hidden="true">'+graphic+'</span>';
  }
  function paint(root){
    root.querySelectorAll('canvas[data-pixel]').forEach(async canvas=>{
      const sprite=await pixel(Number(canvas.dataset.pixel));
      if(sprite)canvas.getContext('2d').drawImage(sprite,0,0);
    });
  }
  return {svg,pixelSource,mark,paint,count:art.length};
})();
