/* =========================================================
   Неоновый Ломбард — data.js
   Глобальные данные и баланс. Все числа меняются здесь,
   логика в остальных файлах подхватит их автоматически.
   ========================================================= */
(function () {
  'use strict';

  var GAME_DATA = {
    version: 4,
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

    /* ---------- Бесплатный импульс (Этап 4) ----------
       Раз в cooldownMs: +shards ✦ и бафф ×buffMult к пассивному доходу
       и тапу пресса на buffMs. Время хранится как Date.now() в сохранении. */
    pulse: {
      cooldownMs: 2 * 60 * 60 * 1000,  // 2 часа до следующего заряда
      buffMs: 3 * 60 * 1000,           // бафф длится 3 минуты
      buffMult: 2,                     // ×2 к доходу пресса и тапу
      shards: 50,                      // Осколки Эфира за активацию
      revealAfterSpins: 2              // виджет появляется после N спинов
    },

    /* ---------- «Перезагрузка Сети» — Престиж (Этап 4) ----------
       Награда = floor(sqrt(заработано за забег / divisor)) Чипов Взлома.
       Каждый чип навсегда даёт +chipBonus к доходу пресса и выигрышам слотов.
       Сбрасываются: кредиты, уровень пресса, ставка. Сохраняются: реликвии,
       их уровни, Осколки Эфира, Чипы Взлома.
       Блок открывается, когда игрок заработал за всё время unlockEarned ₵. */
    prestige: {
      sign: '◈',
      name: 'Чип Взлома',
      unlockEarned: 50000,       // за всё время — показываем блок
      divisor: 25000,            // reward = floor(sqrt(runEarned / divisor))
      minReward: 1,              // минимум чипов для перезагрузки
      chipBonus: 0.25,           // +25% за каждый чип
      confirmMs: 4000,           // окно второго нажатия «Подтвердить»
      // сколько перезагрузок нужно, чтобы открыть дополнительный слот реликвий
      slotUnlocks: [
        { prestiges: 1, slot: 4 },
        { prestiges: 3, slot: 5 }
      ]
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

    /* ---------- Осколки Эфира (✦) ----------
       Выпадают за каждый выигрышный спин: min–max, затем множитель
       от силы линии (логарифмически) и мягкий множитель от ставки —
       чтобы кейсы оставались ценными даже при ×10. */
    shards: {
      min: 10,
      max: 25,
      lineLog: 0.25,             // +25% за каждое удвоение множителя линии
      lineCap: 2.2,              // потолок множителя от линии
      betLog: 0.8                // ×1 → 1.0, ×2 → 1.24, ×5 → 1.56, ×10 → 1.8
    },

    /* ---------- Кейсы и шкала Гаранта ---------- */
    cases: {
      unlockShards: 100,         // вкладки и слоты реликвий открываются на 100 ✦
      cost: 100,                 // цена «Контрабандного кейса»
      pityThreshold: 10,         // на 10-й крутке без редкой — Редкая или выше
      maxRelicLevel: 10,
      maxLevelRefund: 50,        // компенсация осколками за дубликат максимального уровня
      weights: { common: 55, rare: 30, epic: 11, legendary: 4 }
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

    /* ---------- Реликвии ----------
       Эффекты понимает GameApp: incomeMult, tapMult, payoutMult,
       spinCostMult, upgradeCostMult, symbolWeight (symbol),
       symbolPayout (symbol — множитель выплаты символа),
       guarantee (symbol, row, every — раз в N спинов символ в ряду),
       respin (value — шанс бесплатного ре-спина после выигрыша).
       Сила каждой реликвии растёт на levelBonus (+20% от базы) за уровень. */
    relics: {
      enabled: true,
      maxEquipped: 3,            // базовое число слотов; 4-й и 5-й дают перезагрузки (см. prestige.slotUnlocks)
      levelBonus: 0.2,           // +20% от базового бонуса за каждый уровень выше 1-го
      maxRespinChance: 0.8,      // потолок шанса ре-спина
      respinDelayMs: 1100,       // пауза перед бесплатным спином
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
          effects: [{ type: 'incomeMult', value: 1.1 }],
          icon: '<circle cx="24" cy="24" r="6"/><circle cx="24" cy="24" r="13"/>' +
                '<path d="M24 7v5M24 36v5M7 24h5M36 24h5M12 12l3.5 3.5M32.5 32.5L36 36M12 36l3.5-3.5M32.5 15.5L36 12"/>'
        },
        {
          id: 'cold_fingers', name: 'Холодные пальцы', rarity: 'common',
          description: '+20% к доходу за тап',
          effects: [{ type: 'tapMult', value: 1.2 }],
          icon: '<path d="M19 27V13a3 3 0 0 1 6 0v10"/>' +
                '<path d="M25 22a3 3 0 0 1 6 0v3a3 3 0 0 1 6 0v8c0 6-4 10-10 10h-3c-4 0-7-2-9-6l-4-7a3 3 0 0 1 5-3l3 4"/>'
        },
        {
          id: 'lucky_fuse', name: 'Счастливый предохранитель', rarity: 'rare',
          description: '+10% к выигрышам терминала',
          effects: [{ type: 'payoutMult', value: 1.1 }],
          icon: '<rect x="15" y="12" width="18" height="24" rx="3"/>' +
                '<path d="M15 18h18M24 5v7M24 36v7M20 25l4 4 4-7"/>'
        },
        {
          id: 'magnetic_core', name: 'Магнитный сердечник', rarity: 'rare',
          description: '+25% шанс выпадения Микрочипа и ×2 к его выплате',
          effects: [
            { type: 'symbolWeight', symbol: 'chip', value: 1.25 },
            { type: 'symbolPayout', symbol: 'chip', value: 2 }
          ],
          icon: '<path d="M12 8v18a12 12 0 0 0 24 0V8"/><path d="M12 15h8M28 15h8"/>'
        },
        {
          id: 'neon_heart', name: 'Неоновое сердце', rarity: 'epic',
          description: 'Неоновый джокер выпадает в 1,5 раза чаще',
          effects: [{ type: 'symbolWeight', symbol: 'neon', value: 1.5 }],
          icon: '<path d="M24 40S8 30 8 19a8 8 0 0 1 16-3 8 8 0 0 1 16 3c0 11-16 21-16 21z"/>' +
                '<path d="M26 15l-6 10h6l-2 8"/>'
        },
        {
          id: 'quantum_resonator', name: 'Квантовый резонатор', rarity: 'epic',
          description: 'Каждые 5 спинов — Неоновый джокер в центральном ряду',
          effects: [{ type: 'guarantee', symbol: 'neon', row: 1, every: 5 }],
          icon: '<circle cx="24" cy="24" r="3"/><ellipse cx="24" cy="24" rx="18" ry="7"/>' +
                '<ellipse cx="24" cy="24" rx="18" ry="7" transform="rotate(60 24 24)"/>' +
                '<ellipse cx="24" cy="24" rx="18" ry="7" transform="rotate(120 24 24)"/>'
        },
        {
          id: 'owner_seal', name: 'Печать владельца', rarity: 'legendary',
          description: '+25% к пассивному доходу и тапу',
          effects: [
            { type: 'incomeMult', value: 1.25 },
            { type: 'tapMult', value: 1.25 }
          ],
          icon: '<circle cx="24" cy="20" r="12"/>' +
                '<path d="M24 14l2 4 4.5.6-3.3 3.1.8 4.5-4-2.2-4 2.2.8-4.5-3.3-3.1 4.5-.6z"/>' +
                '<path d="M17 31l-3 12 10-5 10 5-3-12"/>'
        },
        {
          id: 'line_breaker', name: 'Взломщик линий', rarity: 'legendary',
          description: '30% шанс бесплатного Ре-спина после выигрыша',
          effects: [{ type: 'respin', value: 0.3 }],
          icon: '<path d="M38 24a14 14 0 1 1-4.1-9.9"/><path d="M38 8v8h-8"/>' +
                '<path d="M25 15l-6 10h6l-2 8"/>'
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
      statusTabsReady: 'Открыты кейсы и реликвии',
      statusRespinGo: 'Ре-спин…',
      statusRespin: 'Ре-спин!',
      statusTotal: 'всего',
      betLabel: 'Множитель',
      offlineTitle: 'Пресс собрал за',
      offlineCapped: 'лимит офлайна',
      claimBtn: 'Забрать',
      maxLevel: 'Максимум',
      levelShort: 'Ур.',
      perSec: '/сек',
      lineForms: ['линия', 'линии', 'линий'],
      shardSign: '✦',
      tabTerminal: 'Терминал',
      tabCases: 'Кейсы',
      relicsLabel: 'Реликвии',
      caseTitle: 'Контрабандный кейс',
      caseOpen: 'Открыть кейс',
      caseOpenMore: 'Открыть ещё',
      pityLabel: 'До гарантированной Редкой/Эпической',
      pityReady: 'Следующий кейс — Редкая или выше',
      collectionTitle: 'Коллекция',
      collectionHint: 'Нажмите на реликвию — название, уровень и эффект',
      sheetTitle: 'Реликвии',
      sheetEmpty: 'Пока пусто. Откройте кейс на вкладке «Кейсы».',
      equip: 'Надеть',
      unequip: 'Снять',
      slotsFull: 'Все слоты заняты — сначала снимите реликвию',
      newRelic: 'Новая реликвия',
      dupRelic: 'Дубликат',
      maxRelic: 'Максимальный уровень',
      equippedNote: 'Установлена в слот',
      refundNote: 'Возврат',

      /* --- Этап 4: импульс --- */
      pulseReady: 'Импульс готов',
      pulseWait: 'Импульс',

      /* --- Этап 4: престиж --- */
      prestigeTitle: 'Перезагрузка Сети',
      prestigeRewardLabel: 'Награда сейчас',
      prestigeBonusLabel: 'Бонус к доходу и выигрышам',
      prestigeNextLabel: 'Следующий ◈',
      prestigeSlotLabel: 'Следующий слот',
      prestigeBtn: 'Перезагрузить сеть',
      prestigeConfirm: 'Подтвердить перезагрузку',
      prestigeConfirmSub: 'Сбросятся кредиты, пресс и ставка',
      prestigeLocked: 'Пока недоступно',
      prestigeKeep: 'Остаются: реликвии и их уровни, ✦ Осколки, ◈ Чипы',
      prestigeDone: 'Сеть перезагружена',
      prestigeUnlockedToast: 'Открыта «Перезагрузка Сети»',
      prestigeUnlockedSub: 'Вкладка «Кейсы» — карточка внизу'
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
    },
    /* Чипы Взлома за заработанное в текущем забеге */
    prestigeReward: function (runEarned) {
      var p = GAME_DATA.prestige;
      return Math.max(0, Math.floor(Math.sqrt(Math.max(0, runEarned) / p.divisor)));
    },
    /* Сколько нужно заработать за забег, чтобы получить chips чипов */
    prestigeNeed: function (chips) {
      return GAME_DATA.prestige.divisor * chips * chips;
    },
    /* Множитель дохода пресса и выигрышей от Чипов Взлома */
    prestigeMult: function (chips) {
      return 1 + GAME_DATA.prestige.chipBonus * Math.max(0, chips);
    }
  };

  window.GAME_DATA = GAME_DATA;
})();
