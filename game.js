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
/* тряска камеры: только картинка, на бой не влияет; слабый толчок не перебивает сильный */
function shake(amp, dur) {
  const q = M.shake, d = dur || .22;
  if (!q || q.t <= 0 || amp >= q.amp * q.t / q.dur) M.shake = { amp, t: d, dur: d };
}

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
  if (crit || rear) shake(rear ? 5 : 3.5);
  /* отдача спрайта: куда и насколько сильно отбросить */
  tgt.hurt = .2; tgt.hurtA = Math.atan2(tgt.y - src.y, tgt.x - src.x);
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
  f.strike = !['heal', 'buff', 'pet', 'wp', 'back'].includes(s.t);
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
    shake(6, .3);
    ring(f.x, f.y, s.r, s.mag ? '#8fd8ff' : '#ffd28a'); burst(f.x, f.y, f.cls.color, 24, 160);
    if (dist(f, t) <= s.r + R && los(f, t)) { if (s.pow) damage(f, t, atk * s.pow, s); control(f, t, s.st); }
    if (t.pet && t.pet.hp > 0 && dist(f, t.pet) <= s.r) t.pet.hp -= atk * Math.max(s.pow, .5);
    Sound.play(s.mag ? 'magic' : 'hit');
  } else if (s.t === 'back') {
    const a = Math.atan2(f.y - t.y, f.x - t.x);
    for (let n = 0; n < 18; n++) moveBy(f, Math.cos(a) * 6, Math.sin(a) * 6);
    burst(f.x, f.y, '#cfe8ff', 14); Sound.play('bow');
  } else if (s.t === 'dash') {
    shake(4.5);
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
    if (ranged) { shoot(f, t, s.mag ? f.cls.color : '#ffe2b0', s.mag ? 5 : 3, effect, fxKind(f.cls, s)); Sound.play(s.mag ? 'magic' : 'bow'); }
    else effect();
  }
}
/* вид снаряда — только для отрисовки */
function fxKind(cls, s) {
  if (s && !s.mag) return 'arrow';
  const n = s ? s.n : '';
  if (/Молни|Паралич|Гроз/.test(n)) return 'bolt';
  if (/Огн|огонь|Горен|Клеймо огня/.test(n)) return 'fire';
  if (/Лед|льда|Мороз|стужи/.test(n)) return 'ice';
  if (/Волна|Водян|Колыбель|Трясина/.test(n)) return 'water';
  if (/свет|Глас|зари|Кара|Дрожь/.test(n)) return 'holy';
  if (/тьмы|мрака|тени|Тён|Паутин|жизни|страх|ночь|Могиль|Страшил|Оковы кары/.test(n)) return 'dark';
  return { pyre: 'fire', imp: 'fire', arbiter: 'fire', rime: 'ice', storm: 'bolt', element: 'water', tide: 'water',
    healer: 'holy', oracle: 'holy', dawn: 'holy', chief: 'ice' }[cls.id] || 'dark';
}
function shoot(f, t, color, size, onHit, kind) {
  M.shots.push({ x: f.x, y: f.y, tgt: t, color, size, onHit, kind: kind || 'arrow' });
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
  f.swing = .22; f.strike = true; f.face = Math.atan2(t.y - f.y, t.x - f.x); f.flash = .1;
  charge(f, magic);
  const atk = (magic ? f.b.matk * .55 : f.b.patk) * (1 + val(f, 'atk')) * 1.25;
  const hit = () => { damage(f, t, atk, { mag: magic }); Sound.play('hit'); };
  if (f.range > 70) { shoot(f, t, magic ? f.cls.color : '#f4e6c4', magic ? 4 : 2.5, hit, magic ? fxKind(f.cls) : 'arrow'); Sound.play(magic ? 'magic' : 'bow'); }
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
    /* искры и осколки за снарядом */
    if (s.kind === 'fire') M.parts.push({ x: s.x + rnd(-3, 3), y: s.y + rnd(-3, 3), vx: rnd(-30, 30), vy: rnd(-45, 5), t: rnd(.18, .34), color: Math.random() < .5 ? '#ffb14a' : '#ff6a2a' });
    else if (s.kind === 'ice') M.parts.push({ x: s.x, y: s.y, vx: rnd(-20, 20), vy: rnd(-5, 25), t: .25, color: '#cdefff' });
    else if (s.kind !== 'arrow') M.parts.push({ x: s.x + rnd(-4, 4), y: s.y + rnd(-4, 4), vx: 0, vy: 0, t: .16, color: s.color });
  }
  M.shots = M.shots.filter(s => !s.done);
  M.parts.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.t -= dt; });
  M.parts = M.parts.filter(p => p.t > 0);
  M.arcs.forEach(a => { a.t -= dt; }); M.arcs = M.arcs.filter(a => a.t > 0);
  const m = M.mark;
  if (m && (!M.p.moveTo || dist(M.p, m) < 8)) { m.t -= dt; if (m.t <= 0) M.mark = null; }
  if (M.shake) M.shake.t -= dt;
  for (const f of [M.p, M.e]) if (f.hurt > 0) f.hurt -= dt;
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

/* смешивание двух hex-цветов */
function mix(a, b, k) {
  const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
  const m = sh => Math.round((x >> sh & 255) * (1 - k) + (y >> sh & 255) * k);
  return '#' + (1 << 24 | m(16) << 16 | m(8) << 8 | m(0)).toString(16).slice(1);
}
/* мягкое пятно света/тумана: рисуется один раз на цвет, дальше только drawImage */
const SOFT = {};
function soft(c, color, x, y, rx, ry, alpha, add) {
  let sp = SOFT[color];
  if (!sp) {
    sp = SOFT[color] = document.createElement('canvas'); sp.width = sp.height = 64;
    const g = sp.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color + 'ff'); gr.addColorStop(.4, color + '88'); gr.addColorStop(1, color + '00');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  }
  const a = c.globalAlpha, op = c.globalCompositeOperation;
  c.globalAlpha = a * alpha; if (add) c.globalCompositeOperation = 'lighter';
  c.drawImage(sp, x - rx, y - ry, rx * 2, ry * 2);
  c.globalAlpha = a; c.globalCompositeOperation = op;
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

/* ---------- пользовательские картинки: нет файла — остаётся векторная графика ---------- */
const ART = {};
if (typeof Image !== 'undefined') {
  ['arena'].concat(Object.keys(ROLES)).forEach(k => {
    const img = new Image();
    img.onerror = () => { delete ART[k]; };
    ART[k] = { img };
    img.src = k + '.png';
  });
}
const artReady = k => !!ART[k] && ART[k].img.complete && ART[k].img.naturalWidth > 0;
/* спрайт роли: один раз уменьшаем большую картинку и готовим белый и красный силуэты для вспышек */
function spriteOf(role) {
  if (!artReady(role)) return null;
  const a = ART[role];
  if (!a.body) {
    const im = a.img, k = Math.min(1, 384 / im.naturalHeight, 384 / im.naturalWidth);
    const make = tint => {
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(im.naturalWidth * k)); cv.height = Math.max(1, Math.round(im.naturalHeight * k));
      const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, cv.width, cv.height);
      if (tint) { g.globalCompositeOperation = 'source-in'; g.fillStyle = tint; g.fillRect(0, 0, cv.width, cv.height); }
      return cv;
    };
    a.body = make(); a.white = make('#ffffff'); a.red = make('#ff3b30');
  }
  return a;
}
const SPRITE_H = 58, SPRITE_W = 66; /* размер бойца на арене, в игровых единицах */
function drawSprite(c, sp, cv) {
  const k = Math.min(SPRITE_H / sp.body.height, SPRITE_W / sp.body.width), w = sp.body.width * k, h = sp.body.height * k;
  c.drawImage(cv || sp.body, -w / 2, -h, w, h);
}
const ease = t => t * t * (3 - 2 * t);
/* замах назад -> резкий выпад -> возврат; p идёт от 0 до 1 */
function lunge(p) {
  if (p < .3) return -ease(p / .3);
  if (p < .55) return -1 + 2.4 * ease((p - .3) / .25);
  return 1.4 * (1 - ease((p - .55) / .45));
}
/* боец-картинка на арене; (x, y) — точка под ногами */
function drawSpriteHero(c, sp, f, a, x, y, time) {
  const seed = f.isP ? 0 : 2, color = f.cls.color, melee = f.range <= 70, m = a.move;
  const br = Math.sin(time * 2.2 + seed) * (1 - m);
  let dx = 0, dy = 0, lift = 0, rot = Math.sin(time * 1.1 + seed) * .018 * (1 - m);
  let sx = 1 - br * .012, sy = 1 + br * .028;
  /* бег: переваливание, подскоки, наклон вперёд */
  const step = Math.sin(a.phase * .8);
  rot += step * .12 * m + .08 * m;
  lift += Math.abs(step) * 3.5 * m;
  sy *= 1 + (Math.abs(step) - .5) * .06 * m;
  /* удар */
  const p = f.swing > 0 && f.strike ? 1 - Math.min(1, f.swing / .25) : -1;
  if (p >= 0) {
    const q = lunge(p), reach = melee ? 9 : 4;
    dx += Math.cos(f.face) * reach * q; dy += Math.sin(f.face) * reach * q * .7;
    rot += q * (melee ? .17 : .08);
  }
  /* чтение заклинания: парение */
  if (f.cast) {
    const k = clamp((f.cast.total - f.cast.t) * 5, 0, 1);
    lift += k * (6 + Math.sin(time * 3.4) * 2);
    soft(c, color, x, y - 30 - lift, 34, 44, k * (.45 + Math.sin(time * 6) * .1), true);
  }
  /* отдача и оглушение */
  const hurt = clamp((f.hurt || 0) / .2, 0, 1);
  if (hurt) { dx += Math.cos(f.hurtA) * 5 * hurt; dy += Math.sin(f.hurtA) * 3.5 * hurt; rot -= .09 * hurt; }
  if (has(f, 'stun')) rot += Math.sin(time * 7) * .11;

  soft(c, color, x + dx, y - 24 - lift, 25, 34, .22, true); /* подсветка цветом класса */
  c.save(); c.translate(x + dx, y + dy - lift); c.scale(a.dir, 1); c.rotate(rot); c.scale(sx, sy);
  drawSprite(c, sp);
  const base = c.globalAlpha;
  if (hurt) { c.globalAlpha = base * hurt * .65; drawSprite(c, sp, sp.red); }
  else if (f.flash > 0) { c.globalAlpha = base * Math.min(.55, f.flash * 3); drawSprite(c, sp, sp.white); }
  c.globalAlpha = base;
  c.restore();
  if (p >= .3) {
    c.save(); c.translate(x + dx, y + dy - lift - 26); c.scale(a.dir, 1);
    if (melee) { const u = (p - .3) / .7; trail(c, color, 31, -1.1, -1.1 + Math.min(1, u * 2.2) * 3.2, u); }
    else soft(c, color, 17, 0, 11, 11, 1 - p, true);
    c.restore();
  }
}

/* ---------- оружие: начало координат в кисти, клинок смотрит вверх ---------- */
function blade(c, len, w, color, edge) {
  soft(c, edge, 0, -len * .55, w * 1.8, len * .7, .3, true);
  poly(c, [-w / 2, -3, -w / 2, -len + 5, 0, -len - 2, w / 2, -len + 5, w / 2, -3], grad(c, -w / 2, 0, w / 2, 0, ['#e9f0f7', '#aab6c6', '#59677d']));
  line(c, 0, -5, 0, -len + 4, '#ffffffaa', .5);
  poly(c, [-w - 1.6, -2, -w, -4, w, -4, w + 1.6, -2, 0, -1.5], grad(c, -w, 0, w, 0, ['#e8d29a', '#8c6f38']));
  line(c, 0, -1.5, 0, 4, '#3f2b1e', 2.2); circle(c, 0, 5, 1.5, '#b79a5c');
}
function drawWeapon(c, kind, cls, time, flash) {
  const metal = flash ? '#ffffff' : '#c4d6ec';
  if (kind === 'sword') blade(c, 21, 4.4, metal, cls.color);
  else if (kind === 'dagger') blade(c, 15, 3.6, metal, cls.id === 'wind' ? '#8fe8ff' : cls.id === 'peak' ? '#7dff8a' : cls.color);
  else if (kind === 'axe') {
    line(c, 0, 8, 0, -22, '#7a5a3a', 2.8);
    poly(c, [0, -22, 11, -28, 13, -18, 9, -11, 0, -15], grad(c, 0, -20, 13, -20, ['#6d7f99', metal, '#fff']));
    poly(c, [0, -21, -8, -25, -9, -15, 0, -16], '#8b9cb6');
    circle(c, 0, -19, 2, '#e3c579');
  } else if (kind === 'hammer') {
    line(c, 0, 8, 0, -20, '#7a5a3a', 3);
    c.fillStyle = grad(c, 0, -28, 0, -17, ['#eef6ff', '#8898b2', '#4b586e']); c.fillRect(-8, -28, 16, 11);
    c.fillStyle = '#e3c579'; c.fillRect(-8, -25, 16, 2); c.fillRect(-1.5, -30, 3, 3);
    circle(c, 0, -22, 2.2, cls.color);
  } else if (kind === 'halberd' || kind === 'spear') {
    line(c, 0, 12, 0, -28, '#7a5a3a', 2.4);
    poly(c, [0, -40, 3, -30, 0, -27, -3, -30], metal);
    if (kind === 'halberd') { poly(c, [1, -30, 10, -32, 11, -22, 1, -24], metal); poly(c, [-1, -29, -7, -31, -1, -25], '#8b9cb6'); }
    line(c, 0, -27, -4, -20, cls.color, 1.8);
  } else if (kind === 'staff') {
    line(c, 0, 14, 0, -24, '#8a6440', 2.4); line(c, 0, -20, 0, -24, '#e3c579', 3.4);
    poly(c, [-4, -25, -5, -30, -2, -28], '#e3c579'); poly(c, [4, -25, 5, -30, 2, -28], '#e3c579');
    const y = -33 + Math.sin(time * 3) * 1.5;
    c.globalAlpha *= .35; circle(c, 0, y, 7 + (flash ? 4 : 0), cls.color); c.globalAlpha /= .35;
    poly(c, [0, y - 6, 3.5, y, 0, y + 5, -3.5, y], cls.color);
  } else if (kind === 'fist') {
    glowDot(c, 0, 0, 3.2 + (flash ? 1.5 : 0), cls.color); circle(c, 0, 0, 2.8, grad(c, -3, -3, 3, 3, ['#ead3a0', '#6b5228']));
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
  poly(c, [-6, -32, 6, -34, 7.5, -13, 1, -3, -5.5, -11], grad(c, -7, -33, 8, -7, ['#d3dbe6', '#6b7890', '#2b3447']));
  poly(c, [-4, -29, 4, -30.5, 5, -14, .8, -7, -3.5, -13], grad(c, -4, -30, 5, -8, ['#8591a8', '#3b465c', '#222a3a']));
  poly(c, [0, -27, 3, -20, 0, -12, -3, -20], grad(c, -3, -27, 3, -12, [mix(cls.color, '#ffffff', .35), mix(cls.color, '#1a2030', .45)]));
  line(c, -5, -30, -4.6, -14, '#ffffff88', .8);
}

/* ---------- шлейф взмаха: дуга вслед за остриём, начало координат в кисти ---------- */
const REACH = { sword: 22, dagger: 17, axe: 26, hammer: 27, halberd: 37, spear: 37, staff: 33, fist: 9 };
function trail(c, color, len, from, to, p) {
  const n = 9, fade = Math.min(1, (1 - p) * 1.8), tail = Math.max(from, to - 2.3);
  if (to - tail < .1 || fade <= 0) return;
  c.save(); c.globalCompositeOperation = 'lighter';
  const a0 = c.globalAlpha;
  for (let i = 0; i < n; i++) {
    const k = (i + 1) / n, q = tail + (to - tail) * i / n - Math.PI / 2, e = tail + (to - tail) * (i + 1) / n - Math.PI / 2 + .02;
    c.globalAlpha = a0 * fade * k * k * .75;
    c.fillStyle = color; c.beginPath(); c.arc(0, 0, len + 2, q, e); c.arc(0, 0, len * (.92 - k * .42), e, q, true); c.closePath(); c.fill();
    c.strokeStyle = '#ffffff'; c.lineWidth = .9; c.beginPath(); c.arc(0, 0, len + 1.5, q, e); c.stroke();
  }
  c.restore();
}

/* ---------- боец в полный рост: (0,0) — ступни, смотрит вправо ---------- */
function drawHero(c, cls, o) {
  const role = cls.role, id = cls.id, time = o.time, flash = o.flash > 0;
  const plate = role === 'tank' || role === 'war', rogue = role === 'dag' || role === 'arch';
  const robe = (role === 'mage' || role === 'summ' || role === 'sup') && id !== 'dancer';
  const base = { tank: '#55647f', war: '#66483f', dag: '#2f463f', arch: '#4a4734', mage: '#33365c', summ: '#47304f', sup: '#736a55' }[role];
  const tint = mix(cls.color, '#3a3f4c', .38), trim = '#b99c5e';
  const s = Math.sin(o.phase) * o.move, bob = o.move ? Math.abs(Math.cos(o.phase)) * 1.3 * o.move : Math.sin(time * 2.2) * .5;
  const breath = o.breath || 0;
  const swinging = o.swing > 0, p = swinging ? 1 - Math.min(1, o.swing / .25) : 0;
  const kind = cls.weapon === 'dual' ? (id === 'fist' ? 'fist' : role === 'dag' ? 'dagger' : 'sword')
    : id === 'halberd' ? 'halberd' : id === 'berserk' ? 'axe' : cls.weapon
    || { tank: 'sword', war: 'sword', dag: 'dagger', arch: 'bow', mage: 'staff', summ: 'staff', sup: 'sword' }[role];
  const dual = cls.weapon === 'dual' || (role === 'dag' && !cls.weapon), ranged = kind === 'bow' || kind === 'xbow';
  const skin = '#c99d7c', sh = -34 - bob - breath; /* линия плеч */

  c.save();
  if (o.lean) c.rotate(o.move * .06);

  /* длинный плащ со складками, без контура */
  const wave = Math.sin(time * 4 + (o.seed || 0)) * 2, fly = o.move * 11;
  const cape = () => {
    c.beginPath(); c.moveTo(-7, sh);
    c.bezierCurveTo(-12 - fly * .3, sh + 10, -12 - fly + wave, -14, -15 - fly + wave, -2 - fly * .45);
    c.quadraticCurveTo(-10 - fly * .7, -4 + wave * .6, -8 - fly * .6, -1 - fly * .2);
    c.quadraticCurveTo(-4 - fly * .3, -5 - wave * .4, -1, -1);
    c.quadraticCurveTo(o.back ? 9 : 1, -3, o.back ? 10 : 3, -6);
    c.lineTo(7, sh); c.closePath();
    c.fillStyle = grad(c, 6, sh, -12, 0, [mix(cls.color, '#161a26', .42), mix(cls.color, '#10131d', .68), mix(cls.color, '#07090f', .86)]); c.fill();
    c.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const x = -6 + i * 4;
      line(c, x * .7, sh + 4, x - 3 - fly * (.8 - i * .2) + wave * .5, -5, i === 1 ? '#ffffff14' : '#00000040', 1.6);
    }
  };
  if (!o.back) cape();

  /* задняя рука и второе оружие */
  const arm = (x0, x1, y1, col, w) => {
    const ex = (x0 + x1) / 2 + (x0 < 0 ? -1.8 : 1), ey = (sh + 2 + y1) / 2 + 2;
    line(c, x0, sh + 2, ex, ey, col, w); line(c, ex, ey, x1, y1, shade(col, -.12), w * .82);
    line(c, x0 - .5, sh + 1.4, ex - .5, ey - .6, '#ffffff24', .9);
    if (plate) line(c, (ex + x1) / 2, (ey + y1) / 2, x1, y1, '#8c99ae', w * .9);
  };
  /* взмах с дугой позади клинка */
  const swingDraw = (hx, hy, rest, from, to) => {
    c.save(); c.translate(hx, hy);
    const ang = swinging ? from + p * (to - from) : rest;
    if (swinging) trail(c, cls.color, REACH[kind] || 20, from, ang, p);
    c.rotate(ang); drawWeapon(c, kind, cls, time, flash); c.restore();
  };
  {
    const hx = o.cast ? -10 : -9, hy = (o.cast ? -40 : -22) - bob;
    arm(-6, hx, hy, shade(base, -.3), 3.4); circle(c, hx, hy, 1.9, shade(skin, -.25));
    if (dual) swingDraw(hx, hy, o.cast ? -.3 : -.85, -2, .6);
    else if (kind === 'sword' && role === 'tank') swingDraw(hx, hy, o.cast ? -.2 : -.45, -1, 1.9);
  }

  /* длинные ноги */
  const leg = (x, k, col) => {
    const fx = x + k * 5.5, fy = -Math.max(0, k * Math.cos(o.phase)) * 3.4;
    const kx = (x * .6 + fx) / 2 + .8 + Math.max(0, k) * 1.5, ky = -10 + fy * .6;
    line(c, x * .6, -19 - bob, kx, ky, col, 4.2); line(c, kx, ky, fx, -3 + fy, shade(col, -.12), 3.3);
    const boot = plate ? ['#a9b4c5', '#3d475a'] : ['#57433a', '#241b17'];
    poly(c, [kx - 1.9, ky + 1, kx + 1.9, ky + 1, fx + 2, -2 + fy, fx + 5, -.6 + fy, fx + 4.6, .8 + fy, fx - 2.2, .8 + fy], grad(c, fx - 2, ky, fx + 4, 0, boot));
    if (plate) circle(c, kx + .4, ky, 1.7, grad(c, kx - 2, ky - 2, kx + 2, ky + 2, ['#e3e9f2', '#55617a']));
  };
  leg(-3, -s, shade(base, -.42)); leg(3, s, shade(base, -.2));

  /* корпус: широкие плечи, узкая талия */
  c.save(); c.translate(0, -bob);
  const top = -34 - breath;
  if (robe) {
    poly(c, [-5, -22, 5, -22, 7, -13, 10 + s, -2, 4, 0, 0, -2, -5, 0, -10 - o.move * 3, -2, -7, -13], grad(c, -9, -20, 10, -4, [shade(base, -.42), shade(base, .08), shade(base, -.55)]));
    for (const x of [-5, 1, 6]) line(c, x * .5, -19, x + s * .4, -3, '#00000038', 1.4);
    poly(c, [-2, -23, 2.5, -23, 4 + s * .5, -3, -2.5 + s * .5, -3], grad(c, 0, -23, 0, -3, [mix(cls.color, '#1a1c28', .4), mix(cls.color, '#0c0e16', .7)]));
    line(c, -9, -3, 9 + s, -3, trim + 'aa', .7);
  }
  poly(c, [-8.5, top + 1, -5, top - 1, 5, top - 1, 8.5, top + 1, 5.5, -26, 3.8, -20, -3.8, -20, -5.5, -26], grad(c, -8, top, 8, -20, [shade(base, .32), base, shade(base, -.55)]));
  if (plate) {
    poly(c, [-6, top + 1, 6.5, top + 1, 4.5, -27, .5, -24, -3.8, -27], grad(c, -5, top, 6, -25, ['#e4ebf4', '#8593ab', '#38445c']));
    line(c, .5, top + 2, .5, -25, '#1c233255', .9);
    line(c, -4.5, top + 2.5, -2.5, -28, '#ffffffaa', .8);
    circle(c, .5, top + 6, 1.4, mix(cls.color, '#ffffff', .2));
    for (let i = 0; i < 2; i++) line(c, -3.6, -24 + i * 2.2, 3.8, -24 + i * 2.2, '#aab6ca88', 1.1);
    poly(c, [-4.5, -20, 4.5, -20, 6.5, -13, 2, -15, 0, -12, -2, -15, -6.5, -13], grad(c, -6, -20, 6, -12, [shade(base, .18), shade(base, -.5)]));
  } else {
    line(c, -6, top + 2, 3.5, -21, tint, 1.4); line(c, -4, -26, 4, -26, '#ffffff1c', .8);
    poly(c, [-4, -20, -1, -20, -3, -14, -5.5, -15], shade(base, -.3));
  }
  line(c, -3.8, -20.5, 3.8, -20.5, '#2b1f17', 2.2); circle(c, .3, -20.5, 1.3, trim);
  if (o.back) cape();

  /* маленькая голова на шее */
  const hy = -40 - breath * 1.2;
  line(c, .3, top, .5, hy + 2, shade(skin, -.35), 2.6);
  if (plate) {
    poly(c, [-4, hy + 3, -4.4, hy - 2, -2, hy - 5, 2, hy - 5, 4.4, hy - 1.5, 4, hy + 3, 1, hy + 5], grad(c, -4, hy - 5, 4, hy + 5, ['#eef3fa', '#8490a8', '#333d52']));
    line(c, -2.6, hy - 3.6, -3, hy + 1, '#ffffffaa', .7);
    if (!o.back) { line(c, .2, hy - .3, 4, hy - .3, '#0b0d12', 1.4); line(c, 2.4, hy + .8, 2.4, hy + 3.4, '#0b0d12', .7); line(c, 1.6, hy - .3, 3.8, hy - .3, mix(cls.color, '#ffffff', .2), .6); }
    c.strokeStyle = tint; c.lineWidth = 2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(.5, hy - 5); c.quadraticCurveTo(-4, hy - 9, -8 - fly * .4, hy - 2 + wave * .5); c.stroke();
  } else if (rogue) {
    circle(c, .5, hy, 3.6, grad(c, -2, hy - 3, 4, hy + 3, ['#dbb08c', '#8d664f']));
    poly(c, [-6, hy + 6, -5, hy - 2.5, -1.5, hy - 6, 3, hy - 5, 5, hy - 1, 3, hy - 2, -1, hy - 1, -1.5, hy + 5], grad(c, -5, hy - 6, 4, hy + 4, [tint, shade(base, -.5)]));
    if (o.back) circle(c, 0, hy, 4.4, grad(c, -4, hy - 4, 4, hy + 4, [tint, shade(base, -.55)]));
    else {
      c.fillStyle = '#0007'; c.fillRect(-.6, hy - 1.8, 4.8, 2);
      circle(c, 2.8, hy - .7, .55, mix(cls.color, '#ffffff', .5));
      if (role === 'dag') poly(c, [-.6, hy + .8, 4.2, hy + .4, 2.8, hy + 3.6, 0, hy + 4], '#1a1f2a');
    }
  } else {
    circle(c, .5, hy, 3.9, o.back ? shade(base, -.3) : grad(c, -2, hy - 3, 4, hy + 4, ['#dbb08c', '#86604b']));
    if (role === 'sup') {
      poly(c, [-4.8, hy + 7, -4.8, hy - 2.5, 0, hy - 5, 4.4, hy - 2.5, 2, hy - 2.4, -1.4, hy, -2, hy + 6], grad(c, -4, hy - 5, 3, hy + 6, [mix(cls.color, '#8a8070', .35), mix(cls.color, '#22201c', .65)]));
      line(c, -3, hy - 3, 4, hy - 3, trim, .9); circle(c, 2.4, hy - 3.6, .9, cls.color);
    } else {
      poly(c, [-6.5, hy - 1.5, -2.5, hy - 3.5, -4 - fly * .3, hy - 12 + wave * .5, 2, hy - 6, 3.6, hy - 3, 6.5, hy - 1.5, 0, hy - 2.6], grad(c, -5, hy - 11, 5, hy - 1, [tint, shade(base, -.45)]));
      line(c, -3, hy - 3, 3.6, hy - 2.8, trim, .8);
    }
    if (!o.back) {
      if (role === 'sup') { circle(c, 2.4, hy - .2, .55, '#241c26'); line(c, 1.2, hy + 2.2, 3.2, hy + 2.2, '#7a4c40', .5); }
      else { c.fillStyle = '#0006'; c.fillRect(-.6, hy - 2.4, 5, 2.4); soft(c, cls.color, 2.4, hy - .8, 3.5, 2.5, .8, true); circle(c, 1.4, hy - .8, .45, '#fff'); circle(c, 3.6, hy - .8, .45, '#fff'); }
    }
  }

  /* наплечники: металл с бликом */
  if (plate) {
    const big = role === 'tank' ? 1.2 : 1;
    [-7.8, 7.8].forEach(x => {
      oval(c, x, top + 2, 4.4 * big, 3.5 * big, grad(c, x - 4, top - 2, x + 4, top + 6, ['#f2f6fc', '#76849e', '#2c3549']));
      oval(c, x - 1.3, top + .6, 1.6, .8, '#ffffffbb');
      line(c, x - 3.6 * big, top + 4.2, x + 3.6 * big, top + 4.2, trim + 'aa', .7);
      if (role === 'tank') poly(c, [x - 1.4, top - 1, x + (x > 0 ? 3.4 : -3.4), top - 7, x + 1.6, top - .5], grad(c, x, top - 7, x, top, ['#dfe6f0', '#4b566d']));
    });
  } else {
    for (const x of [-6.8, 6.8]) { oval(c, x, top + 2, 3.1, 2.5, grad(c, x - 3, top, x + 3, top + 4, [tint, shade(base, -.45)])); line(c, x - 2, top + .6, x + .6, top + .2, '#ffffff66', .7); }
  }
  c.restore();

  /* передняя рука и оружие */
  let hx = 10, wy = -23 - bob;
  const rest = { sword: .55, dagger: .9, axe: .45, hammer: .45, halberd: .2, spear: .3, staff: .12, fist: 0 }[kind] || 0;
  if (swinging && !ranged) { hx = 10 + Math.sin(p * Math.PI) * (kind === 'fist' ? 9 : 4); wy -= (1 - p) * 8; }
  if (o.cast) { hx = 10; wy = -38 - bob + Math.sin(time * 5); }
  if (role === 'tank') {
    arm(6, 10, -23 - bob, base, 3.6);
    c.save(); c.translate(10 + (swinging ? Math.sin(p * Math.PI) * 3 : 0), (o.cast ? -6 : 0) - bob); towerShield(c, cls); c.restore();
  } else {
    arm(6, hx, wy, shade(base, .1), 3.6);
    const pull = o.cast ? 6 : swinging ? (1 - p) * 6 : 1;
    if (ranged) {
      c.save(); c.translate(hx, wy); c.rotate(o.cast ? -.35 : 0);
      if (kind === 'bow') drawBow(c, cls, pull, flash); else drawXbow(c, cls, pull * .6);
      c.restore();
    } else if (o.cast) { c.save(); c.translate(hx, wy); c.rotate(.05); drawWeapon(c, kind, cls, time, flash); c.restore(); }
    else if (kind === 'fist') {
      c.save(); c.translate(hx, wy);
      if (swinging) for (let i = 3; i > 0; i--) soft(c, cls.color, -i * 4 * (1 - p), i * .8, 6 - i, 4 - i * .6, (1 - p) * .9, true);
      drawWeapon(c, kind, cls, time, flash); c.restore();
    } else swingDraw(hx, wy, rest, -1.2, 1.9);
    circle(c, hx, wy, 2, kind === 'fist' ? '#b8975c' : skin);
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
    oval(c, -1, -11 + bob, 12, 6, grad(c, 0, -17, 0, -5, [shade(fur, .3), fur, shade(fur, -.3)]));
    circle(c, 11, -16 + bob, cat ? 6.5 : 5.5, fur);
    poly(c, [7, -20 + bob, 8, -26 + bob, 11, -21 + bob], fur, color, .7); poly(c, [12, -21 + bob, 15, -26 + bob, 16, -19 + bob], fur, color, .7);
    oval(c, 15, -14 + bob, 3, 2.4, shade(fur, .25));
    glowDot(c, 10.5, -17 + bob, 1, cat ? '#ffd34d' : '#8dffcf'); glowDot(c, 14, -17 + bob, 1, cat ? '#ffd34d' : '#8dffcf');
    line(c, -4, -16 + bob, 6, -15 + bob, color, 1);
  } else if (name === 'Голем') {
    const rock = (pts) => poly(c, pts, grad(c, -12, -34, 12, 0, ['#b3bfcc', '#6f7d8e', '#3d4857']));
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
    circle(c, 1, -30 + bob, 5.4, bone); c.fillStyle = bone; c.fillRect(0, -26 + bob, 5, 3);
    circle(c, 1, -30.5 + bob, 1.5, '#151515'); circle(c, 4.6, -30.5 + bob, 1.5, '#151515'); glowDot(c, 1, -30.5 + bob, .6, color); glowDot(c, 4.6, -30.5 + bob, .6, color);
    line(c, 0, -23 + bob, 9, -17, bone, 1.8);
    c.save(); c.translate(9, -17); c.rotate(.6 + Math.sin(time * 7) * .15 * a.move); line(c, 0, 3, 0, -17, '#9a6a4a', 3); line(c, -3, -1, 3, -1, '#6a4a32', 2); c.restore();
    line(c, 0, -23 + bob, -6, -18, bone, 1.8); circle(c, -7, -17, 6, '#6a4a32', '#a98a5a', 1.6); circle(c, -7, -17, 1.8, '#9aa4b2');
  } else if (name === 'Единорог') {
    c.strokeStyle = '#ffd6f4'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-11, -17); c.quadraticCurveTo(-21, -16, -18 + Math.sin(time * 3) * 2, -5); c.stroke();
    legs('#e9eef8', '#e3c579', 12, 3);
    oval(c, -1, -16 + bob, 12, 7, grad(c, 0, -23, 0, -9, ['#ffffff', '#e4eafa', '#a9b4d4']));
    poly(c, [4, -20 + bob, 9, -32 + bob, 14, -32 + bob, 12, -18 + bob], '#eef2fc');
    poly(c, [8, -35 + bob, 13, -35 + bob, 20, -28 + bob, 18, -25 + bob, 10, -28 + bob], '#ffffff');
    poly(c, [9, -34 + bob, 9, -40 + bob, 12, -35 + bob], '#eef2fc');
    poly(c, [12, -35 + bob, 19, -46 + bob, 15, -34 + bob], '#ffd55a');
    circle(c, 14, -31 + bob, 1.1, '#3a4a8a');
    for (let i = 0; i < 4; i++) glowDot(c, 8 - i * 3 + Math.sin(time * 5 + i), -33 + i * 4 + bob, 2, i % 2 ? '#b8f4ff' : '#ffc4f0');
  } else { /* Призрак */
    const f = Math.sin(time * 3) * 3 - 6, al = c.globalAlpha;
    for (let i = 3; i > 0; i--) { c.globalAlpha = al * .16; circle(c, -i * 5 - a.move * i * 2, -6 + f * .4 + Math.sin(time * 4 + i) * 2, 7 - i, color); }
    c.globalAlpha = al * .72;
    poly(c, [-8, -26 + f, -3, -35 + f, 5, -34 + f, 9, -26 + f, 10, -10 + f, 5, -14 + f, 2, -5 + f, -2, -12 + f, -7, -4 + f, -12, -10 + f], grad(c, 0, -34 + f, 0, -4 + f, ['#d6d8ff', color, '#2c2c60']));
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
    const a = time * 2.5 + i * TAU / 3, sx = x + Math.cos(a) * 16, sy = y - 46 + Math.sin(a) * 6;
    c.globalAlpha = .4; circle(c, sx - Math.cos(a) * 4, sy + 4, 7, '#2a1040'); circle(c, sx, sy + 9, 5, '#2a1040'); c.globalAlpha = 1;
    circle(c, sx, sy, 4, '#cbbfe0'); c.fillStyle = '#cbbfe0'; c.fillRect(sx - 2, sy + 2, 4, 3);
    circle(c, sx - 1.5, sy, 1.1, '#2a1040'); circle(c, sx + 1.5, sy, 1.1, '#2a1040');
  }
  if (has(f, 'stun')) for (let i = 0; i < 4; i++) {
    const a = time * 5 + i * TAU / 4, sx = x + Math.cos(a) * 13, sy = y - 55 + Math.sin(a) * 4.5, p = [];
    for (let n = 0; n < 10; n++) { const r = n % 2 ? 1.8 : 4.4, q = n * Math.PI / 5 - Math.PI / 2; p.push(sx + Math.cos(q) * r, sy + Math.sin(q) * r); }
    poly(c, p, '#ffd84a', '#8a5a00', .7);
  }
  if (has(f, 'invul')) {
    c.save();
    c.beginPath(); c.ellipse(x, y - 12, 23, 46, 0, Math.PI, TAU); c.ellipse(x, y - 12, 23, 9, 0, 0, Math.PI); c.closePath();
    c.fillStyle = '#ffe9a82e'; c.fill(); c.strokeStyle = '#ffe9a8'; c.lineWidth = 1.6; c.stroke();
    for (const k of [.35, .75]) {
      const w = Math.cos(time * 1.5 + k * 3) * 23;
      c.beginPath(); c.ellipse(x, y - 12, Math.abs(w), 46, 0, Math.PI, TAU); c.strokeStyle = '#ffe9a866'; c.lineWidth = 1; c.stroke();
    }
    for (let i = 0; i < 6; i++) {
      const a = time * 1.2 + i * TAU / 6, rx = x + Math.cos(a) * 19, ry = y - 30 + Math.sin(a) * 7;
      line(c, rx - 2, ry - 3, rx + 2, ry + 3, '#fff3c4', 1.2); line(c, rx + 2, ry - 3, rx, ry, '#fff3c4', 1.2);
    }
    c.restore();
  }
}

/* ---------- арена ---------- */
const OBS_H = o => o.k === 'fountain' ? 16 : o.k === 'statue' ? 22 : o.k === 'wall' ? 24 : o.r > 20 ? 52 : 42;
let floorCache = null;
function paintTiles(c) {
  c.fillStyle = '#0d121c'; c.fillRect(0, 0, W, H);
  let seed = 7;
  const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  /* перспектива: ряды и швы расширяются к зрителю, швы сходятся вдали */
  const wide = y => 24 + y / H * 40;
  for (let y = 0; y < H;) {
    const h = 13 + y / H * 30, y2 = y + h, w1 = wide(y), w2 = wide(y2);
    for (let i = -10; i < 10; i++) {
      const v = Math.floor(r() * 12), lt = Math.round(y / H * 8);
      poly(c, [200 + i * w1 + .6, y + .6, 200 + (i + 1) * w1 - .6, y + .6, 200 + (i + 1) * w2 - .8, y2 - .8, 200 + i * w2 + .8, y2 - .8],
        'rgb(' + (31 + v + lt) + ',' + (40 + v + lt) + ',' + (55 + v + lt) + ')');
      line(c, 200 + i * w1 + 2, y + 1.4, 200 + (i + 1) * w1 - 2, y + 1.4, '#b9d4f012', 1);
      if (r() < .16) {
        let px = 200 + (i + r() * .7) * w1, py = y + 3;
        c.strokeStyle = '#070a1188'; c.lineWidth = .7; c.beginPath(); c.moveTo(px, py);
        for (let k = 0; k < 3; k++) { px += r() * 10 - 4; py += r() * h / 4; c.lineTo(px, py); }
        c.stroke();
      }
      if (r() < .12) soft(c, '#9fc8ee', 200 + (i + .5) * w1, y + h / 2, w1 * .6, h * .5, .09);
    }
    y = y2;
  }
}
function paintFloor(c) {
  if (artReady('arena')) {
    /* картинка заполняет весь пол без искажения пропорций (лишнее обрезается) */
    const im = ART.arena.img, k = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = W / k, h = H / k;
    c.imageSmoothingQuality = 'high';
    c.drawImage(im, (im.naturalWidth - w) / 2, (im.naturalHeight - h) / 2, w, h, 0, 0, W, H);
  } else paintTiles(c);
  /* рунический круг, высеченный в камне (слегка сплюснут перспективой) */
  c.save(); c.translate(200, 300); c.scale(1, .86);
  circle(c, 0, 0, 114, '#8fc4e00c', '#00000066', 5); circle(c, 0, 0, 112, null, '#b9a26c77', 1.6);
  circle(c, 0, 0, 96, null, '#b9a26c44', 1); circle(c, 0, 0, 44, null, '#9fd3ea44', 1.6);
  for (let i = 0; i < 24; i++) { c.save(); c.rotate(i * TAU / 24); line(c, 100, -3, 107, 3, '#b9a26c66', 1); line(c, 107, -3, 101, 0, '#b9a26c66', 1); c.restore(); }
  for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * TAU / 4); poly(c, [-7, -46, 0, -92, 7, -46], '#9fd3ea12', '#9fd3ea2a', .8); c.restore(); }
  c.restore();
  /* даль темнее, виньетка */
  c.fillStyle = grad(c, 0, 0, 0, H * .6, ['#03060cbb', '#03060c00']); c.fillRect(0, 0, W, H * .6);
  const v = c.createRadialGradient(200, 310, 130, 200, 310, 390);
  v.addColorStop(0, '#0000'); v.addColorStop(1, '#000000bb'); c.fillStyle = v; c.fillRect(0, 0, W, H);
  /* старое золото рамки */
  c.lineWidth = 7; c.strokeStyle = '#2a2213'; c.strokeRect(3.5, 3.5, W - 7, H - 7);
  c.lineWidth = 2.5; c.strokeStyle = grad(c, 0, 0, W, H, ['#d8c188', '#6e5830', '#bfa566', '#544222', '#d8c188']); c.strokeRect(3.5, 3.5, W - 7, H - 7);
  c.lineWidth = 1; c.strokeStyle = '#fff3c433'; c.strokeRect(8.5, 8.5, W - 17, H - 17);
  for (let y = 40; y < H; y += 80) for (const x of [4.5, W - 4.5]) { soft(c, '#6fc4ea', x, y, 11, 11, .7); poly(c, [x, y - 6, x + 3.5, y, x, y + 6, x - 3.5, y], '#8fd0ee'); }
}
function drawFloor(c) {
  const key = c.canvas.width + 'x' + c.canvas.height + (artReady('arena') ? 'img' : '');
  if (!floorCache || floorCache.key !== key) {
    const cv = document.createElement('canvas'); cv.width = c.canvas.width; cv.height = c.canvas.height;
    const g = cv.getContext('2d'); g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); paintFloor(g);
    floorCache = { key, cv };
  }
  c.drawImage(floorCache.cv, 0, 0, W, H);
}
/* отблеск рунического круга на полированном камне */
function floorGlow(c, time) {
  const k = .8 + Math.sin(time * 1.4) * .2;
  soft(c, '#3f9ed0', 200, 300, 165, 140, .2 * k, true);
  soft(c, '#a8e4ff', 200, 300, 55, 46, .14 * k, true);
  for (let i = 0; i < 5; i++) soft(c, '#7fc8ee', 200 + (i - 2) * 34, 372 + Math.abs(i - 2) * -7, 5, 62 - Math.abs(i - 2) * 12, .13 * k, true);
  c.save(); c.translate(200, 300); c.scale(1, .86); c.globalCompositeOperation = 'lighter'; c.rotate(time * .12);
  c.globalAlpha = .28 * k;
  for (let i = 0; i < 12; i++) { c.save(); c.rotate(i * TAU / 12); line(c, 74, -3, 82, 2, '#8fdcff', 1.2); line(c, 82, -3, 76, 3, '#8fdcff', .8); c.restore(); }
  c.restore();
}
/* ледяной туман по краям; thin — лёгкий слой поверх бойцов */
function frostFog(c, time, thin) {
  for (let i = 0; i < 14; i++) {
    const side = i % 2 ? W - 6 : 6, y = 30 + Math.floor(i / 2) * 90 + Math.sin(time * .35 + i) * 24;
    soft(c, '#a9cbe8', side + Math.sin(time * .5 + i * 2.1) * 14, y, 62, 46, thin ? .06 : .17);
  }
  for (let i = 0; i < 5; i++) {
    const x = 40 + i * 82 + Math.sin(time * .3 + i * 1.7) * 30;
    if (!thin) soft(c, '#8fb4da', x, 16, 80, 34, .16);
    soft(c, '#a9cbe8', x, H - 8, 78, 26, thin ? .07 : .14);
  }
}
function flame(c, x, y, time, seed) {
  const k = Math.sin(time * 11 + seed) * 2, j = Math.sin(time * 7 + seed * 2) * 2;
  const tongue = (w, h, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x - w, y - h * .5, x + j, y - h); c.quadraticCurveTo(x + w, y - h * .5, x + w, y); c.closePath(); c.fill(); };
  soft(c, '#3fa8ff', x, y - 7, 32 + k, 30 + k, .45, true);
  soft(c, '#2f7fd0', x, y + 26, 46, 22, .2, true);
  tongue(7, 18 + k, '#1f6fe0cc'); tongue(4.5, 13 - k * .5, '#4fc4ff'); tongue(2.2, 7, '#e8fbff');
}
function brazier(c, x, y, time, seed) {
  oval(c, x + 3, y + 3, 13, 5, '#0007');
  poly(c, [x - 8, y + 2, x - 3, y - 6, x - 3, y - 14, x + 3, y - 14, x + 3, y - 6, x + 8, y + 2], grad(c, x - 8, y, x + 8, y, ['#7b6840', '#2b2314']));
  poly(c, [x - 11, y - 20, x + 11, y - 20, x + 6, y - 13, x - 6, y - 13], grad(c, x - 11, y, x + 11, y, ['#cdb274', '#5f4a24', '#271d0c']));
  oval(c, x, y - 20, 11, 3.5, '#173a5c', '#e3c579', 1.2);
  flame(c, x, y - 20, time, seed);
}
function column(c, x, y, r, h) {
  const stone = grad(c, x - r, 0, x + r, 0, ['#596880', '#93a2ba', '#3f4b62', '#1b2232']);
  const drum = (rr, y0, y1) => {
    c.beginPath(); c.moveTo(x - rr, y1); c.lineTo(x - rr, y0); c.ellipse(x, y0, rr, rr * .45, 0, Math.PI, TAU); c.lineTo(x + rr, y1); c.ellipse(x, y1, rr, rr * .45, 0, 0, Math.PI); c.closePath();
    c.fillStyle = stone; c.fill();
  };
  const cap = (rr, y0) => oval(c, x, y0, rr, rr * .45, grad(c, x - rr, y0 - rr * .4, x + rr, y0 + rr * .4, ['#b9c6da', '#56657f']), '#b99c5e88', .8);
  drum(r, y - 9, y); cap(r, y - 9);
  drum(r * .68, y - h, y - 10);
  for (const k of [-.4, 0, .4]) line(c, x + r * k, y - h + 6, x + r * k, y - 12, '#1e263555', 1.2);
  line(c, x - r * .46, y - h + 5, x - r * .46, y - 12, '#ffffff55', 1.6);
  drum(r * .9, y - h - 8, y - h); cap(r * .9, y - h - 8);
}
function statue(c, x, y, r, time) {
  column(c, x, y, r * .95, 14);
  const b = y - 22, stone = grad(c, x - 22, b - 34, x + 22, b, ['#9ba9c0', '#4d5a72', '#1d2536']);
  for (const d of [-1, 1]) poly(c, [x + d * 4, b - 18, x + d * 17, b - 36, x + d * 27, b - 30, x + d * 21, b - 23, x + d * 23, b - 14, x + d * 15, b - 16, x + d * 12, b - 7, x + d * 5, b - 9], stone);
  poly(c, [x - 9, b, x - 8, b - 12, x - 5, b - 20, x + 5, b - 20, x + 8, b - 12, x + 9, b, x + 4, b, x, b - 6, x - 4, b], stone);
  circle(c, x, b - 25, 6.5, stone);
  poly(c, [x - 6, b - 28, x - 10, b - 37, x - 2, b - 31], '#8796ae'); poly(c, [x + 6, b - 28, x + 10, b - 37, x + 2, b - 31], '#5f6e88');
  const k = .7 + Math.sin(time * 2 + x) * .3;
  c.globalAlpha *= k; glowDot(c, x - 2.5, b - 25, 1.1, '#7fe4ff'); glowDot(c, x + 2.5, b - 25, 1.1, '#7fe4ff'); c.globalAlpha /= k;
}
function wall(c, o) {
  const h = 24, x = o.x, y = o.y - h;
  c.fillStyle = '#0006'; c.fillRect(x + 4, o.y + 6, o.w, o.h);
  c.fillStyle = grad(c, 0, y + o.h, 0, o.y + o.h, ['#46536d', '#171d2b']); c.fillRect(x, y + o.h, o.w, h);
  for (let row = 0; row < 2; row++) {
    const ly = y + o.h + row * 12;
    line(c, x, ly + 12, x + o.w, ly + 12, '#1e263599', 1);
    for (let bx = x + (row ? 10 : 22); bx < x + o.w; bx += 24) line(c, bx, ly, bx, ly + 12, '#1e263599', 1);
  }
  c.fillStyle = grad(c, 0, y, 0, y + o.h, ['#8b9ab2', '#56657f']); c.fillRect(x, y, o.w, o.h);
  line(c, x, y + 1, x + o.w, y + 1, '#ffffffaa', 1.5); line(c, x, y + o.h, x + o.w, y + o.h, '#e3c579', 2);
}
function fountain(c, o, time) {
  const r = o.r;
  oval(c, o.x + 5, o.y + 7, r, r * .8, '#0006');
  oval(c, o.x, o.y, r, r * .82, '#222b3d');
  oval(c, o.x, o.y - 12, r, r * .82, grad(c, o.x - r, o.y - r, o.x + r, o.y + r, ['#97a6be', '#38455e']), '#b99c5e88', 1);
  oval(c, o.x, o.y - 12, r - 9, (r - 9) * .8, grad(c, 0, o.y - 50, 0, o.y + 20, ['#0e2c48', '#2d668c']));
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

/* ---------- снаряды ---------- */
const SHOT_LIGHT = { fire: '#ff7a2a', ice: '#8fdcff', bolt: '#b49cff', dark: '#9a4fd0', water: '#3fa0e8', holy: '#ffd978', arrow: '#e8c98a' };
function drawShot(c, s, time) {
  const a = Math.atan2(s.tgt.y - s.y, s.tgt.x - s.x), k = s.kind, z = s.size, col = SHOT_LIGHT[k];
  soft(c, '#000000', s.x, s.y + 8, z + 4, 3, .5);
  c.save(); c.translate(s.x, s.y - 14); c.rotate(a);
  if (k === 'arrow') {
    const g = c.createLinearGradient(-34, 0, 0, 0); g.addColorStop(0, '#fff0'); g.addColorStop(1, s.color);
    poly(c, [-34, 0, -2, -1.6, -2, 1.6], g);
    line(c, -13, 0, 2, 0, '#a98a62', 1.4);
    poly(c, [7, 0, 0, -2.6, 1.5, 0, 0, 2.6], '#e8eef6');
    poly(c, [-13, 0, -17, -3, -10, -.6], '#cfd8e4'); poly(c, [-13, 0, -17, 3, -10, .6], '#8d99ab');
  } else if (k === 'fire') {
    for (let i = 5; i >= 0; i--) soft(c, i > 2 ? '#c8361a' : '#ff8a2a', -i * 6, Math.sin(time * 30 + i * 2) * i * .7, z * 2.4 - i * 1.3, z * 2 - i * 1.1, .85 - i * .1, true);
    soft(c, '#fff2c0', 1, 0, z * 1.3, z * 1.2, 1, true);
  } else if (k === 'ice') {
    soft(c, '#4fb4ff', -8, 0, 22, z * 1.8, .6, true);
    poly(c, [z * 2.4, 0, 0, -z * .8, -z * 2.2, 0, 0, z * .8], grad(c, 0, -z, 0, z, ['#ffffff', '#a8e2ff', '#2f76b4']));
    line(c, -z * 2, 0, z * 2.2, 0, '#ffffffcc', .7);
    for (let i = 1; i < 4; i++) { const q = i % 2 ? 1 : -1; poly(c, [-i * 8, q * 4, -i * 8 - 5, q * 5.5, -i * 8 - 1, q * 2.5], '#cdefffaa'); }
  } else if (k === 'bolt') {
    soft(c, col, -10, 0, 30, 10, .6, true);
    c.globalCompositeOperation = 'lighter'; c.lineJoin = 'round';
    const tick = Math.floor(time * 30), pts = [[4, 0]];
    for (let i = 1; i <= 6; i++) pts.push([4 - i * 7, Math.sin(tick * 7.3 + i * 4.1) * 6 * (1 - i / 9)]);
    for (const q of [[col, 4.5], ['#ffffff', 1.4]]) {
      c.strokeStyle = q[0]; c.lineWidth = q[1]; c.beginPath(); pts.forEach((v, i) => i ? c.lineTo(v[0], v[1]) : c.moveTo(v[0], v[1])); c.stroke();
    }
    line(c, pts[2][0], pts[2][1], pts[2][0] - 8, pts[2][1] - 7, col, 1);
    soft(c, '#ffffff', 3, 0, z * 1.4, z * 1.4, 1, true);
  } else if (k === 'dark') {
    for (let i = 4; i >= 1; i--) soft(c, '#1a0828', -i * 6, Math.sin(time * 12 + i) * 3, z * 2 - i, z * 2 - i, .9 - i * .14);
    soft(c, s.color, 0, 0, z * 2.6, z * 2.6, .75, true);
    circle(c, 0, 0, z * .95, '#12071e');
    for (let i = 0; i < 3; i++) { const q = time * 10 + i * TAU / 3; soft(c, s.color, Math.cos(q) * z * 1.5, Math.sin(q) * z * 1.5, 2.6, 2.6, 1, true); }
  } else {
    for (let i = 4; i >= 0; i--) soft(c, col, -i * 5.5, k === 'water' ? Math.sin(time * 18 - i) * 3 : 0, z * 2.2 - i * 1.4, z * 1.8 - i, .75 - i * .1, true);
    soft(c, '#ffffff', 1, 0, z * 1.1, z * 1.1, .95, true);
    if (k === 'holy') { line(c, -z * 2.2, 0, z * 2.2, 0, '#fff3c4', .8); line(c, 0, -z * 2.2, 0, z * 2.2, '#fff3c4', .8); }
  }
  c.restore();
}

/* ---------- сцена ---------- */
function drawUnit(c, f, time) {
  const a = animOf(f, time), y = f.y + 8;
  soft(c, '#000000', f.x, y, 19, 8.5, .85);
  soft(c, f.isP ? '#5fc4ee' : '#e0505f', f.x, y, 22, 10, .28, true);
  oval(c, f.x, y, 16, 7, null, f.isP ? '#9fd3eaaa' : '#e0707caa', 1);
  drawStatusBack(c, f);
  const sp = spriteOf(f.cls.role);
  if (sp) drawSpriteHero(c, sp, f, a, f.x, y, time);
  else {
    c.save(); c.translate(f.x, y); c.scale(a.dir, 1);
    drawHero(c, f.cls, { time, phase: a.phase, move: a.move, swing: f.swing, flash: f.flash, cast: !!f.cast, back: Math.sin(f.face) < -.6, lean: true, seed: f.isP ? 0 : 2 });
    c.restore();
    if (f.flash > 0) soft(c, '#ffffff', f.x, y - 25, 17, 30, Math.min(.5, f.flash * 3.5), true);
  }
  drawStatusFront(c, f, time);
}
function drawPetUnit(c, f, time) {
  const p = f.pet, a = animOf(p, time);
  oval(c, p.x, p.y + 8, p.name === 'Голем' ? 16 : 12, p.name === 'Голем' ? 6 : 4.5, '#0007', f.isP ? '#9fd3ea99' : '#e0707c99', 1);
  c.save(); c.translate(p.x, p.y + 8); drawPet(c, p.name, f.cls.color, a, time); c.restore();
}
function drawBars(c, f) {
  const x = f.x - 18, y = Math.max(10, f.y - 58);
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
  const q = M.shake, kick = q && q.t > 0 ? q.amp * q.t / q.dur : 0;
  c.save();
  if (kick) {
    c.fillStyle = '#05080e'; c.fillRect(0, 0, W, H);
    c.translate(Math.sin(time * 91) * kick, Math.cos(time * 117) * kick * .8);
  }
  drawFloor(c);
  floorGlow(c, time);
  /* динамический свет на полу от снарядов и заклинаний */
  for (const s of M.shots) {
    const col = SHOT_LIGHT[s.kind], big = 26 + s.size * 6;
    soft(c, col, s.x, s.y + 8, big, big * .62, s.kind === 'arrow' ? .22 : .5, true);
    if (s.kind !== 'arrow') soft(c, col, s.x, s.y + 8, big * .4, big * .25, .5, true);
  }
  for (const f of [M.e, M.p]) if (f.cast) soft(c, f.cls.color, f.x, f.y + 8, 62, 34, .25 + .3 * (1 - f.cast.t / f.cast.total), true);
  for (const r of M.rings) soft(c, r.color.slice(0, 7), r.x, r.y + 8, r.r * 1.2, r.r * .75, clamp(r.t / .4, 0, 1) * .45, true);
  frostFog(c, time);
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

  for (const s of M.shots) drawShot(c, s, time);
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
  frostFog(c, time, true);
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
  c.restore();
}
/* превью героя в главном меню */
function drawHeroPreview(c, cls, time) {
  c.clearRect(0, 0, 300, 300);
  const breath = (Math.sin(time * 1.7) + 1) / 2;
  soft(c, cls.color, 150, 135, 148, 148, .26);
  /* луч света сверху */
  c.fillStyle = grad(c, 0, 0, 0, 250, ['#dceaff40', '#dceaff18', '#dceaff00']);
  c.beginPath(); c.moveTo(126, 0); c.lineTo(174, 0); c.lineTo(236, 244); c.lineTo(64, 244); c.closePath(); c.fill();
  const puff = (front) => {
    for (let i = 0; i < 9; i++) {
      const u = (time * .035 + i / 9 + (front ? .06 : 0)) % 1, x = 25 + u * 250;
      soft(c, i % 3 ? '#8ea6c4' : '#c4d6ea', x, (front ? 264 : 236) + Math.sin(time * .7 + i * 2) * 6, 46 + (i % 3) * 10, 17 + (i % 2) * 7, Math.sin(u * Math.PI) * (front ? .34 : .28));
    }
  };
  puff(false);
  const tier = (rx, ry, y, h) => {
    c.beginPath(); c.moveTo(150 - rx, y); c.lineTo(150 - rx, y + h); c.ellipse(150, y + h, rx, ry, 0, Math.PI, 0, true); c.lineTo(150 + rx, y);
    c.fillStyle = grad(c, 150 - rx, 0, 150 + rx, 0, ['#3d495e', '#788699', '#2a3346', '#121824']); c.fill();
    oval(c, 150, y, rx, ry, grad(c, 150 - rx, y - ry, 150 + rx, y + ry, ['#8d9cb4', '#2e3a50']), '#b99c5e88', 1.2);
  };
  tier(118, 30, 250, 16); tier(94, 25, 235, 16);
  c.save(); c.translate(150, 235); c.scale(1, .27);
  circle(c, 0, 0, 72, null, '#8fdcff99', 2); circle(c, 0, 0, 58, null, '#8fdcff55', 1.4);
  c.rotate(time * .35);
  for (let i = 0; i < 12; i++) { c.save(); c.rotate(i * TAU / 12); line(c, 61, -4, 69, 4, '#cdeeff', 1.8); line(c, 69, -4, 63, 0, '#cdeeff', 1.8); c.restore(); }
  c.restore();
  soft(c, '#8fdcff', 150, 235, 80, 22, .2 + breath * .12, true);
  soft(c, '#000000', 150, 235, 52, 13, .85);
  /* отражение в полированном камне */
  const sp = spriteOf(cls.role);
  if (sp) soft(c, cls.color, 150, 135, 80, 115, .25 + breath * .15, true);
  const hero = () => {
    if (!sp) return drawHero(c, cls, { time, phase: 0, move: 0, swing: 0, flash: 0, cast: false, back: false, breath: breath * .8 });
    c.save(); c.rotate(Math.sin(time * .85) * .012); c.scale(1 - (breath - .5) * .012, 1 + (breath - .5) * .035);
    drawSprite(c, sp); c.restore();
  };
  c.save(); c.beginPath(); c.ellipse(150, 235, 90, 23, 0, 0, TAU); c.clip();
  c.globalAlpha = .16; c.translate(148, 236); c.scale(3.5, -1.4); hero(); c.restore();
  c.save(); c.translate(148, 235); c.scale(3.5, 3.5); hero(); c.restore();
  /* блик, скользящий по доспеху */
  const g = (time * .28) % 1.8;
  if (g < 1) soft(c, '#ffffff', 132 + g * 34, 100 + g * 90, 9, 16, Math.sin(g * Math.PI) * .35, true);
  soft(c, cls.color, 185, 135, 34, 80, .12, true);
  puff(true);
  for (let i = 0; i < 16; i++) {
    const u = (time * .09 + i * .137) % 1;
    c.globalAlpha = Math.sin(u * Math.PI) * .8; circle(c, 150 + Math.sin(i * 7.3) * 70 + Math.sin(time + i) * 4, 235 - u * 210, 1.2, i % 2 ? '#f4e6c0' : '#bfe6ff');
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
