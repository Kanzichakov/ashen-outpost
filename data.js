/* =========================================================
   Неоновый Ломбард — data.js
   Глобальные данные и баланс. Все числа меняются здесь,
   логика в остальных файлах подхватит их автоматически.
   ========================================================= */
(function () {
  'use strict';

  var GAME_DATA = {
    version: 2,
    title: 'Неоновый Ломбард',

    currency: {
      sign: '₵',
      name: 'Кредиты'
    },

    /* ---------- Общий баланс ---------- */
    balance: {
      startCredits: 30,          // хватает на 3 стартовых спина
      autosaveMs: 5000,          // автосохранение
      offline: {
        efficiency: 0.5,         // доля пассивного дохода, пока игра закрыта
        capSeconds: 4 * 60 * 60, // максимум офлайна — 4 часа
        minSeconds: 30,          // меньше — плашку «Забрать» не показываем
        coinCount: 9             // сколько монет летит в баланс при «Забрать»
      }
    },

    /* ---------- Пресс (кликер + пассивный доход) ---------- */
    press: {
      baseIncome: 0.8,           // ₵/сек на 1 уровне
      incomeGrowth: 1.45,        // множитель дохода за уровень
      baseTap: 2,                // ₵ за тап на 1 уровне
      tapGrowth: 1.3,            // множитель тапа за уровень
      upgradeBaseCost: 60,       // цена улучшения 1 → 2
      upgradeCostGrowth: 1.6,    // рост цены за уровень
      maxLevel: 250,
      cycleSeconds: 1.5          // визуальный цикл кольца пресса
    },

    /* ---------- Спин ---------- */
    spin: {
      baseCost: 10,              // ставка на 1 уровне пресса
      costGrowth: 1.3            // ставка растёт вместе с прессом
    },

    /* ---------- Множитель ставки ----------
       Умножает и цену спина, и все выигрыши. */
    bet: {
      multipliers: [1, 2, 5, 10],
      defaultIndex: 0
    },

    /* ---------- Отклик на выигрыш (Game Feel) ---------- */
    feel: {
      bigWinMult: 8,             // от ×8 к ставке — тряска терминала и вибрация
      jackpotMult: 15,           // от ×15 — дополнительное изумрудное свечение
      shakeVibrate: [24, 50, 34, 50, 44]
    },

    /* ---------- Онбординг ---------- */
    onboarding: {
      betRevealAfterSpins: 3,     // панель множителя ставки появится после N спинов
      upgradeRevealAfterSpins: 1, // «Улучшить пресс» появится после N спинов...
      guaranteedFirstWin: true,   // ...а первый спин всегда приятный
      firstWinSymbol: 'ring',
      firstWinRow: 1              // средняя линия
    },

    /* ---------- Интерфейс ---------- */
    ui: {
      haptics: true,             // лёгкая вибрация на Android
      maxFloats: 40              // предел одновременных всплывающих цифр
    },

    /* ---------- Слот-терминал 3×3 ---------- */
    slot: {
      cols: 3,
      rows: 3,
      reelDuration: 900,         // мс — вращение первого барабана
      reelStagger: 280,          // мс — задержка остановки каждого следующего
      fillerCount: 16,           // символов «в пролёте» на барабане
      // «Почти выиграл»: два одинаковых дорогих символа на 1-м и 2-м барабане
      // в любой линии — 3-й барабан докручивается дольше, с напряжением.
      nearMiss: {
        enabled: true,
        symbols: ['crystal', 'ingot', 'neon'],
        extraMs: 1100,           // насколько дольше крутится 3-й барабан
        extraFiller: 22          // дополнительные символы, чтобы скорость не падала
      },
      // Линии: координаты [колонка, ряд]. Выигрыш = ставка × множитель символа.
      lines: [
        { id: 'top',    name: 'Верхняя',   cells: [[0, 0], [1, 0], [2, 0]] },
        { id: 'middle', name: 'Средняя',   cells: [[0, 1], [1, 1], [2, 1]] },
        { id: 'bottom', name: 'Нижняя',    cells: [[0, 2], [1, 2], [2, 2]] },
        { id: 'diagA',  name: 'Диагональ', cells: [[0, 0], [1, 1], [2, 2]] },
        { id: 'diagB',  name: 'Диагональ', cells: [[0, 2], [1, 1], [2, 0]] }
      ]
    },

    /* ---------- Символы ----------
       weight — частота выпадения, mult — множитель ставки за 3 в линию.
       wild — заменяет любой символ. Иконки — однотонные SVG (viewBox 0 0 48 48).
       Текущая отдача терминала ≈ 91% — основной доход идёт от пресса. */
    symbols: [
      {
        id: 'chip', name: 'Микрочип', weight: 32, mult: 1,
        color: '#7F8BA6', glow: 'rgba(127,139,166,.35)',
        svg: '<rect x="14" y="14" width="20" height="20" rx="3"/>' +
             '<rect x="20" y="20" width="8" height="8" rx="1"/>' +
             '<path d="M19 8v6M24 8v6M29 8v6M19 34v6M24 34v6M29 34v6M8 19h6M8 24h6M8 29h6M34 19h6M34 24h6M34 29h6"/>'
      },
      {
        id: 'ring', name: 'Кольцо', weight: 26, mult: 2,
        color: '#A9BCD0', glow: 'rgba(169,188,208,.35)',
        svg: '<circle cx="24" cy="29" r="11"/>' +
             '<path d="M18 13l6-6 6 6-6 5z"/>' +
             '<path d="M20 19.5a11 11 0 0 1 8 0"/>'
      },
      {
        id: 'cassette', name: 'Кассета данных', weight: 20, mult: 4,
        color: '#6FC3DF', glow: 'rgba(111,195,223,.35)',
        svg: '<rect x="6" y="12" width="36" height="24" rx="3"/>' +
             '<circle cx="17" cy="22" r="3.5"/><circle cx="31" cy="22" r="3.5"/>' +
             '<path d="M20.5 22h7M13 36l3-6h16l3 6"/>'
      },
      {
        id: 'crystal', name: 'Кристалл', weight: 12, mult: 8,
        color: '#B48CFF', glow: 'rgba(180,140,255,.4)',
        svg: '<path d="M24 6l14 12-14 24L10 18z"/>' +
             '<path d="M10 18h28M18 18l6-12 6 12M18 18l6 24 6-24"/>'
      },
      {
        id: 'ingot', name: 'Золотой слиток', weight: 7, mult: 15,
        color: '#FFB800', glow: 'rgba(255,184,0,.45)',
        svg: '<path d="M6 36l7-14h22l7 14z"/>' +
             '<path d="M13 22l4-7h14l4 7"/>' +
             '<path d="M20 29h8"/>'
      },
      {
        id: 'neon', name: 'Неоновый джокер', weight: 3, mult: 30, wild: true,
        color: '#00E676', glow: 'rgba(0,230,118,.55)',
        svg: '<path d="M27 5L12 27h11l-3 16 16-24H25z"/>'
      }
    ],

    /* ---------- Реликвии (заготовка на будущее) ----------
       Пока выключены. Эффекты уже понимает GameApp.mod(type):
       incomeMult, tapMult, payoutMult, spinCostMult, upgradeCostMult,
       symbolWeight (поле symbol — какой символ чаще). */
    relics: {
      enabled: false,
      maxEquipped: 3,
      rarities: {
        common:    { name: 'Обычная',     color: '#9FB3C8' },
        rare:      { name: 'Редкая',      color: '#6FC3DF' },
        epic:      { name: 'Эпическая',   color: '#B48CFF' },
        legendary: { name: 'Легендарная', color: '#FFB800' }
      },
      pool: [
        {
          id: 'gilded_gear', name: 'Позолоченная шестерня', rarity: 'common',
          description: '+10% к пассивному доходу пресса',
          effects: [{ type: 'incomeMult', value: 1.1 }]
        },
        {
          id: 'cold_fingers', name: 'Холодные пальцы', rarity: 'common',
          description: '+20% к доходу за тап',
          effects: [{ type: 'tapMult', value: 1.2 }]
        },
        {
          id: 'lucky_fuse', name: 'Счастливый предохранитель', rarity: 'rare',
          description: '+10% к выигрышам терминала',
          effects: [{ type: 'payoutMult', value: 1.1 }]
        },
        {
          id: 'pawn_ledger', name: 'Книга залогов', rarity: 'rare',
          description: 'Ставка спина дешевле на 10%',
          effects: [{ type: 'spinCostMult', value: 0.9 }]
        },
        {
          id: 'neon_heart', name: 'Неоновое сердце', rarity: 'epic',
          description: 'Неоновый джокер выпадает в 1,5 раза чаще',
          effects: [{ type: 'symbolWeight', symbol: 'neon', value: 1.5 }]
        },
        {
          id: 'owner_seal', name: 'Печать владельца', rarity: 'legendary',
          description: '+25% к пассивному доходу и тапу',
          effects: [
            { type: 'incomeMult', value: 1.25 },
            { type: 'tapMult', value: 1.25 }
          ]
        }
      ]
    },

    /* ---------- Тексты ---------- */
    texts: {
      statusReady: 'Онлайн',
      statusSpinning: 'Вращение…',
      statusNoWin: 'Без совпадений',
      statusWin: 'Выигрыш',
      statusTension: 'Ещё чуть-чуть…',
      statusNearMiss: 'Почти! Совсем рядом',
      statusPoor: 'Тапните по прессу',
      statusUpgradeReady: 'Пресс можно улучшить',
      statusBetReady: 'Открыт множитель ставки',
      statusTotal: 'всего',
      betLabel: 'Множитель',
      offlineTitle: 'Пресс собрал за',
      offlineCapped: 'лимит офлайна',
      claimBtn: 'Забрать',
      maxLevel: 'Максимум',
      levelShort: 'Ур.',
      perSec: '/сек',
      lineForms: ['линия', 'линии', 'линий']
    }
  };

  /* ---------- Формулы баланса ---------- */
  GAME_DATA.formulas = {
    pressIncome: function (level) {
      var p = GAME_DATA.press;
      return p.baseIncome * Math.pow(p.incomeGrowth, level - 1);
    },
    pressTap: function (level) {
      var p = GAME_DATA.press;
      return p.baseTap * Math.pow(p.tapGrowth, level - 1);
    },
    upgradeCost: function (level) {
      var p = GAME_DATA.press;
      return Math.round(p.upgradeBaseCost * Math.pow(p.upgradeCostGrowth, level - 1));
    },
    spinCost: function (level) {
      var s = GAME_DATA.spin;
      return Math.round(s.baseCost * Math.pow(s.costGrowth, level - 1));
    }
  };

  window.GAME_DATA = GAME_DATA;
})();
