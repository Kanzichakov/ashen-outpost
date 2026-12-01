/* Владыка Цитадели — data.js: баланс, тексты, SVG-иконки */
(function () {
  'use strict';

  /* ---------- Символы барабана (viewBox 0 0 64 64, полупрозрачная заливка) ---------- */
  var SYMBOL_SVG = {
    bag:
      '<svg viewBox="0 0 64 64"><path d="M23 18c-10 7-15 17-13 29 1 7 8 11 22 11s21-4 22-11c2-12-3-22-13-29z" fill="#FFB800" fill-opacity=".34" stroke="#E0A526" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="M22 12h20l-3 7H25z" fill="#FFB800" fill-opacity=".6" stroke="#E0A526" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<circle cx="32" cy="40" r="9.5" fill="#FFD36B" fill-opacity=".45" stroke="#F2C14E" stroke-width="2"/><path d="M32 34v12M28 38h6a2.4 2.4 0 0 1 0 4.8h-6" stroke="#F2C14E" stroke-width="2" fill="none" stroke-linecap="round"/>' +
      '<path d="M17 30c-3 5-4 9-3.5 14" stroke="#fff" stroke-opacity=".3" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>',
    chest:
      '<svg viewBox="0 0 64 64"><path d="M8 32v20a3 3 0 0 0 3 3h42a3 3 0 0 0 3-3V32z" fill="#C27A3A" fill-opacity=".34" stroke="#D9954F" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="M8 33C8 20 18 12 32 12s24 8 24 21z" fill="#D9954F" fill-opacity=".42" stroke="#E6A860" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="M20 14v41M44 14v41" stroke="#E6A860" stroke-opacity=".6" stroke-width="3"/>' +
      '<rect x="27" y="29" width="10" height="13" rx="2" fill="#2A1A0C" fill-opacity=".7" stroke="#F2C14E" stroke-width="2"/><circle cx="32" cy="35" r="2" fill="#F2C14E"/>' +
      '<path d="M13 22c3-4 7-6 11-7" stroke="#fff" stroke-opacity=".3" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>',
    cat:
      '<svg viewBox="0 0 64 64"><path d="M8 54h42" stroke="#B05A5A" stroke-width="5" stroke-linecap="round"/>' +
      '<circle cx="18" cy="52" r="7" fill="#B05A5A" fill-opacity=".38" stroke="#D07A7A" stroke-width="2.4"/><circle cx="40" cy="52" r="7" fill="#B05A5A" fill-opacity=".38" stroke="#D07A7A" stroke-width="2.4"/>' +
      '<path d="M12 46l16-16 12 16z" fill="#B05A5A" fill-opacity=".3" stroke="#D07A7A" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<path d="M20 44L48 14" stroke="#D07A7A" stroke-width="5.5" stroke-linecap="round"/>' +
      '<path d="M44 20c-3-6 0-11 6-12l6 8c-3 5-8 7-12 4z" fill="#8A93A8" fill-opacity=".5" stroke="#B5BDD0" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<circle cx="53" cy="7" r="4" fill="#E85A5A" fill-opacity=".6"/></svg>',
    shield:
      '<svg viewBox="0 0 64 64"><path d="M32 6l22 8v16c0 14-9 24-22 28C19 54 10 44 10 30V14z" fill="#6C8BC9" fill-opacity=".34" stroke="#8FA8DB" stroke-width="2.6" stroke-linejoin="round"/>' +
      '<path d="M32 6v52C19 54 10 44 10 30V14z" fill="#fff" fill-opacity=".09"/>' +
      '<path d="M32 16v34M20 28h24" stroke="#B8C6E8" stroke-opacity=".85" stroke-width="3.2" stroke-linecap="round"/>' +
      '<path d="M16 16l-1 12" stroke="#fff" stroke-opacity=".3" stroke-width="2.4" stroke-linecap="round"/></svg>',
    energy:
      '<svg viewBox="0 0 64 64"><path d="M37 4L14 36h15l-5 24 26-34H35z" fill="#4DD0E1" fill-opacity=".32" stroke="#6BE0EE" stroke-width="2.6" stroke-linejoin="round"/>' +
      '<path d="M37 4L14 36h15z" fill="#fff" fill-opacity=".14"/><path d="M33 14l-9 14" stroke="#fff" stroke-opacity=".4" stroke-width="2.2" stroke-linecap="round"/></svg>'
  };

  /* ---------- Иконки построек (viewBox 0 0 48 48, объём: свет/тень) ---------- */
  var BUILDING_SVG = {
    gate:
      '<svg viewBox="0 0 48 48"><path d="M5 43V17l4-4h30l4 4v26z" fill="#4A5163"/><path d="M5 17l4-4h30l4 4z" fill="#6E7891"/><path d="M5 43h38v-3H5z" fill="#2A2F3D"/><path d="M33 17h10v26H33z" fill="#000" fill-opacity=".18"/>' +
      '<rect x="5" y="9" width="7" height="8" fill="#6E7891"/><rect x="36" y="9" width="7" height="8" fill="#6E7891"/><rect x="5" y="9" width="7" height="2.5" fill="#fff" fill-opacity=".2"/><rect x="36" y="9" width="7" height="2.5" fill="#fff" fill-opacity=".2"/>' +
      '<path d="M15 43V28a9 9 0 0 1 18 0v15z" fill="#14161D"/><path d="M20 43V27M24 43V25M28 43V27M16 32h16" stroke="#6E7891" stroke-width="1.6"/></svg>',
    barracks:
      '<svg viewBox="0 0 48 48"><path d="M6 43V25h36v18z" fill="#4A5163"/><path d="M30 25h12v18H30z" fill="#000" fill-opacity=".18"/><path d="M3 26L24 10l21 16z" fill="#8A4444"/><path d="M3 26L24 10v16z" fill="#B85C5C" fill-opacity=".65"/>' +
      '<rect x="19" y="31" width="10" height="12" rx="1" fill="#14161D"/><path d="M24 10V3l8 2.4L24 8" fill="#C9CDD8"/><path d="M10 31l6 6M16 31l-6 6" stroke="#8D96AB" stroke-width="2" stroke-linecap="round"/></svg>',
    forge:
      '<svg viewBox="0 0 48 48"><path d="M24 3c4 5 8 8 6 13-1 3-3.500 4.500-6 4.500s-5-1.500-6-4.500c-2-5 2-8 6-13z" fill="#E8742A" fill-opacity=".9"/><path d="M24 9c2 3 3.500 4.500 2.500 7.500-.6 1.600-1.500 2.200-2.500 2.200s-1.900-.6-2.500-2.200C20.500 13.500 22 12 24 9z" fill="#FFC857"/>' +
      '<path d="M6 24h34c-1 5-4 7-9 7h-5v5h7v7H15v-7h7v-5h-5c-5 0-9-3-11-7z" fill="#5A6275"/><path d="M6 24h34l-2 3H8z" fill="#8D96AB"/><path d="M15 43h20v-2H15z" fill="#000" fill-opacity=".25"/></svg>',
    treasury:
      '<svg viewBox="0 0 48 48"><circle cx="16" cy="19" r="5" fill="#C9A24A" fill-opacity=".85"/><circle cx="25" cy="16" r="5" fill="#D9B54A" fill-opacity=".9"/><circle cx="33" cy="19" r="5" fill="#C9A24A" fill-opacity=".85"/>' +
      '<rect x="5" y="25" width="38" height="18" rx="2" fill="#6B4B2A"/><path d="M5 27c0-7 8-11 19-11s19 4 19 11z" fill="#8A6038"/><path d="M5 27c0-7 8-11 19-11v11z" fill="#fff" fill-opacity=".1"/>' +
      '<path d="M5 33h38" stroke="#4A331C" stroke-width="2"/><rect x="21" y="28" width="6" height="8" rx="1" fill="#2A1A0C" stroke="#C9A24A" stroke-width="1.5"/></svg>',
    citadel:
      '<svg viewBox="0 0 48 48"><path d="M12 43V19h24v24z" fill="#4A5163"/><path d="M28 19h8v24h-8z" fill="#000" fill-opacity=".18"/><path d="M9 19V9h6v4h4V9h10v4h4V9h6v10z" fill="#6E7891"/><path d="M9 9h6v2H9zM33 9h6v2h-6z" fill="#fff" fill-opacity=".2"/>' +
      '<path d="M20 43V33a4 4 0 0 1 8 0v10z" fill="#14161D"/><rect x="22" y="22" width="4" height="6" rx="2" fill="#14161D"/><path d="M24 9V2l8 2.500L24 7" fill="#B85C5C"/></svg>'
  };

  window.GAME_DATA = {
    /* Энергия: +5 раз в 10 минут, считается по Date.now() */
    energy: { max: 50, regenAmount: 5, regenMs: 10 * 60 * 1000 },
    maxShields: 3,
    startShields: 1,

    /* Множитель ставки = стоимость вращения в энергии. Открывается после 4-го спина */
    bets: [1, 2, 3, 5],
    betUnlockSpins: 4,

    /* Новый Замок */
    castleRewardMult: 1.5,
    castleBonusEnergy: 25,
    castles: ['Златоград', 'Вельмор', 'Тарнхольд', 'Эйрен', 'Дракенгард'],

    /* Постройки: цена звезды = starCosts[звёзд] × mul × 1.5^(замок−1) */
    starCosts: [300, 500, 800, 1200, 1800],
    buildings: [
      { id: 'gate',     name: 'Ворота',        short: 'Ворота',   mul: 1.0, svg: BUILDING_SVG.gate },
      { id: 'barracks', name: 'Казарма',       short: 'Казарма',  mul: 1.2, svg: BUILDING_SVG.barracks },
      { id: 'forge',    name: 'Кузница',       short: 'Кузница',  mul: 1.5, svg: BUILDING_SVG.forge },
      { id: 'treasury', name: 'Сокровищница',  short: 'Казна',    mul: 1.8, svg: BUILDING_SVG.treasury },
      { id: 'citadel',  name: 'Цитадель',      short: 'Цитадель', mul: 2.2, svg: BUILDING_SVG.citadel }
    ],

    /* Барабан: веса и награды (золото × ставка × множитель замка) */
    symbols: [
      { id: 'bag',    name: 'Золотой мешок',    weight: 30, svg: SYMBOL_SVG.bag },
      { id: 'chest',  name: 'Сундук Набега',    weight: 14, svg: SYMBOL_SVG.chest },
      { id: 'cat',    name: 'Катапульта Атаки', weight: 14, svg: SYMBOL_SVG.cat },
      { id: 'shield', name: 'Щит',              weight: 18, svg: SYMBOL_SVG.shield },
      { id: 'energy', name: 'Энергия',          weight: 18, svg: SYMBOL_SVG.energy }
    ],
    payout: {
      bag:   { 1: 40, 2: 150, 3: 600 },
      chest: { 1: 0,  2: 300, 3: 2500 },
      cat:   { 1: 0,  2: 250, 3: 2000 }
    },
    shieldReward: { 1: 1, 2: 2, 3: 3 },
    shieldOverflowGold: 80,
    energyReward: { 1: 2, 2: 6, 3: 15 },

    /* Первый спин подкручен: тройной Золотой мешок */
    firstSpin: ['bag', 'bag', 'bag'],

    timing: { reelBase: 800, reelStep: 420, tick: 80 },

    texts: {
      ready: 'Нажми «КРУТИТЬ»',
      spinning: 'Барабан вращается…',
      lose: 'Пусто. Крути ещё!',
      noEnergy: 'Не хватает ⚡ — выбери меньший множитель или подожди',
      full: 'Все постройки на 5 звёзд — переходи в новый Замок!',
      triple: {
        bag: 'Золотой дождь!',
        chest: 'Набег! Сундуки ломятся от золота',
        cat: 'Атака! Катапульты крушат стены',
        shield: 'Три Щита — Цитадель под защитой',
        energy: 'Прилив сил!'
      }
    }
  };
})();
