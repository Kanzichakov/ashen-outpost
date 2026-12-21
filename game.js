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
  { id: 'ud', n: 'Неуязвимость', i: '🔰', cd: 90 }, { id: 'pure', n: 'Очищение', i: '🕊️', cd: 30 },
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

/* ============ ГРАФИКА ============ */
function circle(c, x, y, r, fill, stroke, lw) {
  c.beginPath(); c.arc(x, y, r, 0, 6.283);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1; c.stroke(); }
}
function line(c, x1, y1, x2, y2, color, w) {
  c.strokeStyle = color; c.lineWidth = w; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
}
/* боец смотрит вдоль оси X */
function drawFighter(c, cls, x, y, face, scale, swing, flash, time) {
  const role = cls.role, w = cls.weapon || { tank: 'sword', war: 'sword', dag: 'dual', arch: 'bow', mage: 'staff', summ: 'staff', sup: 'sword' }[role];
  c.save(); c.translate(x, y); c.scale(scale, scale);
  circle(c, 0, 4, 13, '#0006');
  c.rotate(face);
  const glow = 6 + Math.sin(time * 4) * 3 + (flash > 0 ? 14 : 0);
  c.save();
  c.rotate(swing > 0 ? (swing / .25 - .5) * 1.8 : 0);
  c.shadowColor = flash > 0 ? '#ffffff' : cls.color; c.shadowBlur = glow;
  const blade = flash > 0 ? '#ffffff' : '#d8ecff';
  if (w === 'bow' || w === 'xbow') {
    c.strokeStyle = blade; c.lineWidth = 2.5; c.beginPath(); c.arc(9, 0, 12, -1.3, 1.3); c.stroke();
    line(c, 12, -11, w === 'xbow' ? 4 : 12, 0, '#8fa6c4', 1); line(c, 12, 11, w === 'xbow' ? 4 : 12, 0, '#8fa6c4', 1);
    line(c, 4, 0, 26, 0, blade, 1.8);
  } else if (w === 'staff') {
    line(c, -4, 11, 22, 9, '#8a6f4d', 2.5); circle(c, 24, 9, 4.5, cls.color, '#fff', 1);
  } else if (w === 'spear') {
    line(c, -10, 10, 30, 8, '#8a6f4d', 2.5); line(c, 27, 8, 37, 8, blade, 4);
  } else if (w === 'hammer') {
    line(c, 3, 10, 22, 10, '#8a6f4d', 3); c.fillStyle = blade; c.fillRect(18, 3, 9, 14);
  } else {
    line(c, 7, 11, 29, 9, blade, 3); line(c, 9, 7, 9, 15, '#cdb681', 2.5);
    if (w === 'dual') { line(c, 7, -11, 29, -9, blade, 3); line(c, 9, -7, 9, -15, '#cdb681', 2.5); }
  }
  c.restore();
  const armor = { tank: '#56687f', war: '#6a5048', dag: '#35524c', arch: '#54533a', mage: '#3d3f68', summ: '#543b5c', sup: '#5e573f' }[role];
  c.fillStyle = armor; c.beginPath(); c.ellipse(-1, 0, 8, 12, 0, 0, 6.283); c.fill();
  c.strokeStyle = cls.color; c.lineWidth = 1.5; c.stroke();
  circle(c, -5, -10, 4, armor, cls.color, 1); circle(c, -5, 10, 4, armor, cls.color, 1);
  circle(c, 1, 0, 6, role === 'mage' || role === 'summ' ? cls.color : '#aebbd0', '#222a38', 1.5);
  if (role === 'tank') { c.fillStyle = '#8294ab'; c.fillRect(8, -14, 5, 15); c.strokeStyle = '#cdb681'; c.strokeRect(8, -14, 5, 15); }
  c.restore();
}
function drawArena(c, time) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1b2535'); g.addColorStop(.5, '#222e41'); g.addColorStop(1, '#1b2535');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.strokeStyle = '#2d3b52'; c.lineWidth = 1;
  for (let x = 40; x < W; x += 40) line(c, x, 0, x, H, '#27344a', 1);
  for (let y = 40; y < H; y += 40) line(c, 0, y, W, y, '#27344a', 1);
  circle(c, 200, 300, 120, null, '#4a5a7266', 3); circle(c, 200, 300, 104, null, '#cdb68133', 1);
  c.strokeStyle = '#cdb681'; c.lineWidth = 3; c.strokeRect(1.5, 1.5, W - 3, H - 3);
  for (const o of M.arena.obs) {
    if (o.k === 'wall') {
      c.fillStyle = '#4a5970'; c.fillRect(o.x, o.y, o.w, o.h); c.strokeStyle = '#9fb4cc'; c.lineWidth = 1.5; c.strokeRect(o.x, o.y, o.w, o.h);
      continue;
    }
    circle(c, o.x + 4, o.y + 6, o.r, '#0005');
    circle(c, o.x, o.y, o.r, '#4a5970', '#9fb4cc', 2);
    if (o.k === 'fountain') {
      circle(c, o.x, o.y, o.r - 10, '#3a6f96');
      for (let i = 0; i < 3; i++) circle(c, o.x, o.y, ((time * 14 + i * 15) % 42) + 2, null, '#bfe8ff55', 1.5);
      circle(c, o.x, o.y, 9, '#cfefff');
    } else if (o.k === 'statue') {
      c.fillStyle = '#7d8ca3'; c.beginPath();
      c.moveTo(o.x, o.y - 14); c.lineTo(o.x + 7, o.y - 3); c.lineTo(o.x + 18, o.y - 8); c.lineTo(o.x + 10, o.y + 9);
      c.lineTo(o.x, o.y + 14); c.lineTo(o.x - 10, o.y + 9); c.lineTo(o.x - 18, o.y - 8); c.lineTo(o.x - 7, o.y - 3); c.closePath(); c.fill();
    } else circle(c, o.x, o.y, o.r * .6, '#6b7d97', '#cdb68188', 1);
  }
  if (M.gate < 1) {
    c.globalAlpha = 1 - M.gate;
    for (const q of GATES) {
      const lift = M.gate * 26;
      c.fillStyle = '#0c1119'; c.fillRect(q.x, q.y - lift, q.w, q.h);
      for (let x = 8; x < W; x += 18) line(c, x, q.y - 12 - lift, x, q.y + 20 - lift, '#8b9bb3', 3);
      line(c, 0, q.y - lift, W, q.y - lift, '#cdb681', 2);
    }
    c.globalAlpha = 1;
  }
}
function render(c, time) {
  drawArena(c, time);
  if (M.mark) {
    const k = Math.min(1, M.mark.t / .6);
    c.globalAlpha = k;
    circle(c, M.mark.x, M.mark.y, 11 + Math.sin(time * 8) * 2, '#6ee89a33', '#6ee89a', 2);
    circle(c, M.mark.x, M.mark.y, 4, '#ffd34d');
    c.globalAlpha = 1;
  }
  for (const r of M.rings) { c.globalAlpha = r.t / .4; circle(c, r.x, r.y, r.r * (1.2 - r.t), null, r.color, 4); }
  c.globalAlpha = 1;
  for (const f of [M.e, M.p]) {
    const p = f.pet;
    if (p && p.hp > 0) {
      circle(c, p.x, p.y, 8, '#2a3446', f.cls.color, 2); circle(c, p.x - 3, p.y - 2, 1.5, '#fff'); circle(c, p.x + 3, p.y - 2, 1.5, '#fff');
      c.fillStyle = '#000a'; c.fillRect(p.x - 10, p.y - 15, 20, 3); c.fillStyle = '#7fd090'; c.fillRect(p.x - 10, p.y - 15, 20 * p.hp / p.maxHp, 3);
    }
    circle(c, f.x, f.y, 16, null, f.isP ? '#9fd3ea' : '#d9808a', 1.5);
    drawFighter(c, f.cls, f.x, f.y, f.face, 1, f.swing, f.flash, time);
    if (has(f, 'invul')) circle(c, f.x, f.y, 20, '#ffe9a833', '#ffe9a8', 2);
    if (has(f, 'root')) circle(c, f.x, f.y, 18, '#9fe0ff44', '#cfefff', 3);
    c.fillStyle = '#000b'; c.fillRect(f.x - 18, f.y - 27, 36, 7);
    c.fillStyle = '#c9a24c'; c.fillRect(f.x - 18, f.y - 27, 36 * f.wp / f.maxWp, 3);
    c.fillStyle = f.isP ? '#5fb4d0' : '#c85560'; c.fillRect(f.x - 18, f.y - 24, 36 * Math.max(0, f.hp) / f.maxHp, 4);
    c.font = '12px system-ui'; c.textAlign = 'center';
    c.fillText(Object.keys(ST_ICONS).filter(k => has(f, k)).map(k => ST_ICONS[k]).join(''), f.x, f.y - 31);
    if (f.cast) {
      c.fillStyle = '#000b'; c.fillRect(f.x - 20, f.y + 19, 40, 5);
      c.fillStyle = '#9fd3ea'; c.fillRect(f.x - 20, f.y + 19, 40 * (1 - f.cast.t / f.cast.total), 5);
    }
  }
  for (const s of M.shots) { c.shadowColor = s.color; c.shadowBlur = 12; circle(c, s.x, s.y, s.size, s.color); }
  c.shadowBlur = 0;
  for (const p of M.parts) { c.globalAlpha = Math.min(1, p.t * 3); circle(c, p.x, p.y, 2, p.color); }
  c.globalAlpha = 1;
  for (const a of M.arcs) {
    c.globalAlpha = a.t / .25; c.shadowColor = a.color; c.shadowBlur = 16;
    c.strokeStyle = a.color; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.arc(a.f.x, a.f.y, 22 + (.25 - a.t) * 30, a.f.face - 1, a.f.face + 1); c.stroke();
  }
  c.shadowBlur = 0; c.globalAlpha = 1;
  c.textAlign = 'center'; c.lineJoin = 'round';
  for (const f of M.floats) {
    c.globalAlpha = Math.min(1, f.t * 2); c.font = '700 ' + f.size + 'px system-ui';
    c.strokeStyle = '#000c'; c.lineWidth = 3; c.strokeText(f.text, f.x, f.y);
    c.fillStyle = f.color; c.fillText(f.text, f.x, f.y);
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
      const c = this.hero, cls = byId(save.cls);
      c.clearRect(0, 0, 300, 300);
      const g = c.createRadialGradient(150, 150, 20, 150, 150, 145);
      g.addColorStop(0, cls.color + '55'); g.addColorStop(1, cls.color + '00');
      circle(c, 150, 150, 145, g); circle(c, 150, 150, 122, null, '#cdb681', 2); circle(c, 150, 150, 132, null, '#9fd3ea55', 1);
      for (let i = 0; i < 14; i++) { const a = i * .449 + time * .25; circle(c, 150 + Math.cos(a) * 127, 150 + Math.sin(a) * 127, 2.5, '#cfefff'); }
      drawFighter(c, cls, 135, 165, -.55, 4.6, 0, 0, time);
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
