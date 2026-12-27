BalloonPop.Workshop=(()=>{
  'use strict';
  const names=[
    'Ромашка Яблоко Мёд Пчела Солнце Волна Ракушка Краб Кит Якорь Такси Ракета Кофе Планета Авиация Снежок Ёлочка Пингвин Лёд Лиса Луна Комета Маска Музыка Салют Корона Тритон Замок Эверест Звездопад Искра Огонь Алмаз Вишня Радуга Вулкан Клевер Призрак Сатурн Кубок Снайпер Громовержец Виртуоз Марафонец Легенда',
    'Daisy Apple Honey Bee Sun Wave Seashell Crab Whale Anchor Taxi Rocket Coffee Planet Flight Snow Pine Penguin Ice Fox Moon Comet Mask Music Fireworks Crown Trident Castle Everest Starlight Spark Flame Diamond Cherry Rainbow Volcano Clover Ghost Saturn Cup Sniper Thunder Virtuoso Marathon Legend'
  ].map(s=>s.split(' '));
  const materials=['Классика Стекло Хром Неон Кристалл Космос Шёлк Золото','Classic Glass Chrome Neon Crystal Cosmos Silk Gold'];
  const effects=['Капли Конфетти Искры Звёзды Пиксели','Drops Confetti Sparks Stars Pixels'];
  const costs={material:[0,0,3,7,12,18,24,30],effect:[0,0,2,6,10]};
  const feats=[['streak',10],['streak',35],['streak',50],['burst',6],['burst',12],['burst',16],['gold',10],['clean',1],['wave',5],['wave',10],['precise',1],['lightning',20],['streak',100],['wave',20],['all',125]];
  function items(p,en){
    const labels=en?{streak:'Balloons in a combo',burst:'Pops per tap',gold:'Gold in a round',wave:'Wave',lightning:'Lightning',all:'Stars'}:
      {streak:'Шаров в комбо',burst:'За одно нажатие',gold:'Золотых за раунд',wave:'Волна',lightning:'Молния',all:'Звёзды'};
    return names[en].map((name,i)=>{
      let goal,now,hint;
      if(i<25){
        now=p.count(i);goal=1;
        hint=(en?'Clear ':'Пройти ')+BalloonPop.levels[i].id;
      }else if(i<30){
        now=p.worldStars(i-25);goal=25;
        hint=(en?'World ':'Мир ')+(i-24)+' · '+now+'/25 ★';
      }else{
        const [key,n]=feats[i-30];goal=n;now=key==='all'?p.total:p.data.feats[key];
        hint=key==='precise'?(en?'Clear without misses or bombs':'Пройти без промахов и бомб'):key==='clean'?(en?'Clear without bombs':'Пройти без взрыва бомб'):labels[key]+' · '+now+'/'+goal;
      }
      return {id:i+1,name,hint,open:now>=goal};
    });
  }

  function count(p){return items(p,0).filter(a=>a.open).length;}
  function allowed(p,key,id){
    if(Number.isInteger(id)&&id>=costs[key].length&&BalloonPop.Winter){
      const {chapters,level}=BalloonPop.Winter;
      return chapters.slice(0,level(p.data.winter)).some(q=>q.key===key&&q.id===id);
    }
    return Number.isInteger(id)&&id>=0&&id<costs[key].length&&(p.p.preview||costs[key][id]<=count(p));
  }
  function stage(p,w){
    const max=Math.floor(p.worldStars(w)/5);
    return p.data.views[w]<0?max:Math.min(max,p.data.views[w]);
  }
  return {items,count,costs,allowed,stage,materials,effects};
})();
