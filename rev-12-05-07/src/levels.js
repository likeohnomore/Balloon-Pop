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
    ['score',  500, 800,1200,1650,2150],
    ['pops',    20,  25,  31,  37,  43],
    ['gold',     5,   7,   9,  11,  13],
    ['chain',    8,  12,  16,  20,  26],
    ['survive',1500,2000,2600,3250,3950],

    ['gust',     8,  12,  16,  20,  24],
    ['ice',      5,   7,   9,  11,  12],
    ['score',  850,1250,1700,2200,2700],
    ['bonus',    9,  12,  15,  18,  21],
    ['survive',1750,2350,3000,3600,4250],

    ['pops',    26,  31,  36,  41,  46],
    ['gold',     6,   8,  10,  12,  15],
    ['slowPop',  9,  13,  17,  21,  25],
    ['chain',   10,  14,  18,  24,  30],
    ['survive',2000,2650,3300,4000,4700],

    ['frozen',   5,   8,  11,  14,  17],
    ['ice',      6,   8,  10,  12,  14],
    ['slowPop', 12,  16,  20,  24,  29],
    ['pops',    30,  36,  42,  48,  54],
    ['survive',2200,2900,3550,4200,4900],

    ['neon',     8,  11,  14,  17,  20],
    ['bonus',   12,  16,  20,  24,  28],
    ['gust',    12,  17,  22,  27,  32],
    ['frozen',   8,  11,  14,  17,  20],
    ['survive',2500,3200,3950,4700,5500]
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
