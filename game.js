/* ============================================================
   ВЕЛИКАЯ ОЛИМПИАДА — PvP 1x1 (Lineage 2 High Five стиль)
   v1.1 — CP-абсорбция урона, физическое укрытие, root, MP-реген
   ============================================================ */

(function() {
'use strict';

/* ============ КЛАССЫ ============ */
const CLASSES = {
  paladin: {
    id: 'paladin', name: 'Паладин', subtitle: 'Рыцарь Феникса',
    role: 'Танк Света', group: 'Танки', icon: '✝',
    color: '#d4af37', rangeType: 'melee',
    desc: 'Мощный защитник света. Лечит себя, отражает урон, призывает Феникса и усиливает защиту и критический удар.',
    stats: { hp: 1200, cp: 500, mp: 300, patk: 90, matk: 60, pdef: 140, mdef: 120, crit: 15, aspd: 1.0, cspd: 1.0, evasion: 8 },
    skills: [
      { name: 'Святое Исцеление', icon: '✚', cd: 12, mp: 80, type: 'heal', power: 350, desc: 'Восстанавливает 350 HP мгновенно.' },
      { name: 'Отражение Урона', icon: '◈', cd: 20, mp: 60, type: 'buff', duration: 8, buffs: [{ stat: 'reflect', type: 'flat', value: 0.30 }], desc: 'Отражает 30% полученного урона обратно в атакующего (8 сек).' },
      { name: 'Призыв Феникса', icon: '✦', cd: 22, mp: 100, type: 'damage_magic', power: 200, desc: 'Феникс наносит 200 магического урона огнём.' },
      { name: 'Икона Защиты', icon: '⛨', cd: 30, mp: 120, type: 'buff', duration: 10, buffs: [{ stat: 'pdef', type: 'mult', value: 1.4 }, { stat: 'mdef', type: 'mult', value: 1.4 }, { stat: 'crit', type: 'flat', value: 20 }], desc: 'Защита +40%, магическая защита +40%, крит +20% на 10 сек.' }
    ]
  },
  dark_avenger: {
    id: 'dark_avenger', name: 'Дарк Авенджер', subtitle: 'Мститель',
    role: 'Танк Тьмы', group: 'Танки', icon: '☠',
    color: '#8a4a9a', rangeType: 'melee',
    desc: 'Мрачный мститель. Призывает чёрную пантеру, снимает баффы врага, оглушает щитом и отражает урон.',
    stats: { hp: 1300, cp: 500, mp: 250, patk: 100, matk: 50, pdef: 150, mdef: 100, crit: 12, aspd: 1.0, cspd: 1.0, evasion: 6 },
    skills: [
      { name: 'Призыв Пантеры', icon: '🐾', cd: 20, mp: 90, type: 'damage_magic', power: 180, desc: 'Чёрная пантера наносит 180 магического урона.' },
      { name: 'Снятие Баффов', icon: '✖', cd: 25, mp: 80, type: 'dispel', desc: 'Снимает все положительные эффекты с противника.' },
      { name: 'Оглушение Щитом', icon: '⚡', cd: 18, mp: 70, type: 'stun', power: 100, duration: 3, desc: 'Наносит 100 урона и оглушает цель на 3 сек.' },
      { name: 'Отражение Урона', icon: '◈', cd: 20, mp: 60, type: 'buff', duration: 8, buffs: [{ stat: 'reflect', type: 'flat', value: 0.30 }], desc: 'Отражает 30% полученного урона обратно (8 сек).' }
    ]
  },
  temple_knight: {
    id: 'temple_knight', name: 'Темпл Найт', subtitle: 'Храмовник Евы',
    role: 'Эльфийский танк', group: 'Танки', icon: '❂',
    color: '#6ab8d4', rangeType: 'melee',
    desc: 'Священный страж Эвы. Высокое уклонение и блок щитом, лечащие кубики, снятие дебаффов и защита от магии.',
    stats: { hp: 1100, cp: 600, mp: 400, patk: 85, matk: 70, pdef: 130, mdef: 140, crit: 14, aspd: 1.0, cspd: 1.0, evasion: 18 },
    skills: [
      { name: 'Лечащие Кубики', icon: '✚', cd: 18, mp: 90, type: 'heal', power: 250, desc: 'Восстанавливает 250 HP и лечит 50 HP/сек в течение 5 сек.' },
      { name: 'Блок Щитом', icon: '⛨', cd: 15, mp: 60, type: 'buff', duration: 6, buffs: [{ stat: 'evasion', type: 'flat', value: 30 }], desc: 'Уклонение +30% на 6 сек.' },
      { name: 'Очищение', icon: '❂', cd: 20, mp: 70, type: 'cleanse', desc: 'Снимает все отрицательные эффекты с себя.' },
      { name: 'Магический Барьер', icon: '◈', cd: 22, mp: 80, type: 'buff', duration: 8, buffs: [{ stat: 'mdef', type: 'mult', value: 1.5 }], desc: 'Магическая защита +50% на 8 сек.' }
    ]
  },
  shillien_templar: {
    id: 'shillien_templar', name: 'Шиллен Темплар', subtitle: 'Храмовник Шилен',
    role: 'Тёмный танк', group: 'Танки', icon: '❖',
    color: '#9a4ad4', rangeType: 'melee',
    desc: 'Страж тёмной богини. Атакующие кубики, удар молнией, вампиризм и кратковременное усиление крита и атаки.',
    stats: { hp: 1150, cp: 550, mp: 350, patk: 105, matk: 80, pdef: 125, mdef: 110, crit: 16, aspd: 1.1, cspd: 1.1, evasion: 12 },
    skills: [
      { name: 'Атакующие Кубики', icon: '◈', cd: 20, mp: 90, type: 'dot_magic', power: 100, ticks: 3, interval: 2, desc: 'Кубики наносят 100 магического урона 3 раза каждые 2 сек.' },
      { name: 'Удар Молнией', icon: '⚡', cd: 15, mp: 80, type: 'damage_magic', power: 250, desc: 'Молния наносит 250 магического урона.' },
      { name: 'Вампиризм', icon: '♥', cd: 25, mp: 70, type: 'buff', duration: 10, buffs: [{ stat: 'vampirism', type: 'flat', value: 0.30 }], desc: 'Восстанавливает 30% нанесённого урона в HP (10 сек).' },
      { name: 'Тёмная Ярость', icon: '✦', cd: 22, mp: 80, type: 'buff', duration: 8, buffs: [{ stat: 'crit', type: 'flat', value: 30 }, { stat: 'patk', type: 'mult', value: 1.2 }], desc: 'Крит +30%, физическая атака +20% на 8 сек.' }
    ]
  },
  gladiator: {
    id: 'gladiator', name: 'Гладиатор', subtitle: 'Дуэлянт',
    role: 'Боец ближнего боя', group: 'Воины', icon: '⚔',
    color: '#d46a3a', rangeType: 'melee',
    desc: 'Мастер клинка. Заряжает дух и обрушивает мощные комбо-удары, нанося огромный физический урон.',
    stats: { hp: 1000, cp: 400, mp: 300, patk: 130, matk: 40, pdef: 110, mdef: 80, crit: 18, aspd: 1.2, cspd: 1.2, evasion: 10 },
    skills: [
      { name: 'Зарядка Духа', icon: '◉', cd: 3, mp: 20, type: 'charge', desc: 'Накапливает 1 заряд духа (макс. 3). Усиливает Тройной Удар.' },
      { name: 'Тройной Удар', icon: '⚔', cd: 8, mp: 50, type: 'damage_charge', power: 100, desc: 'Наносит 100 урона за каждый заряд духа (до 300). Тратит все заряды.' },
      { name: 'Соническая Буря', icon: '✹', cd: 15, mp: 90, type: 'damage_phys', power: 250, desc: 'Наносит 250 физического урона.' },
      { name: 'Боевой Рев', icon: '♫', cd: 20, mp: 60, type: 'buff', duration: 8, buffs: [{ stat: 'patk', type: 'mult', value: 1.3 }, { stat: 'crit', type: 'flat', value: 15 }], desc: 'Физическая атака +30%, крит +15% на 8 сек.' }
    ]
  },
  titan: {
    id: 'titan', name: 'Титан', subtitle: 'Дестр',
    role: 'Берсерк', group: 'Воины', icon: '🔥',
    color: '#c23a2a', rangeType: 'melee',
    desc: 'Ярость разрушения. Огромный урон и вампиризм при низком уровне HP. Впадает в бешенство, сокрушая врагов.',
    stats: { hp: 1400, cp: 300, mp: 200, patk: 160, matk: 30, pdef: 100, mdef: 60, crit: 20, aspd: 1.0, cspd: 1.0, evasion: 5 },
    skills: [
      { name: 'Бешенство', icon: '🔥', cd: 25, mp: 80, type: 'frenzy', duration: 12, desc: 'При HP ниже 50% физическая атака +50% на 12 сек.' },
      { name: 'Стойкость', icon: '⛨', cd: 20, mp: 60, type: 'buff_heal', power: 0.20, duration: 8, buffs: [{ stat: 'pdef', type: 'mult', value: 1.5 }], desc: 'Защита +50% и восстановление 20% HP (8 сек).' },
      { name: 'Крушащий Удар', icon: '⚔', cd: 12, mp: 70, type: 'damage_phys', power: 300, desc: 'Наносит 300 физического урона.' },
      { name: 'Ярость', icon: '✦', cd: 25, mp: 60, type: 'buff', duration: 6, buffs: [{ stat: 'crit', type: 'flat', value: 40 }], desc: 'Крит +40% на 6 сек.' }
    ]
  },
  th: {
    id: 'th', name: 'ТХ', subtitle: 'Авантюрист',
    role: 'Кинжальщик', group: 'Воины', icon: '🗡',
    color: '#6a8a4a', rangeType: 'melee',
    desc: 'Ловкий убийца. Высокая скорость, уклонение и смертельные удары в спину. Способен мгновенно убить цель.',
    stats: { hp: 900, cp: 500, mp: 250, patk: 140, matk: 30, pdef: 90, mdef: 70, crit: 25, aspd: 1.4, cspd: 1.4, evasion: 22 },
    skills: [
      { name: 'Удар в Спину', icon: '🗡', cd: 8, mp: 40, type: 'damage_phys', power: 200, desc: 'Наносит 200 физического урона. Критический удар при скрытности.' },
      { name: 'Смертельный Удар', icon: '⚔', cd: 15, mp: 70, type: 'damage_phys', power: 280, desc: 'Наносит 280 физического урона.' },
      { name: 'Уклонение', icon: '◈', cd: 18, mp: 50, type: 'buff', duration: 6, buffs: [{ stat: 'evasion', type: 'flat', value: 40 }], desc: 'Уклонение +40% на 6 сек.' },
      { name: 'Смертельная Атака', icon: '☠', cd: 30, mp: 100, type: 'lethal', power: 150, desc: '150 урона. 30% шанс мгновенно убить цель.' }
    ]
  },
  archer: {
    id: 'archer', name: 'Лучник', subtitle: 'Снайпер',
    role: 'Стрелок', group: 'Стрелки', icon: '🏹',
    color: '#4a8a6a', rangeType: 'ranged',
    desc: 'Мастер дальнего боя. Высокий шанс критического удара и оглушающий выстрел. Держит дистанцию от врага.',
    stats: { hp: 850, cp: 450, mp: 300, patk: 150, matk: 30, pdef: 85, mdef: 75, crit: 22, aspd: 1.3, cspd: 1.3, evasion: 15 },
    skills: [
      { name: 'Двойной Выстрел', icon: '🏹', cd: 6, mp: 40, type: 'damage_phys', power: 180, desc: 'Наносит 180 физического урона.' },
      { name: 'Оглушающий Выстрел', icon: '⚡', cd: 15, mp: 60, type: 'stun', power: 100, duration: 3, desc: 'Наносит 100 урона и оглушает цель на 3 сек.' },
      { name: 'Быстрая Стрельба', icon: '✦', cd: 18, mp: 50, type: 'buff', duration: 6, buffs: [{ stat: 'aspd', type: 'mult', value: 1.5 }], desc: 'Скорость атаки +50% на 6 сек.' },
      { name: 'Снайперский Выстрел', icon: '✹', cd: 15, mp: 80, type: 'damage_phys', power: 300, desc: 'Наносит 300 физического урона.' }
    ]
  },
  sorcerer: {
    id: 'sorcerer', name: 'Сорк', subtitle: 'Архимаг',
    role: 'Маг огня', group: 'Маги', icon: '🔥',
    color: '#d48a3a', rangeType: 'ranged',
    desc: 'Повелитель пламени. Сильнейший магический урон, замедление и сброс цели. Хрупок, но смертоносен.',
    stats: { hp: 700, cp: 400, mp: 600, patk: 40, matk: 180, pdef: 70, mdef: 120, crit: 15, aspd: 1.0, cspd: 1.2, evasion: 8 },
    skills: [
      { name: 'Огненный Шар', icon: '🔥', cd: 4, mp: 60, type: 'damage_magic', power: 250, desc: 'Наносит 250 магического урона огнём.' },
      { name: 'Замедление', icon: '❄', cd: 15, mp: 50, type: 'debuff', duration: 6, debuffs: [{ stat: 'aspd', type: 'mult', value: 0.5 }, { stat: 'cspd', type: 'mult', value: 0.5 }], desc: 'Скорость атаки и каста цели -50% на 6 сек.' },
      { name: 'Пламя', icon: '✹', cd: 10, mp: 100, type: 'damage_magic', power: 350, desc: 'Наносит 350 магического урона.' },
      { name: 'Сброс Цели', icon: '◈', cd: 20, mp: 80, type: 'debuff', duration: 3, debuffs: [{ stat: 'root', type: 'flat', value: 1 }], desc: 'Обездвиживает цель на 3 сек.' }
    ]
  },
  necromancer: {
    id: 'necromancer', name: 'Некромант', subtitle: 'Тёмный маг',
    role: 'Тёмный маг', group: 'Маги', icon: '☠',
    color: '#6a4a9a', rangeType: 'ranged',
    desc: 'Властелин мёртвых. Проклятия, вампиризм и призыв костяного слуги. Ослабляет врага и высасывает жизнь.',
    stats: { hp: 750, cp: 350, mp: 550, patk: 45, matk: 160, pdef: 75, mdef: 115, crit: 14, aspd: 1.0, cspd: 1.1, evasion: 8 },
    skills: [
      { name: 'Проклятие', icon: '☠', cd: 12, mp: 60, type: 'debuff', duration: 10, debuffs: [{ stat: 'mdef', type: 'mult', value: 0.7 }], desc: 'Магическая защита цели -30% на 10 сек.' },
      { name: 'Вампирский Коготь', icon: '♥', cd: 8, mp: 70, type: 'damage_magic_heal', power: 200, healPct: 0.30, desc: '200 магического урона и восстановление 30% нанесённого урона.' },
      { name: 'Призыв Скелета', icon: '💀', cd: 20, mp: 90, type: 'dot_magic', power: 80, ticks: 4, interval: 2, desc: 'Скелет наносит 80 магического урона 4 раза каждые 2 сек.' },
      { name: 'Смертельный Шип', icon: '✹', cd: 12, mp: 100, type: 'damage_magic', power: 300, desc: 'Наносит 300 магического урона.' }
    ]
  },
  overlord: {
    id: 'overlord', name: 'Оверлорд', subtitle: 'Деспот',
    role: 'Повелитель', group: 'Маги', icon: '👁',
    color: '#4a6ad4', rangeType: 'ranged',
    desc: 'Тиран и повелитель. Тяжёлые массовые дебаффы на атаку и скорость, вампиризм и восстановление CP.',
    stats: { hp: 950, cp: 600, mp: 500, patk: 80, matk: 120, pdef: 100, mdef: 100, crit: 12, aspd: 1.0, cspd: 1.0, evasion: 8 },
    skills: [
      { name: 'Массовое Замедление', icon: '❄', cd: 18, mp: 70, type: 'debuff', duration: 8, debuffs: [{ stat: 'aspd', type: 'mult', value: 0.6 }, { stat: 'cspd', type: 'mult', value: 0.6 }], desc: 'Скорость атаки и каста цели -40% на 8 сек.' },
      { name: 'Проклятие Рока', icon: '☠', cd: 15, mp: 60, type: 'debuff', duration: 10, debuffs: [{ stat: 'patk', type: 'mult', value: 0.7 }, { stat: 'matk', type: 'mult', value: 0.7 }], desc: 'Физическая и магическая атака цели -30% на 10 сек.' },
      { name: 'Вампиризм', icon: '♥', cd: 20, mp: 70, type: 'buff', duration: 10, buffs: [{ stat: 'vampirism', type: 'flat', value: 0.30 }], desc: 'Восстанавливает 30% нанесённого урона в HP (10 сек).' },
      { name: 'Восстановление CP', icon: '◉', cd: 15, mp: 50, type: 'restore_cp', power: 200, desc: 'Восстанавливает 200 CP.' }
    ]
  }
};

const CLASS_ORDER = ['paladin','dark_avenger','temple_knight','shillien_templar','gladiator','titan','th','archer','sorcerer','necromancer','overlord'];

/* ============ АРЕНЫ ============ */
const ARENAS = {
  stadium: {
    id: 'stadium', name: 'Открытый стадион', desc: 'Чистая круглая площадка без укрытий — прямой бой.',
    obstacles: []
  },
  pillars: {
    id: 'pillars', name: 'Арена с колоннами', desc: '4 массивные колонны, за которыми можно укрыться.',
    obstacles: [
      { x: 100, y: 100, r: 34, type: 'pillar' },
      { x: 300, y: 100, r: 34, type: 'pillar' },
      { x: 100, y: 300, r: 34, type: 'pillar' },
      { x: 300, y: 300, r: 34, type: 'pillar' }
    ]
  },
  fountain: {
    id: 'fountain', name: 'Арена с фонтаном', desc: 'Большой центральный фонтан блокирует прямую видимость.',
    obstacles: [
      { x: 200, y: 200, r: 62, type: 'fountain' }
    ]
  },
  gargoyles: {
    id: 'gargoyles', name: 'Арена с горгульями', desc: 'Две статуи по диагонали создают узкие проходы для манёвра.',
    obstacles: [
      { x: 120, y: 120, r: 46, type: 'gargoyle' },
      { x: 280, y: 280, r: 46, type: 'gargoyle' }
    ]
  }
};

const ARENA_ORDER = ['stadium','pillars','fountain','gargoyles'];

/* ============ ЗВУК ============ */
const Sound = {
  ctx: null,
  musicGain: null,
  sfxGain: null,
  musicNodes: [],
  musicStarted: false,
  musicVol: 0.5,
  sfxVol: 0.7,

  init() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
      this.musicGain.gain.value = this.musicVol;
      this.sfxGain.gain.value = this.sfxVol;
    } catch (e) {
      console.warn('Audio unavailable', e);
    }
  },

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  },

  setMusicVol(v) {
    this.musicVol = v;
    if (this.musicGain) this.musicGain.gain.value = v;
  },

  setSfxVol(v) {
    this.sfxVol = v;
    if (this.sfxGain) this.sfxGain.gain.value = v;
  },

  playHit() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.14);
    gain.gain.setValueAtTime(0.45, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain); gain.connect(this.sfxGain);
    osc.start(t); osc.stop(t + 0.18);
  },

  playCrit() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, t);
    osc.frequency.exponentialRampToValueAtTime(70, t + 0.22);
    gain.gain.setValueAtTime(0.65, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(gain); gain.connect(this.sfxGain);
    osc.start(t); osc.stop(t + 0.3);
    const osc2 = this.ctx.createOscillator();
    const g2 = this.ctx.createGain();
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(700, t);
    osc2.frequency.exponentialRampToValueAtTime(200, t + 0.1);
    g2.gain.setValueAtTime(0.2, t);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc2.connect(g2); g2.connect(this.sfxGain);
    osc2.start(t); osc2.stop(t + 0.13);
  },

  playMagic() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(380, t);
    osc.frequency.exponentialRampToValueAtTime(1200, t + 0.22);
    gain.gain.setValueAtTime(0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    osc.connect(gain); gain.connect(this.sfxGain);
    osc.start(t); osc.stop(t + 0.34);
  },

  playHeal() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [523, 659, 784].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.18, t + i * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.08 + 0.3);
      o.connect(g); g.connect(this.sfxGain);
      o.start(t + i * 0.08); o.stop(t + i * 0.08 + 0.32);
    });
  },

  playClick() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'square';
    o.frequency.value = 800;
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    o.connect(g); g.connect(this.sfxGain);
    o.start(t); o.stop(t + 0.06);
  },

  playStun() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.4);
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    o.connect(g); g.connect(this.sfxGain);
    o.start(t); o.stop(t + 0.46);
  },

  playVictory() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [523, 659, 784, 1047].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.28, t + i * 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.12 + 0.45);
      o.connect(g); g.connect(this.sfxGain);
      o.start(t + i * 0.12); o.stop(t + i * 0.12 + 0.46);
    });
  },

  playDefeat() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [392, 330, 262, 196].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.28, t + i * 0.18);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.18 + 0.55);
      o.connect(g); g.connect(this.sfxGain);
      o.start(t + i * 0.18); o.stop(t + i * 0.18 + 0.56);
    });
  },

  startMusic() {
    if (!this.ctx || this.musicStarted) return;
    this.musicStarted = true;
    const t = this.ctx.currentTime;
    const freqs = [55, 82.5, 110, 164.8];
    freqs.forEach((f, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = i % 2 === 0 ? 'sine' : 'triangle';
      o.frequency.value = f;
      g.gain.value = 0.045;
      o.connect(g); g.connect(this.musicGain);
      o.start(t);
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 0.05 + i * 0.02;
      lfoGain.gain.value = 0.02;
      lfo.connect(lfoGain); lfoGain.connect(g.gain);
      lfo.start(t);
      this.musicNodes.push(o, lfo);
    });
  }
};

/* ============ СОСТОЯНИЕ ============ */
const S = {
  screen: 'menu',
  points: 18,
  selectedClass: 'paladin',
  selectedEnemy: 'random',
  selectedArena: 'random',
  battle: null,
  rafId: null,
  lastTime: 0,
  floaters: [],
  particles: [],
  shake: 0,
  animT: 0
};

const MP_REGEN_PER_SEC = 5;

/* ============ DOM ============ */
const $ = (id) => document.getElementById(id);
const el = {};

function cacheDom() {
  el.menuScreen = $('menu-screen');
  el.battleScreen = $('battle-screen');
  el.resultScreen = $('result-screen');
  el.pointsValue = $('points-value');
  el.settingsBtn = $('settings-btn');
  el.settingsPanel = $('settings-panel');
  el.musicSlider = $('music-slider');
  el.musicValue = $('music-value');
  el.sfxSlider = $('sfx-slider');
  el.sfxValue = $('sfx-value');
  el.classGrid = $('class-grid');
  el.previewName = $('preview-name');
  el.previewRole = $('preview-role');
  el.previewStats = $('preview-stats');
  el.previewDesc = $('preview-desc');
  el.previewSkills = $('preview-skills');
  el.opponentSelector = $('opponent-selector');
  el.arenaSelector = $('arena-selector');
  el.startBtn = $('start-btn');
  el.arenaCanvas = $('arena-canvas');
  el.arenaName = $('arena-name');
  el.logPanel = $('log-panel');
  el.enemyName = $('enemy-name');
  el.enemyRole = $('enemy-role');
  el.playerName = $('player-name');
  el.playerRole = $('player-role');
  el.enemyCpFill = $('enemy-cp-fill');
  el.enemyCpText = $('enemy-cp-text');
  el.enemyHpFill = $('enemy-hp-fill');
  el.enemyHpText = $('enemy-hp-text');
  el.playerCpFill = $('player-cp-fill');
  el.playerCpText = $('player-cp-text');
  el.playerHpFill = $('player-hp-fill');
  el.playerHpText = $('player-hp-text');
  el.playerMpFill = $('player-mp-fill');
  el.playerMpText = $('player-mp-text');
  el.enemyBuffs = $('enemy-buffs');
  el.playerBuffs = $('player-buffs');
  el.hideBtn = $('hide-btn');
  el.cpPotionBtn = $('cp-potion-btn');
  el.hpPotionBtn = $('hp-potion-btn');
  el.cpPotionCount = $('cp-potion-count');
  el.hpPotionCount = $('hp-potion-count');
  el.resultTitle = $('result-title');
  el.resultPoints = $('result-points');
  el.resultStats = $('result-stats');
  el.resultBtn = $('result-btn');
  el.skillBtns = [];
  document.querySelectorAll('.skill-btn').forEach((b, i) => { el.skillBtns[i] = b; });
  el.ctx = el.arenaCanvas.getContext('2d');
}

/* ============ УТИЛИТЫ ============ */
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function rand(a, b) { return a + Math.random() * (b - a); }
function randInt(a, b) { return Math.floor(rand(a, b + 1)); }
function pick(arr) { return arr[randInt(0, arr.length - 1)]; }

/* ============ МЕНЮ ============ */
function renderClassGrid() {
  el.classGrid.innerHTML = '';
  CLASS_ORDER.forEach(id => {
    const c = CLASSES[id];
    const tile = document.createElement('div');
    tile.className = 'class-tile' + (id === S.selectedClass ? ' selected' : '');
    tile.dataset.classId = id;
    tile.innerHTML = `
      <div class="ct-icon" style="color:${c.color}">${c.icon}</div>
      <div class="ct-name">${c.name}</div>
      <div class="ct-role">${c.role}</div>
    `;
    tile.addEventListener('click', () => {
      Sound.playClick();
      selectClass(id);
    });
    el.classGrid.appendChild(tile);
  });
}

function selectClass(id) {
  S.selectedClass = id;
  document.querySelectorAll('.class-tile').forEach(t => {
    t.classList.toggle('selected', t.dataset.classId === id);
  });
  renderClassPreview();
  renderOpponentSelector();
}

function renderClassPreview() {
  const c = CLASSES[S.selectedClass];
  el.previewName.textContent = c.name + ' / ' + c.subtitle;
  el.previewRole.textContent = c.role;
  el.previewStats.innerHTML = `
    <div class="stat-item"><span class="s-label">HP</span><span class="s-value">${c.stats.hp}</span></div>
    <div class="stat-item"><span class="s-label">CP</span><span class="s-value">${c.stats.cp}</span></div>
    <div class="stat-item"><span class="s-label">MP</span><span class="s-value">${c.stats.mp}</span></div>
    <div class="stat-item"><span class="s-label">Физ.Атк</span><span class="s-value">${c.stats.patk}</span></div>
    <div class="stat-item"><span class="s-label">Маг.Атк</span><span class="s-value">${c.stats.matk}</span></div>
    <div class="stat-item"><span class="s-label">Физ.Защ</span><span class="s-value">${c.stats.pdef}</span></div>
    <div class="stat-item"><span class="s-label">Маг.Защ</span><span class="s-value">${c.stats.mdef}</span></div>
    <div class="stat-item"><span class="s-label">Крит</span><span class="s-value">${c.stats.crit}%</span></div>
    <div class="stat-item"><span class="s-label">Уклон</span><span class="s-value">${c.stats.evasion}%</span></div>
  `;
  el.previewDesc.textContent = c.desc;
  el.previewSkills.innerHTML = '';
  c.skills.forEach(sk => {
    const d = document.createElement('div');
    d.className = 'skill-preview';
    d.innerHTML = `
      <div class="sp-icon">${sk.icon}</div>
      <div class="sp-body">
        <div class="sp-name">${sk.name}</div>
        <div class="sp-meta">MP: ${sk.mp} · Перезарядка: ${sk.cd} сек</div>
        <div class="sp-desc">${sk.desc}</div>
      </div>
    `;
    el.previewSkills.appendChild(d);
  });
}

function renderOpponentSelector() {
  el.opponentSelector.innerHTML = '';
  const options = [{ id: 'random', label: '🎲 Случайный' }];
  CLASS_ORDER.forEach(id => {
    options.push({ id, label: CLASSES[id].name });
  });
  options.forEach(o => {
    const chip = document.createElement('div');
    chip.className = 'chip' + (o.id === S.selectedEnemy ? ' selected' : '');
    chip.textContent = o.label;
    chip.addEventListener('click', () => {
      Sound.playClick();
      S.selectedEnemy = o.id;
      renderOpponentSelector();
    });
    el.opponentSelector.appendChild(chip);
  });
}

function renderArenaSelector() {
  el.arenaSelector.innerHTML = '';
  const options = [{ id: 'random', label: '🎲 Случайная' }];
  ARENA_ORDER.forEach(id => {
    options.push({ id, label: ARENAS[id].name });
  });
  options.forEach(o => {
    const chip = document.createElement('div');
    chip.className = 'chip' + (o.id === S.selectedArena ? ' selected' : '');
    chip.textContent = o.label;
    chip.addEventListener('click', () => {
      Sound.playClick();
      S.selectedArena = o.id;
      renderArenaSelector();
    });
    el.arenaSelector.appendChild(chip);
  });
}

function updatePoints() {
  el.pointsValue.textContent = S.points;
}

/* ============ БОЙ: СОЗДАНИЕ БОЙЦА ============ */
function createFighter(clsId, isPlayer) {
  const c = CLASSES[clsId];
  return {
    cls: c,
    isPlayer,
    hp: c.stats.hp,
    maxHp: c.stats.hp,
    cp: c.stats.cp,
    maxCp: c.stats.cp,
    mp: c.stats.mp,
    maxMp: c.stats.mp,
    buffs: [],
    debuffs: [],
    cooldowns: [0, 0, 0, 0],
    attackTimer: 0,
    stunTimer: 0,
    hidden: false,
    charges: 0,
    alive: true,
    x: 200, y: isPlayer ? 340 : 60,
    baseX: 200,
    baseY: isPlayer ? 340 : 60,
    facing: isPlayer ? -1 : 1,
    potions: { cp: 5, hp: 5 },
    potionCd: 0,
    aiTimer: 0.8,
    hitFlash: 0,
    attackAnim: 0,
    attackAnimType: null,
    _preHideX: undefined,
    _preHideY: undefined,
    damageDealt: 0,
    damageTaken: 0,
    healingDone: 0
  };
}

/* ============ ХАРАКТЕРИСТИКИ С УЧЁТОМ БАФФОВ ============ */
function getStat(unit, stat) {
  const base = unit.cls.stats[stat] || 0;
  let mult = 1;
  let flat = 0;
  const all = [...unit.buffs, ...unit.debuffs];
  for (const b of all) {
    if (b.stat === stat) {
      if (b.type === 'mult') mult *= b.value;
      else if (b.type === 'flat') flat += b.value;
    }
  }
  return Math.max(0, base * mult + flat);
}

function getReflect(unit) {
  let total = 0;
  for (const b of unit.buffs) {
    if (b.stat === 'reflect') total += b.value;
  }
  return total;
}

function getVampirism(unit) {
  let total = 0;
  for (const b of unit.buffs) {
    if (b.stat === 'vampirism') total += b.value;
  }
  return total;
}

function isStunned(unit) { return unit.stunTimer > 0; }
function isRooted(unit) { return unit.debuffs.some(d => d.stat === 'root'); }

/* ============ УКРЫТИЕ: ХЕЛПЕРЫ ============ */
function hideUnit(unit, arena) {
  if (isRooted(unit)) return false;
  const obs = arena.obstacles;
  if (!obs || obs.length === 0) return false;
  let best = obs[0], bestD = Infinity;
  for (const o of obs) {
    const d = Math.hypot(o.x - unit.x, o.y - unit.y);
    if (d < bestD) { bestD = d; best = o; }
  }
  unit._preHideX = unit.x;
  unit._preHideY = unit.y;
  unit.hidden = true;
  unit.x = best.x;
  if (unit.isPlayer) {
    unit.y = best.y + best.r + 10;
  } else {
    unit.y = best.y - best.r - 10;
  }
  return true;
}

function unhideUnit(unit) {
  unit.hidden = false;
  if (unit._preHideX !== undefined && unit._preHideY !== undefined) {
    unit.x = unit._preHideX;
    unit.y = unit._preHideY;
  } else {
    unit.x = unit.baseX;
    unit.y = unit.baseY;
  }
  unit._preHideX = undefined;
  unit._preHideY = undefined;
}

/* ============ БОЙ: РАСЧЁТ УРОНА ============ */
function calcPhysicalDamage(attacker, target, power) {
  const atk = power != null ? power : getStat(attacker, 'patk');
  const def = getStat(target, 'pdef');
  let dmg = atk * rand(0.9, 1.15) - def * 0.45;
  dmg = Math.max(8, dmg);
  const critChance = getStat(attacker, 'crit') / 100;
  const isCrit = Math.random() < critChance;
  if (isCrit) dmg *= 2;
  const eva = getStat(target, 'evasion') / 100;
  if (Math.random() < eva * 0.5) {
    return { damage: 0, crit: false, miss: true };
  }
  return { damage: Math.round(dmg), crit: isCrit, miss: false };
}

function calcMagicDamage(attacker, target, power) {
  const atk = power != null ? power : getStat(attacker, 'matk');
  const def = getStat(target, 'mdef');
  let dmg = atk * rand(0.9, 1.15) - def * 0.45;
  dmg = Math.max(8, dmg);
  const critChance = getStat(attacker, 'crit') / 100 * 0.7;
  const isCrit = Math.random() < critChance;
  if (isCrit) dmg *= 2;
  return { damage: Math.round(dmg), crit: isCrit, miss: false };
}

/* ============ ПРИМЕНЕНИЕ УРОНА (CP-ПЕРВЫМ) ============ */
function applyDamage(attacker, target, dmg, isCrit, isMagic) {
  if (dmg <= 0) return;

  // Укрытие даёт шанс уклонения от дальних атак
  if (target.hidden && attacker.cls.rangeType === 'ranged') {
    if (Math.random() < 0.7) {
      addFloater(target.x, target.y - 30, 'УКЛОН', '#88aaff', false);
      addLog(`${target.cls.name} уклоняется из-за укрытия!`, 'system');
      return;
    }
  }

  // === МЕХАНИКА CP-ПЕРВЫМ (как в Lineage 2) ===
  let remaining = dmg;
  let cpDmg = 0;
  let hpDmg = 0;

  if (target.cp > 0) {
    cpDmg = Math.min(target.cp, remaining);
    target.cp -= cpDmg;
    remaining -= cpDmg;
  }
  if (remaining > 0) {
    hpDmg = remaining;
    target.hp = Math.max(0, target.hp - hpDmg);
  }

  target.damageTaken += dmg;
  attacker.damageDealt += dmg;
  target.hitFlash = 0.15;

  // Вампиризм атакующего
  const vamp = getVampirism(attacker);
  if (vamp > 0) {
    const heal = Math.round(dmg * vamp);
    attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
    attacker.healingDone += heal;
    addFloater(attacker.x, attacker.y - 30, '+' + heal, '#88ff88', false);
  }

  // Отражение урона цели (идёт напрямую в HP — как в L2)
  const refl = getReflect(target);
  if (refl > 0 && attacker.alive) {
    const rDmg = Math.round(dmg * refl);
    attacker.hp = Math.max(0, attacker.hp - rDmg);
    attacker.damageTaken += rDmg;
    addFloater(attacker.x, attacker.y - 30, 'Отраж: ' + rDmg, '#ddaaff', false);
    if (attacker.hp <= 0 && attacker.alive) {
      attacker.alive = false;
    }
  }

  // Визуал урона
  let floaterText;
  if (cpDmg > 0 && hpDmg > 0) {
    floaterText = '−' + cpDmg + 'CP, −' + hpDmg;
  } else if (cpDmg > 0) {
    floaterText = '−' + cpDmg + ' CP';
  } else {
    floaterText = '−' + hpDmg;
  }
  if (isCrit) floaterText = '✦ ' + floaterText;

  const color = isCrit ? '#ffdd66' : (hpDmg > 0 ? '#ff7777' : '#ffdd66');
  addFloater(target.x, target.y - 20, floaterText, color, isCrit);
  addParticles(target.x, target.y, isMagic ? '#88aaff' : '#ffaa66', isCrit ? 14 : 8);
  S.shake = isCrit ? 8 : 4;

  if (isCrit) Sound.playCrit(); else Sound.playHit();

  if (isCrit) {
    addLog(`⚡ КРИТ! ${attacker.cls.name} → ${target.cls.name}: ${dmg}`, 'crit');
  } else {
    addLog(`${attacker.cls.name} → ${target.cls.name}: ${dmg}`, 'dmg');
  }

  if (target.hp <= 0 && target.alive) {
    target.alive = false;
  }
}

/* ============ ПРИМЕНЕНИЕ УМЕНИЯ ============ */
function useSkill(actor, target, skillIdx) {
  if (!actor.alive || isStunned(actor)) return false;
  const skill = actor.cls.skills[skillIdx];
  if (!skill) return false;
  if (actor.cooldowns[skillIdx] > 0) return false;
  if (actor.mp < skill.mp) return false;

  actor.mp -= skill.mp;
  actor.cooldowns[skillIdx] = skill.cd;
  const sx = actor.x, sy = actor.y;
  const tx = target.x, ty = target.y;

  switch (skill.type) {
    case 'heal': {
      const amount = skill.power;
      const actual = Math.min(amount, actor.maxHp - actor.hp);
      actor.hp += actual;
      actor.healingDone += actual;
      addFloater(sx, sy - 30, '+' + actual, '#88ff88', true);
      addParticles(sx, sy, '#88ff88', 10);
      Sound.playHeal();
      addLog(`${actor.cls.name} лечится на ${actual} HP`, 'heal');
      break;
    }
    case 'buff_heal': {
      const heal = Math.round(actor.maxHp * skill.power);
      const actual = Math.min(heal, actor.maxHp - actor.hp);
      actor.hp += actual;
      actor.healingDone += actual;
      addFloater(sx, sy - 30, '+' + actual, '#88ff88', true);
      skill.buffs.forEach(b => addBuff(actor, b, skill.duration));
      Sound.playHeal();
      addLog(`${actor.cls.name}: ${skill.name}`, 'buff');
      break;
    }
    case 'buff': {
      skill.buffs.forEach(b => addBuff(actor, b, skill.duration));
      Sound.playMagic();
      addParticles(sx, sy, '#88ddff', 8);
      addFloater(sx, sy - 30, skill.name, '#88ddff', false);
      addLog(`${actor.cls.name}: ${skill.name}`, 'buff');
      break;
    }
    case 'debuff': {
      skill.debuffs.forEach(d => {
        addDebuff(target, d, skill.duration);
        // root сбрасывает таймер автоатаки у цели
        if (d.stat === 'root') {
          target.attackTimer = 0;
        }
      });
      Sound.playMagic();
      addParticles(tx, ty, '#aa66ff', 8);
      addFloater(tx, ty - 30, skill.name, '#aa66ff', false);
      addLog(`${actor.cls.name} → ${target.cls.name}: ${skill.name}`, 'buff');
      break;
    }
    case 'damage_phys': {
      const r = calcPhysicalDamage(actor, target, skill.power);
      if (r.miss) { addLog(`${target.cls.name} уклоняется!`, 'system'); break; }
      applyDamage(actor, target, r.damage, r.crit, false);
      break;
    }
    case 'damage_magic': {
      const r = calcMagicDamage(actor, target, skill.power);
      applyDamage(actor, target, r.damage, r.crit, true);
      break;
    }
    case 'damage_charge': {
      const charges = Math.max(1, actor.charges);
      const power = skill.power * charges;
      actor.charges = 0;
      const r = calcPhysicalDamage(actor, target, power);
      if (r.miss) { addLog(`${target.cls.name} уклоняется!`, 'system'); break; }
      applyDamage(actor, target, r.damage, r.crit, false);
      break;
    }
    case 'damage_magic_heal': {
      const r = calcMagicDamage(actor, target, skill.power);
      applyDamage(actor, target, r.damage, r.crit, true);
      if (!r.miss) {
        const heal = Math.round(r.damage * skill.healPct);
        const actual = Math.min(heal, actor.maxHp - actor.hp);
        actor.hp += actual;
        actor.healingDone += actual;
        addFloater(sx, sy - 30, '+' + actual, '#88ff88', false);
      }
      break;
    }
    case 'dot_magic': {
      for (let i = 0; i < skill.ticks; i++) {
        const delay = i * skill.interval * 1000;
        setTimeout(() => {
          if (!S.battle || S.battle.ended) return;
          if (!actor.alive || !target.alive) return;
          const r = calcMagicDamage(actor, target, skill.power);
          applyDamage(actor, target, r.damage, r.crit, true);
        }, delay);
      }
      addLog(`${actor.cls.name}: ${skill.name} (${skill.ticks} тика)`, 'buff');
      break;
    }
    case 'stun': {
      const r = calcPhysicalDamage(actor, target, skill.power);
      if (!r.miss) applyDamage(actor, target, r.damage, r.crit, false);
      target.stunTimer = skill.duration;
      addFloater(tx, ty - 40, 'ОГЛУШЕНИЕ', '#ffdd66', true);
      Sound.playStun();
      addLog(`${target.cls.name} оглушён на ${skill.duration} сек!`, 'system');
      break;
    }
    case 'dispel': {
      const count = target.buffs.length;
      target.buffs = [];
      addFloater(tx, ty - 40, 'Снято: ' + count, '#ffaa66', false);
      Sound.playMagic();
      addLog(`Снято баффов с ${target.cls.name}: ${count}`, 'buff');
      break;
    }
    case 'cleanse': {
      const count = actor.debuffs.length;
      actor.debuffs = [];
      addFloater(sx, sy - 40, 'Очищено: ' + count, '#88ff88', false);
      Sound.playHeal();
      addLog(`${actor.cls.name} снимает дебаффы (${count})`, 'heal');
      break;
    }
    case 'charge': {
      actor.charges = Math.min(3, actor.charges + 1);
      addFloater(sx, sy - 30, 'Заряд: ' + actor.charges, '#ffdd66', false);
      Sound.playClick();
      addLog(`${actor.cls.name}: заряд духа (${actor.charges}/3)`, 'buff');
      break;
    }
    case 'frenzy': {
      if (actor.hp / actor.maxHp < 0.5) {
        addBuff(actor, { stat: 'patk', type: 'mult', value: 1.5 }, skill.duration);
        addFloater(sx, sy - 30, 'БЕШЕНСТВО!', '#ff6644', true);
        Sound.playCrit();
        addLog(`${actor.cls.name} впадает в бешенство!`, 'buff');
      } else {
        addLog(`${actor.cls.name}: HP слишком высоко для бешенства`, 'system');
        actor.cooldowns[skillIdx] = 3;
      }
      break;
    }
    case 'restore_cp': {
      const amount = Math.min(skill.power, actor.maxCp - actor.cp);
      actor.cp += amount;
      addFloater(sx, sy - 30, '+' + amount + ' CP', '#ffdd66', false);
      Sound.playHeal();
      addLog(`${actor.cls.name} восстанавливает ${amount} CP`, 'heal');
      break;
    }
    case 'lethal': {
      const r = calcPhysicalDamage(actor, target, skill.power);
      if (!r.miss) {
        if (Math.random() < 0.3) {
          addFloater(tx, ty - 40, 'МГНОВЕННАЯ СМЕРТЬ', '#ff3366', true);
          addLog(`${target.cls.name} убит мгновенно!`, 'crit');
          target.hp = 0;
          target.cp = 0;
          target.alive = false;
          Sound.playCrit();
        } else {
          applyDamage(actor, target, r.damage, r.crit, false);
        }
      }
      break;
    }
  }
  return true;
}

function addBuff(unit, buff, duration) {
  const existing = unit.buffs.find(b => b.stat === buff.stat && b.type === buff.type);
  if (existing) {
    existing.timeLeft = duration;
    existing.value = buff.value;
  } else {
    unit.buffs.push({ ...buff, timeLeft: duration, duration });
  }
}

function addDebuff(unit, debuff, duration) {
  const existing = unit.debuffs.find(b => b.stat === debuff.stat && b.type === debuff.type);
  if (existing) {
    existing.timeLeft = duration;
    existing.value = debuff.value;
  } else {
    unit.debuffs.push({ ...debuff, timeLeft: duration, duration });
  }
}

/* ============ ПОТИОНЫ ============ */
function usePotion(unit, type) {
  if (unit.potionCd > 0 || !unit.alive) return false;
  if (type === 'cp') {
    if (unit.potions.cp <= 0 || unit.cp >= unit.maxCp) return false;
    unit.potions.cp--;
    unit.cp = Math.min(unit.maxCp, unit.cp + 300);
    addFloater(unit.x, unit.y - 30, '+300 CP', '#ffdd66', false);
    Sound.playHeal();
    addLog(`${unit.cls.name}: CP зелье (+300)`, 'heal');
  } else if (type === 'hp') {
    if (unit.potions.hp <= 0 || unit.hp >= unit.maxHp) return false;
    unit.potions.hp--;
    const heal = Math.min(600, unit.maxHp - unit.hp);
    unit.hp += heal;
    unit.healingDone += heal;
    addFloater(unit.x, unit.y - 30, '+' + heal, '#88ff88', true);
    addParticles(unit.x, unit.y, '#88ff88', 10);
    Sound.playHeal();
    addLog(`${unit.cls.name}: зелье HP (+${heal})`, 'heal');
  }
  unit.potionCd = 1.5;
  return true;
}

/* ============ ЛОГ ============ */
function addLog(text, type) {
  if (!S.battle) return;
  const d = document.createElement('div');
  d.className = 'log-entry' + (type ? ' ' + type : '');
  d.textContent = text;
  el.logPanel.appendChild(d);
  while (el.logPanel.children.length > 30) {
    el.logPanel.removeChild(el.logPanel.firstChild);
  }
  el.logPanel.scrollTop = el.logPanel.scrollHeight;
}

/* ============ ВИЗУАЛЬНЫЕ ЭФФЕКТЫ ============ */
function addFloater(x, y, text, color, big) {
  S.floaters.push({ x, y, text: String(text), color, big, life: 1.1, maxLife: 1.1, vy: -50 });
}

function addParticles(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const ang = rand(0, Math.PI * 2);
    const spd = rand(40, 140);
    S.particles.push({
      x, y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      life: rand(0.3, 0.7),
      maxLife: 0.7,
      color,
      size: rand(2, 5)
    });
  }
}

/* ============ БОЙ: ТИК ============ */
function battleTick(dt) {
  const b = S.battle;
  if (!b) return;
  if (!b.player.alive || !b.enemy.alive) return;

  S.animT += dt;

  for (const u of [b.player, b.enemy]) {
    if (u.stunTimer > 0) u.stunTimer = Math.max(0, u.stunTimer - dt);
    if (u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - dt);
    if (u.attackAnim > 0) u.attackAnim = Math.max(0, u.attackAnim - dt);
    if (u.potionCd > 0) u.potionCd = Math.max(0, u.potionCd - dt);
    for (let i = 0; i < 4; i++) {
      if (u.cooldowns[i] > 0) u.cooldowns[i] = Math.max(0, u.cooldowns[i] - dt);
    }
    // Пассивная регенерация MP (5/сек)
    if (u.alive) {
      u.mp = Math.min(u.maxMp, u.mp + MP_REGEN_PER_SEC * dt);
    }
    // Баффы/дебаффы
    u.buffs = u.buffs.filter(bf => {
      bf.timeLeft -= dt;
      return bf.timeLeft > 0;
    });
    u.debuffs = u.debuffs.filter(df => {
      df.timeLeft -= dt;
      return df.timeLeft > 0;
    });
  }

  autoAttackUpdate(b.player, b.enemy, dt);
  autoAttackUpdate(b.enemy, b.player, dt);

  if (b.enemy.alive && !b.enemy.isPlayer) {
    enemyAI(dt);
  }

  if (!b.enemy.alive || !b.player.alive) {
    endBattle();
  }
}

function autoAttackUpdate(attacker, target, dt) {
  if (!attacker.alive || !target.alive) return;
  if (isStunned(attacker)) return;
  // Root: обездвижен — не атакует, таймер сброшен
  if (isRooted(attacker)) {
    attacker.attackTimer = 0;
    return;
  }
  if (attacker.hidden) return;

  const aspd = getStat(attacker, 'aspd');
  const interval = 1 / Math.max(0.3, aspd);
  attacker.attackTimer += dt;
  if (attacker.attackTimer >= interval) {
    attacker.attackTimer = 0;
    const isMagic = attacker.cls.rangeType === 'ranged' && attacker.cls.stats.matk > attacker.cls.stats.patk;
    let r;
    if (isMagic) {
      r = calcMagicDamage(attacker, target, null);
    } else {
      r = calcPhysicalDamage(attacker, target, null);
    }
    attacker.attackAnim = 0.25;
    attacker.attackAnimType = attacker.cls.rangeType;
    if (r.miss) {
      addFloater(target.x, target.y - 30, 'УКЛОН', '#88aaff', false);
      addLog(`${target.cls.name} уклоняется`, 'system');
    } else {
      applyDamage(attacker, target, r.damage, r.crit, isMagic);
    }
  }
}

/* ============ ИИ ПРОТИВНИКА ============ */
function enemyAI(dt) {
  const e = S.battle.enemy;
  const p = S.battle.player;
  if (!e.alive || !p.alive) return;
  if (isStunned(e)) return;

  e.aiTimer -= dt;
  if (e.aiTimer > 0) return;
  e.aiTimer = rand(0.5, 0.9);

  const hpPct = e.hp / e.maxHp;
  const cpPct = e.cp / e.maxCp;
  const arena = S.battle.arena;
  const hasObstacles = arena.obstacles.length > 0;
  const rooted = isRooted(e);

  // 1. Лечение при низком HP
  if (hpPct < 0.45) {
    for (let i = 0; i < 4; i++) {
      const sk = e.cls.skills[i];
      if ((sk.type === 'heal' || sk.type === 'buff_heal') && e.cooldowns[i] <= 0 && e.mp >= sk.mp) {
        useSkill(e, p, i);
        return;
      }
    }
    if (e.potions.hp > 0 && e.hp < e.maxHp * 0.5 && e.potionCd <= 0) {
      usePotion(e, 'hp');
      return;
    }
  }

  // 2. CP зелье
  if (cpPct < 0.4 && e.potions.cp > 0 && e.potionCd <= 0) {
    usePotion(e, 'cp');
    return;
  }

  // 3. Баффы в начале боя
  if (S.battle.time < 6) {
    for (let i = 0; i < 4; i++) {
      const sk = e.cls.skills[i];
      if (sk.type === 'buff' && e.cooldowns[i] <= 0 && e.mp >= sk.mp) {
        useSkill(e, p, i);
        return;
      }
    }
  }

  // 4. Дебаффы
  if (p.debuffs.length < 2) {
    for (let i = 0; i < 4; i++) {
      const sk = e.cls.skills[i];
      if (sk.type === 'debuff' && e.cooldowns[i] <= 0 && e.mp >= sk.mp) {
        useSkill(e, p, i);
        return;
      }
    }
  }

  // 5. Атакующие умения
  const dmgSkills = [];
  for (let i = 0; i < 4; i++) {
    const sk = e.cls.skills[i];
    if ((sk.type === 'damage_phys' || sk.type === 'damage_magic' || sk.type === 'damage_magic_heal' ||
         sk.type === 'damage_charge' || sk.type === 'stun' || sk.type === 'dot_magic' || sk.type === 'lethal') &&
        e.cooldowns[i] <= 0 && e.mp >= sk.mp) {
      dmgSkills.push(i);
    }
  }
  if (dmgSkills.length > 0) {
    const idx = pick(dmgSkills);
    useSkill(e, p, idx);
    return;
  }

  // 6. Зарядка духа для гладиатора
  if (e.cls.id === 'gladiator' && e.charges < 3) {
    if (e.cooldowns[0] <= 0 && e.mp >= e.cls.skills[0].mp) {
      useSkill(e, p, 0);
      return;
    }
  }

  // 7. Укрытие (только если есть препятствия и не обездвижен)
  if (hasObstacles && !rooted) {
    if (p.cls.rangeType === 'ranged' && e.cls.rangeType === 'melee' && !e.hidden) {
      if (Math.random() < 0.35) {
        if (hideUnit(e, arena)) {
          addLog(`${e.cls.name} укрывается за препятствием!`, 'system');
          return;
        }
      }
    }
    if (e.hidden && p.cls.rangeType === 'melee') {
      if (Math.random() < 0.7) {
        unhideUnit(e);
        addLog(`${e.cls.name} выходит из укрытия`, 'system');
        return;
      }
    }
  }
}

/* ============ НАЧАЛО БОЯ ============ */
function startBattle() {
  Sound.init();
  Sound.resume();
  Sound.startMusic();

  let enemyId = S.selectedEnemy;
  if (enemyId === 'random') {
    enemyId = pick(CLASS_ORDER.filter(id => id !== S.selectedClass));
  }
  let arenaId = S.selectedArena;
  if (arenaId === 'random') arenaId = pick(ARENA_ORDER);

  const player = createFighter(S.selectedClass, true);
  const enemy = createFighter(enemyId, false);
  const arena = ARENAS[arenaId];

  player.x = 200; player.y = 340;
  player.baseX = 200; player.baseY = 340;
  enemy.x = 200; enemy.y = 60;
  enemy.baseX = 200; enemy.baseY = 60;

  S.battle = {
    player, enemy, arena,
    time: 0,
    ended: false,
    result: null
  };

  S.floaters = [];
  S.particles = [];
  S.shake = 0;
  S.animT = 0;

  el.logPanel.innerHTML = '';
  addLog(`⚔ Бой начался! ${player.cls.name} против ${enemy.cls.name}`, 'system');
  addLog(`Арена: ${arena.name}`, 'system');

  el.enemyName.textContent = enemy.cls.name + ' / ' + enemy.cls.subtitle;
  el.enemyRole.textContent = enemy.cls.role;
  el.playerName.textContent = player.cls.name + ' / ' + player.cls.subtitle;
  el.playerRole.textContent = player.cls.role;
  el.arenaName.textContent = arena.name;

  for (let i = 0; i < 4; i++) {
    const btn = el.skillBtns[i];
    const sk = player.cls.skills[i];
    btn.querySelector('.skill-name').textContent = sk.name;
    btn.querySelector('.skill-mp').textContent = sk.mp + ' MP';
  }

  el.hideBtn.classList.remove('active');

  switchScreen('battle');
  updateBattleHUD();
  S.lastTime = performance.now();
  if (S.rafId) cancelAnimationFrame(S.rafId);
  S.rafId = requestAnimationFrame(loop);
}

function loop(now) {
  if (S.screen !== 'battle') return;
  const dt = Math.min(0.1, (now - S.lastTime) / 1000);
  S.lastTime = now;

  if (S.battle && !S.battle.ended) {
    S.battle.time += dt;
    battleTick(dt);
  }

  updateBattleHUD();
  updateFloaters(dt);
  updateParticles(dt);
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 40);
  drawArena();

  S.rafId = requestAnimationFrame(loop);
}

/* ============ ОБНОВЛЕНИЕ HUD ============ */
function updateBattleHUD() {
  const b = S.battle;
  if (!b) return;
  const { player, enemy, arena } = b;

  setBar(el.enemyCpFill, el.enemyCpText, enemy.cp, enemy.maxCp, true);
  setBar(el.enemyHpFill, el.enemyHpText, enemy.hp, enemy.maxHp, true);

  setBar(el.playerCpFill, el.playerCpText, player.cp, player.maxCp, true);
  setBar(el.playerHpFill, el.playerHpText, player.hp, player.maxHp, true);
  setBar(el.playerMpFill, el.playerMpText, player.mp, player.maxMp, true);

  renderBuffRow(el.enemyBuffs, enemy);
  renderBuffRow(el.playerBuffs, player);

  for (let i = 0; i < 4; i++) {
    const btn = el.skillBtns[i];
    const sk = player.cls.skills[i];
    const cd = player.cooldowns[i];
    const canUse = player.alive && cd <= 0 && player.mp >= sk.mp && !isStunned(player);
    btn.disabled = !canUse;
    btn.classList.toggle('on-cd', cd > 0);
    btn.classList.toggle('no-mp', player.mp < sk.mp);
    const cdEl = btn.querySelector('.skill-cd');
    if (cd > 0) {
      cdEl.textContent = Math.ceil(cd) + 'с';
    } else {
      cdEl.textContent = '';
    }
  }

  el.cpPotionCount.textContent = player.potions.cp;
  el.hpPotionCount.textContent = player.potions.hp;
  el.cpPotionBtn.disabled = player.potions.cp <= 0 || player.cp >= player.maxCp || player.potionCd > 0 || !player.alive;
  el.hpPotionBtn.disabled = player.potions.hp <= 0 || player.hp >= player.maxHp || player.potionCd > 0 || !player.alive;

  // === ЛОГИКА КНОПКИ УКРЫТИЯ ===
  const hasObstacles = arena.obstacles.length > 0;
  const playerRooted = isRooted(player);

  if (!hasObstacles) {
    el.hideBtn.disabled = true;
    el.hideBtn.textContent = '🛡 Нет укрытий';
    el.hideBtn.classList.remove('active');
  } else if (!player.alive) {
    el.hideBtn.disabled = true;
    el.hideBtn.classList.toggle('active', player.hidden);
    el.hideBtn.textContent = '🛡 Укрытие';
  } else if (playerRooted) {
    el.hideBtn.disabled = true;
    el.hideBtn.classList.toggle('active', player.hidden);
    el.hideBtn.textContent = player.hidden ? '⚔ Обездвижен' : '🛡 Обездвижен';
  } else {
    el.hideBtn.disabled = false;
    el.hideBtn.classList.toggle('active', player.hidden);
    el.hideBtn.textContent = player.hidden ? '⚔ Выйти' : '🛡 Укрытие';
  }
}

function setBar(fillEl, textEl, val, max, showText) {
  const pct = clamp(val / max, 0, 1) * 100;
  fillEl.style.width = pct + '%';
  if (showText) {
    textEl.textContent = Math.round(val) + '/' + Math.round(max);
  }
}

function renderBuffRow(container, unit) {
  container.innerHTML = '';
  unit.buffs.forEach(b => {
    const d = document.createElement('div');
    d.className = 'buff-tag';
    d.textContent = buffLabel(b) + ' ' + Math.ceil(b.timeLeft) + 'с';
    container.appendChild(d);
  });
  unit.debuffs.forEach(b => {
    const d = document.createElement('div');
    d.className = 'buff-tag debuff';
    d.textContent = debuffLabel(b) + ' ' + Math.ceil(b.timeLeft) + 'с';
    container.appendChild(d);
  });
}

function buffLabel(b) {
  const map = {
    reflect: 'Отраж',
    pdef: 'Защ+',
    mdef: 'МагЗащ+',
    crit: 'Крит+',
    evasion: 'Уклон+',
    vampirism: 'Вампир',
    patk: 'Атк+',
    aspd: 'Скор+'
  };
  return map[b.stat] || b.stat;
}
function debuffLabel(b) {
  const map = {
    aspd: 'Скор-',
    cspd: 'Каст-',
    pdef: 'Защ-',
    mdef: 'МагЗащ-',
    patk: 'Атк-',
    matk: 'МагАтк-',
    root: 'Обездвиж'
  };
  return map[b.stat] || b.stat;
}

/* ============ РИСОВАНИЕ ============ */
function drawArena() {
  const ctx = el.ctx;
  const W = 400, H = 400;
  const b = S.battle;
  if (!b) return;

  ctx.save();
  if (S.shake > 0) {
    ctx.translate(rand(-S.shake, S.shake), rand(-S.shake, S.shake));
  }

  const bgGrad = ctx.createRadialGradient(200, 200, 30, 200, 200, 250);
  bgGrad.addColorStop(0, '#2a2a2a');
  bgGrad.addColorStop(0.5, '#1a1a1a');
  bgGrad.addColorStop(1, '#0a0a0a');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  ctx.beginPath();
  ctx.arc(200, 200, 180, 0, Math.PI * 2);
  const floorGrad = ctx.createRadialGradient(200, 200, 20, 200, 200, 180);
  floorGrad.addColorStop(0, '#3a3a44');
  floorGrad.addColorStop(0.7, '#252530');
  floorGrad.addColorStop(1, '#15151c');
  ctx.fillStyle = floorGrad;
  ctx.fill();
  ctx.strokeStyle = '#5a5a6a';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(200, 200, 165, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(184,148,74,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();

  drawObstacles(ctx, b.arena);

  const p = b.player, e = b.enemy;
  drawFighter(ctx, e, false);
  drawFighter(ctx, p, true);

  drawParticles(ctx);
  drawFloaters(ctx);

  const vig = ctx.createRadialGradient(200, 200, 100, 200, 200, 260);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.7)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  ctx.restore();
}

function drawObstacles(ctx, arena) {
  if (!arena) return;
  arena.obstacles.forEach(o => {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(o.x + 4, o.y + 6, o.r, o.r * 0.4, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fill();
    ctx.restore();

    if (o.type === 'pillar') {
      const g = ctx.createRadialGradient(o.x - o.r * 0.3, o.y - o.r * 0.3, 4, o.x, o.y, o.r);
      g.addColorStop(0, '#8a8a94');
      g.addColorStop(0.6, '#5a5a64');
      g.addColorStop(1, '#3a3a44');
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = '#2a2a34';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.save();
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.r - 3, 0, Math.PI * 2);
      ctx.clip();
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(o.x + i * 8, o.y - o.r);
        ctx.lineTo(o.x + i * 8, o.y + o.r);
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();
    } else if (o.type === 'fountain') {
      const g = ctx.createRadialGradient(o.x, o.y, 6, o.x, o.y, o.r);
      g.addColorStop(0, '#4a6a8a');
      g.addColorStop(0.4, '#2a4a6a');
      g.addColorStop(1, '#1a2a3a');
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = '#6a8aaa';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.save();
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.r - 6, 0, Math.PI * 2);
      ctx.clip();
      const t = S.animT;
      for (let i = 0; i < 3; i++) {
        const rr = (o.r - 10) * (0.4 + 0.2 * i);
        const off = Math.sin(t * 1.5 + i) * 3;
        ctx.beginPath();
        ctx.arc(o.x + off, o.y + off * 0.5, rr, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(120,180,220,${0.3 - i * 0.08})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.r * 0.28, 0, Math.PI * 2);
      ctx.fillStyle = '#7a8a9a';
      ctx.fill();
      ctx.strokeStyle = '#3a4a5a';
      ctx.lineWidth = 2;
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const a = (S.animT * 2 + i * 2.09) % (Math.PI * 2);
        const rad = o.r * 0.3 + Math.sin(S.animT * 3 + i) * 3;
        ctx.beginPath();
        ctx.arc(o.x + Math.cos(a) * rad, o.y + Math.sin(a) * rad * 0.5, 2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(160,210,240,0.7)';
        ctx.fill();
      }
    } else if (o.type === 'gargoyle') {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(o.x, o.y + o.r * 0.4, o.r * 0.9, o.r * 0.3, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#4a4a54';
      ctx.fill();
      ctx.restore();
      const g = ctx.createRadialGradient(o.x - 8, o.y - 8, 4, o.x, o.y, o.r);
      g.addColorStop(0, '#6a6a74');
      g.addColorStop(0.5, '#3a3a44');
      g.addColorStop(1, '#1a1a24');
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.r * 0.75, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = '#1a1a24';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(o.x - o.r * 0.7, o.y - o.r * 0.2);
      ctx.lineTo(o.x - o.r * 1.1, o.y - o.r * 0.7);
      ctx.lineTo(o.x - o.r * 0.5, o.y - o.r * 0.5);
      ctx.closePath();
      ctx.fillStyle = '#2a2a34';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(o.x + o.r * 0.7, o.y - o.r * 0.2);
      ctx.lineTo(o.x + o.r * 1.1, o.y - o.r * 0.7);
      ctx.lineTo(o.x + o.r * 0.5, o.y - o.r * 0.5);
      ctx.closePath();
      ctx.fillStyle = '#2a2a34';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(o.x - o.r * 0.2, o.y - o.r * 0.1, 3, 0, Math.PI * 2);
      ctx.arc(o.x + o.r * 0.2, o.y - o.r * 0.1, 3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,80,80,0.9)';
      ctx.fill();
      const eyeG = ctx.createRadialGradient(o.x, o.y - o.r * 0.1, 2, o.x, o.y - o.r * 0.1, 15);
      eyeG.addColorStop(0, 'rgba(255,80,80,0.4)');
      eyeG.addColorStop(1, 'rgba(255,80,80,0)');
      ctx.beginPath();
      ctx.arc(o.x, o.y - o.r * 0.1, 15, 0, Math.PI * 2);
      ctx.fillStyle = eyeG;
      ctx.fill();
    }
  });
}

function drawFighter(ctx, unit, isPlayer) {
  if (!unit) return;
  const x = unit.x, y = unit.y;
  const c = unit.cls;
  const baseR = 20;
  const r = unit.hidden ? baseR * 0.85 : baseR;

  ctx.save();
  if (unit.hidden) ctx.globalAlpha = 0.65;

  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.8, r * 1.1, r * 0.4, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fill();

  if (unit.hitFlash > 0) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.5);
    g.addColorStop(0, 'rgba(255,100,100,0.6)');
    g.addColorStop(1, 'rgba(255,100,100,0)');
    ctx.beginPath();
    ctx.arc(x, y, r * 2.5, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
  }

  const bodyG = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 3, x, y, r);
  bodyG.addColorStop(0, lighten(c.color, 40));
  bodyG.addColorStop(0.6, c.color);
  bodyG.addColorStop(1, darken(c.color, 50));
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = bodyG;
  ctx.fill();
  ctx.strokeStyle = darken(c.color, 60);
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.font = '16px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 2;
  ctx.strokeText(c.icon, x, y + 1);
  ctx.fillText(c.icon, x, y + 1);

  if (unit.attackAnim > 0 && !unit.hidden) {
    const t = 1 - unit.attackAnim / 0.25;
    const enemy = isPlayer ? S.battle.enemy : S.battle.player;
    if (c.rangeType === 'melee') {
      const ang = Math.atan2(enemy.y - y, enemy.x - x);
      ctx.beginPath();
      ctx.arc(x, y, r + 12, ang - 0.8 + t * 0.3, ang + 0.8 + t * 0.3);
      ctx.strokeStyle = `rgba(255,255,255,${0.8 * (1 - t)})`;
      ctx.lineWidth = 4;
      ctx.stroke();
    } else {
      const dx = enemy.x - x, dy = enemy.y - y;
      const dist = Math.hypot(dx, dy);
      const px = x + (dx / dist) * (r + t * dist * 0.8);
      const py = y + (dy / dist) * (r + t * dist * 0.8);
      const g2 = ctx.createRadialGradient(px, py, 0, px, py, 8);
      g2.addColorStop(0, '#ffffff');
      g2.addColorStop(0.4, c.color);
      g2.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.beginPath();
      ctx.arc(px, py, 8, 0, Math.PI * 2);
      ctx.fillStyle = g2;
      ctx.fill();
    }
  }

  const hpPct = unit.hp / unit.maxHp;
  const bw = 44, bh = 4;
  const bx = x - bw / 2, by = y - r - 12;
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
  ctx.fillStyle = hpPct > 0.5 ? '#4a8a3a' : hpPct > 0.25 ? '#aa8a2a' : '#aa3a3a';
  ctx.fillRect(bx, by, bw * hpPct, bh);

  // Полоска CP под HP
  const cpPct = unit.cp / unit.maxCp;
  if (cpPct > 0) {
    const cy = by + bh + 2;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(bx - 1, cy - 1, bw + 2, 3 + 2);
    ctx.fillStyle = '#d4a93a';
    ctx.fillRect(bx, cy, bw * cpPct, 3);
  }

  if (unit.stunTimer > 0) {
    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = '#ffdd44';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 3;
    ctx.strokeText('ОГЛУШЁН', x, y - r - 22);
    ctx.fillText('ОГЛУШЁН', x, y - r - 22);
  }
  if (isRooted(unit)) {
    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = '#88aaff';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 3;
    ctx.strokeText('ОБЕЗДВИЖЕН', x, y - r - 36);
    ctx.fillText('ОБЕЗДВИЖЕН', x, y - r - 36);
  }

  ctx.restore();
}

function drawFloaters(ctx) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of S.floaters) {
    const alpha = clamp(f.life / f.maxLife, 0, 1);
    ctx.globalAlpha = alpha;
    const size = f.big ? 20 : 14;
    ctx.font = `bold ${size}px sans-serif`;
    ctx.fillStyle = f.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.lineWidth = 3;
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.restore();
}

function drawParticles(ctx) {
  ctx.save();
  for (const p of S.particles) {
    const alpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.fill();
  }
  ctx.restore();
}

function updateFloaters(dt) {
  for (let i = S.floaters.length - 1; i >= 0; i--) {
    const f = S.floaters[i];
    f.life -= dt;
    f.y += f.vy * dt;
    f.vy *= 0.94;
    if (f.life <= 0) S.floaters.splice(i, 1);
  }
}

function updateParticles(dt) {
  for (let i = S.particles.length - 1; i >= 0; i--) {
    const p = S.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.92;
    p.vy *= 0.92;
    p.vy += 60 * dt;
    if (p.life <= 0) S.particles.splice(i, 1);
  }
}

/* ============ ЦВЕТА ============ */
function hexToRgb(hex) {
  const m = hex.replace('#', '');
  const n = parseInt(m, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
function lighten(hex, amt) {
  const c = hexToRgb(hex);
  return `rgb(${clamp(c.r + amt, 0, 255)},${clamp(c.g + amt, 0, 255)},${clamp(c.b + amt, 0, 255)})`;
}
function darken(hex, amt) {
  const c = hexToRgb(hex);
  return `rgb(${clamp(c.r - amt, 0, 255)},${clamp(c.g - amt, 0, 255)},${clamp(c.b - amt, 0, 255)})`;
}

/* ============ КОНЕЦ БОЯ ============ */
function endBattle() {
  const b = S.battle;
  if (!b || b.ended) return;
  b.ended = true;

  const won = b.player.alive && !b.enemy.alive;
  b.result = won ? 'win' : 'lose';

  const delta = won ? 3 : -1;
  S.points = Math.max(0, S.points + delta);
  updatePoints();

  if (won) Sound.playVictory(); else Sound.playDefeat();

  setTimeout(() => showResult(won, delta), 600);
}

function showResult(won, delta) {
  const b = S.battle;
  el.resultTitle.textContent = won ? 'Победа!' : 'Поражение';
  el.resultTitle.className = won ? 'win' : 'lose';
  el.resultPoints.textContent = (delta > 0 ? '+' : '') + delta + ' очков Олимпиады';

  el.resultStats.innerHTML = `
    <div class="rs-row"><span>Класс игрока</span><span>${b.player.cls.name}</span></div>
    <div class="rs-row"><span>Противник</span><span>${b.enemy.cls.name}</span></div>
    <div class="rs-row"><span>Нанесено урона</span><span>${Math.round(b.player.damageDealt)}</span></div>
    <div class="rs-row"><span>Получено урона</span><span>${Math.round(b.player.damageTaken)}</span></div>
    <div class="rs-row"><span>Исцелено</span><span>${Math.round(b.player.healingDone)}</span></div>
    <div class="rs-row"><span>Длительность</span><span>${Math.round(b.time)} сек</span></div>
  `;

  switchScreen('result');
}

function switchScreen(name) {
  S.screen = name;
  el.menuScreen.classList.toggle('hidden', name !== 'menu');
  el.battleScreen.classList.toggle('hidden', name !== 'battle');
  el.resultScreen.classList.toggle('hidden', name !== 'result');
  if (name !== 'battle' && S.rafId) {
    cancelAnimationFrame(S.rafId);
    S.rafId = null;
  }
}

/* ============ ОБРАБОТЧИКИ ============ */
function bindEvents() {
  el.settingsBtn.addEventListener('click', () => {
    Sound.playClick();
    el.settingsPanel.classList.toggle('hidden');
  });

  el.musicSlider.addEventListener('input', () => {
    const v = el.musicSlider.value / 100;
    el.musicValue.textContent = el.musicSlider.value + '%';
    Sound.setMusicVol(v);
  });
  el.sfxSlider.addEventListener('input', () => {
    const v = el.sfxSlider.value / 100;
    el.sfxValue.textContent = el.sfxSlider.value + '%';
    Sound.setSfxVol(v);
  });

  el.startBtn.addEventListener('click', () => {
    Sound.playClick();
    startBattle();
  });

  el.skillBtns.forEach((btn, i) => {
    btn.addEventListener('click', () => {
      if (!S.battle || S.battle.ended) return;
      const p = S.battle.player;
      const e = S.battle.enemy;
      if (useSkill(p, e, i)) {
        Sound.playClick();
      }
    });
  });

  // Укрытие (физическое перемещение через хелперы)
  el.hideBtn.addEventListener('click', () => {
    if (!S.battle || S.battle.ended) return;
    const p = S.battle.player;
    const arena = S.battle.arena;
    if (!p.alive) return;
    if (isRooted(p)) return; // на всякий случай
    if (arena.obstacles.length === 0) return;

    if (p.hidden) {
      unhideUnit(p);
      addLog(`Вы выходите из укрытия`, 'system');
    } else {
      if (hideUnit(p, arena)) {
        addLog(`Вы укрываетесь за препятствием`, 'system');
      }
    }
    Sound.playClick();
  });

  el.cpPotionBtn.addEventListener('click', () => {
    if (!S.battle || S.battle.ended) return;
    if (usePotion(S.battle.player, 'cp')) Sound.playClick();
  });
  el.hpPotionBtn.addEventListener('click', () => {
    if (!S.battle || S.battle.ended) return;
    if (usePotion(S.battle.player, 'hp')) Sound.playClick();
  });

  el.resultBtn.addEventListener('click', () => {
    Sound.playClick();
    S.battle = null;
    switchScreen('menu');
  });

  document.addEventListener('touchstart', () => {
    Sound.init();
    Sound.resume();
  }, { once: true, passive: true });
  document.addEventListener('click', () => {
    Sound.init();
    Sound.resume();
  }, { once: true });
}

/* ============ ИНИЦИАЛИЗАЦИЯ ============ */
function init() {
  cacheDom();
  renderClassGrid();
  renderClassPreview();
  renderOpponentSelector();
  renderArenaSelector();
  updatePoints();
  bindEvents();
  switchScreen('menu');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

window.OlympiadGame = { S, CLASSES, ARENAS, Sound, startBattle, applyDamage, hideUnit, unhideUnit, isRooted };

})();