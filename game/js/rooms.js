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
const NAME = { sand: 'мешок песка', magnet: 'магнит', battery: 'батарейку' };
const BAG = { sand: 'Мешков', magnet: 'Магнитов', battery: 'Батареек' };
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
  map: [TOP, F, "#pppppppppbbppppppppppp#", "#pppppppppbbppppppppppp#", F, PIL, F, F, "#.....LLLLPAA..........#", F, PIL, F, F, BOT],
  start: [3, 12],
  intro: [[SP, 'Ты внутри учебника физики. Отсюда выходят, только открыв его законы.'], [SP, 'Мост рухнул в пропасть. Его поднимает рычаг. Найди гири и положи их на бревно.']],
  init: () => ({ w: [{ m: 1, x: C(2), y: 6 * T + 13, slot: 0 }, { m: 2, x: C(21), y: 12 * T + 13, slot: 0 }, { m: 3, x: C(21), y: 4 * T + 13, slot: 0 }], got: [0, 0, 0], carry: -1, lift: 0, ang: -1, stuck: 0, hint: 0 }),
  goal(R) { const n = R.got.filter(Boolean).length; return n < 3 ? `Подними мост рычагом. Гирь найдено: ${n} из 3.` : 'Положи гири на бревно так, чтобы рычаг поднял мост. Мост висит в 2 м от опоры, цифры на бревне — метры от опоры.'; },
  invText: R => R.carry >= 0 ? `В руках: гиря ${R.w[R.carry].m} кг` : '',
  passable: R => R.lift > .95 && moment(R) >= NEED,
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
    // цепь к мосту
    const x0 = C(12), y0 = by, x1 = 11 * T + 10, y1 = 3 * T + 14;
    for (let k = 0; k <= 20; k++) { const t = k / 20; box(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), 1, 1, k % 2 ? '#c7ccd8' : '#7b8294'); }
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
  map: [TOP, F, F, PIL, F, F, F, "#.Siiiiiiiiiiiiiiiiipp.#", F, F, PIL, F, F, BOT],
  start: [11, 12],
  intro: [[SP, 'Пускатель толкает шар по ледяной дорожке. Дверь откроется, если шар остановится на плите.'], [SP, 'По залу разбросаны мешки с песком. Сначала предскажи, что будет, потом запускай.']],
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
  predict: { q: 'где остановится шар?', opts: ['не доедет до плиты', 'на плите', 'улетит в пропасть'] },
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
  predict: { q: 'куда поедет нижний ящик с полюсами?', opts: ['влево', 'вправо', 'не сдвинется'] },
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
  return `<h3>Пульт мотора</h3><p>Ток зависит от двух ручек. Подбери их, выбери предсказание в учебнике и нажми «Запуск».</p>`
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
  predict: { q: 'что сделает платформа?', opts: ['не сдвинется', 'поедет к двери', 'сгорит предохранитель'] },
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
  page: () => '<h3>Экзамен главы сдан!</h3><p>Трение, магнит и закон Ома сработали вместе. Дверь открыта — выходи из учебника.</p>'
};

G.ROOMS = [R1, R2, R3, R4, R5];
}
