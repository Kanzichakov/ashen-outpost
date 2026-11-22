(function () {
'use strict';
window.Game = window.Game || {};

const KEY = 'ashen_outpost_v1';
const MAXL = 5;
const RES = {
  gold: ['Золото', 'i-gold', '#c9a24a'], wood: ['Древесина', 'i-wood', '#a9825a'],
  food: ['Провизия', 'i-food', '#8fa56a'], ore: ['Железная руда', 'i-ore', '#8d97a3'], mana: ['Мана', 'i-mana', '#7d8fc4']
};
const GEN = { gold: 'Золота', wood: 'Древесины', ore: 'Руды', food: 'Провизии', mana: 'Маны' };
const B = {
  hall: { n: 'Ратуша', i: 'i-hall', d: 'Увеличивает лимит жителей и вместимость склада. Работники собирают подати.', base: { gold: 60, wood: 60, ore: 20 }, res: 'gold', pas: 0.5, per: 0.6 },
  saw: { n: 'Лесопилка', i: 'i-wood', d: 'Добывает древесину для построек.', base: { gold: 20, wood: 30 }, res: 'wood', pas: 0.8, per: 0.9 },
  mine: { n: 'Рудник', i: 'i-ore', d: 'Добывает железную руду из глубоких жил.', base: { gold: 30, wood: 40 }, res: 'ore', pas: 0.5, per: 0.7 },
  farm: { n: 'Ферма', i: 'i-food', d: 'Выращивает провизию, чтобы жители не голодали.', base: { gold: 20, wood: 40 }, res: 'food', pas: 1.2, per: 1.0 },
  bar: { n: 'Казармы', i: 'i-bar', d: 'Дают силу вылазкам. Маги и воины копят ману.', base: { gold: 60, wood: 50, ore: 30 }, res: 'mana', pas: 0, per: 0.5 }
};
const AFF = {
  'Рабочий': { saw: 1.3, mine: 1.3, farm: 1.3, hall: 1, bar: .5 },
  'Воин': { bar: 1.6, mine: 1.1, saw: .9, farm: .7, hall: 1 },
  'Следопыт': { farm: 1.4, saw: 1.3, mine: .8, hall: 1, bar: 1 },
  'Маг': { bar: 2, hall: 1.2, farm: .8, saw: .6, mine: .6 }
};
const RB = { 'Дворф': { mine: 1.2 }, 'Эльф': { farm: 1.15, bar: 1.2 }, 'Орк': { saw: 1.2 }, 'Человек': { hall: 1.2 } };
const PW = { 'Рабочий': 1, 'Воин': 3, 'Следопыт': 2, 'Маг': 2 };
const NAMES = {
  'Человек': [['Альд', 'Рик', 'Вен', 'Мар', 'Тор'], ['ан', 'мир', 'хельм', 'ис', 'вард']],
  'Орк': [['Груш', 'Краг', 'Мог', 'Дур', 'Заг'], ['ак', 'дах', 'нар', 'ул', 'каш']],
  'Эльф': [['Эл', 'Фи', 'Ли', 'Сер', 'Ил'], ['ариэль', 'андиль', 'вэн', 'ойн', 'иса']],
  'Дворф': [['Бор', 'Фал', 'Дро', 'Тар', 'Гим'], ['ин', 'рим', 'бек', 'гар', 'дрик']]
};
const RACES = Object.keys(NAMES);
const CLASSES = ['Рабочий', 'Рабочий', 'Воин', 'Следопыт', 'Маг'];
const E = [
  { n: 'Лесной дозор', t: 60, need: 2, pow: 4, rew: { wood: [30, 60], gold: [10, 25] } },
  { n: 'Заброшенная шахта', t: 120, need: 3, pow: 8, rew: { ore: [40, 80], gold: [20, 40] } },
  { n: 'Руины чародеев', t: 180, need: 4, pow: 12, rew: { mana: [15, 30], gold: [40, 80] } }
];
const HIRE = { gold: 30, food: 10 };
const CLS_COLOR = { 'Рабочий': '#a9825a', 'Воин': '#b4675a', 'Следопыт': '#8fa56a', 'Маг': '#7d8fc4' };
const ORDER = ['hall', 'saw', 'mine', 'farm', 'bar'];

window.Game.D = { KEY, MAXL, RES, GEN, B, AFF, RB, PW, NAMES, RACES, CLASSES, E, HIRE, CLS_COLOR, ORDER };
})();
