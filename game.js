(function(){
'use strict';

const SAVE_KEY = 'power_and_blood_save';
const WORLD_KEY = 'power_and_blood_world';
const BOT_COUNT = 25;

const SIDES = {
  alliance: {
    id: 'alliance', name: 'Альянс', fullName: 'Королевский Совет Штормграда',
    capital: 'Штормград', playerTitle: 'Король', playerSide: 'Сторонники короны',
    guardFactionId: 'guard',
    merchantFactionId: 'merchants',
    playerFaction: {
      name: 'Сторонники короны',
      leader: { name: 'Канцлер Антонио Веллс', title: 'Первый советник короля', desc: 'Верный слуга короны. Всегда рядом, всегда предан.' },
      demands: [
        { text: 'Наградить верных слуг (20 золота)', reqType: 'gold', reqValue: 20, supportBoost: 5 },
        { text: 'Устроить приём для знати (30 золота)', reqType: 'gold', reqValue: 30, supportBoost: 8 },
        { text: 'Поблагодарить советников (1 влияние)', reqType: 'influence', reqValue: 1, supportBoost: 4 }
      ]
    },
    factions: [
      { id: 'guard', name: 'Королевская Стража', desc: 'Защитники трона и порядка',
        leader: { name: 'Маршал Дариус Виндфорд', title: 'Командующий Королевской Стражей', desc: 'Старый вояка. Верен короне, но устал от политических игр.' },
        demands: [
          { text: 'Усилить стражу (20 золота)', reqType: 'gold', reqValue: 20, loyalty: 25 },
          { text: 'Поднять жалование стражникам (30 золота)', reqType: 'gold', reqValue: 30, loyalty: 30 },
          { text: 'Наказать дезертиров (2 влияния)', reqType: 'influence', reqValue: 2, loyalty: 20 }
        ]},
      { id: 'merchants', name: 'Гильдия Торговцев', desc: 'Золото, сделки, торговля',
        leader: { name: 'Мастер Торговли Эдвард Кроули', title: 'Глава Гильдии Торговцев', desc: 'Расчётливый купец. Любит золото больше слов.' },
        demands: [
          { text: 'Снизить пошлины (25 золота)', reqType: 'gold', reqValue: 25, loyalty: 30 },
          { text: 'Оплатить охрану караванов (20 золота)', reqType: 'gold', reqValue: 20, loyalty: 25 },
          { text: 'Выдать торговые грамоты (2 влияния)', reqType: 'influence', reqValue: 2, loyalty: 25 }
        ]},
      { id: 'church', name: 'Церковь Света', desc: 'Вера, порядок, свет',
        leader: { name: 'Архиепископ Бенедикт', title: 'Глава Церкви Света', desc: 'Святой старец. Говорит о вере, но помнит о власти.' },
        demands: [
          { text: 'Выделить золото на храм (30 золота)', reqType: 'gold', reqValue: 30, loyalty: 30 },
          { text: 'Устроить благотворительность (20 золота)', reqType: 'gold', reqValue: 20, loyalty: 25 },
          { text: 'Объявить пост (2 влияния)', reqType: 'influence', reqValue: 2, loyalty: 25 }
        ]},
      { id: 'syndicate', name: 'Тайный Синдикат', desc: 'Тени, интриги, слухи',
        leader: { name: 'Теневой лорд Морган Вейл', title: 'Мастер Тайного Синдиката', desc: 'Мастер интриг. Улыбается в лицо, точит нож за спиной.' },
        demands: [
          { text: 'Заплатить за молчание (15 чёрной казны)', reqType: 'blackGold', reqValue: 15, loyalty: 30 },
          { text: 'Выделить золото на шпионов (25 золота)', reqType: 'gold', reqValue: 25, loyalty: 25 },
          { text: 'Отдать тайное поручение (2 влияния)', reqType: 'influence', reqValue: 2, loyalty: 25 }
        ]}
    ],
    decrees: [
      { id: 'war_tax', name: 'Военный налог', desc: 'Казна +40, народ −8', gold: 40, support: -8, perTurnGold: 0, factionEffect: { guard: 10, merchants: -5, church: 0, syndicate: 5 } },
      { id: 'trade_road', name: 'Торговый путь со Стальгорном', desc: 'Казна +25, доход +5/ход, народ +3', gold: 25, support: 3, perTurnGold: 5, factionEffect: { guard: 0, merchants: 15, church: 0, syndicate: -5 } },
      { id: 'ban_dark', name: 'Запрет тёмной магии', desc: 'Народ +2. Церковь рада, Синдикат зол', gold: 0, support: 2, perTurnGold: 0, factionEffect: { guard: 5, merchants: 0, church: 15, syndicate: -15 } },
      { id: 'grain_poor', name: 'Раздача зерна беднякам', desc: 'Народ +10, казна −20', gold: -20, support: 10, perTurnGold: 0, factionEffect: { guard: -5, merchants: -10, church: 10, syndicate: 0 } },
      { id: 'militia', name: 'Призыв ополчения', desc: 'Стража рада, народ −3, казна −10', gold: -10, support: -3, perTurnGold: 0, factionEffect: { guard: 15, merchants: -5, church: 5, syndicate: -5 } },
      { id: 'sole_power', name: 'Указ о единоличной власти', desc: 'Распустить Совет. Открывает новую Эпоху.', gold: 0, support: 0, perTurnGold: 0, factionEffect: { guard: -30, merchants: -30, church: -30, syndicate: -30 }, isSolePower: true }
    ],
    events: [
      { id: 'orc_raid', title: 'Набег орков', text: 'Орки напали на южные деревни. Народ в страхе и ждёт твоего решения.', choices: [
        { text: 'Отбить силой', hint: 'Народ +5, Стража +10, казна −15', effect: { support: 5, gold: -15, factionMood: { guard: 10 } } },
        { text: 'Заплатить оркам дань', hint: 'Казна −30, народ −5, Стража −10', effect: { gold: -30, support: -5, factionMood: { guard: -10 } } },
        { text: 'Не вмешиваться', hint: 'Народ −10', effect: { support: -10 } }
      ]},
      { id: 'ore_shortage', title: 'Нехватка руды', text: 'В шахтах закончилась руда. Кузнецы остались без работы, а казна — без дохода.', choices: [
        { text: 'Купить руду у гномов', hint: 'Казна −30, Торговцы +5', effect: { gold: -30, factionMood: { merchants: 5 } } },
        { text: 'Заставить шахтёров работать', hint: 'Народ −10, Стража +5', effect: { support: -10, factionMood: { guard: 5 } } },
        { text: 'Подождать', hint: 'Казна −20 позже', effect: { gold: -20 } }
      ]},
      { id: 'guild_strike', title: 'Забастовка гильдий', text: 'Гильдии требуют снизить пошлины. Торговля встала, товары гниют на складах.', choices: [
        { text: 'Договориться с гильдиями', hint: 'Торговцы +10, народ +5, казна −20', effect: { factionMood: { merchants: 10 }, support: 5, gold: -20 } },
        { text: 'Разогнать забастовку', hint: 'Народ −10, Стража +10, Торговцы −10', effect: { support: -10, factionMood: { guard: 10, merchants: -10 } } },
        { text: 'Игнорировать', hint: 'Торговцы −5, народ −5', effect: { factionMood: { merchants: -5 }, support: -5 } }
      ]},
      { id: 'noble_intrigue', title: 'Интриги знати', text: 'Знатные люди готовят заговор. Шпионы донесли о тайных встречах.', choices: [
        { text: 'Расследовать и покарать', hint: 'Влияние −2, Синдикат −10, Стража +5, народ +5', effect: { influence: -2, factionMood: { syndicate: -10, guard: 5 }, support: 5 } },
        { text: 'Подкупить заговорщиков', hint: 'Казна −40, Синдикат +10', effect: { gold: -40, factionMood: { syndicate: 10 } } },
        { text: 'Игнорировать', hint: 'Стража −5, народ −5', effect: { factionMood: { guard: -5 }, support: -5 } }
      ]}
    ],
    expeditionStages: [
      { name: 'Элвиннский лес', power: 30 },
      { name: 'Сумеречный лес', power: 50 },
      { name: 'Западный Край', power: 75 },
      { name: 'Красногорье', power: 105 },
      { name: 'Болотина', power: 140 },
      { name: 'Выжженные земли', power: 185 },
      { name: 'Чёрная гора', power: 240 },
      { name: 'Пики Арати', power: 310 },
      { name: 'Нордскол', power: 400 },
      { name: 'Цитадель Ледяной Короны', power: 520 }
    ]
  },
  horde: {
    id: 'horde', name: 'Орда', fullName: 'Совет Вождей Оргриммара',
    capital: 'Оргриммар', playerTitle: 'Вождь', playerSide: 'Сторонники вождя',
    guardFactionId: 'warsong',
    merchantFactionId: 'goblins',
    playerFaction: {
      name: 'Сторонники вождя',
      leader: { name: 'Советник Дрек\'Тар', title: 'Первый советник вождя', desc: 'Верный соратник. Всегда рядом, всегда предан.' },
      demands: [
        { text: 'Наградить верных воинов (20 золота)', reqType: 'gold', reqValue: 20, supportBoost: 5 },
        { text: 'Устроить пир для кланов (30 золота)', reqType: 'gold', reqValue: 30, supportBoost: 8 },
        { text: 'Объявить день славы (1 влияние)', reqType: 'influence', reqValue: 1, supportBoost: 4 }
      ]
    },
    factions: [
      { id: 'warsong', name: 'Воины Песни Войны', desc: 'Сила, честь, битва',
        leader: { name: 'Вождь Громмаш Кровавый Топор', title: 'Предводитель Песни Войны', desc: 'Суровый воин. Уважает силу и честь, презирает трусость.' },
        demands: [
          { text: 'Организовать набег (2 влияния)', reqType: 'influence', reqValue: 2, loyalty: 30 },
          { text: 'Купить оружие (30 золота)', reqType: 'gold', reqValue: 30, loyalty: 25 },
          { text: 'Наградить храбрецов (20 золота)', reqType: 'gold', reqValue: 20, loyalty: 25 }
        ]},
      { id: 'shamans', name: 'Шаманы Круга Земли', desc: 'Духи, природа, равновесие',
        leader: { name: 'Старейшина Мудрый', title: 'Глава Круга Земли', desc: 'Мудрый шаман. Слышит духов и говорит с природой.' },
        demands: [
          { text: 'Провести ритуал (25 золота)', reqType: 'gold', reqValue: 25, loyalty: 30 },
          { text: 'Защитить священные места (2 влияния)', reqType: 'influence', reqValue: 2, loyalty: 25 },
          { text: 'Принести дары духам (15 золота)', reqType: 'gold', reqValue: 15, loyalty: 25 }
        ]},
      { id: 'forsaken', name: 'Отрекшиеся', desc: 'Чума, тьма, отмщение',
        leader: { name: 'Аптекарь Мрак', title: 'Глава Отрекшихся', desc: 'Тёмный алхимик. Живёт ради мести и экспериментов.' },
        demands: [
          { text: 'Позволить опыты (15 чёрной казны)', reqType: 'blackGold', reqValue: 15, loyalty: 30 },
          { text: 'Выделить золото на алхимию (25 золота)', reqType: 'gold', reqValue: 25, loyalty: 25 },
          { text: 'Простить Отрекшихся (2 влияния)', reqType: 'influence', reqValue: 2, loyalty: 25 }
        ]},
      { id: 'goblins', name: 'Гоблины Картеля', desc: 'Золото, сделки, хитрость',
        leader: { name: 'Барон Гоблин', title: 'Торговый принц Картеля', desc: 'Хитрый гоблин. Считает золото быстрее, чем говорит.' },
        demands: [
          { text: 'Заключить сделку (20 золота)', reqType: 'gold', reqValue: 20, loyalty: 30 },
          { text: 'Дать монополию (2 влияния)', reqType: 'influence', reqValue: 2, loyalty: 25 },
          { text: 'Оплатить «особые услуги» (15 чёрной казны)', reqType: 'blackGold', reqValue: 15, loyalty: 30 }
        ]}
    ],
    decrees: [
      { id: 'war_tax', name: 'Налог на военную добычу', desc: 'Казна +40, народ −8', gold: 40, support: -8, perTurnGold: 0, factionEffect: { warsong: 10, shamans: 0, forsaken: 5, goblins: -5 } },
      { id: 'goblin_deal', name: 'Сделка с гоблинами', desc: 'Казна +25, доход +5/ход, народ +3', gold: 25, support: 3, perTurnGold: 5, factionEffect: { warsong: -5, shamans: 0, forsaken: 0, goblins: 15 } },
      { id: 'ban_plague', name: 'Запрет чумы Отрекшихся', desc: 'Народ +2. Шаманы рады, Отрекшиеся злы', gold: 0, support: 2, perTurnGold: 0, factionEffect: { warsong: 5, shamans: 15, forsaken: -15, goblins: 0 } },
      { id: 'meat_clans', name: 'Раздача мяса кланам', desc: 'Народ +10, казна −20', gold: -20, support: 10, perTurnGold: 0, factionEffect: { warsong: 10, shamans: 5, forsaken: 0, goblins: -10 } },
      { id: 'raid_ashen', name: 'Набег на Ясеневый лес', desc: 'Казна +20, народ −5, Воины рады', gold: 20, support: -5, perTurnGold: 0, factionEffect: { warsong: 15, shamans: -10, forsaken: 5, goblins: -5 } },
      { id: 'sole_power', name: 'Указ о единоличной власти', desc: 'Распустить Совет. Открывает новую Эпоху.', gold: 0, support: 0, perTurnGold: 0, factionEffect: { warsong: -30, shamans: -30, forsaken: -30, goblins: -30 }, isSolePower: true }
    ],
    events: [
      { id: 'alliance_clash', title: 'Стычки с Альянсом', text: 'Разведчики донесли: солдаты Альянса перешли границу и жгут аванпосты.', choices: [
        { text: 'Атаковать первыми', hint: 'Воины +10, народ +5, казна −20', effect: { factionMood: { warsong: 10 }, support: 5, gold: -20 } },
        { text: 'Защищаться', hint: 'Воины −5, казна −10', effect: { factionMood: { warsong: -5 }, gold: -10 } },
        { text: 'Начать переговоры', hint: 'Шаманы +5, казна +10, Воины −5', effect: { factionMood: { shamans: 5, warsong: -5 }, gold: 10 } }
      ]},
      { id: 'drought', title: 'Засуха в Степях', text: 'Солнце выжгло траву. Скот гибнет, кланы голодают.', choices: [
        { text: 'Набег на соседей', hint: 'Казна +30, народ −5, Воины +5', effect: { gold: 30, support: -5, factionMood: { warsong: 5 } } },
        { text: 'Торговать с гоблинами', hint: 'Казна −25, Гоблины +10', effect: { gold: -25, factionMood: { goblins: 10 } } },
        { text: 'Ритуал шаманов', hint: 'Шаманы +10, народ +5, казна −15', effect: { factionMood: { shamans: 10 }, support: 5, gold: -15 } }
      ]},
      { id: 'peasant_revolt', title: 'Бунт батраков', text: 'Работники на рудниках бросили кирки. Они требуют еды и справедливости.', choices: [
        { text: 'Подавить силой', hint: 'Народ −10, Воины +10', effect: { support: -10, factionMood: { warsong: 10 } } },
        { text: 'Заплатить батракам', hint: 'Казна −30, народ +5', effect: { gold: -30, support: 5 } },
        { text: 'Переговоры', hint: 'Народ +5, Воины −5', effect: { support: 5, factionMood: { warsong: -5 } } }
      ]},
      { id: 'makgora', title: 'Вызов на поединок чести (Мак\'гора)', text: 'Молодой воин бросил тебе вызов. Отказ — позор для вождя.', choices: [
        { text: 'Принять вызов', hint: 'Воины +15, народ +10', effect: { factionMood: { warsong: 15 }, support: 10 } },
        { text: 'Отказаться', hint: 'Воины −15, народ −5', effect: { factionMood: { warsong: -15 }, support: -5 } },
        { text: 'Выставить чемпиона', hint: 'Казна −20, Воины +5, народ +5', effect: { gold: -20, factionMood: { warsong: 5 }, support: 5 } }
      ]}
    ],
    expeditionStages: [
      { name: 'Дуротар', power: 30 },
      { name: 'Степи', power: 50 },
      { name: 'Пустоши', power: 75 },
      { name: 'Ясеневый лес', power: 105 },
      { name: 'Тысяча Игл', power: 140 },
      { name: 'Пылающие степи', power: 185 },
      { name: 'Чёрная гора', power: 240 },
      { name: 'Подгород', power: 310 },
      { name: 'Нордскол', power: 400 },
      { name: 'Цитадель Ледяной Короны', power: 520 }
    ]
  }
};

const BOT_NAMES = [
  { name: 'Артас_Кинг', side: 'alliance' },
  { name: 'Леди_Джайна', side: 'alliance' },
  { name: 'Вариан_Лев', side: 'alliance' },
  { name: 'Утер_Светоносный', side: 'alliance' },
  { name: 'Медив_Хранитель', side: 'alliance' },
  { name: 'Андуин_Лотар', side: 'alliance' },
  { name: 'Мурадин_Стальгорн', side: 'alliance' },
  { name: 'Тирион_Свет', side: 'alliance' },
  { name: 'Силвана_Ветер', side: 'alliance' },
  { name: 'Бран_Бронзобород', side: 'alliance' },
  { name: 'Джайна_Праудмур', side: 'alliance' },
  { name: 'Король_Ллейн', side: 'alliance' },
  { name: 'Тралл_99', side: 'horde' },
  { name: 'Громмаш', side: 'horde' },
  { name: 'Сильвана_Про', side: 'horde' },
  { name: 'Кэрн_Кровавый', side: 'horde' },
  { name: 'Волджин', side: 'horde' },
  { name: 'Саргерас_Тень', side: 'horde' },
  { name: 'Гаррош_Адский', side: 'horde' },
  { name: 'Лор_Темар', side: 'horde' },
  { name: 'Рексар_Охотник', side: 'horde' },
  { name: 'Кил\'джеден', side: 'horde' },
  { name: 'Иллидан_Охотник', side: 'horde' },
  { name: 'Вождь_Оргрим', side: 'horde' },
  { name: 'Нер\'зул_Тень', side: 'horde' }
];

const RELICS = [
  { id: 'doomhammer', name: 'Молот Рока', icon: 'fa-hammer', rarity: 'legendary',
    common: 10, rare: 20, legendary: 70,
    bonus: { type: 'power', value: 10 },
    bonusText: '+10% к силе отряда' },
  { id: 'frostmourne', name: 'Ледяная Скорбь', icon: 'fa-snowflake', rarity: 'legendary',
    common: 15, rare: 25, legendary: 60,
    bonus: { type: 'power', value: 10 },
    bonusText: '+10% к силе отряда' },
  { id: 'medivh_sphere', name: 'Сфера Медива', icon: 'fa-globe', rarity: 'rare',
    common: 30, rare: 50, legendary: 20,
    bonus: { type: 'gold', value: 15 },
    bonusText: '+15% к золоту' },
  { id: 'aegis', name: 'Эгида Агграмара', icon: 'fa-shield', rarity: 'rare',
    common: 35, rare: 50, legendary: 15,
    bonus: { type: 'loyalty', value: 5 },
    bonusText: '+5 к лояльности фракций' },
  { id: 'azzinoth', name: 'Клинки Аззинота', icon: 'fa-khanda', rarity: 'common',
    common: 60, rare: 30, legendary: 10,
    bonus: { type: 'power', value: 5 },
    bonusText: '+5% к силе отряда' },
  { id: 'azeroth_heart', name: 'Сердце Азерота', icon: 'fa-gem', rarity: 'legendary',
    common: 5, rare: 15, legendary: 80,
    bonus: { type: 'gold', value: 10 },
    bonusText: '+10% к золоту' }
];

const RARITY_INFO = {
  common: { name: 'Обычный', color: '#a89070', bg: 'rgba(168,144,112,.15)' },
  rare: { name: 'Редкий', color: '#7fb8e6', bg: 'rgba(127,184,230,.15)' },
  legendary: { name: 'Легендарный', color: '#f0c860', bg: 'rgba(240,200,96,.18)' }
};

const RESOURCE_LABELS = {
  gold: 'золота',
  influence: 'влияния',
  support: 'народа',
  blackGold: 'казны'
};

function clamp(v, a, b){ return Math.max(a, Math.min(b, v)); }
function randInt(a, b){ return Math.floor(Math.random() * (b - a + 1)) + a; }
function pickRandom(arr){ return arr[Math.floor(Math.random() * arr.length)]; }

const Game = {
  state: null,
  world: null,
  worldTimer: null,
  newsTimer: null,
  revengeTimers: {},
  currentNewsIndex: 0,
  audioCtx: null,
  _pendingFlashes: null,

  getFactionIcon: function(factionId){
    const icons = {
      'guard': 'fa-shield-halved', 'merchants': 'fa-coins', 'church': 'fa-cross', 'syndicate': 'fa-mask',
      'warsong': 'fa-fire', 'shamans': 'fa-leaf', 'forsaken': 'fa-skull-crossbones', 'goblins': 'fa-sack-dollar'
    };
    return icons[factionId] || 'fa-landmark';
  },

  getFactionColor: function(factionId){
    const colors = {
      'guard': '#5a8ad0', 'merchants': '#f0c860', 'church': '#f8e8b0', 'syndicate': '#a050c0',
      'warsong': '#e0505a', 'shamans': '#6bcf7f', 'forsaken': '#90b050', 'goblins': '#f0c860'
    };
    return colors[factionId] || '#d4a030';
  },

  /* ============================================================
     ЗВУКИ (Web Audio API)
     ============================================================ */
  ensureAudio: function(){
    try{
      if(!this.audioCtx){
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if(Ctx) this.audioCtx = new Ctx();
      }
      if(this.audioCtx && this.audioCtx.state === 'suspended'){
        this.audioCtx.resume();
      }
    }catch(e){}
  },

  playTones: function(tones, type, duration, vol){
    if(!this.state || !this.state.soundEnabled) return;
    this.ensureAudio();
    if(!this.audioCtx) return;
    try{
      const now = this.audioCtx.currentTime;
      tones.forEach(function(freq, i){
        const osc = Game.audioCtx.createOscillator();
        const gain = Game.audioCtx.createGain();
        osc.type = type || 'sine';
        const startTime = now + i * 0.04;
        osc.frequency.setValueAtTime(freq, startTime);
        gain.gain.setValueAtTime(vol || 0.06, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + (duration || 0.1));
        osc.connect(gain);
        gain.connect(Game.audioCtx.destination);
        osc.start(startTime);
        osc.stop(startTime + (duration || 0.1));
      });
    }catch(e){}
  },

  soundClick: function(){ this.playTones([700], 'sine', 0.05, 0.04); },
  soundCoins: function(){ this.playTones([880, 1100, 1320], 'triangle', 0.08, 0.07); },
  soundSuccess: function(){ this.playTones([523, 659, 784], 'triangle', 0.15, 0.08); },
  soundError: function(){ this.playTones([300, 200], 'sawtooth', 0.15, 0.06); },
  soundUnlock: function(){ this.playTones([880, 1320], 'sine', 0.1, 0.07); },

  toggleSound: function(){
    if(!this.state) return;
    this.state.soundEnabled = !this.state.soundEnabled;
    if(this.state.soundEnabled) this.soundClick();
    this.toast(this.state.soundEnabled ? 'Звук включён' : 'Звук выключен');
    this.saveGame();
    this.render();
  },

  /* ============================================================
     СОХРАНЕНИЕ
     ============================================================ */
  saveGame: function(){
    if(!this.state) return;
    try{ localStorage.setItem(SAVE_KEY, JSON.stringify(this.state)); }catch(e){}
  },

  loadGame: function(){
    try{
      const raw = localStorage.getItem(SAVE_KEY);
      if(!raw) return null;
      const data = JSON.parse(raw);
      if(!data || !data.side) return null;
      return data;
    }catch(e){ return null; }
  },

  saveWorld: function(){
    if(!this.world) return;
    try{ localStorage.setItem(WORLD_KEY, JSON.stringify(this.world)); }catch(e){}
  },

  loadWorld: function(){
    try{
      const raw = localStorage.getItem(WORLD_KEY);
      if(!raw) return null;
      return JSON.parse(raw);
    }catch(e){ return null; }
  },

  generateWorld: function(){
    const bots = [];
    for(let i = 0; i < BOT_COUNT && i < BOT_NAMES.length; i++){
      const b = BOT_NAMES[i];
      bots.push({
        id: 'bot_' + i,
        name: b.name,
        side: b.side,
        era: randInt(1, 3),
        stage: randInt(0, 6),
        power: randInt(20, 60),
        grudges: [],
        lastUpdate: Date.now()
      });
    }
    return {
      bots: bots,
      news: [],
      lastBotTick: Date.now(),
      lastNewsTick: Date.now()
    };
  },

  ensureWorld: function(){
    if(!this.world){
      const loaded = this.loadWorld();
      this.world = loaded || this.generateWorld();
      if(!this.world.news) this.world.news = [];
      if(!this.world.bots) this.world.bots = this.generateWorld().bots;
      this.saveWorld();
    }
  },

  startWorldLoop: function(){
    this.ensureWorld();
    if(this.worldTimer) clearInterval(this.worldTimer);
    if(this.newsTimer) clearInterval(this.newsTimer);
    this.worldTimer = setInterval(() => this.tickWorld(), 17000);
    this.newsTimer = setInterval(() => this.rotateNews(), 8000);
  },

  stopWorldLoop: function(){
    if(this.worldTimer){ clearInterval(this.worldTimer); this.worldTimer = null; }
    if(this.newsTimer){ clearInterval(this.newsTimer); this.newsTimer = null; }
  },

  tickWorld: function(){
    if(!this.world) return;
    const bots = this.world.bots;
    if(!bots.length) return;
    const bot = bots[Math.floor(Math.random() * bots.length)];
    const roll = Math.random();
    if(roll < 0.05){
      bot.era += 1;
      bot.power += randInt(15, 30);
      this.addNews(bot.side, bot.name + ' перешёл в Эпоху ' + bot.era + '!');
    } else if(roll < 0.35){
      bot.power += randInt(3, 12);
      this.addNews(bot.side, bot.name + ' усилил отряд до ' + bot.power + '.');
    } else {
      bot.stage += 1;
      const stagesNames = SIDES[bot.side].expeditionStages;
      const stageName = bot.stage <= stagesNames.length
        ? stagesNames[bot.stage - 1].name
        : 'Бескрайние земли';
      this.addNews(bot.side, bot.name + ' покорил этап ' + bot.stage + ' (' + stageName + ')!');
    }
    bot.lastUpdate = Date.now();
    this.saveWorld();
    this.updateNewsDisplay();
    if(this.state && this.state.worldLeaderboardOpen) this.render();
  },

  addNews: function(side, msg){
    if(!this.world.news) this.world.news = [];
    this.world.news.unshift({ side: side, msg: msg, time: Date.now() });
    if(this.world.news.length > 20) this.world.news.pop();
    this.saveWorld();
  },

  rotateNews: function(){
    if(!this.world || !this.world.news || !this.world.news.length) return;
    this.currentNewsIndex = (this.currentNewsIndex + 1) % this.world.news.length;
    this.updateNewsDisplay();
  },

  updateNewsDisplay: function(){
    const el = document.querySelector('.world-news .wn-item');
    if(!el || !this.world || !this.world.news.length){
      const container = document.querySelector('.world-news');
      if(container && (!this.world || !this.world.news.length)){
        container.innerHTML = '<div class="wn-item"><span class="wn-msg" style="opacity:.5">Мировые новости пока пусты</span></div>';
      }
      return;
    }
    const item = this.world.news[this.currentNewsIndex % this.world.news.length];
    if(!item) return;
    const tagClass = item.side === 'alliance' ? 'wn-tag-alliance' : 'wn-tag-horde';
    const tagName = item.side === 'alliance' ? 'Альянс' : 'Орда';
    el.innerHTML = '<span class="' + tagClass + '">[' + tagName + ']</span> <span class="wn-msg">' + item.msg + '</span>';
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = 'newsFade .4s ease-out';
  },

  /* ============================================================
     РЕСУРСНЫЕ СНИМКИ + ВСПЫШКИ + ВСПЛЫВАЮЩИЕ ЦИФРЫ
     ============================================================ */
  snapshotResources: function(){
    const s = this.state;
    if(!s) return null;
    return { gold: s.gold, influence: s.influence, support: s.support, blackGold: s.blackGold };
  },

  diffResources: function(before){
    if(!before || !this.state) return [];
    const after = this.snapshotResources();
    const changes = [];
    ['gold', 'influence', 'support', 'blackGold'].forEach(function(k){
      const diff = after[k] - before[k];
      if(diff !== 0) changes.push({ key: k, value: diff });
    });
    return changes;
  },

  setPendingFlash: function(changes){
    if(!changes || !changes.length) return;
    this._pendingFlashes = changes;
  },

  applyFlashes: function(changes){
    if(!changes || !changes.length) return;
    const self = this;
    changes.forEach(function(c){
      if(!c.value) return;
      const el = document.querySelector('.res-item[data-res="' + c.key + '"]');
      if(el){
        el.classList.add(c.value > 0 ? 'flash-pos' : 'flash-neg');
        setTimeout(function(){
          const el2 = document.querySelector('.res-item[data-res="' + c.key + '"]');
          if(el2) el2.classList.remove('flash-pos', 'flash-neg');
        }, 700);
        const rect = el.getBoundingClientRect();
        const num = document.createElement('div');
        num.className = 'float-num ' + (c.value > 0 ? 'pos' : 'neg');
        num.textContent = (c.value > 0 ? '+' : '') + c.value + ' ' + (RESOURCE_LABELS[c.key] || c.key);
        num.style.left = (rect.left + rect.width / 2) + 'px';
        num.style.top = rect.top + 'px';
        document.body.appendChild(num);
        setTimeout(function(){ num.remove(); }, 1500);
      } else {
        const num = document.createElement('div');
        num.className = 'float-num ' + (c.value > 0 ? 'pos' : 'neg');
        num.textContent = (c.value > 0 ? '+' : '') + c.value + ' ' + (RESOURCE_LABELS[c.key] || c.key);
        num.style.left = '50%';
        num.style.top = '90px';
        document.body.appendChild(num);
        setTimeout(function(){ num.remove(); }, 1500);
      }
    });
    const net = changes.reduce(function(a, c){ return a + c.value; }, 0);
    if(net > 0) this.soundCoins();
    else if(net < 0) this.soundError();
  },

  /* ============================================================
     ПРОГРЕССИВНОЕ РАСКРЫТИЕ ВКЛАДОК
     ============================================================ */
  isTabUnlocked: function(tabId){
    const s = this.state;
    if(!s) return false;
    if(s.openAllTabs) return true;
    if(tabId === 'council' || tabId === 'decrees') return true;
    if(!s.tabsUnlocked) return true;
    return !!s.tabsUnlocked[tabId];
  },

  anyDecreePassed: function(){
    return this.state && this.state.decrees && this.state.decrees.some(function(d){ return d.passed; });
  },

  checkTabUnlocks: function(){
    const s = this.state;
    if(!s) return;
    if(s.openAllTabs) return;
    if(!s.tabsUnlocked) return;
    const unlocks = [];
    if(!s.tabsUnlocked.intrigues && (s.turn >= 2 || this.anyDecreePassed())){
      s.tabsUnlocked.intrigues = true;
      unlocks.push({ id: 'intrigues', label: 'Интриги' });
    }
    if(!s.tabsUnlocked.expeditions && s.turn >= 3){
      s.tabsUnlocked.expeditions = true;
      unlocks.push({ id: 'expeditions', label: 'Походы' });
    }
    if(!s.tabsUnlocked.events && (s.turn >= 2 || (s.log && s.log.length >= 2))){
      s.tabsUnlocked.events = true;
      unlocks.push({ id: 'events', label: 'События' });
    }
    if(unlocks.length){
      s.newTabDot = s.newTabDot || {};
      unlocks.forEach(function(u){ s.newTabDot[u.id] = true; });
      const names = unlocks.map(function(u){ return u.label; }).join(', ');
      this.toast('Новая вкладка: ' + names + '!');
      this.soundUnlock();
    }
  },

  /* ============================================================
     ОНБОРДИНГ
     ============================================================ */
  shouldShowOnboarding: function(){
    const s = this.state;
    if(!s) return false;
    if(!s.onboarding) return false;
    if(s.onboarding.dismissed) return false;
    if(s.turn > 3) return false;
    return true;
  },

  getOnboardingStep: function(){
    if(!this.shouldShowOnboarding()) return -1;
    return this.state.onboarding.step;
  },

  advanceOnboarding: function(fromStep){
    const s = this.state;
    if(!s.onboarding || s.onboarding.dismissed) return;
    if(s.onboarding.step <= fromStep){
      s.onboarding.step = fromStep + 1;
      if(s.onboarding.step > 2) s.onboarding.dismissed = true;
      this.saveGame();
    }
  },

  openAllTabs: function(){
    const s = this.state;
    s.openAllTabs = true;
    s.tabsUnlocked = { council: true, decrees: true, intrigues: true, expeditions: true, events: true };
    s.newTabDot = {};
    s.nickEditorOpen = false;
    s.onboarding = { step: 3, dismissed: true };
    this.toast('Все вкладки открыты!');
    this.soundSuccess();
    this.saveGame();
    this.render();
  },

  /* ============================================================
     ЛОГИКА ИГРЫ
     ============================================================ */
  newGame: function(sideId){
    const config = SIDES[sideId];
    if(!config) return;
    this.ensureWorld();
    document.body.dataset.side = sideId;
    this.state = {
      side: sideId, turn: 1, era: 1, gold: 100, influence: 5, support: 50, blackGold: 0, playerSeats: 6,
      expeditionStage: 0,
      expedition: { barracks: 0, forge: 0, caravan: 0, relics: 0 },
      factions: config.factions.map(function(f){
        return { id: f.id, name: f.name, desc: f.desc, seats: 6, mood: 50, bribed: false, leader: f.leader, demands: f.demands, currentDemand: pickRandom(f.demands) };
      }),
      playerFaction: { name: config.playerFaction.name, leader: config.playerFaction.leader, demands: config.playerFaction.demands, currentDemand: pickRandom(config.playerFaction.demands) },
      decrees: config.decrees.map(function(d){ return Object.assign({}, d, { passed: false }); }),
      currentTab: 'council', log: [], pendingVote: null, pendingResult: null, pendingEvent: null, pendingRaid: null, electionResult: null, modalFaction: null, eraPopup: false,
      gameOver: false, won: false, endReason: '',
      playerNick: 'Правитель',
      nickEditorOpen: false,
      worldLeaderboardOpen: false,
      shieldUntil: 0,
      pendingDuel: null,
      relicCollection: {},
      grudges: [],
      tabsUnlocked: { council: true, decrees: true, intrigues: false, expeditions: false, events: false },
      newTabDot: {},
      openAllTabs: false,
      onboarding: { step: 0, dismissed: false },
      soundEnabled: true
    };
    this.log('Ты — ' + config.playerTitle + ' ' + config.name + '. Начинается борьба за власть.', 'good');
    this.saveGame();
    this.startWorldLoop();
    this.render();
  },

  continueGame: function(){
    const data = this.loadGame();
    if(!data) return;
    this.state = data;
    if(!this.state.playerNick) this.state.playerNick = 'Правитель';
    if(!this.state.relicCollection) this.state.relicCollection = {};
    if(!this.state.grudges) this.state.grudges = [];
    if(!this.state.shieldUntil) this.state.shieldUntil = 0;
    if(!this.state.tabsUnlocked){
      this.state.tabsUnlocked = { council: true, decrees: true, intrigues: true, expeditions: true, events: true };
      this.state.openAllTabs = true;
    }
    if(!this.state.newTabDot) this.state.newTabDot = {};
    if(!this.state.onboarding) this.state.onboarding = { step: 3, dismissed: true };
    if(typeof this.state.soundEnabled === 'undefined') this.state.soundEnabled = true;
    this.ensureWorld();
    document.body.dataset.side = data.side;
    this.startWorldLoop();
    this.render();
  },

  deleteSave: function(){
    try{ localStorage.removeItem(SAVE_KEY); }catch(e){}
  },

  start: function(){
    document.body.dataset.side = 'none';
    this.ensureWorld();
    this.render();
  },

  log: function(msg, type){
    if(!this.state) return;
    this.state.log.unshift({ turn: this.state.turn, msg: msg, type: type || 'normal' });
    if(this.state.log.length > 40) this.state.log.pop();
    this.checkTabUnlocks();
  },

  income: function(){
    let base = 10;
    if(this.state && this.state.decrees){
      this.state.decrees.forEach(function(d){ if(d.passed && d.perTurnGold) base += d.perTurnGold; });
    }
    const eraBonus = 1 + (this.state ? (this.state.era - 1) * 0.25 : 0);
    const relicBonus = this.getRelicGoldBonus();
    return Math.round(base * eraBonus * (1 + relicBonus));
  },

  eraBonus: function(){
    return 1 + (this.state ? (this.state.era - 1) * 0.25 : 0);
  },

  getRelicPowerBonus: function(){
    if(!this.state || !this.state.relicCollection) return 0;
    let bonus = 0;
    const coll = this.state.relicCollection;
    Object.keys(coll).forEach(function(id){
      const relic = RELICS.find(function(r){ return r.id === id; });
      if(relic && relic.bonus && relic.bonus.type === 'power' && coll[id] > 0){
        bonus += relic.bonus.value * coll[id];
      }
    });
    return bonus / 100;
  },

  getRelicGoldBonus: function(){
    if(!this.state || !this.state.relicCollection) return 0;
    let bonus = 0;
    const coll = this.state.relicCollection;
    Object.keys(coll).forEach(function(id){
      const relic = RELICS.find(function(r){ return r.id === id; });
      if(relic && relic.bonus && relic.bonus.type === 'gold' && coll[id] > 0){
        bonus += relic.bonus.value * coll[id];
      }
    });
    return bonus / 100;
  },

  getRelicLoyaltyBonus: function(){
    if(!this.state || !this.state.relicCollection) return 0;
    let bonus = 0;
    const coll = this.state.relicCollection;
    Object.keys(coll).forEach(function(id){
      const relic = RELICS.find(function(r){ return r.id === id; });
      if(relic && relic.bonus && relic.bonus.type === 'loyalty' && coll[id] > 0){
        bonus += relic.bonus.value * coll[id];
      }
    });
    return bonus;
  },

  applyEffect: function(effect){
    const s = this.state;
    if(!effect) return;
    if(typeof effect.gold === 'number') s.gold = Math.max(0, s.gold + effect.gold);
    if(typeof effect.support === 'number') s.support = clamp(s.support + effect.support, 0, 100);
    if(typeof effect.influence === 'number') s.influence = Math.max(0, s.influence + effect.influence);
    if(typeof effect.blackGold === 'number') s.blackGold = Math.max(0, s.blackGold + effect.blackGold);
    if(effect.factionMood){
      Object.keys(effect.factionMood).forEach(function(fid){
        const f = s.factions.find(function(x){ return x.id === fid; });
        if(f) f.mood = clamp(f.mood + effect.factionMood[fid], 0, 100);
      });
    }
  },

  applyDecree: function(decree){
    const s = this.state;
    if(typeof decree.gold === 'number') s.gold = Math.max(0, s.gold + decree.gold);
    if(typeof decree.support === 'number') s.support = clamp(s.support + decree.support, 0, 100);
    if(decree.factionEffect){
      Object.keys(decree.factionEffect).forEach(function(fid){
        const f = s.factions.find(function(x){ return x.id === fid; });
        if(f) f.mood = clamp(f.mood + decree.factionEffect[fid], 0, 100);
      });
    }
    decree.passed = true;
  },

  predictVotes: function(decree){
    const s = this.state;
    let yes = s.playerSeats, no = 0;
    s.factions.forEach(function(f){
      const align = (decree.factionEffect && decree.factionEffect[f.id]) || 0;
      const willVoteYes = f.bribed || (f.mood + align >= 50);
      if(willVoteYes) yes += f.seats; else no += f.seats;
    });
    return { yes: yes, no: no };
  },

  switchTab: function(tab){
    if(!this.isTabUnlocked(tab)){
      this.toast('Вкладка ещё не открыта');
      this.soundError();
      return;
    }
    const s = this.state;
    s.currentTab = tab;
    s.modalFaction = null;
    if(s.newTabDot && s.newTabDot[tab]){
      delete s.newTabDot[tab];
    }
    if(s.onboarding && !s.onboarding.dismissed && s.onboarding.step === 1 && tab === 'decrees'){
      this.advanceOnboarding(1);
    }
    this.soundClick();
    this.saveGame();
    this.render();
  },

  endTurn: function(){
    const s = this.state;
    if(s.gameOver) return;
    if(s.pendingVote || s.pendingResult || s.pendingEvent || s.pendingRaid) return;
    s.modalFaction = null;
    const before = this.snapshotResources();
    s.turn++;
    s.gold += this.income();
    s.influence += 3;
    s.support = Math.max(0, s.support - 1);
    s.factions.forEach(function(f){ f.mood = Math.max(0, f.mood - 1); f.bribed = false; });
    if(s.onboarding && !s.onboarding.dismissed && s.turn > 3){
      s.onboarding.dismissed = true;
    }
    this.checkTabUnlocks();
    if(s.support < 15){
      s.gameOver = true; s.won = false;
      s.endReason = 'Народ сверг тебя. Поддержка упала ниже 15%.';
      this.log('Народ восстал. Ты потерял власть.', 'bad');
      this.deleteSave();
      this.render();
      return;
    }
    const changes = this.diffResources(before);
    if(changes.length) this.setPendingFlash(changes);
    if(s.turn % 8 === 0){ this.runElection(); return; }
    if(Math.random() < 0.3 || s.turn % 4 === 0){ this.triggerEvent(); return; }
    this.saveGame();
    this.render();
  },

  runElection: function(){
    const s = this.state;
    const newPlayerSeats = Math.max(2, Math.min(15, Math.floor(s.support / 6)));
    const remaining = 30 - newPlayerSeats;
    const weights = s.factions.map(function(f){ return Math.max(1, f.mood + 20); });
    const totalWeight = weights.reduce(function(a, b){ return a + b; }, 0);
    const newFactionSeats = weights.map(function(w){ return Math.round(remaining * w / totalWeight); });
    let sum = newFactionSeats.reduce(function(a, b){ return a + b; }, 0);
    let safety = 0;
    while(sum < remaining && safety < 100){
      let maxIdx = 0;
      for(let i = 1; i < weights.length; i++){ if(weights[i] > weights[maxIdx]) maxIdx = i; }
      newFactionSeats[maxIdx]++; sum++; safety++;
    }
    safety = 0;
    while(sum > remaining && safety < 100){
      let minIdx = -1, minVal = Infinity;
      for(let i = 0; i < newFactionSeats.length; i++){
        if(newFactionSeats[i] > 1 && newFactionSeats[i] < minVal){ minVal = newFactionSeats[i]; minIdx = i; }
      }
      if(minIdx === -1) break;
      newFactionSeats[minIdx]--; sum--; safety++;
    }
    s.playerSeats = newPlayerSeats;
    s.factions.forEach(function(f, i){ f.seats = newFactionSeats[i]; });
    s.electionResult = { newPlayerSeats: newPlayerSeats, newFactionSeats: newFactionSeats, oldPlayerSeats: 0 };
    this.log('Прошли выборы. У тебя ' + newPlayerSeats + ' мест из 30.', 'normal');
    this.saveGame();
    this.render();
  },

  triggerEvent: function(){
    const s = this.state;
    const config = SIDES[s.side];
    const ev = pickRandom(config.events);
    s.pendingEvent = ev;
    this.saveGame();
    this.render();
  },

  chooseEventOption: function(choiceIdx){
    const s = this.state;
    if(!s.pendingEvent) return;
    const choice = s.pendingEvent.choices[choiceIdx];
    if(!choice) return;
    const before = this.snapshotResources();
    this.applyEffect(choice.effect);
    const changes = this.diffResources(before);
    if(changes.length) this.setPendingFlash(changes);
    this.log('Событие: «' + s.pendingEvent.title + '» → «' + choice.text + '».', 'normal');
    s.pendingEvent = null;
    this.saveGame();
    this.render();
  },

  closeElection: function(){
    this.state.electionResult = null;
    this.saveGame();
    this.render();
  },

  openVote: function(decreeId){
    const s = this.state;
    if(s.pendingVote || s.pendingResult || s.pendingEvent || s.pendingRaid) return;
    const decree = s.decrees.find(function(d){ return d.id === decreeId; });
    if(!decree || decree.passed) return;
    s.modalFaction = null;
    s.pendingVote = { decree: decree };
    s.factions.forEach(function(f){ f.bribed = false; });
    if(s.onboarding && !s.onboarding.dismissed && s.onboarding.step === 2){
      this.advanceOnboarding(2);
    }
    this.soundClick();
    this.saveGame();
    this.render();
  },

  bribeFaction: function(factionId, type){
    const s = this.state;
    const f = s.factions.find(function(x){ return x.id === factionId; });
    if(!f) return;
    if(f.bribed) return;
    const before = this.snapshotResources();
    if(type === 'gold'){
      if(s.gold < 30){ this.toast('Мало золота в казне'); this.soundError(); return; }
      s.gold -= 30; f.bribed = true;
      this.toast('«' + f.name + '» уговорены. Они проголосуют ЗА.');
    } else if(type === 'black'){
      if(s.blackGold < 15){ this.toast('Мало чёрной казны'); this.soundError(); return; }
      s.blackGold -= 15; f.bribed = true;
      this.toast('«' + f.name + '» куплены. Они проголосуют ЗА.');
    }
    const changes = this.diffResources(before);
    if(changes.length) this.setPendingFlash(changes);
    this.saveGame();
    this.render();
  },

  cancelVote: function(){
    this.state.pendingVote = null;
    this.state.factions.forEach(function(f){ f.bribed = false; });
    this.saveGame();
    this.render();
  },

  resolveVote: function(){
    const s = this.state;
    if(!s.pendingVote) return;
    const decree = s.pendingVote.decree;
    const before = this.snapshotResources();
    let yes = s.playerSeats, no = 0;
    const breakdown = [];
    s.factions.forEach(function(f){
      const align = (decree.factionEffect && decree.factionEffect[f.id]) || 0;
      const willVoteYes = f.bribed || (f.mood + align >= 50);
      if(willVoteYes) yes += f.seats; else no += f.seats;
      breakdown.push({ faction: f, votedYes: willVoteYes, bribed: f.bribed });
    });
    const passed = yes > 15;
    const effects = [];
    if(passed){
      if(typeof decree.gold === 'number' && decree.gold !== 0) effects.push({ label: 'Казна', value: decree.gold });
      if(typeof decree.support === 'number' && decree.support !== 0) effects.push({ label: 'Народ', value: decree.support });
      if(decree.factionEffect){
        Object.keys(decree.factionEffect).forEach(function(fid){
          const val = decree.factionEffect[fid];
          if(val === 0) return;
          const f = s.factions.find(function(x){ return x.id === fid; });
          if(f) effects.push({ label: f.name, value: val });
        });
      }
    }
    s.pendingResult = { decree: decree, yes: yes, no: no, passed: passed, breakdown: breakdown, effects: effects };
    s.pendingVote = null;
    if(passed){
      this.applyDecree(decree);
      this.log('Указ «' + decree.name + '» принят. Голоса: ' + yes + ' ЗА / ' + no + ' ПРОТИВ.', 'good');
    } else {
      this.log('Указ «' + decree.name + '» отклонён. Голоса: ' + yes + ' ЗА / ' + no + ' ПРОТИВ.', 'bad');
    }
    s.factions.forEach(function(f){ f.bribed = false; });
    const changes = this.diffResources(before);
    if(changes.length) this.setPendingFlash(changes);
    this.saveGame();
    this.render();
  },

  closeResult: function(){
    const s = this.state;
    const wasSolePower = s.pendingResult && s.pendingResult.passed && s.pendingResult.decree.isSolePower;
    s.pendingResult = null;
    if(wasSolePower){ this.startNewEra(); return; }
    if(s.gameOver) return this.render();
    this.endTurn();
  },

  startNewEra: function(){
    const s = this.state;
    const config = SIDES[s.side];
    s.era++;
    s.turn = 1;
    s.influence = 5;
    s.support = 50;
    s.playerSeats = 6;
    s.blackGold = Math.max(0, Math.round(s.blackGold * 0.5));
    s.gold = Math.round(s.gold * 0.5);
    const loyaltyBonus = this.getRelicLoyaltyBonus();
    s.factions = config.factions.map(function(f){
      return { id: f.id, name: f.name, desc: f.desc, seats: 6, mood: clamp(50 + loyaltyBonus, 0, 100), bribed: false, leader: f.leader, demands: f.demands, currentDemand: pickRandom(f.demands) };
    });
    s.playerFaction = { name: config.playerFaction.name, leader: config.playerFaction.leader, demands: config.playerFaction.demands, currentDemand: pickRandom(config.playerFaction.demands) };
    s.decrees = config.decrees.map(function(d){ return Object.assign({}, d, { passed: false }); });
    s.eraPopup = true;
    this.log('Новая Эпоха началась! Ты правишь уже ' + s.era + ' эпох.', 'good');
    this.saveGame();
    this.render();
  },

  closeEraPopup: function(){
    this.state.eraPopup = false;
    this.saveGame();
    this.render();
  },

  doSpeech: function(){
    const s = this.state;
    if(s.influence < 2){ this.toast('Нужно 2 влияния'); this.soundError(); return; }
    const before = this.snapshotResources();
    s.influence -= 2;
    s.support = clamp(s.support + 10, 0, 100);
    const changes = this.diffResources(before);
    if(changes.length) this.setPendingFlash(changes);
    this.log('Ты произнёс речь. Народ +10.', 'good');
    this.toast('Речь произнесена: народ +10');
    this.saveGame();
    this.render();
  },

  doSecretDeal: function(){
    const s = this.state;
    if(s.influence < 1){ this.toast('Нужно 1 влияние'); this.soundError(); return; }
    const before = this.snapshotResources();
    s.influence -= 1; s.blackGold += 15;
    const changes = this.diffResources(before);
    if(changes.length) this.setPendingFlash(changes);
    this.log('Тайная сделка пополнила чёрную казну на +15.', 'normal');
    this.toast('Чёрная казна +15');
    this.saveGame();
    this.render();
  },

  doRumors: function(factionId){
    const s = this.state;
    if(s.influence < 2){ this.toast('Нужно 2 влияния'); this.soundError(); return; }
    const f = s.factions.find(function(x){ return x.id === factionId; });
    if(!f) return;
    const before = this.snapshotResources();
    s.influence -= 2; f.mood = clamp(f.mood - 15, 0, 100);
    const changes = this.diffResources(before);
    if(changes.length) this.setPendingFlash(changes);
    this.log('Слухи против «' + f.name + '»: их влияние ослабло.', 'normal');
    this.toast('Слухи против «' + f.name + '»: −15 к настроению');
    this.saveGame();
    this.render();
  },

  doPersuade: function(factionId){
    const s = this.state;
    if(s.gold < 40){ this.toast('Нужно 40 золота'); this.soundError(); return; }
    const f = s.factions.find(function(x){ return x.id === factionId; });
    if(!f) return;
    const before = this.snapshotResources();
    s.gold -= 40; f.mood = clamp(f.mood + 20, 0, 100);
    const changes = this.diffResources(before);
    if(changes.length) this.setPendingFlash(changes);
    this.log('Ты уговорил «' + f.name + '». Их настроение выросло.', 'good');
    this.toast('«' + f.name + '»: +20 к настроению');
    this.saveGame();
    this.render();
  },

  openFactionModal: function(factionId){
    this.state.modalFaction = factionId;
    if(this.state.onboarding && !this.state.onboarding.dismissed && this.state.onboarding.step === 0){
      this.advanceOnboarding(0);
    }
    this.soundClick();
    this.render();
  },

  closeFactionModal: function(){
    this.state.modalFaction = null;
    this.soundClick();
    this.render();
  },

  openNickEditor: function(){
    this.state.nickEditorOpen = true;
    this.soundClick();
    this.render();
  },

  closeNickEditor: function(){
    this.state.nickEditorOpen = false;
    this.soundClick();
    this.render();
  },

  saveNick: function(){
    const input = document.getElementById('nickInput');
    if(input){
      const val = input.value.trim() || 'Правитель';
      this.state.playerNick = val.substring(0, 20);
    }
    this.state.nickEditorOpen = false;
    this.saveGame();
    this.toast('Ник сохранён: ' + this.state.playerNick);
    this.render();
  },

  getMoodText: function(mood){
    if(mood >= 75) return 'Очень доволен';
    if(mood >= 50) return 'Доволен';
    if(mood >= 25) return 'Недоволен';
    return 'Злится';
  },

  buildModalHTML: function(factionId){
    const s = this.state;
    let view;
    if(factionId === 'player'){
      view = { name: s.playerFaction.name, seats: s.playerSeats, mood: 100, leader: s.playerFaction.leader, currentDemand: s.playerFaction.currentDemand, isPlayer: true };
    } else {
      const f = s.factions.find(function(x){ return x.id === factionId; });
      if(!f) return '';
      view = { name: f.name, seats: f.seats, mood: f.mood, leader: f.leader, currentDemand: f.currentDemand, isPlayer: false };
    }
    const moodColor = view.mood < 25 ? '#e07856' : view.mood < 50 ? '#e6a23c' : view.mood < 75 ? '#f0d878' : '#6bcf7f';
    const moodText = view.isPlayer ? 'Всегда ЗА' : this.getMoodText(view.mood);
    let modalIconClass, modalIconColor;
    if(view.isPlayer){ modalIconClass = 'fa-crown'; modalIconColor = '#f0c860'; }
    else { modalIconClass = this.getFactionIcon(factionId); modalIconColor = this.getFactionColor(factionId); }
    let html = '<div class="modal-overlay" id="faction-modal" onclick="if(event.target===this)Game.closeFactionModal()">' +
      '<div class="modal-box">' +
        '<button class="modal-close-btn" onclick="Game.closeFactionModal()" aria-label="Закрыть"><i class="fa-solid fa-xmark"></i></button>' +
        '<div class="modal-header">' +
          '<div class="modal-icon" style="color:' + modalIconColor + '"><i class="fa-solid ' + modalIconClass + '"></i></div>' +
          '<div class="modal-title">' + view.name + '</div>' +
        '</div>' +
        '<div class="modal-resources">' +
          '<span><i class="fa-solid fa-coins" style="color:#f0c860"></i>' + s.gold + '</span>' +
          '<span><i class="fa-solid fa-crown" style="color:#e0505a"></i>' + s.influence + '</span>' +
          '<span><i class="fa-solid fa-heart" style="color:#6bcf7f"></i>' + s.support + '%</span>' +
          '<span><i class="fa-solid fa-skull" style="color:#c0c0c0"></i>' + s.blackGold + '</span>' +
        '</div>';
    if(view.leader){
      html += '<div class="modal-leader">' +
        '<div class="ml-name">' + view.leader.name + '</div>' +
        '<div class="ml-title">' + view.leader.title + '</div>' +
        '<div class="ml-desc">' + view.leader.desc + '</div>' +
      '</div>';
    }
    html += '<div class="modal-stats">' +
      '<div class="ms-row"><span>Мест в совете</span><b>' + view.seats + '</b></div>' +
      '<div class="ms-row"><span>Лояльность</span><b style="color:' + moodColor + '">' + view.mood + '/100 · ' + moodText + '</b></div>' +
      '<div class="ms-bar"><div class="ms-fill" style="width:' + view.mood + '%;background:' + moodColor + '"></div></div>' +
    '</div>';
    if(view.currentDemand){
      const d = view.currentDemand;
      let rewardText;
      if(view.isPlayer){ rewardText = 'Народ +' + d.supportBoost; }
      else { rewardText = 'Лояльность +' + d.loyalty; }
      html += '<div class="modal-demand">' +
        '<div class="md-title">Текущее требование</div>' +
        '<div class="md-text">' + d.text + '</div>' +
        '<div class="md-reward">Награда: ' + rewardText + '</div>' +
      '</div>';
    }
    html += '<div class="modal-buttons">';
    if(view.isPlayer){
      html += '<button class="modal-btn praise" onclick="Game.praiseFaction()" ' + (s.influence < 1 ? 'disabled' : '') + '>' +
        '<i class="fa-solid fa-thumbs-up"></i> Похвалить за верность (1 <i class="fa-solid fa-crown"></i>)' +
      '</button>';
    } else {
      const canBribe = s.gold >= 30 || s.blackGold >= 15;
      html += '<button class="modal-btn" onclick="Game.bribeFactionModal(\'' + factionId + '\')" ' + (canBribe ? '' : 'disabled') + '>' +
        '<i class="fa-solid fa-coins"></i> Подкупить (30 <i class="fa-solid fa-coins"></i> / 15 <i class="fa-solid fa-skull"></i>)' +
      '</button>';
    }
    html += '<button class="modal-btn danger" onclick="Game.blackmailFaction(\'' + factionId + '\')" ' + (s.influence < 2 ? 'disabled' : '') + '>' +
      '<i class="fa-solid fa-hand-fist"></i> Надавить (2 <i class="fa-solid fa-crown"></i>)' +
    '</button>';
    if(view.currentDemand){
      const d = view.currentDemand;
      let canFulfill = true;
      if(d.reqType === 'gold' && s.gold < d.reqValue) canFulfill = false;
      if(d.reqType === 'blackGold' && s.blackGold < d.reqValue) canFulfill = false;
      if(d.reqType === 'influence' && s.influence < d.reqValue) canFulfill = false;
      html += '<button class="modal-btn success" onclick="Game.fulfillDemand(\'' + factionId + '\')" ' + (canFulfill ? '' : 'disabled') + '>' +
        '<i class="fa-solid fa-check"></i> Выполнить требование' +
      '</button>';
    }
    html += '</div></div></div>';
    return html;
  },

  renderModal: function(){
    const old = document.getElementById('faction-modal');
    if(old) old.remove();
    const s = this.state;
    if(!s || !s.modalFaction) return;
    if(s.gameOver || s.pendingVote || s.pendingResult || s.pendingEvent || s.pendingRaid || s.electionResult) return;
    if(s.currentTab !== 'council') return;
    const html = this.buildModalHTML(s.modalFaction);
    if(html) document.body.insertAdjacentHTML('beforeend', html);
  },

  bribeFactionModal: function(factionId){
    const s = this.state;
    const f = s.factions.find(function(x){ return x.id === factionId; });
    if(!f) return;
    const before = this.snapshotResources();
    let usedIcon;
    if(s.blackGold >= 15){ s.blackGold -= 15; usedIcon = 'чёрной казны'; }
    else if(s.gold >= 30){ s.gold -= 30; usedIcon = 'золота'; }
    else { this.toast('Не хватает ресурсов'); this.soundError(); return; }
    f.mood = clamp(f.mood + 25, 0, 100);
    const changes = this.diffResources(before);
    if(changes.length) this.setPendingFlash(changes);
    this.log('Подкуп «' + f.name + '»: лояльность +25.', 'normal');
    this.toast('«' + f.name + '» +25 к лояльности (' + usedIcon + ')');
    this.saveGame();
    this.render();
  },

  praiseFaction: function(){
    const s = this.state;
    if(s.influence < 1){ this.toast('Нужно 1 влияние'); this.soundError(); return; }
    const before = this.snapshotResources();
    s.influence -= 1;
    s.support = clamp(s.support + 3, 0, 100);
    const changes = this.diffResources(before);
    if(changes.length) this.setPendingFlash(changes);
    this.log('Ты похвалил своих сторонников. Народ +3.', 'good');
    this.toast('Народ +3');
    this.saveGame();
    this.render();
  },

  blackmailFaction: function(factionId){
    const s = this.state;
    if(s.influence < 2){ this.toast('Нужно 2 влияния'); this.soundError(); return; }
    const before = this.snapshotResources();
    if(factionId === 'player'){
      s.influence -= 2;
      s.support = clamp(s.support + 3, 0, 100);
      let sideEffect = '';
      if(Math.random() < 0.4 && s.factions.length > 0){
        const other = s.factions[Math.floor(Math.random() * s.factions.length)];
        other.mood = clamp(other.mood - 5, 0, 100);
        sideEffect = ' «' + other.name + '» −5';
      }
      const changes = this.diffResources(before);
      if(changes.length) this.setPendingFlash(changes);
      this.log('Ты призвал сторонников к порядку. Народ +3.' + sideEffect, 'normal');
      this.toast('Народ +3' + sideEffect);
      this.saveGame();
      this.render();
      return;
    }
    const f = s.factions.find(function(x){ return x.id === factionId; });
    if(!f) return;
    s.influence -= 2;
    f.mood = clamp(f.mood + 30, 0, 100);
    let sideEffect = '';
    const roll = Math.random();
    if(roll < 0.3){
      s.support = clamp(s.support - 5, 0, 100);
      sideEffect = ' Народ −5 (слухи о жестокости)';
    } else if(roll < 0.6){
      const others = s.factions.filter(function(x){ return x.id !== factionId; });
      if(others.length > 0){
        const other = others[Math.floor(Math.random() * others.length)];
        other.mood = clamp(other.mood - 5, 0, 100);
        sideEffect = ' «' + other.name + '» −5 (недовольны)';
      }
    }
    const changes = this.diffResources(before);
    if(changes.length) this.setPendingFlash(changes);
    this.log('Ты надавил на «' + f.name + '». Лояльность +30.' + sideEffect, 'normal');
    this.toast('«' + f.name + '» +30' + sideEffect);
    this.saveGame();
    this.render();
  },

  fulfillDemand: function(factionId){
    const s = this.state;
    let ref, demandsPool, factionName;
    if(factionId === 'player'){
      ref = s.playerFaction; demandsPool = ref.demands; factionName = ref.name;
    } else {
      ref = s.factions.find(function(x){ return x.id === factionId; });
      if(!ref) return;
      demandsPool = ref.demands; factionName = ref.name;
    }
    const demand = ref.currentDemand;
    if(!demand) return;
    let canFulfill = true;
    if(demand.reqType === 'gold' && s.gold < demand.reqValue) canFulfill = false;
    if(demand.reqType === 'blackGold' && s.blackGold < demand.reqValue) canFulfill = false;
    if(demand.reqType === 'influence' && s.influence < demand.reqValue) canFulfill = false;
    if(!canFulfill){ this.toast('Не хватает ресурсов'); this.soundError(); return; }
    const before = this.snapshotResources();
    if(demand.reqType === 'gold') s.gold -= demand.reqValue;
    else if(demand.reqType === 'blackGold') s.blackGold -= demand.reqValue;
    else if(demand.reqType === 'influence') s.influence -= demand.reqValue;
    if(factionId !== 'player' && demand.loyalty) ref.mood = clamp(ref.mood + demand.loyalty, 0, 100);
    if(demand.supportBoost) s.support = clamp(s.support + demand.supportBoost, 0, 100);
    const newDemands = demandsPool.filter(function(d){ return d.text !== demand.text; });
    ref.currentDemand = pickRandom(newDemands.length > 0 ? newDemands : demandsPool);
    const changes = this.diffResources(before);
    if(changes.length) this.setPendingFlash(changes);
    let msg = 'Ты выполнил требование «' + factionName + '».';
    if(factionId !== 'player' && demand.loyalty) msg += ' Лояльность +' + demand.loyalty + '.';
    if(demand.supportBoost) msg += ' Народ +' + demand.supportBoost + '.';
    this.log(msg, 'good');
    this.toast('Требование выполнено!');
    this.saveGame();
    this.render();
  },

  getExpeditionStage: function(){
    const s = this.state;
    const config = SIDES[s.side];
    const stages = config.expeditionStages;
    const idx = s.expeditionStage;
    if(idx < stages.length){
      return { name: stages[idx].name, power: stages[idx].power, isEndless: false, stageIndex: idx };
    }
    const extra = idx - stages.length;
    const basePower = stages[stages.length - 1].power;
    const power = Math.round(basePower * (1 + extra * 0.35));
    const names = ['Бескрайние земли', 'Запределье', 'Тёмные топи', 'Логово Древних', 'Пустота'];
    const name = names[extra % names.length] + ' ' + (Math.floor(extra / names.length) + 1);
    return { name: name, power: power, isEndless: true, stageIndex: idx };
  },

  getExpeditionPower: function(){
    const s = this.state;
    const config = SIDES[s.side];
    const exp = s.expedition;
    let power = 25;
    power += exp.barracks * 15;
    power += exp.forge * 5;
    const guardFaction = s.factions.find(function(f){ return f.id === config.guardFactionId; });
    if(guardFaction && guardFaction.mood > 60){ power = Math.round(power * 1.2); }
    power = Math.round(power * this.eraBonus());
    power = Math.round(power * (1 + this.getRelicPowerBonus()));
    return power;
  },

  getExpeditionRewardMultiplier: function(){
    const s = this.state;
    const config = SIDES[s.side];
    const exp = s.expedition;
    let mult = 1 + exp.caravan * 0.15;
    const merchantFaction = s.factions.find(function(f){ return f.id === config.merchantFactionId; });
    if(merchantFaction && merchantFaction.mood > 60){ mult *= 1.2; }
    const worldWarBonus = this.getWorldWarBonus();
    if(worldWarBonus){ mult *= 1.15; }
    return mult;
  },

  getWorldWarBonus: function(){
    if(!this.world || !this.world.bots || !this.state) return false;
    const totals = this.getWorldWarTotals();
    if(!this.state || !this.state.side) return false;
    if(this.state.side === 'alliance' && totals.alliance > totals.horde) return true;
    if(this.state.side === 'horde' && totals.horde > totals.alliance) return true;
    return false;
  },

  getWorldWarTotals: function(){
    const totals = { alliance: 0, horde: 0 };
    if(this.world && this.world.bots){
      this.world.bots.forEach(function(b){ totals[b.side] += b.stage + (b.era - 1) * 5; });
    }
    if(this.state){
      totals[this.state.side] += this.state.expeditionStage + (this.state.era - 1) * 5;
    }
    return totals;
  },

  upgradeBarracks: function(){
    const s = this.state;
    const cost = 40 + s.expedition.barracks * 30;
    if(s.gold < cost){ this.toast('Нужно ' + cost + ' золота'); this.soundError(); return; }
    const before = this.snapshotResources();
    s.gold -= cost;
    s.expedition.barracks++;
    const changes = this.diffResources(before);
    if(changes.length) this.setPendingFlash(changes);
    this.log('Казарма улучшена до уровня ' + s.expedition.barracks + '.', 'good');
    this.toast('Казарма +1 (сила отряда растёт)');
    this.saveGame();
    this.render();
  },

  upgradeCaravan: function(){
    const s = this.state;
    const cost = 40 + s.expedition.caravan * 30;
    if(s.gold < cost){ this.toast('Нужно ' + cost + ' золота'); this.soundError(); return; }
    const before = this.snapshotResources();
    s.gold -= cost;
    s.expedition.caravan++;
    const changes = this.diffResources(before);
    if(changes.length) this.setPendingFlash(changes);
    this.log('Торговый обоз улучшен до уровня ' + s.expedition.caravan + '.', 'good');
    this.toast('Обоз +1 (добыча золота растёт)');
    this.saveGame();
    this.render();
  },

  upgradeForge: function(){
    const s = this.state;
    const exp = s.expedition;
    if(exp.forge >= 20){ this.toast('Кузница уже максимального уровня'); this.soundError(); return; }
    const cost = 30 + exp.forge * 20;
    if(s.gold < cost){ this.toast('Нужно ' + cost + ' золота'); this.soundError(); return; }
    const before = this.snapshotResources();
    s.gold -= cost;
    const chance = Math.max(0.3, 1 - exp.forge * 0.03);
    const success = Math.random() < chance;
    if(success){
      exp.forge++;
      this.log('Заточка знамени успешна! Уровень ' + exp.forge + '.', 'good');
      this.toast('Заточка успешна! Уровень +' + exp.forge);
    } else {
      if(exp.forge > 0 && Math.random() < 0.5){
        exp.forge--;
        this.log('Заточка не удалась, уровень упал до ' + exp.forge + '.', 'bad');
        this.toast('Заточка провалилась, откат до ' + exp.forge);
      } else {
        this.log('Заточка не удалась.', 'bad');
        this.toast('Заточка провалилась');
      }
    }
    const changes = this.diffResources(before);
    if(changes.length) this.setPendingFlash(changes);
    this.saveGame();
    this.render();
  },

  sendRaid: function(){
    const s = this.state;
    if(s.pendingRaid) return;
    if(s.influence < 1 && s.gold < 20){ this.toast('Нужно 1 влияние или 20 золота'); this.soundError(); return; }
    const before = this.snapshotResources();
    if(s.influence >= 1){ s.influence -= 1; }
    else { s.gold -= 20; }
    const stage = this.getExpeditionStage();
    const myPower = this.getExpeditionPower();
    const enemyPower = stage.power;
    const ratio = myPower / enemyPower;
    const winChance = clamp(0.15 + ratio * 0.4, 0.1, 0.95);
    const roll = Math.random();
    const won = roll < winChance;
    let goldGained = 0, blackGoldGained = 0, relicsGained = 0;
    if(won){
      const baseGold = Math.round(30 + enemyPower * 0.4);
      goldGained = Math.round(baseGold * this.getExpeditionRewardMultiplier());
      blackGoldGained = Math.round(5 + enemyPower * 0.1);
      if(Math.random() < 0.25){ relicsGained = 1; s.expedition.relics++; }
      s.expeditionStage++;
      s.gold += goldGained;
      s.blackGold += blackGoldGained;
    }
    s.pendingRaid = { stage: stage, myPower: myPower, enemyPower: enemyPower, winChance: winChance, won: won, goldGained: goldGained, blackGoldGained: blackGoldGained, relicsGained: relicsGained };
    const changes = this.diffResources(before);
    if(changes.length) this.setPendingFlash(changes);
    this.log(won ? 'Поход в «' + stage.name + '» успешен! Золото +' + goldGained + '.' : 'Поход в «' + stage.name + '» провален.', won ? 'good' : 'bad');
    this.saveGame();
    this.render();
  },

  closeRaidReport: function(){
    this.state.pendingRaid = null;
    this.saveGame();
    this.render();
  },

  openWorldLeaderboard: function(){
    this.state.worldLeaderboardOpen = true;
    this.soundClick();
    this.render();
  },

  closeWorldLeaderboard: function(){
    this.state.worldLeaderboardOpen = false;
    this.soundClick();
    this.render();
  },

  isShieldActive: function(){
    return this.state && this.state.shieldUntil && Date.now() < this.state.shieldUntil;
  },

  getShieldRemaining: function(){
    if(!this.state || !this.state.shieldUntil) return 0;
    return Math.max(0, Math.round((this.state.shieldUntil - Date.now()) / 1000));
  },

  buyShield: function(paymentType){
    const s = this.state;
    if(this.isShieldActive()){ this.toast('Щит мира уже активен'); return; }
    const before = this.snapshotResources();
    if(paymentType === 'gold'){
      if(s.gold < 40){ this.toast('Нужно 40 золота'); this.soundError(); return; }
      s.gold -= 40;
    } else {
      if(s.blackGold < 15){ this.toast('Нужно 15 чёрной казны'); this.soundError(); return; }
      s.blackGold -= 15;
    }
    s.shieldUntil = Date.now() + 5 * 60 * 1000;
    const changes = this.diffResources(before);
    if(changes.length) this.setPendingFlash(changes);
    this.log('Щит мира активирован на 5 минут.', 'good');
    this.toast('Щит мира активен 5 минут');
    this.saveGame();
    this.render();
  },

  getAllParticipants: function(){
    const list = [];
    const s = this.state;
    list.push({
      name: s.playerNick || 'Правитель',
      side: s.side,
      era: s.era,
      stage: s.expeditionStage,
      power: this.getExpeditionPower(),
      isPlayer: true
    });
    if(this.world && this.world.bots){
      this.world.bots.forEach(function(b){
        list.push({
          id: b.id,
          name: b.name,
          side: b.side,
          era: b.era,
          stage: b.stage,
          power: b.power,
          isPlayer: false
        });
      });
    }
    return list;
  },

  getTopParticipants: function(limit){
    const list = this.getAllParticipants();
    list.sort(function(a, b){
      const scoreA = a.era * 100 + a.stage * 10 + Math.floor(a.power / 10);
      const scoreB = b.era * 100 + b.stage * 10 + Math.floor(b.power / 10);
      return scoreB - scoreA;
    });
    return list.slice(0, limit || 15);
  },

  challengeBot: function(botId){
    const s = this.state;
    if(s.pendingDuel){ this.toast('Дуэль уже идёт'); return; }
    if(s.influence < 1){ this.toast('Нужно 1 влияние'); this.soundError(); return; }
    const bot = this.world.bots.find(function(b){ return b.id === botId; });
    if(!bot){ this.toast('Бот не найден'); this.soundError(); return; }
    const before = this.snapshotResources();
    s.influence -= 1;
    const myPower = this.getExpeditionPower();
    const botPower = bot.power;
    const roll = Math.random();
    const winChance = clamp(0.5 + (myPower - botPower) / Math.max(50, botPower * 2), 0.05, 0.95);
    const won = roll < winChance;
    let goldGained = 0, relicGained = 0, goldLost = 0;
    if(won){
      goldGained = randInt(30, 80);
      s.gold += goldGained;
      if(Math.random() < 0.2){
        relicGained = 1;
        s.expedition.relics++;
      }
      bot.grudges = bot.grudges || [];
      bot.grudges.push({ time: Date.now(), atkPower: myPower });
      s.grudges = s.grudges || [];
      s.grudges.push({ botId: bot.id, botName: bot.name, time: Date.now() });
      this.scheduleBotRevenge(bot);
      this.addNews(s.side, s.playerNick + ' победил ' + bot.name + ' в дуэли!');
    } else {
      goldLost = Math.max(1, Math.round(s.gold * 0.1));
      s.gold = Math.max(0, s.gold - goldLost);
      this.addNews(bot.side, bot.name + ' отразил вызов ' + s.playerNick + '.');
    }
    s.pendingDuel = {
      bot: bot,
      myPower: myPower,
      botPower: botPower,
      winChance: winChance,
      won: won,
      goldGained: goldGained,
      goldLost: goldLost,
      relicGained: relicGained
    };
    const changes = this.diffResources(before);
    if(changes.length) this.setPendingFlash(changes);
    this.log(won ? 'Ты победил ' + bot.name + ' в дуэли! Золото +' + goldGained + '.' : bot.name + ' отразил твой вызов. Золото −' + goldLost + '.', won ? 'good' : 'bad');
    this.saveGame();
    this.render();
  },

  closeDuelReport: function(){
    this.state.pendingDuel = null;
    this.saveGame();
    this.render();
  },

  scheduleBotRevenge: function(bot){
    if(this.revengeTimers[bot.id]) clearTimeout(this.revengeTimers[bot.id]);
    const delay = randInt(60000, 90000);
    this.revengeTimers[bot.id] = setTimeout(() => this.executeBotRevenge(bot.id), delay);
  },

  executeBotRevenge: function(botId){
    if(!this.state || !this.state.side) return;
    if(!this.world || !this.world.bots) return;
    const bot = this.world.bots.find(function(b){ return b.id === botId; });
    if(!bot) return;
    if(this.isShieldActive()){
      this.log('Щит мира защитил тебя от мести ' + bot.name + '.', 'good');
      return;
    }
    const myPower = this.getExpeditionPower();
    const botPower = bot.power;
    if(botPower > myPower){
      const stolen = Math.min(this.state.gold, randInt(20, 60));
      this.state.gold -= stolen;
      this.addNews(bot.side, bot.name + ' отомстил ' + this.state.playerNick + '!');
      this.log(bot.name + ' отомстил и забрал ' + stolen + ' золота.', 'bad');
      this.toast(bot.name + ' отомстил! −' + stolen + ' золота');
    } else {
      this.state.influence += 1;
      this.addNews(this.state.side, this.state.playerNick + ' отбил нападение ' + bot.name + '!');
      this.log('Ты отбил нападение ' + bot.name + '. Влияние +1.', 'good');
      this.toast('Отбил нападение ' + bot.name + '! Влияние +1');
    }
    this.saveGame();
    if(this.state.worldLeaderboardOpen) this.render();
    else if(this.state.currentTab === 'events') this.render();
  },

  openRelicAltar: function(relicId){
    const s = this.state;
    if(s.expedition.relics < 1){ this.toast('Нужна 1 реликвия'); this.soundError(); return; }
    const chosen = RELICS.find(function(r){ return r.id === relicId; });
    if(!chosen){ this.toast('Артефакт не найден'); return; }
    s.relicCollection = s.relicCollection || {};
    if(s.relicCollection[chosen.id] && s.relicCollection[chosen.id] > 0){
      this.toast('Этот артефакт уже в коллекции');
      return;
    }
    s.expedition.relics -= 1;
    s.relicCollection[chosen.id] = 1;
    this.log('Ты получил артефакт: ' + chosen.name + '!', 'good');
    this.toast('Получен артефакт: ' + chosen.name + '!');
    this.soundSuccess();
    this.saveGame();
    this.render();
  },

  toast: function(msg){
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function(){ el.remove(); }, 2600);
  },

  /* ============================================================
     РЕНДЕР
     ============================================================ */
  render: function(){
    this._renderInner();
    if(this._pendingFlashes && this._pendingFlashes.length){
      const changes = this._pendingFlashes;
      this._pendingFlashes = null;
      setTimeout(() => this.applyFlashes(changes), 40);
    }
  },

  _renderInner: function(){
    const oldModal = document.getElementById('faction-modal');
    if(oldModal) oldModal.remove();
    const oldEra = document.getElementById('era-popup');
    if(oldEra) oldEra.remove();
    const oldNick = document.getElementById('nick-modal');
    if(oldNick) oldNick.remove();
    const oldLb = document.getElementById('leaderboard-modal');
    if(oldLb) oldLb.remove();

    const app = document.getElementById('app');
    const s = this.state;

    if(!s) return this.renderSideSelect(app);
    if(s.nickEditorOpen) return this.renderNickEditor(app);
    if(s.worldLeaderboardOpen) return this.renderWorldLeaderboard(app);
    if(s.eraPopup) return this.renderEraPopup(app);
    if(s.gameOver) return this.renderEnd(app);
    if(s.pendingEvent) return this.renderEventScreen(app);
    if(s.pendingVote) return this.renderVoteScreen(app);
    if(s.pendingResult) return this.renderResultScreen(app);
    if(s.pendingRaid) return this.renderRaidReport(app);
    if(s.pendingDuel) return this.renderDuelReport(app);
    if(s.electionResult) return this.renderElectionScreen(app);
    this.renderMain(app);
    this.renderModal();
  },

  renderSideSelect: function(app){
    const save = this.loadGame();
    const showContinue = save && !save.gameOver;
    const sideName = save && showContinue ? SIDES[save.side].name : '';
    const eraText = save && showContinue ? save.era : 1;
    const turnText = save && showContinue ? save.turn : 1;
    app.innerHTML =
      '<div class="side-select">' +
        '<h1 class="side-title">Власть и Кровь</h1>' +
        '<p class="side-subtitle">Выбери сторону конфликта</p>' +
        (showContinue
          ? '<div class="continue-card" onclick="Game.continueGame()">' +
              '<div class="cc-title"><i class="fa-solid fa-clock-rotate-left"></i> Продолжить игру</div>' +
              '<div class="cc-info">' + sideName + ' · Эпоха <b>' + eraText + '</b> · Ход <b>' + turnText + '</b></div>' +
            '</div>'
          : '') +
        '<div class="side-cards">' +
          '<div class="side-card alliance" onclick="Game.newGame(\'alliance\')">' +
            '<div class="side-icon"><i class="fa-solid fa-shield-halved"></i></div>' +
            '<h2>Альянс</h2>' +
            '<p>Королевский Совет Штормграда</p>' +
            '<div class="side-hint">Порядок · Свет · Торговля</div>' +
          '</div>' +
          '<div class="side-card horde" onclick="Game.newGame(\'horde\')">' +
            '<div class="side-icon"><i class="fa-solid fa-fire"></i></div>' +
            '<h2>Орда</h2>' +
            '<p>Совет Вождей Оргриммара</p>' +
            '<div class="side-hint">Сила · Честь · Кровь</div>' +
          '</div>' +
        '</div>' +
      '</div>';
  },

  renderNickEditor: function(app){
    const s = this.state;
    const allOpen = s.openAllTabs || (s.tabsUnlocked && s.tabsUnlocked.intrigues && s.tabsUnlocked.expeditions && s.tabsUnlocked.events);
    app.innerHTML =
      '<div class="screen animate-in">' +
        '<div class="content">' +
          '<div class="section-title">Твой никнейм</div>' +
          '<p style="font-size:12px;color:var(--text-dim);text-align:center;margin-bottom:12px">Как тебя будут звать другие правители?</p>' +
          '<input id="nickInput" class="input-field" type="text" maxlength="20" value="' + (s.playerNick || 'Правитель') + '" autocomplete="off">' +
          '<button class="cta" onclick="Game.saveNick()"><i class="fa-solid fa-check"></i> Сохранить</button>' +
          '<button class="cta secondary" onclick="Game.closeNickEditor()" style="margin-top:6px">Отмена</button>' +
          (!allOpen ? '<button class="cta secondary" onclick="Game.openAllTabs()" style="margin-top:12px"><i class="fa-solid fa-unlock"></i> Открыть все вкладки</button>' : '') +
        '</div>' +
      '</div>';
  },

  renderWorldLeaderboard: function(app){
    const s = this.state;
    const totals = this.getWorldWarTotals();
    const total = Math.max(1, totals.alliance + totals.horde);
    const alliancePct = Math.round(totals.alliance / total * 100);
    const hordePct = 100 - alliancePct;
    const top = this.getTopParticipants(15);
    const shieldActive = this.isShieldActive();
    const shieldSeconds = this.getShieldRemaining();

    let html = '<div class="screen animate-in">' +
      '<div class="content">' +
        '<div class="section-title">Мировой рейтинг</div>';

    html += '<div class="world-war">' +
      '<div class="ww-title"><i class="fa-solid fa-globe"></i> Глобальная война</div>' +
      '<div class="ww-bar">' +
        '<div class="ww-alliance" style="width:' + alliancePct + '%">' + alliancePct + '%</div>' +
        '<div class="ww-horde" style="width:' + hordePct + '%">' + hordePct + '%</div>' +
      '</div>' +
      '<div class="ww-scores">' +
        '<span>Альянс: <b>' + totals.alliance + '</b></span>' +
        '<span>Орда: <b>' + totals.horde + '</b></span>' +
      '</div>' +
      '<div class="ww-bonus">' + (this.getWorldWarBonus() ? '<i class="fa-solid fa-arrow-trend-up"></i> Твоя сторона лидирует: +15% золота в походах' : 'Твоя сторона отстаёт') + '</div>' +
    '</div>';

    if(shieldActive){
      const mm = Math.floor(shieldSeconds / 60);
      const ss = shieldSeconds % 60;
      html += '<div class="shield-banner">' +
        '<span><i class="fa-solid fa-shield-halved"></i> Щит мира</span>' +
        '<span class="sb-time">' + mm + ':' + (ss < 10 ? '0' : '') + ss + '</span>' +
      '</div>';
    } else {
      html += '<div class="upgrade-row">' +
        '<div class="ur-info">' +
          '<div class="ur-title"><i class="fa-solid fa-shield-halved"></i> Щит мира</div>' +
          '<div class="ur-desc">Защищает от мести ботов на 5 минут.</div>' +
        '</div>' +
        '<div style="display:flex;flex-direction:column;gap:4px">' +
          '<button class="ur-btn" onclick="Game.buyShield(\'gold\')" ' + (s.gold < 40 ? 'disabled' : '') + '>40 <i class="fa-solid fa-coins"></i></button>' +
          '<button class="ur-btn secondary" onclick="Game.buyShield(\'black\')" ' + (s.blackGold < 15 ? 'disabled' : '') + '>15 <i class="fa-solid fa-skull"></i></button>' +
        '</div>' +
      '</div>';
    }

    html += '<div class="section-title" style="margin-top:12px">Топ-15 правителей</div>';

    top.forEach(function(p, i){
      const rank = i + 1;
      const topClass = rank === 1 ? ' top-1' : rank === 2 ? ' top-2' : rank === 3 ? ' top-3' : '';
      const playerClass = p.isPlayer ? ' player' : '';
      const sideIcon = p.side === 'alliance' ? 'fa-shield-halved' : 'fa-fire';
      const sideColor = p.side === 'alliance' ? '#8ab8f0' : '#f0c850';

      html += '<div class="leaderboard-row' + topClass + playerClass + '">' +
        '<div class="lb-rank">' + rank + '</div>' +
        '<div class="lb-main">' +
          '<div class="lb-name"><i class="fa-solid ' + sideIcon + '" style="color:' + sideColor + '"></i> ' + p.name + '</div>' +
          '<div class="lb-meta">Эпоха <b>' + p.era + '</b> · Этап <b>' + p.stage + '</b> · Сила <b>' + p.power + '</b></div>' +
        '</div>' +
        '<div class="lb-actions">';

      if(!p.isPlayer){
        const canDuel = s.influence >= 1;
        html += '<button class="lb-btn duel" onclick="Game.challengeBot(\'' + p.id + '\')" ' + (canDuel ? '' : 'disabled') + ' title="Вызов"><i class="fa-solid fa-khanda"></i></button>';
      }

      html += '</div></div>';
    });

    html += '<button class="cta secondary" style="margin-top:10px" onclick="Game.closeWorldLeaderboard()"><i class="fa-solid fa-xmark"></i> Закрыть</button>' +
      '</div>' +
    '</div>';

    app.innerHTML = html;
  },

  renderEraPopup: function(app){
    const s = this.state;
    const bonusPercent = (s.era - 1) * 25;
    app.innerHTML =
      '<div class="era-popup" id="era-popup">' +
        '<div class="ep-box">' +
          '<div class="ep-icon"><i class="fa-solid fa-crown"></i></div>' +
          '<div class="ep-title">Новая Эпоха!</div>' +
          '<div class="ep-text">Ты распустил Совет и стал единоличным правителем. Время открывает новую страницу истории. Ты начинаешь <b>Эпоху ' + s.era + '</b>. Все указы снова доступны, а страна ждёт новых свершений.</div>' +
          '<div class="ep-bonus"><i class="fa-solid fa-arrow-trend-up"></i> Вечный бонус: +' + bonusPercent + '% к доходу и силе отрядов</div>' +
          '<button class="cta" onclick="Game.closeEraPopup()">Продолжить ▶</button>' +
        '</div>' +
      '</div>';
  },

  renderCompactHeader: function(){
    const s = this.state;
    const shieldActive = this.isShieldActive();
    const hasGrudges = s.grudges && s.grudges.length > 0;
    return '<div class="compact-header">' +
      '<div class="ch-left">' +
        '<button class="ch-nick-btn" onclick="Game.openNickEditor()">' +
          '<i class="fa-solid fa-user-pen"></i>' +
          '<span class="ch-nick-name">' + (s.playerNick || 'Правитель') + '</span>' +
        '</button>' +
        '<span class="ch-info" title="Эпоха"><i class="fa-solid fa-hourglass-half"></i><b>' + s.era + '</b></span>' +
        '<span class="ch-info" title="Этап похода"><i class="fa-solid fa-compass"></i><b>' + (s.expeditionStage + 1) + '</b></span>' +
      '</div>' +
      '<div class="ch-right">' +
        '<span class="ch-relics" title="Реликвии"><i class="fa-solid fa-gem"></i><b>' + s.expedition.relics + '</b></span>' +
        (shieldActive ? '<div class="ch-shield" title="Щит мира"><i class="fa-solid fa-shield-halved"></i></div>' : '') +
        '<button class="icon-btn" onclick="Game.toggleSound()" title="Звук ' + (s.soundEnabled ? 'вкл' : 'выкл') + '">' +
          '<i class="fa-solid ' + (s.soundEnabled ? 'fa-volume-high' : 'fa-volume-xmark') + '"></i>' +
        '</button>' +
        '<button class="icon-btn' + (hasGrudges ? ' has-alert' : '') + '" onclick="Game.openWorldLeaderboard()" title="Рейтинг">' +
          '<i class="fa-solid fa-trophy"></i>' +
        '</button>' +
      '</div>' +
    '</div>';
  },

  renderMain: function(app){
    app.innerHTML =
      '<div class="screen animate-in">' +
        this.renderCompactHeader() +
        this.renderWorldNews() +
        this.renderResourceBar() +
        this.renderSupportBar() +
        '<div class="content">' + this.renderTabContent() + '</div>' +
        '<div class="cta-area"><button class="cta" onclick="Game.endTurn()">Следующий ход ▶</button></div>' +
        this.renderTabBar() +
      '</div>';
  },

  renderWorldNews: function(){
    let newsHTML = '<span class="wn-msg" style="opacity:.5">Мировые новости пока пусты</span>';
    if(this.world && this.world.news && this.world.news.length){
      const item = this.world.news[this.currentNewsIndex % this.world.news.length];
      const tagClass = item.side === 'alliance' ? 'wn-tag-alliance' : 'wn-tag-horde';
      const tagName = item.side === 'alliance' ? 'Альянс' : 'Орда';
      newsHTML = '<span class="' + tagClass + '">[' + tagName + ']</span> <span class="wn-msg">' + item.msg + '</span>';
    }
    return '<div class="world-news"><div class="wn-item">' + newsHTML + '</div></div>';
  },

  renderResourceBar: function(){
    const s = this.state;
    return '<div class="res-bar">' +
      '<div class="res-item" data-res="gold"><span class="icon"><i class="fa-solid fa-coins"></i></span><span class="val">' + s.gold + '</span><span class="label">Казна</span></div>' +
      '<div class="res-item" data-res="influence"><span class="icon"><i class="fa-solid fa-crown"></i></span><span class="val">' + s.influence + '</span><span class="label">Влияние</span></div>' +
      '<div class="res-item" data-res="support"><span class="icon"><i class="fa-solid fa-heart"></i></span><span class="val">' + s.support + '%</span><span class="label">Народ</span></div>' +
      '<div class="res-item" data-res="blackGold"><span class="icon"><i class="fa-solid fa-skull"></i></span><span class="val">' + s.blackGold + '</span><span class="label">Чёрная казна</span></div>' +
    '</div>';
  },

  renderSupportBar: function(){
    const s = this.state;
    const color = s.support < 15 ? '#e07856' : s.support < 35 ? '#e6a23c' : s.support < 60 ? '#f0d878' : '#6bcf7f';
    return '<div class="support-bar"><div class="fill" style="width:' + s.support + '%;background:' + color + '"></div><div class="marker" style="left:15%"></div></div>';
  },

  renderTabContent: function(){
    const s = this.state;
    if(s.currentTab === 'council') return this.renderCouncil();
    if(s.currentTab === 'decrees') return this.renderDecrees();
    if(s.currentTab === 'intrigues') return this.renderIntrigues();
    if(s.currentTab === 'events') return this.renderEvents();
    if(s.currentTab === 'expeditions') return this.renderExpeditions();
    return '';
  },

  renderTabBar: function(){
    const s = this.state;
    const tabs = [
      { id: 'council', icon: 'fa-landmark', label: 'Совет' },
      { id: 'decrees', icon: 'fa-scroll', label: 'Указы' },
      { id: 'intrigues', icon: 'fa-masks-theater', label: 'Интриги' },
      { id: 'events', icon: 'fa-book-open', label: 'События' },
      { id: 'expeditions', icon: 'fa-compass', label: 'Походы' }
    ];
    const onboardingStep = this.getOnboardingStep();
    let html = '<div class="tab-bar">';
    tabs.forEach(function(t){
      const unlocked = Game.isTabUnlocked(t.id);
      const active = s.currentTab === t.id ? ' active' : '';
      const locked = !unlocked ? ' locked' : '';
      const hasDot = (s.newTabDot && s.newTabDot[t.id] && unlocked) ? ' has-dot' : '';
      const pulse = (onboardingStep === 1 && t.id === 'decrees') ? ' onboarding-pulse' : '';
      const iconClass = unlocked ? t.icon : 'fa-lock';
      html += '<button class="tab-btn' + active + locked + hasDot + pulse + '" onclick="Game.switchTab(\'' + t.id + '\')">' +
        '<i class="fa-solid ' + iconClass + ' icon"></i>' +
        '<span>' + t.label + '</span>' +
      '</button>';
    });
    html += '</div>';
    return html;
  },

  renderCouncil: function(){
    const s = this.state;
    const config = SIDES[s.side];
    const onboardingStep = this.getOnboardingStep();
    let html = '<div class="section-title">' + config.fullName + '</div>';
    const playerPulse = onboardingStep === 0 ? ' onboarding-pulse' : '';
    html += '<div class="faction-card' + playerPulse + '" onclick="Game.openFactionModal(\'player\')" style="border-left-color:#f0c860">' +
      '<div class="f-top">' +
        '<div class="f-name">' +
          '<div class="f-medallion" style="border-color:#f0c860; box-shadow:0 0 10px #f0c86055, inset 0 0 6px #f0c86033">' +
            '<i class="fa-solid fa-crown" style="color:#f0c860"></i>' +
          '</div>' +
          '<span class="f-title">' + config.playerSide + '</span>' +
          '<i class="fa-solid fa-chevron-right f-chevron"></i>' +
        '</div>' +
        '<div class="f-seats">' + s.playerSeats + ' мест</div>' +
      '</div>' +
      '<div class="f-desc">Твои верные сторонники. Всегда голосуют ЗА.</div>' +
    '</div>';
    s.factions.forEach(function(f){
      const moodColor = f.mood < 25 ? '#e07856' : f.mood < 50 ? '#e6a23c' : f.mood < 75 ? '#f0d878' : '#6bcf7f';
      const fIcon = Game.getFactionIcon(f.id);
      const fColor = Game.getFactionColor(f.id);
      html += '<div class="faction-card" onclick="Game.openFactionModal(\'' + f.id + '\')" style="border-left-color:' + fColor + '">' +
        '<div class="f-top">' +
          '<div class="f-name">' +
            '<div class="f-medallion" style="border-color:' + fColor + '; box-shadow:0 0 10px ' + fColor + '55, inset 0 0 6px ' + fColor + '33">' +
              '<i class="fa-solid ' + fIcon + '" style="color:' + fColor + '"></i>' +
            '</div>' +
            '<span class="f-title">' + f.name + '</span>' +
            '<i class="fa-solid fa-chevron-right f-chevron"></i>' +
          '</div>' +
          '<div class="f-seats">' + f.seats + ' мест</div>' +
        '</div>' +
        '<div class="f-desc">' + f.desc + '</div>' +
        '<div class="f-mood-row">' +
          '<div class="f-mood-bar">' +
            '<div class="f-mood-fill" style="width:' + f.mood + '%; background: linear-gradient(90deg, ' + moodColor + 'cc, ' + moodColor + '); box-shadow: 0 0 8px ' + moodColor + '80;"></div>' +
          '</div>' +
          '<div class="f-mood-val" style="color:' + moodColor + '">' + f.mood + '</div>' +
        '</div>' +
      '</div>';
    });
    return html;
  },

  renderDecrees: function(){
    const s = this.state;
    const onboardingStep = this.getOnboardingStep();
    let html = '<div class="section-title">Указы для голосования</div>';
    const available = s.decrees.filter(function(d){ return !d.passed; });
    const passed = s.decrees.filter(function(d){ return d.passed; });
    if(available.length === 0 && passed.length === 0){
      return '<div class="empty-state"><span class="es-icon"><i class="fa-solid fa-scroll"></i></span>Нет доступных указов</div>';
    }
    available.forEach(function(d, idx){
      const pred = Game.predictVotes(d);
      const solePower = d.isSolePower ? ' sole-power' : '';
      const pulse = (onboardingStep === 2 && idx === 0) ? ' onboarding-pulse' : '';
      html += '<div class="decree-card' + solePower + pulse + '">' +
        '<h3>' + d.name + '</h3>' +
        '<div class="decree-desc">' + d.desc + '</div>' +
        '<div class="decree-pred">Прогноз голосов: <b>ЗА ' + pred.yes + '</b> / <b class="no">ПРОТИВ ' + pred.no + '</b></div>' +
        '<button onclick="Game.openVote(\'' + d.id + '\')">Предложить указ</button>' +
      '</div>';
    });
    if(passed.length > 0){
      html += '<div class="section-title" style="margin-top:12px">Уже приняты</div>';
      passed.forEach(function(d){
        html += '<div class="decree-card passed"><h3>' + d.name + '</h3><div class="passed-label"><i class="fa-solid fa-check"></i> Принят</div></div>';
      });
    }
    return html;
  },

  renderIntrigues: function(){
    const s = this.state;
    let html = '<div class="section-title">Интриги и действия</div>';
    html += '<div class="intrigue-card"><h3>Произнести речь</h3><p>Поднять поддержку народа. Стоит 2 влияния.</p><button onclick="Game.doSpeech()" ' + (s.influence < 2 ? 'disabled' : '') + '>Произнести речь (2 <i class="fa-solid fa-crown"></i>)</button></div>';
    html += '<div class="intrigue-card"><h3>Тайная сделка</h3><p>Пополнить чёрную казну на 15. Стоит 1 влияние.</p><button onclick="Game.doSecretDeal()" ' + (s.influence < 1 ? 'disabled' : '') + '>Заключить сделку (1 <i class="fa-solid fa-crown"></i>)</button></div>';
    html += '<div class="intrigue-card"><h3>Пустить слухи</h3><p>Ослабить одну фракцию: её настроение упадёт на 15. Стоит 2 влияния.</p><div class="target-buttons">';
    s.factions.forEach(function(f){
      html += '<button onclick="Game.doRumors(\'' + f.id + '\')" ' + (s.influence < 2 ? 'disabled' : '') + '>Слухи: ' + f.name + '</button>';
    });
    html += '</div></div>';
    html += '<div class="intrigue-card"><h3>Уговорить фракцию</h3><p>Повысить настроение фракции на 20. Стоит 40 золота.</p><div class="target-buttons">';
    s.factions.forEach(function(f){
      html += '<button onclick="Game.doPersuade(\'' + f.id + '\')" ' + (s.gold < 40 ? 'disabled' : '') + '>Уговорить: ' + f.name + '</button>';
    });
    html += '</div></div>';
    return html;
  },

  renderEvents: function(){
    const s = this.state;
    if(!s.log || s.log.length === 0){
      return '<div class="empty-state"><span class="es-icon"><i class="fa-solid fa-book-open"></i></span>Летопись пуста</div>';
    }
    let html = '<div class="section-title">Летопись</div>';
    s.log.forEach(function(entry){
      const cls = entry.type === 'good' ? ' good' : entry.type === 'bad' ? ' bad' : '';
      html += '<div class="log-entry' + cls + '"><div class="log-turn">Ход ' + entry.turn + '</div><div class="log-msg">' + entry.msg + '</div></div>';
    });
    return html;
  },

  renderExpeditions: function(){
    const s = this.state;
    const config = SIDES[s.side];
    const stage = this.getExpeditionStage();
    const myPower = this.getExpeditionPower();
    const exp = s.expedition;
    const guardFaction = s.factions.find(function(f){ return f.id === config.guardFactionId; });
    const merchantFaction = s.factions.find(function(f){ return f.id === config.merchantFactionId; });
    const guardBonus = guardFaction && guardFaction.mood > 60;
    const merchantBonus = merchantFaction && merchantFaction.mood > 60;
    const barracksCost = 40 + exp.barracks * 30;
    const forgeCost = 30 + exp.forge * 20;
    const caravanCost = 40 + exp.caravan * 30;
    const forgeChance = Math.max(0.3, 1 - exp.forge * 0.03);
    const forgeChancePercent = Math.round(forgeChance * 100);
    let html = '<div class="section-title">Походы и рейды</div>';
    html += '<div class="expedition-stage">' +
      '<div class="es-name"><i class="fa-solid fa-compass" style="color:var(--accent-hi); margin-right:4px"></i>' + stage.name + '</div>' +
      '<div class="es-power">Сила врага: <b>' + stage.power + '</b></div>' +
    '</div>';
    html += '<div class="expedition-stat">' +
      '<span class="es-label">Сила отряда</span>' +
      '<span class="es-value">' + myPower + (guardBonus ? ' <span class="bonus">(+20%)</span>' : '') + '</span>' +
    '</div>';
    html += '<div class="expedition-stat">' +
      '<span class="es-label">Награда за поход</span>' +
      '<span class="es-value">×' + this.getExpeditionRewardMultiplier().toFixed(2) + (merchantBonus ? ' <span class="bonus">(+20%)</span>' : '') + '</span>' +
    '</div>';
    html += '<div class="section-title" style="margin-top:14px">Улучшения отряда</div>';
    html += '<div class="upgrade-row">' +
      '<div class="ur-info">' +
        '<div class="ur-title"><i class="fa-solid fa-shield-halved"></i> ' + (s.side === 'alliance' ? 'Казарма' : 'Лагерь воинов') + ' (ур. ' + exp.barracks + ')</div>' +
        '<div class="ur-desc">Увеличивает силу отряда на +15 за уровень.</div>' +
        (guardBonus ? '<div class="ur-bonus"><i class="fa-solid fa-check"></i> Бонус +20% от Стражи / Воинов</div>' : '') +
      '</div>' +
      '<button class="ur-btn" onclick="Game.upgradeBarracks()" ' + (s.gold < barracksCost ? 'disabled' : '') + '>' + barracksCost + ' <i class="fa-solid fa-coins"></i></button>' +
    '</div>';
    html += '<div class="upgrade-row">' +
      '<div class="ur-info">' +
        '<div class="ur-title"><i class="fa-solid fa-gavel"></i> ' + (s.side === 'alliance' ? 'Кузница' : 'Арсенал') + ' (заточка +' + exp.forge + ')</div>' +
        '<div class="ur-desc">Улучшает знамя и оружие. Сила +5 за уровень. Шанс успеха: ' + forgeChancePercent + '%</div>' +
      '</div>' +
      '<button class="ur-btn secondary" onclick="Game.upgradeForge()" ' + (s.gold < forgeCost || exp.forge >= 20 ? 'disabled' : '') + '>' + (exp.forge >= 20 ? 'МАКС' : forgeCost + ' <i class="fa-solid fa-coins"></i>') + '</button>' +
    '</div>';
    html += '<div class="upgrade-row">' +
      '<div class="ur-info">' +
        '<div class="ur-title"><i class="fa-solid fa-truck-fast"></i> Торговый обоз (ур. ' + exp.caravan + ')</div>' +
        '<div class="ur-desc">Увеличивает добычу золота в походе на +15% за уровень.</div>' +
        (merchantBonus ? '<div class="ur-bonus"><i class="fa-solid fa-check"></i> Бонус +20% от Торговцев / Гоблинов</div>' : '') +
      '</div>' +
      '<button class="ur-btn" onclick="Game.upgradeCaravan()" ' + (s.gold < caravanCost ? 'disabled' : '') + '>' + caravanCost + ' <i class="fa-solid fa-coins"></i></button>' +
    '</div>';
    html += '<div class="cta-area" style="margin-top:12px"><button class="cta" onclick="Game.sendRaid()" ' + ((s.influence < 1 && s.gold < 20) ? 'disabled' : '') + '><i class="fa-solid fa-flag"></i> Отправить отряд в рейд</button></div>';
    html += this.renderRelicAltar();
    return html;
  },

  renderRelicAltar: function(){
    const s = this.state;
    const relics = s.expedition.relics;
    const coll = s.relicCollection || {};

    let html = '<div class="section-title" style="margin-top:14px">Алтарь Реликвий</div>';
    html += '<div class="relic-count"><i class="fa-solid fa-gem"></i> Реликвий в запасе: ' + relics + '</div>';

    RELICS.forEach(function(relic){
      const owned = coll[relic.id] || 0;
      const rarity = RARITY_INFO[relic.rarity];
      const canOpen = relics >= 1 && owned === 0;
      const opened = owned > 0;

      html += '<div class="altar-relic">' +
        '<div class="ar-info">' +
          '<div class="ar-name"><i class="fa-solid ' + relic.icon + '" style="color:' + rarity.color + '"></i> ' + relic.name + '</div>' +
          '<div class="ar-desc">' + rarity.name + ' · ' + relic.bonusText + '</div>' +
          (opened ? '<div class="ar-bonus"><i class="fa-solid fa-check"></i> В коллекции: ' + owned + ' шт.</div>' : '') +
        '</div>' +
        '<button class="ar-btn' + (opened ? ' opened' : '') + '" onclick="Game.openRelicAltar(\'' + relic.id + '\')" ' + (canOpen ? '' : 'disabled') + '>' +
          (opened ? 'Есть' : '1 <i class="fa-solid fa-gem"></i>') +
        '</button>' +
      '</div>';
    });

    if(Object.keys(coll).length > 0){
      html += '<div class="section-title" style="margin-top:12px">Коллекция</div>';
      html += '<div class="expedition-stat"><span class="es-label">Бонус к силе</span><span class="es-value bonus">+' + Math.round(this.getRelicPowerBonus() * 100) + '%</span></div>';
      html += '<div class="expedition-stat"><span class="es-label">Бонус к золоту</span><span class="es-value bonus">+' + Math.round(this.getRelicGoldBonus() * 100) + '%</span></div>';
      html += '<div class="expedition-stat"><span class="es-label">Бонус к лояльности</span><span class="es-value bonus">+' + this.getRelicLoyaltyBonus() + '</span></div>';
    }

    return html;
  },

  renderRaidReport: function(app){
    const s = this.state;
    const r = s.pendingRaid;
    const titleClass = r.won ? 'win' : 'lose';
    const titleText = r.won ? '<i class="fa-solid fa-trophy"></i> Победа!' : '<i class="fa-solid fa-skull"></i> Поражение';
    let html = '<div class="screen animate-in"><div class="content">' +
      '<div class="raid-report">' +
        '<div class="rr-title ' + titleClass + '">' + titleText + '</div>' +
        '<div class="rr-row"><span>Этап похода</span><b>' + r.stage.name + '</b></div>' +
        '<div class="rr-row"><span>Сила отряда</span><b>' + r.myPower + '</b></div>' +
        '<div class="rr-row"><span>Сила врага</span><b>' + r.enemyPower + '</b></div>' +
        '<div class="rr-row"><span>Шанс победы</span><b>' + Math.round(r.winChance * 100) + '%</b></div>' +
      '</div>';
    if(r.won){
      html += '<div class="raid-report">' +
        '<div class="rr-title win"><i class="fa-solid fa-coins"></i> Добыча</div>' +
        '<div class="rr-row"><span>Золото в Казну</span><b class="pos">+' + r.goldGained + '</b></div>' +
        '<div class="rr-row"><span>Чёрная казна</span><b class="pos">+' + r.blackGoldGained + '</b></div>' +
        (r.relicsGained > 0 ? '<div class="rr-row"><span>Реликвии</span><b class="pos">+' + r.relicsGained + ' <i class="fa-solid fa-gem"></i></b></div>' : '') +
      '</div>';
    } else {
      html += '<div class="raid-report">' +
        '<div class="rr-title lose"><i class="fa-solid fa-circle-xmark"></i> Отряд разбит</div>' +
        '<div class="rr-row"><span>Потеряно золота</span><b class="neg">0</b></div>' +
        '<div class="rr-row"><span>Потеряно влияния</span><b class="neg">0</b></div>' +
        '<div class="rr-row"><span>Этап не пройден</span><b>—</b></div>' +
      '</div>';
    }
    html += '</div><div class="cta-area"><button class="cta" onclick="Game.closeRaidReport()">Продолжить ▶</button></div></div>';
    app.innerHTML = html;
  },

  renderDuelReport: function(app){
    const s = this.state;
    const r = s.pendingDuel;
    const titleClass = r.won ? 'win' : 'lose';
    const titleText = r.won ? '<i class="fa-solid fa-trophy"></i> Победа!' : '<i class="fa-solid fa-skull"></i> Поражение';
    let html = '<div class="screen animate-in"><div class="content">' +
      '<div class="raid-report">' +
        '<div class="rr-title ' + titleClass + '">' + titleText + '</div>' +
        '<div class="rr-row"><span>Противник</span><b>' + r.bot.name + '</b></div>' +
        '<div class="rr-row"><span>Твоя сила</span><b>' + r.myPower + '</b></div>' +
        '<div class="rr-row"><span>Сила врага</span><b>' + r.botPower + '</b></div>' +
        '<div class="rr-row"><span>Шанс победы</span><b>' + Math.round(r.winChance * 100) + '%</b></div>' +
      '</div>';
    if(r.won){
      html += '<div class="raid-report">' +
        '<div class="rr-title win"><i class="fa-solid fa-coins"></i> Добыча</div>' +
        '<div class="rr-row"><span>Золото</span><b class="pos">+' + r.goldGained + '</b></div>' +
        (r.relicGained > 0 ? '<div class="rr-row"><span>Реликвия</span><b class="pos">+' + r.relicGained + ' <i class="fa-solid fa-gem"></i></b></div>' : '') +
        '<div class="rr-row"><span>Ответный удар</span><b class="neg">Возможен через 1-2 минуты</b></div>' +
      '</div>';
    } else {
      html += '<div class="raid-report">' +
        '<div class="rr-title lose"><i class="fa-solid fa-circle-xmark"></i> Потеря</div>' +
        '<div class="rr-row"><span>Золото из Казны</span><b class="neg">−' + r.goldLost + '</b></div>' +
      '</div>';
    }
    html += '</div><div class="cta-area"><button class="cta" onclick="Game.closeDuelReport()">Продолжить ▶</button></div></div>';
    app.innerHTML = html;
  },

  renderVoteScreen: function(app){
    const s = this.state;
    const decree = s.pendingVote.decree;
    const pred = this.predictVotes(decree);
    const config = SIDES[s.side];
    let html = '<div class="screen animate-in">' +
      '<div class="res-bar">' +
        '<div class="res-item" data-res="gold"><span class="icon"><i class="fa-solid fa-coins"></i></span><span class="val">' + s.gold + '</span><span class="label">Казна</span></div>' +
        '<div class="res-item" data-res="influence"><span class="icon"><i class="fa-solid fa-crown"></i></span><span class="val">' + s.influence + '</span><span class="label">Влияние</span></div>' +
        '<div class="res-item" data-res="support"><span class="icon"><i class="fa-solid fa-heart"></i></span><span class="val">' + s.support + '%</span><span class="label">Народ</span></div>' +
        '<div class="res-item" data-res="blackGold"><span class="icon"><i class="fa-solid fa-skull"></i></span><span class="val">' + s.blackGold + '</span><span class="label">Чёрная казна</span></div>' +
      '</div>' +
      '<div class="content">' +
        '<div class="vote-header">' +
          '<div class="vh-cat">Голосование в Совете</div>' +
          '<div class="vh-title">' + decree.name + '</div>' +
          '<div class="vh-desc">' + decree.desc + '</div>' +
        '</div>' +
        '<div class="vote-player-row">' +
          '<div class="vp-label"><i class="fa-solid fa-crown" style="color:#f0c860"></i> ' + config.playerSide + ' (' + s.playerSeats + ')</div>' +
          '<div class="vp-vote">ЗА</div>' +
        '</div>';
    s.factions.forEach(function(f){
      const align = (decree.factionEffect && decree.factionEffect[f.id]) || 0;
      const willVoteYes = f.bribed || (f.mood + align >= 50);
      const rowClass = willVoteYes ? 'will-yes' : 'will-no';
      const voteText = willVoteYes ? 'ЗА' : 'ПРОТИВ';
      const moodColor = f.mood < 25 ? '#e07856' : f.mood < 50 ? '#e6a23c' : f.mood < 75 ? '#f0d878' : '#6bcf7f';
      const fIcon = Game.getFactionIcon(f.id);
      const fColor = Game.getFactionColor(f.id);
      html += '<div class="vote-faction-row ' + rowClass + '">' +
        '<div class="vf-top">' +
          '<div class="vf-name"><i class="fa-solid ' + fIcon + '" style="color:' + fColor + '"></i> ' + f.name + ' (' + f.seats + ')</div>' +
          '<div class="vf-vote">' + voteText + '</div>' +
        '</div>' +
        '<div class="vf-meta">Настроение: <b style="color:' + moodColor + '">' + f.mood + '</b> · Отношение к указу: ' + (align > 0 ? '+' : '') + align + '</div>';
      if(!willVoteYes){
        html += '<div class="vf-buttons">' +
          '<button class="bribe-gold" onclick="Game.bribeFaction(\'' + f.id + '\', \'gold\')" ' + (s.gold < 30 ? 'disabled' : '') + '>Уговорить (30 <i class="fa-solid fa-coins"></i>)</button>' +
          '<button class="bribe-black" onclick="Game.bribeFaction(\'' + f.id + '\', \'black\')" ' + (s.blackGold < 15 ? 'disabled' : '') + '>Подкупить (15 <i class="fa-solid fa-skull"></i>)</button>' +
        '</div>';
      } else if(f.bribed){
        html += '<div class="vf-meta" style="color:var(--success);margin-top:4px"><i class="fa-solid fa-check"></i> Согласились голосовать ЗА</div>';
      }
      html += '</div>';
    });
    html += '<div class="vote-total"><span class="vt-yes">ЗА: ' + pred.yes + '</span> · <span class="vt-no">ПРОТИВ: ' + pred.no + '</span><span class="vt-need">Нужно 16+ голосов ЗА для принятия</span></div>' +
      '</div>' +
      '<div class="cta-area">' +
        '<button class="cta" onclick="Game.resolveVote()">Провести голосование</button>' +
        '<button class="cta secondary" onclick="Game.cancelVote()" style="margin-top:6px">Отменить указ</button>' +
      '</div>' +
    '</div>';
    app.innerHTML = html;
  },

  renderResultScreen: function(app){
    const s = this.state;
    const r = s.pendingResult;
    const passedClass = r.passed ? 'passed' : 'failed';
    const title = r.passed
      ? '<i class="fa-solid fa-check"></i> ПРИНЯТ'
      : '<i class="fa-solid fa-xmark"></i> ОТКЛОНЁН';
    let html = '<div class="screen animate-in"><div class="content">' +
      '<div class="result-banner ' + passedClass + '">' +
        '<div class="rb-title">' + title + '</div>' +
        '<div class="rb-detail">Указ: ' + r.decree.name + '</div>' +
        '<div class="rb-detail" style="margin-top:4px">ЗА: ' + r.yes + ' · ПРОТИВ: ' + r.no + '</div>' +
      '</div>' +
      '<div class="result-breakdown">' +
        '<div class="rb-row"><span><i class="fa-solid fa-crown" style="color:#f0c860;margin-right:4px"></i>' + SIDES[s.side].playerSide + ' (' + s.playerSeats + ')</span><span class="rb-vote yes">ЗА</span></div>';
    r.breakdown.forEach(function(b){
      const fIcon = Game.getFactionIcon(b.faction.id);
      const fColor = Game.getFactionColor(b.faction.id);
      html += '<div class="rb-row">' +
        '<span><i class="fa-solid ' + fIcon + '" style="color:' + fColor + ';margin-right:4px"></i>' + b.faction.name + ' (' + b.faction.seats + ')' + (b.bribed ? ' <i class="fa-solid fa-masks-theater" style="color:#a050c0;font-size:11px"></i>' : '') + '</span>' +
        '<span class="rb-vote ' + (b.votedYes ? 'yes' : 'no') + '">' + (b.votedYes ? 'ЗА' : 'ПРОТИВ') + '</span>' +
      '</div>';
    });
    html += '</div>';
    if(r.effects && r.effects.length > 0){
      html += '<div class="result-effects"><div class="re-title">Последствия</div><div class="re-chips">';
      r.effects.forEach(function(e){
        const cls = e.value > 0 ? 'pos' : 'neg';
        const sign = e.value > 0 ? '+' : '';
        html += '<span class="re-chip ' + cls + '">' + e.label + ' ' + sign + e.value + '</span>';
      });
      html += '</div></div>';
    } else if(!r.passed){
      html += '<div class="hint-box" style="text-align:center">Указ не прошёл — ничего не изменилось.</div>';
    }
    if(r.passed && r.decree.isSolePower){
      html += '<div class="result-effects" style="border:1px solid var(--accent);box-shadow:0 0 12px var(--accent-glow)">' +
        '<div class="re-title" style="color:var(--accent-hi)">Новая Эпоха</div>' +
        '<div style="font-size:12px;color:var(--text);text-align:center;line-height:1.4">Распустив Совет, ты открываешь путь к новой Эпохе. Вечный бонус +25% к доходу и силе отрядов. Все указы снова доступны.</div>' +
      '</div>';
    }
    html += '</div><div class="cta-area"><button class="cta" onclick="Game.closeResult()">Продолжить ▶</button></div></div>';
    app.innerHTML = html;
  },

  renderEventScreen: function(app){
    const s = this.state;
    const ev = s.pendingEvent;
    let html = '<div class="screen animate-in"><div class="content"><div class="event-screen">' +
      '<div class="event-cat">Событие</div>' +
      '<div class="event-title">' + ev.title + '</div>' +
      '<div class="event-text">' + ev.text + '</div>' +
      '<div class="event-choices">';
    ev.choices.forEach(function(c, idx){
      html += '<button class="event-choice" onclick="Game.chooseEventOption(' + idx + ')"><b>' + c.text + '</b>' + (c.hint ? '<span class="ec-hint">' + c.hint + '</span>' : '') + '</button>';
    });
    html += '</div></div></div></div>';
    app.innerHTML = html;
  },

  renderElectionScreen: function(app){
    const s = this.state;
    const er = s.electionResult;
    let html = '<div class="screen animate-in"><div class="content">' +
      '<div class="vote-header"><div class="vh-cat">Выборы в Совет</div><div class="vh-title">Голос народа</div></div>' +
      '<div class="vote-player-row"><div class="vp-label"><i class="fa-solid fa-crown" style="color:#f0c860"></i> ' + SIDES[s.side].playerSide + '</div><div class="vp-vote">' + er.newPlayerSeats + ' мест</div></div>';
    s.factions.forEach(function(f, i){
      const fIcon = Game.getFactionIcon(f.id);
      const fColor = Game.getFactionColor(f.id);
      html += '<div class="vote-faction-row"><div class="vf-top">' +
        '<div class="vf-name"><i class="fa-solid ' + fIcon + '" style="color:' + fColor + '"></i> ' + f.name + '</div>' +
        '<div class="vf-vote" style="background:var(--surface-3);color:var(--text)">' + er.newFactionSeats[i] + ' мест</div>' +
      '</div></div>';
    });
    html += '<div class="hint-box" style="text-align:center">Места пересчитаны по поддержке народа. Выше поддержка — больше твоих сторонников.</div>' +
      '</div><div class="cta-area"><button class="cta" onclick="Game.closeElection()">Продолжить ▶</button></div></div>';
    app.innerHTML = html;
  },

  renderEnd: function(app){
    const s = this.state;
    const wonClass = s.won ? 'good' : 'bad';
    const iconClass = s.won ? 'fa-trophy' : 'fa-skull-crossbones';
    const iconColor = s.won ? '#f0c860' : '#e0505a';
    const title = s.won ? 'Победа!' : 'Трон потерян';
    let html = '<div class="screen"><div class="end-box">' +
      '<div class="end-icon" style="color:' + iconColor + '"><i class="fa-solid ' + iconClass + '"></i></div>' +
      '<div class="end-title ' + wonClass + '">' + title + '</div>' +
      '<div class="end-text">' + s.endReason + '</div>' +
      '<div class="end-stats">' +
        '<div>Ходов прошло <b>' + s.turn + '</b></div>' +
        '<div>Эпох прожито <b>' + s.era + '</b></div>' +
        '<div>Твоих мест в Совете <b>' + s.playerSeats + '</b></div>' +
        '<div>Поддержка народа <b>' + s.support + '%</b></div>' +
        '<div>Казна <b>' + s.gold + '</b></div>' +
        '<div>Указов принято <b>' + s.decrees.filter(function(d){ return d.passed; }).length + '</b></div>' +
      '</div>' +
      '<button class="cta" onclick="Game.start()">Играть снова</button>' +
    '</div></div>';
    app.innerHTML = html;
  }
};

window.Game = Game;

window.addEventListener('DOMContentLoaded', function(){
  Game.start();
});

})();