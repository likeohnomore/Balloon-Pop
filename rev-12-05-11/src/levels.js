// Модули с defer поддерживают запуск с диска без сервера и сборщика.
const BalloonPop = (() => {
  'use strict';
  const gate = 12;
  const worlds = [
    {ru:'Солнечная долина', en:'Sunny Valley', speed:.84, interval:1.04, bombs:1},
    {ru:'Морское побережье', en:'Seaside', speed:.95, interval:.96, bombs:1},
    {ru:'Большой город', en:'Big City', speed:1.03, interval:.88, bombs:2},
    {ru:'Снежные горы', en:'Snowy Peaks', speed:1.12, interval:.82, bombs:2},
    {ru:'Ночной фестиваль', en:'Night Festival', speed:1.20, interval:.76, bombs:2}
  ];
  // Базовый порог и четыре улучшения. В финалах мира требуется дожить до конца.
  const table = [
    ['score', 700, 1400, 2650, 5050, 7200],
    ['pops', 20, 33, 48, 68, 88],
    ['gold', 5, 9, 13, 18, 22],
    ['chain', 8, 13, 22, 48, 78],
    ['survive', 1600, 2600, 3950, 7400, 9900],

    ['gust', 10, 18, 28, 40, 54],
    ['ice', 5, 8, 11, 14, 16],
    ['score', 1050, 1950, 3100, 5700, 7800],
    ['bonus', 9, 14, 20, 27, 34],
    ['survive', 1800, 2750, 4150, 7850, 10500],

    ['pops', 26, 36, 49, 72, 91],
    ['gold', 6, 10, 15, 20, 25],
    ['slowPop', 14, 24, 36, 58, 88],
    ['chain', 10, 15, 23, 51, 80],
    ['survive', 2000, 2900, 4250, 8150, 11000],

    ['frozen', 5, 8, 12, 19, 23],
    ['ice', 6, 9, 13, 16, 19],
    ['slowPop', 18, 30, 45, 66, 92],
    ['pops', 30, 39, 50, 77, 98],
    ['survive', 2200, 3050, 4350, 8800, 12600],

    ['neon', 8, 12, 17, 22, 26],
    ['bonus', 12, 17, 23, 33, 40],
    ['gust', 14, 20, 30, 46, 61],
    ['frozen', 8, 11, 15, 24, 29],
    ['survive', 2500, 3300, 4600, 9400, 14600]
  ];
  // Suspended 12.01/12.02 runs keep their original, shorter bonus.
  const legacyExtras=[
    ['clean',12],['points',1200],['clean',3],['pops',28],['clean',16],
    ['pops',15],['points',600],['clean',10],['clean',6],['points',3000],
    ['clean',8],['clean',4],['points',1100],['pops',20],['clean',14],
    ['pops',8],['clean',5],['points',1200],['clean',8],['pops',40],
    ['clean',6],['points',650],['pops',12],['clean',4],['points',3000]
  ];
  // A replay starts at zero. Each diamond has its own full-round objective.
  const masteryGoals=[
    32,6500,20,85,52,
    90,7500,44,48,10400,
    54,24,8200,98,66,
    96,56,9600,60,138,
    64,11900,110,70,16000
  ];
  const required={score:['normal'],pops:['normal'],survive:['normal'],gold:['gold'],
    ice:['ice'],frozen:['frozen'],neon:['neon'],bonus:['gold','ice']};
  const levels = table.map(([task,...goals], i) => {
    const world=Math.floor(i/5), slot=i%5, base=worlds[world];
    return {world,slot,task,goals,required:required[task]||[],legacyExtra:legacyExtras[i],
      extra:[legacyExtras[i][0],masteryGoals[i]],id:(world+1)+'.'+(slot+1),
      duration:slot===4?60:45, gap:base.interval-.026*slot, speed:base.speed+.034*slot,
      windy:world===1 || (world===4 && slot>=2),
      cold:world===3 || (world===4 && slot>=3),
      city:world===2, night:world===4};
  });
  const stars = (i,value) => levels[i].goals.filter(goal=>value>=goal).length;
  return {levels,worlds,stars,gate};
})();
