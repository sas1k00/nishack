/* Параграф. Подземелье законов — ядро: экран, графика, звук, ввод, окна.
   Всё общее лежит в объекте G. Комнаты — в rooms.js, порядок игры — в main.js. */
const G = window.G = {};
{
const T = 16, MW = 24, MH = 14, VW = MW * T, VH = MH * T;
Object.assign(G, { T, MW, MH, VW, VH, time: 0, ui: null, playing: false, fadeA: 0 });
const $ = G.$ = id => document.getElementById(id);
const RM = G.RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const cv = $('g'), cx = G.cx = cv.getContext('2d');
// Холст растягивается на всё окно: комната 384×224 в центре, по краям — стены подземелья.
G.OX = 0; G.OY = 0; G.CW = VW; G.CH = VH;
G.resize = () => {
  const a = Math.max(.3, innerWidth / Math.max(1, innerHeight));
  let OX = 0, OY = 0;
  if (a > VW / VH) OX = Math.ceil((VH * a - VW) / 2); else OY = Math.ceil((VW / a - VH) / 2);
  if (OX === G.OX && OY === G.OY && cv.width === VW + 2 * OX) return false;
  G.OX = OX; G.OY = OY; G.CW = VW + 2 * OX; G.CH = VH + 2 * OY;
  cv.width = G.CW; cv.height = G.CH; cx.imageSmoothingEnabled = false;
  return true;
};
G.resize();
addEventListener('resize', () => { if (G.resize() && G.room) G.bake(); });
G.C = t => t * T + 8;                       // центр клетки в пикселях
G.hash = (a, b) => { let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/* ---------- спрайты ---------- */
const PAL = { k: '#140f1f', r: '#c0392b', R: '#7d1f1a', s: '#f0c09a', y: '#f1c40f' };
G.spr = rows => {
  const c = document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length;
  const x = c.getContext('2d');
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (PAL[ch]) { x.fillStyle = PAL[ch]; x.fillRect(i, j, 1, 1); } }));
  return c;
};
const BODY = ["....kkkk....", "...krrrrk...", "..krrrrrrk..", ".krrRRRRrrk.", ".krRssssRrk.", ".krskssksrk.", ".krRssssRrk.", "..krrRRrrk..", ".krrrrrrrrk.", ".kRrryyrrRk.", ".kRrrrrrrRk.", "..kRrrrrRk.."];
G.HERO = [G.spr([...BODY, "..kRk..kRk..", "..kkk..kkk.."]), G.spr([...BODY, "...kRkkRk...", "...kkkkkk..."])];

/* ---------- пиксельный шрифт 3×5 ---------- */
const FONT = { '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001', '5': '111100111001111', '6': '111100111101111', '7': '111001001001001', '8': '111101111101111', '9': '111101111001111', 'E': '111100111100111', 'F': '111100111100100', 'N': '101111111101101', 'S': '111100111001111', 'U': '101101101101111', 'R': '110101110101101', 'П': '111101101101101', 'У': '101101111001111', 'Л': '011101101101101', 'Ь': '100100111101111', 'Т': '111010010010010', 'A': '010101111101101' };
G.txt = (s, x, y, col) => {
  cx.fillStyle = col;
  [...String(s)].forEach((ch, n) => { const f = FONT[ch]; if (!f) return; for (let k = 0; k < 15; k++) if (f[k] === '1') cx.fillRect(x + n * 4 + k % 3, y + (k / 3 | 0), 1, 1); });
};

/* ---------- звук ---------- */
let ac = null;
G.au = () => { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; } } if (ac && ac.state === 'suspended') ac.resume().catch(() => {}); return ac; };
function tone(f, d, t, v, f2, delay) { if (!ac) return; const n = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain(); o.type = t; o.frequency.setValueAtTime(f, n); if (f2) o.frequency.exponentialRampToValueAtTime(f2, n + d); g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.0001, n + d); o.connect(g).connect(ac.destination); o.start(n); o.stop(n + d); }
function noise(d, v, fr, type) { if (!ac) return; const b = ac.createBuffer(1, Math.ceil(ac.sampleRate * d), ac.sampleRate), c = b.getChannelData(0); for (let i = 0; i < c.length; i++) c[i] = (Math.random() * 2 - 1) * (1 - i / c.length); const s = ac.createBufferSource(); s.buffer = b; const f = ac.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = fr; const g = ac.createGain(); g.gain.value = v; s.connect(f).connect(g).connect(ac.destination); s.start(); }
G.sfx = {
  pick: () => tone(520, .1, 'square', .05, 880),
  place: () => { tone(140, .15, 'square', .06, 70); noise(.1, .07, 600); },
  blip: () => tone(660, .04, 'square', .025),
  step: () => noise(.03, .02, 450),
  rise: () => { noise(.9, .1, 300); tone(110, .8, 'sawtooth', .03, 220); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .18, 'square', .05, 0, i * .11)),
  page: () => noise(.35, .09, 2500, 'bandpass'),
  fail: () => { tone(300, .25, 'sawtooth', .04, 90); },
  zap: () => { noise(.4, .12, 3000, 'highpass'); tone(900, .3, 'square', .03, 60); },
  run: () => tone(330, .12, 'triangle', .05, 660),
  door: () => { noise(.6, .1, 200); tone(80, .5, 'triangle', .05, 50); },
  roll: () => noise(.08, .03, 900, 'bandpass'),
  hum: () => tone(120, .2, 'sawtooth', .02, 140),
  creak: () => { tone(95, .28, 'sawtooth', .025, 70); tone(160, .2, 'triangle', .02, 120, .05); },
  snap: () => { noise(.15, .14, 4000, 'highpass'); tone(500, .12, 'square', .04, 120); },
  crash: () => { noise(.8, .16, 260); tone(70, .6, 'triangle', .07, 35); },
  chime: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, .5, 'sine', .04, 0, i * .09)),
  whoosh: () => noise(.45, .08, 1400, 'bandpass'),
  jump: () => tone(260, .25, 'square', .04, 620),
  heal: () => [392, 523, 659].forEach((f, i) => tone(f, .7, 'sine', .03, 0, i * .15))
};

/* ---------- музыка: генерируется в коде, без файлов ---------- */
// Каждая дорожка — 4 такта по 8 восьмых. bass — нота такта, chord — аккорд для арпеджио (MIDI-номера).
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const TRACKS = {
  calm: { bpm: 72, bass: [45, 41, 48, 43], chord: [[57, 60, 64, 69], [57, 60, 65, 69], [55, 60, 64, 67], [55, 59, 62, 67]], arp: [0, 2, 1, 3, 2, 1, 3, 2], pad: true, hat: false, arpV: .012 },
  dungeon: { bpm: 88, bass: [45, 41, 38, 40], chord: [[57, 60, 64, 69], [57, 60, 65, 72], [57, 62, 65, 69], [56, 59, 64, 68]], arp: [0, 1, 2, 3, 2, 1, 2, 3], pad: false, hat: true, arpV: .014 },
  space: { bpm: 64, bass: [48, 45, 41, 43], chord: [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 67]], arp: [3, -1, 2, -1, 1, -1, 2, 0], pad: true, hat: false, arpV: .011 }
};
const M = G.music = { on: true, track: null, next: 0, step: 0, out: null };
try { M.on = localStorage.getItem('paragraf-music') !== 'off'; } catch (e) {}
function mnote(f, t, d, type, v, out) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.03, d / 4)); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(g).connect(out); o.start(t); o.stop(t + d + .05);
}
function mstep(tr, t, i, sd) {
  const bar = (i >> 3) % 4, st = i % 8, ch = tr.chord[bar], o = M.out;
  if (st === 0) mnote(mtof(tr.bass[bar] - 12), t, sd * 7.5, 'triangle', .05, o);
  if (st === 4 && !tr.pad) mnote(mtof(tr.bass[bar] - 12), t, sd * 3.5, 'triangle', .035, o);
  if (tr.pad && st === 0) ch.slice(0, 3).forEach(m => { mnote(mtof(m), t, sd * 8, 'sine', .012, o); mnote(mtof(m) * 1.003, t, sd * 8, 'sine', .01, o); });
  const a = tr.arp[st]; if (a >= 0) mnote(mtof(ch[a] + 12), t, sd * 1.6, 'square', tr.arpV, o);
  if (tr.hat && st % 2 === 1) { const b = ac.createBuffer(1, 1200, ac.sampleRate), c = b.getChannelData(0); for (let k = 0; k < c.length; k++) c[k] = (Math.random() * 2 - 1) * (1 - k / c.length); const sn = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); sn.buffer = b; f.type = 'highpass'; f.frequency.value = 6000; g.gain.value = .012; sn.connect(f).connect(g).connect(o); sn.start(t); }
  if (st === 7 && bar === 3) mnote(mtof(ch[3] + 24), t, sd * 6, 'sine', .016, o);   // колокольчик в конце круга
}
G.music.play = name => { if (M.track === name) return; M.track = name; M.step = 0; if (ac) M.next = ac.currentTime + .1; };
G.music.toggle = () => {
  M.on = !M.on; try { localStorage.setItem('paragraf-music', M.on ? 'on' : 'off'); } catch (e) {}
  if (M.out) M.out.gain.setTargetAtTime(M.on ? .9 : 0, ac.currentTime, .1);
  return M.on;
};
setInterval(() => {
  if (!ac || ac.state !== 'running' || !M.track) return;
  if (!M.out) { M.out = ac.createGain(); M.out.gain.value = M.on ? .9 : 0; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; M.out.connect(lp).connect(ac.destination); M.next = ac.currentTime + .1; }
  const tr = TRACKS[M.track], sd = 60 / tr.bpm / 2;
  if (M.next < ac.currentTime - .5) M.next = ac.currentTime + .05;
  while (M.next < ac.currentTime + .3) { mstep(tr, M.next, M.step, sd); M.next += sd; M.step++; }
}, 60);

/* ---------- сочность: тряска, частицы, баннер ---------- */
G.parts = []; G.shakeT = 0; G.shakeA = 0; G.banner = null;
G.shake = (a, d) => { if (RM) return; G.shakeA = Math.max(G.shakeA * (G.shakeT > 0 ? 1 : 0), a); G.shakeT = Math.max(G.shakeT, d); };
G.burst = (x, y, n, cols, sp, grav, up) => {
  if (RM) n = Math.min(n, 4);
  for (let k = 0; k < n; k++) { const a = Math.random() * 6.28, v = (sp || 40) * (.4 + Math.random() * .8); G.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (up || 0), life: 0, max: .5 + Math.random() * .6, c: cols[k % cols.length], g: grav == null ? 120 : grav, s: Math.random() > .7 ? 2 : 1 }); }
};
G.showBanner = (text, col) => { G.banner = { text, col: col || '#f1c40f', t: 0 }; };
function drawParts(dt) {
  G.parts = G.parts.filter(p => (p.life += dt) < p.max);
  for (const p of G.parts) { p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; cx.globalAlpha = Math.max(0, 1 - p.life / p.max); box(Math.round(p.x), Math.round(p.y), p.s, p.s, p.c); }
  cx.globalAlpha = 1;
}
function drawBanner(dt) {
  const b = G.banner; if (!b) return;
  b.t += dt; if (b.t > 1.6) { G.banner = null; return; }
  const k = Math.min(1, b.t / .18), sc = b.t < .18 ? .6 + .4 * k + Math.sin(k * Math.PI) * .25 : 1, a = b.t > 1.3 ? 1 - (b.t - 1.3) / .3 : 1;
  cx.save(); cx.globalAlpha = a; cx.translate(VW / 2, VH / 2 - 20); cx.scale(sc, sc);
  cx.font = '16px "Press Start 2P", monospace'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  const w = cx.measureText(b.text).width + 20;
  box(-w / 2 - 2, -16, w + 4, 32, '#07040d'); box(-w / 2, -14, w, 28, '#241838'); box(-w / 2, -14, w, 2, b.col); box(-w / 2, 12, w, 2, b.col);
  cx.fillStyle = '#07040d'; cx.fillText(b.text, 1, 2); cx.fillStyle = b.col; cx.fillText(b.text, 0, 1);
  cx.restore();
}
const zap0 = G.sfx.zap; G.sfx.zap = () => { zap0(); G.shake(4, .4); };


/* ---------- мир рассыпается: фиолетовые трещины и парящие камни, пока закон не открыт ---------- */
// room.stable = true — без трещин. После решения трещины гаснут, камни ложатся на пол, становится светлее.
function makeRift() {
  G.rift = null;
  if (G.room.stable) return;
  const ri = (G.S && G.S.room) || 0, h = (a, b) => G.hash(a + ri * 101, b + ri * 37);
  const floorAt = (x, y) => { const tx = Math.floor(x / T), ty = Math.floor(y / T); return tx > 0 && ty > 0 && tx < MW - 1 && ty < MH - 1 && G.room.map[ty][tx] === '.' && !G.propSolid.has(tx + ',' + ty) && !(G.room.solidAt && G.R && G.room.solidAt(G.R, tx, ty)) && !(G.room.solidAt && G.R && G.room.solidAt(G.R, tx, ty - 1)) && !G.propSolid.has(tx + "," + (ty - 1)); };
  const cracks = [], stones = [], noStones = G.room.side;   // вид сбоку: висящие камни на «полу» выглядели бы странно
  for (let k = 0, tries = 0; k < 7 && tries < 80; tries++) {
    const x0 = T + h(tries, 1) * (VW - 2 * T), y0 = 2 * T + h(2, tries) * (VH - 3 * T);
    if (!floorAt(x0, y0)) continue;
    const pts = [[x0, y0]]; let x = x0, y = y0, a = h(tries, 3) * 6.28;
    for (let s = 0; s < 8; s++) { a += (h(s, tries + 9) - .5) * 1.6; x += Math.cos(a) * (4 + h(tries, s + 4) * 7); y += Math.sin(a) * (3 + h(s + 2, tries) * 5); if (!floorAt(x, y)) break; pts.push([x, y]); }
    if (pts.length < 3) continue;
    const m = pts[pts.length >> 1]; cracks.push({ pts, mx: m[0], my: m[1], ph: h(k, 7) * 6 }); k++;
  }
  for (let k = 0, tries = 0; k < 5 && tries < 60 && !noStones; tries++) {
    const x = T + h(tries, 11) * (VW - 2 * T), y = 2 * T + h(13, tries) * (VH - 3 * T);
    if (!floorAt(x, y) || Math.abs(x - G.P.x) + Math.abs(y - G.P.y) < 40) continue;
    stones.push({ x: Math.round(x), y: Math.round(y), s: 3 + (h(k, 5) * 3 | 0), ph: h(5, k) * 6 }); k++;
  }
  G.rift = { cracks, stones };
}
const riftHeal = () => G.R && G.R.solved ? Math.min(1, G.R.healT || 0) : 0;
function drawCracks(dt) {
  if (!G.rift) return;
  if (G.R && G.R.solved && (G.R.healT || 0) < 1) {
    const was = G.R.healT || 0; G.R.healT = Math.min(1, was + dt * .6);
    if (!RM && Math.random() < .6) { const c = G.rift.cracks[(Math.random() * G.rift.cracks.length) | 0]; if (c) G.burst(c.mx, c.my, 1, ['#e0c8ff', '#b07cff', '#fff3a0'], 12, -40); }
  }
  const a = 1 - riftHeal(); if (a <= 0) return;
  cx.save(); cx.lineCap = 'round';
  for (const c of G.rift.cracks) {
    const p = RM ? .8 : .65 + .35 * Math.sin(G.time * 2.2 + c.ph);
    for (const [w, col, al] of [[3, '#5a2a9c', .45], [1, '#d9b8ff', .9]]) {
      cx.globalAlpha = a * al * p; cx.strokeStyle = col; cx.lineWidth = w; cx.beginPath();
      c.pts.forEach(([x, y], i) => i ? cx.lineTo(Math.round(x) + .5, Math.round(y) + .5) : cx.moveTo(Math.round(x) + .5, Math.round(y) + .5)); cx.stroke();
    }
  }
  cx.restore();
}
function drawStones() {
  if (!G.rift) return;
  const hl = riftHeal();
  for (const s of G.rift.stones) {
    const z = Math.round((1 - hl) * (7 + (RM ? 0 : Math.sin(G.time * 1.6 + s.ph) * 3))), x = s.x, y = s.y - z, r = s.s;
    G.drawShadow(x, s.y + 1, Math.max(3, r * 2 - (z >> 2)));
    if (z > 1) { cx.fillStyle = `rgba(176,124,255,${(.25 * (1 - hl)).toFixed(3)})`; cx.fillRect(x - r, s.y - 1, r * 2, 1); }
    box(x - r - 1, y - r * 2, r * 2 + 2, r * 2, '#140f1f'); box(x - r, y - r * 2 + 1, r * 2, r * 2 - 2, '#5d5470'); box(x - r, y - r * 2 + 1, r * 2 - 1, 1, '#857a9a');
  }
}

/* ---------- сценки в начале комнаты: room.scene(R) → шаги ---------- */
// Шаг: { d: секунды, act(R) — в начале, upd(R, k, dt) — каждый кадр (k от 0 до 1), focus: [x, y, r] — луч света,
//        say: 'реплика учебника' — ждёт E }. Esc или «Пропустить» — сразу к игре.
G.cine = null; G.focusT = null;
const FC = { x: VW / 2, y: VH / 2, r: 300, a: 0 }; let LB = 0;
G.playScene = (steps, done) => {
  G.cine = { steps, i: -1, t: 0, done }; G.ui = { t: 'cine' }; document.body.classList.add('incine');
  cineStep();
};
function cineStep() {
  const c = G.cine; c.i++; c.t = 0;
  if (c.i >= c.steps.length) return cineEnd();
  const s = c.steps[c.i]; if (s.act) s.act(G.R);
  if (s.focus !== undefined) G.focusT = s.focus;
  if (s.say) {
    md.className = 'on dlg cine';
    md.innerHTML = '<div class="box cut"><button class="skip" id="skipScene">Пропустить &gt;&gt;</button><div class="who"></div><p class="say"></p><span class="next">E — дальше</span></div>';
    md.querySelector('.who').textContent = s.who || 'Учебник'; md.querySelector('.say').textContent = s.say;
    $('skipScene').onclick = e => { e.stopPropagation(); G.cineSkip(); }; G.sfx.blip();
  } else { md.className = ''; md.innerHTML = ''; }
}
function cineEnd() {
  const d = G.cine.done; G.cine = null; G.focusT = null; G.closeUI(); document.body.classList.remove('incine'); if (d) d();
}
G.cineUpdate = dt => {
  const c = G.cine; if (!c) return;
  const s = c.steps[c.i]; c.t += dt;
  if (s.upd) s.upd(G.R, s.d ? Math.min(1, c.t / s.d) : 1, dt);
  if (!s.say && c.t >= (s.d || 0)) cineStep();
};
G.cineNext = () => { const c = G.cine; if (!c) return; const s = c.steps[c.i]; if (s.say && c.t < .25) return; if (s.upd) s.upd(G.R, 1, 0); cineStep(); };
G.cineSkip = () => { let n = 0; while (G.cine && n++ < 50) { const s = G.cine.steps[G.cine.i]; if (s && s.upd) s.upd(G.R, 1, 0); cineStep(); } };
function cineDraw(dt) {
  const t = G.focusT, k = Math.min(1, dt * 4);
  if (t) { FC.x += (t[0] - FC.x) * k; FC.y += (t[1] - FC.y) * k; FC.r += (t[2] - FC.r) * k; FC.a += (1 - FC.a) * k; }
  else FC.a += (0 - FC.a) * k;
  if (FC.a > .02) {
    const g = cx.createRadialGradient(FC.x, FC.y, FC.r * .55, FC.x, FC.y, FC.r * 1.4);
    g.addColorStop(0, 'rgba(4,2,8,0)'); g.addColorStop(1, `rgba(4,2,8,${(.78 * FC.a).toFixed(3)})`);
    cx.fillStyle = g; cx.fillRect(-G.OX, -G.OY, G.CW, G.CH);
  }
  LB += ((G.cine ? 1 : 0) - LB) * Math.min(1, dt * 6);
  if (LB > .02) { const h = Math.round(18 * LB); cx.fillStyle = '#000'; cx.fillRect(-G.OX, -G.OY, G.CW, G.OY + h); cx.fillRect(-G.OX, VH - h, G.CW, G.OY + h); }
}

/* ---------- закон открыт: время замедляется, искры собираются в формулу, она становится страницей и улетает в учебник ---------- */
G.fx = null;
G.formulaFX = (text, done) => {
  const pts = [], cols = ['#e0c8ff', '#b07cff', '#fff3a0', '#f1c40f'];
  for (let k = 0; k < (RM ? 0 : 60); k++) { const a = Math.random() * 6.28, r = 70 + Math.random() * 120; pts.push({ x: VW / 2 + Math.cos(a) * r, y: VH / 2 - 14 + Math.sin(a) * r * .7, ox: (Math.random() - .5) * 90, oy: (Math.random() - .5) * 14, d: Math.random() * .35, c: cols[k % 4] }); }
  G.fx = { text, t: 0, done, pts, fired: false }; G.sfx.chime();
};
function bookTarget() {
  const b = $('bookBtn').getBoundingClientRect(), c = cv.getBoundingClientRect();
  if (!b.width || !c.width) return [VW - 20, 0];
  return [(b.left + b.width / 2 - c.left) / c.width * G.CW - G.OX, (b.top + b.height / 2 - c.top) / c.height * G.CH - G.OY];
}
function drawFX(dt) {
  const f = G.fx; if (!f) return;
  f.t += dt; const t = f.t, X0 = VW / 2, Y0 = VH / 2 - 14;
  if (t < 1.1) for (const p of f.pts) {
    const k = Math.min(1, Math.max(0, (t - p.d) / .7)), e = 1 - Math.pow(1 - k, 3);
    cx.globalAlpha = k >= 1 ? Math.max(0, 1 - (t - p.d - .7) * 4) : 1;
    box(Math.round(p.x + (X0 + p.ox - p.x) * e), Math.round(p.y + (Y0 + p.oy - p.y) * e), 2, 2, p.c);
  }
  cx.globalAlpha = 1;
  cx.save(); cx.font = '14px "Press Start 2P", monospace'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  const tw = cx.measureText(f.text).width + 28;
  if (t > .55 && t < 2.1) {
    const a = Math.min(1, (t - .55) / .3), sc = t < 1.8 ? .7 + .3 * Math.min(1, (t - .55) / .25) : 1 - (t - 1.8) / .3 * .85, al = t < 1.8 ? a : 1 - (t - 1.8) / .3;
    cx.globalAlpha = Math.max(0, al); cx.translate(X0, Y0); cx.scale(sc, sc);
    box(-tw / 2, -18, tw, 36, 'rgba(13,8,23,.85)'); box(-tw / 2, -18, tw, 2, '#b07cff'); box(-tw / 2, 16, tw, 2, '#b07cff');
    cx.font = '7px "Press Start 2P", monospace'; cx.fillStyle = '#f1c40f'; cx.fillText('ЗАКОН ОТКРЫТ', 0, -27);
    cx.font = '14px "Press Start 2P", monospace'; cx.shadowColor = '#b07cff'; cx.shadowBlur = 10 + Math.sin(t * 9) * 4; cx.fillStyle = '#f3e8ff'; cx.fillText(f.text, 0, 1);
  }
  cx.restore();
  if (t > 1.8 && t < 2.75) {
    const [bx, by] = bookTarget(), k = Math.max(0, Math.min(1, (t - 2.05) / .7)), e = k * k * (3 - 2 * k);
    const grow = Math.min(1, (t - 1.8) / .25), x = X0 + (bx - X0) * e, y = Y0 + (by - Y0) * e - Math.sin(e * Math.PI) * 40, s = (1 - e * .6) * grow;
    if (!f.whoosh && k > 0) { f.whoosh = true; G.sfx.whoosh(); }
    cx.save(); cx.translate(Math.round(x), Math.round(y)); cx.rotate(e * 6.28 * .5); cx.scale(s, s);
    box(-9, -12, 18, 24, '#140f1f'); box(-8, -11, 16, 22, '#f6ecc8'); for (let r = 0; r < 5; r++) box(-6, -8 + r * 4, r === 0 ? 10 : 12, 1, r === 0 ? '#b07cff' : '#8a7a5c');
    cx.restore();
    if (!RM && Math.random() < .8) G.parts.push({ x, y, vx: 0, vy: 0, life: 0, max: .4, c: '#e0c8ff', g: 0, s: 1 });
  }
  if (t >= 2.75 && !f.fired) {
    f.fired = true; G.fx = null; G.sfx.page();
    const b = $('bookBtn'); b.classList.remove('got'); void b.offsetWidth; b.classList.add('got'); setTimeout(() => b.classList.remove('got'), 1600);
    if (f.done) f.done();
  }
}

/* ---------- карта ---------- */
G.tile = (tx, ty) => (tx < 0 || ty < 0 || tx >= MW || ty >= MH) ? '#' : G.room.map[ty][tx];
const SOLID = '#TBoSmsHRMPpKWX';
G.blocked = (tx, ty) => {
  const c = G.tile(tx, ty);
  if (SOLID.includes(c)) return true;
  if (c === 'D') return !G.R.solved;
  if (c === 'b' || c === 'g') return !(G.room.passable && G.room.passable(G.R, c, tx, ty));
  if (G.propSolid && G.propSolid.has(tx + ',' + ty)) return true;
  return !!(G.room.solidAt && G.room.solidAt(G.R, tx, ty));
};
G.freeAt = (x, y) => [[x - 5, y - 4], [x + 5, y - 4], [x - 5, y + 1], [x + 5, y + 1]].every(([a, b]) => !G.blocked(Math.floor(a / T), Math.floor(b / T))) && !(G.room.blockPx && G.R && G.room.blockPx(G.R, x, y));

/* ---------- отрисовка тайлов ---------- */
const WALLS = '#TBDW';
let X = cx;                                  // куда рисуем: экран или «запечённая» карта
const box = (x, y, w, h, c) => { X.fillStyle = c; X.fillRect(x, y, w, h); };
function floor(x, y, tx, ty) {
  const cols = ['#372c4c', '#33294a', '#3b3051', '#352a4a'];
  for (let k = 0; k < 4; k++) box(x + (k % 2) * 8, y + (k >> 1) * 8, 8, 8, cols[(G.hash(tx * 2 + (k % 2), ty * 2 + (k >> 1)) * 4) | 0]);
  X.fillStyle = '#271f37'; X.fillRect(x, y, T, 1); X.fillRect(x, y, 1, T); X.fillRect(x + 8, y, 1, T); X.fillRect(x, y + 8, T, 1);
  const h = G.hash(tx + 17, ty + 3);
  if (h > .86) box(x + 3 + ((h * 97) % 9 | 0), y + 4 + ((h * 53) % 8 | 0), 2, 1, '#4c6a43');
  else if (h < .1) { box(x + 3, y + 5, 4, 1, '#251c33'); box(x + 6, y + 6, 1, 3, '#251c33'); }
}
function wall(x, y, tx, ty) {
  box(x, y, T, T, '#1a1326');
  for (let r = 0; r < 4; r++) {
    const off = (r + tx) % 2 ? 4 : 0;
    for (let c = -1; c < 2; c++) {
      const bx = x + c * 8 + off, a = Math.max(bx + 1, x), b = Math.min(bx + 8, x + T);
      if (b <= a) continue;
      box(a, y + r * 4 + 1, b - a, 3, G.hash(tx * 3 + c, ty * 5 + r) > .8 ? '#32264c' : '#2b2140');
      box(a, y + r * 4 + 1, b - a, 1, '#3b2e56');
    }
  }
  if (ty < MH - 1 && !WALLS.includes(G.tile(tx, ty + 1))) { box(x, y + 12, T, 4, '#120c1b'); box(x, y + 11, T, 1, '#4a3a6a'); }
}
function pit(x, y, tx, ty) {
  box(x, y, T, T, '#07040d');
  if (!'pbg'.includes(G.tile(tx, ty - 1))) { box(x, y, T, 2, '#2a1640'); box(x, y + 2, T, 2, '#170b26'); }
}
function bakeTile(c, tx, ty) {
  const x = tx * T, y = ty * T;
  if (WALLS.includes(c)) {
    wall(x, y, tx, ty);
    if (c === 'T') { box(x + 6, y + 9, 4, 4, '#5a3d24'); box(x + 7, y + 7, 2, 3, '#3a2616'); }
    if (c === 'B') { box(x + 3, y + 1, 10, 1, '#c9a227'); box(x + 4, y + 2, 8, 11, '#3b1a5c'); box(x + 5, y + 2, 6, 10, '#5a2a86'); box(x + 6, y + 13, 1, 2, '#3b1a5c'); box(x + 9, y + 13, 1, 2, '#3b1a5c'); box(x + 7, y + 5, 2, 2, '#e6d2ff'); box(x + 6, y + 6, 4, 1, '#b08ce0'); box(x + 7, y + 4, 2, 4, '#b08ce0'); }
    if (c === 'D') { box(x, y, T, T, '#0d0817'); box(x, y, T, 2, '#4a3a6a'); }
    return;
  }
  if ('pbg'.includes(c)) { pit(x, y, tx, ty); return; }
  if (c === 'i') { box(x, y, T, T, '#4f6f9c'); box(x, y, T, 1, '#3b5680'); box(x, y + T - 1, T, 1, '#3b5680'); for (let k = 0; k < 3; k++) box(x + 2 + k * 5 + ((G.hash(tx, ty) * 4) | 0) % 3, y + 3 + k * 4, 4, 1, '#7fa3d1'); return; }
  floor(x, y, tx, ty);
  if (c === 'o') { box(x + 2, y + 13, 13, 3, 'rgba(0,0,0,.35)'); box(x + 1, y - 4, 14, 18, '#140f1f'); box(x + 2, y + 1, 12, 12, '#3f3357'); box(x + 2, y - 3, 12, 5, '#5d4e7a'); box(x + 3, y - 3, 10, 1, '#7a6a99'); box(x + 4, y + 3, 2, 9, '#4b3f66'); }
  if (c === 'S') { box(x + 1, y + 2, 14, 12, '#140f1f'); box(x + 2, y + 3, 12, 10, '#4d5366'); for (let k = 0; k < 4; k++) box(x + 4 + k * 2, y + 5, 1, 6, '#9aa3b8'); box(x + 12, y + 6, 2, 4, '#f1c40f'); }
  if (c === 'm') { box(x + 1, y + 2, 14, 13, 'rgba(0,0,0,.35)'); box(x + 2, y + 1, 12, 12, '#140f1f'); box(x + 3, y + 2, 10, 10, '#4b3f60'); box(x + 3, y + 2, 10, 1, '#6a5a85'); box(x + 5, y + 4, 6, 6, '#3a2f4d'); box(x + 6, y + 5, 4, 4, '#4b3f60'); }
  if (c === 's') { box(x + 1, y + 3, 14, 12, '#140f1f'); box(x + 2, y + 4, 12, 10, '#6d6680'); box(x + 3, y + 4, 8, 2, '#8b84a0'); box(x + 9, y + 9, 3, 3, '#5a546b'); }
  if (c === 'H') { box(x + 1, y + 2, 14, 12, '#140f1f'); box(x + 2, y + 3, 12, 10, '#2b2f3d'); }
  if (c === 'R') { box(x + 1, y + 2, 14, 12, '#140f1f'); box(x + 2, y + 3, 12, 10, '#3b2f28'); }
  if (c === 'M') { box(x + 1, y + 1, 14, 14, '#140f1f'); box(x + 2, y + 2, 12, 12, '#4d5366'); }
  if (c === 'X') { box(x - 6, y - 4, 28, 22, '#140f1f'); box(x - 5, y - 3, 26, 20, '#3a3f50'); box(x - 5, y - 3, 26, 1, '#5d6378'); for (let k = 0; k < 6; k++) box(x - 4 + k * 4, y + 15, 2, 1, k % 2 ? '#f1c40f' : '#140f1f'); box(x - 3, y - 1, 2, 2, '#f1c40f'); box(x + 17, y - 1, 2, 2, '#f1c40f'); }
  if (c === 'K') { box(x + 1, y + 12, 15, 4, 'rgba(0,0,0,.35)'); box(x, y - 3, T, 16, '#140f1f'); box(x + 1, y - 2, 14, 14, '#3f4558'); box(x + 1, y - 2, 14, 1, '#6a7188'); box(x + 2, y - 1, 12, 6, '#0b2418'); box(x + 3, y + 7, 3, 3, '#f1c40f'); box(x + 10, y + 7, 3, 3, '#c0392b'); box(x + 2, y + 12, 2, 2, '#140f1f'); box(x + 12, y + 12, 2, 2, '#140f1f'); }
}

/* ---------- декорации: room.props = [[вид, x, y], ...] ---------- */
const PROP_SOLID = 'barrel crate chest snowman sled pot plant bench lamp desk tank comp'.split(' ');
const PROPS = {
  barrel(x, y) { box(x + 2, y + 13, 13, 3, 'rgba(0,0,0,.35)'); box(x + 2, y, 12, 15, '#140f1f'); box(x + 3, y + 1, 10, 13, '#7a4a26'); box(x + 3, y + 1, 10, 2, '#9b6236'); box(x + 3, y + 4, 10, 1, '#3a2414'); box(x + 3, y + 10, 10, 1, '#3a2414'); box(x + 5, y + 1, 1, 13, '#8f5a30'); },
  crate(x, y) { box(x + 1, y + 13, 15, 3, 'rgba(0,0,0,.35)'); box(x + 1, y, 14, 15, '#140f1f'); box(x + 2, y + 1, 12, 13, '#a0703f'); box(x + 2, y + 1, 12, 2, '#c08850'); for (let k = 0; k < 10; k++) { box(x + 3 + k, y + 3 + k, 1, 1, '#6e4a25'); box(x + 12 - k, y + 3 + k, 1, 1, '#6e4a25'); } },
  chest(x, y) { box(x + 1, y + 12, 15, 3, 'rgba(0,0,0,.35)'); box(x + 1, y + 3, 14, 12, '#140f1f'); box(x + 2, y + 4, 12, 10, '#7a3f1f'); box(x + 2, y + 4, 12, 4, '#9b5230'); box(x + 2, y + 8, 12, 1, '#c9a227'); box(x + 7, y + 7, 2, 3, '#f1c40f'); },
  books(x, y) { const c = ['#c0392b', '#2e5fbf', '#3fae5a', '#f1c40f', '#8e44ad']; for (let k = 0; k < 4; k++) { box(x + 3 + (k % 2), y + 11 - k * 3, 10 - k, 3, '#140f1f'); box(x + 4 + (k % 2), y + 11 - k * 3, 8 - k, 2, c[(x + k) % 5]); } },
  plank(x, y) { box(x + 1, y + 9, 12, 3, '#140f1f'); box(x + 2, y + 9, 10, 2, '#8a5a2e'); box(x + 6, y + 4, 3, 9, '#140f1f'); box(x + 6, y + 5, 2, 7, '#6e4a25'); },
  rope(x, y) { X.strokeStyle = '#c9b27a'; X.lineWidth = 1; for (let r = 5; r > 1; r -= 2) { X.beginPath(); X.arc(x + 8, y + 9, r, 0, 7); X.stroke(); } },
  web(x, y) { X.strokeStyle = 'rgba(220,215,235,.35)'; X.lineWidth = 1; X.beginPath(); for (let k = 0; k < 4; k++) { X.moveTo(x, y); X.lineTo(x + 15 * Math.cos(k * .5), y + 15 * Math.sin(k * .5)); } for (const r of [5, 10]) { X.moveTo(x + r, y); for (let k = 1; k < 4; k++) X.lineTo(x + r * Math.cos(k * .5), y + r * Math.sin(k * .5)); } X.stroke(); },
  crack(x, y) { const c = '#1d1529'; box(x + 3, y + 4, 4, 1, c); box(x + 6, y + 5, 1, 4, c); box(x + 7, y + 8, 5, 1, c); box(x + 11, y + 9, 1, 3, c); },
  snow(x, y) { box(x + 1, y + 9, 14, 6, '#cfd8ea'); box(x + 3, y + 6, 10, 4, '#e8eef8'); box(x + 5, y + 5, 5, 2, '#ffffff'); },
  frost(x, y) { for (let k = 0; k < 9; k++) box(x + ((G.hash(x + k, y) * 15) | 0), y + ((G.hash(y, x + k) * 15) | 0), 1, 1, 'rgba(200,225,255,.6)'); },
  snowman(x, y) { box(x + 3, y + 13, 11, 3, 'rgba(0,0,0,.35)'); box(x + 3, y + 6, 10, 9, '#e8eef8'); box(x + 5, y - 1, 6, 7, '#ffffff'); box(x + 6, y + 1, 1, 1, '#140f1f'); box(x + 9, y + 1, 1, 1, '#140f1f'); box(x + 7, y + 3, 3, 1, '#ff8c2b'); box(x + 4, y + 5, 8, 1, '#c0392b'); box(x + 7, y + 8, 1, 1, '#140f1f'); box(x + 7, y + 11, 1, 1, '#140f1f'); },
  sled(x, y) { box(x + 1, y + 12, 14, 2, '#140f1f'); box(x + 2, y + 6, 12, 5, '#140f1f'); box(x + 3, y + 7, 10, 3, '#c0392b'); box(x + 1, y + 13, 14, 1, '#c7ccd8'); },
  scrap(x, y) { box(x + 2, y + 9, 6, 3, '#6f7486'); box(x + 9, y + 7, 4, 5, '#565b6b'); box(x + 5, y + 12, 7, 2, '#959aab'); box(x + 3, y + 6, 2, 2, '#b4b9c7'); },
  pot(x, y) { box(x + 3, y + 12, 11, 3, 'rgba(0,0,0,.35)'); box(x + 3, y + 4, 10, 11, '#140f1f'); box(x + 4, y + 5, 8, 9, '#b0603a'); box(x + 5, y + 3, 6, 2, '#140f1f'); box(x + 4, y + 7, 8, 1, '#d9884f'); },
  plant(x, y) { PROPS.pot(x, y + 3); box(x + 7, y - 2, 2, 8, '#2e7d3a'); box(x + 3, y + 1, 5, 3, '#3fae5a'); box(x + 8, y - 1, 5, 3, '#3fae5a'); box(x + 5, y - 4, 4, 3, '#5fd06a'); },
  bench(x, y) { box(x, y + 13, 16, 3, 'rgba(0,0,0,.35)'); box(x, y + 2, 16, 12, '#140f1f'); box(x + 1, y + 3, 14, 5, '#8a5a2e'); box(x + 1, y + 3, 14, 1, '#b07a44'); box(x + 2, y + 8, 2, 6, '#5a3a1e'); box(x + 12, y + 8, 2, 6, '#5a3a1e'); box(x + 4, y + 1, 5, 2, '#9aa3b8'); box(x + 10, y + 2, 3, 1, '#c0392b'); },
  gears(x, y) { for (const [a, b, r] of [[5, 9, 3], [11, 11, 2], [9, 5, 2]]) { X.fillStyle = '#7b8294'; X.beginPath(); X.arc(x + a, y + b, r + 1, 0, 7); X.fill(); X.fillStyle = '#2b2f3d'; X.beginPath(); X.arc(x + a, y + b, Math.max(1, r - 1), 0, 7); X.fill(); } },
  lamp(x, y) { box(x + 5, y + 13, 7, 3, 'rgba(0,0,0,.35)'); box(x + 7, y - 2, 2, 16, '#140f1f'); box(x + 5, y + 13, 6, 2, '#140f1f'); box(x + 4, y - 6, 8, 5, '#140f1f'); box(x + 5, y - 5, 6, 3, '#fff1b0'); },
  candle(x, y) { box(x + 6, y + 8, 4, 6, '#140f1f'); box(x + 7, y + 9, 2, 5, '#efe6d0'); box(x + 7, y + 6, 2, 3, '#ffb347'); box(x + 7, y + 7, 2, 1, '#fff3a0'); },
  desk(x, y) { box(x, y + 13, 16, 3, 'rgba(0,0,0,.35)'); box(x, y + 3, 16, 9, '#140f1f'); box(x + 1, y + 4, 14, 6, '#9b6b3a'); box(x + 1, y + 4, 14, 1, '#b98450'); box(x + 2, y + 10, 2, 4, '#5a3a1e'); box(x + 12, y + 10, 2, 4, '#5a3a1e'); box(x + 4, y + 5, 6, 3, '#f6ecc8'); },
  tank(x, y) { box(x + 2, y + 13, 13, 3, 'rgba(0,0,0,.35)'); box(x + 3, y - 2, 10, 17, '#140f1f'); box(x + 4, y - 1, 8, 15, '#2fae5a'); box(x + 4, y - 1, 2, 15, '#5fe08a'); box(x + 6, y - 4, 4, 3, '#140f1f'); box(x + 4, y + 5, 8, 2, '#f1c40f'); },
  comp(x, y) { box(x + 1, y + 12, 15, 3, 'rgba(0,0,0,.35)'); box(x, y - 2, 16, 16, '#140f1f'); box(x + 1, y - 1, 14, 14, '#3f4558'); box(x + 2, y, 12, 6, '#0b2418'); for (let k = 0; k < 4; k++) box(x + 3 + k * 3, y + 2 + (k % 2), 2, 1, '#5fe08a'); box(x + 3, y + 9, 2, 2, '#c0392b'); box(x + 7, y + 9, 2, 2, '#f1c40f'); box(x + 11, y + 9, 2, 2, '#4fa3ff'); },
  // на стене (верхний ряд)
  shelf(x, y) { box(x + 1, y + 1, 14, 13, '#140f1f'); box(x + 2, y + 2, 12, 11, '#5a3a1e'); const c = ['#c0392b', '#2e5fbf', '#3fae5a', '#f1c40f', '#8e44ad', '#d9884f']; for (let r = 0; r < 2; r++) { for (let k = 0; k < 5; k++) box(x + 3 + k * 2, y + 3 + r * 5, 2, 4, c[(k + r * 2 + x) % 6]); box(x + 2, y + 7 + r * 5, 12, 1, '#3a2414'); } },
  icicle(x, y) { for (let k = 0; k < 4; k++) { const h = 3 + ((G.hash(x, k) * 5) | 0); box(x + 2 + k * 4, y + 12, 2, h, '#bfe0ff'); box(x + 2 + k * 4, y + 12, 1, h - 1, '#ffffff'); } },
  poster(x, y) { box(x + 2, y + 1, 12, 12, '#140f1f'); box(x + 3, y + 2, 10, 10, '#efe6d0'); box(x + 4, y + 4, 3, 6, '#c0392b'); box(x + 9, y + 4, 3, 6, '#2e5fbf'); box(x + 4, y + 4, 8, 2, '#c0392b'); box(x + 9, y + 4, 3, 2, '#2e5fbf'); },
  board(x, y) { box(x, y + 1, 32, 13, '#5a3a1e'); box(x + 1, y + 2, 30, 11, '#1f3a2a'); const c = 'rgba(240,240,230,.8)'; box(x + 3, y + 4, 6, 1, c); box(x + 11, y + 4, 2, 1, c); box(x + 15, y + 4, 9, 1, c); box(x + 3, y + 7, 12, 1, c); box(x + 17, y + 7, 5, 1, c); box(x + 3, y + 10, 8, 1, c); box(x + 13, y + 10, 10, 1, c); },
  gearsign(x, y) { box(x + 2, y + 1, 12, 12, '#140f1f'); box(x + 3, y + 2, 10, 10, '#4d5366'); X.fillStyle = '#f1c40f'; X.beginPath(); X.arc(x + 8, y + 7, 4, 0, 7); X.fill(); X.fillStyle = '#4d5366'; X.beginPath(); X.arc(x + 8, y + 7, 2, 0, 7); X.fill(); },
  window(x, y) { box(x + 2, y + 1, 12, 12, '#140f1f'); box(x + 3, y + 2, 10, 10, '#0b0620'); box(x + 7, y + 2, 1, 10, '#140f1f'); box(x + 3, y + 6, 10, 1, '#140f1f'); box(x + 4, y + 3, 1, 1, '#ffffff'); box(x + 10, y + 8, 1, 1, '#c9a6ff'); }
};
const PROP_LIGHT = { lamp: [8, -4, 44, 'rgba(255,230,150,.30)'], candle: [8, 7, 26, 'rgba(255,170,80,.30)'], comp: [8, 2, 22, 'rgba(95,224,138,.18)'] };
function bakeProps() {
  G.propSolid = new Set(); G.propLights = [];
  for (const [k, tx, ty] of G.room.props || []) {
    if (!PROPS[k]) continue;
    PROPS[k](tx * T, ty * T);
    if (PROP_SOLID.includes(k)) G.propSolid.add(tx + ',' + ty);
    const l = PROP_LIGHT[k]; if (l) G.propLights.push([tx * T + l[0], ty * T + l[1], l[2], l[3]]);
  }
}
G.bake = () => {
  const c = document.createElement('canvas'); c.width = G.CW; c.height = G.CH;
  X = c.getContext('2d'); X.translate(G.OX, G.OY);
  // стены вокруг комнаты до краёв экрана
  const ex = Math.ceil(G.OX / T), ey = Math.ceil(G.OY / T);
  for (let ty = -ey; ty < MH + ey; ty++) for (let tx = -ex; tx < MW + ex; tx++) if (tx < 0 || ty < 0 || tx >= MW || ty >= MH) wall(tx * T, ty * T, tx, ty);
  X.fillStyle = 'rgba(4,2,8,.45)';
  X.fillRect(-G.OX, -G.OY, G.CW, G.OY); X.fillRect(-G.OX, VH, G.CW, G.OY); X.fillRect(-G.OX, 0, G.OX, VH); X.fillRect(VW, 0, G.OX, VH);
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) bakeTile(G.room.map[ty][tx], tx, ty);
  bakeProps();
  X.setTransform(1, 0, 0, 1, 0, 0); X = cx; G.mapCanvas = c;
  makeRift();
  G.torches = []; G.pits = []; G.doors = [];
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) {
    const ch = G.room.map[ty][tx];
    if (ch === 'T') G.torches.push([tx, ty]);
    if ('pbg'.includes(ch)) G.pits.push([tx, ty]);
    if (ch === 'D') G.doors.push([tx, ty]);
  }
};
function dynamicTiles() {
  const t = G.time;
  for (const [tx, ty] of G.torches) {
    const x = tx * T, y = ty * T, f = RM ? 0 : Math.sin(t * 13 + tx) > .3 ? 1 : 0;
    box(x + 6, y + 3 - f, 4, 5, '#ff6b2b'); box(x + 7, y + 2 - f, 2, 4, '#ffb347'); box(x + 7, y + 5, 2, 2, '#fff3a0');
  }
  for (const [tx, ty] of G.pits) {
    for (let k = 0; k < 2; k++) {
      const h = G.hash(tx * 7 + k, ty * 11), p = RM ? h : (h + t * (.15 + h * .2)) % 1;
      box(tx * T + ((h * 14) | 0), ty * T + 15 - ((p * 15) | 0), 1, 1, p > .7 ? '#3d1f66' : '#6c3aa8');
    }
  }
  if (G.doors.length) {
    const x0 = G.doors[0][0] * T, y0 = G.doors[0][1] * T, w = G.doors.length * T;
    const op = G.R && G.R.solved ? (G.R.doorT || 0) : 0;
    if (G.R && G.R.solved) {
      const g = cx.createLinearGradient(0, y0, 0, y0 + T); g.addColorStop(0, '#000'); g.addColorStop(1, '#3a1d5c');
      cx.fillStyle = g; cx.fillRect(x0 + 1, y0 + 2, w - 2, T - 2);
    }
    if (op < 1) {
      cx.save(); cx.beginPath(); cx.rect(x0, y0 + 2, w, T - 2); cx.clip(); cx.translate(0, -Math.round(op * (T - 2)));
      box(x0 + 1, y0 + 2, w - 2, T - 2, '#4a2f22');
      for (let x = x0 + 4; x < x0 + w - 1; x += 5) box(x, y0 + 2, 1, T - 2, '#33201a');
      box(x0 + 1, y0 + 5, w - 2, 2, '#6b7080'); box(x0 + 1, y0 + 11, w - 2, 2, '#6b7080');
      const lx = x0 + w / 2 - 3, gl = RM ? 0 : (Math.sin(t * 3) + 1) / 2;
      if (!op) { box(lx, y0 + 6, 6, 6, gl > .5 ? '#c79bff' : '#b07cff'); box(lx + 1, y0 + 4, 4, 2, '#b07cff'); box(lx + 2, y0 + 8, 2, 3, '#2a1640'); }
      cx.restore();
    }
    // рамка двери: каменные столбы с золотой каймой, после решения светится
    const open = G.R && G.R.solved, pu = RM ? 1 : (Math.sin(t * 4) + 1) / 2, rim = open ? (pu > .5 ? '#fff3a0' : '#f1c40f') : '#a8850a';
    for (const px of [x0 - 4, x0 + w]) { box(px, y0, 4, T, '#140f1f'); box(px + 1, y0, 2, T - 1, '#6a5a85'); box(px + 1, y0, 1, T - 1, rim); }
    box(x0 - 4, y0, w + 8, 2, '#140f1f'); box(x0 - 3, y0, w + 6, 1, rim);
    if (open) { cx.globalAlpha = .35 + .35 * pu; box(x0, y0 + T, w, 3, '#b07cff'); box(x0 + 2, y0 + T + 3, w - 4, 2, '#7d4fd1'); cx.globalAlpha = 1; }
  }
}
// стрелки к выходу: большая под дверью и маленькая у героя, пока он не дошёл
function doorHint() {
  if (!G.doors.length || !G.R || !G.R.solved || !G.playing || G.ui || G.fx || G.S.phase !== 'play') return;
  const dx = G.doors[0][0] * T + G.doors.length * T / 2, b = RM ? 0 : Math.round(Math.abs(Math.sin(G.time * 4)) * 4), y = T + 5 + b;
  cx.fillStyle = '#140f1f'; cx.beginPath(); cx.moveTo(dx, y - 2); cx.lineTo(dx + 8, y + 7); cx.lineTo(dx + 3, y + 7); cx.lineTo(dx + 3, y + 14); cx.lineTo(dx - 3, y + 14); cx.lineTo(dx - 3, y + 7); cx.lineTo(dx - 8, y + 7); cx.closePath(); cx.fill();
  cx.fillStyle = '#f1c40f'; cx.beginPath(); cx.moveTo(dx, y); cx.lineTo(dx + 6, y + 6); cx.lineTo(dx + 2, y + 6); cx.lineTo(dx + 2, y + 13); cx.lineTo(dx - 2, y + 13); cx.lineTo(dx - 2, y + 6); cx.lineTo(dx - 6, y + 6); cx.closePath(); cx.fill();
  const ax = dx - G.P.x, ay = T + 8 - (G.P.y - 8), d = Math.hypot(ax, ay);
  if (d < 44) return;
  const ux = ax / d, uy = ay / d, r = 17 + (RM ? 0 : Math.sin(G.time * 6) * 2), px = G.P.x + ux * r, py = G.P.y - 8 + uy * r;
  const tri = (k, c) => { cx.fillStyle = c; cx.beginPath(); cx.moveTo(px + ux * (9 + k), py + uy * (9 + k)); cx.lineTo(px - ux * (3 + k) - uy * (4 + k), py - uy * (3 + k) + ux * (4 + k)); cx.lineTo(px - ux * (1 + k), py - uy * (1 + k)); cx.lineTo(px - ux * (3 + k) + uy * (4 + k), py - uy * (3 + k) - ux * (4 + k)); cx.closePath(); cx.fill(); };
  tri(1.5, '#140f1f'); tri(0, '#f1c40f');
}

/* ---------- предметы и объекты ---------- */
G.drawShadow = (x, y, w) => box(Math.round(x - w / 2), Math.round(y - 1), w, 2, 'rgba(0,0,0,.35)');
G.drawWeight = (x, y, m) => {
  x = Math.round(x); y = Math.round(y);
  G.drawShadow(x, y, 12);
  box(x - 3, y - 13, 6, 3, '#140f1f'); box(x - 6, y - 10, 12, 10, '#140f1f');
  box(x - 2, y - 12, 4, 1, '#5b6170'); box(x - 5, y - 9, 10, 8, '#5b6170'); box(x - 5, y - 9, 10, 1, '#7b8294');
  G.txt(m, x - 1, y - 7, '#f1c40f');
};
G.drawItem = (kind, x, y) => {
  x = Math.round(x); y = Math.round(y);
  const bob = RM ? 0 : Math.round(Math.sin(G.time * 3 + x) * 1);
  G.drawShadow(x, y, 10); y += bob;
  if (kind === 'sand') { box(x - 6, y - 10, 12, 10, '#3a2a14'); box(x - 5, y - 9, 10, 8, '#c9a45c'); box(x - 2, y - 12, 4, 3, '#8a6a32'); box(x - 3, y - 6, 1, 1, '#a8853f'); box(x + 2, y - 4, 1, 1, '#a8853f'); }
  if (kind === 'magnet') { box(x - 6, y - 12, 12, 11, '#140f1f'); box(x - 5, y - 11, 10, 3, '#c0392b'); box(x - 5, y - 11, 3, 8, '#c0392b'); box(x + 2, y - 11, 3, 8, '#2e5fbf'); box(x + 2, y - 11, 3, 3, '#2e5fbf'); box(x - 5, y - 4, 3, 2, '#d0d4dc'); box(x + 2, y - 4, 3, 2, '#d0d4dc'); box(x - 2, y - 8, 4, 6, 'rgba(0,0,0,0)'); }
  if (kind === 'fuel') { box(x - 5, y - 13, 10, 13, '#140f1f'); box(x - 4, y - 12, 8, 11, '#2fae5a'); box(x - 4, y - 12, 2, 11, '#5fe08a'); box(x - 2, y - 15, 4, 3, '#140f1f'); box(x - 1, y - 14, 2, 2, '#d0d4dc'); box(x - 2, y - 8, 4, 3, '#0f3d1f'); }
  if (kind === 'crystal') { cx.fillStyle = '#140f1f'; cx.beginPath(); cx.moveTo(x, y - 16); cx.lineTo(x + 6, y - 8); cx.lineTo(x, y); cx.lineTo(x - 6, y - 8); cx.closePath(); cx.fill(); cx.fillStyle = '#9d6bff'; cx.beginPath(); cx.moveTo(x, y - 14); cx.lineTo(x + 4, y - 8); cx.lineTo(x, y - 2); cx.lineTo(x - 4, y - 8); cx.closePath(); cx.fill(); box(x - 1, y - 12, 2, 5, '#e6d2ff'); }
  if (kind === 'battery') { box(x - 4, y - 13, 8, 12, '#140f1f'); box(x - 3, y - 12, 6, 4, '#f1c40f'); box(x - 3, y - 8, 6, 6, '#2b2b33'); box(x - 1, y - 14, 2, 1, '#d0d4dc'); }
};
G.drawBall = (x, y, z) => {
  const r = Math.max(1, 6 * (z == null ? 1 : z));
  if (z == null || z >= 1) { cx.fillStyle = 'rgba(0,0,0,.35)'; cx.beginPath(); cx.ellipse(x, y + 5, 6, 2, 0, 0, 7); cx.fill(); }
  cx.fillStyle = '#140f1f'; cx.beginPath(); cx.arc(x, y, r + 1, 0, 7); cx.fill();
  cx.fillStyle = '#8d93a3'; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill();
  cx.fillStyle = '#d8dce6'; cx.beginPath(); cx.arc(x - r * .35, y - r * .35, r * .35, 0, 7); cx.fill();
};
G.drawCrate = (px, py, kind) => {
  const x = Math.round(px), y = Math.round(py);
  box(x + 1, y + 13, 15, 3, 'rgba(0,0,0,.35)');
  box(x, y, T, T - 1, '#140f1f');
  if (kind === 'iron') { box(x + 1, y + 1, 14, 13, '#6f7486'); box(x + 1, y + 1, 14, 2, '#959aab'); box(x + 2, y + 6, 12, 1, '#565b6b'); [[2, 3], [12, 3], [2, 11], [12, 11]].forEach(([a, b]) => box(x + a, y + b, 2, 2, '#b4b9c7')); }
  else { box(x + 1, y + 1, 7, 13, '#c0392b'); box(x + 8, y + 1, 7, 13, '#2e5fbf'); box(x + 1, y + 1, 14, 2, 'rgba(255,255,255,.25)'); G.txt('N', x + 3, y + 6, '#fff'); G.txt('S', x + 10, y + 6, '#fff'); }
};
G.drawPlate = (tx, ty, on, w) => {
  const x = tx * T, y = ty * T, ww = (w || 1) * T;
  box(x + 1, y + 1, ww - 2, T - 2, '#140f1f'); box(x + 2, y + 2, ww - 4, T - 4, on ? '#7d4fd1' : '#2a2139');
  box(x + 2, y + 2, ww - 4, 1, on ? '#c9a6ff' : '#6c4aa8');
  box(x + ww / 2 - 3, y + 6, 6, 4, on ? '#e6d2ff' : '#4a3a6a');
};
G.drawMagnetOn = (tx, ty, pole, facing) => {
  const x = tx * T, y = ty * T, other = pole === 'N' ? 'S' : 'N', col = p => p === 'N' ? '#c0392b' : '#2e5fbf';
  box(x + 1, y + 4, 14, 8, '#140f1f');
  const fx = facing > 0 ? x + 8 : x + 2, bx = facing > 0 ? x + 2 : x + 8;
  box(fx, y + 5, 6, 6, col(pole)); box(bx, y + 5, 6, 6, col(other));
  G.txt(pole, fx + 1, y + 6, '#fff');
};

/* ---------- игрок ---------- */
G.P = { x: 0, y: 0, z: 0, sc: 1, face: 1, walk: 0, step: 0, moving: false, running: false, puff: 0 };
G.dust = [];
G.updatePlayer = dt => {
  const P = G.P; P.moving = false; if (P.hop > 0) P.hop = Math.max(0, P.hop - dt);
  if (G.room && G.room.move) { G.room.move(G.R, dt); return; }   // комната со своей физикой (вид сбоку)
  if (G.ui || !G.playing || G.fadeA > 0 || (G.R && G.R.sim && G.room.lockMove)) return;
  let vx = G.keys.r - G.keys.l, vy = G.keys.d - G.keys.u, run = !!G.keys.run, left = Infinity;
  const s = G.stick, sm = Math.hypot(s.x, s.y);
  if (s.on && sm > .2) { vx = s.x; vy = s.y; run = run || sm > .85; }   // джойстик до упора — бег
  if (vx || vy) G.goal = null;
  else if (G.goal) { const g = goalStep(dt); if (!g) return; [vx, vy, left] = g; run = G.goal.run; }
  if (!vx && !vy) return;
  P.running = run;
  const L = Math.hypot(vx, vy), sp = Math.min(P.running ? 128 : 74, left / Math.max(dt, 1e-3)); vx = vx / L * sp * dt; vy = vy / L * sp * dt;
  if (vx) { P.face = Math.sign(vx); if (G.freeAt(P.x + vx, P.y)) P.x += vx; }
  if (vy && G.freeAt(P.x, P.y + vy)) P.y += vy;
  P.moving = true; P.walk += dt * (P.running ? 1.7 : 1); P.step -= dt;
  if (!P.running && !RM && Math.random() < dt * 3) G.dust.push({ x: P.x - P.face * 3, y: P.y, t: .15 });
  if (P.step <= 0) { P.step = P.running ? .17 : .3; G.sfx.step(); }
  if (P.running && !RM) { P.puff -= dt; if (P.puff <= 0) { P.puff = .07; G.dust.push({ x: P.x - P.face * 4, y: P.y, t: 0 }); } }
};
G.drawDust = dt => {
  G.dust = G.dust.filter(d => (d.t += dt) < .35);
  for (const d of G.dust) { const k = d.t / .35, r = 1 + Math.round(k * 2); box(Math.round(d.x - r), Math.round(d.y - 1 - k * 4), r * 2, r, `rgba(200,190,220,${.35 * (1 - k)})`); }
};
G.drawPlayer = () => {
  const P = G.P, x = Math.round(P.x), fr = P.moving ? Math.floor(P.walk * 8) % 2 : 0;
  const hop = P.hop > 0 ? Math.round(Math.sin(P.hop / .18 * Math.PI) * 3) : 0, z = Math.round(P.z || 0), y = Math.round(P.y) - hop - z, sc = P.sc == null ? 1 : P.sc;
  if (sc >= 1 && !G.room.side) G.drawShadow(x, Math.round(P.y) + 1, hop || z > 2 ? Math.max(4, 8 - z / 6) : 10);
  cx.save(); if (sc < 1) { cx.globalAlpha = Math.max(0, sc); cx.translate(x, y); cx.scale(sc, sc); cx.translate(-x, -y); }
  if (P.face < 0) { cx.translate(x * 2, 0); cx.scale(-1, 1); }
  cx.drawImage(G.HERO[fr], x - 6, y - 13); cx.restore();
  if (G.room.carryDraw) G.room.carryDraw(G.R, x, y - 13);
};

/* ---------- цели для кнопки E ---------- */
// У цели есть key: 'E' — взять или использовать (по умолчанию), 'F' — положить или поставить.
// Свиток с фактом: room.scroll = [x, y, 'текст']. Читается кнопкой E, счёт в G.S.scrolls.
const scrollOpen = () => G.room && G.room.scroll && G.S && G.S.scrolls && !G.S.scrolls[G.S.room];
G.drawScroll = () => {
  if (!scrollOpen()) return;
  const [tx, ty] = G.room.scroll, x = tx * T + 8, y = ty * T + 12 + (RM ? 0 : Math.round(Math.sin(G.time * 2.5)));
  G.drawShadow(x, ty * T + 13, 10);
  box(x - 6, y - 9, 12, 7, '#140f1f'); box(x - 5, y - 8, 10, 5, '#efe0b8'); box(x - 6, y - 9, 2, 7, '#c9a26a'); box(x + 4, y - 9, 2, 7, '#c9a26a'); box(x - 3, y - 7, 6, 1, '#8a6a3a'); box(x - 3, y - 5, 4, 1, '#8a6a3a'); box(x - 1, y - 3, 2, 3, '#c0392b');
  if (!RM && (G.time * 2 | 0) % 3 === 0) box(x + 5, y - 12, 1, 1, '#fff3a0');
};
function scrollTarget() {
  if (!scrollOpen()) return [];
  const [tx, ty, text] = G.room.scroll;
  return [{ x: tx * T + 8, y: ty * T + 6, r: 16, label: 'прочитать свиток', act() {
    G.S.scrolls[G.S.room] = true; G.sfx.page();
    const n = Object.keys(G.S.scrolls).length, all = G.ROOMS.filter(r => r.scroll).length;
    G.card(`<h3>Свиток ${n} из ${all} · знаешь ли ты?</h3><p>${text}</p>`, 'Закрыть', () => G.toast(`Свитков найдено: ${n} из ${all}`), true);
  } }];
}
G.target = key => {
  if (!G.R || G.R.sim || !G.room) return null;
  const X = G.P.x, Y = G.P.y - 4; let best = null, bd = 1e9;
  for (const t of G.allTargets()) { if ((t.key || 'E') !== key) continue; const d = Math.hypot(t.x - X, t.y - Y); if (d < (t.r || 16) && d < bd) { bd = d; best = t; } }
  return best;
};
G.allTargets = () => (!G.R || G.R.sim || !G.room) ? [] : (G.room.targets ? G.room.targets(G.R) : []).concat(scrollTarget());

/* ---------- нажатие на предмет: дойти до него и взять или поставить ---------- */
// G.goal = { x, y — куда нажали (координаты комнаты), path — клетки пути, run, stuck }
const TAPR = 16;
const tapPick = (g, needReach) => {
  const X = G.P.x, Y = G.P.y - 4; let best = null, bd = 1e9;
  for (const t of G.allTargets()) {
    if (t.noPrompt) continue;
    if (needReach && Math.hypot(t.x - X, t.y - Y) >= (t.r || 16)) continue;
    const d = Math.hypot(t.x - g.x, t.y - g.y) - ((t.key || 'E') === 'F' ? 4 : 0);   // поставить важнее, чем взять
    if (d < TAPR && d < bd) { bd = d; best = t; }
  }
  return best;
};
const doTarget = t => {
  const key = t.key || 'E';
  t.act(); G.refresh(); G.P.hop = .18;
  if (!t.noPrompt) G.burst(t.x, t.y, key === 'F' ? 10 : 8, key === 'F' ? ['#c9b48a', '#8a7a5c', '#e8dcc0'] : ['#fff3a0', '#f1c40f', '#ffffff'], key === 'F' ? 30 : 45, key === 'F' ? 60 : -20, key === 'F' ? 10 : 15);
};
// путь по клеткам (поиск в ширину) до свободной клетки, ближайшей к точке нажатия
function findPath(wx, wy) {
  const sx = Math.floor(G.P.x / T), sy = Math.floor((G.P.y - 2) / T), prev = new Map([[sx + ',' + sy, null]]), q = [[sx, sy]];
  let best = [sx, sy], bd = Math.hypot(G.C(sx) - wx, sy * T + 10 - wy);
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
      if (nx < 0 || ny < 0 || nx >= G.MW || ny >= G.MH || prev.has(k) || G.blocked(nx, ny)) continue;
      prev.set(k, x + ',' + y); q.push([nx, ny]);
      const d = Math.hypot(G.C(nx) - wx, ny * T + 10 - wy); if (d < bd) { bd = d; best = [nx, ny]; }
    }
  }
  const path = []; for (let k = best[0] + ',' + best[1]; k; k = prev.get(k)) { const [x, y] = k.split(',').map(Number); path.unshift([G.C(x), y * T + 10]); }
  path.shift();
  // последний шаг — прямо в точку нажатия, если туда можно встать
  if (G.freeAt(wx, wy + 4) && Math.hypot(G.C(best[0]) - wx, best[1] * T + 10 - wy - 4) < T) path.push([wx, wy + 4]);
  return path;
}
G.tapAt = (clientX, clientY) => {
  if (G.ui || !G.playing || !G.R || G.R.sim || G.fadeA > 0 || G.fx) return;
  const r = cv.getBoundingClientRect(), x = (clientX - r.left) / r.width * G.CW - G.OX, y = (clientY - r.top) / r.height * G.CH - G.OY;
  const g = { x, y };
  const now = tapPick(g, true);
  if (now) { G.goal = null; doTarget(now); return; }
  g.path = findPath(x, y); g.run = g.path.length > 5; g.stuck = 0; g.px = G.P.x; g.py = G.P.y;
  G.goal = g; G.au();
};
// шаг к цели: [dx, dy, сколько осталось до точки] или null, если пришли
function goalStep(dt) {
  const g = G.goal, P = G.P;
  const t = tapPick(g, true);
  if (t) { G.goal = null; doTarget(t); return null; }
  while (g.path.length && Math.hypot(g.path[0][0] - P.x, g.path[0][1] - P.y) < 1.5) g.path.shift();
  if (!g.path.length) { G.goal = null; if (tapPick(g, false)) G.toast('Отсюда не дотянуться. Подойди с другой стороны'); return null; }
  if (Math.hypot(P.x - g.px, P.y - g.py) > .5) { g.px = P.x; g.py = P.y; g.stuck = 0; }
  else if ((g.stuck += dt) > .35) { G.goal = null; return null; }
  const [wx, wy] = g.path[0], dx = wx - P.x, dy = wy - P.y;
  return [dx, dy, Math.hypot(dx, dy)];
}

G.act = key => {
  key = key || 'E';
  if (G.ui) { if (key === 'E') G.uiNext(); return; }
  if (!G.playing || !G.R || G.R.sim) return;
  const t = G.target(key);
  if (t) { G.goal = null; doTarget(t); }
  else if (key === 'F' && G.target('E')) G.toast('F — положить. Взять — клавиша E');
  else if (key === 'E' && G.target('F')) G.toast('E — взять. Положить — клавиша F');
};

/* ---------- свет ---------- */
function lighting() {
  const hl = G.rift ? riftHeal() : 1; cx.save(); cx.fillStyle = `rgba(6,2,14,${(G.rift ? .48 - .16 * hl : .40).toFixed(3)})`; cx.fillRect(-G.OX, -G.OY, G.CW, G.CH);
  cx.globalCompositeOperation = 'lighter';
  const L = [];
  for (const [tx, ty] of G.torches) L.push([G.C(tx), ty === 0 ? 20 : ty * T - 4, 58 + (RM ? 0 : Math.sin(G.time * 9 + tx) * 3), 'rgba(255,150,60,.22)']);
  if (scrollOpen()) L.push([G.room.scroll[0] * T + 8, G.room.scroll[1] * T + 6, 22, 'rgba(255,230,160,.22)']);
  if (G.doors.length) { const dx = G.doors[0][0] * T + G.doors.length * T / 2, pu = RM ? .5 : (Math.sin(G.time * 4) + 1) / 2; if (G.R && G.R.solved) { L.push([dx, 14, 70 + pu * 10, `rgba(176,124,255,${(.4 + .2 * pu).toFixed(3)})`]); L.push([dx, 10, 30, 'rgba(255,240,200,.25)']); } else L.push([dx, 10, 34, 'rgba(176,124,255,.18)']); }
  if (G.room.lights) L.push(...G.room.lights(G.R));
  if (G.propLights) L.push(...G.propLights);
  if (G.rift && hl < 1) for (const c of G.rift.cracks) L.push([c.mx, c.my, 26, `rgba(150,90,255,${(.16 * (1 - hl)).toFixed(3)})`]);
  L.push([G.P.x, G.P.y - 6, 40, 'rgba(255,220,180,.10)']);
  for (const [x, y, r, c] of L) { const g = cx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = g; cx.fillRect(x - r, y - r, r * 2, r * 2); }
  cx.restore();
}
function prompt() {
  if (G.ui || !G.playing || G.fx) return;
  const e = G.target('E'), f = G.target('F'), b = RM ? 0 : Math.round(Math.sin(G.time * 6));
  const badge = (t, k, dx, bg) => { if (!t || t.noPrompt) return; const x = Math.round(t.x) - 5 + dx, y = Math.round(t.y) - 18 + b; box(x - 1, y - 1, 11, 11, '#140f1f'); box(x, y, 9, 9, bg); G.txt(k, x + 3, y + 2, '#140f1f'); };
  const both = e && f && !e.noPrompt && !f.noPrompt && Math.hypot(e.x - f.x, e.y - f.y) < 14;
  badge(e, 'E', both ? -6 : 0, '#fff'); badge(f, 'F', both ? 6 : 0, '#f1c40f');
}
G.render = () => {
  cx.setTransform(1, 0, 0, 1, 0, 0);
  const dt = G.dt || 0;
  if (G.shakeT > 0) G.shakeT = Math.max(0, G.shakeT - dt);
  const sh = G.shakeT > 0 ? G.shakeA * Math.min(1, G.shakeT * 4) : 0, sx = Math.round((Math.random() * 2 - 1) * sh), sy = Math.round((Math.random() * 2 - 1) * sh);
  if (G.R && G.R.solved && (G.R.doorT || 0) < 1) {
    const was = G.R.doorT || 0; G.R.doorT = Math.min(1, was + dt * 1.1);
    if (G.doors.length && Math.random() < .5) G.burst(G.doors[0][0] * T + Math.random() * G.doors.length * T, T + 2, 1, ['#8a7a9c', '#5a4a6c'], 15, 30);
  }
  if (sh) { cx.fillStyle = '#07040d'; cx.fillRect(0, 0, G.CW, G.CH); }
  cx.drawImage(G.mapCanvas, sx, sy);
  cx.translate(G.OX + sx, G.OY + sy);
  dynamicTiles();
  if (G.room.drawUnder) G.room.drawUnder(G.R);
  drawCracks(dt);
  G.drawDust(G.dt || 0);
  const objs = G.room.objects ? G.room.objects(G.R) : [];
  objs.push([G.P.y, G.drawPlayer]);
  if (scrollOpen()) objs.push([G.room.scroll[1] * T + 13, G.drawScroll]);
  objs.sort((a, b) => a[0] - b[0]).forEach(o => o[1]());
  if (G.room.drawOver) G.room.drawOver(G.R);
  drawStones();
  lighting();
  drawParts(dt);
  cineDraw(G.rdt || dt);
  doorHint();
  prompt();
  drawBanner(dt);
  drawFX(G.rdt || dt);
  if (G.fadeA > 0) { cx.fillStyle = `rgba(5,2,10,${G.fadeA})`; cx.fillRect(-G.OX, -G.OY, G.CW, G.CH); }
  cx.setTransform(1, 0, 0, 1, 0, 0);
};

/* ---------- окна, диалоги, подсказки ---------- */
const md = $('modal');
new MutationObserver(() => document.body.classList.toggle('modal-on', md.classList.contains('on'))).observe(md, { attributes: true, attributeFilter: ['class'] });
G.closeUI = () => { G.ui = null; md.className = ''; md.innerHTML = ''; md.onclick = null; };
G.dialog = (lines, done) => { G.ui = { t: 'dlg', lines, i: 0, done }; showLine(); };
function showLine() {
  const [w, s] = G.ui.lines[G.ui.i];
  md.className = 'on dlg';
  md.innerHTML = '<div class="box"><span class="next">E — дальше</span><div class="who"></div><p class="say"></p></div>';
  md.querySelector('.who').textContent = w; md.querySelector('.say').textContent = s; G.sfx.blip();
}
G.uiNext = () => {
  const u = G.ui; if (!u) return;
  if (u.t === 'dlg') { u.i++; if (u.i >= u.lines.length) { G.closeUI(); u.done && u.done(); } else showLine(); }
  else if (u.t === 'cut') G.story.next();
  else if (u.t === 'cine') G.cineNext();
  else if (u.go) u.go();
};
md.addEventListener('click', e => { if (G.ui && (G.ui.t === 'dlg' || G.ui.t === 'cut' || G.ui.t === 'cine') && !e.target.closest('button')) G.uiNext(); });
// lock — сколько секунд окно нельзя закрыть (кнопка показывает обратный отсчёт)
G.card = (html, btn, go, paper, lock) => {
  const until = performance.now() + (lock || 0) * 1000;
  const u = G.ui = { t: 'card', go: () => { if (performance.now() < until) return; G.closeUI(); go && go(); } };
  md.className = 'on card';
  md.innerHTML = `<div class="box${paper ? ' paper' : ''}">${html}<div class="opts"><button id="mbtn">${btn}</button></div></div>`;
  const mb = $('mbtn');
  mb.onclick = () => { G.au(); G.ui && G.ui.go(); };
  if (lock) {
    const tick = () => {
      if (G.ui !== u) return;
      const left = Math.ceil((until - performance.now()) / 1000);
      if (left > 0) { mb.disabled = true; mb.textContent = `${btn} · ${left}`; setTimeout(tick, 200); }
      else { mb.disabled = false; mb.textContent = btn; mb.focus({ preventScroll: true }); }
    };
    tick();
  } else mb.focus({ preventScroll: true });
};
G.ask = (html, opts, done, paper) => {
  G.ui = { t: 'ask' }; md.className = 'on card';
  md.innerHTML = `<div class="box${paper ? ' paper' : ''}">${html}<div class="opts">${opts.map((o, i) => `<button data-i="${i}">${o}</button>`).join('')}</div></div>`;
  md.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { G.au(); G.closeUI(); done(+b.dataset.i); });
};
// Пульт: окно с кнопками, которое остаётся открытым. render() — HTML, кнопки с data-p и data-v вызывают pick(p, v).
G.panel = (render, pick) => {
  G.ui = { t: 'panel', go: () => { G.closeUI(); G.refresh(); } };
  const draw = () => {
    md.className = 'on card';
    md.innerHTML = `<div class="box paper">${render()}<div class="opts"><button id="mbtn">Готово · E</button></div></div>`;
    $('mbtn').onclick = () => G.ui && G.ui.go();
  };
  md.onclick = e => { const b = e.target.closest('[data-p]'); if (!b || b.disabled) return; G.au(); pick(b.dataset.p, b.dataset.v); G.sfx.blip(); draw(); G.refresh(); };
  draw();
};
let tt = 0;
G.toast = (s, sec) => { const t = $('toast'); t.textContent = s; t.classList.add('on'); tt = sec || 3.2; };
G.tickToast = dt => { if (tt > 0) { tt -= dt; if (tt <= 0) $('toast').classList.remove('on'); } };
/* ---------- быстрые настройки опыта: room.quick(R) → [{ v: 'текст', step(d) | null }] ---------- */
// Меняются прямо в комнате (Z −, X +, C — следующая), учебник открывать не нужно.
G.qi = 0;
const qEl = $('quick');
const quickList = () => G.room && G.R && G.room.quick && G.S.phase === 'play' && !G.R.solved ? G.room.quick(G.R) : [];
G.quickStep = d => {
  const L = quickList(); if (!L.length || !G.playing || G.ui) return;
  const q = L[G.qi % L.length]; if (!q.step) { G.toast(q.why || 'Это пока нельзя менять'); return; }
  if (G.R.sim && !G.room.liveQuick) { G.toast('Подожди, опыт идёт. Или нажми R — начать заново'); return; }
  q.step(d); G.sfx.blip(); if (G.room.onQuick) G.room.onQuick(G.R); G.refresh();
};
G.quickNext = () => { const L = quickList(); if (L.length > 1) { G.qi = (G.qi + 1) % L.length; G.sfx.blip(); } };
qEl.addEventListener('pointerdown', e => { const b = e.target.closest('[data-q]'); if (!b) return; e.preventDefault(); G.au(); if (b.dataset.q === 'n') G.quickNext(); else G.quickStep(+b.dataset.q); });
let lastQ = '';
function quickHud() {
  const L = G.playing || (G.R && G.R.sim) ? quickList() : [], key = L.map(q => q.v + !!q.step).join('|') + G.qi;
  document.body.classList.toggle('hasq', L.length > 0);
  if (key === lastQ) return; lastQ = key;
  if (!L.length) { qEl.hidden = true; return; }
  const q = L[G.qi % L.length];
  qEl.hidden = false;
  if (q.toggle) qEl.innerHTML = `<span class="qv"></span><button data-q="1" aria-label="${q.toggle}">⇄ ${q.toggle}<span class="kk"> Z</span></button>`;
  else qEl.innerHTML = `<button data-q="-1" aria-label="Меньше"><span class="kk">Z </span>−</button><span class="qv${q.step ? '' : ' off'}"></span><button data-q="1" aria-label="Больше">+<span class="kk"> X</span></button>${L.length > 1 ? `<button data-q="n" aria-label="Следующая настройка"><span class="kk">C </span>▸ ${G.qi % L.length + 1}/${L.length}</button>` : ''}`;
  qEl.querySelector('.qv').textContent = q.v;
}
let lastHint = '', lastInv = '', lastTags = '';
let lastStage, lastRoom;
const keysEl = document.getElementById('keys'), KEYS0 = keysEl ? keysEl.innerHTML : '';
const padA = document.querySelector('.pad .a'), padP = document.querySelector('.pad .p'), padF = document.querySelector('.pad .f');
G.hud = () => {
  const fl = G.room && (G.room.padF || (G.room.side ? 'Прыжок' : G.room.objs ? 'Сброс' : 'Запуск'));
  if (G.R && G.R.stage !== undefined && G.R.stage !== lastStage) { const fresh = lastStage !== undefined && lastRoom === G.R; lastStage = G.R.stage; lastRoom = G.R; if (fresh && G.refresh) G.refresh(); }
  const kh = G.room && G.room.keys || KEYS0; if (keysEl && keysEl.dataset.k !== kh) { keysEl.innerHTML = kh; keysEl.dataset.k = kh; } if (padF && padF.textContent !== fl) padF.textContent = fl;
  const pl = G.room && G.room.padP || 'F<br>положить'; if (padP && padP.innerHTML !== pl) padP.innerHTML = pl;
  const on = G.playing && !G.ui, e = on ? G.target('E') : null, f = on ? G.target('F') : null;
  const h = [e && e.label && `E — ${e.label}`, f && f.label && `F — ${f.label}`].filter(Boolean).join(' · ');
  if (h !== lastHint) { $('hint').textContent = h; lastHint = h; padA.classList.toggle('on', !!e); padP.classList.toggle('on', !!f); }
  quickHud();
  const inv = G.room && G.room.invText && G.S.phase === 'play' ? G.room.invText(G.R) : '';
  if (inv !== lastInv) { $('inv').textContent = inv; lastInv = inv; }
  // надписи поверх поля: room.tags(R) → [{ x, y, text, below }]
  const tags = G.room && G.R && G.room.tags && G.S.phase === 'play' && !G.fading ? G.room.tags(G.R).slice() : [];
  if (G.R && G.R.solved && on && G.S.phase === 'play' && !G.fading && G.doors && G.doors.length) tags.push({ x: G.doors[0][0] * T + G.doors.length * T / 2, y: T + 22, text: 'Выход', below: true });
  const key = JSON.stringify(tags) + G.CW + 'x' + G.CH;
  if (key !== lastTags) {
    lastTags = key;
    $('tags').innerHTML = tags.map(t => `<span class="tag${t.below ? ' below' : ''}${t.side ? ' side' : ''}" style="left:${(t.x + G.OX) / G.CW * 100}%;top:${(t.y + G.OY) / G.CH * 100}%"></span>`).join('');
    [...$('tags').children].forEach((el, i) => { el.textContent = tags[i].text; });
  }
};

/* ---------- ввод ---------- */
G.keys = { u: 0, d: 0, l: 0, r: 0, run: 0 };
const KM = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('input') && e.code !== 'Tab' && e.code !== 'Escape') return;
  if (e.target.tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter')) return;
  const k = KM[e.code];
  if (k) { G.keys[k] = 1; e.preventDefault(); G.au(); }
  if (e.code === 'Space' && G.room && G.room.side && G.playing && !G.ui) { G.keys.u = 1; e.preventDefault(); G.au(); return; }   // вид сбоку: пробел — прыжок
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') G.keys.run = 1;
  if (e.code === 'KeyM' && !e.repeat) { G.au(); G.setMusicBtn(G.music.toggle()); }
  if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); G.au(); if (!e.repeat) G.act('E'); }
  if (e.code === 'KeyF') { e.preventDefault(); G.au(); if (!e.repeat) G.act('F'); }
  if (e.code === 'Escape') { if (G.ui && G.ui.t === 'cine') G.cineSkip(); else if (G.ui && G.ui.t === 'panel') G.ui.go(); else if (G.book && G.book.isOpen()) G.book.toggle(false); }
  if (e.code === 'Tab' && !(e.target.closest && e.target.closest('#modal'))) { e.preventDefault(); if (!e.repeat && G.book) G.book.toggle(); }
  if (e.code === 'KeyR' && !e.repeat && !G.ui && !e.ctrlKey && !e.metaKey) { G.au(); G.runSim && G.runSim(); }
  if ((e.code === 'KeyZ' || e.code === 'KeyX') && !G.ui && !e.ctrlKey && !e.metaKey) { G.au(); G.quickStep((e.code === 'KeyX' ? 1 : -1) * (G.keys.run ? 5 : 1)); }
  if (e.code === 'KeyC' && !e.repeat && !G.ui && !e.ctrlKey && !e.metaKey) G.quickNext();
});
addEventListener('keyup', e => { const k = KM[e.code]; if (k) G.keys[k] = 0; if (e.code === 'Space') G.keys.u = 0; if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') G.keys.run = 0; });
// Ходьба не должна залипать: правый клик открывает меню браузера и «съедает» отпускание клавиши.
const releaseKeys = () => { G.keys.u = G.keys.d = G.keys.l = G.keys.r = G.keys.run = 0; };
addEventListener('blur', () => { releaseKeys(); stickOff(); });
// На телефоне долгое нажатие присылает contextmenu. Раньше это отпускало клавиши: движение вставало через секунду,
// а бег выключался. Касания теперь клавиши не трогают.
let touchAt = -1e9;
addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') touchAt = performance.now(); }, true);
addEventListener('contextmenu', e => { if (!(e.target.closest && e.target.closest('input,textarea'))) e.preventDefault(); if (performance.now() - touchAt > 2000 && !G.stick.on) releaseKeys(); });
addEventListener('mousedown', e => { if (e.button !== 0) releaseKeys(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { releaseKeys(); stickOff(); } });
// если браузер не прислал keyup (меню, системные клавиши), клавиша отпускается, когда её больше не держат
addEventListener('keydown', e => { if (e.repeat) return; if (e.code === 'MetaLeft' || e.code === 'MetaRight' || e.code === 'ContextMenu') releaseKeys(); });
for (const b of document.querySelectorAll('.pad button')) {
  const k = b.dataset.k;
  b.addEventListener('pointerdown', e => {
    e.preventDefault(); G.au();
    if (k === 'act') G.act('E'); else if (k === 'put') G.act('F');
    else if (k === 'sim') { if (G.room && G.room.side) G.jumpReq = true; else if (!G.ui) G.runSim(); }
  });
}
/* ---------- джойстик и нажатия на поле ---------- */
// Левая часть экрана — джойстик: появляется под пальцем, до упора — бег. Короткое нажатие в любом месте поля —
// дойти до предмета и взять его или поставить (мышью тоже работает).
G.stick = { x: 0, y: 0, on: false };
const stickEl = $('stick'), knob = stickEl.querySelector('.knob'), SR = 46, taps = new Map();
let sid = null, sbx = 0, sby = 0;
function stickOff() {
  sid = null; G.stick.on = false; G.stick.x = G.stick.y = 0;
  stickEl.classList.remove('act'); stickEl.style.left = stickEl.style.top = ''; knob.style.transform = '';
}
cv.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  G.au();
  taps.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now(), moved: false });
  if (e.pointerType !== 'mouse' && sid === null && e.clientX < innerWidth * .45 && !G.ui) {
    sid = e.pointerId; cv.setPointerCapture(e.pointerId);
    const r = 55; sbx = Math.min(Math.max(e.clientX, r + 6), innerWidth - r - 6); sby = Math.min(Math.max(e.clientY, r + 6), innerHeight - r - 6);
    stickEl.style.left = sbx - r + 'px'; stickEl.style.top = sby - r + 'px'; stickEl.classList.add('act');
    G.stick.on = true; G.stick.x = G.stick.y = 0;
  }
  e.preventDefault();
});
cv.addEventListener('pointermove', e => {
  const tp = taps.get(e.pointerId); if (tp && Math.hypot(e.clientX - tp.x, e.clientY - tp.y) > 12) tp.moved = true;
  if (e.pointerId !== sid) return;
  let dx = e.clientX - sbx, dy = e.clientY - sby; const d = Math.hypot(dx, dy);
  if (d > SR) { dx *= SR / d; dy *= SR / d; }
  G.stick.x = dx / SR; G.stick.y = dy / SR;
  knob.style.transform = `translate(${dx}px,${dy}px)`;
});
const pointerEnd = e => {
  const tp = taps.get(e.pointerId); taps.delete(e.pointerId);
  if (e.pointerId === sid) stickOff();
  if (e.type === 'pointerup' && tp && !tp.moved && performance.now() - tp.t < 450) G.tapAt(e.clientX, e.clientY);
};
for (const ev of ['pointerup', 'pointercancel']) cv.addEventListener(ev, pointerEnd);
}
