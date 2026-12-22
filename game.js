(function () {
'use strict';
const G = window.Arena = {};
const $ = id => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const W = 400, H = 600, R = 12, CELL = 20;

/* ============ ДАННЫЕ ============ */
const ROLES = {
  tank: { n: 'Танки', i: '🛡️', hp: 6200, wp: 2600, mp: 1400, patk: 270, matk: 380, pdef: 185, mdef: 150, ai: 1.1, spd: 86, rng: 36, crit: .1, eva: .05, block: .28 },
  war:  { n: 'Воины', i: '⚔️', hp: 5600, wp: 3400, mp: 1300, patk: 330, matk: 200, pdef: 140, mdef: 115, ai: .95, spd: 93, rng: 38, crit: .15, eva: .07, block: 0 },
  dag:  { n: 'Клинки', i: '🗡️', hp: 4700, wp: 2900, mp: 1300, patk: 310, matk: 200, pdef: 120, mdef: 120, ai: .72, spd: 108, rng: 32, crit: .3, eva: .2, block: 0 },
  arch: { n: 'Стрелки', i: '🏹', hp: 5000, wp: 2800, mp: 1600, patk: 520, matk: 200, pdef: 125, mdef: 130, ai: 1.25, spd: 95, rng: 200, crit: .2, eva: .08, block: 0 },
  mage: { n: 'Маги', i: '🔮', hp: 5000, wp: 2900, mp: 3400, patk: 160, matk: 580, pdef: 125, mdef: 180, ai: 1.3, spd: 88, rng: 150, crit: .1, eva: .05, block: 0 },
  summ: { n: 'Призыватели', i: '🐾', hp: 5200, wp: 3000, mp: 3000, patk: 190, matk: 470, pdef: 135, mdef: 165, ai: 1.3, spd: 88, rng: 150, crit: .1, eva: .05, block: 0 },
  sup:  { n: 'Поддержка', i: '✨', hp: 5600, wp: 3200, mp: 3000, patk: 340, matk: 500, pdef: 140, mdef: 165, ai: 1.1, spd: 90, rng: 130, crit: .1, eva: .07, block: .1 }
};

/* S(название, значок, тип, перезарядка, мана, параметры) */
const S = (n, i, t, cd, mp, o) => Object.assign({ n, i, t, cd, mp, pow: 0, rng: 46, cast: 0, st: [], self: [] }, o);
const stun = d => ['stun', d], sleep = d => ['sleep', d], fear = d => ['fear', d], para = d => ['para', d],
  mute = d => ['silence', d], root = d => ['root', d], slow = d => ['slow', d, .4], dot = (d, v) => ['dot', d, v];

const CLASSES = [];
function C(id, name, role, color, skills, extra) { CLASSES.push(Object.assign({ id, name, role, color, skills }, extra)); }

/* Танки */
C('frost', 'Паладин', 'tank', '#8fc9e8', [
  S('Оглушение щитом', '🛡️', 'hit', 9, 60, { pow: 1.8, st: [stun(2.2)] }),
  S('Приговор', '⚔️', 'hit', 6, 55, { pow: 2.8 }),
  S('Свет жизни', '💚', 'heal', 16, 180, { pow: .2, cast: 1.2 }),
  S('Ледяной бастион', '🧊', 'buff', 30, 120, { self: [['def', 10, .6], ['mdef', 10, .5]] })]);
C('punisher', 'Мститель', 'tank', '#b7a2d9', [
  S('Оковы кары', '⛓️', 'hit', 11, 70, { rng: 150, pow: 1.4, st: [root(3)], mag: true }),
  S('Рубящий суд', '⚔️', 'hit', 6, 55, { pow: 2.7 }),
  S('Призыв пантеры', '🐾', 'pet', 20, 90, { pow: .5 }),
  S('Жажда расплаты', '🩸', 'buff', 28, 100, { self: [['atk', 12, .3], ['vamp', 12, .2]] })], { pet: 'Пантера' });
C('dawn', 'Храмовник Света', 'tank', '#e8d79a', [
  S('Вспышка зари', '🌅', 'hit', 10, 80, { rng: 130, pow: 1.9, cast: .7, st: [mute(2.5)], mag: true }),
  S('Удар щитом', '🛡️', 'dash', 12, 60, { rng: 150, pow: 1.6, st: [stun(1.8)] }),
  S('Роса', '💧', 'heal', 18, 200, { pow: .22, cast: 1.3 }),
  S('Кристальная кожа', '💎', 'buff', 32, 120, { self: [['def', 9, .7]] })]);
C('dusk', 'Тёмный Храмовник', 'tank', '#9a7fc0', [
  S('Жало тьмы', '🌑', 'drain', 9, 90, { rng: 130, pow: 2, cast: .8, mag: true }),
  S('Тяжёлый выпад', '⚔️', 'hit', 6, 55, { pow: 2.8 }),
  S('Паутина', '🕸️', 'ctl', 16, 90, { rng: 140, cast: .6, st: [slow(5)], mag: true }),
  S('Ярость ночи', '🔥', 'buff', 28, 100, { self: [['atk', 12, .35]] })]);

/* Воины */
C('duelist', 'Гладиатор', 'war', '#e0a56c', [
  S('Тройное рассечение', '⚔️', 'hit', 5, 60, { pow: 3 }),
  S('Звуковая волна', '💨', 'hit', 8, 80, { rng: 140, pow: 2.3 }),
  S('Рывок', '🏃', 'dash', 11, 50, { rng: 160, pow: 1.4, st: [stun(1.4)] }),
  S('Стойка чемпиона', '🏆', 'buff', 28, 90, { self: [['atk', 10, .3], ['aspd', 10, .2]] })], { weapon: 'dual' });
C('halberd', 'Копейщик', 'war', '#c9b08a', [
  S('Широкий взмах', '🌀', 'aoe', 7, 70, { r: 75, pow: 2.5 }),
  S('Оглушающий вихрь', '💫', 'aoe', 13, 100, { r: 70, pow: 1.3, st: [stun(2.3)] }),
  S('Выпад древком', '🔱', 'hit', 6, 55, { rng: 62, pow: 2.7 }),
  S('Непреклонность', '🪨', 'buff', 30, 90, { self: [['def', 10, .4], ['mind', 10, .5]] })], { weapon: 'spear', reach: 58 });
C('giant', 'Титан', 'war', '#d98a6a', [
  S('Сокрушение', '🔨', 'hit', 8, 80, { pow: 3.6 }),
  S('Рёв ужаса', '🗣️', 'aoe', 16, 90, { r: 90, st: [fear(2.2)] }),
  S('Прыжок глыбы', '☄️', 'dash', 12, 70, { rng: 170, pow: 1.8, st: [stun(1.8)] }),
  S('Кровь великанов', '🩸', 'buff', 34, 80, { self: [['atk', 12, .45]] })], { weapon: 'hammer' });
C('fist', 'Аватар', 'war', '#f0c070', [
  S('Град ударов', '👊', 'hit', 5, 60, { pow: 3 }),
  S('Удар в висок', '💫', 'hit', 10, 70, { pow: 1.7, st: [stun(2.4)] }),
  S('Прыжок тигра', '🐅', 'dash', 10, 60, { rng: 170, pow: 1.6 }),
  S('Боевой дух', '🔥', 'buff', 26, 80, { self: [['aspd', 12, .35], ['spd', 12, .2]] })], { weapon: 'dual' });
C('berserk', 'Берсерк', 'war', '#c96a6a', [
  S('Казнь', '🪓', 'hit', 7, 70, { pow: 3.3 }),
  S('Кровопускание', '🩸', 'drain', 9, 70, { pow: 2.2 }),
  S('Бросок топора', '🌪️', 'hit', 10, 60, { rng: 150, pow: 1.8, st: [slow(4)] }),
  S('Бешенство', '😤', 'buff', 30, 90, { self: [['atk', 10, .35], ['vamp', 10, .25]] })], { weapon: 'hammer' });
C('mech', 'Мастер', 'war', '#a8b8c8', [
  S('Молот мастера', '🔨', 'hit', 7, 60, { pow: 2.8, st: [stun(1.2)] }),
  S('Призыв голема', '🔧', 'pet', 18, 90, { pow: .6 }),
  S('Бомба', '💣', 'hit', 11, 90, { rng: 140, pow: 2.4 }),
  S('Броневые пластины', '🔩', 'buff', 30, 90, { self: [['def', 12, .5]] })], { pet: 'Голем', weapon: 'hammer' });
C('relic', 'Кладоискатель', 'war', '#d6c36a', [
  S('Удар киркой', '⛏️', 'hit', 6, 55, { pow: 2.8 }),
  S('Песок в глаза', '🏜️', 'ctl', 15, 60, { rng: 90, st: [mute(3), slow(3)] }),
  S('Оглушающий крюк', '🪝', 'hit', 12, 70, { rng: 130, pow: 1.2, st: [stun(2)] }),
  S('Древний оберег', '🏺', 'wp', 25, 80, { pow: .4 })], { weapon: 'spear' });

/* Клинки */
C('peak', 'Авантюрист', 'dag', '#9fe0c8', [
  S('Удар в спину', '🗡️', 'hit', 7, 70, { pow: 3.7, back: true }),
  S('Шаг из тени', '👣', 'dash', 9, 50, { rng: 170, pow: 1, behind: true }),
  S('Яд вершин', '☠️', 'hit', 11, 60, { pow: 1, st: [dot(6, 150)] }),
  S('Уклонение', '🌫️', 'buff', 25, 80, { self: [['eva', 8, .45]] })]);
C('wind', 'Странник Ветра', 'dag', '#9ad9f0', [
  S('Удар из тени', '🗡️', 'hit', 6, 65, { pow: 3.2, back: true }),
  S('Порыв', '💨', 'dash', 8, 50, { rng: 190, pow: 1.3 }),
  S('Подсечка', '🦵', 'hit', 12, 60, { pow: 1.2, st: [stun(2)] }),
  S('Крылья ветра', '🪽', 'buff', 24, 70, { self: [['spd', 10, .35], ['eva', 10, .25]] })]);
C('night', 'Призрачный Охотник', 'dag', '#a996e0', [
  S('Смертельный удар', '🩸', 'hit', 8, 80, { pow: 3.9, back: true }),
  S('Скачок тьмы', '🌘', 'dash', 10, 60, { rng: 180, pow: 1.2, st: [mute(2)] }),
  S('Дурман', '😴', 'ctl', 20, 80, { rng: 80, st: [sleep(3.5)] }),
  S('Взгляд убийцы', '👁️', 'buff', 26, 80, { self: [['crit', 10, .35]] })]);

/* Стрелки */
C('hawk', 'Снайпер', 'arch', '#e6c58a', [
  S('Прицельный выстрел', '🎯', 'hit', 6, 80, { rng: 250, pow: 2.6, cast: .9 }),
  S('Оглушающая стрела', '💫', 'hit', 13, 90, { rng: 210, pow: 1.2, st: [stun(2.2)] }),
  S('Отскок', '↩️', 'back', 12, 50, { rng: 250 }),
  S('Быстрая тетива', '⚡', 'buff', 28, 90, { self: [['aspd', 10, .45]] })]);
C('moon', 'Лунный Страж', 'arch', '#b9d6ff', [
  S('Лунная стрела', '🌙', 'hit', 6, 80, { rng: 240, pow: 2.4, cast: .8 }),
  S('Стрела инея', '❄️', 'hit', 9, 70, { rng: 220, pow: 1.3, st: [slow(5)] }),
  S('Шаг луны', '↩️', 'back', 10, 50, { rng: 250 }),
  S('Танец теней', '🌫️', 'buff', 30, 90, { self: [['eva', 8, .4], ['spd', 8, .25]] })]);
C('gloom', 'Теневой Страж', 'arch', '#b294d4', [
  S('Чёрная стрела', '🖤', 'hit', 7, 90, { rng: 240, pow: 2.9, cast: 1 }),
  S('Кровоточащая стрела', '🩸', 'hit', 11, 70, { rng: 220, pow: 1, st: [dot(6, 160)] }),
  S('Печать немоты', '🤐', 'ctl', 18, 80, { rng: 190, st: [mute(3)] }),
  S('Мрачный азарт', '👁️', 'buff', 28, 90, { self: [['crit', 10, .3], ['atk', 10, .2]] })]);
C('sapper', 'Диверсант', 'arch', '#c8cc8a', [
  S('Тяжёлый болт', '🔩', 'hit', 7, 80, { rng: 220, pow: 2.7, cast: .8 }),
  S('Сеть', '🕸️', 'ctl', 15, 60, { rng: 180, st: [root(3.5)] }),
  S('Взрывной болт', '💥', 'hit', 12, 100, { rng: 200, pow: 2.2, st: [stun(1.2)] }),
  S('Дымовая завеса', '🌫️', 'buff', 26, 70, { self: [['eva', 7, .5]] })], { weapon: 'xbow' });

/* Маги */
C('pyre', 'Архимаг', 'mage', '#ff9a66', [
  S('Огненный шар', '🔥', 'hit', 2.5, 110, { rng: 210, pow: 2.5, cast: 1.4, mag: true }),
  S('Пепельный взрыв', '🌋', 'aoe', 12, 160, { r: 80, pow: 2, st: [stun(1.2)], mag: true }),
  S('Снятие баффов', '🌀', 'cancel', 22, 180, { rng: 180, cast: 1.1, count: 3, mag: true }),
  S('Горение', '♨️', 'hit', 10, 100, { rng: 190, pow: .8, cast: .9, st: [dot(7, 170)], mag: true })]);
C('reaper', 'Некромант', 'mage', '#a6e08a', [
  S('Похищение жизни', '💀', 'drain', 3, 100, { rng: 190, pow: 2.2, cast: 1.3, mag: true }),
  S('Проклятие страха', '👻', 'ctl', 16, 120, { rng: 170, cast: 1, st: [fear(2.8)], mag: true }),
  S('Могильный жир', '🕯️', 'ctl', 14, 100, { rng: 180, cast: .8, st: [slow(6), dot(6, 90)], mag: true }),
  S('Призыв скелета', '🦴', 'pet', 18, 140, { pow: .7, mag: true })], { pet: 'Скелет' });
C('rime', 'Заклинатель Льда', 'mage', '#a5e8ff', [
  S('Ледяное копьё', '❄️', 'hit', 2.5, 100, { rng: 200, pow: 2.3, cast: 1.3, st: [slow(2)], mag: true }),
  S('Оковы льда', '🧊', 'ctl', 15, 110, { rng: 180, cast: .8, st: [root(4)], mag: true }),
  S('Снятие баффов', '🌀', 'cancel', 22, 180, { rng: 180, cast: 1.1, count: 3, mag: true }),
  S('Морозный фокус', '💠', 'buff', 28, 100, { self: [['crit', 12, .35], ['cspd', 12, .25]] })]);
C('storm', 'Повелитель Бури', 'mage', '#d0b8ff', [
  S('Молния', '⚡', 'hit', 3, 130, { rng: 200, pow: 2.9, cast: 1.5, mag: true }),
  S('Проклятие страха', '😱', 'ctl', 17, 120, { rng: 160, cast: .9, st: [fear(2.5)], mag: true }),
  S('Грозовое кольцо', '🌩️', 'aoe', 13, 150, { r: 85, pow: 1.9, st: [slow(4)], mag: true }),
  S('Заряд бури', '🔋', 'buff', 30, 100, { self: [['atk', 10, .3]] })]);
C('arbiter', 'Палач', 'mage', '#ffcf7a', [
  S('Клеймо огня', '☀️', 'hit', 3, 110, { rng: 190, pow: 2.3, cast: 1.3, mag: true }),
  S('Кража баффов', '🫳', 'steal', 18, 150, { rng: 170, cast: 1, mag: true }),
  S('Паралич', '⚡', 'ctl', 18, 130, { rng: 170, cast: .9, st: [para(2.8)], mag: true }),
  S('Пламенный щит', '🛡️', 'buff', 26, 110, { self: [['def', 10, .5], ['mdef', 10, .35]] })]);

/* Призыватели */
C('imp', 'Чернокнижник', 'summ', '#e08ad0', [
  S('Бесовской огонь', '🔥', 'hit', 3, 90, { rng: 190, pow: 2, cast: 1.2, mag: true }),
  S('Призыв кота', '💗', 'pet', 14, 100, { pow: .6, mag: true }),
  S('Страшилка', '👹', 'ctl', 18, 100, { rng: 160, cast: .8, st: [fear(2.2)], mag: true }),
  S('Договор крови', '🩸', 'buff', 28, 90, { self: [['atk', 12, .3], ['vamp', 12, .2]] })], { pet: 'Кот' });
C('element', 'Мастер Стихий', 'summ', '#7fe0d8', [
  S('Водяной хлыст', '💧', 'hit', 3, 90, { rng: 190, pow: 2, cast: 1.1, mag: true }),
  S('Призыв единорога', '✨', 'pet', 14, 100, { pow: .6, mag: true }),
  S('Трясина', '🟤', 'ctl', 15, 100, { rng: 170, cast: .7, st: [root(3.5)], mag: true }),
  S('Каменная кожа', '🪨', 'buff', 28, 90, { self: [['def', 12, .5]] })], { pet: 'Единорог' });
C('shade', 'Владыка Теней', 'summ', '#8f8fd0', [
  S('Клык тени', '🌑', 'drain', 4, 100, { rng: 180, pow: 1.9, cast: 1.2, mag: true }),
  S('Призыв призрака', '🐺', 'pet', 14, 100, { pow: .6, mag: true }),
  S('Безмолвная ночь', '🤫', 'ctl', 17, 110, { rng: 170, cast: .8, st: [mute(3.5)], mag: true }),
  S('Сумрак', '🌫️', 'buff', 28, 90, { self: [['eva', 10, .35]] })], { pet: 'Призрак' });

/* Поддержка */
C('chief', 'Деспот', 'sup', '#d99a5a', [
  S('Клеймо слабости', '🔻', 'ctl', 16, 100, { rng: 160, cast: .7, st: [['atk', 8, -.3], ['def', 8, -.25]], mag: true }),
  S('Дыхание стужи', '🌬️', 'hit', 5, 90, { rng: 150, pow: 2.2, cast: .9, mag: true }),
  S('Прилив CP', '🟡', 'wp', 14, 120, { pow: .4 }),
  S('Печать немоты', '🤐', 'ctl', 18, 100, { rng: 160, cast: .8, st: [mute(3)], mag: true })], { weapon: 'hammer' });
C('oracle', 'Глас Судьбы', 'sup', '#f0d890', [
  S('Глас грома', '📢', 'hit', 5, 90, { rng: 160, pow: 2.3, cast: 1, mag: true }),
  S('Песнь силы', '🎵', 'buff', 24, 110, { self: [['atk', 15, .3], ['aspd', 15, .25]] }),
  S('Утешение', '💚', 'heal', 15, 170, { pow: .22, cast: 1.2 }),
  S('Дрожь пророчества', '😨', 'ctl', 18, 100, { rng: 150, cast: .8, st: [fear(2.3)], mag: true })], { weapon: 'staff' });
C('healer', 'Кардинал', 'sup', '#fff0b8', [
  S('Великое исцеление', '💖', 'heal', 9, 240, { pow: .24, cast: 1.5 }),
  S('Кара света', '🌟', 'hit', 4, 90, { rng: 180, pow: 2.1, cast: 1.2, mag: true }),
  S('Выжигание маны', '🔵', 'burn', 12, 120, { rng: 170, pow: 1, cast: 1, mag: true }),
  S('Небесный покров', '😇', 'buff', 32, 150, { self: [['def', 8, .6], ['mdef', 8, .6]] })], { weapon: 'staff' });
C('tide', 'Жрец Воды', 'sup', '#8ac8f0', [
  S('Волна', '🌊', 'hit', 4, 90, { rng: 180, pow: 2.1, cast: 1.1, mag: true }),
  S('Колыбель', '😴', 'ctl', 17, 110, { rng: 170, cast: .9, st: [sleep(4)], mag: true }),
  S('Выжигание маны', '🔵', 'burn', 12, 110, { rng: 170, pow: 1, cast: 1, mag: true }),
  S('Живая вода', '💧', 'heal', 13, 190, { pow: .2, cast: 1.2 })], { weapon: 'staff' });
C('midnight', 'Жрец Тьмы', 'sup', '#c090e0', [
  S('Игла мрака', '🌒', 'hit', 4, 90, { rng: 180, pow: 2.2, cast: 1.1, mag: true }),
  S('Паралич', '⚡', 'ctl', 18, 120, { rng: 170, cast: .9, st: [para(3)], mag: true }),
  S('Выжигание маны', '🔵', 'burn', 12, 110, { rng: 170, pow: 1, cast: 1, mag: true }),
  S('Тёмное исцеление', '💜', 'heal', 13, 190, { pow: .2, cast: 1.2 })], { weapon: 'staff' });
C('dancer', 'Танцор Клинков', 'sup', '#f09ab0', [
  S('Пляска стали', '💃', 'aoe', 7, 90, { r: 70, pow: 2.4 }),
  S('Ритм боя', '🥁', 'buff', 22, 110, { self: [['aspd', 14, .3], ['crit', 14, .2], ['spd', 14, .2]] }),
  S('Фальшивая нота', '🎶', 'ctl', 16, 90, { rng: 140, st: [mute(3)] }),
  S('Выпад', '🗡️', 'dash', 9, 60, { rng: 160, pow: 2, st: [stun(1.3)] })], { weapon: 'dual', reach: 36 });

const STARTERS = ['duelist', 'hawk', 'pyre'];
const UNLOCK_ORDER = STARTERS.concat(CLASSES.map(c => c.id).filter(id => !STARTERS.includes(id)));

const BUFFS = [
  { k: 'aspd', n: 'Скорость атаки', i: '⚡', v: .25 }, { k: 'cspd', n: 'Скорость магии', i: '🌀', v: .3 },
  { k: 'def', n: 'Физ. защита', i: '🛡️', v: .25 }, { k: 'mdef', n: 'Маг. защита', i: '🔷', v: .3 },
  { k: 'spd', n: 'Бег', i: '👢', v: .18 }, { k: 'crit', n: 'Крит. удар', i: '💥', v: .12 },
  { k: 'vamp', n: 'Вампиризм', i: '🩸', v: .12 }, { k: 'mind', n: 'Ментальный щит', i: '🧠', v: .5 }];
const AI_BUFFS = {
  tank: ['def', 'mdef', 'spd', 'aspd', 'mind'], war: ['aspd', 'spd', 'crit', 'vamp', 'mind'], dag: ['aspd', 'spd', 'crit', 'vamp', 'mind'],
  arch: ['aspd', 'crit', 'spd', 'def', 'mind'], mage: ['cspd', 'mdef', 'def', 'spd', 'mind'], summ: ['cspd', 'mdef', 'def', 'spd', 'mind'], sup: ['cspd', 'mdef', 'def', 'spd', 'mind']
};
const AMULETS = [
  { id: 'ud', n: 'Щит (УД)', i: '🔰', cd: 90 }, { id: 'pure', n: 'Очищение', i: '🕊️', cd: 30 },
  { id: 'life', n: 'Жизнь', i: '🌿', cd: 60 }, { id: 'haste', n: 'Скорость', i: '🌪️', cd: 40 }];
const ARENAS = [
  { id: 'open', n: 'Колизей Олимпиады', obs: [] },
  { id: 'pillars', n: 'Арена Четырёх Колонн', obs: [[130, 220], [270, 220], [130, 380], [270, 380]].map(p => ({ x: p[0], y: p[1], r: 24, k: 'pillar' })) },
  { id: 'fountain', n: 'Арена с Фонтаном', obs: [{ x: 200, y: 300, r: 55, k: 'fountain' }].concat([[80, 180], [320, 180], [80, 420], [320, 420]].map(p => ({ x: p[0], y: p[1], r: 17, k: 'pillar' }))) },
  { id: 'statues', n: 'Арена Горгулий', obs: [
    { x: 70, y: 190, r: 20, k: 'statue' }, { x: 330, y: 190, r: 20, k: 'statue' }, { x: 70, y: 410, r: 20, k: 'statue' }, { x: 330, y: 410, r: 20, k: 'statue' },
    { x: 140, y: 290, w: 120, h: 20, k: 'wall' }, { x: 0, y: 290, w: 60, h: 20, k: 'wall' }, { x: 340, y: 290, w: 60, h: 20, k: 'wall' }] }];
const GATES = [{ x: 0, y: 76, w: W, h: 10 }, { x: 0, y: 514, w: W, h: 10 }];
const ST_NAMES = { stun: 'Оглушение', silence: 'Безмолвие', fear: 'Страх', sleep: 'Сон', para: 'Паралич', slow: 'Замедление', root: 'Оковы', dot: 'Яд', invul: 'Неуязвимость' };
const ST_ICONS = { stun: '💫', silence: '🤐', fear: '😱', sleep: '💤', para: '⚡', slow: '🐌', root: '⛓️', dot: '☠️', invul: '🔰' };
const BENEFIT = ['atk', 'def', 'mdef', 'spd', 'aspd', 'cspd', 'crit', 'vamp', 'eva', 'mind'];

/* ============ СОХРАНЕНИЕ ============ */
const save = { points: 18, wins: 0, losses: 0, cls: 'duelist', arena: 'random', music: .35, sfx: .7, all: false, seen: false };
try { Object.assign(save, JSON.parse(localStorage.getItem('frostArena') || '{}')); } catch (e) { /* хранилище недоступно */ }
const persist = () => { try { localStorage.setItem('frostArena', JSON.stringify(save)); } catch (e) { /* без сохранения */ } };
const unlocked = id => save.all || UNLOCK_ORDER.indexOf(id) < 3 + save.wins;
const byId = id => CLASSES.find(c => c.id === id) || CLASSES[0];

/* ============ ЗВУК ============ */
const Sound = {
  ctx: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC();
    this.fxGain = c.createGain(); this.musGain = c.createGain();
    this.fxGain.connect(c.destination); this.musGain.connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.volume(); this.chord = 0; this.music();
    setInterval(() => this.music(), 4000);
  },
  volume() { if (this.ctx) { this.fxGain.gain.value = save.sfx * .6; this.musGain.gain.value = save.music * .25; } },
  tone(f, dur, type, vol, to, out, attack) {
    const c = this.ctx; if (!c) return;
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(vol, t + (attack || .01));
    g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g); g.connect(out || this.fxGain); o.start(t); o.stop(t + dur);
  },
  hiss(f, dur, vol) {
    const c = this.ctx; if (!c) return;
    const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
    s.buffer = this.noise; fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = .8;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(this.fxGain); s.start(t); s.stop(t + dur);
  },
  play(name) {
    if (!this.ctx) return;
    if (name === 'click') this.tone(320, .09, 'sine', .3, 180);
    if (name === 'hit') { this.hiss(900, .12, .5); this.tone(120, .12, 'sine', .4, 60); }
    if (name === 'soul') { this.hiss(3800, .09, .22); this.tone(900, .1, 'triangle', .12, 180); }
    if (name === 'spirit') { this.hiss(5200, .14, .16); this.tone(700, .18, 'sine', .12, 1700); }
    if (name === 'bow') { this.hiss(2200, .15, .25); this.tone(220, .12, 'triangle', .2, 90); }
    if (name === 'magic') { this.tone(440, .4, 'sine', .2, 880); this.hiss(3000, .35, .15); }
    if (name === 'heal') [523, 659, 784].forEach(f => this.tone(f, .6, 'sine', .12, 0, null, .15));
    if (name === 'control') this.tone(200, .4, 'triangle', .3, 80);
    if (name === 'gate') { this.hiss(180, 1.2, .9); this.tone(70, 1.2, 'sawtooth', .12, 45); }
    if (name === 'horn') [196, 294, 392].forEach(f => this.tone(f, .9, 'triangle', .2, 0, null, .08));
    if (name === 'tick') this.tone(660, .15, 'sine', .25);
  },
  music() {
    if (!this.ctx || !save.music || this.ctx.state !== 'running') return;
    const chords = [[110, 165, 262], [87, 131, 220], [98, 147, 247], [82, 123, 196]];
    chords[this.chord++ % 4].forEach(f => this.tone(f, 4.6, 'triangle', .22, 0, this.musGain, 1.6));
  }
};

/* ============ ГЕОМЕТРИЯ ============ */
let M = null;
const solids = () => M.arena.obs.concat(M.open ? [] : GATES);
function collides(x, y, rad, list) {
  if (x < rad || x > W - rad || y < rad || y > H - rad) return true;
  return list.some(o => o.r
    ? Math.hypot(x - o.x, y - o.y) < o.r + rad
    : Math.hypot(x - clamp(x, o.x, o.x + o.w), y - clamp(y, o.y, o.y + o.h)) < rad);
}
function lineClear(a, b, rad) {
  const list = solids(), n = Math.ceil(dist(a, b) / 6) + 1;
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (collides(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, rad, list)) return false;
  }
  return true;
}
const los = (a, b) => lineClear(a, b, 1);
function moveBy(f, dx, dy) {
  const list = solids();
  if (!collides(f.x + dx, f.y + dy, R, list)) { f.x += dx; f.y += dy; return true; }
  const len = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
  for (const off of [.6, -.6, 1.2, -1.2, 1.6, -1.6]) {
    const nx = f.x + Math.cos(ang + off) * len, ny = f.y + Math.sin(ang + off) * len;
    if (!collides(nx, ny, R, list)) { f.x = nx; f.y = ny; return true; }
  }
  return false;
}
/* Поиск пути по сетке (обход колонн и стен) */
function waypoint(from, to) {
  if (lineClear(from, to, R)) return to;
  const cols = W / CELL, rows = H / CELL, list = solids();
  const idx = p => clamp(Math.floor(p.y / CELL), 0, rows - 1) * cols + clamp(Math.floor(p.x / CELL), 0, cols - 1);
  const pt = i => ({ x: (i % cols) * CELL + CELL / 2, y: Math.floor(i / cols) * CELL + CELL / 2 });
  const start = idx(from), goal = idx(to), prev = new Int16Array(cols * rows).fill(-1), q = [start];
  prev[start] = start;
  let best = start;
  for (let h = 0; h < q.length && best !== goal; h++) {
    const c = q[h], cx = c % cols, cy = Math.floor(c / cols);
    for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cx + d[0], y = cy + d[1], n = y * cols + x;
      if (x < 0 || y < 0 || x >= cols || y >= rows || prev[n] >= 0) continue;
      const p = pt(n);
      if (n !== goal && collides(p.x, p.y, R - 2, list)) continue;
      prev[n] = c; q.push(n);
      if (dist(p, to) < dist(pt(best), to)) best = n;
      if (n === goal) best = n;
    }
  }
  const path = [];
  for (let c = best; c !== start; c = prev[c]) path.push(pt(c));
  for (const p of path) if (lineClear(from, p, R - 2)) return p;
  return path.length ? path[path.length - 1] : to;
}

/* ============ БОЙЦЫ ============ */
function makeFighter(cls, isP) {
  const b = ROLES[cls.role];
  const f = {
    cls, isP, b, name: cls.name, x: 200, y: isP ? 560 : 40, face: isP ? -Math.PI / 2 : Math.PI / 2,
    maxHp: b.hp, hp: b.hp, maxWp: b.wp, wp: b.wp, maxMp: b.mp, mp: b.mp,
    range: cls.reach || (cls.weapon === 'dual' && cls.role !== 'mage' ? 38 : (cls.role === 'sup' && cls.weapon === 'hammer' ? 40 : b.rng)),
    st: [], cds: [0, 0, 0, 0], cast: null, atkT: 0, dealt: 0, auto: !isP, moveTo: null, think: 0, flash: 0, swing: 0, hide: 0,
    amu: [], pots: { hp: { n: 4, cd: 0 }, wp: { n: 4, cd: 0 } }, pet: null
  };
  if (cls.pet) f.pet = { name: cls.pet, x: f.x + 26, y: f.y, hp: 2200, maxHp: 2200, atkT: 0 };
  return f;
}
const val = (f, k) => f.st.reduce((s, e) => s + (e.k === k ? e.v : 0), 0);
const has = (f, k) => f.st.some(e => e.k === k);
const disabled = f => has(f, 'stun') || has(f, 'sleep') || has(f, 'para') || has(f, 'fear');
const foeOf = f => f === M.p ? M.e : M.p;
function addSt(f, k, t, v, tag) {
  f.st = f.st.filter(e => !(e.k === k && e.tag === tag));
  f.st.push({ k, t, v: v === undefined ? 1 : v, tag });
}
function float(f, text, color, size) {
  M.floats.push({ x: f.x + rnd(-14, 14), y: f.y - 24 + rnd(-6, 6), text: String(text), color: color || '#fff', size: size || 13, t: 1.1 });
}
function burst(x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.283), s = rnd(20, speed || 90);
    M.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: rnd(.25, .6), color });
  }
}
function ring(x, y, r, color) { M.rings.push({ x, y, r, color, t: .4 }); }

/* ============ УРОН И ЭФФЕКТЫ ============ */
/* сзади: угол между взглядом цели и направлением на атакующего больше 90° */
function isBehind(src, tgt) {
  return Math.cos(Math.atan2(src.y - tgt.y, src.x - tgt.x) - tgt.face) < 0;
}
function damage(src, tgt, amount, opt) {
  opt = opt || {};
  if (M.phase !== 'fight') return 0;
  if (has(tgt, 'invul')) { float(tgt, 'Неуязвимость', '#ffe9a8'); return 0; }
  let d = amount * rnd(.92, 1.08);
  if (!opt.pure) {
    if (!opt.mag) {
      if (Math.random() < clamp(tgt.b.eva + val(tgt, 'eva'), 0, .7)) { float(tgt, 'Уворот', '#b8d8ff'); return 0; }
      if (Math.random() < tgt.b.block) { d *= .5; float(tgt, 'Блок щитом', '#c8d0dc', 11); }
    }
    const def = (opt.mag ? tgt.b.mdef * (1 + val(tgt, 'mdef')) : tgt.b.pdef * (1 + val(tgt, 'def')));
    d *= 125 / (100 + Math.max(20, def));
  }
  let crit = false;
  if (!opt.pure && Math.random() < clamp(src.b.crit + val(src, 'crit'), 0, .7)) { crit = true; d *= opt.mag ? 1.6 : 1.8; }
  d = Math.round(d);
  const rear = opt.back && isBehind(src, tgt);
  if (rear) d *= 1.8;
  d = Math.round(d);
  const fromWp = Math.min(tgt.wp, d), fromHp = Math.min(tgt.hp, d - fromWp);
  tgt.wp -= fromWp; tgt.hp -= fromHp; src.dealt += fromWp + fromHp;
  if (rear) float(tgt, 'В спину!', '#ffd34d', 18);
  float(tgt, d, rear ? '#ffd34d' : crit ? '#ffb347' : (opt.mag ? '#a9d8ff' : '#fff'), rear || crit ? 19 : 13);
  tgt.st = tgt.st.filter(e => e.k !== 'sleep');
  tgt.flash = .12;
  const vamp = val(src, 'vamp');
  if (vamp && !opt.pure) src.hp = Math.min(src.maxHp, src.hp + d * vamp * (opt.mag ? .5 : 1));
  if (tgt.cast && !opt.pure && Math.random() < clamp(d / 3200, .03, .3) * (has(tgt, 'mind') ? .6 : 1)) {
    tgt.cast = null; float(tgt, 'Сбито!', '#ff8c8c');
  }
  return d;
}
function control(src, tgt, list) {
  for (const s of list) {
    const k = s[0];
    if (has(tgt, 'invul')) { float(tgt, 'Неуязвимость', '#ffe9a8'); return; }
    const hard = ['stun', 'sleep', 'para', 'fear', 'silence', 'root'].includes(k);
    if (hard && Math.random() > (has(tgt, 'mind') ? .5 : .85)) { float(tgt, 'Сопротивление', '#aab'); continue; }
    addSt(tgt, k, s[1], k === 'dot' ? s[2] : (s[2] || 1), 'deb');
    if (ST_NAMES[k]) float(tgt, ST_NAMES[k], '#d9b8ff', 12);
    else float(tgt, 'Ослабление', '#d9b8ff', 12);
    if (k === 'stun' || k === 'sleep' || k === 'para' || k === 'fear' || k === 'silence') tgt.cast = null;
  }
}

/* вспышка заряда на оружии */
function charge(f, magic) {
  M.arcs.push({ f, color: magic ? '#63d4ff' : '#ffb13d', t: .25 });
  burst(f.x + Math.cos(f.face) * 16, f.y + Math.sin(f.face) * 16, magic ? '#bdeeff' : '#ffe08a', 7, 80);
  Sound.play(magic ? 'spirit' : 'soul');
}

/* ============ УМЕНИЯ ============ */
function skillState(f, i) {
  const s = f.cls.skills[i], t = foeOf(f);
  if (M.phase !== 'fight') return 'wait';
  if (disabled(f) || has(f, 'silence')) return 'locked';
  if (f.cast) return 'casting';
  if (f.cds[i] > 0) return 'cd';
  if (f.mp < s.mp) return 'mana';
  if (['hit', 'drain', 'ctl', 'cancel', 'steal', 'burn', 'dash'].includes(s.t)) {
    if (dist(f, t) > s.rng + R) return 'far';
    if (!los(f, t)) return 'blocked';
  }
  if (s.t === 'aoe' && dist(f, t) > s.r) return 'far';
  return 'ok';
}
function useSkill(f, i) {
  const state = skillState(f, i), s = f.cls.skills[i];
  if (state !== 'ok') {
    if (f.isP) {
      const msg = { far: 'Далеко', blocked: 'Преграда', mana: 'Нет маны', locked: has(f, 'silence') ? 'Безмолвие' : 'Нельзя' }[state];
      if (msg) float(f, msg, '#ffb0b0', 12);
      if (state === 'far' || state === 'blocked') f.auto = true;
    }
    return false;
  }
  if (s.cast) {
    const total = s.cast / (1 + val(f, 'cspd'));
    f.cast = { i, t: total, total };
    f.moveTo = null;
  } else resolve(f, i);
  return true;
}
function resolve(f, i) {
  const s = f.cls.skills[i], t = foeOf(f);
  if (f.mp < s.mp) return;
  f.mp -= s.mp; f.cds[i] = s.cd; f.flash = .2; f.swing = .25;
  f.face = Math.atan2(t.y - f.y, t.x - f.x);
  const atk = (s.mag ? f.b.matk : f.b.patk) * (1 + val(f, 'atk')) * 1.25; /* 1.25 — кристалл заряда */
  if (!['heal', 'buff', 'pet', 'wp'].includes(s.t)) charge(f, !!s.mag);
  if (s.t === 'heal') {
    const amount = Math.round(f.maxHp * s.pow);
    f.hp = Math.min(f.maxHp, f.hp + amount); float(f, '+' + amount, '#8ff0a0', 15); ring(f.x, f.y, 30, '#8ff0a0'); Sound.play('heal');
  } else if (s.t === 'wp') {
    f.wp = Math.min(f.maxWp, f.wp + f.maxWp * s.pow); float(f, 'CP +', '#f0d070'); ring(f.x, f.y, 30, '#f0d070'); Sound.play('heal');
  } else if (s.t === 'buff') {
    s.self.forEach(b => addSt(f, b[0], b[1], b[2], 'skill')); float(f, s.n, '#ffe9a8', 11); ring(f.x, f.y, 30, f.cls.color); Sound.play('heal');
  } else if (s.t === 'pet') {
    const p = f.pet;
    if (!p) return;
    if (p.hp <= 0) {
      p.x = f.x; p.y = f.y; p.atkT = 1;
      for (const dx of [26, -26, 0]) if (!collides(f.x + dx, f.y, R, solids())) { p.x = f.x + dx; break; }
      p.hp = p.maxHp; float(p, p.name + ' призван', '#8ff0a0');
    } else { p.hp = Math.min(p.maxHp, p.hp + p.maxHp * s.pow); float(p, p.name + ' +', '#8ff0a0'); } ring(p.x, p.y, 24, '#8ff0a0'); Sound.play('heal');
  } else if (s.t === 'aoe') {
    ring(f.x, f.y, s.r, s.mag ? '#8fd8ff' : '#ffd28a'); burst(f.x, f.y, f.cls.color, 24, 160);
    if (dist(f, t) <= s.r + R && los(f, t)) { if (s.pow) damage(f, t, atk * s.pow, s); control(f, t, s.st); }
    if (t.pet && t.pet.hp > 0 && dist(f, t.pet) <= s.r) t.pet.hp -= atk * Math.max(s.pow, .5);
    Sound.play(s.mag ? 'magic' : 'hit');
  } else if (s.t === 'back') {
    const a = Math.atan2(f.y - t.y, f.x - t.x);
    for (let n = 0; n < 18; n++) moveBy(f, Math.cos(a) * 6, Math.sin(a) * 6);
    burst(f.x, f.y, '#cfe8ff', 14); Sound.play('bow');
  } else if (s.t === 'dash') {
    const a = Math.atan2(t.y - f.y, t.x - f.x), list = solids();
    const base = s.behind ? t.face + Math.PI : a;
    for (const off of [0, .5, -.5, Math.PI / 2, -Math.PI / 2, Math.PI]) {
      const x = t.x + Math.cos(base + off) * 27, y = t.y + Math.sin(base + off) * 27;
      if (!collides(x, y, R, list)) { burst(f.x, f.y, f.cls.color, 14); f.x = x; f.y = y; break; }
    }
    f.face = Math.atan2(t.y - f.y, t.x - f.x); f.moveTo = null;
    damage(f, t, atk * s.pow, s); control(f, t, s.st); f.auto = true; Sound.play('hit');
  } else {
    const ranged = dist(f, t) > 60 || s.mag;
    const effect = () => {
      if (has(t, 'invul')) { float(t, 'Неуязвимость', '#ffe9a8'); return; }
      burst(t.x, t.y, s.mag ? f.cls.color : '#ffd9a0', 14);
      if (s.t === 'cancel' || s.t === 'steal') {
        const good = t.st.filter(e => BENEFIT.includes(e.k) && e.v > 0).sort(() => Math.random() - .5).slice(0, s.count || 2);
        t.st = t.st.filter(e => !good.includes(e));
        if (s.t === 'steal') good.forEach(e => addSt(f, e.k, Math.min(e.t, 30), e.v, 'stolen'));
        float(t, good.length ? (s.t === 'steal' ? 'Баффы украдены' : 'Снятие баффов') : 'Нечего снять', '#e6c8ff');
      } else if (s.t === 'burn') {
        t.mp = Math.max(0, t.mp - 420); float(t, '−420 маны', '#6fa8ff'); damage(f, t, atk * s.pow, s);
      } else {
        const d = s.pow ? damage(f, t, atk * s.pow, s) : 0;
        if (s.t === 'drain' && d) { f.hp = Math.min(f.maxHp, f.hp + d * .4); float(f, '+' + Math.round(d * .4), '#8ff0a0'); }
        if (!s.pow || d) control(f, t, s.st);
      }
      Sound.play(s.pow ? 'hit' : 'control');
    };
    if (ranged) { shoot(f, t, s.mag ? f.cls.color : '#ffe2b0', s.mag ? 5 : 3, effect); Sound.play(s.mag ? 'magic' : 'bow'); }
    else effect();
  }
}
function shoot(f, t, color, size, onHit) {
  M.shots.push({ x: f.x, y: f.y, tgt: t, color, size, onHit });
}
function usePotion(f, k) {
  const p = f.pots[k];
  if (M.phase !== 'fight' || p.n <= 0 || p.cd > 0) return;
  p.n--; p.cd = 12;
  const max = k === 'hp' ? f.maxHp : f.maxWp, amount = Math.round(max * .2);
  f[k] = Math.min(max, f[k] + amount);
  float(f, (k === 'hp' ? 'HP +' : 'CP +') + amount, k === 'hp' ? '#8ff0a0' : '#f0d070'); Sound.play('heal');
}
function useAmulet(f, slot) {
  const a = f.amu[slot];
  if (!a || M.phase !== 'fight' || a.cd > 0) return;
  a.cd = a.def.cd;
  if (a.def.id === 'ud') { addSt(f, 'invul', 6, 1, 'amu'); float(f, 'Неуязвимость', '#ffe9a8'); }
  if (a.def.id === 'pure') { f.st = f.st.filter(e => e.tag !== 'deb'); float(f, 'Очищение', '#dff'); }
  if (a.def.id === 'life') { addSt(f, 'regen', 10, f.maxHp * .03, 'amu'); float(f, 'Восстановление', '#8ff0a0'); }
  if (a.def.id === 'haste') { addSt(f, 'spd', 10, .4, 'amu'); addSt(f, 'aspd', 10, .2, 'amu'); float(f, 'Скорость', '#bfe8ff'); }
  ring(f.x, f.y, 34, '#e8d79a'); Sound.play('magic');
}

/* ============ ОБНОВЛЕНИЕ ============ */
function goTo(f, target, dt) {
  const w = waypoint(f, target), a = Math.atan2(w.y - f.y, w.x - f.x);
  const step = Math.min(f.b.spd * (1 + val(f, 'spd')) * (1 - val(f, 'slow')) * dt, dist(f, w));
  f.face = a;
  moveBy(f, Math.cos(a) * step, Math.sin(a) * step);
}
function basicAttack(f, t) {
  const magic = f.cls.role === 'mage' || f.cls.role === 'summ';
  f.atkT = f.b.ai / (1 + val(f, 'aspd'));
  f.swing = .22; f.face = Math.atan2(t.y - f.y, t.x - f.x); f.flash = .1;
  charge(f, magic);
  const atk = (magic ? f.b.matk * .55 : f.b.patk) * (1 + val(f, 'atk')) * 1.25;
  const hit = () => { damage(f, t, atk, { mag: magic }); Sound.play('hit'); };
  if (f.range > 70) { shoot(f, t, magic ? f.cls.color : '#f4e6c4', magic ? 4 : 2.5, hit); Sound.play(magic ? 'magic' : 'bow'); }
  else hit();
}
function updateFighter(f, dt) {
  const t = foeOf(f);
  f.flash = Math.max(0, f.flash - dt); f.swing = Math.max(0, f.swing - dt);
  for (const e of f.st) {
    e.t -= dt;
    if (e.k === 'dot') { e.acc = (e.acc || 0) + dt; if (e.acc >= 1) { e.acc -= 1; damage(t, f, e.v, { pure: true }); } }
    if (e.k === 'regen') f.hp = Math.min(f.maxHp, f.hp + e.v * dt);
  }
  f.st = f.st.filter(e => e.t > 0);
  f.cds = f.cds.map(c => Math.max(0, c - dt));
  f.atkT = Math.max(0, f.atkT - dt);
  f.pots.hp.cd = Math.max(0, f.pots.hp.cd - dt); f.pots.wp.cd = Math.max(0, f.pots.wp.cd - dt);
  f.amu.forEach(a => { a.cd = Math.max(0, a.cd - dt); });
  f.mp = Math.min(f.maxMp, f.mp + f.maxMp * .018 * dt);
  if (f.cls.id === 'chief') f.wp = Math.min(f.maxWp, f.wp + f.maxWp * .008 * dt);

  if (has(f, 'fear')) {
    const a = Math.atan2(f.y - t.y, f.x - t.x);
    f.face = a; moveBy(f, Math.cos(a) * f.b.spd * dt, Math.sin(a) * f.b.spd * dt);
    return;
  }
  if (disabled(f)) return;
  const rooted = has(f, 'root');
  const joy = f.isP && (Input.jx || Input.jy);
  if (joy && !rooted) {
    if (f.cast) { f.cast = null; float(f, 'Отмена', '#ccc', 11); }
    f.moveTo = null; f.auto = false;
    const sp = f.b.spd * (1 + val(f, 'spd')) * (1 - val(f, 'slow')) * dt;
    f.face = Math.atan2(Input.jy, Input.jx);
    moveBy(f, Input.jx * sp, Input.jy * sp);
    return;
  }
  if (f.cast) {
    f.cast.t -= dt;
    if (f.cast.t <= 0) {
      const i = f.cast.i, s = f.cls.skills[i];
      f.cast = null;
      if (['heal', 'buff', 'pet', 'wp', 'aoe'].includes(s.t) || (dist(f, t) <= s.rng + 50 && los(f, t))) resolve(f, i);
      else float(f, 'Преграда', '#ffb0b0', 12);
    }
    return;
  }
  if (f.moveTo) {
    if (dist(f, f.moveTo) < 5) f.moveTo = null;
    else if (!rooted) goTo(f, f.moveTo, dt);
    return;
  }
  if (f.auto) {
    if (dist(f, t) <= f.range + R && los(f, t)) { if (f.atkT <= 0) basicAttack(f, t); }
    else if (!rooted && f.isP) goTo(f, t, dt);
  }
}
function updatePet(f, dt) {
  const p = f.pet, t = foeOf(f);
  if (!p || p.hp <= 0) return;
  p.atkT -= dt;
  if (dist(p, t) > 30) {
    const w = waypoint(p, t), a = Math.atan2(w.y - p.y, w.x - p.x);
    moveBy(p, Math.cos(a) * 82 * dt, Math.sin(a) * 82 * dt);
  } else if (p.atkT <= 0) {
    p.atkT = 1.4;
    damage(f, t, (f.cls.role === 'summ' ? 380 : 160), {});
    /* ответный удар по питомцу */
    if (t.auto && !disabled(t)) p.hp -= t.b.patk * .35;
  }
}

/* ============ ИИ ============ */
function findCover(f, t) {
  let best = null, bd = 1e9;
  for (const o of M.arena.obs) {
    const cx = o.r ? o.x : o.x + o.w / 2, cy = o.r ? o.y : o.y + o.h / 2;
    const a = Math.atan2(cy - t.y, cx - t.x), off = (o.r || o.h / 2) + R + 8;
    const p = { x: cx + Math.cos(a) * off, y: cy + Math.sin(a) * off };
    if (!collides(p.x, p.y, R, solids()) && !los(p, t) && dist(f, p) < bd) { best = p; bd = dist(f, p); }
  }
  return bd < 150 ? best : null;
}
function think(f, dt) {
  const t = foeOf(f);
  f.think -= dt; f.hide = Math.max(0, f.hide - dt);
  if (f.think > 0 || M.phase !== 'fight') return;
  f.think = rnd(.2, .4);
  const hp = f.hp / f.maxHp, ready = id => f.amu.findIndex(a => a.def.id === id && a.cd <= 0);
  if (disabled(f) || has(f, 'silence') || has(f, 'root')) {
    const s = ready('pure');
    if (s >= 0 && Math.random() < .5) useAmulet(f, s);
    if (disabled(f)) return;
  }
  if (hp < .7) usePotion(f, 'hp');
  if (f.wp / f.maxWp < .4) usePotion(f, 'wp');
  if (hp < .3 && ready('ud') >= 0) useAmulet(f, ready('ud'));
  if (hp < .55 && ready('life') >= 0) useAmulet(f, ready('life'));
  if (dist(f, t) > 150 && ready('haste') >= 0) useAmulet(f, ready('haste'));
  if (f.cast) return;

  let bestI = -1, bestScore = 0;
  f.cls.skills.forEach((s, i) => {
    if (skillState(f, i) !== 'ok') return;
    let score = 0;
    if (s.t === 'heal') score = hp < .6 ? 10 : 0;
    else if (s.t === 'wp') score = f.wp / f.maxWp < .5 ? 8 : 0;
    else if (s.t === 'pet') score = f.pet && f.pet.hp < f.pet.maxHp * .4 ? 7 : 0;
    else if (s.t === 'buff') score = dist(f, t) < 220 ? 6 : 0;
    else if (s.t === 'back') score = dist(f, t) < 80 ? 9 : 0;
    else if (s.t === 'cancel' || s.t === 'steal') score = t.st.some(e => BENEFIT.includes(e.k) && e.v > 0) ? 6 : 0;
    else {
      score = 3 + s.pow;
      const interrupts = s.st.some(x => ['stun', 'silence', 'sleep', 'fear', 'para'].includes(x[0]));
      if (interrupts && t.cast) score += 6;
      if (interrupts && disabled(t)) score -= 3;
      if (s.st.some(x => x[0] === 'sleep') && has(t, 'dot')) score = 0;
    }
    score += rnd(0, 1.5);
    if (score > bestScore) { bestScore = score; bestI = i; }
  });
  if (bestI >= 0 && Math.random() < .85) { f.moveTo = null; useSkill(f, bestI); if (f.cast) return; }

  const ranged = f.range > 70, d = dist(f, t);
  f.auto = true;
  if (f.hide > 0 && f.moveTo) return;
  const threatened = t.range > 70 && (t.cast || hp < .35);
  if (threatened && f.b.hp && Math.random() < .35) {
    const c = findCover(f, t);
    if (c) { f.moveTo = c; f.hide = 1.2; return; }
  }
  if (!los(f, t) || d > f.range) f.moveTo = { x: t.x, y: t.y };
  else if (ranged && d < 90 && t.range <= 70 && Math.random() < .7) {
    const a = Math.atan2(f.y - t.y, f.x - t.x), list = solids();
    f.moveTo = null;
    for (const off of [0, .8, -.8, 1.6, -1.6, 2.3, -2.3]) {
      const p = { x: f.x + Math.cos(a + off) * 75, y: f.y + Math.sin(a + off) * 75 };
      if (!collides(p.x, p.y, R + 6, list)) { f.moveTo = p; f.hide = .6; break; }
    }
  } else f.moveTo = null;
}

/* ============ МАТЧ ============ */
const Input = { jx: 0, jy: 0 };
function newMatch(pCls, eCls, arena) {
  M = {
    arena, open: false, phase: 'prep', t: 15, time: 180, gate: 0, shots: [], parts: [], rings: [], floats: [], arcs: [], mark: null,
    p: makeFighter(pCls, true), e: makeFighter(eCls, false), buffs: [], amus: ['ud', 'pure'],
    enemyPoints: Math.max(5, save.points + Math.floor(rnd(-6, 9))), first: !save.seen, last: -1
  };
  return M;
}
function applyLoadout(f, buffs, amus) {
  f.st = [];
  buffs.forEach(k => addSt(f, k, 9999, BUFFS.find(b => b.k === k).v, 'npc'));
  f.amu = amus.map(id => ({ def: AMULETS.find(a => a.id === id), cd: 0 }));
  f.hp = f.maxHp; f.wp = f.maxWp; f.mp = f.maxMp; f.cds = [0, 0, 0, 0];
}
function startCount() {
  const picks = M.buffs.slice();
  for (const k of AI_BUFFS[M.p.cls.role]) if (picks.length < 5 && !picks.includes(k)) picks.push(k);
  const amus = M.amus.slice();
  for (const a of AMULETS) if (amus.length < 2 && !amus.includes(a.id)) amus.push(a.id);
  applyLoadout(M.p, picks, amus);
  applyLoadout(M.e, AI_BUFFS[M.e.cls.role], Math.random() < .5 ? ['ud', 'pure'] : ['pure', 'life']);
  M.phase = 'count'; M.t = 5;
  if (UI.ready) UI.onCount();
}
function finish(winner, reason) {
  if (M.phase === 'end') return;
  M.phase = 'end';
  const before = save.points;
  let delta = 0;
  if (winner === M.p) { delta = Math.max(1, Math.floor(M.enemyPoints / 5)); save.points += delta; save.wins++; }
  else if (winner === M.e) { delta = -Math.min(save.points, Math.max(1, Math.floor(save.points / 5))); save.points += delta; save.losses++; }
  save.seen = true; persist();
  Sound.play('horn');
  if (UI.ready) UI.onEnd(winner, reason, before, delta);
}
function step(dt) {
  if (!M) return;
  if (M.phase === 'prep') { M.t -= dt; if (M.t <= 0) startCount(); }
  else if (M.phase === 'count') {
    M.t -= dt;
    const n = Math.ceil(M.t);
    if (n !== M.last && n > 0) { M.last = n; Sound.play('tick'); }
    if (M.t <= 0) { M.phase = 'fight'; M.open = true; M.t = 0; Sound.play('gate'); Sound.play('horn'); }
  } else if (M.phase === 'fight') {
    M.time -= dt; M.t += dt; M.gate = Math.min(1, M.gate + dt);
    think(M.e, dt);
    updateFighter(M.p, dt); updateFighter(M.e, dt);
    updatePet(M.p, dt); updatePet(M.e, dt);
    if (M.e.hp <= 0) finish(M.p, 'Противник повержен');
    else if (M.p.hp <= 0) finish(M.e, 'Вы повержены');
    else if (M.time <= 0) {
      const a = M.p.dealt, b = M.e.dealt;
      finish(a > b ? M.p : b > a ? M.e : null, 'Время вышло. Урон: ' + a + ' против ' + b);
    }
  }
  for (const s of M.shots) {
    const a = Math.atan2(s.tgt.y - s.y, s.tgt.x - s.x), v = 420 * dt;
    if (dist(s, s.tgt) <= v + 8) { s.done = true; s.onHit(); continue; }
    s.x += Math.cos(a) * v; s.y += Math.sin(a) * v;
    if (collides(s.x, s.y, 1, solids())) { s.done = true; burst(s.x, s.y, '#b8c4d4', 8); }
    M.parts.push({ x: s.x, y: s.y, vx: 0, vy: 0, t: .18, color: s.color });
  }
  M.shots = M.shots.filter(s => !s.done);
  M.parts.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.t -= dt; });
  M.parts = M.parts.filter(p => p.t > 0);
  M.arcs.forEach(a => { a.t -= dt; }); M.arcs = M.arcs.filter(a => a.t > 0);
  const m = M.mark;
  if (m && (!M.p.moveTo || dist(M.p, m) < 8)) { m.t -= dt; if (m.t <= 0) M.mark = null; }
  M.rings.forEach(r => { r.t -= dt; }); M.rings = M.rings.filter(r => r.t > 0);
  M.floats.forEach(f => { f.y -= 24 * dt; f.t -= dt; }); M.floats = M.floats.filter(f => f.t > 0);
}

/* ============ ГРАФИКА (2.5D) ============ */
/* Игровые координаты не меняются: точка (x, y) — это пол, всё объёмное растёт вверх от неё. */
const TAU = Math.PI * 2;
function circle(c, x, y, r, fill, stroke, lw) {
  c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1; c.stroke(); }
}
function line(c, x1, y1, x2, y2, color, w) {
  c.strokeStyle = color; c.lineWidth = w; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
}
function oval(c, x, y, rx, ry, fill, stroke, lw) {
  c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, TAU);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1; c.stroke(); }
}
function poly(c, pts, fill, stroke, lw) {
  c.beginPath(); c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1; c.lineJoin = 'round'; c.stroke(); }
}
function grad(c, x1, y1, x2, y2, stops) {
  const g = c.createLinearGradient(x1, y1, x2, y2);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  return g;
}
/* k < 0 темнее, k > 0 светлее */
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16), to = k < 0 ? 0 : 255, a = Math.abs(k);
  const m = v => Math.round(v + (to - v) * a);
  return 'rgb(' + m(n >> 16) + ',' + m(n >> 8 & 255) + ',' + m(n & 255) + ')';
}
function glowDot(c, x, y, r, color) {
  const a = c.globalAlpha;
  c.globalAlpha = a * .28; circle(c, x, y, r * 2.4, color);
  c.globalAlpha = a * .55; circle(c, x, y, r * 1.5, color);
  c.globalAlpha = a; circle(c, x, y, r, color);
}

/* ---------- движение: только для анимации, бойцов не меняет ---------- */
const ANIM = new WeakMap();
function animOf(o, time) {
  let a = ANIM.get(o);
  if (!a) { a = { x: o.x, y: o.y, t: time, phase: 0, move: 0, dir: Math.cos(o.face || 0) < -.1 ? -1 : 1 }; ANIM.set(o, a); }
  const dt = Math.min(.05, time - a.t);
  if (dt > 0) {
    const dx = o.x - a.x, d = Math.hypot(dx, o.y - a.y), walking = d > .15 && d < 20;
    a.move += ((walking ? 1 : 0) - a.move) * Math.min(1, dt * 12);
    if (walking) a.phase += d * .24;
    if (o.face === undefined) { if (Math.abs(dx) > .2 && d < 20) a.dir = dx > 0 ? 1 : -1; }
    a.x = o.x; a.y = o.y; a.t = time;
  }
  if (o.face !== undefined) { const cs = Math.cos(o.face); if (Math.abs(cs) > .15) a.dir = cs > 0 ? 1 : -1; }
  return a;
}

/* ---------- оружие: начало координат в кисти, клинок смотрит вверх ---------- */
function blade(c, len, w, color, edge) {
  c.globalAlpha *= .35; line(c, 0, -5, 0, -len, edge, w + 4); c.globalAlpha /= .35;
  poly(c, [-w / 2, -3, -w / 2, -len + 4, 0, -len - 2, w / 2, -len + 4, w / 2, -3], grad(c, -w / 2, 0, w / 2, 0, ['#f4fbff', color, '#6d7f99']), '#3a465a', .5);
  line(c, -w / 6, -5, -w / 6, -len + 4, '#fff', .7);
  line(c, -w - 1, -3, w + 1, -3, '#e3c579', 2.2);
  line(c, 0, -2, 0, 4, '#5a3d28', 2.4); circle(c, 0, 5, 1.6, '#e3c579');
}
function drawWeapon(c, kind, cls, time, flash) {
  const metal = flash ? '#ffffff' : '#c4d6ec';
  if (kind === 'sword') blade(c, 21, 4.4, metal, cls.color);
  else if (kind === 'dagger') blade(c, 15, 3.6, metal, cls.id === 'wind' ? '#8fe8ff' : cls.id === 'peak' ? '#7dff8a' : cls.color);
  else if (kind === 'axe') {
    line(c, 0, 8, 0, -22, '#7a5a3a', 2.8);
    poly(c, [0, -22, 11, -28, 13, -18, 9, -11, 0, -15], grad(c, 0, -20, 13, -20, ['#6d7f99', metal, '#fff']), '#333d4f', .8);
    poly(c, [0, -21, -8, -25, -9, -15, 0, -16], '#8b9cb6', '#333d4f', .8);
    circle(c, 0, -19, 2, '#e3c579');
  } else if (kind === 'hammer') {
    line(c, 0, 8, 0, -20, '#7a5a3a', 3);
    c.fillStyle = grad(c, 0, -28, 0, -17, ['#eef6ff', '#8898b2', '#4b586e']); c.fillRect(-8, -28, 16, 11);
    c.fillStyle = '#e3c579'; c.fillRect(-8, -25, 16, 2); c.fillRect(-1.5, -30, 3, 3);
    circle(c, 0, -22, 2.2, cls.color);
  } else if (kind === 'halberd' || kind === 'spear') {
    line(c, 0, 12, 0, -28, '#7a5a3a', 2.4);
    poly(c, [0, -40, 3, -30, 0, -27, -3, -30], metal, '#333d4f', .7);
    if (kind === 'halberd') { poly(c, [1, -30, 10, -32, 11, -22, 1, -24], metal, '#333d4f', .7); poly(c, [-1, -29, -7, -31, -1, -25], '#8b9cb6'); }
    line(c, 0, -27, -4, -20, cls.color, 1.8);
  } else if (kind === 'staff') {
    line(c, 0, 14, 0, -24, '#8a6440', 2.4); line(c, 0, -20, 0, -24, '#e3c579', 3.4);
    poly(c, [-4, -25, -5, -30, -2, -28], '#e3c579'); poly(c, [4, -25, 5, -30, 2, -28], '#e3c579');
    const y = -33 + Math.sin(time * 3) * 1.5;
    c.globalAlpha *= .35; circle(c, 0, y, 7 + (flash ? 4 : 0), cls.color); c.globalAlpha /= .35;
    poly(c, [0, y - 6, 3.5, y, 0, y + 5, -3.5, y], cls.color, '#fff', .8);
  } else if (kind === 'fist') {
    glowDot(c, 0, 0, 3.2 + (flash ? 1.5 : 0), cls.color); circle(c, 0, 0, 3, '#c9a86a', '#4a3820', 1);
  }
}
function drawBow(c, cls, pull, flash) {
  c.strokeStyle = flash ? '#fff' : shade(cls.color, -.15); c.lineWidth = 2.6; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-3, -15); c.quadraticCurveTo(11, -10, 3, 0); c.quadraticCurveTo(11, 10, -3, 15); c.stroke();
  c.strokeStyle = '#dfeaf6'; c.lineWidth = .7; c.beginPath(); c.moveTo(-3, -15); c.lineTo(-3 - pull, 0); c.lineTo(-3, 15); c.stroke();
  line(c, -3 - pull, 0, 13 - pull, 0, '#d9c49a', 1.3);
  poly(c, [16 - pull, 0, 11 - pull, -2.5, 11 - pull, 2.5], '#eef6ff');
}
function drawXbow(c, cls, pull) {
  line(c, -7, 2, 11, 0, '#7a5a3a', 4);
  c.strokeStyle = '#c4d6ec'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(5, -10); c.quadraticCurveTo(14, 0, 5, 10); c.stroke();
  line(c, 5, -10, 3 - pull, 0, '#dfeaf6', .7); line(c, 5, 10, 3 - pull, 0, '#dfeaf6', .7);
  line(c, 2 - pull, -1, 16 - pull, -1, cls.color, 1.5);
}
function towerShield(c, cls) {
  poly(c, [-6, -27, 6, -29, 7, -10, 1, -3, -5, -9], grad(c, -6, -28, 7, -6, ['#c8d6ea', '#62748f', '#35425a']), '#e3c579', 1.6);
  poly(c, [0, -23, 3.5, -17, 0, -10, -3.5, -17], cls.color, '#fff', .6);
  line(c, -4, -25, -3.5, -12, '#ffffffaa', 1);
}

/* ---------- боец в полный рост: (0,0) — ступни, смотрит вправо ---------- */
function drawHero(c, cls, o) {
  const role = cls.role, id = cls.id, time = o.time, flash = o.flash > 0;
  const plate = role === 'tank' || role === 'war', rogue = role === 'dag' || role === 'arch';
  const robe = (role === 'mage' || role === 'summ' || role === 'sup') && id !== 'dancer';
  const base = { tank: '#62769a', war: '#80584a', dag: '#355a52', arch: '#5f5b3c', mage: '#41447a', summ: '#62406c', sup: '#8a7a56' }[role];
  const s = Math.sin(o.phase) * o.move, bob = o.move ? Math.abs(Math.cos(o.phase)) * 1.4 * o.move : Math.sin(time * 2.2) * .5;
  const swinging = o.swing > 0, p = swinging ? 1 - Math.min(1, o.swing / .25) : 0;
  const kind = cls.weapon === 'dual' ? (id === 'fist' ? 'fist' : role === 'dag' ? 'dagger' : 'sword')
    : id === 'halberd' ? 'halberd' : id === 'berserk' ? 'axe' : cls.weapon
    || { tank: 'sword', war: 'sword', dag: 'dagger', arch: 'bow', mage: 'staff', summ: 'staff', sup: 'sword' }[role];
  const dual = cls.weapon === 'dual' || (role === 'dag' && !cls.weapon), ranged = kind === 'bow' || kind === 'xbow';
  const skin = '#e8bd95';

  c.save();
  if (o.lean) c.rotate(o.move * .06);

  /* плащ */
  const wave = Math.sin(time * 5 + (o.seed || 0)) * 2, fly = o.move * 9;
  const cape = () => {
    c.beginPath(); c.moveTo(-6, -27 - bob);
    c.quadraticCurveTo(-12 - fly * .5, -18, -13 - fly + wave, -4 - fly * .5);
    c.quadraticCurveTo(-8 - fly * .5, -7 + wave * .5, -5 - fly * .3, -3);
    c.quadraticCurveTo(o.back ? 8 : -1, -1, o.back ? 9 : 2, -6);
    c.lineTo(6, -27 - bob); c.closePath();
    c.fillStyle = grad(c, 0, -28, -8, -2, [shade(cls.color, -.15), shade(cls.color, -.45), shade(cls.color, -.72)]); c.fill();
    c.strokeStyle = shade(cls.color, .15); c.lineWidth = .8; c.stroke();
  };
  if (!o.back) cape();

  /* задняя рука и второе оружие */
  const backHand = () => {
    const hx = o.cast ? -9 : -8, hy = (o.cast ? -33 : -18) - bob;
    line(c, -4, -25 - bob, hx, hy, shade(base, -.3), 3.6); circle(c, hx, hy, 2.2, shade(skin, -.2));
    if (dual) { c.save(); c.translate(hx, hy); c.rotate(o.cast ? -.3 : swinging ? -2 + p * 2.6 : -.85); drawWeapon(c, kind, cls, time, flash); c.restore(); }
    else if (kind === 'sword' && role === 'tank') { c.save(); c.translate(hx, hy); c.rotate(o.cast ? -.2 : swinging ? -1 + p * 2.9 : -.45); drawWeapon(c, kind, cls, time, flash); c.restore(); }
  };
  backHand();

  /* ноги */
  const leg = (x, k, col) => {
    const fx = x + k * 4.5, fy = -Math.max(0, k * Math.cos(o.phase)) * 3;
    line(c, x * .7, -13 - bob, fx, -4 + fy, col, 4.6);
    poly(c, [fx - 3, -6 + fy, fx + 2, -6 + fy, fx + 5.5, -1.5 + fy, fx + 5, .5 + fy, fx - 3, .5 + fy], plate ? '#8b9ab4' : '#4a3628', '#1c212c', .8);
    line(c, fx - 3, -5 + fy, fx + 2, -5 + fy, '#e3c579', 1.1);
  };
  leg(-3.5, -s, shade(base, -.45)); leg(3.5, s, shade(base, -.25));

  /* корпус */
  c.save(); c.translate(0, -bob);
  if (robe) {
    poly(c, [-6, -27, 6, -27, 8, -16, 11 + s, -3, 4, -1, 0, -3, -5, -1, -11 - o.move * 3, -3, -8, -16], grad(c, -9, -20, 10, -10, [shade(base, -.35), shade(base, .15), shade(base, -.4)]), '#1c212c', .9);
    poly(c, [-2, -22, 3, -22, 5 + s * .5, -3, -3 + s * .5, -3], shade(cls.color, -.35), '#e3c579', .7);
    line(c, -10, -4, 10 + s, -4, '#e3c579', 1);
  }
  poly(c, [-7, -27, 7, -27, 6, -18, 4.5, -12, -4.5, -12, -6, -18], grad(c, -7, -27, 7, -12, [shade(base, .4), base, shade(base, -.45)]), '#1c212c', .9);
  if (plate) {
    poly(c, [-4, -26, 5, -26, 4, -19, .5, -16, -3, -19], grad(c, -3, -26, 4, -17, ['#e8f0fc', '#8fa0bd', '#4d5a73']), '#e3c579', .9);
    circle(c, .5, -21.5, 1.7, cls.color);
    poly(c, [-5, -12, 5, -12, 7, -7, 2, -8, 0, -6, -2, -8, -7, -7], shade(base, -.2), '#e3c579', .7);
  } else {
    line(c, -5, -26, 4, -13, shade(cls.color, -.1), 1.6); line(c, -3, -20, 3, -20, '#ffffff33', .8);
  }
  line(c, -5, -13, 5, -13, '#3a2a1c', 2.6); c.fillStyle = '#e3c579'; c.fillRect(-1, -14.5, 3, 3);
  if (o.back) cape();

  /* голова */
  const hy = -33;
  if (plate) {
    poly(c, [-6, hy + 5, -6.5, hy - 3, -3, hy - 7, 3, hy - 7, 6.5, hy - 2, 6, hy + 5, 1, hy + 7], grad(c, -6, hy - 6, 6, hy + 5, ['#eef5ff', '#8d9db8', '#414d66']), '#232b3a', .9);
    if (!o.back) { line(c, 0, hy - .5, 6, hy - .5, '#10131a', 2.2); line(c, 3, hy + 1, 3, hy + 5, '#10131a', .9); line(c, 2, hy - .5, 5.5, hy - .5, cls.color, .9); }
    line(c, -5, hy - 4, 5, hy - 4, '#e3c579', 1.1);
    c.strokeStyle = cls.color; c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath(); c.moveTo(1, hy - 7); c.quadraticCurveTo(-4, hy - 13, -10 - fly * .4, hy - 6 + wave * .5); c.stroke();
  } else if (rogue) {
    circle(c, .5, hy, 5.2, skin);
    poly(c, [-8, hy + 7, -7, hy - 3, -2, hy - 8, 4, hy - 7, 7, hy - 2, 4, hy - 2.5, -1, hy - 2, -2, hy + 7], grad(c, -6, hy - 7, 4, hy + 5, [shade(cls.color, -.25), shade(base, -.3)]), '#161b25', .9);
    if (o.back) circle(c, 0, hy, 6.2, shade(base, -.2), '#161b25', .8);
    else {
      c.fillStyle = '#0006'; c.fillRect(-1, hy - 2.5, 7, 3);
      circle(c, 3.6, hy - .8, .9, shade(cls.color, .4));
      if (role === 'dag') poly(c, [-1, hy + 1, 6, hy + .5, 4, hy + 5, 0, hy + 5.5], '#1d232f', cls.color, .6);
    }
  } else {
    circle(c, .5, hy, 5.6, o.back ? shade(cls.color, -.45) : skin, '#3a2a22', .7);
    if (role === 'sup') {
      poly(c, [-6.5, hy + 6, -6.5, hy - 4, 0, hy - 7, 6, hy - 4, 3, hy - 3.5, -2, hy - 1, -3, hy + 6], shade(cls.color, -.3));
      line(c, -4, hy - 4, 6, hy - 4, '#e3c579', 1.4); circle(c, 3, hy - 5, 1.4, cls.color);
    } else {
      poly(c, [-9, hy - 2, -3, hy - 5, -5 - fly * .3, hy - 15 + wave * .5, 3, hy - 8, 5, hy - 4, 9, hy - 2, 0, hy - 3.5], grad(c, -6, hy - 14, 6, hy - 2, [shade(cls.color, .1), shade(base, -.2)]), '#161b25', .9);
      line(c, -4, hy - 4.5, 5, hy - 4, '#e3c579', 1.2);
    }
    if (!o.back) {
      if (role === 'sup') { circle(c, 3.2, hy - .3, .9, '#2a2230'); line(c, 1.5, hy + 3, 4.5, hy + 3, '#8a5a4a', .7); }
      else { c.fillStyle = '#0005'; c.fillRect(-1, hy - 3, 7, 3); glowDot(c, 1.4, hy - .6, 1, shade(cls.color, .3)); glowDot(c, 4.6, hy - .6, 1, shade(cls.color, .3)); }
    }
  }

  /* наплечники */
  if (plate) {
    const big = role === 'tank' ? 1.25 : 1;
    [-6.5, 6.5].forEach(x => {
      oval(c, x, -26, 4.8 * big, 4 * big, grad(c, x - 4, -30, x + 4, -22, ['#f0f6ff', '#7f90ad', '#3d4961']), '#e3c579', 1);
      poly(c, [x - 1.5, -29 * big, x + (x > 0 ? 3 : -3), -35 * big + 2, x + 2, -29 * big], '#c9d6ea', '#3d4961', .6);
    });
  } else {
    circle(c, -5.5, -25, 2.8, shade(cls.color, -.3), '#e3c579', .6); circle(c, 5.5, -25, 2.8, shade(cls.color, -.15), '#e3c579', .6);
  }
  c.restore();

  /* передняя рука и оружие */
  let hx = 9, wy = -18 - bob, ang = { sword: .55, dagger: .9, axe: .45, hammer: .45, halberd: .2, spear: .3, staff: .12, fist: 0 }[kind] || 0;
  if (swinging && !ranged) { ang = kind === 'fist' ? 0 : -1 + p * 2.8; hx = 9 + Math.sin(p * Math.PI) * (kind === 'fist' ? 9 : 4); wy -= (1 - p) * 8; }
  if (o.cast) { hx = 9; wy = -31 - bob + Math.sin(time * 5); ang = .05; }
  if (role === 'tank') {
    line(c, 4, -25 - bob, 9, -18 - bob, base, 3.8);
    c.save(); c.translate(9 + (swinging ? Math.sin(p * Math.PI) * 3 : 0), (o.cast ? -5 : 0) - bob); towerShield(c, cls); c.restore();
  } else {
    line(c, 4, -25 - bob, hx, wy, shade(base, .1), 3.8);
    c.save(); c.translate(hx, wy);
    const pull = o.cast ? 6 : swinging ? (1 - p) * 6 : 1;
    if (kind === 'bow') { c.rotate(o.cast ? -.35 : 0); drawBow(c, cls, pull, flash); }
    else if (kind === 'xbow') { c.rotate(o.cast ? -.35 : 0); drawXbow(c, cls, pull * .6); }
    else { c.rotate(ang); drawWeapon(c, kind, cls, time, flash); }
    c.restore();
    circle(c, hx, wy, 2.3, kind === 'fist' ? '#c9a86a' : skin, '#3a2a22', .6);
    if (swinging && kind === 'dagger') {
      c.globalAlpha *= 1 - p; c.strokeStyle = id === 'wind' ? '#9ceeff' : id === 'peak' ? '#86ff91' : cls.color; c.lineWidth = 4;
      c.beginPath(); c.arc(4, -22, 18, -1.6, -1.6 + p * 3); c.stroke(); c.globalAlpha /= 1 - p || 1;
    }
  }
  c.restore();
}

/* ---------- питомцы ---------- */
function drawPet(c, name, color, a, time) {
  const s = Math.sin(a.phase * 1.2) * a.move, bob = Math.sin(time * 3) * .6;
  const legs = (col, hoof, h, w) => [[-8, -s], [-5, s], [6, s], [9, -s]].forEach((l, i) => {
    const x = l[0] + l[1] * 4, y = -Math.max(0, l[1]) * 2;
    line(c, l[0], -h, x, y - 1, i % 2 ? col : shade(col, -.3), w); circle(c, x + 1, y - 1, w * .55, hoof);
  });
  c.save(); c.scale(a.dir, 1);
  if (name === 'Пантера' || name === 'Кот') {
    const cat = name === 'Кот', fur = cat ? '#9a6aa8' : '#57508a';
    if (cat) c.scale(.85, .85);
    c.strokeStyle = fur; c.lineWidth = cat ? 3 : 3.6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-10, -11); c.quadraticCurveTo(-21, -10 + Math.sin(time * 4) * 3, -17, -23 + Math.sin(time * 3) * 2); c.stroke();
    legs(fur, shade(fur, .2), 9, 3.4);
    oval(c, -1, -11 + bob, 12, 6, grad(c, 0, -17, 0, -5, [shade(fur, .3), fur, shade(fur, -.3)]), '#14101f', .8);
    circle(c, 11, -16 + bob, cat ? 6.5 : 5.5, fur, '#14101f', .8);
    poly(c, [7, -20 + bob, 8, -26 + bob, 11, -21 + bob], fur, color, .7); poly(c, [12, -21 + bob, 15, -26 + bob, 16, -19 + bob], fur, color, .7);
    oval(c, 15, -14 + bob, 3, 2.4, shade(fur, .25));
    glowDot(c, 10.5, -17 + bob, 1, cat ? '#ffd34d' : '#8dffcf'); glowDot(c, 14, -17 + bob, 1, cat ? '#ffd34d' : '#8dffcf');
    line(c, -4, -16 + bob, 6, -15 + bob, color, 1);
  } else if (name === 'Голем') {
    const rock = (pts) => poly(c, pts, grad(c, -12, -34, 12, 0, ['#b3bfcc', '#6f7d8e', '#3d4857']), '#232b36', 1);
    [[-6, -s], [6, s]].forEach(l => { const x = l[0] + l[1] * 3, y = -Math.max(0, l[1]) * 2; rock([x - 5, y - 11, x + 4, y - 11, x + 6, y, x - 5, y]); });
    rock([-13, -27 + bob, -6, -33 + bob, 8, -32 + bob, 13, -25 + bob, 8, -10, -8, -10]);
    rock([-4, -38 + bob, 5, -39 + bob, 7, -31 + bob, -5, -30 + bob]);
    [[-14, s], [14, -s]].forEach(l => { const x = l[0] + l[1] * 3; rock([x - 4, -27, x + 4, -27, x + 6, -13, x - 3, -9, x - 6, -14]); });
    const glow = .65 + Math.sin(time * 4) * .35;
    c.globalAlpha *= glow; line(c, 0, -28 + bob, 0, -15 + bob, '#6ff0ff', 1.6); line(c, -5, -24 + bob, 5, -19 + bob, '#6ff0ff', 1.4); line(c, 5, -24 + bob, -5, -19 + bob, '#6ff0ff', 1.4);
    glowDot(c, 0, -35 + bob, 1.3, '#6ff0ff'); glowDot(c, 4, -35 + bob, 1.3, '#6ff0ff'); c.globalAlpha /= glow;
  } else if (name === 'Скелет') {
    const bone = '#e6e0c8';
    [[-3, -s], [3, s]].forEach(l => { const x = l[0] + l[1] * 4; line(c, l[0], -12, (l[0] + x) / 2 + 2, -6, bone, 2); line(c, (l[0] + x) / 2 + 2, -6, x, 0, bone, 2); line(c, x, 0, x + 3, 0, bone, 2); });
    line(c, 0, -12, 0, -25 + bob, bone, 2.2);
    for (let i = 0; i < 3; i++) line(c, -5 + i, -22 + i * 3 + bob, 5 - i, -22 + i * 3 + bob, bone, 1.5);
    circle(c, 1, -30 + bob, 5.4, bone, '#5d5844', .8); c.fillStyle = bone; c.fillRect(0, -26 + bob, 5, 3);
    circle(c, 1, -30.5 + bob, 1.5, '#151515'); circle(c, 4.6, -30.5 + bob, 1.5, '#151515'); glowDot(c, 1, -30.5 + bob, .6, color); glowDot(c, 4.6, -30.5 + bob, .6, color);
    line(c, 0, -23 + bob, 9, -17, bone, 1.8);
    c.save(); c.translate(9, -17); c.rotate(.6 + Math.sin(time * 7) * .15 * a.move); line(c, 0, 3, 0, -17, '#9a6a4a', 3); line(c, -3, -1, 3, -1, '#6a4a32', 2); c.restore();
    line(c, 0, -23 + bob, -6, -18, bone, 1.8); circle(c, -7, -17, 6, '#6a4a32', '#a98a5a', 1.6); circle(c, -7, -17, 1.8, '#9aa4b2');
  } else if (name === 'Единорог') {
    c.strokeStyle = '#ffd6f4'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-11, -17); c.quadraticCurveTo(-21, -16, -18 + Math.sin(time * 3) * 2, -5); c.stroke();
    legs('#e9eef8', '#e3c579', 12, 3);
    oval(c, -1, -16 + bob, 12, 7, grad(c, 0, -23, 0, -9, ['#ffffff', '#e4eafa', '#a9b4d4']), '#7c86a8', .8);
    poly(c, [4, -20 + bob, 9, -32 + bob, 14, -32 + bob, 12, -18 + bob], '#eef2fc', '#7c86a8', .7);
    poly(c, [8, -35 + bob, 13, -35 + bob, 20, -28 + bob, 18, -25 + bob, 10, -28 + bob], '#ffffff', '#7c86a8', .8);
    poly(c, [9, -34 + bob, 9, -40 + bob, 12, -35 + bob], '#eef2fc', '#7c86a8', .6);
    poly(c, [12, -35 + bob, 19, -46 + bob, 15, -34 + bob], '#ffd55a', '#a87a20', .6);
    circle(c, 14, -31 + bob, 1.1, '#3a4a8a');
    for (let i = 0; i < 4; i++) glowDot(c, 8 - i * 3 + Math.sin(time * 5 + i), -33 + i * 4 + bob, 2, i % 2 ? '#b8f4ff' : '#ffc4f0');
  } else { /* Призрак */
    const f = Math.sin(time * 3) * 3 - 6, al = c.globalAlpha;
    for (let i = 3; i > 0; i--) { c.globalAlpha = al * .16; circle(c, -i * 5 - a.move * i * 2, -6 + f * .4 + Math.sin(time * 4 + i) * 2, 7 - i, color); }
    c.globalAlpha = al * .72;
    poly(c, [-8, -26 + f, -3, -35 + f, 5, -34 + f, 9, -26 + f, 10, -10 + f, 5, -14 + f, 2, -5 + f, -2, -12 + f, -7, -4 + f, -12, -10 + f], grad(c, 0, -34 + f, 0, -4 + f, ['#d6d8ff', color, '#2c2c60']), '#dfe4ff', .8);
    c.globalAlpha = al;
    oval(c, 2, -28 + f, 4.5, 5, '#12122a'); glowDot(c, 1, -29 + f, 1, '#aef6ff'); glowDot(c, 4.6, -29 + f, 1, '#aef6ff');
    line(c, 6, -20 + f, 14, -17 + f + Math.sin(time * 5) * 2, color, 2);
  }
  c.restore();
}

/* ---------- статусы и касты ---------- */
function magicCircle(c, f, time) {
  const col = f.cls.color, k = 1 - f.cast.t / f.cast.total;
  c.save(); c.translate(f.x, f.y + 8); c.scale(1, .45);
  c.globalAlpha = .22; circle(c, 0, 0, 30, col); c.globalAlpha = .95;
  circle(c, 0, 0, 30, null, col, 2.2); circle(c, 0, 0, 25, null, '#ffffffaa', .9); circle(c, 0, 0, 13, null, col, 1.4);
  c.rotate(time * 1.6);
  for (let t = 0; t < 2; t++) {
    const p = [];
    for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + t * Math.PI / 3; p.push(Math.cos(a) * 25, Math.sin(a) * 25); }
    poly(c, p, null, col, 1.2);
  }
  c.rotate(-time * 2.8);
  for (let i = 0; i < 8; i++) { c.save(); c.rotate(i * TAU / 8); line(c, 27, -2, 29, 2, '#fff', 1); line(c, 29, -2, 27, 1, '#fff', 1); c.restore(); }
  c.restore();
  for (let i = 0; i < 9; i++) {
    const u = (time * .9 + i / 9) % 1, a = i * 2.4 + time;
    c.globalAlpha = (1 - u) * (.4 + k * .6); circle(c, f.x + Math.cos(a) * 24, f.y + 8 + Math.sin(a) * 10 - u * 46, 1.7, i % 3 ? col : '#fff');
  }
  c.globalAlpha = 1;
}
function crystal(c, x, y, h) {
  poly(c, [x - 3.5, y, x - 1, y - h, x + 3, y - h * .6, x + 3.5, y], grad(c, x - 3, y - h, x + 3, y, ['#ffffff', '#9fe4ff', '#3f8fc8']), '#e8fbff', .7);
}
function drawStatusBack(c, f) {
  if (has(f, 'root') || has(f, 'slow')) {
    const big = has(f, 'root') ? 1 : .65;
    oval(c, f.x, f.y + 8, 18, 8, '#9fe0ff33', '#cfefff99', 1);
    [[-12, -3, 11], [0, -6, 9], [12, -3, 12]].forEach(q => crystal(c, f.x + q[0], f.y + 8 + q[1], q[2] * big));
  }
}
function drawStatusFront(c, f, time) {
  const x = f.x, y = f.y + 8;
  if (has(f, 'root') || has(f, 'slow')) {
    const big = has(f, 'root') ? 1 : .65;
    [[-15, 3, 10], [-5, 7, 13], [7, 6, 9], [15, 2, 12]].forEach(q => crystal(c, x + q[0], y + q[1], q[2] * big));
  }
  if (has(f, 'fear')) for (let i = 0; i < 3; i++) {
    const a = time * 2.5 + i * TAU / 3, sx = x + Math.cos(a) * 16, sy = y - 36 + Math.sin(a) * 6;
    c.globalAlpha = .4; circle(c, sx - Math.cos(a) * 4, sy + 4, 7, '#2a1040'); circle(c, sx, sy + 9, 5, '#2a1040'); c.globalAlpha = 1;
    circle(c, sx, sy, 4, '#cbbfe0'); c.fillStyle = '#cbbfe0'; c.fillRect(sx - 2, sy + 2, 4, 3);
    circle(c, sx - 1.5, sy, 1.1, '#2a1040'); circle(c, sx + 1.5, sy, 1.1, '#2a1040');
  }
  if (has(f, 'stun')) for (let i = 0; i < 4; i++) {
    const a = time * 5 + i * TAU / 4, sx = x + Math.cos(a) * 13, sy = y - 46 + Math.sin(a) * 4.5, p = [];
    for (let n = 0; n < 10; n++) { const r = n % 2 ? 1.8 : 4.4, q = n * Math.PI / 5 - Math.PI / 2; p.push(sx + Math.cos(q) * r, sy + Math.sin(q) * r); }
    poly(c, p, '#ffd84a', '#8a5a00', .7);
  }
  if (has(f, 'invul')) {
    c.save();
    c.beginPath(); c.ellipse(x, y - 8, 23, 40, 0, Math.PI, TAU); c.ellipse(x, y - 8, 23, 9, 0, 0, Math.PI); c.closePath();
    c.fillStyle = '#ffe9a82e'; c.fill(); c.strokeStyle = '#ffe9a8'; c.lineWidth = 1.6; c.stroke();
    for (const k of [.35, .75]) {
      const w = Math.cos(time * 1.5 + k * 3) * 23;
      c.beginPath(); c.ellipse(x, y - 8, Math.abs(w), 40, 0, Math.PI, TAU); c.strokeStyle = '#ffe9a866'; c.lineWidth = 1; c.stroke();
    }
    for (let i = 0; i < 6; i++) {
      const a = time * 1.2 + i * TAU / 6, rx = x + Math.cos(a) * 19, ry = y - 24 + Math.sin(a) * 7;
      line(c, rx - 2, ry - 3, rx + 2, ry + 3, '#fff3c4', 1.2); line(c, rx + 2, ry - 3, rx, ry, '#fff3c4', 1.2);
    }
    c.restore();
  }
}

/* ---------- арена ---------- */
const OBS_H = o => o.k === 'fountain' ? 16 : o.k === 'statue' ? 22 : o.k === 'wall' ? 24 : o.r > 20 ? 52 : 42;
let floorCache = null;
function paintFloor(c) {
  c.fillStyle = '#1a2231'; c.fillRect(0, 0, W, H);
  let seed = 7;
  const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  /* ряды плит: чем ближе к низу, тем выше — лёгкая перспектива */
  for (let y = 0, row = 0; y < H; row++) {
    const h = 24 + y / H * 20, w = h * 1.55;
    for (let x = row % 2 ? -w / 2 : 0; x < W; x += w) {
      const v = Math.floor(r() * 14), base = 'rgb(' + (43 + v) + ',' + (54 + v) + ',' + (73 + v) + ')';
      c.fillStyle = base; c.fillRect(x + 1, y + 1, w - 2, h - 2);
      line(c, x + 2, y + 2, x + w - 2, y + 2, '#ffffff17', 1); line(c, x + 2, y + h - 2, x + w - 2, y + h - 2, '#00000055', 1.5);
      if (r() < .2) {
        let px = x + r() * w * .7 + 4, py = y + 4;
        c.strokeStyle = '#111826aa'; c.lineWidth = .8; c.beginPath(); c.moveTo(px, py);
        for (let i = 0; i < 3; i++) { px += r() * 10 - 4; py += r() * h / 4; c.lineTo(px, py); }
        c.stroke();
      }
    }
    y += h;
  }
  c.save(); c.translate(200, 300);
  circle(c, 0, 0, 112, '#cdb68110', '#cdb68166', 3); circle(c, 0, 0, 96, null, '#cdb68144', 1); circle(c, 0, 0, 44, null, '#9fd3ea33', 2);
  for (let i = 0; i < 24; i++) { c.save(); c.rotate(i * TAU / 24); line(c, 100, -3, 107, 3, '#cdb68166', 1.2); line(c, 107, -3, 101, 0, '#cdb68166', 1.2); c.restore(); }
  for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * TAU / 4); poly(c, [-7, -46, 0, -92, 7, -46], '#9fd3ea14', '#9fd3ea33', 1); c.restore(); }
  c.restore();
  const v = c.createRadialGradient(200, 300, 130, 200, 300, 390);
  v.addColorStop(0, '#0000'); v.addColorStop(1, '#000a'); c.fillStyle = v; c.fillRect(0, 0, W, H);
  /* золотая рамка */
  c.lineWidth = 8; c.strokeStyle = '#4a3a1c'; c.strokeRect(4, 4, W - 8, H - 8);
  c.lineWidth = 4; c.strokeStyle = grad(c, 0, 0, W, H, ['#ffe9ae', '#a8843f', '#f0d48c', '#8a6a2c', '#ffe9ae']); c.strokeRect(3.5, 3.5, W - 7, H - 7);
  c.lineWidth = 1; c.strokeStyle = '#fff3c466'; c.strokeRect(8.5, 8.5, W - 17, H - 17);
  for (let y = 40; y < H; y += 80) for (const x of [4.5, W - 4.5]) poly(c, [x, y - 6, x + 4, y, x, y + 6, x - 4, y], '#6fc4ea', '#fff3c4', .8);
}
function drawFloor(c) {
  const key = c.canvas.width + 'x' + c.canvas.height;
  if (!floorCache || floorCache.key !== key) {
    const cv = document.createElement('canvas'); cv.width = c.canvas.width; cv.height = c.canvas.height;
    const g = cv.getContext('2d'); g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); paintFloor(g);
    floorCache = { key, cv };
  }
  c.drawImage(floorCache.cv, 0, 0, W, H);
}
function flame(c, x, y, time, seed) {
  const k = Math.sin(time * 11 + seed) * 2, j = Math.sin(time * 7 + seed * 2) * 2;
  const tongue = (w, h, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x - w, y - h * .5, x + j, y - h); c.quadraticCurveTo(x + w, y - h * .5, x + w, y); c.closePath(); c.fill(); };
  c.globalAlpha = .18; circle(c, x, y - 7, 18 + k, '#3fa8ff'); c.globalAlpha = 1;
  tongue(7, 18 + k, '#1f6fe0cc'); tongue(4.5, 13 - k * .5, '#4fc4ff'); tongue(2.2, 7, '#e8fbff');
}
function brazier(c, x, y, time, seed) {
  oval(c, x + 3, y + 3, 13, 5, '#0007');
  poly(c, [x - 8, y + 2, x - 3, y - 6, x - 3, y - 14, x + 3, y - 14, x + 3, y - 6, x + 8, y + 2], '#5a4a2c', '#cdb681', 1);
  poly(c, [x - 11, y - 20, x + 11, y - 20, x + 6, y - 13, x - 6, y - 13], grad(c, x - 11, y, x + 11, y, ['#f4dc9a', '#8a6c34', '#4a3818']), '#2a2010', .8);
  oval(c, x, y - 20, 11, 3.5, '#173a5c', '#e3c579', 1.2);
  flame(c, x, y - 20, time, seed);
}
function column(c, x, y, r, h) {
  const stone = grad(c, x - r, 0, x + r, 0, ['#8294b0', '#b4c2d8', '#5c6b85', '#323c50']);
  const drum = (rr, y0, y1) => {
    c.beginPath(); c.moveTo(x - rr, y1); c.lineTo(x - rr, y0); c.ellipse(x, y0, rr, rr * .45, 0, Math.PI, TAU); c.lineTo(x + rr, y1); c.ellipse(x, y1, rr, rr * .45, 0, 0, Math.PI); c.closePath();
    c.fillStyle = stone; c.fill(); c.strokeStyle = '#1e2635'; c.lineWidth = .9; c.stroke();
  };
  const cap = (rr, y0) => oval(c, x, y0, rr, rr * .45, grad(c, x - rr, y0 - rr * .4, x + rr, y0 + rr * .4, ['#e4eefc', '#92a3bf']), '#e3c579', 1);
  drum(r, y - 9, y); cap(r, y - 9);
  drum(r * .68, y - h, y - 10);
  for (const k of [-.4, 0, .4]) line(c, x + r * k, y - h + 6, x + r * k, y - 12, '#1e263555', 1.2);
  line(c, x - r * .46, y - h + 5, x - r * .46, y - 12, '#ffffff55', 1.6);
  drum(r * .9, y - h - 8, y - h); cap(r * .9, y - h - 8);
}
function statue(c, x, y, r, time) {
  column(c, x, y, r * .95, 14);
  const b = y - 22, stone = grad(c, x - 22, b - 34, x + 22, b, ['#c2cee0', '#72829c', '#353f54']);
  for (const d of [-1, 1]) poly(c, [x + d * 4, b - 18, x + d * 17, b - 36, x + d * 27, b - 30, x + d * 21, b - 23, x + d * 23, b - 14, x + d * 15, b - 16, x + d * 12, b - 7, x + d * 5, b - 9], stone, '#1e2635', 1);
  poly(c, [x - 9, b, x - 8, b - 12, x - 5, b - 20, x + 5, b - 20, x + 8, b - 12, x + 9, b, x + 4, b, x, b - 6, x - 4, b], stone, '#1e2635', 1);
  circle(c, x, b - 25, 6.5, stone, '#1e2635', 1);
  poly(c, [x - 6, b - 28, x - 10, b - 37, x - 2, b - 31], '#aab8ce', '#1e2635', .7); poly(c, [x + 6, b - 28, x + 10, b - 37, x + 2, b - 31], '#8a9ab4', '#1e2635', .7);
  const k = .7 + Math.sin(time * 2 + x) * .3;
  c.globalAlpha *= k; glowDot(c, x - 2.5, b - 25, 1.1, '#7fe4ff'); glowDot(c, x + 2.5, b - 25, 1.1, '#7fe4ff'); c.globalAlpha /= k;
}
function wall(c, o) {
  const h = 24, x = o.x, y = o.y - h;
  c.fillStyle = '#0006'; c.fillRect(x + 4, o.y + 6, o.w, o.h);
  c.fillStyle = grad(c, 0, y + o.h, 0, o.y + o.h, ['#6b7c99', '#35405a']); c.fillRect(x, y + o.h, o.w, h);
  for (let row = 0; row < 2; row++) {
    const ly = y + o.h + row * 12;
    line(c, x, ly + 12, x + o.w, ly + 12, '#1e263599', 1);
    for (let bx = x + (row ? 10 : 22); bx < x + o.w; bx += 24) line(c, bx, ly, bx, ly + 12, '#1e263599', 1);
  }
  c.fillStyle = grad(c, 0, y, 0, y + o.h, ['#b9c7dc', '#8495b0']); c.fillRect(x, y, o.w, o.h);
  line(c, x, y + 1, x + o.w, y + 1, '#ffffffaa', 1.5); line(c, x, y + o.h, x + o.w, y + o.h, '#e3c579', 2);
  c.strokeStyle = '#1e2635'; c.lineWidth = 1; c.strokeRect(x, y, o.w, o.h + h);
}
function fountain(c, o, time) {
  const r = o.r;
  oval(c, o.x + 5, o.y + 7, r, r * .8, '#0006');
  oval(c, o.x, o.y, r, r * .82, '#3f4c66', '#1e2635', 1.5);
  oval(c, o.x, o.y - 12, r, r * .82, grad(c, o.x - r, o.y - r, o.x + r, o.y + r, ['#c2d0e6', '#66779a']), '#e3c579', 1.5);
  oval(c, o.x, o.y - 12, r - 9, (r - 9) * .8, grad(c, 0, o.y - 50, 0, o.y + 20, ['#1c4f7a', '#4a93c0']), '#1e2635', 1);
  for (let i = 0; i < 3; i++) { const q = (time * 12 + i * 14) % 42 + 4; oval(c, o.x, o.y - 12, q, q * .8, null, '#bfe8ff66', 1.2); }
  column(c, o.x, o.y - 8, 13, 24);
  for (let i = 0; i < 14; i++) {
    const u = (time * .8 + i / 14) % 1, d = i % 2 ? 1 : -1, sp = 8 + (i % 5) * 4;
    c.globalAlpha = 1 - u * .6; circle(c, o.x + d * u * sp, o.y - 42 - Math.sin(u * Math.PI) * 14 + u * 26, 1.6, '#d6f4ff');
  }
  c.globalAlpha = 1; glowDot(c, o.x, o.y - 45, 3, '#bfefff');
}
function gate(c, q, time) {
  const h = 34 * (1 - M.gate), y = q.y + q.h;
  if (h < 1) return;
  c.globalAlpha = 1 - M.gate * .6;
  c.fillStyle = '#0006'; c.fillRect(q.x, y - 3, q.w, 7);
  for (let x = 12; x < W - 6; x += 17) { line(c, x, y, x, y - h, '#56647c', 3.4); line(c, x - .8, y, x - .8, y - h, '#aebcd4', 1); poly(c, [x - 3, y - h, x, y - h - 7, x + 3, y - h], '#e3c579'); }
  for (const k of [.3, .8]) { line(c, q.x + 6, y - h * k, q.w - 6, y - h * k, '#8a6c34', 4); line(c, q.x + 6, y - h * k - 1, q.w - 6, y - h * k - 1, '#f0d48c', 1.4); }
  c.globalAlpha = 1;
}

/* ---------- сцена ---------- */
function drawUnit(c, f, time) {
  const a = animOf(f, time), y = f.y + 8;
  oval(c, f.x, y, 14, 6, '#0008');
  oval(c, f.x, y, 17, 7.5, null, f.isP ? '#9fd3ea' : '#e0707c', 1.6);
  drawStatusBack(c, f);
  c.save(); c.translate(f.x, y); c.scale(a.dir, 1);
  drawHero(c, f.cls, { time, phase: a.phase, move: a.move, swing: f.swing, flash: f.flash, cast: !!f.cast, back: Math.sin(f.face) < -.6, lean: true, seed: f.isP ? 0 : 2 });
  c.restore();
  if (f.flash > 0) { c.globalAlpha = Math.min(.35, f.flash * 2.5); oval(c, f.x, y - 20, 14, 23, '#fff'); c.globalAlpha = 1; }
  drawStatusFront(c, f, time);
}
function drawPetUnit(c, f, time) {
  const p = f.pet, a = animOf(p, time);
  oval(c, p.x, p.y + 8, p.name === 'Голем' ? 16 : 12, p.name === 'Голем' ? 6 : 4.5, '#0007', f.isP ? '#9fd3ea99' : '#e0707c99', 1);
  c.save(); c.translate(p.x, p.y + 8); drawPet(c, p.name, f.cls.color, a, time); c.restore();
}
function drawBars(c, f) {
  const x = f.x - 18, y = Math.max(10, f.y - 48);
  c.fillStyle = '#000c'; c.fillRect(x - 1, y - 1, 38, 9);
  c.fillStyle = '#c9a24c'; c.fillRect(x, y, 36 * clamp(f.wp / f.maxWp, 0, 1), 3);
  c.fillStyle = f.isP ? '#5fb4d0' : '#c85560'; c.fillRect(x, y + 3, 36 * clamp(f.hp / f.maxHp, 0, 1), 4);
  c.font = '11px system-ui'; c.textAlign = 'center'; c.fillStyle = '#fff';
  c.fillText(Object.keys(ST_ICONS).filter(k => has(f, k)).map(k => ST_ICONS[k]).join(''), f.x, y - 3);
  if (f.cast) {
    c.fillStyle = '#000c'; c.fillRect(f.x - 21, f.y + 19, 42, 6);
    c.fillStyle = f.cls.color; c.fillRect(f.x - 20, f.y + 20, 40 * clamp(1 - f.cast.t / f.cast.total, 0, 1), 4);
  }
}
function render(c, time) {
  drawFloor(c);
  if (M.mark) {
    c.globalAlpha = Math.min(1, M.mark.t / .6);
    const q = 12 + Math.sin(time * 8) * 2;
    oval(c, M.mark.x, M.mark.y + 6, q, q * .5, '#6ee89a33', '#6ee89a', 2);
    oval(c, M.mark.x, M.mark.y + 6, 4, 2, '#ffd34d');
    c.globalAlpha = 1;
  }
  for (const r of M.rings) {
    const k = clamp(r.t / .4, 0, 1), q = r.r * (1.2 - r.t);
    c.globalAlpha = k * .25; oval(c, r.x, r.y + 8, q, q * .6, r.color);
    c.globalAlpha = k; oval(c, r.x, r.y + 8, q, q * .6, null, r.color, 4); oval(c, r.x, r.y + 8, q * .8, q * .48, null, '#fff', 1);
  }
  c.globalAlpha = 1;
  const units = [M.e, M.p];
  for (const f of units) if (f.cast) magicCircle(c, f, time);

  /* всё объёмное рисуется от дальнего к ближнему */
  const bodies = [];
  units.forEach(f => {
    bodies.push({ x: f.x, y: f.y, draw: () => drawUnit(c, f, time) });
    if (f.pet && f.pet.hp > 0) bodies.push({ x: f.pet.x, y: f.pet.y, draw: () => drawPetUnit(c, f, time) });
  });
  const list = bodies.slice();
  [[20, 38], [380, 38], [20, 590], [380, 590]].forEach((q, i) => list.push({ y: q[1], draw: () => brazier(c, q[0], q[1], time, i * 2) }));
  for (const o of M.arena.obs) {
    const cx = o.r ? o.x : o.x + o.w / 2, half = o.r || o.w / 2;
    const base = o.r ? o.y : o.y + o.h / 2, top = (o.r ? o.y - o.r : o.y) - OBS_H(o) - 8;
    /* препятствие становится полупрозрачным, если за ним кто-то стоит */
    const hides = bodies.some(u => u.y < base && u.y > top && Math.abs(u.x - cx) < half + 8);
    list.push({ y: base, draw: () => {
      c.globalAlpha = hides ? .5 : 1;
      if (o.k === 'wall') wall(c, o);
      else if (o.k === 'fountain') fountain(c, o, time);
      else {
        oval(c, o.x + 8, o.y + 5, o.r * 1.15, o.r * .5, '#0007');
        if (o.k === 'statue') statue(c, o.x, o.y + 4, o.r, time); else column(c, o.x, o.y + 4, o.r, OBS_H(o));
      }
      c.globalAlpha = 1;
    } });
  }
  if (M.gate < 1) GATES.forEach(q => list.push({ y: q.y + q.h / 2, draw: () => gate(c, q, time) }));
  list.sort((a, b) => a.y - b.y).forEach(e => e.draw());

  for (const s of M.shots) {
    const a = Math.atan2(s.tgt.y - s.y, s.tgt.x - s.x), y = s.y - 14;
    oval(c, s.x, s.y + 8, s.size + 2, 2, '#0006');
    line(c, s.x - Math.cos(a) * 16, y - Math.sin(a) * 16, s.x, y, s.color, s.size);
    glowDot(c, s.x, y, s.size, s.color); circle(c, s.x, y, s.size * .5, '#fff');
  }
  for (const p of M.parts) { c.globalAlpha = clamp(p.t * 3, 0, 1); circle(c, p.x, p.y - 14, 2, p.color); }
  c.globalAlpha = 1;
  /* вспышки зарядов: золото — физический удар, голубой — магия */
  for (const a of M.arcs) {
    const k = clamp(a.t / .25, 0, 1), u = 1 - k, x = a.f.x, y = a.f.y - 14, hx = x + Math.cos(a.f.face) * 16, hy = y + Math.sin(a.f.face) * 10;
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = k; glowDot(c, hx, hy, 3 + u * 7, a.color); circle(c, hx, hy, 4 * k, '#fff');
    for (let i = 0; i < 8; i++) { const q = i * TAU / 8 + .4; line(c, hx + Math.cos(q) * (5 + u * 12), hy + Math.sin(q) * (5 + u * 12), hx + Math.cos(q) * (10 + u * 22), hy + Math.sin(q) * (10 + u * 22), a.color, 1.8); }
    c.strokeStyle = a.color; c.lineCap = 'round'; c.lineWidth = 7 * k + 1;
    c.beginPath(); c.arc(x, y, 22 + u * 8, a.f.face - 1.1, a.f.face + 1.1); c.stroke();
    c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 22 + u * 8, a.f.face - .8, a.f.face + .8); c.stroke();
    c.globalCompositeOperation = 'source-over';
  }
  c.globalAlpha = 1;
  units.forEach(f => drawBars(c, f));
  for (const f of units) {
    const p = f.pet;
    if (p && p.hp > 0) {
      const y = p.y - (p.name === 'Единорог' || p.name === 'Голем' ? 41 : 33);
      c.fillStyle = '#000b'; c.fillRect(p.x - 11, y - 1, 22, 5); c.fillStyle = '#7fd090'; c.fillRect(p.x - 10, y, 20 * clamp(p.hp / p.maxHp, 0, 1), 3);
    }
  }
  c.textAlign = 'center'; c.lineJoin = 'round';
  for (const f of M.floats) {
    const y = Math.max(f.size, f.y - 28);
    c.globalAlpha = clamp(f.t * 2, 0, 1); c.font = '700 ' + f.size + 'px system-ui';
    c.strokeStyle = '#000c'; c.lineWidth = 3; c.strokeText(f.text, f.x, y);
    c.fillStyle = f.color; c.fillText(f.text, f.x, y);
  }
  c.globalAlpha = 1;
}
/* превью героя в главном меню */
function drawHeroPreview(c, cls, time) {
  c.clearRect(0, 0, 300, 300);
  const g = c.createRadialGradient(150, 140, 10, 150, 140, 145);
  g.addColorStop(0, cls.color + '44'); g.addColorStop(1, cls.color + '00');
  circle(c, 150, 140, 145, g);
  c.fillStyle = grad(c, 0, 0, 0, 250, ['#fff6d066', '#fff6d026', '#fff6d000']);
  c.beginPath(); c.moveTo(122, 0); c.lineTo(178, 0); c.lineTo(245, 245); c.lineTo(55, 245); c.closePath(); c.fill();
  const tier = (rx, ry, y, h) => {
    c.beginPath(); c.moveTo(150 - rx, y); c.lineTo(150 - rx, y + h); c.ellipse(150, y + h, rx, ry, 0, Math.PI, 0, true); c.lineTo(150 + rx, y);
    c.fillStyle = grad(c, 150 - rx, 0, 150 + rx, 0, ['#70809c', '#a9b8d0', '#4a566e', '#283042']); c.fill(); c.strokeStyle = '#1a2130'; c.lineWidth = 1.5; c.stroke();
    oval(c, 150, y, rx, ry, grad(c, 150 - rx, y - ry, 150 + rx, y + ry, ['#d4e0f2', '#6f7f9c']), '#e3c579', 2);
  };
  tier(122, 32, 248, 18); tier(98, 27, 232, 18);
  c.save(); c.translate(150, 232); c.scale(1, .28);
  circle(c, 0, 0, 74, null, '#9fe4ff', 3); circle(c, 0, 0, 60, null, '#9fe4ff88', 2);
  c.rotate(time * .5);
  for (let i = 0; i < 12; i++) { c.save(); c.rotate(i * TAU / 12); line(c, 63, -4, 71, 4, '#dff8ff', 2.5); line(c, 71, -4, 65, 0, '#dff8ff', 2.5); c.restore(); }
  c.restore();
  for (let i = 0; i < 5; i++) { const x = 88 + i * 31; line(c, x, 260 + Math.sin(i) * 3, x + 4, 270, '#9fe4ff99', 2); line(c, x + 6, 261, x, 268, '#9fe4ff99', 1.5); }
  oval(c, 150, 232, 42, 11, '#0007');
  c.save(); c.translate(148, 232); c.scale(3.7, 3.7);
  drawHero(c, cls, { time, phase: 0, move: 0, swing: 0, flash: 0, cast: false, back: false });
  c.restore();
  for (let i = 0; i < 16; i++) {
    const u = (time * .12 + i * .137) % 1;
    c.globalAlpha = Math.sin(u * Math.PI); circle(c, 150 + Math.sin(i * 7.3) * 70 + Math.sin(time + i) * 4, 235 - u * 210, 1.6, i % 2 ? '#fff3c4' : '#bfefff');
  }
  c.globalAlpha = 1;
}

/* ============ ИНТЕРФЕЙС ============ */
const UI = {
  ready: false, pad: [],
  init() {
    this.canvas = $('arena'); this.ctx = this.canvas.getContext('2d'); this.hero = $('heroCanvas').getContext('2d');
    this.ready = true;
    document.addEventListener('pointerdown', e => { Sound.init(); if (e.target.closest && e.target.closest('button')) Sound.play('click'); });
    $('btnClass').onclick = $('heroCanvas').onclick = () => this.classSheet();
    $('btnArena').onclick = () => this.arenaSheet();
    $('btnSound').onclick = () => this.soundSheet();
    $('btnQueue').onclick = () => this.queue();
    $('btnReady').onclick = () => { if (M && M.phase === 'prep') startCount(); };
    $('modal').onclick = e => { if (e.target === $('modal') && !this.lock) this.close(); };
    window.addEventListener('resize', () => this.resize());
    this.bindMove();
    this.menu();
  },
  menu() {
    M = null;
    $('battle').classList.add('hidden'); $('menu').classList.remove('hidden');
    if (!unlocked(save.cls)) save.cls = STARTERS[0];
    const c = byId(save.cls), w = save.wins;
    $('rank').textContent = w >= 30 ? 'Легенда' : w >= 18 ? 'Чемпион' : w >= 8 ? 'Мастер' : w >= 3 ? 'Боец' : 'Новичок';
    $('points').textContent = save.points;
    $('btnClass').textContent = ROLES[c.role].i + ' ' + c.name;
    const a = ARENAS.find(x => x.id === save.arena);
    $('btnArena').textContent = '🏟️ ' + (a ? a.n : 'Случайный стадион');
  },
  sheet(html, lock) { this.lock = !!lock; $('sheet').innerHTML = html; $('modal').classList.remove('hidden'); },
  close() { $('modal').classList.add('hidden'); },
  each(sel, fn) { $('sheet').querySelectorAll(sel).forEach(el => { el.onclick = () => fn(el.dataset.id); }); },
  classSheet() {
    let html = '<h2>Выбор бойца</h2>';
    for (const r in ROLES) {
      html += '<h3>' + ROLES[r].i + ' ' + ROLES[r].n + '</h3><div class="grid3">' + CLASSES.filter(c => c.role === r).map(c =>
        '<button class="btn cls' + (unlocked(c.id) ? '' : ' locked') + (c.id === save.cls ? ' on' : '') + '" data-id="' + c.id + '">' + (unlocked(c.id) ? '' : '🔒 ') + c.name + '</button>').join('') + '</div>';
    }
    this.sheet(html + '<small class="center">Каждая победа открывает нового бойца</small>');
    this.each('.cls', id => { if (!unlocked(id)) return; save.cls = id; persist(); this.close(); this.menu(); });
  },
  arenaSheet() {
    this.sheet('<h2>Стадион</h2>' + [{ id: 'random', n: 'Случайный стадион' }].concat(ARENAS).map(a =>
      '<button class="btn pickArena" data-id="' + a.id + '">' + a.n + '</button>').join(''));
    this.each('.pickArena', id => { save.arena = id; persist(); this.close(); this.menu(); });
  },
  soundSheet() {
    this.sheet('<h2>Настройки</h2><label>Музыка<input type="range" id="volM" min="0" max="1" step="0.05" value="' + save.music + '"></label>' +
      '<label>Эффекты<input type="range" id="volS" min="0" max="1" step="0.05" value="' + save.sfx + '"></label>' +
      '<button class="btn" id="openAll">' + (save.all ? '✅ Все бойцы открыты' : 'Открыть все классы') + '</button><button class="btn primary small" id="closeS">Закрыть</button>');
    $('volM').oninput = e => { save.music = +e.target.value; Sound.volume(); persist(); };
    $('volS').oninput = e => { save.sfx = +e.target.value; Sound.volume(); persist(); Sound.play('tick'); };
    $('openAll').onclick = () => { save.all = !save.all; persist(); this.soundSheet(); this.menu(); };
    $('closeS').onclick = () => this.close();
  },
  queue() {
    this.sheet('<h2>Поиск соперника…</h2><p class="center">⏳</p>', true);
    setTimeout(() => {
      const pool = CLASSES.filter(c => c.id !== save.cls);
      const foe = pool[Math.floor(Math.random() * pool.length)];
      const arena = ARENAS.find(a => a.id === save.arena) || ARENAS[Math.floor(Math.random() * ARENAS.length)];
      this.close(); this.startBattle(byId(save.cls), foe, arena);
    }, 2000);
  },
  startBattle(pc, ec, arena) {
    newMatch(pc, ec, arena);
    Input.jx = Input.jy = 0;
    $('menu').classList.add('hidden'); $('battle').classList.remove('hidden');
    $('manager').classList.remove('hidden'); $('count').classList.add('hidden');
    this.buildPad(); this.buildManager(); this.resize();
    float(M.p, arena.n, '#f6e7bd', 16); Sound.play('magic');
  },
  buildManager() {
    const draw = () => {
      $('buffTitle').textContent = 'Баффы: ' + M.buffs.length + ' из 5';
      $('amuTitle').textContent = 'Талисманы: ' + M.amus.length + ' из 2';
      $('buffs').innerHTML = BUFFS.map(b => '<button class="btn pick' + (M.buffs.includes(b.k) ? ' on' : '') + (M.first && M.buffs.length < 5 && !M.buffs.includes(b.k) && AI_BUFFS[M.p.cls.role].includes(b.k) ? ' hint' : '') + '" data-id="' + b.k + '"><span>' + b.i + '</span>' + b.n + '</button>').join('');
      $('amulets').innerHTML = AMULETS.map(a => '<button class="btn pick' + (M.amus.includes(a.id) ? ' on' : '') + '" data-id="' + a.id + '"><span>' + a.i + '</span>' + a.n + '</button>').join('');
      $('btnReady').classList.toggle('hint', M.first && M.buffs.length === 5);
      const toggle = (list, id, max) => {
        const i = list.indexOf(id);
        if (i >= 0) list.splice(i, 1); else if (list.length < max) list.push(id);
        draw(); this.labelAmulets();
      };
      $('buffs').querySelectorAll('button').forEach(el => { el.onclick = () => toggle(M.buffs, el.dataset.id, 5); });
      $('amulets').querySelectorAll('button').forEach(el => { el.onclick = () => toggle(M.amus, el.dataset.id, 2); });
    };
    draw(); this.labelAmulets();
  },
  buildPad() {
    const pad = $('pad'); pad.innerHTML = ''; this.pad = [];
    const add = (icon, label, press, info) => {
      const b = document.createElement('button');
      b.className = 'btn act';
      b.innerHTML = '<span>' + icon + '</span>' + label + '<u></u><em></em><small></small>';
      b.onpointerdown = e => { e.preventDefault(); if (M) press(); };
      pad.appendChild(b); this.pad.push({ el: b, info, cost: b.querySelector('small'), u: b.querySelector('u'), em: b.querySelector('em') });
    };
    const p = () => M.p;
    const skill = i => {
      const s = p().cls.skills[i];
      add(s.i, s.n, () => useSkill(p(), i), () => ({ cd: p().cds[i], max: s.cd, mp: s.mp, low: p().mp < s.mp,
        off: M.phase === 'fight' && ['mana', 'far', 'blocked', 'locked'].includes(skillState(p(), i)) || p().mp < s.mp }));
    };
    const amulet = slot => add('📿', 'Талисман', () => useAmulet(p(), slot), () => { const a = p().amu[slot]; return a ? { cd: a.cd, max: a.def.cd } : { cd: 0, max: 1 }; });
    const potion = (k, icon, label) => add(icon, label, () => usePotion(p(), k), () => ({ cd: p().pots[k].cd, max: 12, n: p().pots[k].n }));
    skill(0); skill(1); potion('wp', '🟡', 'CP');
    skill(2); skill(3); potion('hp', '🔴', 'HP');
    amulet(0); amulet(1);
    add('🗡️', 'Атака', () => { p().auto = true; p().moveTo = null; }, () => ({ cd: 0, max: 1, on: p().auto }));
  },
  labelAmulets() {
    [6, 7].forEach((n, slot) => {
      const a = AMULETS.find(x => x.id === M.amus[slot]), el = this.pad[n].el;
      el.querySelector('span').textContent = a ? a.i : '📿';
      el.childNodes[1].textContent = a ? a.n : 'Талисман';
    });
  },
  onCount() { $('manager').classList.add('hidden'); $('count').classList.remove('hidden'); this.labelAmulets(); },
  onEnd(winner, reason, before, delta) {
    const match = M;
    setTimeout(() => {
      if (M !== match) return;
      const title = winner === M.p ? '🏆 Победа' : winner ? '💀 Поражение' : '🤝 Ничья';
      const fresh = winner === M.p && !save.all && UNLOCK_ORDER[2 + save.wins];
      this.sheet('<h2>' + title + '</h2><p class="center">' + reason + '</p>' +
        '<p class="center">Противник: ' + M.e.name + '</p>' +
        '<p class="center">Урон: ' + M.p.dealt + ' / ' + M.e.dealt + '</p>' +
        '<p class="center">Очки: ' + before + ' → <b>' + save.points + '</b> (' + (delta > 0 ? '+' : '') + delta + ')</p>' +
        (fresh ? '<p class="center">🔓 Открыт боец: ' + byId(fresh).name + '</p>' : '') +
        '<button class="btn primary small" id="again">Следующий бой</button><button class="btn" id="home">В меню</button>', true);
      $('again').onclick = () => { this.close(); this.menu(); this.queue(); };
      $('home').onclick = () => { this.close(); this.menu(); };
    }, 1200);
  },
  resize() {
    if (!this.ready || $('battle').classList.contains('hidden')) return;
    const box = $('field'), k = Math.min(box.clientWidth / W, box.clientHeight / H), dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.style.width = W * k + 'px'; this.canvas.style.height = H * k + 'px';
    this.canvas.width = Math.round(W * k * dpr); this.canvas.height = Math.round(H * k * dpr);
    this.ctx.setTransform(k * dpr, 0, 0, k * dpr, 0, 0);
  },
  bindMove() {
    const zone = $('joyZone'), joy = $('joy'), knob = joy.firstElementChild;
    let id = null, ox = 0, oy = 0;
    const reset = () => { id = null; Input.jx = Input.jy = 0; knob.style.transform = ''; joy.style.left = '50%'; joy.style.top = '50%'; };
    zone.addEventListener('pointerdown', e => {
      if (id !== null) return;
      id = e.pointerId; ox = e.clientX; oy = e.clientY;
      const r = zone.getBoundingClientRect();
      joy.style.left = (ox - r.left) + 'px'; joy.style.top = (oy - r.top) + 'px';
      zone.setPointerCapture(id);
    });
    zone.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return;
      let dx = e.clientX - ox, dy = e.clientY - oy;
      const d = Math.hypot(dx, dy), m = 40;
      if (d > m) { dx *= m / d; dy *= m / d; }
      knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      Input.jx = d > 6 ? dx / m : 0; Input.jy = d > 6 ? dy / m : 0;
    });
    zone.addEventListener('pointerup', reset); zone.addEventListener('pointercancel', reset);
    this.canvas.addEventListener('pointerdown', e => {
      if (!M || M.phase !== 'fight') return;
      const r = this.canvas.getBoundingClientRect();
      const p = { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
      if (dist(p, M.e) < 34) { M.p.auto = true; M.p.moveTo = null; }
      else { M.p.auto = false; M.p.moveTo = p; M.p.cast = null; M.mark = { x: p.x, y: p.y, t: .6 }; }
    });
  },
  hud(f, el) {
    const bar = (k, v, max) => '<div class="bar ' + k + '"><i style="width:' + clamp(v / max * 100, 0, 100) + '%"></i></div>';
    el.innerHTML = '<b>' + ROLES[f.cls.role].i + ' ' + f.name + '</b>' + bar('wp', f.wp, f.maxWp) + bar('hp', f.hp, f.maxHp) + bar('mp', f.mp, f.maxMp) +
      '<div class="fx">' + f.st.filter(e => e.tag !== 'npc').map(e => ST_ICONS[e.k] || (e.v > 0 ? '🔺' : '🔻')).join('') + '</div>';
  },
  frame(time) {
    if (!M) {
      drawHeroPreview(this.hero, byId(save.cls), time);
      return;
    }
    render(this.ctx, time);
    this.hud(M.p, $('hudP')); this.hud(M.e, $('hudE'));
    const s = Math.max(0, Math.ceil(M.time));
    $('timer').textContent = '0' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    if (M.phase === 'prep') $('prepTime').textContent = Math.ceil(M.t);
    if (M.phase === 'count') $('count').textContent = Math.max(1, Math.ceil(M.t));
    if (M.phase === 'fight') {
      $('count').textContent = M.t < 1 ? 'В БОЙ!' : '';
    }
    this.pad.forEach((b, i) => {
      const info = b.info();
      b.u.style.height = (info.cd > 0 ? info.cd / info.max * 100 : info.n === 0 ? 100 : 0) + '%';
      b.em.textContent = info.cd > 0 ? Math.ceil(info.cd) : info.n !== undefined ? '' : '';
      if (info.n !== undefined && info.cd <= 0) { b.em.textContent = '×' + info.n; b.em.style.alignItems = 'flex-start'; b.em.style.justifyContent = 'flex-end'; b.em.style.fontSize = '11px'; }
      else { b.em.style.alignItems = ''; b.em.style.justifyContent = ''; b.em.style.fontSize = ''; }
      b.el.classList.toggle('on', !!info.on);
      b.el.classList.toggle('off', !!info.off);
      b.cost.textContent = info.mp || '';
      b.cost.classList.toggle('low', !!info.low);
      b.el.classList.toggle('hint', M.first && i === 8 && M.phase === 'fight' && !M.p.auto && M.p.dealt === 0);
    });
  }
};

Object.assign(G, { useSkill, damage, isBehind, CLASSES, ARENAS, save, step, newMatch, startCount, think, getMatch: () => M });

if (document.getElementById('arena')) {
  UI.init();
  let last = performance.now();
  const loop = now => {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    step(dt); UI.frame(now / 1000);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
})();
