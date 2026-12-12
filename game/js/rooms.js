/* Комнаты. Каждая комната — объект с картой и функциями:
   init() — начальное состояние, goal(R) — текст задания, targets(R) — что можно сделать кнопкой E,
   run/simUpdate/reset — эксперимент по кнопке «Запуск», page(R) — страница учебника с числами игрока.
   Символы карты: # стена, T факел, B знамя, D дверь, . пол, o колонна, p пропасть,
   b мост, g место для платформы, i лёд, S пускатель шара, m подставка магнита, s камень,
   H держатель батареек, R резистор, M мотор, K пульт, L/P/A бревно, опора и короткое плечо рычага.
   Цель для кнопки: key 'E' — взять или использовать (по умолчанию), key 'F' — положить или поставить. */
{
const T = G.T, C = G.C, cx = G.cx, SP = 'Дух учебника';
const TOP = "####BT####DD####TB######", BOT = "#####T##########T#######", F = "#......................#", PIL = "#..o................o..#", PIT = "#pppppppppggppppppppppp#";
const box = (x, y, w, h, c) => { cx.fillStyle = c; cx.fillRect(x, y, w, h); };
const fmt = v => String(Math.round(v * 100) / 100).replace('.', ',');

/* ---------- общие предметы ---------- */
const NAME = { sand: 'мешок песка', magnet: 'магнит', battery: 'батарейку', fuel: 'баллон топлива' };
const BAG = { sand: 'Мешков', magnet: 'Магнитов', battery: 'Батареек', fuel: 'Баллонов' };
const item = (kind, tx, ty) => ({ kind, x: C(tx), y: ty * T + 13, taken: false });
function itemTargets(R) {
  return R.items.filter(i => !i.taken).map(i => ({
    x: i.x, y: i.y - 6, r: 15, label: 'взять ' + NAME[i.kind],
    act() {
      i.taken = true; R.inv[i.kind] = (R.inv[i.kind] || 0) + 1; G.sfx.pick();
      const all = R.items.filter(j => j.kind === i.kind).length, got = R.items.filter(j => j.kind === i.kind && j.taken).length;
      G.toast(got < all ? `${BAG[i.kind]} найдено: ${got} из ${all}` : `${BAG[i.kind]} найдено: все ${all}!`);
    }
  }));
}
const itemObjects = R => R.items.filter(i => !i.taken).map(i => [i.y, () => G.drawItem(i.kind, i.x, i.y)]);
const found = (R, k) => R.items.filter(i => i.kind === k && i.taken).length;

/* ---------- шар на дорожке (трение) ---------- */
// cost(клетка) — насколько клетка «съедает» v² на 1 клетку пути (= 2μg). B — v² на старте.
function stopX(cost, B) {
  let rem = B, x = 3;
  while (rem > 1e-9 && x < 23) { const cell = Math.floor(x + 1e-9), c = cost(cell), left = cell + 1 - x; if (c * left >= rem) { x += rem / c; rem = 0; } else { rem -= c * left; x = cell + 1; } }
  return x;
}
const newBall = (cost, B) => ({ x: 3, v2: B, stop: stopX(cost, B), z: 1, phase: 'roll', t: 0, snd: 0, cost, fin: false });
function updBall(b, dt) {
  if (b.fin) return true;
  if (b.phase === 'roll') {
    const v = Math.sqrt(Math.max(b.v2, .25)), dx = v * dt;
    b.v2 -= b.cost(Math.floor(b.x)) * dx; b.x += dx;
    b.snd -= dt; if (b.snd <= 0) { b.snd = .12; G.sfx.roll(); }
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
  if (c.out === 1) { R.plat = Math.min(10, R.plat + dt * 3); if ((c.t % .3) < dt) G.sfx.hum(); if (R.plat >= 10 && c.t > .3) c.fin = true; }
  else if (c.out === 0) { R.plat = 1 + Math.sin(Math.min(c.t, 1.2) / 1.2 * Math.PI) * .35; if (c.t > 1.4) { R.plat = 1; c.fin = true; } }
  else { if (c.t > .5 && !c.z) { c.z = 1; R.spark = .9; G.sfx.zap(); } if (c.t > 1.4) c.fin = true; }
  if (c.fin) R.flow = c.out === 1 ? c.I : 0;
  return c.fin;
}
function wire(R, pts) {
  const on = R.flow > 0;
  cx.strokeStyle = on ? '#f1c40f' : '#6b5a2a'; cx.lineWidth = 2; cx.beginPath();
  pts.forEach(([x, y], i) => i ? cx.lineTo(x * T, y * T) : cx.moveTo(x * T, y * T)); cx.stroke();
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
  box(T, 2 * T + 3, 11 * T, 1, '#4a4f60'); box(T, 3 * T + 12, 11 * T, 1, '#4a4f60');
  const px = Math.round(R.plat * T), py = 2 * T;
  box(px, py, 32, 32, '#140f1f'); box(px + 1, py + 1, 30, 30, '#5c6274'); box(px + 1, py + 1, 30, 2, '#8a90a2');
  box(px + 3, py + 14, 26, 4, '#3d4150'); box(px + 8, py + 15, 4, 2, '#f1c40f'); box(px + 20, py + 15, 4, 2, '#f1c40f');
  [[3, 3], [27, 3], [3, 27], [27, 27]].forEach(([a, b]) => box(px + a, py + b, 2, 2, '#f1c40f'));
  // держатель батареек
  const hx = 6 * T, hy = 8 * T;
  for (let k = 0; k < 4; k++) box(hx + 3 + k * 3, hy + 5, 2, 6, k < R.n ? '#f1c40f' : '#1a1c2c');
  // резистор
  const rx = 14 * T, ry = 8 * T;
  cx.strokeStyle = '#f1c40f'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(rx + 2, ry + 6);
  for (let k = 0; k < 5; k++) cx.lineTo(rx + 4 + k * 2, ry + (k % 2 ? 8 : 4)); cx.lineTo(rx + 14, ry + 6); cx.stroke();
  G.txt(RV[R.ri], rx + 7, ry + 9, '#fff');
  // мотор
  const mx = T + 8, my = 4 * T + 8, a = R.flow > 0 && !G.RM ? G.time * R.flow * 6 : 0;
  for (let k = 0; k < 4; k++) { const ang = a + k * Math.PI / 2; box(Math.round(mx + Math.cos(ang) * 4) - 1, Math.round(my + Math.sin(ang) * 4) - 1, 3, 3, '#c7ccd8'); }
  box(mx - 2, my - 2, 4, 4, '#2b2f3d');
}
function sparkDraw(R) {
  if (R.spark <= 0) return;
  for (let k = 0; k < 14; k++) { const a = Math.random() * 6.28, r = Math.random() * 14; box(Math.round(14 * T + 8 + Math.cos(a) * r), Math.round(8 * T + 8 + Math.sin(a) * r), 1, 1, Math.random() > .5 ? '#fff3a0' : '#ffb347'); }
}
const circuitLights = R => {
  const L = [];
  if (R.flow > 0) L.push([6.5 * T, 6.5 * T, 70, `rgba(241,196,15,${Math.min(.3, R.flow * .15)})`]);
  if (R.spark > 0) L.push([14.5 * T, 8.5 * T, 50, `rgba(255,220,120,${R.spark * .6})`]);
  return L;
};

/* =========================================================
   Комната 1. Рычаг
   ========================================================= */
const BM = 8, BL = 2, NEED = BM * BL, MAXM = 20;
const slotPos = d => ({ x: C(10 - d), y: 8 * T + 12 });
const moment = R => R.w.reduce((s, w) => s + (w.slot ? w.m * w.slot : 0), 0);
const R1 = {
  law: 'lever', title: 'Комната 1. Мост над пропастью',
  guess: { q: 'Одну и ту же гирю можно поставить у опоры или на дальний конец бревна. Где она сильнее поднимет мост?', opts: ['у самой опоры', 'на дальнем конце', 'без разницы'], r: 1, why: 'Чем дальше груз от опоры, тем сильнее он поворачивает рычаг: важно не только «сколько кг», но и «на каком плече».' },
  props: [['shelf', 7, 0], ['window', 13, 0], ['shelf', 19, 0], ['web', 1, 1], ['barrel', 2, 1], ['crate', 3, 1], ['crate', 20, 1], ['barrel', 21, 1], ['plank', 6, 4], ['plank', 17, 4], ['rope', 15, 5], ['crack', 8, 6], ['crate', 22, 7], ['crate', 22, 8], ['barrel', 1, 9], ['crack', 18, 10], ['books', 5, 11], ['candle', 17, 11], ['chest', 12, 12]],
  scroll: [1, 4, '«Дайте мне точку опоры, и я переверну Землю», — говорил Архимед больше 2000 лет назад. Ножницы, плоскогубцы, весло и даже твоя рука в локте — тоже рычаги.'],
  map: [TOP, F, "#pppppppppbbppppppppppp#", "#pppppppppbbppppppppppp#", F, PIL, F, F, "#.....LLLLPAA..........#", F, PIL, F, F, BOT],
  start: [3, 12],
  intro: [[SP, 'Ты внутри учебника физики. Отсюда выходят, только открыв его законы.'], [SP, 'Мост рухнул в пропасть. Его тянет верёвка через блоки, а верёвку — короткое плечо рычага. Найди гири и положи их на бревно.']],
  init: () => ({ w: [{ m: 1, x: C(2), y: 6 * T + 13, slot: 0 }, { m: 2, x: C(21), y: 12 * T + 13, slot: 0 }, { m: 3, x: C(21), y: 4 * T + 13, slot: 0 }], got: [0, 0, 0], carry: -1, lift: 0, ang: -1, stuck: 0, hint: 0 }),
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
        L.push({ x: p.x, y: p.y - 6, r: 13, key: 'F', label: `положить гирю на отметку ${d} м`, act() { const w = R.w[R.carry]; w.slot = d; w.x = p.x; w.y = p.y; R.carry = -1; G.sfx.place(); } });
      }
      const X = G.P.x, Y = G.P.y - 4;
      const near = L.some(t => Math.hypot(t.x - X, t.y - Y) < t.r);
      const c = G.tile(Math.floor(G.P.x / T), Math.floor(G.P.y / T));
      if (!near && !'LPAbp'.includes(c)) L.push({ x: X, y: Y, r: 2, key: 'F', noPrompt: true, label: 'положить гирю на пол', act() { const w = R.w[R.carry]; w.x = G.P.x; w.y = G.P.y + 1; w.slot = 0; R.carry = -1; G.sfx.place(); } });
    }
    return L;
  },
  update(R, dt) {
    const M = moment(R), up = M >= NEED;
    R.ang += ((up ? 1 : -1) - R.ang) * Math.min(1, dt * 5);
    const was = R.lift;
    R.lift += ((up ? 1 : 0) - R.lift) * Math.min(1, dt * 1.6);
    if (up && was < .05 && R.lift >= .05) G.sfx.rise();
    if (up && R.lift > .95 && !R.solved) G.solve();
    if (!R.solved && R.w.every(w => w.slot) && !up) {
      R.stuck += dt;
      if (R.stuck > 8 && R.hint < 1) { R.hint = 1; G.toast(SP + ': тяжёлое ставь подальше от опоры.', 5); }
      if (R.stuck > 20 && R.hint < 2) { R.hint = 2; G.toast(SP + ': каждый шаг от опоры будто умножает вес гири.', 5); }
    } else R.stuck = 0;
  },
  drawUnder(R) {
    // мост
    cx.save(); cx.globalAlpha = .18 + .82 * R.lift;
    for (let ty = 2; ty <= 3; ty++) for (let tx = 10; tx <= 11; tx++) { const x = tx * T, y = ty * T; box(x, y, T, T, '#6e4a25'); box(x + 1, y, T - 2, T, '#a0703f'); for (let k = 3; k < T; k += 4) box(x, y + k, T, 1, '#6e4a25'); }
    box(10 * T, 2 * T, 1, 2 * T, '#4a2e14'); box(12 * T - 1, 2 * T, 1, 2 * T, '#4a2e14');
    cx.restore();
    // бревно рычага
    const by = 8 * T + 5;
    box(6 * T, by - 1, 7 * T, 8, '#3a2414'); box(6 * T + 1, by, 7 * T - 2, 6, '#9b6b3a'); box(6 * T + 1, by, 7 * T - 2, 1, '#b98450');
    for (let x = 6 * T + 5; x < 13 * T; x += 7) box(x, by + 3, 3, 1, '#7d5229');
    const px = 10 * T + 8;
    cx.fillStyle = '#140f1f'; cx.beginPath(); cx.moveTo(px, by - 3); cx.lineTo(px - 7, by + 11); cx.lineTo(px + 7, by + 11); cx.closePath(); cx.fill();
    cx.fillStyle = '#8d93a3'; cx.beginPath(); cx.moveTo(px, by - 1); cx.lineTo(px - 5, by + 10); cx.lineTo(px + 5, by + 10); cx.closePath(); cx.fill();
    // подъёмник: рама с блоками у края пропасти, верёвка идёт к короткому плечу рычага
    const L = R.lift, rope = L > .5 ? '#e8d9a8' : '#9c8a5c', gy = 4 * T + 2, ex = 13 * T + 6, py = by + 3;
    const line = (xa, ya, xb, yb, sag) => { const n = Math.max(Math.abs(xb - xa), Math.abs(yb - ya)); for (let k = 0; k <= n; k++) { const t = k / n; box(Math.round(xa + (xb - xa) * t + (sag || 0) * Math.sin(t * Math.PI)), Math.round(ya + (yb - ya) * t), 1, 1, rope); } };
    const slack = (1 - L) * 3;
    line(10 * T + 2, 4 * T - 1, 10 * T + 2, gy); line(12 * T - 2, 4 * T - 1, 12 * T - 2, gy);  // к углам моста
    box(9 * T + 4, gy - 1, ex - 9 * T - 2, 4, '#3a2414'); box(9 * T + 5, gy, ex - 9 * T - 4, 2, '#8a5a2e');   // перекладина
    box(9 * T + 3, gy - 4, 6, 10, '#140f1f'); box(9 * T + 4, gy - 3, 4, 8, '#6e4a25');                     // левая стойка
    box(ex - 3, gy - 4, 6, 10, '#140f1f'); box(ex - 2, gy - 3, 4, 8, '#6e4a25');                           // правая стойка
    for (const wx of [10 * T + 2, 12 * T - 2, ex]) { box(wx - 2, gy - 1, 5, 5, '#140f1f'); box(wx - 1, gy, 3, 3, '#c7ccd8'); }  // блоки
    line(10 * T + 2, gy + 1, ex, gy + 1);                                                                  // верёвка по перекладине
    line(ex, gy + 3, ex, py - 2, slack);                                                                   // вниз к блоку на полу
    box(ex - 3, py - 3, 7, 7, '#140f1f'); box(ex - 2, py - 2, 5, 5, '#7b8294'); box(ex - 1, py - 1, 3, 3, '#c7ccd8');  // блок на полу
    line(ex - 3, py, C(12), py);                                                                           // к концу рычага
    for (let d = 1; d <= 4; d++) { const x = C(10 - d); box(x, by + 8, 1, 3, '#e8dcff'); G.txt(d, x - 1, by + 13, '#e8dcff'); }
    // плечо моста: 2 м от опоры до цепи
    const dy = by + 15; box(px, dy, C(12) - px + 1, 1, '#f1c40f'); box(px, dy - 2, 1, 5, '#f1c40f'); box(C(12), dy - 2, 1, 5, '#f1c40f'); box(C(12), by + 8, 1, 5, '#f1c40f');
    box(C(11) - 3, dy - 3, 7, 7, '#140f1f'); G.txt(2, C(11) - 1, dy - 2, '#f1c40f');
  },
  tags: R => R.solved ? [] : [{ x: C(11) + 4, y: 9 * T + 9, text: 'плечо моста 2 м', below: true }, { x: C(7), y: 9 * T + 9, text: 'метры от опоры', below: true }],
  objects: R => R.w.filter((w, i) => i !== R.carry).map(w => [w.y, () => G.drawWeight(w.x, w.y, w.m)]),
  carryDraw: (R, x, y) => { if (R.carry >= 0) G.drawWeight(x, y - 1, R.w[R.carry].m); },
  lights: R => R.lift > .02 ? [[11 * T, 3 * T, 44, `rgba(176,124,255,${.35 * R.lift})`]] : [],
  controls: () => `<canvas id="fig" aria-label="Рисунок рычага"></canvas><div class="bars"><div><span>Мост поворачивает</span><i><b id="b1"></b></i></div><div><span>Гири поворачивают</span><i><b id="b2"></b></i></div></div>`,
  panelDraw(R) {
    const fg = G.$('fig'); if (!fg) return;
    const W = fg.clientWidth || 300, H = 170, r = devicePixelRatio || 1;
    if (fg.width !== Math.round(W * r)) { fg.width = Math.round(W * r); fg.height = Math.round(H * r); }
    const f = fg.getContext('2d'); f.setTransform(r, 0, 0, r, 0, 0); f.clearRect(0, 0, W, H);
    const u = Math.min((W - 20) / 7.4, 38), pv = { x: 10 + 2.6 * u, y: 74 }, a = R.ang * .15, ink = '#e8dcff';
    const rp = (d, h) => ({ x: pv.x + Math.cos(a) * d * u - Math.sin(a) * (h || 0), y: pv.y + Math.sin(a) * d * u + Math.cos(a) * (h || 0) });
    const L = rp(-2), bw = Math.min(60, 1.6 * u), by = L.y + 46;
    f.strokeStyle = '#8f78c9'; f.setLineDash([3, 3]); f.lineWidth = 1.5; f.beginPath(); f.moveTo(L.x, L.y); f.lineTo(L.x, by); f.stroke(); f.setLineDash([]);
    f.fillStyle = '#d9b98c'; f.strokeStyle = ink; f.fillRect(L.x - bw / 2, by, bw, 9); f.strokeRect(L.x - bw / 2, by, bw, 9);
    f.fillStyle = 'rgba(0,0,0,.55)'; f.fillRect(0, 132, pv.x - .4 * u, H - 132);
    f.fillStyle = ink; f.font = '8px "Press Start 2P",monospace'; f.textAlign = 'center'; f.fillText('мост 8 кг', L.x, Math.min(by + 24, H - 4));
    f.fillStyle = '#cfd3dc'; f.beginPath(); f.moveTo(pv.x, pv.y + 3); f.lineTo(pv.x - 12, pv.y + 32); f.lineTo(pv.x + 12, pv.y + 32); f.closePath(); f.fill(); f.stroke();
    f.beginPath(); f.moveTo(pv.x - .4 * u, pv.y + 32); f.lineTo(W - 6, pv.y + 32); f.stroke();
    f.fillStyle = '#a897c9'; f.font = '8px "Press Start 2P",monospace'; f.fillText('опора', pv.x, pv.y + 47);
    const dl = rp(-2, 0), dy2 = pv.y - 30; f.strokeStyle = '#f1c40f'; f.lineWidth = 1.5; f.beginPath(); f.moveTo(dl.x, dy2); f.lineTo(pv.x, dy2); f.moveTo(dl.x, dy2 - 4); f.lineTo(dl.x, dy2 + 4); f.moveTo(pv.x, dy2 - 4); f.lineTo(pv.x, dy2 + 4); f.stroke(); f.lineWidth = 1; f.strokeStyle = ink;
    f.fillStyle = '#f1c40f'; f.font = '8px "Press Start 2P",monospace'; f.fillText('2 м', (dl.x + pv.x) / 2, dy2 - 5);
    const p = [rp(-2.3, -4), rp(4.4, -4), rp(4.4, 4), rp(-2.3, 4)];
    f.fillStyle = '#c89a62'; f.beginPath(); p.forEach((q, i) => i ? f.lineTo(q.x, q.y) : f.moveTo(q.x, q.y)); f.closePath(); f.fill(); f.stroke();
    f.fillStyle = ink; f.font = '8px "Press Start 2P",monospace';
    for (let d = 1; d <= 4; d++) { const t1 = rp(d, 4), t2 = rp(d, 9), lb = rp(d, 21); f.beginPath(); f.moveTo(t1.x, t1.y); f.lineTo(t2.x, t2.y); f.stroke(); f.fillText(d + ' м', lb.x, lb.y); }
    for (const w of R.w) { if (!w.slot) continue; const q = rp(w.slot, -4), h = 10 + w.m * 4, ww = Math.min(u * .8, 14 + w.m * 3); f.fillStyle = '#5b6170'; f.fillRect(q.x - ww / 2, q.y - h, ww, h); f.strokeRect(q.x - ww / 2, q.y - h, ww, h); f.fillStyle = '#f1c40f'; f.font = '8px "Press Start 2P",monospace'; f.fillText(w.m + ' кг', q.x, q.y - h - 4); }
    f.textAlign = 'left';
    const b1 = G.$('b1'), b2 = G.$('b2'); if (b1) { b1.style.width = (NEED / MAXM * 100) + '%'; b2.style.width = Math.min(100, moment(R) / MAXM * 100) + '%'; }
  },
  page(R) {
    const on = R.w.filter(w => w.slot).sort((a, b) => b.m - a.m), M = moment(R);
    return `<h3>Закон 1. Правило рычага</h3><p>Рычаг поворачивается туда, где <b>вес × плечо</b> больше. <b>Плечо</b> — это расстояние от опоры до груза.</p><div class="fml">F₁ · l₁ = F₂ · l₂</div><div class="mine"><b>Что сделал ты:</b><br>Мост: ${BM} кг × ${BL} м = ${NEED}<br>Гири: ${on.map(w => `${w.m} кг × ${w.slot} м`).join(' + ')} = ${M}${M > NEED ? `. Это больше ${NEED}, и рычаг перевесил в сторону гирь.` : `. Ровно ${NEED}: рычаг уравновесился.`}</div>`;
  }
};

/* =========================================================
   Комната 2. Трение
   ========================================================= */
const FB = 28.5;                                   // v² шара на старте (в клетках²/с²)
const fcost = (R, cell) => cell >= 3 && cell <= 19 && R.sand[cell] ? 6 : 1;   // песок μ=0,3, лёд μ=0,05 (g=10)
const R2 = {
  law: 'friction', title: 'Комната 2. Скользкий зал',
  guess: { q: 'Шар толкнули по чистому льду, песка нет. Где он остановится?', opts: ['не доедет до плиты', 'на плите', 'улетит в пропасть'], r: 2, why: 'На льду трение очень маленькое, и шар почти не тормозит. Песок увеличивает трение.' },
  props: [['icicle', 2, 0], ['icicle', 7, 0], ['icicle', 13, 0], ['icicle', 19, 0], ['snow', 1, 1], ['crate', 21, 1], ['crate', 22, 1], ['snow', 10, 2], ['snow', 16, 4], ['snow', 22, 4], ['frost', 6, 4], ['barrel', 1, 5], ['frost', 5, 6], ['frost', 14, 6], ['frost', 9, 8], ['frost', 17, 8], ['snow', 8, 11], ['snowman', 7, 12], ['sled', 22, 12]],
  scroll: [22, 11, 'Зимой дороги посыпают песком — ровно как ты сейчас. На мокрой дороге тормозной путь машины примерно в 2 раза длиннее, чем на сухой: трения меньше.'],
  map: [TOP, F, F, PIL, F, F, F, "#.Siiiiiiiiiiiiiiiiipp.#", F, F, PIL, F, F, BOT],
  start: [11, 12],
  intro: [[SP, 'Пускатель толкает шар по ледяной дорожке. Дверь откроется, если шар остановится на плите.'], [SP, 'По залу разбросаны мешки с песком. Насыпь их на лёд и запускай шар кнопкой R — сколько угодно раз.']],
  init: () => ({ items: [item('sand', 5, 2), item('sand', 18, 2), item('sand', 2, 11), item('sand', 12, 12), item('sand', 21, 9)], inv: { sand: 0 }, sand: new Array(24).fill(0), ball: { x: 3, z: 1 } }),
  goal: R => `Останови шар на плите. Мешков найдено: ${found(R, 'sand')} из 5.`,
  invText: R => `Песок в сумке: ${R.inv.sand || 0}`,
  targets(R) {
    if (R.solved) return [];
    const L = itemTargets(R), tx = Math.floor(G.P.x / T), ty = Math.floor(G.P.y / T);
    if (ty >= 6 && ty <= 8 && tx >= 3 && tx <= 19) {
      if (R.sand[tx]) L.push({ x: C(tx), y: 7 * T + 8, r: 24, label: 'забрать песок с клетки', act() { R.sand[tx] = 0; R.inv.sand++; G.sfx.pick(); } });
      else if (R.inv.sand > 0) L.push({ x: C(tx), y: 7 * T + 8, r: 24, key: 'F', label: 'насыпать песок на лёд', act() { R.sand[tx] = 1; R.inv.sand--; G.sfx.place(); } });
    }
    return L;
  },
  run(R) { R.ball = newBall(c => fcost(R, c), FB); return true; },
  simUpdate(R, dt) {
    if (!updBall(R.ball, dt)) return null;
    const s = R.ball.stop, out = s >= 20 ? 2 : s >= 15 && s < 17 ? 1 : 0;
    return { ok: out === 1, out, msg: ['Шар остановился, не доехав до плиты.', '', 'Шар улетел в пропасть.'][out] };
  },
  hint: R => R.fails >= 3 ? SP + ': попробуй ровно 3 мешка перед плитой.' : R.fails >= 2 ? SP + ': на песке шар тормозит в 6 раз сильнее, чем на льду.' : '',
  reset(R) { R.ball = { x: 3, z: 1 }; },
  drawUnder(R) {
    for (let tx = 3; tx <= 19; tx++) if (R.sand[tx]) { const x = tx * T, y = 7 * T; box(x, y, T, T, '#b8924d'); for (let k = 0; k < 6; k++) box(x + ((G.hash(tx, k) * 14) | 0), y + ((G.hash(k, tx) * 14) | 0), 1, 1, '#8a6a32'); }
    const on = R.solved || (R.ball.phase === 'rest' && R.ball.x >= 15 && R.ball.x < 17);
    cx.save(); cx.globalAlpha = .9; G.drawPlate(15, 7, on, 2); cx.restore();
  },
  objects: R => [...itemObjects(R), [7 * T + 14, () => G.drawBall(R.ball.x * T, 7 * T + 8, R.ball.z)]],
  lights: R => R.solved ? [[16 * T, 7.5 * T, 40, 'rgba(176,124,255,.4)']] : [],
  page(R) {
    const n = R.sand.reduce((a, b) => a + b, 0), before = R.sand.slice(0, 15).reduce((a, b) => a + b, 0);
    return `<h3>Закон 2. Трение</h3><p>Сила трения тормозит тело. Она зависит от поверхности: у каждой свой <b>коэффициент трения μ</b>.</p><div class="fml">F = μ · N</div><p>Лёд: μ = 0,05. Песок: μ = 0,3 — тормозит в 6 раз сильнее. Тормозной путь: <b>s = v² / (2μg)</b>.</p><div class="mine"><b>Что сделал ты:</b> насыпал песок на ${n} ${n === 1 ? 'клетку' : n < 5 ? 'клетки' : 'клеток'}, из них ${before} до плиты. Шар остановился ровно на плите.</div>`;
  }
};

/* =========================================================
   Комната 3. Магниты
   ========================================================= */
const R3 = {
  law: 'magnet', title: 'Комната 3. Железный склад',
  guess: { q: 'У ящика сбоку полюс N. К нему поднесли магнит тоже полюсом N. Что будет с ящиком?', opts: ['притянется', 'оттолкнётся', 'ничего'], r: 1, why: 'Одноимённые полюса отталкиваются, разноимённые притягиваются.' },
  props: [['poster', 7, 0], ['shelf', 13, 0], ['poster', 19, 0], ['crate', 1, 1], ['crate', 2, 1], ['barrel', 21, 1], ['crate', 22, 1], ['scrap', 8, 2], ['crack', 12, 3], ['chest', 22, 6], ['barrel', 1, 11], ['scrap', 15, 11], ['barrel', 22, 11], ['gears', 4, 12]],
  scroll: [1, 6, 'Земля — тоже огромный магнит. Стрелка компаса — маленький магнит: она поворачивается вдоль магнитного поля Земли и показывает на север.'],
  map: [TOP, F, F, PIL, F, "#....m............m....#", F, PIL, F, "#.......m........s.m...#", F, F, F, BOT],
  start: [11, 12],
  intro: [[SP, 'Два ящика, две плиты. Верхний ящик железный, у нижнего свои полюса: слева N, справа S.'], [SP, 'Найди два магнита. F — поставить магнит на подставку или повернуть его другим полюсом, E — забрать обратно.']],
  init() {
    const peds = [{ tx: 5, ty: 5, mag: null }, { tx: 18, ty: 5, mag: null }, { tx: 8, ty: 9, mag: null }, { tx: 19, ty: 9, mag: null }];
    const A = { kind: 'iron', x: 13, fx: 13, start: 13, ty: 5, plate: 6, peds: [peds[0], peds[1]] };
    const B = { kind: 'mag', x: 12, fx: 12, start: 12, ty: 9, plate: 16, peds: [peds[2], peds[3]] };
    return { items: [item('magnet', 2, 2), item('magnet', 21, 12)], inv: { magnet: 0 }, peds, crates: [A, B], cs: null };
  },
  goal: R => `Поставь оба ящика на плиты. Магнитов найдено: ${found(R, 'magnet')} из 2.`,
  invText: R => `Магниты в сумке: ${R.inv.magnet || 0}`,
  solidAt: (R, tx, ty) => R.crates.some(c => c.x === tx && c.ty === ty),
  targets(R) {
    if (R.solved) return [];
    const L = itemTargets(R);
    for (const p of R.peds) {
      const t = { x: C(p.tx), y: p.ty * T + 8, r: 24 };
      if (!p.mag && R.inv.magnet > 0) L.push({ ...t, key: 'F', label: 'поставить магнит полюсом N к ящику', act() { p.mag = 'N'; R.inv.magnet--; G.sfx.place(); } });
      if (p.mag) {
        const o = p.mag === 'N' ? 'S' : 'N';
        L.push({ ...t, key: 'F', label: `повернуть магнит полюсом ${o} к ящику`, act() { p.mag = o; G.sfx.blip(); } });
        L.push({ ...t, label: 'забрать магнит', act() { p.mag = null; R.inv.magnet++; G.sfx.pick(); } });
      }
    }
    return L;
  },
  run(R) {
    if (!R.peds.some(p => p.mag)) return 'Сначала поставь магниты на подставки.';
    resetCrates(R.crates); R.cs = { t: 0, steps: 0, wait: 0 }; return true;
  },
  simUpdate(R, dt) {
    if (!stepCrates(R.cs, R.crates, dt)) return null;
    R.cs.wait += dt; if (R.cs.wait < .4) return null;
    const [A, B] = R.crates, okA = A.x === A.plate, okB = B.x === B.plate, out = B.first < 0 ? 0 : B.first > 0 ? 1 : 2;
    const moved = R.crates.some(c => c.x !== c.start);
    const msg = !moved ? 'Ящики не сдвинулись.' : [!okA && 'Железный ящик не на плите.', !okB && 'Ящик с полюсами не на плите.'].filter(Boolean).join(' ');
    return { ok: okA && okB, out, msg };
  },
  hint: R => R.fails >= 3 ? SP + ': одноимённые полюса отталкиваются, разноимённые притягиваются. А железо тянется к любому.' : R.fails >= 2 ? SP + ': посмотри, каким полюсом ящик повёрнут к магниту.' : '',
  reset(R) { resetCrates(R.crates); },
  update(R, dt) { easeCrates(R.crates, dt); },
  drawUnder(R) {
    for (const c of R.crates) G.drawPlate(c.plate, c.ty, c.x === c.plate && (R.solved || (c.stopped && !R.sim)) || R.solved, 1);
    for (const p of R.peds) if (p.mag) {
      const crate = R.crates.find(c => c.peds.includes(p)), facing = Math.sign(crate.start - p.tx);
      G.drawMagnetOn(p.tx, p.ty, p.mag, facing);
      if (R.sim && !G.RM) { const y = p.ty * T + 8, x0 = C(p.tx), x1 = crate.fx * T + 8; for (let x = Math.min(x0, x1) + 8; x < Math.max(x0, x1) - 8; x += 4) if (((x + G.time * 40) | 0) % 8 < 4) box(x, y - 4 + Math.round(Math.sin(x * .3) * 2), 2, 1, '#c9a6ff'); }
    }
  },
  objects: R => [...itemObjects(R), ...R.crates.map(c => [c.ty * T + 15, () => G.drawCrate(c.fx * T, c.ty * T, c.kind)])],
  lights: R => [...R.peds.filter(p => p.mag).map(p => [C(p.tx), p.ty * T + 8, 26, 'rgba(176,124,255,.25)']), ...(R.solved ? R.crates.map(c => [C(c.plate), c.ty * T + 8, 36, 'rgba(176,124,255,.35)']) : [])],
  page(R) {
    const [A, B] = R.crates, pa = A.peds.find(p => p.mag && Math.sign(p.tx - A.plate) < 0), lines = [];
    if (pa) lines.push(`Железный ящик притянулся к полюсу ${pa.mag}: железо тянется к любому полюсу.`);
    for (const p of B.peds) if (p.mag) { const face = p.tx < B.start ? 'N' : 'S'; lines.push(p.mag === face ? `К нижнему ящику ты повернул магнит полюсом ${p.mag}, у ящика с той стороны тоже ${face}. Одноимённые полюса оттолкнулись.` : `К нижнему ящику ты повернул магнит полюсом ${p.mag}, у ящика с той стороны ${face}. Разноимённые полюса притянулись.`); }
    return `<h3>Закон 3. Магнит</h3><p>У магнита два полюса: северный <b>N</b> и южный <b>S</b>.</p><div class="fml">N ↔ S притягиваются · N ↔ N отталкиваются</div><p>Железо не магнит, поэтому его притягивает любой полюс.</p><div class="mine"><b>Что сделал ты:</b><br>${lines.join('<br>')}</div>`;
  }
};

/* =========================================================
   Комната 4. Закон Ома
   ========================================================= */
// Пульт у мотора. Напряжение — сколько батареек в держателе (не больше, чем найдено), сопротивление — 2, 3 или 6 Ом.
function consoleHTML(R) {
  const have = R.n + (R.inv.battery || 0);
  return `<h3>Пульт мотора</h3><p>Ток зависит от двух ручек. Подбери их и нажми «Запуск» (R).</p>`
    + `<p class="q"><b>Напряжение U</b> · каждая батарейка даёт 1,5 В</p><div class="opts" style="align-items:center"><button data-p="u" data-v="-1" ${R.n ? '' : 'disabled'} aria-label="Меньше напряжения">−</button><span class="big">U = ${fmt(R.n * 1.5)} В</span><button data-p="u" data-v="1" ${R.n < Math.min(4, have) ? '' : 'disabled'} aria-label="Больше напряжения">+</button><span class="note">батареек в держателе: ${R.n}, найдено: ${found(R, 'battery')} из 4</span></div>`
    + `<p class="q"><b>Сопротивление R</b></p><div class="opts">${RV.map((v, i) => `<button data-p="r" data-v="${i}" class="${R.ri === i ? 'sel' : ''}">${v} Ом</button>`).join('')}</div>`
    + `<p class="note">Амперметр покажет ток после запуска.${have < 4 ? ' Чтобы поднять напряжение выше, найди ещё батарейки.' : ''}</p>`;
}
function consolePick(R, p, v) {
  if (p === 'u') { if (+v > 0 && R.inv.battery > 0 && R.n < 4) { R.n++; R.inv.battery--; } else if (+v < 0 && R.n > 0) { R.n--; R.inv.battery++; } }
  if (p === 'r') R.ri = +v;
}
const R4 = {
  law: 'ohm', title: 'Комната 4. Тёмная мастерская',
  guess: { q: 'В цепь вставили больше батареек, сопротивление то же. Ток станет…', opts: ['больше', 'меньше', 'таким же'], r: 0, why: 'Больше батареек — больше напряжение U, а ток I = U / R растёт вместе с ним.' },
  props: [['shelf', 7, 0], ['gearsign', 13, 0], ['shelf', 19, 0], ['crate', 22, 4], ['crate', 22, 5], ['bench', 17, 6], ['bench', 18, 6], ['gears', 9, 6], ['comp', 21, 7], ['rope', 4, 9], ['lamp', 8, 11], ['lamp', 16, 11], ['barrel', 1, 12], ['scrap', 19, 12]],
  scroll: [22, 12, 'Георг Ом открыл свой закон в 1827 году, и сначала учёные ему не поверили. Теперь в его честь названа единица сопротивления — ом.'],
  map: [TOP, F, PIT, PIT, "#M..K..................#", F, F, F, "#.....H.......R........#", F, PIL, F, F, BOT],
  start: [11, 12],
  intro: [[SP, 'Платформу через пропасть двигает мотор. Собери батарейки: F — вставить в держатель, E — вынуть.'], [SP, 'Рядом с мотором стоит пульт. На нём меняют напряжение и сопротивление. Слабый ток мотор не сдвинет, а сильный сожжёт предохранитель.']],
  init: () => ({ items: [item('battery', 3, 11), item('battery', 20, 5), item('battery', 12, 12), item('battery', 21, 11)], inv: { battery: 0 }, n: 0, ri: 1, plat: 1, flow: 0, spark: 0, lastI: null, c: null }),
  goal: R => `Подгони платформу к двери. Батареек найдено: ${found(R, 'battery')} из 4.`,
  invText: R => `Батарейки в сумке: ${R.inv.battery || 0}`,
  passable: R => R.solved,
  targets(R) {
    if (R.solved) return [];
    const L = itemTargets(R);
    const h = { x: C(6), y: 8 * T + 8, r: 24 };
    if (R.inv.battery > 0 && R.n < 4) L.push({ ...h, key: 'F', label: 'вставить батарейку', act() { R.n++; R.inv.battery--; G.sfx.place(); } });
    if (R.n > 0) L.push({ ...h, label: 'вынуть батарейку', act() { R.n--; R.inv.battery++; G.sfx.pick(); } });
    L.push({ x: C(14), y: 8 * T + 8, r: 24, label: `переключить сопротивление (сейчас ${RV[R.ri]} Ом)`, act() { R.ri = (R.ri + 1) % RV.length; G.sfx.blip(); } });
    L.push({ x: C(4), y: 4 * T + 6, r: 26, label: 'открыть пульт: напряжение и сопротивление', act() { G.panel(() => consoleHTML(R), (p, v) => consolePick(R, p, v)); } });
    return L;
  },
  tags: R => R.solved || R.sim ? [] : [{ x: 5 * T + 2, y: 4 * T + 7, text: '← Пульт (E): напряжение U и сопротивление R', side: true }],
  controls: R => `<div class="grp"><p class="q">Приборы</p><p style="margin:0">Батарейки: ${R.n} × 1,5 В = <b>${fmt(R.n * 1.5)} В</b><br>Сопротивление: <b>${RV[R.ri]} Ом</b><br>Амперметр после запуска: <b>${R.lastI == null ? '—' : fmt(R.lastI) + ' А'}</b></p><p class="note">Напряжение и сопротивление меняются на пульте рядом с мотором: подойди и нажми E.</p></div>`,
  run(R) { if (!R.n) return 'Вставь батарейки в держатель.'; const I = 1.5 * R.n / RV[R.ri]; R.lastI = I; R.c = newCirc(I); return true; },
  simUpdate(R, dt) {
    if (!updCirc(R, R.c, dt)) return null;
    const out = R.c.out;
    return { ok: out === 1, out, msg: ['Мало тока: мотор не тянет платформу.', '', 'Слишком сильный ток: предохранитель сгорел.'][out] };
  },
  hint: R => R.fails >= 3 ? SP + ': мотору нужен ток около 1 ампера.' : R.fails >= 2 ? SP + ': следи за амперметром. Больше батареек — ток сильнее, больше сопротивление — слабее.' : '',
  reset(R) { R.plat = 1; R.flow = 0; },
  update(R, dt) { if (R.spark > 0) R.spark = Math.max(0, R.spark - dt); },
  drawUnder(R) { circuitDraw(R); const x = 4 * T; G.txt('U', x + 3, 4 * T, '#7dff9a'); G.txt('R', x + 9, 4 * T, '#7dff9a'); },
  drawOver: sparkDraw,
  objects: itemObjects,
  lights: circuitLights,
  page(R) {
    const U = R.n * 1.5, Rr = RV[R.ri];
    return `<h3>Закон 4. Закон Ома</h3><p>Ток в цепи растёт вместе с напряжением и падает, когда растёт сопротивление.</p><div class="fml">I = U / R</div><div class="mine"><b>Что сделал ты:</b> ${R.n} батарейки дали U = ${fmt(U)} В, сопротивление R = ${Rr} Ом. Ток I = ${fmt(U)} / ${Rr} = ${fmt(U / Rr)} А — как раз столько, сколько нужно мотору.</div>`;
  }
};

/* =========================================================
   Комната 5. Экзамен главы
   ========================================================= */
const EB = 45;                                     // v² шара: 6,7 м/с при g = 10
const R5 = {
  law: null, title: 'Экзамен главы', openBook: true,
  props: [['board', 6, 0], ['shelf', 13, 0], ['board', 18, 0], ['plant', 17, 4], ['plant', 22, 4], ['books', 21, 8], ['candle', 22, 9], ['chest', 1, 12], ['books', 2, 12], ['desk', 18, 12], ['desk', 20, 12]],
  scroll: [22, 12, 'Физики не верят на слово: каждый закон в учебнике проверен тысячами опытов. Ты только что повторил четыре из них сам.'],
  map: [TOP, F, PIT, PIT, "#M.....................#", F, "#...m..........s.......#", F, "#.....H.......R........#", F, "#.Siiiiiiiiiiiiiiiiipp.#", F, F, BOT],
  start: [12, 12],
  intro: [[SP, 'Экзамен главы. Здесь всё вместе: шар, магнит и мотор платформы.'], [SP, 'Подсказок не будет. Настрой законы в учебнике и нажми «Запуск». Твои прошлые страницы — на вкладках сверху.']],
  init() {
    const ped = { tx: 4, ty: 6, mag: 'S' };
    return { k: 2, pole: 'S', n: 0, ri: 1, plat: 1, flow: 0, spark: 0, ped, crates: [{ kind: 'mag', x: 9, fx: 9, start: 9, ty: 6, plate: 14, peds: [ped] }], ball: { x: 3, z: 1 }, cs: null, c: null, parts: null };
  },
  goal: () => 'Настрой в учебнике все три закона и нажми «Запуск»: шар — на плиту, ящик — на плиту, платформу — к двери.',
  solidAt: (R, tx, ty) => R.crates.some(c => c.x === tx && c.ty === ty),
  passable: R => R.solved,
  controls(R) {
    const lock = id => G.S.pages[id] ? '' : ' <span class="note">(страница ещё не открыта)</span>';
    return `<div class="grp"><p class="q">Закон 2 · Трение · пол дорожки${lock('friction')}</p><div class="row"><input type="range" id="mu" min="1" max="12" step="1" value="${R.k}" data-a="k" aria-label="Коэффициент трения"><span class="val" id="muv">μ = ${fmt(R.k * .05)}</span></div><p class="note">Шар вылетает со скоростью 6,7 м/с, g = 10. Плита в 7–9 м от старта.</p></div>`
      + `<div class="grp"><p class="q">Закон 3 · Магнит · полюс к ящику${lock('magnet')}</p><div class="row"><button data-a="pole" data-v="N" class="${R.pole === 'N' ? 'sel' : ''}">N</button><button data-a="pole" data-v="S" class="${R.pole === 'S' ? 'sel' : ''}">S</button><span class="note">Ящик повёрнут к магниту полюсом N. Ему нужно уехать вправо.</span></div></div>`
      + `<div class="grp"><p class="q">Закон 4 · Ом · мотор платформы${lock('ohm')}</p><div class="row"><input type="range" id="nb" min="0" max="4" step="1" value="${R.n}" data-a="n" aria-label="Число батареек"><span class="val" id="uv">U = ${fmt(R.n * 1.5)} В</span></div><div class="row">${RV.map((v, i) => `<button data-a="ri" data-v="${i}" class="${R.ri === i ? 'sel' : ''}">R = ${v} Ом</button>`).join('')}</div><p class="note">Мотору нужен ток около 1 А.</p></div>`;
  },
  onControl(R, a, v) {
    if (a === 'k') R.k = +v; else if (a === 'n') R.n = +v; else if (a === 'pole') R.pole = v; else if (a === 'ri') R.ri = +v;
    R.ped.mag = R.pole;
  },
  readouts(R) { const a = G.$('muv'), b = G.$('uv'); if (a) a.textContent = `μ = ${fmt(R.k * .05)}`; if (b) b.textContent = `U = ${fmt(R.n * 1.5)} В`; },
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
    const msg = [!okB && (s < 10 ? 'Шар не доехал до плиты: трение слишком большое.' : 'Шар проехал плиту: трения мало.'), !okC && 'Ящик уехал не туда.', !okM && (R.c.out === 0 ? 'Мотору мало тока.' : 'Предохранитель сгорел: ток слишком сильный.')].filter(Boolean).join(' ');
    return { ok: okB && okC && okM, msg };
  },
  hint: R => R.fails >= 3 ? SP + ': открой вкладки учебника сверху — там твои решения из прошлых комнат.' : '',
  reset(R) { resetCrates(R.crates); R.ball = { x: 3, z: 1 }; R.plat = 1; R.flow = 0; },
  update(R, dt) { easeCrates(R.crates, dt); if (R.spark > 0) R.spark = Math.max(0, R.spark - dt); },
  drawUnder(R) {
    circuitDraw(R);
    const bon = R.solved || (R.ball.phase === 'rest' && R.ball.x >= 10 && R.ball.x < 12);
    G.drawPlate(10, 10, bon, 2);
    const c = R.crates[0]; G.drawPlate(14, 6, R.solved || (c.x === 14 && c.stopped && !R.sim), 1);
    G.drawMagnetOn(4, 6, R.pole, 1);
  },
  drawOver: sparkDraw,
  objects: R => [[10 * T + 14, () => G.drawBall(R.ball.x * T, 10 * T + 8, R.ball.z)], ...R.crates.map(c => [c.ty * T + 15, () => G.drawCrate(c.fx * T, c.ty * T, c.kind)])],
  lights: R => [...circuitLights(R), [C(4), 6 * T + 8, 26, 'rgba(176,124,255,.25)']],
  page: () => '<h3>Экзамен главы сдан!</h3><p>Трение, магнит и закон Ома сработали вместе. Но дверь ведёт не наружу… а на космодром.</p>'
};

/* =========================================================
   Комната 6 (бонус). Космодром: первая космическая скорость
   ========================================================= */
const PL = [{ name: 'Земля', g: 9.8, R: 6371, c1: '#2e6fd1', c2: '#3fae5a' }, { name: 'Марс', g: 3.7, R: 3390, c1: '#b5482e', c2: '#d9774a' }];
PL.forEach(p => { p.v1 = Math.sqrt(p.g * p.R * 1000) / 1000; });
const WX = 2 * T, WY = 2 * T, WW = 20 * T, WH = 5 * T, PCX = WX + WW / 2, PCY = WY + WH / 2, RP = 24, R0 = 30;
const V0 = 2 * Math.PI * R0 / 2.4, GM = V0 * V0 * R0;   // круговая орбита у поверхности: один оборот за 2,4 с
const orbOut = k => k < .95 ? 0 : k <= 1.05 ? 1 : k < Math.SQRT2 ? 2 : 3;
const WIN = '#.' + 'W'.repeat(20) + '.#';
function spaceDraw(R) {
  const P = PL[R.mission], t = G.time;
  box(WX - 3, WY - 1, WW + 6, WH + 4, '#07040d'); box(WX - 2, WY, WW + 4, WH + 2, '#5a3d8a');
  cx.save(); cx.beginPath(); cx.rect(WX, WY + 1, WW, WH); cx.clip();
  box(WX, WY, WW, WH + 2, '#04020a');
  for (let k = 0; k < 70; k++) { const hx = G.hash(k, 7), hy = G.hash(3, k), tw = G.RM ? 1 : (Math.sin(t * 2 + k) + 1) / 2; box(WX + ((hx * WW) | 0), WY + 1 + ((hy * WH) | 0), 1, 1, tw > .5 ? '#ffffff' : '#7a6aa8'); }
  // целевая орбита
  for (let a = 0; a < 6.28; a += .2) box(Math.round(PCX + Math.cos(a) * R0), Math.round(PCY + Math.sin(a) * R0), 1, 1, 'rgba(241,196,15,.5)');
  // планета
  cx.fillStyle = 'rgba(160,200,255,.18)'; cx.beginPath(); cx.arc(PCX, PCY, RP + 3, 0, 7); cx.fill();
  cx.fillStyle = P.c1; cx.beginPath(); cx.arc(PCX, PCY, RP, 0, 7); cx.fill();
  cx.fillStyle = P.c2; for (let k = 0; k < 7; k++) { const a = G.hash(k, R.mission + 1) * 6.28, r = G.hash(R.mission + 2, k) * RP * .75; cx.beginPath(); cx.arc(PCX + Math.cos(a) * r, PCY + Math.sin(a) * r, 3 + G.hash(k, k) * 5, 0, 7); cx.fill(); }
  cx.fillStyle = 'rgba(0,0,0,.35)'; cx.beginPath(); cx.arc(PCX + 7, PCY + 5, RP, 0, 7); cx.arc(PCX, PCY, RP, 0, 7, true); cx.fill();
  // спутник и след
  const o = R.orb;
  if (o && o.phase !== 'lift') {
    cx.fillStyle = '#c9a6ff'; o.trail.forEach(([x, y], i) => { if (i % 2 === 0) cx.fillRect(Math.round(PCX + x), Math.round(PCY + y), 1, 1); });
    if (!o.crash && !o.gone) { const x = Math.round(PCX + o.x), y = Math.round(PCY + o.y); box(x - 1, y - 1, 3, 3, '#ffffff'); box(x - 4, y, 3, 1, '#4fa3ff'); box(x + 2, y, 3, 1, '#4fa3ff'); }
    if (o.crash) for (let k = 0; k < 10; k++) { const a = G.hash(k, 9) * 6.28, r = Math.min(1, o.ct * 3) * (4 + G.hash(9, k) * 6); box(Math.round(PCX + o.cxp + Math.cos(a) * r), Math.round(PCY + o.cyp + Math.sin(a) * r), 1, 1, k % 2 ? '#ffb347' : '#fff3a0'); }
  }
  cx.restore();
}
function rocketDraw(R) {
  const x = C(10), base = 10 * T + 13, o = R.orb, lift = o && o.phase === 'lift' ? o.t * o.t * 260 : o ? 999 : 0;
  if (lift > 300) return;
  const y = Math.round(base - lift);
  if (lift > 0) { const f = G.RM ? 0 : (G.time * 20 | 0) % 2; box(x - 3, y, 6, 4 + f * 2, '#ff6b2b'); box(x - 2, y, 4, 3 + f, '#fff3a0'); }
  box(x - 5, y - 24, 10, 22, '#140f1f'); box(x - 4, y - 22, 8, 20, '#e8e8f0'); box(x - 4, y - 22, 2, 20, '#ffffff');
  box(x - 3, y - 27, 6, 4, '#140f1f'); box(x - 2, y - 27, 4, 4, '#c0392b'); box(x - 1, y - 29, 2, 2, '#c0392b');
  box(x - 2, y - 17, 4, 4, '#140f1f'); box(x - 1, y - 16, 2, 2, '#4fa3ff');
  box(x - 8, y - 8, 4, 7, '#c0392b'); box(x + 4, y - 8, 4, 7, '#c0392b');
  if (!lift) for (let k = 0; k < 3; k++) box(x - 4 + k * 3, y - 5, 2, 2, k < R.fuel ? '#5fe08a' : '#2b2f3d');
}
const R6 = {
  law: 'orbit', title: 'Бонус. Космодром',
  guess: { q: 'Спутник запустили вбок от планеты, но слишком медленно. Что с ним будет?', opts: ['упадёт на планету', 'полетит по кругу', 'улетит навсегда'], r: 0, why: 'Если скорость меньше первой космической, сила тяжести загибает путь сильнее, чем изгибается планета, — и спутник падает.' },
  props: [['window', 7, 0], ['window', 14, 0], ['window', 19, 0], ['comp', 7, 9], ['comp', 16, 9], ['tank', 1, 8], ['tank', 22, 10], ['crate', 1, 12], ['lamp', 13, 12], ['crate', 22, 12]],
  scroll: [22, 7, 'Первый искусственный спутник Земли запустили 4 октября 1957 года с космодрома Байконур — он в Казахстане! Спутник летел со скоростью около 8 км/с.'],
  map: [TOP, F, WIN, WIN, WIN, WIN, WIN, F, F, "#............K.........#", "#.........X............#", F, F, BOT],
  start: [5, 12],
  intro: [[SP, 'Бонус! Дверь экзамена вела не наружу, а на космодром.'], [SP, 'Собери баллоны с топливом и заправь ракету кнопкой F. Скорость запуска задаётся в учебнике: подойди к пульту полёта или нажми Tab.'], [SP, 'Задача — вывести спутник на круговую орбиту. Сначала вокруг Земли, потом вокруг Марса.']],
  init: () => ({ items: [item('fuel', 3, 11), item('fuel', 21, 8), item('fuel', 17, 12)], inv: { fuel: 0 }, fuel: 0, v: 3, mission: 0, done: [null, null], orb: null, seen: {} }),
  goal: R => R.fuel < 3 ? `Заправь ракету: топливо ${R.fuel} из 3. Баллонов найдено: ${found(R, 'fuel')} из 3.` : `Миссия ${R.mission + 1} из 2: круговая орбита вокруг планеты ${PL[R.mission].name}. Подбери скорость в учебнике.`,
  invText: R => `Баллоны в сумке: ${R.inv.fuel || 0}`,
  passable: R => R.solved,
  targets(R) {
    if (R.solved) return [];
    const L = itemTargets(R);
    if (R.inv.fuel > 0 && R.fuel < 3) L.push({ x: C(10), y: 10 * T, r: 26, key: 'F', label: 'заправить ракету', act() { R.fuel++; R.inv.fuel--; G.sfx.place(); G.toast(R.fuel < 3 ? `Топливо: ${R.fuel} из 3` : 'Ракета заправлена! Задай скорость в учебнике'); } });
    L.push({ x: C(13), y: 9 * T + 6, r: 24, label: 'пульт полёта: открыть учебник', act() { G.book.toggle(true); } });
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
  readouts(R) { const e = G.$('vv'); if (e) e.textContent = `v = ${fmt(R.v)} км/с`; },
  run(R) {
    if (R.fuel < 3) return `Заправь ракету: топливо ${R.fuel} из 3`;
    R.orb = { phase: 'lift', t: 0, k: R.v / PL[R.mission].v1, trail: [], x: 0, y: -R0, vx: 0, vy: 0, crash: false, gone: false, ct: 0, end: 0 };
    G.sfx.rise(); return true;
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
  lights: R => { const L = [[PCX, PCY, 60, 'rgba(120,170,255,.18)']]; if (R.orb && R.orb.phase === 'lift') L.push([C(10), 10 * T + 13 - R.orb.t * R.orb.t * 260, 40, 'rgba(255,150,60,.5)']); return L; },
  page(R) {
    const [e, m] = R.done;
    return `<h3>Закон 5. Первая космическая скорость</h3><p>Чтобы летать вокруг планеты по кругу и не падать, нужна скорость <b>v₁</b>. Она зависит от силы тяжести g и радиуса планеты R.</p><div class="fml">v₁ = √(g · R)</div><p>Медленнее — спутник падает. Быстрее — орбита вытягивается. Если скорость больше <b>второй космической v₂ = √2 · v₁</b> (у Земли 11,2 км/с), спутник улетает навсегда.</p><div class="mine"><b>Что сделал ты:</b><br>Земля: орбита при v = ${fmt(e)} км/с (точно: 7,9 км/с)<br>Марс: орбита при v = ${fmt(m)} км/с (точно: 3,5 км/с)${R.seen[3] ? '<br>А ещё ты разогнался до второй космической и отправил спутник в дальний космос.' : ''}</div>`;
  }
};

G.ROOMS = [R1, R2, R3, R4, R5, R6];
}
