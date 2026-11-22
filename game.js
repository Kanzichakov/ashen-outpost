'use strict';
window.Game = window.Game || {};
const { KEY, MAXL, RES, GEN, B, AFF, RB, PW, NAMES, RACES, CLASSES, E, HIRE } = window.Game.D;

let S, T = 'outpost', lastSig = '', ticks = 0, pick = null, news = false, selB = 'hall', selE = 0;
const $ = q => document.querySelector(q);
const fmt = n => Math.floor(n).toLocaleString('ru');
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pickOf = a => a[Math.floor(Math.random() * a.length)];

function newSettler() {
  const race = pickOf(RACES), n = NAMES[race];
  return { id: 0, name: pickOf(n[0]) + pickOf(n[1]), race, cls: pickOf(CLASSES), food: 80, mood: 60, job: null };
}
function fresh() {
  S = { res: { gold: 120, wood: 100, ore: 40, food: 80, mana: 10 }, lv: { hall: 1, saw: 0, mine: 0, farm: 0, bar: 0 },
    ppl: [], nid: 1, cand: [], exp: [], seen: [], t: Date.now(), set: { sfx: 0.7, amb: 0.4 }, done: false };
  S.seen = S.seen || []; selE = 0;
  for (let i = 0; i < 3; i++) { const p = newSettler(); p.id = S.nid++; S.ppl.push(p); }
}
function migrate() {
  const d = { res: { gold: 120, wood: 100, ore: 40, food: 80, mana: 10 }, lv: { hall: 1, saw: 0, mine: 0, farm: 0, bar: 0 } };
  S.res = Object.assign({}, d.res, S.res); S.lv = Object.assign({}, d.lv, S.lv);
  if (!Array.isArray(S.ppl)) S.ppl = []; if (!Array.isArray(S.cand)) S.cand = []; if (!Array.isArray(S.exp)) S.exp = [];
  S.nid = S.nid || (S.ppl.reduce((m, p) => Math.max(m, p.id), 0) + 1);
  S.set = Object.assign({ sfx: 0.7, amb: 0.4 }, S.set || {});
  S.done = !!S.done || S.exp.length > 0 || S.lv.bar > 0 && S.lv.farm > 0 && S.lv.saw > 0 && S.lv.mine > 0;
  S.t = S.t || Date.now();
  S.seen = Array.isArray(S.seen) ? S.seen : []; selE = 0;
}
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { S = JSON.parse(raw); migrate(); return true; }
  } catch (e) { }
  fresh();
  return false;
}
function save() { S.t = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }

const cap = () => 3 + S.lv.hall * 3;
const resCap = () => 200 + S.lv.hall * 300;
const slots = k => k === 'hall' ? S.lv.hall : S.lv[k] * 2;
const workers = k => S.ppl.filter(p => p.job === k).length;
const can = c => Object.keys(c).every(k => S.res[k] >= c[k]);
const pay = c => { for (const k in c) S.res[k] -= c[k]; };
function cost(k) {
  const l = S.lv[k], o = {};
  for (const r in B[k].base) o[r] = Math.round(B[k].base[r] * Math.pow(1.7, l));
  return o;
}
const eff = (p, k) => (AFF[p.cls][k] || 1) * ((RB[p.race] || {})[k] || 1);
function bRate(k) {
  const l = S.lv[k]; if (!l) return 0;
  let v = l * B[k].pas;
  S.ppl.forEach(p => { if (p.job === k) v += B[k].per * eff(p, k) * (0.5 + p.mood / 200); });
  return v;
}
function calc() {
  const g = { gold: 0, wood: 0, ore: 0, food: 0, mana: 0 };
  for (const k in B) g[B[k].res] += bRate(k);
  g.food -= S.ppl.length * 0.12;
  return g;
}
const free = () => S.ppl.filter(p => !p.job);
const powerOf = ps => ps.reduce((s, p) => s + PW[p.cls], 0) + S.lv.bar * 2;
const visible = k => k === 'ore' ? S.lv.mine > 0 || S.lv.bar > 0 : k === 'mana' ? S.lv.bar > 0 : true;
const bon = (p, k) => Math.round((eff(p, k) - 1) * 100);
function bonBadge(p, k) {
  const v = bon(p, k), r = RES[B[k].res][0];
  return v > 0 ? `<span class="gb">+${v}% ${r}</span>` : v < 0 ? `<span class="gb bad">−${-v}% ${r}</span>` : '<span class="gb nil">без бонуса</span>';
}
function bestBadge(p) {
  let bk = null, bv = 0;
  for (const k in B) { const v = bon(p, k); if (v > bv) { bv = v; bk = k; } }
  return bk ? `<span class="gb">+${bv}% ${RES[B[bk].res][0]}</span>` : '<span class="gb nil">без бонуса</span>';
}

/* ---------- карта вылазок (реализация в worldmap.js) ---------- */
const WM = () => window.Game.WorldMap;
const PHASE_LABELS = ['Отряд в пути к цели', 'Разведка и бой', 'Возвращение в аванпост'];
const phaseText = p => PHASE_LABELS[WM().phase(p)] || '';
const goalE = () => { const i = E.findIndex(d => free().length >= d.need && S.res.food >= d.need * 5); return i < 0 ? 0 : i; };
const expP = x => Math.max(0, Math.min(1, 1 - (x.end - Date.now()) / (E[x.e].t * 1000)));

/* ---------- звук (реализация в audio.js) ---------- */
const audio = () => window.Game.Audio.unlock(S.set);
const setVol = () => window.Game.Audio.setVolume(S.set);
const sfx = n => { if (S.set.sfx > 0) window.Game.Audio.play(n); };

/* ---------- мини-квест ---------- */
const bq = k => '[data-act="build"][data-k="' + k + '"]:not(:disabled)';
function quest() {
  if (!S.lv.saw) return { t: 'Постройте Лесопилку', tab: 'outpost', b: 'saw', sel: bq('saw') };
  if (!workers('saw')) return { t: 'Назначьте рабочего на Лесопилку', tab: 'outpost', b: 'saw', sel: '[data-slot="saw"]' };
  if (!S.lv.farm) return { t: 'Постройте Ферму', tab: 'outpost', b: 'farm', sel: bq('farm') };
  if (!S.lv.bar && S.res.ore < B.bar.base.ore && !S.lv.mine) return { t: 'Постройте Рудник — нужна руда для Казарм', tab: 'outpost', b: 'mine', sel: bq('mine') };
  if (!S.lv.bar) return { t: 'Постройте Казармы', tab: 'outpost', b: 'bar', sel: bq('bar') };
  if (!S.done) return { t: 'Отправьте первую вылазку', tab: 'raids', sel: '[data-act="send"]:not(:disabled)' };
  return null;
}
function defaultSel() { const q = quest(); return q && q.b ? q.b : 'hall'; }

/* ---------- фидбек ---------- */
function toast(m) {
  const t = $('#toast'); t.textContent = m; t.classList.add('show');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), 2400);
}
function pop(el, items) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  items.forEach((it, i) => {
    const s = document.createElement('span');
    s.className = 'pop ' + (it.c || ''); s.textContent = it.t;
    s.style.left = (r.left + r.width / 2) + 'px'; s.style.top = (r.top + 4) + 'px'; s.style.animationDelay = (i * 130) + 'ms';
    document.body.appendChild(s); setTimeout(() => s.remove(), 1500 + i * 130);
  });
}
const costPops = c => Object.keys(c).map(k => ({ t: '−' + fmt(c[k]) + ' ' + GEN[k], c: 'r' }));
function costHtml(c) {
  return '<div class="cost">' + Object.keys(c).map(k =>
    `<span class="${S.res[k] >= c[k] ? '' : 'no'}" style="color:${S.res[k] >= c[k] ? RES[k][2] : ''}"><svg class="ic"><use href="#${RES[k][1]}"/></svg>${fmt(c[k])}</span>`).join('') + '</div>';
}

/* ---------- игровой тик ---------- */
function tick(quiet) {
  const g = calc(), c = resCap();
  for (const k in RES) S.res[k] = Math.max(0, Math.min(c, S.res[k] + g[k]));
  const hungry = S.res.food < 0.01 && g.food < 0;
  S.ppl.forEach(p => {
    p.food = hungry ? Math.max(0, p.food - 1.5) : Math.min(100, p.food + 1);
    const tg = p.food > 60 ? 75 : p.food > 30 ? 50 : 15;
    p.mood += Math.sign(tg - p.mood) * Math.min(1, Math.abs(tg - p.mood));
  });
  const now = Date.now(), done = S.exp.filter(x => now >= x.end);
  if (done.length) { done.forEach(finishExp); render(); }
  ticks++;
  if (ticks % 5 === 0) save();
  if (!quiet) live();
}
function finishExp(x) {
  const d = E[x.e], team = S.ppl.filter(p => x.ids.includes(p.id));
  S.exp = S.exp.filter(y => y !== x);
  if (!S.seen.includes(x.e)) S.seen.push(x.e);
  team.forEach(p => p.job = null);
  const pw = powerOf(team), ok = pw >= d.pow || Math.random() < pw / d.pow, k = ok ? 1 : 0.4, out = [], pops = [];
  for (const r in d.rew) {
    const v = Math.round(rnd(d.rew[r][0], d.rew[r][1]) * k); S.res[r] = Math.min(resCap(), S.res[r] + v);
    out.push('+' + v + ' ' + RES[r][0]); pops.push({ t: '+' + v + ' ' + GEN[r], c: 'g' });
  }
  if (!ok) team.forEach(p => p.mood = Math.max(0, p.mood - 10));
  news = true; sfx('chord'); pop($('#nav [data-tab="raids"]'), pops);
  toast((ok ? 'Успех: ' : 'Отряд вернулся ни с чем: ') + d.n + ' (' + out.join(', ') + ')');
}


function hud() {
  const g = calc(), ks = Object.keys(RES).filter(visible), res = $('#res');
  res.style.gridTemplateColumns = `repeat(${ks.length},1fr)`;
  res.innerHTML = ks.map(k =>
    `<div class="rc" title="${RES[k][0]}"><svg class="ic" style="color:${RES[k][2]}"><use href="#${RES[k][1]}"/></svg><b>${fmt(S.res[k])}</b><small>${g[k] >= 0 ? '+' : '−'}${Math.abs(g[k]).toFixed(1)}/с</small></div>`).join('');
  const q = quest();
  $('#goal').innerHTML = q ? 'Текущая цель: <b>' + q.t + '</b>' + (q.b && T === 'outpost' && selB !== q.b ? ' — коснитесь площадки на карте' : q.tab === 'raids' && T === 'raids' && selE !== goalE() ? ' — коснитесь локации на карте' : '') : '';
  const aff = Object.keys(B).some(k => S.lv[k] < MAXL && can(cost(k)));
  const open = Object.keys(B).some(k => S.lv[k] > 0 && workers(k) < slots(k));
  const dots = {
    outpost: aff || (free().length > 0 && open),
    people: can(HIRE) && S.ppl.length < cap(),
    raids: news || (S.lv.bar > 0 && E.some(d => free().length >= d.need && S.res.food >= d.need * 5)),
    store: false
  };
  const locked = !S.lv.bar;
  document.querySelectorAll('#nav button').forEach(b => {
    const t = b.dataset.tab;
    b.classList.toggle('has', !!dots[t] && !(t === 'raids' && locked));
    b.classList.toggle('lock', t === 'raids' && locked);
    b.classList.toggle('pulse', !!q && q.tab === t && T !== t);
  });
  $('#nav [data-tab="raids"] use').setAttribute('href', locked ? '#i-lock' : '#i-bar');
  document.querySelectorAll('#view .pulse, #bcard .pulse, #rcard .pulse').forEach(e => e.classList.remove('pulse'));
  if (q && q.tab === T) { const el = $((T === 'outpost' ? '#bcard ' : T === 'raids' ? '#rcard ' : '#view ') + q.sel); if (el) el.classList.add('pulse'); }
  const hints = {}; Object.keys(B).forEach(k => { hints[k] = S.lv[k] < MAXL && can(cost(k)); });
  const M = window.Game.Map; M.setHints(hints); M.setGoal(q && q.tab === 'outpost' ? q.b : null); M.sync();
  WM().setGoal(q && q.tab === 'raids' ? goalE() : null);
}
function sig() {
  if (T === 'outpost') return selB + S.lv[selB] + ':' + workers(selB) + Object.keys(B).map(k => +can(cost(k))).join('') + free().length + (pick || '');
  if (T === 'people') return +can(HIRE) + '' + (S.ppl.length < cap());
  if (T === 'raids') return selE + ':' + +S.exp.some(x => x.e === selE) + E.map(d => +(S.res.food >= d.need * 5)).join('') + free().length + S.exp.length;
  return '';
}
const rateText = k => 'Выработка: ' + bRate(k).toFixed(1) + '/с ' + RES[B[k].res][0].toLowerCase();
function slotsHtml(k) {
  const ws = S.ppl.filter(p => p.job === k); let h = '<div class="slots">';
  for (let i = 0; i < slots(k); i++) {
    const p = ws[i];
    h += p ? `<button class="slot full" data-act="unjob" data-id="${p.id}"><b>${p.name} ×</b>${bonBadge(p, k)}</button>`
      : `<button class="slot" data-act="slot" data-k="${k}" data-slot="${k}">+ Назначить</button>`;
  }
  h += '</div>';
  if (pick === k) {
    const fp = free().sort((a, b) => eff(b, k) - eff(a, k));
    h += '<div class="pick"><div class="sub">Выберите жителя</div>' + (fp.length ? fp.map(p =>
      `<button class="opt" data-act="assign" data-id="${p.id}" data-k="${k}"><span><b>${p.name}</b> <small>${p.race}, ${p.cls}</small></span>${bonBadge(p, k)}</button>`).join('')
      : '<div class="sub" style="margin-top:6px">Свободных жителей нет — наймите их в таверне.</div>') +
      '<button class="btn small" data-act="cancel">Отмена</button></div>';
  }
  return h;
}

/* ---------- нижняя карточка выбранного здания ---------- */
function card() {
  const k = selB, d = B[k], l = S.lv[k], mx = l >= MAXL, ok = !mx && can(cost(k)), el = $('#bcard'), st = el.scrollTop;
  el.innerHTML = `<div class="row"><svg class="ic big"><use href="#${d.i}"/></svg>
    <div class="grow"><div class="ttl">${d.n}</div><div class="sub">${l ? 'Уровень ' + l + ' из ' + MAXL : 'Каменный фундамент — не построено'}</div></div>
    ${l ? `<span class="badge">${workers(k)}/${slots(k)}</span>` : ''}</div>
    <div class="sub" style="margin-top:8px">${d.d}</div>
    ${l ? `<div class="sub" data-rate="${k}">${rateText(k)}</div>${slotsHtml(k)}` : ''}
    ${mx ? '' : costHtml(cost(k))}
    <button class="btn ${ok ? 'main' : ''}" data-act="build" data-k="${k}" ${ok ? '' : 'disabled'}>${mx ? 'Максимальный уровень' : l ? 'Улучшить' : 'Построить'}</button>`;
  el.scrollTop = st;
}

/* ---------- нижняя карточка выбранной локации вылазки ---------- */
function rcard() {
  const i = selE, d = E[i], el = $('#rcard'), st = el.scrollTop, fc = { food: d.need * 5 };
  const rw = Object.keys(d.rew).map(r => RES[r][0] + ' ' + d.rew[r][0] + '–' + d.rew[r][1]).join(', ');
  const x = S.exp.find(y => y.e === i);
  let act;
  if (x) {
    const xi = S.exp.indexOf(x);
    act = `<div class="rstat"><div class="row"><div class="grow sub" data-ph="${xi}"></div><span class="badge" data-tm="${xi}"></span></div>
      <div class="bar"><i class="t" data-tb="${xi}" style="width:${expP(x) * 100}%"></i></div></div>`;
  } else {
    const ok = S.lv.bar > 0 && free().length >= d.need && can(fc);
    act = `${costHtml(fc)}<button class="btn ${ok ? 'main' : ''}" data-act="send" data-i="${i}" ${ok ? '' : 'disabled'}>${free().length < d.need ? 'Не хватает свободных жителей' : 'Отправить отряд'}</button>`;
  }
  el.innerHTML = `<div class="row"><svg class="ic big"><use href="#i-bar"/></svg>
    <div class="grow"><div class="ttl">${d.n}</div></div></div>
    <div class="sub" style="margin-top:8px">${WM().blurb(i)}</div>
    <div class="sub" style="margin-top:6px">Отряд: ${d.need} чел. Нужная сила: ${d.pow}. Время: ${d.t} с.</div>
    <div class="sub">Добыча: ${rw}</div>
    ${act}
    <div class="sub" style="margin-top:8px">Свободных жителей: ${free().length}. Бонус казарм к силе: +${S.lv.bar * 2}.</div>`;
  el.scrollTop = st;
}

function render() {
  const out = T === 'outpost', rd = T === 'raids';
  $('#outpost').hidden = !out; $('#raids').hidden = !rd; $('#view').hidden = out || rd;
  window.Game.Map.setActive(out); WM().setActive(rd);
  if (out) { card(); lastSig = sig(); live(); return; }
  if (rd) { rcard(); lastSig = sig(); live(); return; }
  let h = '';
  if (T === 'people') {
    h = `<h2>Жители ${S.ppl.length}/${cap()}</h2>`;
    h += '<h3>Таверна — желающие поселиться</h3>';
    if (!S.cand.length) for (let i = 0; i < 3; i++) S.cand.push(newSettler());
    const room = S.ppl.length < cap();
    h += S.cand.map((p, i) => {
      const ok = can(HIRE) && room;
      return `<div class="card"><div class="row"><svg class="ic big"><use href="#i-people"/></svg>
      <div class="grow"><div class="ttl">${p.name}</div><div class="sub">${p.race}, ${p.cls}</div></div>${bestBadge(p)}</div>${costHtml(HIRE)}
      <button class="btn ${ok ? 'main' : ''}" data-act="hire" data-i="${i}" ${ok ? '' : 'disabled'}>${room ? 'Нанять' : 'Нет мест — улучшите Ратушу'}</button></div>`;
    }).join('');
    h += '<div style="text-align:center"><button class="btn small" data-act="refresh">Позвать других</button></div><h3>Ваши колонисты</h3>';
    h += S.ppl.map(p => {
      const st = p.job === 'away' ? 'В вылазке' : p.job ? 'Работает: ' + B[p.job].n : 'Свободен — назначьте в здании';
      return `<div class="card"><div class="row"><svg class="ic big"><use href="#i-people"/></svg>
        <div class="grow"><div class="ttl">${p.name}</div><div class="sub">${p.race}, ${p.cls}</div></div>${p.job && p.job !== 'away' ? bonBadge(p, p.job) : bestBadge(p)}</div>
        <div class="sub" style="margin-top:8px">${st}</div>
        <div class="bars"><div><small>Сытость</small><div class="bar"><i class="f" data-f="${p.id}" style="width:${p.food}%"></i></div></div>
        <div><small>Настроение</small><div class="bar"><i class="m" data-m="${p.id}" style="width:${p.mood}%"></i></div></div></div></div>`;
    }).join('');
  } else {
    h = `<h2>Склад</h2><div class="sub" style="margin:0 2px 10px">Вместимость каждого ресурса: ${fmt(resCap())}</div>` +
      Object.keys(RES).filter(visible).map(k => `<div class="card stat"><svg class="ic big" style="color:${RES[k][2]}"><use href="#${RES[k][1]}"/></svg>
        <div class="grow"><div class="ttl">${RES[k][0]}</div><div class="sub" data-rt="${k}"></div></div><b data-v="${k}"></b></div>`).join('');
  }
  $('#view').innerHTML = h;
  lastSig = sig();
  live();
}
function live() {
  hud();
  if (sig() !== lastSig) {
    const el = T === 'outpost' ? $('#bcard') : T === 'raids' ? $('#rcard') : $('#view'), st = el.scrollTop; render(); el.scrollTop = st; return;
  }
  const g = calc(), now = Date.now();
  if (T === 'outpost') { const rt = $('[data-rate]'); if (rt) rt.textContent = rateText(selB); }
  if (T === 'store') for (const k in RES) {
    const v = $(`[data-v="${k}"]`), r = $(`[data-rt="${k}"]`);
    if (v) v.textContent = fmt(S.res[k]);
    if (r) r.textContent = (g[k] >= 0 ? '+' : '−') + Math.abs(g[k]).toFixed(1) + ' в секунду';
  }
  if (T === 'people') S.ppl.forEach(p => {
    const f = $(`[data-f="${p.id}"]`), m = $(`[data-m="${p.id}"]`);
    if (f) f.style.width = p.food + '%'; if (m) m.style.width = p.mood + '%';
  });
  if (T === 'raids') S.exp.forEach((x, i) => {
    const t = $(`[data-tm="${i}"]`), b = $(`[data-tb="${i}"]`), ph = $(`[data-ph="${i}"]`), left = Math.max(0, Math.ceil((x.end - now) / 1000));
    if (t) t.textContent = left + ' с';
    if (b) b.style.width = Math.min(100, 100 - left / E[x.e].t * 100) + '%';
    if (ph) ph.textContent = phaseText(expP(x));
  });
}

/* ---------- действия ---------- */
document.addEventListener('click', e => {
  audio();
  const nb = e.target.closest('[data-tab]');
  if (nb) {
    const t = nb.dataset.tab;
    if (t === 'raids' && !S.lv.bar) { toast('Откроется после постройки Казарм'); return; }
    T = t; pick = null; if (t === 'raids') news = false; sfx('tap');
    document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b === nb));
    render(); $('#view').scrollTop = 0; if (t === 'raids') WM().resize(); return;
  }
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act;
  if (a === 'build') {
    const k = b.dataset.k, c = cost(k);
    if (S.lv[k] < MAXL && can(c)) {
      pop(b, [{ t: '+1 Уровень', c: 'g' }].concat(costPops(c)));
      pay(c); S.lv[k]++; window.Game.Map.built(k); sfx('build'); toast(B[k].n + ': уровень ' + S.lv[k]); save(); render();
    }
  } else if (a === 'hire') {
    const i = +b.dataset.i;
    if (can(HIRE) && S.ppl.length < cap() && S.cand[i]) {
      pop(b, [{ t: '+1 Житель', c: 'g' }].concat(costPops(HIRE)));
      pay(HIRE); const p = S.cand.splice(i, 1)[0]; p.id = S.nid++; S.ppl.push(p);
      S.cand.push(newSettler()); sfx('coin'); toast(p.name + ' поселился в аванпосте'); save(); render();
    }
  } else if (a === 'refresh') { S.cand = []; sfx('tap'); render(); }
  else if (a === 'send') {
    const d = E[+b.dataset.i], fc = { food: d.need * 5 }, fp = free();
    if (S.lv.bar && fp.length >= d.need && can(fc)) {
      pop(b, costPops(fc)); pay(fc);
      const team = fp.sort((x, y) => PW[y.cls] - PW[x.cls]).slice(0, d.need);
      team.forEach(p => p.job = 'away');
      S.exp.push({ e: +b.dataset.i, end: Date.now() + d.t * 1000, ids: team.map(p => p.id) });
      S.done = true; sfx('tap'); toast('Отряд ушёл: ' + d.n); save(); render();
    }
  } else if (a === 'slot') {
    pick = pick === b.dataset.k ? null : b.dataset.k; sfx('tap'); render();
  } else if (a === 'cancel') { pick = null; render(); }
  else if (a === 'assign') {
    const p = S.ppl.find(x => x.id === +b.dataset.id), k = b.dataset.k;
    if (!p || p.job) return;
    if (workers(k) >= slots(k)) { toast('В здании нет свободных мест'); pick = null; render(); return; }
    const v = bon(p, k); pop(b, [{ t: v > 0 ? '+' + v + '% ' + RES[B[k].res][0] : p.name + ' на работе', c: 'g' }]);
    p.job = k; pick = null; sfx('coin'); save(); render();
  } else if (a === 'unjob') {
    const p = S.ppl.find(x => x.id === +b.dataset.id);
    if (p && p.job !== 'away') { p.job = null; sfx('tap'); toast(p.name + ' освобождён от работы'); save(); render(); }
  } else if (a === 'gear') {
    $('#sfx').value = Math.round(S.set.sfx * 100); $('#amb').value = Math.round(S.set.amb * 100); $('#sheet').hidden = false;
  } else if (a === 'close') { $('#sheet').hidden = true; save(); }
  else if (a === 'reset') {
    if (confirm('Стереть весь прогресс и начать заново?')) {
      const set = S.set; localStorage.removeItem(KEY); fresh(); S.set = set; pick = null; news = false; T = 'outpost'; selB = defaultSel(); window.Game.Map.setSelected(selB); WM().setSelected(selE);
      document.querySelectorAll('#nav button').forEach(x => x.classList.toggle('on', x.dataset.tab === 'outpost'));
      $('#sheet').hidden = true; save(); render();
    }
  }
});
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') { e.currentTarget.hidden = true; save(); } });
['sfx', 'amb'].forEach(id => $('#' + id).addEventListener('input', e => {
  audio(); S.set[id] = +e.target.value / 100; setVol();
  if (id === 'sfx') { clearTimeout(sfx.h); sfx.h = setTimeout(() => sfx('coin'), 150); }
}));
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
window.addEventListener('pagehide', save);
window.addEventListener('resize', () => { if (T === 'raids') WM().resize(); });

/* ---------- запуск ---------- */
(function init() {
  const had = load();
  selB = defaultSel();
  window.Game.Map.init({
    wrap: $('#mapwrap'), canvas: $('#map'), getState: () => S, rate: bRate,
    onSelect: k => { selB = k; pick = null; sfx('tap'); window.Game.Map.setSelected(k); render(); }
  });
  window.Game.Map.setSelected(selB);
  WM().init({
    wrap: $('#wmapwrap'), canvas: $('#wmap'), section: $('#raids'), getState: () => S,
    onSelect: i => { selE = i; sfx('tap'); WM().setSelected(i); render(); }
  });
  WM().setSelected(selE);
  if (had) {
    const n = Math.min(1800, Math.floor((Date.now() - S.t) / 1000));
    for (let i = 0; i < n; i++) tick(true);
    if (n > 30) setTimeout(() => toast('Пока вас не было, аванпост работал ' + n + ' с'), 400);
  }
  render();
  setInterval(tick, 1000);
})();
