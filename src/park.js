BalloonPop.Park=(()=>{
  'use strict';
  const names=[
    'Ромашка Яблоко Мёд Пчела Солнце Волна Ракушка Краб Кит Якорь Такси Ракета Кофе Планета Авиация Снежок Ёлочка Пингвин Лёд Лиса Луна Комета Маска Музыка Салют Корона Тритон Замок Эверест Звездопад Искра Огонь Алмаз Вишня Радуга Вулкан Клевер Призрак Сатурн Кубок',
    'Daisy Apple Honey Bee Sun Wave Seashell Crab Whale Anchor Taxi Rocket Coffee Planet Flight Snow Pine Penguin Ice Fox Moon Comet Mask Music Fireworks Crown Trident Castle Everest Starlight Spark Flame Diamond Cherry Rainbow Volcano Clover Ghost Saturn Cup'
  ].map(s=>s.split(' '));
  const marks='🌼 🍎 🍯 🐝 ☀️ 🌊 🐚 🦀 🐳 ⚓ 🚕 🚀 ☕ 🌍 ✈️ ⛄ 🌲 🐧 🧊 🦊 🌙 ☄️ 🎭 🎵 🎆 👑 🔱 🏰 🏔️ 🌠 ✨ 🔥 💎 🍒 🌈 🌋 🍀 👻 🪐 🏆'.split(' ');
  const milestones=[5,10,20,35,50,75,100,125];
  const buildings=[
    ['Флажки','Киоск','Карусель','Воздушный шар','Фонтан','Колесо обозрения','Иллюминация','Фестиваль'],
    ['Bunting','Kiosk','Carousel','Hot air balloon','Fountain','Ferris wheel','Night lights','Festival']
  ];
  const feats=[['streak',10],['streak',35],['streak',50],['burst',6],['burst',12],['burst',16],['gold',10],['clean',1],['wave',5],['wave',10]];
  function items(p,en){
    const labels=en?{streak:'Streak',burst:'Single chain',gold:'Gold in a round',wave:'Wave'}:
      {streak:'Серия',burst:'За одно нажатие',gold:'Золотых за раунд',wave:'Волна'};
    return marks.map((mark,i)=>{
      let goal,now,hint;
      if(i<25){
        now=p.count(i);goal=1;
        hint=(en?'Clear ':'Пройти ')+BalloonPop.levels[i].id;
      }else if(i<30){
        now=p.worldStars(i-25);goal=25;
        hint=(en?'World ':'Мир ')+(i-24)+' · '+now+'/25 ★';
      }else{
        const [key,n]=feats[i-30];goal=n;now=p.data.feats[key];
        hint=key==='clean'?(en?'Clear without bombs':'Пройти без взрыва бомб'):labels[key]+' · '+now+'/'+goal;
      }
      return {id:i+1,name:names[en][i],mark,hint,open:now>=goal};
    });
  }
  function scene(total){
    const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
    const night=total>=100;
    const burst=(x,y,color)=>'<g transform="translate('+x+' '+y+')" stroke="'+color+'">'+repeat(12,i=>'<path transform="rotate('+i*30+')" d="M0 9v17m0 6v2"/>')+'</g>';
    const parts=[
      '<path d="M0 9Q155 82 320 8Q480 82 640 9" fill="none"/>'+repeat(20,i=>'<path transform="translate('+(i*32+7)+' '+(11+Math.abs(Math.sin(i*Math.PI/10))*34)+')" d="M0 0h19l-9 20z" fill="'+['#ff5577','#ffd951','#50e8ed'][i%3]+'"/>'),
      '<g transform="translate(125 150)"><rect width="70" height="50" fill="#ffb448"/><path fill="#713251" d="M8 6h54v23H8z"/><path fill="#ff5663" d="M-6 2l12-20h58L76 2z"/>'+repeat(4,i=>'<rect x="'+(i*18)+'" width="10" height="11" rx="4" fill="white"/>')+'</g>',
      '<g transform="translate(273 186)"><path d="M0 0v-92l21 8-21 6" fill="#ff477b"/><path d="M-64-40L0-82l64 42z" fill="#ff656a"/><path d="M-25-40L0-82l25 42z" fill="#ffe38a"/>'+repeat(3,i=>'<g transform="translate('+(i*39-39)+' 0)"><path d="M0-40V0"/><ellipse cy="-17" rx="14" ry="8" fill="#fff4cc"/></g>')+'<rect x="-60" width="120" height="12" rx="5" fill="#ec4266"/></g>',
      '<g transform="translate(380 72)"><path d="M-14 17l7 27h14l7-27" fill="none"/><ellipse rx="29" ry="34" fill="#ef537a"/><ellipse rx="13" ry="34" fill="#ffdc72"/><rect x="-10" y="40" width="20" height="13" fill="#da8348"/></g>',
      '<g transform="translate(382 214)"><path d="M0 0Q-3-69-32-37M0 0Q3-69 32-37M0 0v-60" stroke="#72eaff" stroke-width="7" fill="none"/><ellipse rx="48" ry="10" fill="#a5faff"/></g>',
      '<g transform="translate(533 116)"><path d="M-37 84L0 0l37 84" fill="none" stroke-width="8"/><circle r="69" fill="none" stroke-width="6"/>'+repeat(10,i=>'<g transform="rotate('+i*36+')"><path d="M0 0v69"/><circle cy="69" r="13" fill="'+(i%2?'#ff648b':'#ffce46')+'"/></g>')+'<circle r="12" fill="white"/></g>',
      repeat(21,i=>'<circle cx="'+i*32+'" cy="228" r="6" fill="#fff999" stroke="#ffaa29"/>'),
      burst(94,71,'#fff688')+burst(212,76,'#ffb2dc')+burst(450,45,'#70ffff')
    ];
    return '<svg viewBox="0 0 640 242" stroke="#234361" stroke-width="3" stroke-linejoin="round" aria-hidden="true"><rect width="640" height="242" fill="'+(night?'#292458':'#85dfff')+'"/><circle cx="105" cy="61" r="24" fill="#fff2a1" stroke="none"/><path d="M0 150Q160 80 325 159Q510 96 640 145V242H0" fill="'+(night?'#357377':'#7fda91')+'" stroke="none"/><path d="M0 183Q220 161 640 190V242H0" fill="'+(night?'#286569':'#55bf80')+'" stroke="none"/><path d="M15 195v-48h76v48z" fill="#ffecba"/><path d="M5 148l48-41 48 41z" fill="#e95658"/><path d="M42 195v-32h21v32" fill="#945542"/>'+parts.filter((_,i)=>total>=milestones[i]).join('')+'</svg>';
  }
  return {marks,milestones,buildings,items,scene};
})();
