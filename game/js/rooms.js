/* Комнаты. Каждая комната — объект с картой и функциями:
   init() — начальное состояние, goal(R) — текст задания, targets(R) — что можно сделать кнопкой E,
   run/simUpdate/reset — эксперимент по кнопке «Запуск», page(R) — страница учебника с числами игрока.
   Символы карты: # стена, T факел, B знамя, D дверь, . пол, o колонна, p пропасть,
   b мост, g место для платформы, i лёд, S пускатель шара, m подставка магнита, s камень,
   H держатель батареек, R резистор, M мотор, K пульт, L/P/A бревно, опора и короткое плечо рычага.
   Цель для кнопки E. key 'F' помечает «положить / поставить»: такая цель чуть важнее соседней. fallback — только если рядом больше ничего нет. */
{
const T = G.T, C = G.C, cx = G.cx, SP = 'Учебник';
const TOP = "####BT####DD####TB######", BOT = "#####T##########T#######", F = "#......................#", PIL = "#..o................o..#", PIT = "#pppppppppggppppppppppp#";
const box = (x, y, w, h, c) => { cx.fillStyle = c; cx.fillRect(x, y, w, h); };
const A = G.academy;
const metal = (x, y, w, h, face, trim) => G.academyMetal(cx, x, y, w, h, face, trim);
const fmt = v => String(Math.round(v * 100) / 100).replace('.', ',');

/* ---------- общие предметы ---------- */
const NAME = { sand: 'мешок песка', magnet: 'магнит', battery: 'батарейку', fuel: 'баллон топлива', crystal: 'кристалл гравитации' };
const BAG = { sand: 'Мешков', magnet: 'Магнитов', battery: 'Батареек', fuel: 'Баллонов', crystal: 'Кристаллов' };
const item = (kind, tx, ty) => ({ kind, x: C(tx), y: ty * T + 13, taken: false });
function itemTargets(R) {
  return R.items.filter(i => !i.taken).map(i => ({
    x: i.x, y: i.y - 6, r: 15, label: 'взять ' + NAME[i.kind],
    act() {
      i.taken = true; R.inv[i.kind] = (R.inv[i.kind] || 0) + 1; G.sfx.pick(i.kind);
      const all = R.items.filter(j => j.kind === i.kind).length, got = R.items.filter(j => j.kind === i.kind && j.taken).length;
      G.toast(got < all ? `${BAG[i.kind]} найдено: ${got} из ${all}` : `${BAG[i.kind]} найдено: все ${all}!`);
    }
  }));
}
// автоподбор: предмет берётся, когда герой просто проходит по нему (без лишних нажатий E)
G.autoPick = R => {
  if (!R.items || R.sim || G.room.noAuto) return;
  const X = G.P.x, Y = G.P.y - 4;
  for (const t of itemTargets(R)) if (Math.hypot(t.x - X, t.y - Y) < 10) t.act();
};
const itemObjects = R => R.items.filter(i => !i.taken).map(i => [i.y, () => G.drawItem(i.kind, i.x, i.y)]);
const found = (R, k) => R.items.filter(i => i.kind === k && i.taken).length;

/* ---------- шар на дорожке (трение) ---------- */
// cost(клетка) — насколько клетка «съедает» v² на 1 клетку пути (= 2μg). B — v² на старте.
function stopX(cost, B) {
  let rem = B, x = 3;
  while (rem > 1e-9 && x < 23) { const cell = Math.floor(x + 1e-9), c = cost(cell), left = cell + 1 - x; if (c * left >= rem) { x += rem / c; rem = 0; } else { rem -= c * left; x = cell + 1; } }
  return x;
}
const newBall = (cost, B) => ({ x: 3, v2: B, stop: stopX(cost, B), z: 1, phase: 'roll', t: 0, cost, fin: false });
function updBall(b, dt) {
  if (b.fin) return true;
  if (b.phase === 'roll') {
    const v = Math.sqrt(Math.max(b.v2, .25)), dx = v * dt;
    b.v2 -= b.cost(Math.floor(b.x)) * dx; b.x += dx;
    if (b.stop >= 20 && b.x >= 20) { b.phase = 'fall'; b.t = 0; }
    else if (b.x >= b.stop) { b.x = b.stop; b.phase = 'rest'; b.t = 0; }
  } else if (b.phase === 'fall') { b.t += dt; b.x += dt * 1.5; b.z = Math.max(0, 1 - b.t * 2); if (b.t > .6) b.fin = true; }
  else { b.t += dt; if (b.t > .45) b.fin = true; }
  return b.fin;
}

/* ---------- ящики и магниты ---------- */
function crateForce(c, peds) {
  let f = 0;
  for (const p of peds) {
    if (!p.mag) continue;
    const d = p.tx - c.x, side = Math.sign(d), dist = Math.abs(d); if (!dist) continue;
    let dir = side;                                     // железо тянется к любому полюсу
    if (c.kind === 'mag') { const face = side < 0 ? 'N' : 'S'; if (p.mag === face) dir = -side; } // одноимённые отталкиваются
    f += dir / (dist * dist);
  }
  return Math.abs(f) < 1e-9 ? 0 : Math.sign(f);
}
const laneBlocked = (tx, ty, others) => '#TBoSmsHRMPpDK'.includes(G.tile(tx, ty)) || others.some(o => o.x === tx && o.ty === ty);
function stepCrates(st, crates, dt) {
  st.t += dt;
  if (st.t >= .15) {
    st.t = 0;
    for (const c of crates) {
      if (c.stopped) continue;
      const dir = crateForce(c, c.peds);
      if (c.first == null) c.first = dir;
      if (!dir || laneBlocked(c.x + dir, c.ty, crates.filter(o => o !== c)) || ++st.steps > 60) { c.stopped = true; continue; }
      c.x += dir; G.sfx.roll();
    }
  }
  return crates.every(c => c.stopped && Math.abs(c.fx - c.x) < .03);
}
const easeCrates = (crates, dt) => crates.forEach(c => { c.fx += (c.x - c.fx) * Math.min(1, dt * 14); });
const resetCrates = crates => crates.forEach(c => { c.x = c.fx = c.start; c.stopped = false; c.first = null; });

/* ---------- цепь и платформа ---------- */
const RV = [2, 3, 6];
const circOut = I => I < .9 ? 0 : I <= 1.1 ? 1 : 2;
const newCirc = I => ({ I, out: circOut(I), t: 0, fin: false, z: 0 });
function updCirc(R, c, dt) {
  if (c.fin) return true;
  c.t += dt; R.flow = c.I;
  if (c.out === 1) { R.plat = Math.min(10, R.plat + dt * 3); if (R.plat >= 10 && c.t > .3) c.fin = true; }
  else if (c.out === 0) { R.plat = 1 + Math.sin(Math.min(c.t, 1.2) / 1.2 * Math.PI) * .35; if (c.t > 1.4) { R.plat = 1; c.fin = true; } }
  else { if (c.t > .5 && !c.z) { c.z = 1; R.spark = .9; G.sfx.zap(); } if (c.t > 1.4) c.fin = true; }
  if (c.fin) R.flow = c.out === 1 ? c.I : 0;
  return c.fin;
}
function cable(pts, on, color) {
  cx.save(); cx.lineCap = 'square'; cx.lineJoin = 'round'; cx.beginPath();
  pts.forEach(([x, y], i) => i ? cx.lineTo(x * T, y * T) : cx.moveTo(x * T, y * T));
  cx.lineWidth = 3; cx.strokeStyle = '#2e2720'; cx.stroke();
  cx.lineWidth = 1; cx.strokeStyle = on ? color : '#8a674d'; cx.stroke();
  cx.restore();
}
function liftDeck(x, y, live) {
  metal(x, y, 32, 32, '#59615e', '#b1ac96');
  box(x + 4, y + 4, 24, 23, '#444b49');
  for (let dy = 6; dy < 23; dy += 4) {
    box(x + 5, y + dy, 22, 2, '#606965'); box(x + 5, y + dy, 22, 1, '#81877a');
  }
  for (const dx of [4, 25]) box(x + dx, y + 4, 3, 23, '#8a765a');
  box(x + 3, y + 26, 26, 3, '#332d26');
  for (let k = 0; k < 4; k++) box(x + 4 + k * 7, y + 26, 3, 2, live ? A.amber : '#a28963');
}
function motor(x, y, spin, live, tripped) {
  metal(x - 7, y - 6, 14, 12, tripped ? '#774a3c' : '#585b54', '#ab8e6d');
  box(x - 4, y - 4, 8, 8, '#363734');
  for (let k = 0; k < 4; k++) {
    const a = spin + k * Math.PI / 2;
    box(Math.round(x + Math.cos(a) * 3) - 1, Math.round(y + Math.sin(a) * 3) - 1, 2, 2, live ? '#e4b47e' : '#9e9e91');
  }
  box(x - 1, y - 1, 2, 2, '#bd9264');
}
function batteryBank(x, y, count, wired) {
  metal(x + 1, y + 2, 14, 12, '#625442', '#ac8b65');
  for (let k = 0; k < 4; k++) {
    const dx = x + 3 + k * 3;
    box(dx, y + 4, 2, 8, '#32332d');
    if (k < count) {
      box(dx, y + 5, 2, 6, wired ? '#e3ae70' : '#9b7954');
      box(dx, y + 4, 2, 1, wired ? '#f5d2a2' : '#bfaa8b');
      box(dx, y + 10, 2, 1, '#765a3c');
    }
  }
}
function wire(R, pts) {
  const on = R.flow > 0;
  cable(pts, on, A.amber);
  if (!on || G.RM) return;
  const seg = []; let len = 0;
  for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) * T; seg.push(l); len += l; }
  for (let d = (G.time * (20 + R.flow * 30)) % 10; d < len; d += 10) {
    let s = d, i = 0; while (i < seg.length && s > seg[i]) { s -= seg[i]; i++; } if (i >= seg.length) break;
    const a = pts[i], b = pts[i + 1], t = s / seg[i];
    box(Math.round((a[0] + (b[0] - a[0]) * t) * T) - 1, Math.round((a[1] + (b[1] - a[1]) * t) * T) - 1, 2, 2, '#fff3a0');
  }
}
const WIRES = [[[6.5, 8.5], [6.5, 6.5], [1.5, 6.5], [1.5, 4.95]], [[6.5, 8.5], [14.5, 8.5]], [[14.5, 8.5], [14.5, 5.5], [2.5, 5.5], [2.5, 4.5], [2.05, 4.5]]];
function circuitDraw(R) {
  for (const w of WIRES) wire(R, w);
  // рельсы и платформа над пропастью
  box(T, 2 * T + 3, 11 * T, 1, '#74695a'); box(T, 3 * T + 12, 11 * T, 1, '#74695a');
  const px = Math.round(R.plat * T), py = 2 * T;
  liftDeck(px, py, R.flow > 0);
  batteryBank(6 * T, 8 * T, R.n, R.flow > 0);
  // резистор
  const rx = 14 * T, ry = 8 * T;
  cx.strokeStyle = A.amber; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(rx + 2, ry + 6);
  for (let k = 0; k < 5; k++) cx.lineTo(rx + 4 + k * 2, ry + (k % 2 ? 8 : 4)); cx.lineTo(rx + 14, ry + 6); cx.stroke();
  G.txt(RV[R.ri], rx + 7, ry + 9, A.paper);
  // мотор
  const mx = T + 8, my = 4 * T + 8, a = R.flow > 0 && !G.RM ? G.time * R.flow * 6 : 0;
  motor(mx, my, a, R.flow > 0, false);
}
function sparkDraw(R) {
  if (R.spark <= 0) return;
  for (let k = 0; k < 14; k++) { const a = Math.random() * 6.28, r = Math.random() * 14; box(Math.round(14 * T + 8 + Math.cos(a) * r), Math.round(8 * T + 8 + Math.sin(a) * r), 1, 1, Math.random() > .5 ? '#fff3a0' : '#ffb347'); }
}
const circuitLights = R => {
  const L = [];
  if (R.flow > 0) L.push([6.5 * T, 6.5 * T, 70, `rgba(231,179,108,${Math.min(.3, R.flow * .15)})`]);
  if (R.spark > 0) L.push([14.5 * T, 8.5 * T, 50, `rgba(255,220,120,${R.spark * .6})`]);
  return L;
};

/* =========================================================
   Комната 1. Рычаг
   ========================================================= */
const BM = 8, BL = 2, NEED = BM * BL, MAXM = 20;
const slotPos = d => ({ x: C(10 - d), y: 8 * T + 12 });
const moment = R => R.w.reduce((s, w) => s + (w.slot ? w.m * w.slot : 0), 0);
const LPX = 10 * T + 8, LBY = 8 * T + 5, tiltY = (R, x) => (LPX - x) * R.ang * .075;   // бревно наклоняется: гири вниз, мост вверх
const R1 = {
  decorate: G.chambers.decorate,
  law: 'lever', title: 'Комната 3. Мост над пропастью', music: 'mech', formula: 'F1·L1 = F2·L2',
  life: 'Рычаг — это качели, ножницы, гаечный ключ, тачка и кусачки: длинное плечо позволяет малой силой поднять большой груз.',
  simple: 'В игре мы умножаем массу на плечо (кг · м): сила тяжести g одинакова с обеих сторон и сокращается. Вес самой доски не учитывается.',
  guess: { q: 'Одну и ту же гирю можно поставить у опоры или на дальний конец бревна. Где она сильнее поднимет мост?', opts: ['у самой опоры', 'на дальнем конце', 'без разницы'], r: 1, why: 'Чем дальше груз от опоры, тем сильнее он поворачивает рычаг: важно не только «сколько кг», но и «на каком плече».' },
  props: [['shelf', 7, 0], ['window', 13, 0], ['shelf', 19, 0], ['web', 1, 1], ['barrel', 2, 1], ['crate', 3, 1], ['crate', 20, 1], ['barrel', 21, 1], ['plank', 6, 4], ['plank', 17, 4], ['rope', 15, 5], ['crack', 8, 6], ['crate', 22, 7], ['crate', 22, 8], ['barrel', 1, 9], ['crack', 18, 10], ['books', 5, 11], ['candle', 17, 11], ['chest', 12, 12]],
  scroll: [1, 4, '«Дайте мне точку опоры, и я переверну Землю», — говорил Архимед больше 2000 лет назад. Ножницы, плоскогубцы, весло и даже твоя рука в локте — тоже рычаги.'],
  map: [TOP, F, "#pppppppppbbppppppppppp#", "#pppppppppbbppppppppppp#", F, PIL, F, F, "#.....LLLLPAA..........#", F, PIL, F, F, BOT],
  start: [3, 12],
  intro: [[SP, 'Первое испытание! Мост рухнул в пропасть. Его тянет верёвка через блоки, а верёвку — короткое плечо рычага. Найди гири и положи их на бревно.']],
  init: () => ({ w: [{ m: 1, x: C(2), y: 6 * T + 13, slot: 0 }, { m: 2, x: C(21), y: 12 * T + 13, slot: 0 }, { m: 3, x: C(21), y: 4 * T + 13, slot: 0 }], got: [0, 0, 0], carry: -1, lift: 0, ang: -1, stuck: 0, hint: 0, lastM: 0, up: false }),
  // сценка: мост стоит, верёвка дёргается — и он рушится в пропасть; луч света переходит на рычаг
  scene: () => [
    { d: .9, act: R => { R.lock = true; R.lift = 1; R.ang = 1; }, focus: [11 * T, 3 * T, 60] },
    { d: .45, act: () => { G.sfx.snap(); G.shake(1, .2); } },
    { d: 1, act: () => { G.sfx.crash(); G.shake(4, .5); }, upd: (R, k) => { R.lift = 1 - k; R.ang = 1 - 2 * k; } },
    { d: .8, focus: [9 * T, 8 * T + 8, 80] },
    { say: 'Ну вот, мост рухнул. Не смотри на меня так, я просто книга. Зато рычаг цел, а гири валяются где-то рядом.' },
    { say: 'Собери гири и положи на бревно. Смотри, как оно наклоняется от каждой гири. Цифры на бревне — метры от опоры.', act: R => { R.lock = false; }, focus: [11 * T, 7 * T, 170] }
  ],
  goal(R) { const n = R.got.filter(Boolean).length; return n < 3 ? `Подними мост рычагом. Гирь найдено: ${n} из 3.` : 'Положи гири на бревно так, чтобы рычаг поднял мост. Мост висит в 2 м от опоры, цифры на бревне — метры от опоры.'; },
  invText: R => R.carry >= 0 ? `В руках: гиря ${R.w[R.carry].m} кг` : '',
  passable: R => R.lift > .95 && moment(R) >= NEED,
  solidAt: (R, tx, ty) => ty === 4 && (tx === 9 || tx === 13),
  targets(R) {
    if (R.solved) return [];
    const L = [];
    if (R.carry < 0) R.w.forEach((w, i) => L.push({ x: w.x, y: w.y - 6, r: 15, label: `взять гирю ${w.m} кг`, act() {
      w.slot = 0; R.carry = i; G.sfx.pick();
      if (!R.got[i]) { R.got[i] = 1; const n = R.got.filter(Boolean).length; G.toast(n < 3 ? `Гиря ${w.m} кг · найдено ${n} из 3` : 'Все гири найдены! Неси их к рычагу'); }
    } }));
    else {
      for (let d = 1; d <= 4; d++) {
        if (R.w.some(w => w.slot === d)) continue;
        const p = slotPos(d);
        L.push({ x: p.x, y: p.y - 6, r: 13, key: 'F', label: `положить гирю на отметку ${d} м`, act() { const w = R.w[R.carry]; w.slot = d; w.x = p.x; w.y = p.y; R.carry = -1; G.sfx.place(w.m); } });
      }
      const X = G.P.x, Y = G.P.y - 4;
      const near = L.some(t => Math.hypot(t.x - X, t.y - Y) < t.r);
      const c = G.tile(Math.floor(G.P.x / T), Math.floor(G.P.y / T));
      if (!near && !'LPAbp'.includes(c)) L.push({ x: X, y: Y, r: 2, key: 'F', noPrompt: true, fallback: true, label: 'положить гирю на пол', act() { const w = R.w[R.carry]; w.x = G.P.x; w.y = G.P.y + 1; w.slot = 0; R.carry = -1; G.sfx.place(w.m); } });
    }
    return L;
  },
  update(R, dt) {
    const M = moment(R), up = M >= NEED;
    // каждая гиря сразу двигает рычаг: бревно скрипит и наклоняется, мост чуть приподнимается
    if (M !== R.lastM) { if (!R.lock) { G.sfx.creak(); G.shake(M > R.lastM ? 1 : .5, .12); } R.lastM = M; }
    if (up && !R.up) G.sfx.rise();
    R.up = up;
    // все гири на бревне, а момента не хватает — мост перевешивает и проваливается вниз
    const sink = !up && R.carry < 0 && R.w.every(w => w.slot);
    if (sink && !R.sink && !R.lock) { R.sink = true; R.sinks = (R.sinks || 0) + 1; G.sfx.crash(); G.shake(3, .4); G.toast(SP + ': мост перевесил и провалился! Гирям не хватает «вес × плечо». Переставь их подальше от опоры.', 6); }
    if (!sink) R.sink = false;
    if (!R.lock) {
      R.ang += ((up ? 1 : sink ? -1 : -1 + 1.1 * M / NEED) - R.ang) * Math.min(1, dt * 4);
      R.lift += ((up ? 1 : sink ? -1 : .5 * M / NEED) - R.lift) * Math.min(1, dt * (sink ? 2.5 : 1.6));
    }
    if (up && R.lift > .95 && !R.solved) G.solve();
    if (!R.solved && R.w.every(w => w.slot) && !up) {
      R.stuck += dt;
      if (R.stuck > 8 && R.hint < 1) { R.hint = 1; G.toast(SP + ': может, попробуешь положить тяжёлую гирю чуть дальше от опоры?', 6); }
      if (R.stuck > 20 && R.hint < 2) { R.hint = 2; G.toast(SP + ': подсказка века — каждый метр от опоры умножает вес гири.', 6); }
    } else R.stuck = 0;
  },
  drawUnder(R) {
    // мост
    // мост: поднимается из пропасти (lift до 1) или проваливается в глубину (lift до −1: уменьшается и темнеет)
    const sk = Math.max(0, -R.lift), bdy = R.lift >= 0 ? Math.round((1 - R.lift) * 5) : 5;
    cx.save(); cx.globalAlpha = R.lift >= 0 ? .18 + .82 * R.lift : .55;
    cx.beginPath(); cx.rect(10 * T, 2 * T, 2 * T, 2 * T); cx.clip();
    if (sk) { const sc = 1 - sk * .55; cx.translate(11 * T, 3 * T); cx.scale(sc, sc); cx.translate(-11 * T, -3 * T); }
    const bridgeX = 10 * T, bridgeY = 2 * T + bdy;
    box(bridgeX, bridgeY, 2 * T, 2 * T, '#473428');
    for (let k = 0; k < 8; k++) {
      const y = bridgeY + k * 4;
      box(bridgeX + 1, y, 30, 3, k % 3 === 0 ? '#94714e' : A.wood);
      box(bridgeX + 1, y, 30, 1, '#b18c61');
      box(bridgeX + 6 + (k % 3) * 5, y + 2, 6, 1, '#725338');
      for (const x of [bridgeX + 3, bridgeX + 28]) box(x, y + 1, 1, 1, '#635247');
    }
    for (const x of [bridgeX, bridgeX + 30]) {
      box(x, bridgeY, 2, 32, '#594331'); box(x, bridgeY, 1, 32, '#806142');
    }
    if (sk) { cx.globalAlpha = 1; box(10 * T, 2 * T, 2 * T, 2 * T, `rgba(24,20,17,${(sk * .6).toFixed(3)})`); }
    cx.restore();
    if (R.sink && !G.RM && Math.random() < .3) G.burst(10 * T + Math.random() * 2 * T, 2 * T + 2, 1, [A.stone, '#655747'], 10, 40);
    // бревно рычага, наклонённое по моменту сил
    const by = LBY, px = LPX;
    cx.save(); cx.translate(px, by + 3); cx.rotate(Math.atan(-R.ang * .075));
    box(-4.5 * T, -4, 7 * T, 8, '#3e2e23');
    box(-4.5 * T + 1, -3, 7 * T - 2, 5, '#98704b'); box(-4.5 * T + 1, -3, 7 * T - 2, 1, '#bd9466');
    for (let x = -4.5 * T + 5; x < 2.5 * T; x += 7) box(x, 0, 4, 1, '#78583d');
    for (const x of [-4.5 * T + 1, -1, 2.5 * T - 4]) {
      box(x, -3, 3, 6, '#655344'); box(x, -3, 3, 1, '#b49a75'); box(x + 1, -1, 1, 1, '#c4a981');
    }
    cx.restore();
    G.academyShadow(cx, px, by + 11, 14, 4);
    cx.fillStyle = '#312a23'; cx.beginPath(); cx.moveTo(px, by - 3); cx.lineTo(px - 7, by + 11); cx.lineTo(px + 7, by + 11); cx.closePath(); cx.fill();
    cx.fillStyle = '#a08664'; cx.beginPath(); cx.moveTo(px, by - 1); cx.lineTo(px - 5, by + 10); cx.lineTo(px + 5, by + 10); cx.closePath(); cx.fill();
    box(px - 4, by + 9, 8, 1, '#625344');
    box(px - 1, by + 3, 3, 3, '#5a4938'); box(px, by + 3, 1, 1, '#d4b484');
    // подъёмник: рама с блоками у края пропасти, верёвка идёт к короткому плечу рычага
    const L = R.lift, rope = L > .5 ? '#e8d9a8' : '#9c8a5c', gy = 4 * T + 2, ex = 13 * T + 6, py = by + 3;
    const line = (xa, ya, xb, yb, sag) => { const n = Math.max(Math.abs(xb - xa), Math.abs(yb - ya)); for (let k = 0; k <= n; k++) { const t = k / n; box(Math.round(xa + (xb - xa) * t + (sag || 0) * Math.sin(t * Math.PI)), Math.round(ya + (yb - ya) * t), 1, 1, rope); } };
    const slack = (1 - L) * 3;
    line(10 * T + 2, 4 * T - 1, 10 * T + 2, gy); line(12 * T - 2, 4 * T - 1, 12 * T - 2, gy);  // к углам моста
    box(9 * T + 4, gy - 1, ex - 9 * T - 2, 4, '#3a2414'); box(9 * T + 5, gy, ex - 9 * T - 4, 2, '#8a5a2e');   // перекладина
    box(9 * T + 3, gy - 4, 6, 10, A.shadow); box(9 * T + 4, gy - 3, 4, 8, '#6e4a25');                     // левая стойка
    box(ex - 3, gy - 4, 6, 10, A.shadow); box(ex - 2, gy - 3, 4, 8, '#6e4a25');                           // правая стойка
    for (const wx of [10 * T + 2, 12 * T - 2, ex]) {
      metal(wx - 3, gy - 2, 7, 7, '#8a6848', '#b79c75');
      box(wx, gy + 1, 1, 1, '#3b2d24');
    }  // блоки
    line(10 * T + 2, gy + 1, ex, gy + 1);                                                                  // верёвка по перекладине
    line(ex, gy + 3, ex, py - 2, slack);                                                                   // вниз к блоку на полу
    metal(ex - 3, py - 3, 7, 7, '#897054', '#c2a77c'); box(ex, py, 1, 1, '#463729');  // блок на полу
    line(ex - 3, py, C(12), Math.round(py + tiltY(R, C(12))));                                             // к концу рычага
    for (let d = 1; d <= 4; d++) { const x = C(10 - d); box(x, by + 8, 1, 3, A.paper); G.txt(d, x - 1, by + 13, A.paper); }
    G.chambers.gears(R);
    // плечо моста: 2 м от опоры до цепи
    const dy = by + 15; box(px, dy, C(12) - px + 1, 1, A.amber); box(px, dy - 2, 1, 5, A.amber); box(C(12), dy - 2, 1, 5, A.amber); box(C(12), by + 8, 1, 5, A.amber);
    box(C(11) - 3, dy - 3, 7, 7, A.shadow); G.txt(2, C(11) - 1, dy - 2, A.amber);
  },
  tags: R => R.solved ? [] : [{ x: C(11) + 4, y: 9 * T + 9, text: 'плечо моста 2 м', below: true }, { x: C(7), y: 9 * T + 9, text: 'метры от опоры', below: true }],
  objects: R => R.w.filter((w, i) => i !== R.carry).map(w => [w.y, () => G.drawWeight(w.x, w.slot ? w.y + tiltY(R, w.x) : w.y, w.m)]),
  carryDraw: (R, x, y) => { if (R.carry >= 0) G.drawWeight(x, y - 1, R.w[R.carry].m); },
  lights: R => R.lift > .02 ? [[11 * T, 3 * T, 44, `rgba(231,179,108,${.22 * R.lift})`]] : [],
  controls: () => `<canvas id="fig" aria-label="Рисунок рычага"></canvas><div class="bars"><div><span>Мост поворачивает</span><i><b id="b1"></b></i></div><div><span>Гири поворачивают</span><i><b id="b2"></b></i></div></div>`,
  panelDraw(R) {
    const fg = G.$('fig'); if (!fg) return;
    const W = fg.clientWidth || 300, H = 170, r = devicePixelRatio || 1;
    if (fg.width !== Math.round(W * r)) { fg.width = Math.round(W * r); fg.height = Math.round(H * r); }
    const f = fg.getContext('2d'); f.setTransform(r, 0, 0, r, 0, 0); f.clearRect(0, 0, W, H);
    const u = Math.min((W - 20) / 7.4, 38), pv = { x: 10 + 2.6 * u, y: 74 }, a = R.ang * .15, ink = '#f0e5cf';
    const rp = (d, h) => ({ x: pv.x + Math.cos(a) * d * u - Math.sin(a) * (h || 0), y: pv.y + Math.sin(a) * d * u + Math.cos(a) * (h || 0) });
    const L = rp(-2), bw = Math.min(60, 1.6 * u), by = L.y + 46;
    f.strokeStyle = '#bda07d'; f.setLineDash([3, 3]); f.lineWidth = 1.5; f.beginPath(); f.moveTo(L.x, L.y); f.lineTo(L.x, by); f.stroke(); f.setLineDash([]);
    f.fillStyle = '#d9b98c'; f.strokeStyle = ink; f.fillRect(L.x - bw / 2, by, bw, 9); f.strokeRect(L.x - bw / 2, by, bw, 9);
    f.fillStyle = 'rgba(0,0,0,.55)'; f.fillRect(0, 132, pv.x - .4 * u, H - 132);
    f.fillStyle = ink; f.font = '9px "Pixeloid Sans",sans-serif'; f.textAlign = 'center'; f.fillText('мост 8 кг', L.x, Math.min(by + 24, H - 4));
    f.fillStyle = '#cfd3dc'; f.beginPath(); f.moveTo(pv.x, pv.y + 3); f.lineTo(pv.x - 12, pv.y + 32); f.lineTo(pv.x + 12, pv.y + 32); f.closePath(); f.fill(); f.stroke();
    f.beginPath(); f.moveTo(pv.x - .4 * u, pv.y + 32); f.lineTo(W - 6, pv.y + 32); f.stroke();
    f.fillStyle = '#cbb391'; f.font = '9px "Pixeloid Sans",sans-serif'; f.fillText('опора', pv.x, pv.y + 47);
    const dl = rp(-2, 0), dy2 = pv.y - 30; f.strokeStyle = '#edbd79'; f.lineWidth = 1.5; f.beginPath(); f.moveTo(dl.x, dy2); f.lineTo(pv.x, dy2); f.moveTo(dl.x, dy2 - 4); f.lineTo(dl.x, dy2 + 4); f.moveTo(pv.x, dy2 - 4); f.lineTo(pv.x, dy2 + 4); f.stroke(); f.lineWidth = 1; f.strokeStyle = ink;
    f.fillStyle = '#edbd79'; f.font = '9px "Pixeloid Sans",sans-serif'; f.fillText('2 м', (dl.x + pv.x) / 2, dy2 - 5);
    const p = [rp(-2.3, -4), rp(4.4, -4), rp(4.4, 4), rp(-2.3, 4)];
    f.fillStyle = '#c89a62'; f.beginPath(); p.forEach((q, i) => i ? f.lineTo(q.x, q.y) : f.moveTo(q.x, q.y)); f.closePath(); f.fill(); f.stroke();
    f.fillStyle = ink; f.font = '9px "Pixeloid Sans",sans-serif';
    for (let d = 1; d <= 4; d++) { const t1 = rp(d, 4), t2 = rp(d, 9), lb = rp(d, 21); f.beginPath(); f.moveTo(t1.x, t1.y); f.lineTo(t2.x, t2.y); f.stroke(); f.fillText(d + ' м', lb.x, lb.y); }
    for (const w of R.w) { if (!w.slot) continue; const q = rp(w.slot, -4), h = 10 + w.m * 4, ww = Math.min(u * .8, 14 + w.m * 3); f.fillStyle = '#777b72'; f.fillRect(q.x - ww / 2, q.y - h, ww, h); f.strokeRect(q.x - ww / 2, q.y - h, ww, h); f.fillStyle = '#edbd79'; f.font = '9px "Pixeloid Sans",sans-serif'; f.fillText(w.m + ' кг', q.x, q.y - h - 4); }
    f.textAlign = 'left';
    const b1 = G.$('b1'), b2 = G.$('b2'); if (b1) { b1.style.width = (NEED / MAXM * 100) + '%'; b2.style.width = Math.min(100, moment(R) / MAXM * 100) + '%'; }
  },
  page(R) {
    const on = R.w.filter(w => w.slot).sort((a, b) => b.m - a.m), M = moment(R);
    return `<h3>Закон 3. Правило рычага</h3><p>Рычаг поворачивается туда, где <b>вес × плечо</b> больше. <b>Плечо</b> — это расстояние от опоры до груза.</p><div class="fml">F₁ · l₁ = F₂ · l₂</div><div class="mine"><b>Что сделал ты:</b><br>Мост: ${BM} кг × ${BL} м = ${NEED}<br>Гири: ${on.map(w => `${w.m} кг × ${w.slot} м`).join(' + ')} = ${M}${M > NEED ? `. Это больше ${NEED}, и рычаг перевесил в сторону гирь.` : `. Ровно ${NEED}: рычаг уравновесился.`}</div>`;
  }
};

/* =========================================================
   Комната 2. Трение
   ========================================================= */
const FB = 28.5;                                   // v² шара на старте (в клетках²/с²)
const fcost = (R, cell) => cell >= 3 && cell <= 19 && R.sand[cell] ? 6 : 1;   // песок μ=0,3, лёд μ=0,05 (g=10)
const R2 = {
  law: 'friction', title: 'Комната 1. Скользкий зал', formula: 'F = μ · N', noAuto: true,
  life: 'Зимой дороги посыпают песком, чтобы машины и люди не скользили. А шины и подошвы делают с рисунком: он увеличивает трение.',
  simple: 'В игре шар скользит и тормозит только трением. Настоящий шар чаще катится, а трение качения намного меньше трения скольжения. Сопротивление воздуха тоже не учтено.',
  guess: { q: 'Шар толкнули по чистому льду, песка нет. Где он остановится?', opts: ['не доедет до плиты', 'на плите', 'улетит в пропасть'], r: 2, why: 'На льду трение очень маленькое, и шар почти не тормозит. Песок увеличивает трение.' },
  props: [['icicle', 2, 0], ['icicle', 7, 0], ['icicle', 13, 0], ['icicle', 19, 0], ['snow', 1, 1], ['crate', 21, 1], ['crate', 22, 1], ['snow', 10, 2], ['snow', 16, 4], ['snow', 22, 4], ['frost', 6, 4], ['barrel', 1, 5], ['frost', 5, 6], ['frost', 14, 6], ['frost', 9, 8], ['frost', 17, 8], ['snow', 8, 11], ['snowman', 7, 12], ['sled', 22, 12]],
  scroll: [22, 11, 'Зимой дороги посыпают песком — ровно как ты сейчас. На мокрой или скользкой дороге тормозной путь машины заметно длиннее, чем на сухой: трения меньше. Насколько длиннее — зависит от скорости, шин и покрытия.'],
  map: [TOP, F, F, PIL, F, F, F, "#.Siiiiiiiiiiiiiiiiipp.#", F, F, PIL, F, F, BOT],
  start: [11, 12],
  intro: [[SP, 'Пускатель толкает шар по ледяной дорожке. Дверь откроется, если шар остановится на плите.'], [SP, 'По залу разбросаны мешки с песком. Насыпь их на лёд и запускай шар кнопкой R — сколько угодно раз.']],
  init: () => ({ items: [item('sand', 5, 2), item('sand', 18, 2), item('sand', 2, 11), item('sand', 12, 12), item('sand', 21, 9)], inv: { sand: 0 }, sand: new Array(24).fill(0), ball: { x: 3, z: 1 } }),
  // сценка: пускатель стреляет шаром по чистому льду — шар пролетает плиту и падает в пропасть
  scene: () => [
    { d: .8, focus: [2.5 * T, 7.5 * T, 50] },
    { say: 'Ледяной зал. Дверь откроется, только если шар остановится вот на этой плите.', focus: [16 * T, 7.5 * T, 48] },
    { say: 'Пускатель толкает шар по чистому льду. Песка на льду нет.', focus: [2.5 * T, 7.5 * T, 50] },
    { post: true, d: 2.2, act: R => { R.ball = newBall(() => 1, FB); G.sfx.run(); }, upd: (R, k, dt) => { if (dt) updBall(R.ball, dt * 2.2); if (R.ball.phase === 'fall' && !R.drop) { R.drop = 1; G.sfx.crash(); G.shake(2, .3); } }, focus: [13 * T, 7.5 * T, 130] },
    { post: true, say: 'Вот и проверили: лёд почти не тормозит, шар улетел в пропасть. Нужно больше трения.', act: R => { R.ball = { x: 3, z: 1 }; }, focus: [16 * T, 7.5 * T, 48] },
    { post: true, say: 'По залу разбросаны мешки с песком. Собери их и насыпь песок на лёд, потом запусти шар.', focus: [5 * T + 8, 2 * T + 8, 60] }
  ],
  // подсказка у пускателя появляется, когда песок уже лежит на льду и шар не катится
  tags: R => R.solved || R.sim || !R.sand.some(Boolean) ? [] : [{ x: C(2), y: 7 * T - 6, text: matchMedia('(pointer:coarse)').matches ? 'кнопка «Запуск»' : 'R — запуск' }],
  goal: R => `Останови шар на плите. Мешков найдено: ${found(R, 'sand')} из 5.`,
  invText: R => `Песок в сумке: ${R.inv.sand || 0}`,
  targets(R) {
    if (R.solved) return [];
    const L = itemTargets(R), tx = Math.floor(G.P.x / T), ty = Math.floor(G.P.y / T);
    // своя клетка и две соседние: кнопка E берёт ближайшую, а щелчок мышью — ту, по которой нажали
    if (ty >= 6 && ty <= 8) for (const c of [tx, tx - 1, tx + 1]) {
      if (c < 3 || c > 19) continue;
      if (R.sand[c]) L.push({ x: C(c), y: 7 * T + 8, r: 30, tapR: 8, label: 'забрать песок с клетки', act() { R.sand[c] = 0; R.inv.sand++; G.sfx.pour(); } });
      else if (R.inv.sand > 0) L.push({ x: C(c), y: 7 * T + 8, r: 30, tapR: 8, key: 'F', label: 'насыпать песок на лёд', act() { R.sand[c] = 1; R.inv.sand--; G.sfx.pour(); } });
    }
    return L;
  },
  run(R) { R.ball = newBall(c => fcost(R, c), FB); return true; },
  simUpdate(R, dt) {
    if (!updBall(R.ball, dt)) return null;
    const s = R.ball.stop, out = s >= 20 ? 2 : s >= 15 && s < 17 ? 1 : 0;
    return { ok: out === 1, out, msg: ['Шар остановился, не доехав до плиты.', '', 'Шар улетел в пропасть.'][out] };
  },
  hint: R => R.fails >= 3 ? SP + ': ладно, по секрету — ровно 3 мешка перед плитой.' : R.fails >= 2 ? SP + ': в этом зале песок тормозит в 6 раз сильнее льда. Это я не придумал, это трение.' : '',
  reset(R) { R.ball = { x: 3, z: 1 }; },
  bakeArt: G.frozen.bake,
  drawLighting: G.frozen.light,
  drawUnder: G.frozen.track,
  objects: R => [...itemObjects(R), [7 * T + 14, () => G.drawBall(R.ball.x * T, 7 * T + 8, R.ball.z)]],
  page(R) {
    const n = R.sand.reduce((a, b) => a + b, 0), before = R.sand.slice(0, 15).reduce((a, b) => a + b, 0);
    return `<h3>Закон 1. Трение</h3><p>Сила трения тормозит тело. Она зависит от поверхности: у каждой свой <b>коэффициент трения μ</b>.</p><div class="fml">F = μ · N</div><p>В игре лёд: μ = 0,05, песок: μ = 0,3 — тормозит в 6 раз сильнее. Если тело скользит по ровному полу и μ не меняется, его тормозной путь <b class="m">s = v² / (2μg)</b>.</p><div class="mine"><b>Что сделал ты:</b> насыпал песок на ${n} ${n === 1 ? 'клетку' : n < 5 ? 'клетки' : 'клеток'}, из них ${before} до плиты. Шар остановился ровно на плите.</div>`;
  }
};

/* =========================================================
   Комната 2. Гравитация: вид сбоку, g меняется прямо в прыжке
   ========================================================= */
// Комната нарисована сбоку: 1 клетка = 1 метр, y растёт вниз. Герой сам ходит и прыгает (W / ↑ / пробел).
// Кристалл гравитации меняет g на лету: Z — слабее, X — сильнее. Ускорение интегрируется по шагам времени,
// поэтому смена g в полёте меняет траекторию только с этого момента, скорость сохраняется.
// Испытания: 1) пропасть — нужна слабая g; 2) пропасть под шипами — прыгнуть при земной g и ослабить её в полёте;
// 3) подъём на 6 м — самый высокий прыжок; 4) падающая плита — при слабой g она падает дольше.
const GPL = [['Луна', 1.6], ['Марс', 3.7], ['Земля', 9.8], ['как у Юпитера', 24.8]];   // Z / X переключают по кругу. У Юпитера нет твёрдой поверхности: это мысленный опыт
const GCOL = ['#c7cbb9', '#c49273', '#a5ae92', '#e1bc83'];
const SV = { walk: 3.5, jump: 5, hw: .3, hh: .8 };      // м/с, м/с, полуширина и рост героя в метрах
const GSOL = [[0, 0, 1, 14], [23, 0, 24, 14], [0, 0, 24, 1], [1, 12, 5, 14], [10.5, 12, 15.5, 14], [20.2, 12, 23, 14], [1, 6, 20.2, 7], [14.5, 7, 20.2, 9.2], [13.6, 1, 14.2, 4.6]];   // последнее — колонна: через плиту не перелететь
const GSPK = [14.5, 9.2, 20.2, 9.6];                   // острия шипов под сводом
const GSLAB = { x0: 9.3, x1: 10.5, top: 2, trig: 12.2 };   // падает 3 м: Земля 0,7 с, Марс 1,1 с, Луна 1,7 с; добежать — 0,9 с // плита-ловушка на верхнем ярусе
const GCP = [{ x: 2.6, y: 12 }, { x: 12.2, y: 12 }, { x: 21.8, y: 12 }, { x: 19.4, y: 6 }];
const GDOOR = { x0: 1, x1: 2.4, y0: 3.3, y1: 6 };
const GMAP = ['#'.repeat(24), ...Array.from({ length: 12 }, () => '#' + '.'.repeat(22) + '#'), '#'.repeat(24)];
const gNow = R => GPL[R.gi][1];
const gName = R => GPL[R.gi][0];
const overlap = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const heroBox = h => [h.x - SV.hw, h.y - SV.hh, h.x + SV.hw, h.y];
const slabBox = R => [GSLAB.x0, R.slab.y, GSLAB.x1, R.slab.y + 1];
function gSolids(R) { const s = GSOL.slice(); if (R.slab.st === 'down' || R.slab.st === 'rise') s.push(slabBox(R)); return s; }
function gSay(R, key, text) { if (R.said[key]) return; R.said[key] = 1; G.toast(SP + ': ' + text, 7); }
function gDie(R, why) {
  const h = R.h; R.deaths++; R.allFails = (R.allFails || 0) + 1; R.stDeaths[R.stage] = (R.stDeaths[R.stage] || 0) + 1;
  G.burst(h.x * T, (h.y - .4) * T, 14, why === 'spikes' ? ['#ffffff', '#c7ccd8', '#ff6b5b'] : ['#e0c8ff', '#b07cff'], 50, 0);
  G.sfx.fail(); G.shake(2, .25);
  if (h.trail.length > 2) R.lastTrail = h.trail;
  const n = R.stDeaths[R.stage], tips = {
    pit1: [R.crystal ? 'Пропасть 5,5 м. С земной тяжестью ты прыгаешь на 4. Я посчитал. Не благодари.' : 'Без кристалла тут не перепрыгнуть. Он лежит у тебя под ногами… почти.', 'Слабее тяжесть — дольше полёт, а значит дальше прыжок. Z уменьшает g.', 'Попробуй Марс или Луну и прыгай с самого края.'],
    spikes: ['Интересный подход. Шипы не согласны.', 'При слабой g прыжок выше. Прыгни при земной g, а наверху ослабь её.', 'Земля при толчке → на вершине прыжка жми Z. Скорость вперёд сохранится.'],
    pit2: ['С земной g прыжок короткий. Ослабь g в полёте, когда начнёшь падать.', 'На вершине прыжка жми Z: падать станешь медленнее и улетишь дальше.', 'Толчок при Земле, на вершине — Марс или Луна.'],
    slab: ['Плита падает с ускорением g. Чем слабее тяжесть, тем дольше она летит.', 'Включи Марс или Луну и сразу беги влево.', 'При Луне плита падает почти 2 секунды. Успеешь.']
  }[why === 'pit' ? (R.stage <= 1 ? 'pit1' : 'pit2') : why];
  if (tips) G.toast(SP + ': ' + tips[Math.min(n, tips.length) - 1], 7);
  const cp = GCP[R.cp]; Object.assign(h, { x: cp.x, y: cp.y, vx: 0, vy: 0, on: true, trail: [], air: 0 });
  if (R.slab.st !== 'up') R.slab = { y: GSLAB.top, vy: 0, st: 'up', t: 0 };
  R.flash = .35;
}
function gStep(R, dt) {
  const h = R.h, g = gNow(R), k = G.keys, s = G.stick;
  let ix = k.r - k.l; if (s.on && Math.abs(s.x) > .2) ix = Math.sign(s.x);
  const want = (k.u || (s.on && s.y < -.55) || G.jumpReq) ? 1 : 0;
  if (want && !R.jumpHeld && h.on) { R.everJump = true; h.vy = -SV.jump; h.on = false; h.trail = [[h.x, h.y, R.gi]]; h.t0 = { g, x: h.x }; G.sfx.jump(); }
  R.jumpHeld = want; G.jumpReq = false;
  const acc = h.on ? 30 : 9, tv = ix * SV.walk;
  h.vx += Math.max(-acc * dt, Math.min(acc * dt, tv - h.vx));
  h.vy += g * dt;
  const sol = gSolids(R);
  h.x += h.vx * dt;
  for (const b of sol) if (overlap(heroBox(h), b)) { h.x = h.vx > 0 ? b[0] - SV.hw - 1e-4 : b[2] + SV.hw + 1e-4; h.vx = 0; }
  const wasOn = h.on; h.on = false; h.y += h.vy * dt;
  for (const b of sol) if (overlap(heroBox(h), b)) {
    if (h.vy > 0) { h.y = b[1] - 1e-4; if (!wasOn && h.vy > 2) { G.sfx.land(h.vy); G.burst(h.x * T, h.y * T, 5, ['#f7c88a', '#96b6eb'], Math.min(45, 10 + h.vy * 3), 40, 8); } h.vy = 0; h.on = true; }
    else if (h.vy < 0) { h.y = b[3] + SV.hh + 1e-4; h.vy = 0; G.sfx.step(); }
  }
  if (!h.on) { h.air += dt; if (h.trail.length < 900 && (h.trail.length === 0 || Math.hypot(h.trail[h.trail.length - 1][0] - h.x, h.trail[h.trail.length - 1][1] - h.y) > .18)) h.trail.push([h.x, h.y, R.gi]); }
  else if (!wasOn) {
    if (h.trail.length > 2) R.lastTrail = h.trail.concat([[h.x, h.y, R.gi]]); h.trail = []; h.air = 0;
    if (R.stage === 3 && Math.abs(h.y - 12) < .05 && h.x > 20.2) { R.climb = (R.climb || 0) + 1; if (R.climb === 2) gSay(R, 'cl2', 'Высоко? Высота прыжка h = v² / 2g. Чем меньше g, тем выше.'); if (R.climb === 4) gSay(R, 'cl4', 'Луна — самая слабая тяжесть. Z до упора и прыгай, а в полёте рули влево.'); }
  }
  return { ix };
}
function gUpdateSlab(R, dt) {
  const sl = R.slab, h = R.h, g = gNow(R);
  // наступил на трещину — плита срывается (и снова срывается, если стоять под ней, пока она поднимается)
  if ((sl.st === 'up' || sl.st === 'rise') && R.stage >= 4 && h.on && Math.abs(h.y - 6) < .05 && h.x < GSLAB.trig && h.x > GSLAB.x0 - SV.hw) { sl.st = 'fall'; sl.vy = 0; G.sfx.creak(); G.shake(1, .2); G.burst((GSLAB.x0 + .75) * T, 2 * T, 8, ['#857a9a', '#5d5470'], 20, 60, 10); }
  if (sl.st === 'fall') {
    sl.vy += g * dt; sl.y += sl.vy * dt;
    if (overlap(heroBox(h), slabBox(R))) return gDie(R, 'slab');
    if (sl.y + 1 >= 6) { sl.y = 5; sl.st = 'down'; sl.t = 0; G.sfx.crash(); G.shake(2, .25); G.burst((GSLAB.x0 + .75) * T, 6 * T, 14, ['#857a9a', '#c9b48a'], 50, 60, 12); }
  } else if (sl.st === 'down') { sl.t += dt; if (sl.t > 1.1) sl.st = 'rise'; }
  else if (sl.st === 'rise') { sl.y -= 1.6 * dt; if (sl.y <= GSLAB.top) { sl.y = GSLAB.top; sl.st = 'up'; } }
}
function gPebbles(R, dt) {
  const g = gNow(R);
  R.pebT -= dt;
  if (R.pebT <= 0) {
    R.pebT = .22; const x = 1.5 + Math.random() * 21, shaft = x > 20.2, up = !shaft && Math.random() < .45;
    const floor = up ? 6 : x < 5 || (x > 10.5 && x < 15.5) || shaft ? 12 : 14.5, y = up || shaft ? 1.05 : x > 14.5 ? 9.6 : 7.05;
    R.peb.push({ x, y, vy: 0, floor });
  }
  for (const p of R.peb) {
    p.vy += g * dt; p.y += p.vy * dt;
    if (p.y >= p.floor) {
      p.dead = 1;
      if (G.playing && !G.ui && !G.book.isOpen()) {
        const distance = Math.hypot(p.x - R.h.x, p.floor - R.h.y);
        if (distance < 2) G.sfx.pebble(1 - distance / 2);
      }
      if (p.floor < 14 && Math.random() < .4) G.burst(p.x * T, p.floor * T, 2, ['#8a7a9c'], 10, 20, 4);
    }
  }
  R.peb = R.peb.filter(p => !p.dead);
}
const gravityTorches = [[3, 9.6], [13, 3], [22, 3.5], [8, 3.4]];
function gravBackdrop(ctx) {
  const p = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
  G.chambers.observatory(ctx);
  for (const [tx,ty] of gravityTorches) {
    const x = tx*T+8, y = Math.round(ty*T);
    p(x-1,16,2,y-18,'#564257');
    p(x-5,y-7,11,14,'#422839');
    p(x-3,y-5,7,10,'#da7531');
    for (const dy of [-7,5]) p(x-6,y+dy,13,2,'#e8a452');
    G.academyGlow(ctx,x,y,28,.52);
  }
  const stone = (a, b, c, d) => {
    const x = Math.round(a * T), y = Math.round(b * T), w = Math.round(c * T) - x, h = Math.round(d * T) - y;
    p(x, y, w, h, '#545172');
    p(x, y + h - 3, w, 3, '#242442');
    for (let yy = 4; yy < h - 3; yy += 8) {
      p(x, y + yy, w, 1, '#363556');
      for (let xx = yy % 16; xx < w - 1; xx += 16) {
        p(x + xx, y + yy, 1, Math.min(8, h - 3 - yy), '#363551');
        p(x + xx + 1, y + yy + 1, Math.min(8, w - xx - 1), 1, '#77708a');
      }
    }
    p(x, y, w, 1, '#ffdb95'); p(x, y + 1, w, 2, '#b98560');
    p(x, y + 3, w, 1, '#75505a'); p(x, y + h - 1, w, 1, '#211e1b');
    for (let xx = 9; xx < w; xx += 23) p(x + xx, y, 1, 3, '#6d5c49');
  };
  for (const slab of GSOL.slice(3, 7)) stone(...slab);
  stone(...GSOL[8]);
  p(0, 0, 24 * T, 3, '#636894'); p(0, T - 3, 24 * T, 3, '#201d19');
  for (const x of [0, 23 * T]) { p(x, T, T, 13 * T, 'rgba(31,27,23,.24)'); p(x ? x : x + T - 1, T, 1, 13 * T, '#83725b'); }
  const [sx0, sy0, sx1] = GSPK;
  stone(sx0, 7, sx1, sy0);
  p(sx0 * T, sy0 * T - 3, (sx1 - sx0) * T, 3, '#2e2925');
  for (let x = sx0 * T + 1; x < sx1 * T - 4; x += 6) {
    p(x, sy0 * T, 5, 2, '#666a66'); p(x + 1, sy0 * T + 2, 3, 2, '#9c9c8e');
    p(x + 2, sy0 * T, 1, 6, '#f1fcff');
  }
}
function gravDraw(R) {
  G.chambers.gravity(R, gNow(R));
  // ворота-выход в левой стене верхнего яруса
  const d = GDOOR, op = R.solved; box(d.x0 * T - 2, d.y0 * T - 3, (d.x1 - d.x0) * T + 4, (d.y1 - d.y0) * T + 3, '#27231f');
  box(d.x0 * T, d.y0 * T, (d.x1 - d.x0) * T, (d.y1 - d.y0) * T, op ? '#584435' : '#624832');
  if (!op) {
    for (let x = d.x0 * T + 3; x < d.x1 * T; x += 5) {
      box(x, d.y0 * T, 1, (d.y1 - d.y0) * T, '#3f2e24');
      box(x + 1, d.y0 * T + 3, 1, (d.y1 - d.y0) * T - 5, '#8a6848');
    }
    for (const dy of [7, 34]) box(d.x0 * T + 1, d.y0 * T + dy, (d.x1 - d.x0) * T - 2, 2, '#77746a');
  }
  else { cx.globalAlpha = G.RM ? .45 : .44 + .09 * Math.sin(G.time * 4); box(d.x0 * T + 2, d.y0 * T + 2, (d.x1 - d.x0) * T - 4, (d.y1 - d.y0) * T - 2, A.amber); cx.globalAlpha = 1; }
  box(d.x0 * T - 2, d.y0 * T - 3, (d.x1 - d.x0) * T + 4, 2, op ? A.amber : A.stone);
  // плита-ловушка на цепях и треснувшая плитка-спуск
  const sl = R.slab, cxp = (GSLAB.x0 + GSLAB.x1) / 2 * T;
  for (const ox of [-6, 6]) for (let y = T; y < sl.y * T; y += 3) box(cxp + ox, y, 1, 2, '#80796e');
  box(GSLAB.x0 * T, sl.y * T, (GSLAB.x1 - GSLAB.x0) * T, T, '#27231f'); box(GSLAB.x0 * T + 1, sl.y * T + 1, (GSLAB.x1 - GSLAB.x0) * T - 2, T - 2, '#6b5b4b'); box(GSLAB.x0 * T + 1, sl.y * T + 1, (GSLAB.x1 - GSLAB.x0) * T - 2, 1, '#9a876c');
  if (sl.st === 'up' && R.stage >= 4) { box(GSLAB.x0 * T + 2, 6 * T - 1, (GSLAB.x1 - GSLAB.x0) * T - 4, 1, 'rgba(0,0,0,.45)'); const a = .4 + .4 * Math.sin(G.time * 6); cx.globalAlpha = a; box(GSLAB.trig * T - 6, 6 * T - 1, 12, 1, '#bb765e'); cx.globalAlpha = 1; }
  // факелы
  for (const [x, y] of gravityTorches) G.academyFlame(cx, x * T + 8, Math.round(y * T), G.time);
  // Pebbles retain their simulated positions and speeds.
  for (const p of R.peb) {
    const x = Math.round(p.x * T), y = Math.round(p.y * T), h = Math.min(4, 2 + Math.round(p.vy / 4));
    box(x, y, 2, h, '#7b6b57'); box(x, y, 1, 1, '#b9a58a'); box(x + 1, y + h - 1, 1, 1, '#352d25');
  }
  // след прошлого прыжка: цвет — какая была g в этот момент
  const tr = R.h.trail.length > 2 ? R.h.trail : R.lastTrail;
  if (tr) tr.forEach(([x, y, gi], i) => { if (i % 2 === 0) { cx.fillStyle = GCOL[gi]; cx.fillRect(Math.round(x * T), Math.round((y - .4) * T), 1, 1); } });
  // кольцо при смене g
  if (R.flash > 0) { cx.strokeStyle = GCOL[R.gi]; cx.globalAlpha = R.flash / .35; cx.beginPath(); cx.arc(R.h.x * T, (R.h.y - .4) * T, 4 + (1 - R.flash / .35) * 14, 0, 6.28); cx.stroke(); cx.globalAlpha = 1; }
}
const RG = {
  law: 'gravity', title: 'Комната 2. Бездна', formula: 'L = v² / g', side: true,
  tip: 'Пробел — прыжок. Z / X — сила тяжести по кругу, можно прямо в прыжке',
  zx: 'сила тяжести',
  guess: { q: 'На Луне сила тяжести в 6 раз слабее, чем на Земле. Ты толкаешься так же сильно, как дома. Каким будет прыжок?', opts: ['короче', 'таким же', 'дальше и выше'], r: 2, why: 'Тяжесть тянет вниз слабее, и прыжок длится дольше: ты улетаешь дальше и выше.' },
  scroll: [12, 11, 'Астронавты на Луне не ходили, а прыгали, как кенгуру: сила тяжести там в 6 раз меньше земной. А будь у Юпитера твёрдая поверхность, ты весил бы там в 2,5 раза больше, чем дома. Но её нет: Юпитер — газовый гигант.'],
  map: GMAP,
  start: [2, 11],
  intro: [[SP, 'Бездна. Пропасти, шипы и выход наверху. Подбери кристалл гравитации и меняй g клавишами Z и X.']],
  init: () => ({ items: [item('crystal', 3, 11)], inv: { crystal: 0 }, crystal: false, gi: 2, h: { x: 2.6, y: 12, vx: 0, vy: 0, on: true, trail: [], air: 0 }, stage: 1, cp: 0, deaths: 0, stDeaths: {}, said: {}, slab: { y: GSLAB.top, vy: 0, st: 'up', t: 0 }, peb: [], pebT: 0, flash: 0, lastTrail: null, used: {} }),
  scene: () => [
    { d: .7, focus: [8 * T, 11 * T, 70] },
    { say: 'Бездна. Тут всё видно сбоку. Пропасть, за ней пропасть под шипами, а выход — наверху слева.', focus: [13 * T, 10 * T, 150] },
    { say: 'Под ногами кристалл гравитации. С ним сила тяжести меняется прямо на ходу — даже в прыжке.', focus: [3.5 * T, 11 * T, 40] }
  ],
  goal: R => R.solved ? 'Ворота открыты — иди к ним наверху слева.' : !R.crystal ? 'Подбери кристалл гравитации у себя под ногами и перепрыгни пропасть. Прыжок — W / ↑ / пробел.'
    : R.stage === 1 ? 'Перепрыгни пропасть. Z — слабее g, X — сильнее. Смотри, как падают камешки.'
    : R.stage === 2 ? 'Перелети пропасть под шипами. g можно менять прямо в полёте!'
    : R.stage === 3 ? 'Поднимись на верхний ярус: до него 6 метров вверх.'
    : 'Добеги до ворот слева. Плита над проходом падает с ускорением g.',
  invText: R => R.crystal ? `Кристалл: g = ${fmt(gNow(R))} м/с² · ${gName(R)}` : '',
  tags: R => {
    if (R.solved) return [{ x: (GDOOR.x0 + GDOOR.x1) / 2 * T, y: GDOOR.y0 * T - 4, text: 'Выход' }];
    const t = [];
    if (R.stage === 1) t.push({ x: 7.75 * T, y: 9.5 * T, text: 'пропасть 5,5 м' });
    const touch = matchMedia('(pointer:coarse)').matches;
    if (!R.crystal) t.push({ x: R.h.x * T, y: (R.h.y - 2.2) * T, text: 'кристалл гравитации — подойди' });
    else if (!R.everJump) t.push({ x: R.h.x * T, y: (R.h.y - 2.2) * T, text: touch ? 'кнопка «Прыжок»' : 'Пробел — прыжок' });
    else if (R.gi === 2 && !R.everG) t.push({ x: R.h.x * T, y: (R.h.y - 2.2) * T, text: touch ? '− / + внизу — сила тяжести' : 'Z / X — сила тяжести' });
    if (R.stage === 2) t.push({ x: 18 * T, y: 11.2 * T, text: 'пропасть 4,7 м · шипы на высоте 2,4 м' });
    if (R.stage === 3) t.push({ x: 21.6 * T, y: 8.5 * T, text: '↑ 6 м' });
    if (R.stage === 4) t.push({ x: 9.75 * T, y: 4.6 * T, text: 'плита' });
    return t;
  },
  quick: R => [R.crystal ? { v: `g = ${fmt(gNow(R))} м/с² · ${gName(R)}`, sounds: true, step: d => { const before = R.gi; R.everG = true; R.gi = (R.gi + Math.sign(d) + GPL.length) % GPL.length; R.flash = .35; if (R.gi !== before) G.sfx.gravity(GPL[R.gi][1] > GPL[before][1]); if (!R.h.on) R.used.mid = (R.used.mid || 0) + 1; } } : { v: 'g = 9,8 · Земля (нужен кристалл)', step: null, why: 'Сначала подбери кристалл гравитации' }],
  liveQuick: true,
  controls(R) {
    return `<div class="grp"><p class="q">Кристалл гравитации</p><p class="note">${R.crystal ? `Сейчас g = ${fmt(gNow(R))} м/с² (${gName(R)}).` : 'Кристалл лежит у тебя под ногами.'} Меняй g клавишами Z и X — прямо на ходу и даже в прыжке.</p><p class="note">Луна 1,6 · Марс 3,7 · Земля 9,8 · Юпитер 24,8 м/с². Прыжок — W / ↑ / пробел. Цветной след показывает, какая g была в каждый момент прыжка.</p></div>`;
  },
  move(R, dt) {
    if (!G.playing || G.ui || G.fadeA > 0) return;
    if (R.inv.crystal && !R.crystal) { R.crystal = true; R.inv.crystal = 0; G.sfx.chime(); G.toast('Кристалл гравитации у тебя! Z — слабее тяжесть, X — сильнее. Можно менять даже в прыжке', 7); G.refresh(); }
    let ix = 0; const n = Math.ceil(dt / .008);
    for (let i = 0; i < n; i++) ix = gStep(R, dt / n).ix;
    const h = R.h;
    if (h.y > 14.8) return gDie(R, 'pit');
    if (overlap(heroBox(h), GSPK)) return gDie(R, 'spikes');
    gUpdateSlab(R, dt);
    // контрольные точки: стоишь на площадке — дальше начинаешь отсюда
    if (h.on) {
      const on = (x0, x1, y) => Math.abs(h.y - y) < .05 && h.x > x0 && h.x < x1;
      if (R.stage === 1 && on(10.5, 15.5, 12)) { R.stage = 2; R.cp = 1; R.used.s1 = gNow(R); G.sfx.chime(); gSay(R, 'b', 'Перелетел! А теперь пропасть под шипами. Подумай, чем опасна слабая тяжесть.'); }
      if (R.stage === 2 && on(20.2, 23, 12)) { R.stage = 3; R.cp = 2; R.used.s2 = [h.t0 ? h.t0.g : gNow(R), gNow(R)]; G.sfx.chime(); gSay(R, 'c', 'Отлично. Выход наверху, до верхнего яруса 6 метров. При какой g прыжок самый высокий?'); }
      if (R.stage === 3 && on(GSLAB.trig, 20.2, 6)) { R.stage = 4; R.cp = 3; R.used.s3 = h.t0 ? h.t0.g : gNow(R); G.sfx.chime(); gSay(R, 'd', 'Последнее. Над проходом висит плита — наступишь на трещину, и она рухнет.'); }
      if (R.stage === 4 && on(GDOOR.x0, 3.2, 6) && !R.solved) { R.used.s4 = gNow(R); G.solve(); }
      if (R.solved && G.playing && !G.fading && on(GDOOR.x0, GDOOR.x1 + .2, 6)) G.next();
    }
    if (R.stage === 1 && !R.crystal && h.x > 4.4) gSay(R, 'a', 'Без кристалла? Смело. Кристалл лежит прямо за тобой.');
    const P = G.P; P.x = h.x * T; P.y = h.y * T; P.z = 0; P.sc = 1;
    P.moving = h.on && Math.abs(h.vx) > .3; if (P.moving) { P.walk += dt; P.step -= dt; if (P.step <= 0) { P.step = .3; G.sfx.step(); } }
    if (ix) P.face = ix;
  },
  update(R, dt) { R.flash = Math.max(0, R.flash - dt); gPebbles(R, dt); },
  miss: R => Math.floor(R.deaths / 3),
  life: 'На Луне g в 6 раз меньше земного, поэтому астронавты «Аполлона» передвигались длинными медленными прыжками. А при тяжести, как у Юпитера (g = 24,8), тот же прыжок был бы в 2,5 раза короче, чем на Земле. Это мысленный опыт: твёрдой поверхности у Юпитера нет. Все тела — и герой, и камешки, и плита — падают с одним и тем же ускорением g.',
  simple: 'В игре нет сопротивления воздуха, а герой может чуть-чуть рулить в воздухе — в жизни без опоры направление не изменить. Шаг по земле не зависит от g. Формула L = v² / g верна только для прыжка под 45° при постоянной g, без воздуха и при старте и посадке на одной высоте. Уровень с g = 24,8 — мысленный опыт: у Юпитера нет твёрдой поверхности.',
  bakeArt: gravBackdrop,
  drawUnder: gravDraw,
  objects: () => [],
  lights: R => {
    const lights = gravityTorches.map(([tx, ty], i) => [
      tx * T + 8, ty * T, 64, .30 + (G.RM ? 0 : .023 * Math.sin(G.time * 7 + i))
    ]);
    if (R.crystal) lights.push([R.h.x * T, (R.h.y - .5) * T, 28, 'rgba(207,205,178,.13)']);
    return lights;
  },
  page(R) {
    const u = R.used, f = v => v == null ? '—' : fmt(v), s2 = u.s2 || [];
    return `<h3>Закон 2. Гравитация</h3><p>Все тела падают с одинаковым ускорением <b>g</b>, если не мешает воздух. На Земле g = 9,8 м/с², на Марсе — 3,7, на Луне — 1,6. Сила тяжести <b class="m">F = m · g</b>.</p><div class="fml">L = v² / g</div><p>Чем меньше g, тем дольше полёт, а значит прыжок выше и дальше. <b class="m">L = v² / g</b> — дальность прыжка со скоростью v под углом 45°. Она верна, только если g постоянна, воздуха нет, а старт и посадка на одной высоте. Если толкнуться прямо вверх со скоростью v, высота <b class="m">h = v² / (2g)</b>, а время полёта <b class="m">t = 2v / g</b>. Когда ты менял g в полёте, работало более общее правило: скорость сохраняется, а дальше тело разгоняется вниз уже с новым ускорением.</p><div class="mine"><b>Что сделал ты:</b><br>Пропасть 5,5 м перелетел при g = ${f(u.s1)} м/с².<br>Под шипами: толчок при g = ${f(s2[0])}, посадка при g = ${f(s2[1])}${s2[0] != null && s2[0] !== s2[1] ? ' — ты сменил g прямо в полёте' : ''}.<br>Наверх на 6 м запрыгнул при g = ${f(u.s3)}.<br>Под плитой пробежал при g = ${f(u.s4)}: при слабой тяжести она падала дольше.</div>`;
  }
};

/* =========================================================
   Комната 3. Магниты: перчатка-магнит в реальном времени
   ========================================================= */
// У героя магнитная перчатка: E — включить или выключить, Z / X — полюс S или N. Сила действует сразу.
// Железо (ключ, ящик) намагничивается и тянется к любому полюсу. Блок-магнит — два полюса рядом (N слева, S справа):
// одноимённые отталкиваются, разноимённые притягиваются, поэтому его можно и тянуть, и толкать.
// Сила ограничена и быстро слабеет с расстоянием, есть трение покоя и вязкость, ящики не проходят сквозь стены.
// Испытания: 1) ключ за решёткой; 2) железный ящик в обход колонны на плиту; 3) блок-магнит в угол, куда не встать.
const MRow = set => { const a = [...'#' + '.'.repeat(22) + '#']; for (const [i, c] of set) a[i] = c; return a.join(''); };
const MMAP = [TOP,
  MRow([[5, '#'], [6, '#'], [12, '#']]), MRow([[5, '#'], [6, '#'], [12, '#']]), MRow([[5, '#'], [6, '#'], [12, '#']]), MRow([[5, '#'], [6, '#'], [12, 'G']]),
  MRow([[12, '#']]), MRow([[12, '#']]), MRow([[12, '#']]), '######A#################',
  MRow([[3, 'J']]), MRow([[3, 'J']]), MRow([[1, 'J'], [2, 'J']]), F, BOT];
const MK = { iron: 10, key: 4, mag: 13 }, MM = { iron: 1, key: .3, mag: 1 }, MRANGE = 4.5, MF0 = .35, MVMAX = 3, MDAMP = 1.6;
const MP1 = { x: 9.5, y: 2.5 }, MP2 = { x: 22.5, y: 1.5 };
const magHand = () => ({ x: G.P.x / T, y: (G.P.y - 6) / T });
const objTile = (R, o, tx, ty) => G.tile(tx, ty) === 'J' ? o.kind !== 'key' : G.blocked(tx, ty);
function objHits(R, o, x, y) {
  const h = o.h;
  for (let ty = Math.floor(y - h); ty <= Math.floor(y + h - 1e-6); ty++) for (let tx = Math.floor(x - h); tx <= Math.floor(x + h - 1e-6); tx++) if (objTile(R, o, tx, ty)) return true;
  for (const q of R.objs) if (q !== o && !q.gone && q.kind !== 'key' && o.kind !== 'key' && Math.hypot(q.x - x, q.y - y) < .84) return true;
  return false;
}
// сила перчатки на предмет: сумма по полюсам, каждый — k / d², направление по линии от руки
function magForce(R, o) {
  if (!R.on) return [0, 0];
  const H = magHand(), g = R.pole === 'N' ? 1 : -1, poles = o.kind === 'mag' ? [[o.x - .35, o.y, 1], [o.x + .35, o.y, -1]] : [[o.x, o.y, -g]];
  let fx = 0, fy = 0;
  for (const [px, py, q] of poles) {
    const dx = px - H.x, dy = py - H.y, d = Math.max(.8, Math.hypot(dx, dy));
    if (d > MRANGE) continue;
    const f = MK[o.kind] * g * q / (d * d) * (1 - Math.pow(d / MRANGE, 4));
    fx += f * dx / d; fy += f * dy / d;
  }
  return [fx, fy];
}
function magStep(R, dt) {
  const H = magHand();
  for (const o of R.objs) {
    if (o.gone) continue;
    const [fx, fy] = magForce(R, o), F = Math.hypot(fx, fy); o.F = F; o.fx = fx; o.fy = fy;
    if (Math.hypot(o.vx, o.vy) < .05 && F < MF0) { o.vx = o.vy = 0; continue; }
    const m = MM[o.kind]; o.vx = (o.vx + fx / m * dt) * Math.exp(-MDAMP * dt); o.vy = (o.vy + fy / m * dt) * Math.exp(-MDAMP * dt);
    const sp = Math.hypot(o.vx, o.vy); if (sp > MVMAX) { o.vx *= MVMAX / sp; o.vy *= MVMAX / sp; }
    const nx = o.x + o.vx * dt; if (objHits(R, o, nx, o.y)) o.vx = 0; else o.x = nx;
    const ny = o.y + o.vy * dt; if (objHits(R, o, o.x, ny)) o.vy = 0; else o.y = ny;
    // в героя предмет не въезжает (кроме ключа — его герой ловит)
    const dx = o.x - H.x, dy = o.y - H.y, d = Math.hypot(dx, dy);
    if (o.kind === 'key') { if (d < .9) { o.gone = true; R.key = true; G.sfx.pick(); } continue; }
    if (d < .9 && d > 1e-3) { const px = H.x + dx / d * .9, py = H.y + dy / d * .9; if (!objHits(R, o, px, o.y)) o.x = px; if (!objHits(R, o, o.x, py)) o.y = py; const vn = (o.vx * dx + o.vy * dy) / d; if (vn < 0) { o.vx -= vn * dx / d; o.vy -= vn * dy / d; } }
  }
}
const onPlate = (o, p) => !o.gone && Math.abs(o.x - p.x) < .45 && Math.abs(o.y - p.y) < .45;
function magArrow(x0, y0, x1, y1, col, out) {
  const d = Math.hypot(x1 - x0, y1 - y0); if (d < 1) return;
  const ux = (x1 - x0) / d, uy = (y1 - y0) / d;
  const sign = out ? 1 : -1;
  for (let k = 0; k < 4; k++) for (const side of [-1,1]) {
    const along = d / 2 - sign * k;
    box(Math.round(x0 + ux * along - uy * k * side), Math.round(y0 + uy * along + ux * k * side), 1, 1, col);
  }
  for (let s = 10; s < d - 8; s += 6) { const ph = G.RM ? 0 : ((G.time * 18 * (out ? 1 : -1)) % 6 + 6) % 6, t = s + ph; if (t > d - 8) continue; box(Math.round(x0 + ux * t), Math.round(y0 + uy * t), 2, 1, col); }
}
const R3 = {
  decorate: G.chambers.decorate,
  law: 'magnet', title: 'Комната 4. Железный склад', music: 'mech', formula: 'N-S: тянутся',
  guess: { q: 'У ящика сбоку полюс N. К нему поднесли магнит тоже полюсом N. Что будет с ящиком?', opts: ['притянется', 'оттолкнётся', 'ничего'], r: 1, why: 'Одноимённые полюса отталкиваются, разноимённые притягиваются.' },
  props: [['poster', 7, 0], ['shelf', 13, 0], ['poster', 19, 0], ['barrel', 22, 12], ['crate', 21, 12], ['gears', 16, 12], ['scrap', 19, 9], ['barrel', 13, 7], ['chest', 22, 7], ['crack', 9, 6]],
  scroll: [1, 7, 'Земля — тоже огромный магнит. Стрелка компаса — маленький магнит: она поворачивается вдоль магнитного поля Земли и показывает на север.'],
  map: MMAP,
  start: [11, 12],
  padF: 'Заново', rLabel: 'заново', zx: 'сменить полюс',
  tip: 'E — включить перчатку, Z — сменить полюс, R — заново: предметы вернутся на места',
  intro: [[SP, 'Железный склад. У тебя магнитная перчатка: E — включить, Z — сменить полюс. Ключ за решёткой, ящик и блок-магнит — их надо доставить на плиты.']],
  init: () => ({ on: false, pole: 'N', key: false, gateA: false, gateB: false, stage: 1, said: {}, resets: 0, stuck: 0, pullT: 0, rec: {},
    objs: [{ kind: 'key', x: 1.6, y: 9.6, sx: 1.6, sy: 9.6, h: .22, vx: 0, vy: 0, st: 1 }, { kind: 'iron', x: 2.5, y: 2.5, sx: 2.5, sy: 2.5, h: .42, vx: 0, vy: 0, st: 2 }, { kind: 'mag', x: 16.5, y: 5.5, sx: 16.5, sy: 5.5, h: .42, vx: 0, vy: 0, st: 3 }] }),
  scene: () => [
    { d: .7, focus: [12 * T, 7 * T, 200] },
    { say: 'Железный склад. Толкать ящики руками я тебе не дам — надорвёшься. Держи магнитную перчатку.', focus: [11.5 * T, 12 * T, 50] },
    { say: 'Ключ за решёткой, железный ящик и блок-магнит с полюсами. Доставь ящики на плиты.', focus: [2 * T, 10 * T, 60] }
  ],
  goal: R => R.solved ? 'Выход открыт — иди к двери.' : R.stage === 1 ? 'Достань ключ из-за решётки слева внизу. E — включить перчатку.'
    : R.stage === 2 ? 'Доставь железный ящик на плиту справа от колонны. Ящик едет к тебе — встань так, чтобы провести его в обход.'
    : 'Загони блок-магнит на плиту в правом верхнем углу. Встать в угол нельзя — значит, тянуть не выйдет.',
  quick: R => [{ toggle: 'сменить полюс', sounds: true, v: `полюс ${R.pole} · ${R.on ? 'перчатка включена' : 'перчатка выключена (E)'}`, step: d => { const was = R.pole; R.pole = R.pole === 'N' ? 'S' : 'N'; G.sfx.polarity(R.pole === 'N'); if (was !== R.pole && R.on && R.objs.some(o => !o.gone && o.kind !== 'mag' && o.F > .1)) R.ironSwap = (R.ironSwap || 0) + 1; if (R.ironSwap === 2) { R.ironSwap = 3; G.toast(SP + ': заметил? Железу всё равно, какой полюс: оно тянется к любому.', 7); } } }],
  liveQuick: true,
  tags: R => {
    if (R.solved || G.cine) return [];
    const [K, A, B] = R.objs, L = [], at = (x, y, text, below, focus) => L.push({ x: x * T, y: y * T + (below ? 12 : -12), text, below, focus });
    if (R.stage === 1) { at(K.x + .6, K.y + .3, R.on ? 'ключ: подойди ближе' : 'ключ: E — включи перчатку', true, true); at(6.5, 8, 'решётка: нужен ключ', true); }
    if (R.stage === 2) { at(A.x, A.y, 'железо: тянется к N и к S', false, true); at(MP1.x, MP1.y, 'плита', true); at(12.5, 4.5, 'откроется: ящик на плите', true); }
    if (R.stage === 3) { at(B.x, B.y, 'блок-магнит', false, true); at(MP2.x - .6, MP2.y, 'плита', true); }
    return L;
  },
  invText: R => `Перчатка: ${R.on ? 'вкл' : 'выкл'} · полюс ${R.pole}${R.key ? ' · ключ у тебя' : ''}`,
  solidAt: (R, tx, ty) => { const c = G.tile(tx, ty); return c === 'J' || (c === 'A' && !R.gateA) || (c === 'G' && !R.gateB); },
  blockPx: (R, x, y) => R.objs.some(o => !o.gone && o.kind !== 'key' && Math.hypot(o.x * T - x, o.y * T - (y - 6)) < .9 * T),
  targets(R) {
    if (R.solved) return [];
    return [{ x: G.P.x, y: G.P.y - 4, r: 999, key: 'F', noPrompt: true, fallback: true, label: R.on ? 'выключить перчатку' : 'включить перчатку', act() { R.on = !R.on; G.sfx.magnet(R.on); G.refresh(); } }];
  },
  run(R) {
    R.resets++;
    for (const o of R.objs) if (!o.gone && o.st >= R.stage && !(o.st === 2 && R.gateB)) { o.x = o.sx; o.y = o.sy; o.vx = o.vy = 0; }
    G.audio.silence(); G.sfx.plate(); return 'Предметы этого испытания вернулись на места';
  },
  update(R, dt) {
    if (G.cine || G.S.phase !== 'play') return;
    const n = Math.ceil(dt / .01); for (let i = 0; i < n; i++) magStep(R, dt / n);
    const [K, A, B] = R.objs, H = magHand();
    if (R.key && !R.gateA) { R.gateA = true; R.stage = 2; G.refresh(); R.rec.key = R.pole; G.sfx.door(); G.shake(1, .2); G.toast(SP + ': ключ у тебя, решётка открыта. Ключ железный — его тянет любой полюс.', 7); }
    if (R.stage === 2 && onPlate(A, MP1) && Math.hypot(A.vx, A.vy) < .3) { R.gateB = true; R.stage = 3; G.refresh(); G.sfx.plate(); G.toast(SP + ': ящик на плите, решётка справа на защёлке. Теперь блок-магнит.', 7); }
    if (R.stage === 3 && onPlate(B, MP2) && Math.hypot(B.vx, B.vy) < .3 && !R.solved) { R.rec.push = R.lastPush; G.solve(); }
    // подсказки
    if (R.stage === 1 && !R.on && H.x < 5.5 && H.y > 8.5) { R.pullT += dt; if (R.pullT > 3 && !R.said.k1) { R.said.k1 = 1; G.toast(SP + ': ключ железный, а у тебя магнит. E — включить перчатку.', 7); } }
    const obj = R.stage === 2 ? A : R.stage === 3 ? B : null;
    if (obj && R.on && obj.F > MF0 && Math.hypot(obj.vx, obj.vy) < .05) { R.stuck += dt; if (R.stuck > 2.5) { R.stuck = -10; const c = (R.said.st || 0) + 1; R.said.st = c; G.toast(SP + ': ' + (obj.kind === 'iron' ? ['Ящик упёрся. Он едет к тебе по прямой — встань с другой стороны.', 'Колонну надо обойти: сначала вниз, потом вправо, потом встань над плитой.'] : ['Блок упёрся. Обойди его и толкни под другим углом.', 'Толкай блок к стене, а потом вдоль стены — в угол.'])[Math.min(c, 2) - 1] + ' R — вернуть предметы на места.', 8); } } else if (R.stuck > 0) R.stuck = 0; else R.stuck = Math.min(0, R.stuck + dt);
    if (R.stage === 3 && R.on && B.F > .2) {
      const toward = (B.fx * (H.x - B.x) + B.fy * (H.y - B.y)) > 0;
      if (!toward) { const near = Math.abs(H.x - (B.x - .35)) + Math.abs(H.y - B.y) < Math.abs(H.x - (B.x + .35)) + Math.abs(H.y - B.y) ? 'N' : 'S'; R.lastPush = { glove: R.pole, face: near }; }
      if (toward) { R.pullT += dt; if (R.pullT > 2 && !R.said.m1) { R.said.m1 = 1; G.toast(SP + ': блок едет к тебе. А в угол не встать. Чтобы толкнуть, нужен тот же полюс, каким блок повёрнут к тебе.', 8); } }
    }
  },
  miss: R => Math.floor(R.resets / 2),
  drawUnder(R) {
    G.drawPlate(9, 2, R.stage > 2, 1); G.drawPlate(22, 1, R.solved, 1);
    // Bar mounts stay visible when the matching passage opens.
    for (const [tx, ty, v] of [[3, 9, 1], [3, 10, 1], [1, 11, 0], [2, 11, 0]]) {
      const x = tx * T, y = ty * T;
      for (let k = 1; k < T; k += 4) {
        if (v) { box(x + 5, y + k, 6, 2, '#555b5a'); box(x + 5, y + k, 5, 1, '#9b9e92'); }
        else { box(x + k, y + 5, 2, 6, '#555b5a'); box(x + k, y + 5, 1, 5, '#9b9e92'); }
      }
      if (v) { box(x + 7, y, 2, T, '#3f4443'); box(x + 7, y, 1, T, '#7e8278'); }
      else { box(x, y + 7, T, 2, '#3f4443'); box(x, y + 7, T, 1, '#7e8278'); }
    }
    for (const [tx, ty, open, v] of [[6, 8, R.gateA, 0], [12, 4, R.gateB, 1]]) {
      const x = tx * T, y = ty * T;
      for (const edge of [1, 13]) {
        if (v) { box(x + edge, y, 2, T, '#464844'); box(x + edge, y, 1, T, '#a29b88'); }
        else { box(x, y + edge, T, 2, '#464844'); box(x, y + edge, T, 1, '#a29b88'); }
      }
      if (open) continue;
      for (let k = 1; k < T; k += 4) {
        if (v) { box(x + 3, y + k, 10, 2, '#6e7472'); box(x + 3, y + k, 10, 1, '#b4b5a6'); }
        else { box(x + k, y + 2, 2, 12, '#6e7472'); box(x + k, y + 2, 1, 12, '#b4b5a6'); }
      }
    }
    // поле перчатки: круг досягаемости и линии к предметам
    if (R.on && !R.solved) {
      const H = magHand(), col = G.poleColors[R.pole], hx = H.x * T, hy = H.y * T;
      cx.globalAlpha = G.RM ? .44 : .40 + .06 * Math.sin(G.time * 5); cx.strokeStyle = col; cx.lineWidth = 1; cx.setLineDash([2, 5]); cx.beginPath(); cx.arc(hx, hy, MRANGE * T, 0, 6.28); cx.stroke(); cx.setLineDash([]); cx.globalAlpha = 1;
      for (const o of R.objs) if (!o.gone && o.F > .08) { const out = (o.fx * (o.x - H.x) + o.fy * (o.y - H.y)) > 0; magArrow(hx, hy, o.x * T, o.y * T, out ? '#ff9b79' : '#91dbff', out); }
    }
  },
  drawOver(R) {
    if (R.on) { const H = magHand(), col = G.poleColors[R.pole]; box(Math.round(H.x * T) - 4, Math.round(H.y * T) - 16, 9, 7, A.shadow); G.txt(R.pole, Math.round(H.x * T) - 1, Math.round(H.y * T) - 15, col); }
  },
  objects: R => R.objs.filter(o => !o.gone).map(o => [o.y * T + 7, () => {
    const px = o.x * T, py = o.y * T, hot = R.on && o.F > MF0;
    if (o.kind === 'key') { G.academyShadow(cx, px, py + 4, 7, 3); box(Math.round(px) - 4, Math.round(py) - 2, 4, 4, A.shadow); box(Math.round(px) - 3, Math.round(py) - 1, 2, 2, A.brass); box(Math.round(px), Math.round(py), 5, 1, A.brass); box(Math.round(px) + 3, Math.round(py) + 1, 1, 2, A.brass); }
    else G.drawCrate(px - 8, py - 8, o.kind);
    if (hot) for (const dx of [-9, 6]) {
      box(Math.round(px) + dx, Math.round(py) - 9, 3, 1, '#c2b7a2');
      box(Math.round(px) + dx, Math.round(py) + 8, 3, 1, '#c2b7a2');
    }
  }]),
  lights: R => [
    [MP1.x * T, MP1.y * T, 23, R.stage > 2 ? .18 : .07],
    [MP2.x * T, MP2.y * T, 23, R.solved ? .18 : .07]
  ],
  life: 'Магниты держат дверцу холодильника, крутят электромоторы, а кран с электромагнитом поднимает железный лом — и отпускает, когда ток выключают.',
  simple: 'В игре сила посчитана упрощённо и ограничена, а предметы не поворачиваются. Блок-магнит устроен как два полюса рядом, поэтому его сила слабеет с расстоянием быстрее, чем 1/d².',
  page(R) {
    const p = R.rec.push;
    return `<h3>Закон 4. Магнит</h3><p>У магнита два полюса: северный <b>N</b> и южный <b>S</b>. Одноимённые полюса отталкиваются, разноимённые притягиваются. Сила быстро слабеет с расстоянием.</p><div class="fml">N–S тянутся · N–N и S–S отталкиваются</div><p>Железо само не магнит: рядом с магнитом оно намагничивается и тянется к любому полюсу. Поэтому железо можно только притянуть, а магнит — и притянуть, и оттолкнуть.</p><div class="mine"><b>Что сделал ты:</b><br>Ключ притянул полюсом ${R.rec.key || 'N'} — железу всё равно, какой полюс.<br>Железный ящик провёл в обход колонны: он всегда ехал к тебе.<br>${p ? `Блок-магнит втолкнул в угол: перчатка ${p.glove}, блок смотрел на тебя полюсом ${p.face} — ${p.glove === p.face ? 'одноимённые оттолкнулись' : 'полюса разные, но толкнул другой полюс блока'}.` : 'Блок-магнит втолкнул в угол, оттолкнув его одноимённым полюсом.'}</div>`;
  }
};

/* =========================================================
   Комната 4. Закон Ома: ток управляет механизмами
   ========================================================= */
// Один источник: 1–4 элемента по 1,5 В, реостат R = 1…12 Ом и переключатель «выкл / лампа / платформа / ворота».
// Ток I = U / R считается сразу, механизмы откликаются в реальном времени, кнопка R не нужна.
// Переключатель питает только один механизм — поэтому платформа и ворота не работают одновременно.
// Сопротивление лампы и моторов считаем частью R. Скорость, нагрев и «тяжесть» — упрощённые игровые модели.
const OSW = ['выкл', 'лампа', 'платформа', 'ворота'];
const OPX = 10, OTOP = 4, OBOT = 8;            // платформа 2×2 клетки в колонках 10–11 ездит между рядами 8 и 4
const ODOCK = 1.4;                             // клеток/с: быстрее — платформа бьётся о причал и отскакивает
const OM = { plat: { start: .4, k: 2.2, hot: 1.6 }, gate: { start: 1.2, k: .5, hot: 2.6 }, lamp: { hot: 1.6 } };
const OMAP = [TOP, F, F, F, ...Array.from({ length: 6 }, () => '#' + 'g'.repeat(22) + '#'), F, F, F, BOT];
const ohmU = R => 1.5 * R.n;
const ohmI = R => ohmU(R) / R.r;
const OSWK = { lamp: 1, plat: 2, gate: 3 };
const ohmFlow = (R, k) => R.sw === OSWK[k] && !(R.trip[k] > 0) ? ohmI(R) : 0;
function oSay(R, key, text, n) { const c = (R.said[key] || 0) + 1; R.said[key] = c; if (n && c > n) return; G.toast(SP + ': ' + text, 7); }
const oTip = (R, key, list) => { const c = R.said[key] || 0; R.said[key] = c + 1; G.toast(SP + ': ' + list[Math.min(c, list.length - 1)], 7); };
const onPlat = R => { const P = G.P; return P.x > OPX * T + 1 && P.x < (OPX + 2) * T - 1 && P.y > R.py * T + 1 && P.y < (R.py + 2) * T + 2 && G.tile(Math.floor(P.x / T), Math.floor(P.y / T)) === 'g'; };
function ohmHeat(R, k, I, hot, rate, dt, msg) {
  if (R.trip[k] > 0) { R.trip[k] -= dt; R.heat[k] = Math.max(0, R.heat[k] - dt * .4); return; }
  R.heat[k] = I > hot ? R.heat[k] + (I - hot) * rate * dt : Math.max(0, R.heat[k] - dt * .25);
  if (R.heat[k] >= 1) { R.trip[k] = 3; R.spark = .9; R.sparkAt = k; G.sfx.zap(); G.shake(2, .25); if (k !== 'lamp') { R.fails++; R.allFails = (R.allFails || 0) + 1; } oTip(R, 'hot' + k, msg); }
}
function ohmUpdate(R, dt) {
  const I = ohmI(R);
  R.gI += ((R.sw ? I : 0) - R.gI) * Math.min(1, dt * 6);
  if (R.spark > 0) R.spark = Math.max(0, R.spark - dt);
  // лампа: яркость растёт с током, больше 1,6 А — перегорает
  const Il = ohmFlow(R, 'lamp');
  ohmHeat(R, 'lamp', Il, OM.lamp.hot, 1.2, dt, ['Лампа перегорела: ток слишком большой. Больше сопротивление — меньше ток.', 'Ток I = U / R. Подними R или убери батарейку — и новая лампа уцелеет.']);
  R.lampB = R.trip.lamp > 0 ? 0 : Math.min(1, Il / 1.1);
  if (R.stage === 1 && Il >= .5 && !(R.trip.lamp > 0)) { R.okT += dt; if (R.okT > 1.2) { R.stage = 2; R.rec.lamp = { I: Il, U: ohmU(R), R: R.r }; G.sfx.chime(); oSay(R, 'lit', 'Свет! Заметил? Меньше сопротивление — больше ток, лампа ярче. Теперь встань на платформу и переведи ток на неё.'); } }
  // платформа: трогается от 0,4 А, скорость растёт с током, больше 1,6 А — мотор греется
  const Ip = ohmFlow(R, 'plat'), carry = onPlat(R);
  ohmHeat(R, 'plat', Ip, OM.plat.hot, .7, dt, ['Мотор платформы перегрелся: ток больше 1,6 А ему вреден. Остынет за 3 секунды.', 'Перегрев. Подними сопротивление: мотору хватит и 1 А.']);
  const vt = Ip >= OM.plat.start ? OM.plat.k * (Ip - OM.plat.start) : 0;
  R.pv = Ip > 0 ? R.pv + (vt - R.pv) * Math.min(1, dt * 2.5) : Math.max(0, R.pv - dt * 3);
  if (R.sw === 2 && Ip > 0 && Ip < OM.plat.start) { R.stallP += dt; if (R.stallP > 3) { R.stallP = -6; oTip(R, 'stallP', ['Мотор гудит, но не тянет: ток слабый. Меньше сопротивление или больше батареек.']); } } else R.stallP = Math.min(R.stallP, 0) + (R.stallP < 0 ? dt : 0);
  const y0 = R.py; R.py += R.pdir * R.pv * dt;
  const end = R.pdir < 0 ? (R.py <= OTOP ? OTOP : null) : (R.py >= OBOT ? OBOT : null);
  if (end != null) {
    if (R.pv > ODOCK) {   // удар о причал: отскок, автомат на секунду выключает мотор
      R.py = end - R.pdir * 1.2; R.pv = 0; R.trip.plat = 1; G.sfx.crash(); G.shake(3, .3); R.fails++; R.allFails = (R.allFails || 0) + 1;
      oTip(R, 'bump', ['Удар! Платформа подъехала слишком быстро и отскочила.', 'Скорость мотора растёт с током. У причала уменьши ток: подними R.', 'Подходи к причалу с током около 1 А — и платформа встанет мягко.']);
    } else {
      R.py = end; R.pv = 0; R.pdir = -R.pdir; R.dock = end === OTOP ? 'top' : 'bot'; G.sfx.place();
      if (end === OTOP && carry) { R.rec.dock = { I: Ip, U: ohmU(R), R: R.r }; if (R.stage < 3) { R.stage = 3; G.sfx.chime(); oSay(R, 'dock', 'Причалил! Ворота тяжелее платформы. Переведи ток на ворота.'); } }
      else if (!carry) oSay(R, 'alone', 'Платформа уехала без тебя. Ничего: включи её снова — вернётся.', 2);
    }
  }
  if (carry) G.P.y += (R.py - y0) * T;
  // ворота: тяжёлые, поднимаются от 1,2 А, больше 2,6 А — мотор греется; без тока сползают вниз
  const Ig = ohmFlow(R, 'gate');
  ohmHeat(R, 'gate', Ig, OM.gate.hot, .8, dt, ['Мотор ворот перегрелся: им хватает тока до 2,6 А. Чуть больше сопротивления.']);
  if (!R.latched) {
    if (Ig >= OM.gate.start) { R.gh = Math.min(1, R.gh + OM.gate.k * (Ig - 1.1) * dt); }
    else R.gh = Math.max(0, R.gh - .12 * dt);
    if (R.sw === 3 && Ig > 0 && Ig < OM.gate.start) { R.stallG += dt; if (R.stallG > 2.5) { R.stallG = -8; oTip(R, 'stallG', ['Ворота тяжелее платформы: их мотору нужен ток не меньше 1,2 А.', 'Сейчас ток меньше 1,2 А. Опусти сопротивление.']); } } else if (R.stallG > 0) R.stallG = 0; else R.stallG = Math.min(0, R.stallG + dt);
    if (R.gh >= 1) { R.latched = true; R.rec.gate = { I: Ig, U: ohmU(R), R: R.r }; G.sfx.door(); G.shake(2, .3); oSay(R, 'gate', 'Ворота на защёлке. Путь свободен.'); }
  }
  if (R.latched && !R.solved && G.P.y < 4 * T) G.solve();
}
// туман: мастерская тёмная, пока не загорится лампа
let oFog = null;
function ohmFog(R) {
  const a = R.stage === 1 ? .38 * (1 - R.lampB) : .16 * (1 - R.lampB); if (a < .02) return;
  if (!oFog) { oFog = document.createElement('canvas'); oFog.width = 24 * T; oFog.height = 14 * T; }
  const f = oFog.getContext('2d'); f.globalCompositeOperation = 'source-over'; f.clearRect(0, 0, oFog.width, oFog.height);
  f.fillStyle = `rgba(12,20,49,${a.toFixed(3)})`; f.fillRect(0, 0, oFog.width, oFog.height); f.globalCompositeOperation = 'destination-out';
  for (const [x, y, r] of [[G.P.x, G.P.y - 6, 52], [5 * T, 10.5 * T, 46], [14.8 * T, 10.4 * T, 34]]) { const g = f.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); f.fillStyle = g; f.fillRect(x - r, y - r, r * 2, r * 2); }
  cx.drawImage(oFog, 0, 0);
}
function oWire(pts, I, col) {
  const on = I > 0;
  cable(pts, on, col);
  if (!on || G.RM) return;
  const seg = []; let len = 0;
  for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) * T; seg.push(l); len += l; }
  const gap = Math.max(5, 14 - I * 3);
  for (let d = (G.time * (15 + I * 25)) % gap; d < len; d += gap) {
    let s = d, i = 0; while (i < seg.length && s > seg[i]) { s -= seg[i]; i++; } if (i >= seg.length) break;
    const a = pts[i], b = pts[i + 1], t = s / seg[i]; box(Math.round((a[0] + (b[0] - a[0]) * t) * T) - 1, Math.round((a[1] + (b[1] - a[1]) * t) * T) - 1, 2, 2, '#fff3a0');
  }
}
const OW = { feed: [[3.5, 10.5], [7.5, 10.5]], lamp: [[8, 10.7], [18.5, 10.7], [18.5, 10.4]], plat: [[7.5, 10.1], [7.5, 3.6], [13.5, 3.6]], gate: [[7, 10.1], [7, 1.6], [8.4, 1.6]] };
function heatBar(x, y, h) { if (h <= .02) return; box(x, y, 12, 3, '#28251f'); box(x + 1, y + 1, Math.round(10 * Math.min(1, h)), 1, h > .6 ? '#bc725e' : A.amber); }
const loadPoints = { plat: [216,54], gate: [136,24], lamp: [296,164] };
const feedCurrent = R => ohmFlow(R, 'lamp') + ohmFlow(R, 'plat') + ohmFlow(R, 'gate');
function ohmDraw(R) {
  const I = feedCurrent(R);
  for (const load in loadPoints) {
    const [x,y] = loadPoints[load];
    const flow = ohmFlow(R, load);
    if (flow) G.academyGlow(cx,x,y,36,Math.min(.45, flow * .24));
  }
  // рельсы в пропасти и трос
  box(OPX * T + 2, 3 * T + 8, 1, 7 * T, '#6d6559'); box((OPX + 2) * T - 3, 3 * T + 8, 1, 7 * T, '#6d6559');
  oWire(OW.feed, I, A.amber); oWire(OW.lamp, ohmFlow(R, 'lamp'), A.amber); oWire(OW.plat, ohmFlow(R, 'plat'), '#73b8e1'); oWire(OW.gate, ohmFlow(R, 'gate'), A.amber);
  const py = Math.round(R.py * T), px = OPX * T;
  cx.strokeStyle = '#9aa3b8'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(13 * T + 8, 3 * T + 10); cx.lineTo(px + 16, py + 2); cx.stroke();
  // платформа
  liftDeck(px, py, ohmFlow(R, 'plat') > 0);
  const pm = [13 * T + 8, 3 * T + 6];
  motor(...pm, G.RM ? 0 : R.spin.plat, ohmFlow(R, 'plat') > 0, R.trip.plat > 0);
  heatBar(pm[0] - 6, pm[1] - 10, R.heat.plat);
  const gm = [8.5 * T, 1.5 * T];
  motor(...gm, G.RM ? 0 : R.spin.gate, ohmFlow(R, 'gate') > 0, R.trip.gate > 0);
  heatBar(gm[0] - 6, gm[1] + 7, R.heat.gate);
  // ворота: решётка поднимается вместе с R.gh
  if (!R.solved) { const x0 = 10 * T, lift = Math.round(R.gh * 14); cx.save(); cx.beginPath(); cx.rect(x0, 2, 32, 15); cx.clip(); for (let x = x0 + 2; x < x0 + 32; x += 5) box(x, 2 - lift, 2, 15, '#9a9a8d'); box(x0, 8 - lift, 32, 2, '#9a9a8d'); cx.restore(); }
  // батарея: 4 элемента, горят вставленные
  batteryBank(3 * T, 10 * T, R.n, I > 0);
  // реостат: ползунок показывает сопротивление
  const rx = 5 * T, ry = 10 * T;
  box(rx + 1, ry + 2, 14, 12, '#28251f'); box(rx + 2, ry + 3, 12, 10, '#3b2f28');
  cx.strokeStyle = '#c9a26a'; cx.beginPath(); cx.moveTo(rx + 3, ry + 10); for (let k = 0; k < 6; k++) cx.lineTo(rx + 4 + k * 2, ry + (k % 2 ? 11 : 8)); cx.stroke();
  box(rx + 3 + Math.round((R.r - 1) / 11 * 9), ry + 4, 2, 4, A.amber);
  // переключатель: 4 положения
  const sx = 7 * T + 8, sy = 10 * T + 9;
  box(sx - 7, sy - 7, 14, 12, '#28251f'); box(sx - 6, sy - 6, 12, 10, '#5b5f56');
  const pos = [[-4, 2], [-2, -3], [2, -3], [4, 2]], cols = ['#6a4040', A.paper, '#b8ab88', A.amber];
  pos.forEach(([a, b], i) => box(sx + a - 1, sy + b - 1, 2, 2, i === R.sw ? cols[i] : '#33342d'));
  cx.strokeStyle = A.paper; cx.beginPath(); cx.moveTo(sx, sy + 3); cx.lineTo(sx + pos[R.sw][0], sy + pos[R.sw][1]); cx.stroke();
  // амперметр: шкала 0–3 А, отметки — где трогаются и где греются механизмы
  const ax = 14 * T - 4, ay = 10 * T - 4, aw = 46, acx = ax + 23, acy = ay + 21, ang = v => Math.PI + Math.min(3, v) / 3 * Math.PI;
  box(ax, ay, aw, 26, '#28251f'); box(ax + 1, ay + 1, aw - 2, 24, '#5b5f56'); box(ax + 3, ay + 3, aw - 6, 20, '#f6efdc');
  cx.lineWidth = 1; cx.strokeStyle = '#8a8070'; cx.beginPath(); cx.arc(acx, acy, 15, Math.PI, 2 * Math.PI); cx.stroke();
  for (const [v, c] of [[.4, '#71898c'], [1.2, '#a78452'], [1.6, '#9d5749'], [2.6, '#9d5749']]) { const a = ang(v); cx.strokeStyle = c; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(acx + Math.cos(a) * 12, acy + Math.sin(a) * 12); cx.lineTo(acx + Math.cos(a) * 17, acy + Math.sin(a) * 17); cx.stroke(); }
  const na = ang(R.gI); cx.strokeStyle = '#28251f'; cx.lineWidth = 1.5; cx.beginPath(); cx.moveTo(acx, acy); cx.lineTo(acx + Math.cos(na) * 15, acy + Math.sin(na) * 15); cx.stroke(); cx.lineWidth = 1;
  G.txt('A', ax + 5, ay + 16, '#6a7188');
  // лампа
  const lx = 18 * T + 8, ly = 10 * T + 4, b = R.lampB;
  G.academyShadow(cx, lx, ly + 12, 11, 3);
  box(lx - 5, ly + 10, 10, 2, '#473c30'); box(lx - 4, ly + 10, 8, 1, '#917654');
  box(lx - 1, ly + 2, 2, 9, '#968267');
  box(lx - 5, ly - 4, 10, 7, '#382e25'); box(lx - 4, ly - 5, 8, 1, '#b09164');
  box(lx - 3, ly - 3, 6, 5, R.trip.lamp > 0 ? '#654436' : b > .05 ? `rgb(${Math.round(120 + 135 * b)},${Math.round(100 + 140 * b)},${Math.round(60 + 100 * b)})` : '#51483b');
  heatBar(lx - 6, ly - 9, R.heat.lamp);
}
const R4 = {
  decorate: G.chambers.decorate,
  law: 'ohm', title: 'Комната 5. Тёмная мастерская', music: 'mech', formula: 'I = U / R',
  guess: { q: 'В цепь вставили больше батареек, сопротивление то же. Ток станет…', opts: ['больше', 'меньше', 'таким же'], r: 0, why: 'Больше батареек — больше напряжение U, а ток I = U / R растёт вместе с ним.' },
  props: [['shelf', 13, 0], ['shelf', 19, 0], ['crate', 22, 1], ['crate', 22, 2], ['gears', 19, 2], ['barrel', 1, 1], ['bench', 20, 12], ['comp', 22, 10], ['barrel', 1, 12], ['scrap', 12, 12]],
  scroll: [22, 12, 'Георг Ом открыл свой закон в 1827 году, и сначала учёные ему не поверили. Теперь в его честь названа единица сопротивления — ом.'],
  map: OMAP,
  start: [5, 12],
  intro: [[SP, 'Тёмная мастерская. Одна батарея на всё: лампу, платформу и ворота. Переключатель выбирает, куда пойдёт ток.']],
  init: () => ({ n: 4, r: 6, sw: 0, stage: 1, okT: 0, lampB: 0, py: OBOT, pv: 0, pdir: -1, dock: 'bot', gh: 0, latched: false, heat: { lamp: 0, plat: 0, gate: 0 }, trip: { lamp: 0, plat: 0, gate: 0 }, spin: { plat: 0, gate: 0 }, spark: 0, sparkAt: 'lamp', gI: 0, stallP: 0, stallG: 0, said: {}, rec: {} }),
  scene: () => [
    { d: .7, focus: [12 * T, 6 * T, 200] },
    { say: 'Тёмная мастерская. Платформа застряла внизу, ворота наверху закрыты, провода мертвы.', focus: [11 * T, 5 * T, 120] },
    { say: 'Одна батарея на всё. Переключатель решает, куда пойдёт ток: лампа, платформа или ворота. Сопротивление меняется реостатом.', focus: [5.5 * T, 10.5 * T, 50] }
  ],
  goal: R => R.solved ? 'Ворота открыты — иди к ним.' : R.stage === 1 ? 'Включи свет: подойди к переключателю и переведи ток на лампу (Z / X). Лампа не любит слишком сильный ток.'
    : R.stage === 2 ? 'Встань на платформу и переведи ток на неё (C — выбрать ручку издалека). Подведи её к верхнему берегу мягко: на большой скорости она отскочит.'
    : R.latched ? 'Ворота открыты. Поднимись к ним.' : 'Переведи ток на ворота и подними их. Воротам нужен ток сильнее, чем платформе.',
  quick: R => {
    const I = ohmI(R), tail = R.sw ? ` · I = ${fmt(I)} А` : ' · ток выключен';
    return [
      { at: [7, 10], v: `переключатель: ${OSW[R.sw]}${tail}`, sounds: true, step: d => { const before = R.sw; R.sw = Math.max(0, Math.min(3, R.sw + Math.sign(d))); if (R.sw !== before) G.sfx.switch(); } },
      { at: [5, 10], v: `реостат: R = ${R.r} Ом${tail}`, step: d => { R.r = Math.max(1, Math.min(12, R.r + Math.sign(d))); } },
      { at: [3, 10], v: `батарея: ${R.n} × 1,5 В = ${fmt(ohmU(R))} В${tail}`, sounds: true, step: d => { const before = R.n; R.n = Math.max(1, Math.min(4, R.n + Math.sign(d))); if (R.n !== before) G.sfx.place(); } }];
  },
  liveQuick: true,
  invText: R => R.sw ? `Ток I = U / R = ${fmt(ohmU(R))} / ${R.r} = ${fmt(ohmI(R))} А → ${OSW[R.sw]}` : 'Переключатель выключен',
  passable: (R, c, tx, ty) => c === 'g' && tx >= OPX && tx < OPX + 2 && Math.min(ty + 1, R.py + 2) - Math.max(ty, R.py) >= .5,
  solidAt: (R, tx, ty) => ty === 10 && (tx === 3 || tx === 5 || tx === 7 || tx === 14 || tx === 15 || tx === 18) || ty === 3 && tx === 13 || ty === 1 && tx === 8,
  targets(R) {
    if (R.solved) return [];
    const near = (x, y) => ({ x: x * T + 8, y: y * T + 8, r: 24 });
    return [
      { ...near(7, 10), label: `переключатель: ${OSW[(R.sw + 1) % 4]}`, act() { R.sw = (R.sw + 1) % 4; G.sfx.switch(); G.refresh(); } },
      // реостат и батарею крутят Z / X (или − и + внизу): E только подсказывает, как
      { ...near(5, 10), label: 'реостат: Z — меньше R, X — больше', act() { G.toast('Реостат: Z — меньше сопротивление, X — больше. Или кнопки − и + внизу'); } },
      { ...near(3, 10), label: 'батарея: Z — вынуть элемент, X — вставить', act() { G.toast('Батарея: X — вставить элемент (больше U), Z — вынуть. Или кнопки − и + внизу'); } }];
  },
  tags: R => {
    if (R.solved) return [];
    const st = R.sw === 2 ? (R.trip.plat > 0 ? 'перегрев!' : ohmFlow(R, 'plat') < OM.plat.start ? 'не тянет' : R.pv > ODOCK ? 'быстро!' : 'едет') : R.sw === 3 ? (R.trip.gate > 0 ? 'перегрев!' : ohmFlow(R, 'gate') < OM.gate.start ? 'не тянет' : 'поднимает') : '';
    // подписи приборов: батарея и переключатель — под пультом, реостат — над ним, чтобы надписи не налезали
    const t = [{ x: 7.5 * T, y: 11.4 * T, text: `переключатель: ${OSW[R.sw]}`, below: true }, { x: 5.5 * T, y: 9.6 * T, text: `реостат: ${R.r} Ом` },
      { x: 3.5 * T, y: 11.4 * T, text: `батарея: ${fmt(ohmU(R))} В`, below: true }, { x: 14.8 * T, y: 9.4 * T, text: R.sw ? `амперметр: ${fmt(ohmI(R))} А` : 'амперметр: 0 А' }];
    if (R.sw === 2) t.push({ x: 13.5 * T, y: 2.4 * T, text: `мотор платформы: ${st}` });
    else t.push({ x: (OPX + 1) * T, y: R.py * T - 2, text: 'платформа' });
    if (R.sw === 3) t.push({ x: 8.5 * T, y: 3 * T, text: `мотор ворот: ${st}`, below: true });
    else if (!R.latched) t.push({ x: 8.5 * T, y: 3 * T, text: 'ворота', below: true });
    if (R.stage === 1) t.push({ x: 18.5 * T, y: 9.4 * T, text: R.sw === 1 && ohmFlow(R, 'lamp') ? 'лампа: горит' : 'лампа' });
    return t;
  },
  controls: R => `<div class="grp"><p class="q">Пульт мастерской</p><p class="note">Три ручки: переключатель (куда идёт ток), реостат R и батарея U. Подойди к ручке — она выберется сама, меняй её клавишами Z / X или кнопками − и + внизу. Издалека, например с платформы, — C: следующая ручка. Ток I = U / R сразу видно на амперметре.</p><p class="note">Отметки на амперметре: синяя — платформа трогается (0,4 А), жёлтая — ворота поднимаются (1,2 А), красные — перегрев платформы и лампы (1,6 А) и ворот (2,6 А).</p></div>`,
  update(R, dt) {
    if (G.cine || R.solved && R.latched && G.S.phase !== 'play') return;
    ohmUpdate(R, dt);
    R.spin.plat += (ohmFlow(R, 'plat') >= OM.plat.start ? R.pv * 4 : 0) * dt; R.spin.gate += (ohmFlow(R, 'gate') >= OM.gate.start && !R.latched ? ohmFlow(R, 'gate') * 4 : 0) * dt;
  },
  miss: R => Math.floor(R.fails / 2),
  drawUnder: ohmDraw,
  drawOver(R) {
    if (R.spark > 0) { const [x, y] = { lamp: [18.5, 10.2], plat: [13.5, 3.4], gate: [8.5, 1.5] }[R.sparkAt] || [18.5, 10.2]; for (let k = 0; k < 14; k++) { const a = Math.random() * 6.28, r = Math.random() * 12; box(Math.round(x * T + Math.cos(a) * r), Math.round(y * T + Math.sin(a) * r), 1, 1, Math.random() > .5 ? '#fff3a0' : '#ffb347'); } }
    ohmFog(R);
  },
  objects: () => [],
  lights: R => { const L = []; if (R.lampB > .05) L.push([18.5 * T, 10.2 * T, 40 + 120 * R.lampB, `rgba(255,220,140,${(.15 + .3 * R.lampB).toFixed(3)})`]); const I = feedCurrent(R); if (I > 0) L.push([7.5 * T, 10.5 * T, 30 + 20 * Math.min(2, I), 'rgba(231,179,108,.19)']); if (R.spark > 0) L.push([...loadPoints[R.sparkAt], 40, `rgba(255,200,120,${(R.spark * .5).toFixed(3)})`]); return L; },
  life: 'Поэтому в фонарике батарейки ставят одну за другой: напряжение складывается, и ток растёт. Предохранитель и автомат в щитке отключают ток, если он слишком большой. А регулятором сопротивления — реостатом — раньше меняли скорость трамваев.',
  simple: 'В игре батарея и провода идеальные, а сопротивление лампы и моторов уже входит в R. Скорость мотора, нагрев и «тяжесть» ворот — упрощённые игровые модели: в настоящем моторе ток зависит ещё и от того, как быстро он крутится.',
  page(R) {
    const r = R.rec, s = x => x ? `I = ${fmt(x.U)} / ${x.R} = ${fmt(x.I)} А` : '—';
    return `<h3>Закон 5. Закон Ома</h3><p>Ток в цепи растёт вместе с напряжением и падает, когда растёт сопротивление.</p><div class="fml">I = U / R</div><p><b>U</b> — напряжение в вольтах (один элемент батареи — 1,5 В), <b>R</b> — сопротивление в омах, <b>I</b> — сила тока в амперах. От одного источника разные механизмы требуют разного тока.</p><div class="mine"><b>Что сделал ты:</b><br>Лампа загорелась: ${s(r.lamp)}.<br>Платформа мягко причалила: ${s(r.dock)} — при большом токе она едет быстро и бьётся о причал.<br>Ворота поднялись: ${s(r.gate)} — им нужно не меньше 1,2 А.</div>`;
  }
};

/* =========================================================
   Комната 5. Экзамен главы
   ========================================================= */
// название пола для ползунка трения на экзамене: μ = k · 0,05
const muName = k => `μ = ${fmt(k * .05)} · ${k <= 1 ? 'лёд' : k <= 3 ? 'мокрый камень' : k <= 5 ? 'камень' : k <= 6 ? 'песок' : 'грязь'}`;
const EB = 45;                                     // v² шара: 6,7 м/с при g = 10
const R5 = {
  decorate: G.chambers.decorate,
  law: null, title: 'Экзамен главы', music: 'exam', openBook: true,
  props: [['board', 6, 0], ['shelf', 13, 0], ['board', 18, 0], ['plant', 17, 4], ['plant', 22, 4], ['books', 21, 8], ['candle', 22, 9], ['chest', 1, 12], ['books', 2, 12], ['desk', 18, 12], ['desk', 20, 12]],
  scroll: [22, 12, 'Физики не верят на слово: каждый закон в учебнике проверен тысячами опытов. Ты только что повторил пять из них сам.'],
  map: [TOP, F, PIT, PIT, "#M.....................#", F, "#...m..........s.......#", F, "#.....H.......R........#", F, "#.Siiiiiiiiiiiiiiiiipp.#", F, F, BOT],
  start: [12, 12],
  intro: [[SP, 'Экзамен главы. Здесь всё вместе: шар, магнит и мотор платформы.'], [SP, 'Подсказок не будет. Настрой три закона панелью внизу (Z / X, C — следующий) и нажми «Запуск». Твои прошлые страницы — на вкладках сверху.']],
  scene: () => [
    { d: 1, focus: [12 * T, 7 * T, 200] },
    { say: 'Экзамен главы. Здесь всё вместе: шар, магнит и мотор платформы. Подсказок не будет.' },
    { say: 'Шучу. Подсказки — это я: твои страницы на вкладках сверху. Настрой три закона на панели внизу и запусти опыт.' }
  ],
  init() {
    const ped = { tx: 4, ty: 6, mag: 'S' };
    return { k: 2, pole: 'S', n: 0, ri: 1, plat: 1, flow: 0, spark: 0, ped, crates: [{ kind: 'mag', x: 9, fx: 9, start: 9, ty: 6, plate: 14, peds: [ped] }], ball: { x: 3, z: 1 }, cs: null, c: null, parts: null };
  },
  goal: () => 'Настрой три закона (Z / X, C — следующий) и нажми «Запуск»: шар — на плиту, ящик — на плиту, платформу — к двери.',
  solidAt: (R, tx, ty) => R.crates.some(c => c.x === tx && c.ty === ty),
  passable: R => R.solved,
  controls(R) {
    const lock = id => G.S.pages[id] ? '' : ' <span class="note">(страница ещё не открыта)</span>';
    return `<div class="grp"><p class="q">Закон 1 · Трение · пол дорожки${lock('friction')}</p><div class="row"><input type="range" id="mu" min="1" max="12" step="1" value="${R.k}" data-a="k" aria-label="Коэффициент трения"><span class="val" id="muv">${muName(R.k)}</span></div><p class="note">Такой же шар, как в Скользком зале, но пускатель здесь сильнее, поэтому шар катится дальше. Ползунок меняет пол дорожки: влево — скользкий лёд, вправо — шершавый песок и грязь. Чем больше трение μ, тем раньше шар остановится. Нужно, чтобы он встал на плите.</p></div>`
      + `<div class="grp"><p class="q">Закон 4 · Магнит · полюс к ящику${lock('magnet')}</p><div class="row"><button data-a="pole" data-v="N" class="${R.pole === 'N' ? 'sel' : ''}">N</button><button data-a="pole" data-v="S" class="${R.pole === 'S' ? 'sel' : ''}">S</button><span class="note">Ящик повёрнут к магниту полюсом N. Ему нужно уехать вправо.</span></div></div>`
      + `<div class="grp"><p class="q">Закон 5 · Ом · мотор платформы${lock('ohm')}</p><div class="row"><input type="range" id="nb" min="0" max="4" step="1" value="${R.n}" data-a="n" aria-label="Число батареек"><span class="val" id="uv">U = ${fmt(R.n * 1.5)} В</span></div><div class="row">${RV.map((v, i) => `<button data-a="ri" data-v="${i}" class="${R.ri === i ? 'sel' : ''}">R = ${v} Ом</button>`).join('')}</div><p class="note">Мотору нужен ток около 1 А.</p></div>`;
  },
  onControl(R, a, v) {
    if (a === 'k') R.k = +v; else if (a === 'n') R.n = +v; else if (a === 'pole') R.pole = v; else if (a === 'ri') R.ri = +v;
    R.ped.mag = R.pole;
  },
  quick: R => [
    { v: `трение: ${muName(R.k)}`, step: d => { R.k = Math.max(1, Math.min(12, R.k + Math.sign(d))); } },
    { v: `магнит: полюс ${R.pole} к ящику`, step: () => { R.pole = R.pole === 'N' ? 'S' : 'N'; R.ped.mag = R.pole; } },
    { v: `батарейки: ${R.n} · U = ${fmt(R.n * 1.5)} В`, step: d => { R.n = Math.max(0, Math.min(4, R.n + Math.sign(d))); } },
    { v: `сопротивление: R = ${RV[R.ri]} Ом`, step: d => { R.ri = Math.max(0, Math.min(2, R.ri + Math.sign(d))); } }],
  life: 'В настоящих машинах законы работают вместе: в электромобиле закон Ома задаёт ток мотора, трение шин — тормозной путь, а магниты крутят сам мотор.',
  simple: 'Каждый закон здесь упрощён так же, как в своей комнате, а шар, ящик и платформа не мешают друг другу.',
  readouts(R) { const a = G.$('muv'), b = G.$('uv'); if (a) a.textContent = muName(R.k); if (b) b.textContent = `U = ${fmt(R.n * 1.5)} В`; },
  run(R) {
    R.ped.mag = R.pole; resetCrates(R.crates); R.cs = { t: 0, steps: 0 };
    const mu = R.k * .05; R.ball = newBall(c => c >= 3 && c <= 19 ? 20 * mu : 1, EB);
    const I = R.n * 1.5 / RV[R.ri]; R.c = newCirc(I); R.parts = { b: false, c: false, m: false, wait: 0 };
    return true;
  },
  simUpdate(R, dt) {
    const P = R.parts;
    if (!P.b) P.b = updBall(R.ball, dt);
    if (!P.c) P.c = stepCrates(R.cs, R.crates, dt);
    if (!P.m) P.m = updCirc(R, R.c, dt);
    if (!(P.b && P.c && P.m)) return null;
    P.wait += dt; if (P.wait < .3) return null;
    const s = R.ball.stop, okB = s >= 10 && s < 12, okC = R.crates[0].x === 14, okM = R.c.out === 1;
    const msg = [!okB && (s < 10 ? 'Шар не доехал до плиты: пол слишком шершавый, трение большое.' : 'Шар проехал плиту: пол слишком скользкий, трения мало.'), !okC && 'Ящик уехал не туда.', !okM && (R.c.out === 0 ? 'Мотору мало тока.' : 'Предохранитель сгорел: ток слишком сильный.')].filter(Boolean).join(' ');
    return { ok: okB && okC && okM, msg };
  },
  hint: R => R.fails >= 3 ? SP + ': открой вкладки сверху — там твои же решения. Списывать у себя не стыдно.' : '',
  reset(R) { resetCrates(R.crates); R.ball = { x: 3, z: 1 }; R.plat = 1; R.flow = 0; },
  update(R, dt) { easeCrates(R.crates, dt); if (R.spark > 0) R.spark = Math.max(0, R.spark - dt); },
  drawUnder(R) {
    circuitDraw(R);
    // пол дорожки сразу меняет цвет вместе с трением: голубой лёд → серый камень → песок → грязь
    const k = R.k, tint = k <= 1 ? 'rgba(150,220,255,.4)' : k <= 3 ? 'rgba(120,140,170,.35)' : k <= 5 ? 'rgba(150,150,150,.35)' : k <= 6 ? 'rgba(200,160,80,.42)' : 'rgba(110,75,40,.5)';
    for (let tx = 3; tx <= 19; tx++) { box(tx * T, 10 * T, T, T, tint); if (k > 3) for (let q = 0; q < k; q++) box(tx * T + ((G.hash(tx, q) * 14) | 0), 10 * T + ((G.hash(q, tx) * 14) | 0), 1, 1, k > 6 ? '#4a3018' : '#8a6a32'); else if (k <= 1) box(tx * T + 3, 10 * T + 4, 4, 1, 'rgba(255,255,255,.5)'); }
    const bon = R.solved || (R.ball.phase === 'rest' && R.ball.x >= 10 && R.ball.x < 12);
    G.drawPlate(10, 10, bon, 2);
    const c = R.crates[0]; G.drawPlate(14, 6, R.solved || (c.x === 14 && c.stopped && !R.sim), 1);
    G.drawMagnetOn(4, 6, R.pole, 1);
    const docked = R.plat >= 10 && R.c?.out === 1;
    const aligned = c.stopped && c.x === 14 && Math.abs(c.fx - c.x) < .03;
    for (const [x,y,ready] of [[176,175,bon],[232,111,aligned],[176,64,docked]]) {
      if (ready) {
        box(x-6,y,12,2,'#ffcf63');
        G.academyGlow(cx,x,y,19,.32);
      }
    }
  },
  drawOver: sparkDraw,
  objects: R => [[10 * T + 14, () => G.drawBall(R.ball.x * T, 10 * T + 8, R.ball.z)], ...R.crates.map(c => [c.ty * T + 15, () => G.drawCrate(c.fx * T, c.ty * T, c.kind)])],
  lights: R => [...circuitLights(R), [C(4), 6 * T + 8, 26, .12]],
  page: () => '<h3>Экзамен главы сдан!</h3><p>Трение, магнит и закон Ома сработали вместе. Но дверь ведёт не наружу… а на космодром.</p>'
};

/* =========================================================
   Комната 6 (бонус). Космодром: первая космическая скорость
   ========================================================= */
const PL = [{ name: 'Земля', g: 9.8, R: 6371 }, { name: 'Марс', g: 3.7, R: 3390 }];
PL.forEach(p => { p.v1 = Math.sqrt(p.g * p.R * 1000) / 1000; });
const WX = 2 * T, WY = 2 * T, WW = 20 * T, WH = 5 * T, PCX = WX + WW / 2, PCY = WY + WH / 2, RP = 24, R0 = 30;
const V0 = 2 * Math.PI * R0 / 2.4, GM = V0 * V0 * R0;   // круговая орбита у поверхности: один оборот за 2,4 с
const orbOut = k => k < .95 ? 0 : k <= 1.05 ? 1 : k < Math.SQRT2 ? 2 : 3;
const WIN = '#.' + 'W'.repeat(20) + '.#';
const observatoryViews = [];
function observatoryView(mission) {
  if (observatoryViews[mission]) return observatoryViews[mission];
  const canvas = document.createElement('canvas');
  canvas.width = WW; canvas.height = WH;
  const ctx = canvas.getContext('2d');
  const p = (x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };
  G.chambers.sky(ctx, WW, WH);
  for (let i = 0; i < 100; i++) {
    const x = Math.floor(G.hash(i, 7) * WW), y = Math.floor(G.hash(3, i) * WH);
    const star = i % 17 === 0;
    p(x, y, 1, 1, star ? '#e5dac1' : i % 3 ? '#727e83' : '#454f58');
    if (star) { p(x - 1, y, 1, 1, '#84949c'); p(x, y + 1, 1, 1, '#84949c'); }
  }
  const px = PCX - WX, py = PCY - WY - 1;
  for (let i = 0; i < 40; i++) {
    const a = i / 40 * 2 * Math.PI;
    p(Math.round(px + Math.cos(a) * R0), Math.round(py + Math.sin(a) * R0), 1, 1, '#a78e6a');
  }
  const sea = ['#112651', '#1c508e', '#2977bc', '#4da4db', '#8ddcee'];
  const land = ['#244757', '#33786c', '#579367', '#8ebc64', '#d7d585'];
  const rock = ['#51372f', '#765046', '#9a6652', '#bb8262', '#d4a183'];
  const sand = ['#634739', '#86634e', '#ab7d5e', '#ce9e76', '#e0b48c'];
  for (let y = -RP; y <= RP; y++) for (let x = -RP; x <= RP; x++) {
    const dist = x * x + y * y;
    if (dist > RP * RP) continue;
    const z = Math.sqrt(RP * RP - dist), sun = (-.52 * x - .41 * y + .73 * z) / RP;
    const shade = Math.min(4, Math.max(0, Math.floor((sun + .21) * 4.35)));
    const ridges = Math.sin(x * .20 + y * .08 + z * .11) + Math.sin(y * .31 - z * .13) + Math.cos((x - y) * .15);
    const color = mission ? (ridges > .25 ? sand : rock) : (ridges > .55 ? land : sea);
    const rim = dist > (RP - 1.4) ** 2 && sun > .23;
    const cloud = !mission && shade > 1 && Math.sin(y * .5 + Math.sin(x * .16)) + Math.sin(x * .24 - y * .07) > 1.65;
    p(px + x, py + y, 1, 1, rim ? (mission ? '#d0a17f' : '#b6cad0') : cloud ? '#e1f3fb' : color[shade]);
  }
  observatoryViews[mission] = canvas;
  return canvas;
}
function spaceDraw(R) {
  box(WX - 3, WY - 1, WW + 6, WH + 4, '#302b26');
  box(WX - 2, WY, WW + 4, WH + 2, '#716658');
  box(WX - 1, WY, WW + 2, 2, '#ad9b80');
  cx.drawImage(observatoryView(R.mission), WX, WY + 1);
  cx.save(); cx.beginPath(); cx.rect(WX, WY + 1, WW, WH); cx.clip();
  if (!G.RM) for (let i=0; i<15; i++) {
    const x = WX + Math.floor(G.hash(44,i)*WW), y = WY + Math.floor(G.hash(i,13)*WH);
    if (Math.abs(x-PCX) < RP+4) continue;
    cx.globalAlpha = .5 + .45*Math.cos(G.time*2+i);
    box(x-1,y,3,1,'#ffeab9'); box(x,y-1,1,3,'#ffeab9');
  }
  cx.globalAlpha = 1;
  // Satellites and trajectories are still drawn from the live simulation.
  const o = R.orb;
  if (o && o.phase !== 'lift') {
    cx.fillStyle = '#d1c0a4'; o.trail.forEach(([x, y], i) => { if (i % 2 === 0) cx.fillRect(Math.round(PCX + x), Math.round(PCY + y), 1, 1); });
    if (!o.crash && !o.gone) { const x = Math.round(PCX + o.x), y = Math.round(PCY + o.y); box(x - 1, y - 1, 3, 3, A.paper); box(x - 4, y, 3, 1, '#83a3b1'); box(x + 2, y, 3, 1, '#83a3b1'); }
    if (o.crash) for (let k = 0; k < 10; k++) { const a = G.hash(k, 9) * 6.28, r = Math.min(1, o.ct * 3) * (4 + G.hash(9, k) * 6); box(Math.round(PCX + o.cxp + Math.cos(a) * r), Math.round(PCY + o.cyp + Math.sin(a) * r), 1, 1, k % 2 ? '#ffb347' : '#fff3a0'); }
  }
  cx.restore();
}
function rocketDraw(R) {
  const x = C(10), base = 10 * T + 13, o = R.orb, lift = o && o.phase === 'lift' ? o.t * o.t * 260 : o ? 999 : 0;
  if (lift > 300) return;
  const y = Math.round(base - lift);
  if (lift > 0) {
    const flicker = G.RM ? 0 : (G.time * 20 | 0) % 2;
    if (!G.RM) for (let i=0; i<15; i++) {
      const age = (o.t*3 + i/15)%1;
      box(Math.round(x+(G.hash(i,8)-.5)*age*18),y+4+Math.floor(age*17),2,2,age<.45 ? '#ffb451' : '#bacbe48c');
    }
    box(x - 3, y, 6, 4 + flicker * 2, '#a9653c'); box(x - 2, y, 4, 3 + flicker, A.amber);
    box(x - 1, y, 2, 2 + flicker, A.paper);
  } else G.academyShadow(cx, x, y, 15, 3);
  box(x - 5, y - 24, 10, 22, '#332e27'); box(x - 4, y - 22, 8, 20, '#afbbc0');
  box(x - 3, y - 23, 5, 17, '#e0dccc'); box(x - 3, y - 22, 2, 17, '#f2ead5');
  box(x - 3, y - 27, 6, 4, '#6a413b'); box(x - 2, y - 27, 4, 3, '#a65f52');
  box(x - 1, y - 29, 2, 2, '#bf806b');
  box(x - 3, y - 18, 6, 6, '#73796f'); box(x - 2, y - 17, 4, 4, '#3d5664');
  box(x - 2, y - 17, 2, 1, '#b4c9cb');
  for (const dx of [-8, 4]) {
    box(x + dx, y - 8, 4, 7, '#6e433b'); box(x + dx + 1, y - 7, 2, 4, '#ae6b57');
  }
  box(x - 4, y - 4, 8, 3, '#575b56');
  if (!lift) for (let k = 0; k < 3; k++) box(x - 4 + k * 3, y - 5, 2, 2, k < R.fuel ? A.amber : '#373c38');
}
const R6 = {
  decorate: G.chambers.decorate,
  law: 'orbit', title: 'Бонус. Космодром', music: 'space', zx: 'скорость', stable: true, formula: 'v1 = √(g·R)',
  guess: { q: 'Спутник запустили вбок от планеты, но слишком медленно. Что с ним будет?', opts: ['упадёт на планету', 'полетит по кругу', 'улетит навсегда'], r: 0, why: 'Если скорость меньше первой космической, сила тяжести загибает путь сильнее, чем изгибается планета, — и спутник падает.' },
  props: [['window', 7, 0], ['window', 14, 0], ['window', 19, 0], ['comp', 7, 9], ['comp', 16, 9], ['tank', 1, 8], ['tank', 22, 10], ['crate', 1, 12], ['lamp', 13, 12], ['crate', 22, 12]],
  scroll: [22, 7, 'Первый искусственный спутник Земли запустили 4 октября 1957 года с космодрома Байконур — он в Казахстане! Спутник летел со скоростью около 8 км/с.'],
  map: [TOP, F, WIN, WIN, WIN, WIN, WIN, F, F, "#............K.........#", "#.........X............#", F, F, BOT],
  start: [5, 12],
  intro: [[SP, 'Бонус! Дверь экзамена вела не наружу, а на космодром.'], [SP, 'Собери баллоны с топливом и заправь ракету кнопкой F. Скорость запуска меняется клавишами Z и X.'], [SP, 'Задача — вывести спутник на круговую орбиту. Сначала вокруг Земли, потом вокруг Марса.']],
  init: () => ({ items: [item('fuel', 3, 11), item('fuel', 21, 8), item('fuel', 17, 12)], inv: { fuel: 0 }, fuel: 0, v: 3, mission: 0, done: [null, null], orb: null, seen: {} }),
  scene: () => [
    { d: 1, focus: [PCX, PCY, 90] },
    { say: 'Бонус! Дверь экзамена вела не наружу, а на космодром. Здесь законы уже на месте — осталось ими воспользоваться.' },
    { say: 'Собери баллоны с топливом и заправь ракету.', focus: [C(10), 9 * T, 60] },
    { post: true, say: 'Задача — круговая орбита: сначала вокруг Земли, потом вокруг Марса. Первый запуск и проверит твою догадку.' }
  ],
  goal: R => R.fuel < 3 ? `Заправь ракету: топливо ${R.fuel} из 3. Баллонов найдено: ${found(R, 'fuel')} из 3.` : `Миссия ${R.mission + 1} из 2: круговая орбита вокруг планеты ${PL[R.mission].name}. Подбери скорость клавишами Z / X.`,
  invText: R => `Баллоны в сумке: ${R.inv.fuel || 0}`,
  passable: R => R.solved,
  targets(R) {
    if (R.solved) return [];
    const L = itemTargets(R);
    if (R.inv.fuel > 0 && R.fuel < 3) L.push({ x: C(10), y: 10 * T, r: 26, key: 'F', label: 'заправить ракету', act() { R.fuel++; R.inv.fuel--; G.sfx.place(); G.toast(R.fuel < 3 ? `Топливо: ${R.fuel} из 3` : 'Ракета заправлена! Скорость — клавишами Z и X, запуск — R'); } });
    L.push({ x: C(13), y: 9 * T + 6, r: 24, label: 'пульт полёта: подробности в учебнике', act() { G.book.openTask(); } });
    return L;
  },
  tags: R => {
    if (R.solved || R.sim) return [];
    const P = PL[R.mission], t = [{ x: PCX, y: WY + WH - 1, text: `${P.name} · g = ${fmt(P.g)} м/с² · R = ${P.R} км` }, { x: 14 * T + 2, y: 9 * T + 8, text: '← Пульт полёта (E)', side: true }];
    if (R.fuel < 3) t.push({ x: C(10), y: 10 * T - 18, text: `топливо ${R.fuel}/3` });
    return t;
  },
  controls(R) {
    const P = PL[R.mission], d = R.done[0];
    return `<div class="grp"><p class="q">Миссия ${R.mission + 1} из 2 · ${P.name}</p><p class="note">g = ${fmt(P.g)} м/с² · радиус R = ${P.R} км${d ? `<br>Земля пройдена: круговая орбита при v = ${fmt(d)} км/с` : ''}</p>`
      + `<div class="row"><input type="range" id="vs" min="5" max="120" step="1" value="${Math.round(R.v * 10)}" data-a="v" aria-label="Скорость запуска"><span class="val" id="vv">v = ${fmt(R.v)} км/с</span></div><p class="note">Топливо: ${R.fuel} из 3</p></div>`;
  },
  onControl(R, a, v) { if (a === 'v') R.v = v / 10; },
  quick: R => [R.fuel >= 3 ? { v: `v = ${fmt(R.v)} км/с  ·  ${PL[R.mission].name}`, step: d => { R.v = Math.max(.5, Math.min(12, Math.round((R.v + d * .1) * 10) / 10)); } } : { v: `скорость: заправь ракету ${R.fuel}/3`, step: null, why: 'Сначала заправь ракету тремя баллонами' }],
  life: 'Спутники на низкой орбите летают почти с первой космической скоростью: МКС делает круг вокруг Земли примерно за 90 минут при скорости около 7,7 км/с. Чем выше орбита, тем меньше нужная скорость: спутники GPS летят примерно 3,9 км/с.',
  simple: 'В игре нет атмосферы и вращения планеты, а орбита считается низкой (у самой поверхности). Настоящие ракеты набирают скорость постепенно, а не одним толчком.',
  readouts(R) { const e = G.$('vv'); if (e) e.textContent = `v = ${fmt(R.v)} км/с`; },
  run(R) {
    if (R.fuel < 3) return `Заправь ракету: топливо ${R.fuel} из 3`;
    R.orb = { phase: 'lift', t: 0, k: R.v / PL[R.mission].v1, trail: [], x: 0, y: -R0, vx: 0, vy: 0, crash: false, gone: false, ct: 0, end: 0 };
    G.sfx.ignition(); return true;
  },
  simUpdate(R, dt) {
    const o = R.orb; o.t += dt;
    if (o.phase === 'lift') { if (o.t > .9) { o.phase = 'fly'; o.t = 0; o.vx = o.k * V0; } return null; }
    if (!o.crash && !o.gone) {
      for (let s = 0; s < 10; s++) {
        const h = dt / 10, r = Math.hypot(o.x, o.y), a = GM / (r * r * r);
        o.vx -= o.x * a * h; o.vy -= o.y * a * h; o.x += o.vx * h; o.y += o.vy * h;
        const r2 = Math.hypot(o.x, o.y);
        if (r2 <= RP) { o.crash = true; o.cxp = o.x; o.cyp = o.y; G.sfx.zap(); break; }
        if (r2 > 420) { o.gone = true; break; }
      }
      if (o.trail.length < 900) o.trail.push([o.x, o.y]);
    } else o.ct += dt;
    const out = orbOut(o.k), long = out === 1 ? 2.6 : out === 2 ? 3.8 : 2.2;
    if (!(o.crash && o.ct > .7) && !(o.gone && o.ct > .3) && o.t < long) return null;
    R.seen[out] = true;
    const msg = ['Слишком медленно: спутник упал на планету.', '', 'Слишком быстро: орбита вытянулась. Нужна круговая.', 'Скорость больше второй космической: спутник улетел навсегда!'][out];
    if (out === 1 && R.mission === 0) { R.done[0] = R.v; R.mission = 1; R.fails = 0; return { next: true, out, msg: `Орбита вокруг Земли! v = ${fmt(R.v)} км/с. Теперь Марс: там g и радиус меньше.` }; }
    if (out === 1) { R.done[1] = R.v; return { ok: true, out }; }
    return { ok: false, out, msg };
  },
  hint: R => R.mission === 0
    ? (R.fails >= 3 ? SP + ': для Земли попробуй около 8 км/с.' : R.fails >= 2 ? SP + ': падает — значит медленно, улетает — быстро. Ищи середину.' : '')
    : (R.fails >= 3 ? SP + ': скорость круговой орбиты v = √(g·R). Радиус переведи в метры: 3390 км = 3 390 000 м.' : R.fails >= 1 ? SP + ': у Марса g и R меньше, чем у Земли. Значит, и скорость нужна меньше.' : ''),
  reset(R) { R.orb = null; },
  drawUnder: spaceDraw,
  objects: R => [...itemObjects(R), [10 * T + 13, () => rocketDraw(R)]],
  lights: R => { const L = [[PCX, PCY, 45, 'rgba(150,177,184,.08)']]; if (R.orb && R.orb.phase === 'lift') L.push([C(10), 10 * T + 13 - R.orb.t * R.orb.t * 260, 40, 'rgba(255,150,60,.5)']); return L; },
  page(R) {
    const [e, m] = R.done;
    return `<h3>Закон 6. Первая космическая скорость</h3><p>Чтобы летать вокруг планеты по кругу и не падать, нужна скорость <b class="m">v₁</b>. Она зависит от силы тяжести g и радиуса планеты R.</p><div class="fml">v₁ = √(g · R)</div><p>Медленнее — спутник падает. Быстрее — орбита вытягивается. Если скорость больше <b>второй космической <span class="m">v₂ = √2 · v₁</span></b> (у Земли 11,2 км/с), спутник улетает навсегда.</p><div class="mine"><b>Что сделал ты:</b><br>Земля: орбита при v = ${fmt(e)} км/с (точно: 7,9 км/с)<br>Марс: орбита при v = ${fmt(m)} км/с (точно: 3,5 км/с)${R.seen[3] ? '<br>А ещё ты разогнался до второй космической и отправил спутник в дальний космос.' : ''}</div>`;
  }
};

G.ROOMS = [R2, RG, R1, R3, R4, R5, R6];   // трение, гравитация, рычаг, магнит, Ом, экзамен, космос
}
