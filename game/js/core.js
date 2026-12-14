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
const studentColors = {
  k: '#202027', h: '#302925', H: '#594438', s: '#bd805f', S: '#f3c19b',
  w: '#faf1e2', W: '#bac6ca', r: '#b44f50', n: '#34415e', p: '#363d4a', P: '#545d6a'
};
function pixelSprite(rows, colors) {
  const canvas = document.createElement('canvas');
  canvas.width = rows[0].length; canvas.height = rows.length;
  const ctx = canvas.getContext('2d');
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (colors[ch]) { ctx.fillStyle = colors[ch]; ctx.fillRect(x, y, 1, 1); }
  }));
  return canvas;
}
const student = [
  '.....hk.....', '...hHHhhk...', '..hHHhHhhk..', '..khhhkhhk..',
  '..khsSSSsk..', '..kskSSksk..', '...ksSSsk...', '....ksskk...',
  '...kwrwwWk..', '..kWwnwwwWk.', '..ksWrnWWsk.', '...kpPPppk..'
];
G.HERO = [
  pixelSprite([...student, '...kPkkpk...', '...kk..kk...'], studentColors),
  pixelSprite([...student, '..kPk.kpPk..', '..kk....kk..'], studentColors)
];
// В комнатах герой чуть крупнее (14×17 вместо 12×14): те же пиксели, повторены щёки, лоб, туловище и ноги —
// так спрайт остаётся чётким. Хитбокс и физика не меняются. Во вступлении — прежний спрайт.
const grow = rows => rows.flatMap((r, y) => [4, 9, 12].includes(y) ? [r, r] : [r]).map(r => [...r].flatMap((c, x) => x === 3 || x === 8 ? [c, c] : [c]).join(''));
G.HERO_BIG = [
  pixelSprite(grow([...student, '...kPkkpk...', '...kk..kk...']), studentColors),
  pixelSprite(grow([...student, '..kPk.kpPk..', '..kk....kk..']), studentColors)
];

/* ---------- Warm Stone Academy ---------- */
const A = G.academy = {
  shadow: '#282520', dark: '#46413B', floor: '#655D51', stone: '#82786A',
  wood: '#8E6C4B', brass: '#C3A477', amber: '#E7B36C', paper: '#F0E5CF',
  ice: '#94B7CE', steel: '#8F9398', red: '#9C5350', moss: '#82906B'
};
G.warmRoom = () => !!G.room && (G.S?.phase === 'play' || G.S?.phase === 'done');
const warmRoom = G.warmRoom;
G.warmSparks = [A.amber, A.paper, A.brass, '#f7d59a'];
G.poleColors = { N: '#a26056', S: '#688799' };
const stoneDust = {
  '#e0c8ff': '#cebfaa', '#b07cff': A.brass, '#857a9a': A.stone,
  '#5d5470': A.dark, '#8a7a9c': '#94836c'
};

const floorFaces = ['#594f44', '#5b5146', '#574f45', '#5e5347', '#594e42', '#564e45'];
const stoneFaces = ['#655e52', '#6d6558', '#615a50', '#73695b'];
function academyFloor(ctx, x, y, tx, ty) {
  // Stagger runs of two or three cells so the slabs read across the map grid.
  const column = tx + (ty & 3) * 2, cell = (column % 7 + 7) % 7;
  const seam = cell < 2 ? 0 : cell < 5 ? 2 : 5;
  const slab = column - cell + seam, start = cell === seam;
  const v = Math.floor(G.hash(slab + 11, ty) * floorFaces.length);
  const p = (dx, dy, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x + dx, y + dy, w, h); };
  p(0, 0, 16, 16, floorFaces[v]);
  p(0, 0, 16, 1, '#4d453b');
  p(start ? 2 : 0, 1, start ? 14 : 16, 1, v % 2 ? '#675a4c' : '#62564a');
  if (start) {
    p(0, 1, 1, 15, '#4b4339');
    p(1, 2, 1, v === 2 ? 7 : 11, '#62564a');
  }
  const wear = G.hash(tx + 31, ty + 9);
  if (start && wear < .28) {
    p(0, 2, 4, 1, '#494037'); p(1, 3, 2, 1, '#494037');
    p(2, 4, 2, 1, '#6b5c4e');
  } else if (wear > .90) {
    p(7, 9, 5, 1, '#4c453c'); p(6, 10, 3, 1, '#4c453c'); p(5, 11, 2, 1, '#4c453c');
    p(8, 10, 3, 1, '#65594d');
  } else if (wear > .51 && wear < .64) {
    p(3, 5, 7, 1, '#605447'); p(5, 6, 3, 1, '#63574a');
    p(10, 12, 4, 1, '#50483e');
  }
}
function academyWall(ctx, x, y, tx, ty) {
  const p = (dx, dy, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x + dx, y + dy, w, h); };
  p(0, 0, 16, 16, A.shadow);
  for (let course = 0; course < 2; course++) {
    const row = ty * 2 + course, off = row % 2 ? 10 : 0, dy = course * 8;
    for (let i = -1; i < 3; i++) {
      const left = i * 20 + off - ((tx * 16 % 20 + 20) % 20);
      const a = Math.max(0, left + 1), b = Math.min(16, left + 20);
      if (b <= a) continue;
      const v = Math.floor(G.hash(Math.floor((tx * 16 + left) / 20), row) * stoneFaces.length);
      p(a, dy + 1, b - a, 7, stoneFaces[v]);
      p(a, dy + 1, b - a, 1, v > 1 ? '#8c806c' : '#817664');
      p(a, dy + 6, b - a, 1, '#565047'); p(a, dy + 7, b - a, 1, '#443e35');
      if (left + 1 === a) p(a, dy + 2, 1, 4, '#786d5e');
      if (b - a > 8) {
        if (v === 3) {
          p(b - 7, dy + 3, 4, 1, '#62594e'); p(b - 4, dy + 4, 1, 2, '#62594e');
          p(b - 3, dy + 5, 2, 1, '#7a705f');
        } else if (v === 0) {
          p(a + 2, dy + 3, 5, 1, '#6d6455'); p(a + 4, dy + 4, 2, 1, '#74695a');
        }
      }
      if (left + 1 === a && v === 2) {
        p(a, dy + 1, 3, 1, '#554e44'); p(a + 1, dy + 2, 2, 1, '#5c5348');
      }
    }
  }
}
G.drawAcademyFloor = academyFloor;
G.drawAcademyWall = academyWall;
const woodGrain = [[.09, .19, 0], [.34, .11, 1], [.57, .16, -1], [.78, .15, 1]];
G.academyWoodGrain = (paint, x, y, width) => {
  for (const [start, span, dy] of woodGrain) {
    const dx = Math.round(start * width), length = Math.max(2, Math.round(span * width));
    paint(x + dx, y + dy, length, 1, 'rgba(56,35,24,.22)');
    if (length > 4) paint(x + dx + 2, y + dy + 1, length - 3, 1, 'rgba(244,209,151,.14)');
  }
};
G.academyShadow = (ctx, x, y, width, height = 2) => {
  const w = Math.round(width), h = Math.round(height);
  ctx.fillStyle = 'rgba(25,20,16,.27)';
  ctx.fillRect(Math.round(x - w / 2) - 1, Math.round(y - h / 2), w + 2, h);
  ctx.fillStyle = 'rgba(28,22,17,.46)';
  ctx.fillRect(Math.round(x - w * .4), Math.round(y - h / 2) + 1, Math.max(2, Math.round(w * .8)), Math.max(1, h - 2));
};
G.academyMetal = (ctx, x, y, w, h, face = '#505553', trim = '#8b9189') => {
  const p = (dx, dy, width, height, color) => {
    ctx.fillStyle = color; ctx.fillRect(x + dx, y + dy, width, height);
  };
  G.academyShadow(ctx, x + w / 2, y + h - 1, w - 2, 3);
  p(0, 1, w, h - 2, '#272825'); p(1, 0, w - 2, h, '#292a27');
  p(1, 1, w - 2, h - 3, face); p(2, 1, w - 4, 1, trim);
  p(2, h - 3, w - 4, 1, '#383b37');
  if (w >= 12 && h >= 9) {
    p(3, 2, Math.round(w * .42), 1, 'rgba(220,214,192,.17)');
    p(w - 6, h - 4, 2, 1, 'rgba(30,29,26,.25)');
  }
  for (const dx of [2, w - 3]) {
    p(dx, 3, 1, 1, '#c0b7a6'); p(dx, h - 5, 1, 1, '#969185');
  }
};
G.academyGlow = (ctx, x, y, r, alpha) => {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
  glow.addColorStop(0, `rgba(231,179,108,${alpha})`);
  glow.addColorStop(.45, `rgba(231,179,108,${alpha * .48})`);
  glow.addColorStop(1, 'rgba(231,179,108,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
};
G.academyFlicker = (t, seed) => RM ? 0 : Math.sin(t * 5.8 + seed) * .016 + Math.cos(t * 9.1 + seed * .7) * .009;
G.academyMotes = (ctx, x, y, t, count) => {
  if (RM) return;
  for (let i = 0; i < count; i++) {
    const age = (t * (.12 + i * .012) + (i + .4) / count) % 1;
    const dx = (G.hash(x + i, y) - .5) * 49 + Math.sin(age * 5 + i) * 3;
    ctx.fillStyle = `rgba(230,205,158,${Math.sin(age * Math.PI) * .46})`;
    ctx.fillRect(Math.round(x + dx), Math.round(y - age * 31), 1, 1);
  }
};
G.academyFlame = (ctx, x, y, t, scale = 1) => {
  const wave = RM ? 0 : Math.round(Math.sin(t * 7.2 + x));
  const tip = RM ? 0 : Math.max(0, Math.round(Math.sin(t * 5.1 + x)));
  const p = (dx, dy, w, h, col) => {
    ctx.fillStyle = col; ctx.fillRect(x + dx * scale, y + dy * scale, w * scale, h * scale);
  };
  p(-3, -1, 6, 3, '#a56039'); p(-2, -4, 4, 6, '#cc8549');
  p(-1 + wave, -6 - tip, 2, 4 + tip, A.amber); p(-2, -3, 4, 4, A.amber);
  p(-1, -2, 2, 3, A.paper);
  p(-4, 2, 8, 1, '#302a24'); p(-3, 3, 6, 2, '#76563c');
  p(-2, 3, 4, 1, A.brass); p(-1, 5, 2, 4, '#513c30');
};

/* ---------- пиксельный шрифт 3×5 ---------- */
const FONT = { '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001', '5': '111100111001111', '6': '111100111101111', '7': '111001001001001', '8': '111101111101111', '9': '111101111001111', 'E': '111100111100111', 'F': '111100111100100', 'N': '101111111101101', 'S': '111100111001111', 'U': '101101101101111', 'R': '110101110101101', 'П': '111101101101101', 'У': '101101111001111', 'Л': '011101101101101', 'Ь': '100100111101111', 'Т': '111010010010010', 'A': '010101111101101' };
G.txt = (s, x, y, col) => {
  cx.fillStyle = col;
  [...String(s)].forEach((ch, n) => { const f = FONT[ch]; if (!f) return; for (let k = 0; k < 15; k++) if (f[k] === '1') cx.fillRect(x + n * 4 + k % 3, y + (k / 3 | 0), 1, 1); });
};

/* ---------- сочность: тряска, частицы, баннер ---------- */
G.parts = []; G.shakeT = 0; G.shakeA = 0; G.banner = null;
G.shake = (a, d) => { if (RM) return; G.shakeA = Math.max(G.shakeA * (G.shakeT > 0 ? 1 : 0), a); G.shakeT = Math.max(G.shakeT, d); };
G.burst = (x, y, n, cols, sp, grav, up) => {
  if (RM) n = Math.min(n, 4);
  if (warmRoom() && G.room.side) cols = cols.map(color => stoneDust[color] || color);
  for (let k = 0; k < n; k++) { const a = Math.random() * 6.28, v = (sp || 40) * (.4 + Math.random() * .8); G.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (up || 0), life: 0, max: .5 + Math.random() * .6, c: cols[k % cols.length], g: grav == null ? 120 : grav, s: Math.random() > .7 ? 2 : 1 }); }
};
G.showBanner = (text, col) => { G.banner = { text, col: col || '#f1c40f', t: 0 }; };
function drawParts(dt) {
  const beat = Math.floor(G.time * 2.7);
  if (!RM && warmRoom() && G.torches.length && beat > Math.floor((G.time - dt) * 2.7)) {
    const [tx, ty] = G.torches[beat % G.torches.length];
    const drift = G.hash(beat, tx) - .5;
    const max = 2.1 + G.hash(beat, ty + 9) * .7;
    G.parts.push({
      x: G.C(tx) + drift * 44, y: ty ? ty * T - 8 : 18 + G.hash(tx, beat) * 18,
      vx: drift * 4, vy: -2.5, life: 0, max, c: '#ceb18b', g: 0, s: 1, ambient: true
    });
  }
  G.parts = G.parts.filter(p => (p.life += dt) < p.max);
  for (const p of G.parts) {
    p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    const age = p.life / p.max;
    cx.globalAlpha = p.ambient ? Math.sin(age * Math.PI) * .57 : Math.max(0, 1 - age);
    box(Math.round(p.x), Math.round(p.y), p.s, p.s, p.c);
  }
  cx.globalAlpha = 1;
}
function drawBanner(dt) {
  const b = G.banner; if (!b) return;
  b.t += dt; if (b.t > 1.6) { G.banner = null; return; }
  const k = Math.min(1, b.t / .18), sc = b.t < .18 ? .6 + .4 * k + Math.sin(k * Math.PI) * .25 : 1, a = b.t > 1.3 ? 1 - (b.t - 1.3) / .3 : 1;
  cx.save(); cx.globalAlpha = a; cx.translate(VW / 2, VH / 2 - 20); cx.scale(sc, sc);
  cx.font = '700 18px "Pixeloid Sans", sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  const w = cx.measureText(b.text).width + 20;
  box(-w / 2 - 2, -16, w + 4, 32, '#211a15'); box(-w / 2, -14, w, 28, '#35291f'); box(-w / 2, -14, w, 2, b.col); box(-w / 2, 12, w, 2, b.col);
  cx.fillStyle = '#07040d'; cx.fillText(b.text, 1, 2); cx.fillStyle = b.col; cx.fillText(b.text, 0, 1);
  cx.restore();
}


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
    if (!RM && Math.random() < .6) { const c = G.rift.cracks[(Math.random() * G.rift.cracks.length) | 0]; if (c) G.burst(c.mx, c.my, 1, warmRoom() ? G.warmSparks : ['#e0c8ff', '#b07cff', '#fff3a0'], 12, -40); }
  }
  const a = 1 - riftHeal(); if (a <= 0) return;
  cx.save(); cx.lineCap = 'round';
  const layers = warmRoom()
    ? [[3, A.shadow, .45], [1, A.brass, G.room.side ? .33 : .54]]
    : [[3, '#5a2a9c', .45], [1, '#d9b8ff', .9]];
  for (const c of G.rift.cracks) {
    const p = RM ? .8 : .65 + .35 * Math.sin(G.time * 2.2 + c.ph);
    for (const [w, col, al] of layers) {
      cx.globalAlpha = a * al * p; cx.strokeStyle = col; cx.lineWidth = w; cx.beginPath();
      c.pts.forEach(([x, y], i) => i ? cx.lineTo(Math.round(x) + .5, Math.round(y) + .5) : cx.moveTo(Math.round(x) + .5, Math.round(y) + .5)); cx.stroke();
    }
  }
  cx.restore();
}
function drawStones() {
  if (!G.rift) return;
  const hl = riftHeal(), warm = warmRoom();
  for (const s of G.rift.stones) {
    const z = Math.round((1 - hl) * (7 + (RM ? 0 : Math.sin(G.time * 1.6 + s.ph) * 3))), x = s.x, y = s.y - z, r = s.s;
    G.drawShadow(x, s.y + 1, Math.max(3, r * 2 - (z >> 2)));
    if (warm) {
      if (z > 1) box(x - r, s.y - 1, r * 2, 1, `rgba(231,179,108,${.12 * (1 - hl)})`);
      box(x - r, y - r, r * 2, r, '#514940');
      box(x - r + 1, y - r - 1, r * 2 - 2, r, '#756b5d');
      box(x - r + 1, y - r - 1, r, 1, '#928371');
      box(x + r - 2, y - r + 1, 2, r - 1, '#5f554a');
      continue;
    }
    if (z > 1) { cx.fillStyle = `rgba(176,124,255,${(.25 * (1 - hl)).toFixed(3)})`; cx.fillRect(x - r, s.y - 1, r * 2, 1); }
    box(x - r - 1, y - r * 2, r * 2 + 2, r * 2, '#140f1f'); box(x - r, y - r * 2 + 1, r * 2, r * 2 - 2, '#5d5470'); box(x - r, y - r * 2 + 1, r * 2 - 1, 1, '#857a9a');
  }
}

/* ---------- живой учебник: маленький портрет у его реплик (тот же дух-книга, что в заставке) ---------- */
// mood: calm — обычный, wow — удивлён (неудача, опасность), joy — доволен (успех). Парит и моргает.
const faces = new Set(); let faceRAF = 0;
G.moodOf = s => /провал|упал|улетел|улетит|пропаст|мимо|не так|Ой|Ого|Осторожно|обиделись|сбежали|рассыпа|перевесил|сломал/i.test(s) ? 'wow'
  : /Готово|Отлично|Верно|Молодец|Получилось|у тебя|открыт|Вот и|здравствуй|найдены|Правильно|домой/i.test(s) ? 'joy' : 'calm';
function paintFace(c, t) {
  const f = c.getContext('2d'), A = G.academy, mood = c.dataset.mood;
  f.clearRect(0, 0, c.width, c.height);
  const ox = 12, oy = 12 + (RM ? 0 : Math.round(Math.sin(t * 2.4)));
  const p = (dx, dy, w, h, col) => { f.fillStyle = col; f.fillRect(ox + dx, oy + dy, w, h); };
  p(-8, -9, 16, 19, '#322620'); p(-10, -7, 20, 15, '#392b24');
  p(-7, -8, 16, 3, '#b99e76'); p(-6, -9, 14, 1, '#e8d5ad'); p(-6, -8, 15, 1, '#f0dfb8'); p(-5, -7, 13, 1, '#ccba93');
  p(-7, -6, 16, 13, '#895147'); p(-6, -4, 14, 9, '#9c5e4b');
  p(-9, -7, 3, 16, '#593b32'); p(-9, -6, 1, 13, '#ac805c');
  for (const dy of [-4, 4]) p(-9, dy, 3, 1, '#ca9d70');
  p(-6, -5, 13, 1, '#c49a71'); p(-6, 6, 13, 1, '#bd9166'); p(8, -4, 1, 10, '#5e3b31');
  for (const ex of [-6, 6]) for (const dy of [-5, 5]) p(ex, dy, 2, 1, '#e4bf89');
  p(-6, 8, 14, 1, '#d3b990'); p(-5, 9, 12, 1, '#928268');
  p(2, 8, 2, 4, A.red); p(2, 8, 1, 3, '#be6c58');
  const ink = '#36312d', lip = '#4f302a', blink = !RM && mood !== 'wow' && t % 3.2 > 3.05;
  for (const ex of [-5, 2]) {
    if (mood === 'joy') { p(ex, -1, 1, 1, ink); p(ex + 1, -2, 2, 1, ink); p(ex + 3, -1, 1, 1, ink); continue; }
    const top = mood === 'wow' ? -3 : -2, hh = mood === 'wow' ? 5 : 4;
    p(ex, top, 4, hh, '#733e36'); p(ex, top, 4, blink ? 1 : hh - 1, A.paper);
    if (!blink) { p(ex + 1, top + 1, 2, 2, ink); p(ex + 1, top + 1, 1, 1, '#ae987a'); }
  }
  if (mood === 'joy') { p(-4, 2, 2, 1, '#c48063'); p(5, 2, 2, 1, '#c48063'); p(-2, 3, 1, 1, lip); p(-1, 4, 4, 1, lip); p(3, 3, 1, 1, lip); }
  else if (mood === 'wow') { p(-3, 2, 1, 1, '#c48063'); p(5, 2, 1, 1, '#c48063'); p(0, 3, 2, 3, lip); }
  else { p(-3, 2, 1, 1, '#c48063'); p(5, 2, 1, 1, '#c48063'); p(-1, 3, 3, 1, lip); p(0, 4, 2, 1, '#d5a582'); }
}
function faceTick(now) {
  faceRAF = 0;
  for (const c of faces) { if (!c.isConnected) faces.delete(c); else paintFace(c, now / 1000); }
  if (faces.size && !RM) faceRAF = requestAnimationFrame(faceTick);
}
G.face = (host, mood) => {
  const c = document.createElement('canvas'); c.width = 24; c.height = 26; c.className = 'face'; c.dataset.mood = mood || 'calm';
  c.setAttribute('aria-hidden', 'true'); host.prepend(c); faces.add(c);
  if (!faceRAF) faceRAF = requestAnimationFrame(faceTick);
  return c;
};
// панель диалога: если говорит учебник — портрет слева
G.faceBox = (box, who, say, mood) => { if (who === 'Учебник') { box.classList.add('has-face'); G.face(box, mood || G.moodOf(say)); } };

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
    md.innerHTML = '<div class="box cut"><p class="scene-chapter"></p><button class="skip" id="skipScene">Пропустить &gt;&gt;</button><div class="who"></div><p class="say"></p><span class="next">E — дальше</span></div>';
    md.querySelector('.scene-chapter').textContent = G.room.title;
    md.querySelector('.who').textContent = s.who || 'Учебник'; md.querySelector('.say').textContent = s.say; G.faceBox(md.querySelector('.box'), s.who || 'Учебник', s.say, s.mood);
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
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, warmRoom() ? `rgba(40,37,32,${.47 * FC.a})` : `rgba(4,2,8,${(.78 * FC.a).toFixed(3)})`);
    cx.fillStyle = g; cx.fillRect(-G.OX, -G.OY, G.CW, G.CH);
  }
  LB += ((G.cine ? 1 : 0) - LB) * Math.min(1, dt * 6);
  if (LB > .02) { const h = Math.round(10 * LB); cx.fillStyle = '#1a1410'; cx.fillRect(-G.OX, -G.OY, G.CW, G.OY + h); cx.fillRect(-G.OX, VH - h, G.CW, G.OY + h); }
}

/* ---------- закон открыт: время замедляется, искры собираются в формулу, она становится страницей и улетает в учебник ---------- */
G.fx = null;
G.formulaFX = (text, done) => {
  const pts = [], cols = warmRoom() ? G.warmSparks : ['#e0c8ff', '#b07cff', '#fff3a0', '#f1c40f'];
  for (let k = 0; k < (RM ? 0 : 60); k++) { const a = Math.random() * 6.28, r = 70 + Math.random() * 120; pts.push({ x: VW / 2 + Math.cos(a) * r, y: VH / 2 - 14 + Math.sin(a) * r * .7, ox: (Math.random() - .5) * 90, oy: (Math.random() - .5) * 14, d: Math.random() * .35, c: cols[k % 4] }); }
  G.fx = { text, t: 0, done, pts, fired: false }; G.sfx.formula();
};
function bookTarget() {
  const b = $('bookBtn').getBoundingClientRect(), c = cv.getBoundingClientRect();
  if (!b.width || !c.width) return [VW - 20, 0];
  return [(b.left + b.width / 2 - c.left) / c.width * G.CW - G.OX, (b.top + b.height / 2 - c.top) / c.height * G.CH - G.OY];
}
function drawFX(dt) {
  const f = G.fx; if (!f) return;
  const warm = warmRoom(), trim = warm ? A.amber : '#b07cff';
  f.t += dt; const t = f.t, X0 = VW / 2, Y0 = VH / 2 - 14;
  if (t < 1.1) for (const p of f.pts) {
    const k = Math.min(1, Math.max(0, (t - p.d) / .7)), e = 1 - Math.pow(1 - k, 3);
    cx.globalAlpha = k >= 1 ? Math.max(0, 1 - (t - p.d - .7) * 4) : 1;
    box(Math.round(p.x + (X0 + p.ox - p.x) * e), Math.round(p.y + (Y0 + p.oy - p.y) * e), 2, 2, p.c);
  }
  cx.globalAlpha = 1;
  const mathFont = '600 19px Literata, Georgia, serif';
  cx.save(); cx.font = mathFont; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  const tw = Math.min(VW - 24, Math.max(130, Math.round(cx.measureText(f.text).width + 38)));
  if (t > .55 && t < 2.1) {
    const a = Math.min(1, (t - .55) / .3), sc = t < 1.8 ? .7 + .3 * Math.min(1, (t - .55) / .25) : 1 - (t - 1.8) / .3 * .85, al = t < 1.8 ? a : 1 - (t - 1.8) / .3;
    cx.globalAlpha = Math.max(0, al); cx.translate(X0, Y0); cx.scale(sc, sc);
    const left = -Math.round(tw / 2);
    box(left - 2, -22, tw + 4, 47, 'rgba(34,24,17,.66)');
    box(left, -23, tw, 44, '#9e7852');
    box(left + 2, -21, tw - 4, 41, '#e8d3ad');
    box(left + 3, -20, tw - 6, 1, '#f7e8c8');
    box(left + 11, -5, tw - 22, 1, '#c8a475');
    box(left + 6, 13, tw - 12, 1, '#d6b78c');
    cx.font = '700 9px "Pixeloid Sans", sans-serif'; cx.fillStyle = '#714b2a'; cx.fillText('ЗАКОН ОТКРЫТ', 0, -13);
    cx.font = mathFont; cx.fillStyle = '#36251a'; cx.fillText(f.text, 0, 6, tw - 22);
  }
  cx.restore();
  if (t > 1.8 && t < 2.75) {
    const [bx, by] = bookTarget(), k = Math.max(0, Math.min(1, (t - 2.05) / .7)), e = k * k * (3 - 2 * k);
    const grow = Math.min(1, (t - 1.8) / .25), x = X0 + (bx - X0) * e, y = Y0 + (by - Y0) * e - Math.sin(e * Math.PI) * 40, s = (1 - e * .6) * grow;
    cx.save(); cx.translate(Math.round(x), Math.round(y)); cx.rotate(e * 6.28 * .5); cx.scale(s, s);
    box(-9, -12, 18, 24, '#140f1f'); box(-8, -11, 16, 22, '#f6ecc8'); for (let r = 0; r < 5; r++) box(-6, -8 + r * 4, r === 0 ? 10 : 12, 1, r === 0 ? trim : '#8a7a5c');
    cx.restore();
    if (!RM && Math.random() < .8) G.parts.push({ x, y, vx: 0, vy: 0, life: 0, max: .4, c: warm ? A.paper : '#e0c8ff', g: 0, s: 1 });
  }
  if (t >= 2.75 && !f.fired) {
    f.fired = true; G.fx = null;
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
function warmTile(c, tx, ty) {
  const x = tx * T, y = ty * T;
  const p = (dx, dy, w, h, col) => box(x + dx, y + dy, w, h, col);
  if (WALLS.includes(c)) {
    academyWall(X, x, y, tx, ty);
    if (c === 'W') {
      p(0, 0, T, T, '#22262a');
      return;
    }
    if (ty === 0 || ty === MH - 1) {
      const edge = ty === 0 ? 13 : 0;
      if (ty === 0) {
        p(0, 0, T, 5, 'rgba(32,27,23,.49)');
        p(0, 4, T, 1, '#484137');
      }
      p(0, edge, T, 1, '#978874'); p(0, edge + 1, T, 1, '#51473b'); p(0, edge + 2, T, 1, '#302820');
      if (tx % 2) p(0, edge, 1, 2, '#574d40');
    } else {
      const edge = tx === 0 ? 13 : 0;
      p(edge, 0, 3, T, '#51473c');
      p(edge, 0, 1, T, tx === 0 ? '#8c7d68' : '#352d24');
      if (ty % 2) p(edge, 0, 3, 1, '#433a31');
    }
    if (c === 'T') {
      p(5, 2, 6, 11, '#3b332b'); p(6, 2, 4, 1, '#8a6d4f');
      p(7, 5, 2, 7, '#76573b');
    } else if (c === 'B') {
      p(2, 1, 12, 2, A.brass); p(3, 3, 10, 11, '#623c39');
      p(4, 3, 8, 9, A.red); p(5, 12, 6, 2, '#87514a'); p(6, 14, 4, 1, '#623c39');
      p(7, 5, 2, 5, A.brass); p(6, 7, 4, 1, A.brass);
    } else if (c === 'D') {
      p(0, 2, T, 14, '#231e19');
    }
    return;
  }
  if ('pbg'.includes(c)) {
    if (G.room.law === 'friction') {
      p(0, 0, T, T, '#211f1c'); p(0, 0, T, 1, '#746e62');
      p(0, 1, T, 2, '#4c4740'); p(0, 14, T, 2, '#3a352e');
      if (G.tile(tx + 1, ty) !== 'p') p(14, 2, 2, 12, '#4a4339');
    } else {
      const voidAt = (dx, dy) => 'pbg'.includes(G.tile(tx + dx, ty + dy));
      p(0, 0, T, T, '#211e1a');
      if (!voidAt(0, -1)) {
        p(0, 0, T, 1, '#8b7c68'); p(0, 1, T, 3, '#574b3e');
        p(0, 4, T, 3, '#382f27'); p(0, 7, T, 2, '#29241f');
        p(tx % 2 ? 4 : 12, 2, 1, 4, '#302821');
      }
      if (!voidAt(0, 1)) { p(0, 14, T, 2, '#393229'); p(0, 15, T, 1, '#5f5141'); }
      if (!voidAt(-1, 0)) { p(0, 0, 2, T, '#504437'); p(2, 2, 1, 12, '#342c24'); }
      if (!voidAt(1, 0)) { p(14, 0, 2, T, '#514539'); p(13, 2, 1, 12, '#372e25'); }
    }
    return;
  }
  if (c === 'i') {
    const first = G.tile(tx - 1, ty) !== 'i', last = G.tile(tx + 1, ty) !== 'i';
    p(0, 0, T, T, '#3e4d53'); p(0, 1, T, 14, '#537286'); p(0, 2, T, 11, '#769bb1');
    p(0, 2, T, 1, '#d2e1e1'); p(0, 3, T, 1, '#a3c0d0');
    p(0, 12, T, 1, '#8aaec1'); p(0, 14, T, 1, '#466477'); p(0, 15, T, 1, '#313f45');
    if (first) p(0, 2, 1, 12, '#c6dce0');
    if (last) p(15, 1, 1, 13, '#526e80');
    const v = Math.floor(G.hash(tx, ty) * 7);
    p(v + 2, 5, 5, 1, '#a4c0cf'); p(v + 1, 6, 3, 1, '#8eb1c6');
    if (v % 3 === 0) {
      p(1, 10, 4, 1, '#b4cbd5'); p(5, 11, 2, 1, A.ice);
      p(12, 4, 2, 1, '#bbd1d9'); p(11, 5, 1, 1, A.ice);
    }
    return;
  }
  academyFloor(X, x, y, tx, ty);
  if (ty === 1) {
    p(0, 0, T, 2, 'rgba(28,23,19,.61)'); p(0, 2, T, 3, 'rgba(28,23,19,.28)');
    p(0, 5, T, 2, 'rgba(28,23,19,.11)');
  }
  if (ty === MH - 2) { p(0, 13, T, 3, 'rgba(28,23,19,.28)'); p(0, 15, T, 1, '#3c332b'); }
  if (tx === 1 || tx === MW - 2) {
    p(tx === 1 ? 0 : 12, 0, 4, T, 'rgba(28,23,19,.23)');
    p(tx === 1 ? 0 : 14, 0, 2, T, 'rgba(28,23,19,.35)');
  }
  if (c === 'o') {
    G.academyShadow(X, x + 9, y + 14, 14, 4); p(1, 10, 14, 4, A.shadow);
    p(2, 10, 12, 3, A.stone); p(3, -2, 10, 13, A.dark);
    p(4, 0, 3, 10, A.stone); p(7, 0, 3, 10, '#716759'); p(10, 0, 2, 10, '#554d43');
    p(1, -4, 14, 4, A.shadow); p(2, -4, 12, 2, '#9a8d79'); p(3, -2, 10, 1, '#61574b');
    p(5, 5, 3, 1, '#695d4f'); p(6, 6, 1, 1, '#695d4f');
  } else if (c === 'S') {
    G.academyShadow(X, x + 8, y + 13, 14, 4);
    p(1, 2, 14, 12, '#2c2a25'); p(2, 3, 12, 9, '#656a69');
    p(2, 3, 12, 1, '#b3b5a8'); p(2, 11, 12, 2, '#454a4b');
    p(4, 5, 10, 6, '#2d3030'); p(4, 5, 8, 1, '#ad946e'); p(4, 10, 8, 1, '#8a7554');
    p(4, 7, 10, 2, '#787f7f'); p(4, 7, 10, 1, '#a6afab');
    for (const rib of [5, 7, 9]) p(rib, 6, 1, 4, '#b7bdb4');
    p(11, 5, 2, 6, '#997348'); p(11, 5, 1, 6, '#d0ac72'); p(13, 6, 2, 4, A.brass);
    p(3, 4, 1, 1, A.paper); p(3, 11, 1, 1, A.amber);
  } else if (c === 'm' || c === 's') {
    G.academyMetal(X, x + 1, y + 2, 14, 12, c === 'm' ? '#5a5a50' : '#555c5b', '#a3a597');
    p(3, 6, 10, 5, '#333834');
    p(5, 7, 6, 2, c === 'm' ? A.brass : A.steel);
  } else if ('HRM'.includes(c)) {
    G.academyMetal(X, x + 1, y + 1, 14, 14, '#504b41', '#a88661');
    p(3, 4, 10, 7, '#292a26');
    p(2, 8, 2, 2, '#ad825b'); p(12, 8, 2, 2, '#ad825b');
  } else if (c === 'K') {
    G.academyMetal(X, x, y - 3, T, T, '#555b59', '#9caaa0');
    p(2, -1, 12, 6, '#292d2b'); p(3, 0, 10, 4, '#3e453c');
    p(3, 2, 6, 1, A.moss); p(3, 7, 3, 2, A.brass); p(9, 7, 3, 2, '#825a50');
  } else if (c === 'X') {
    G.academyMetal(X, x - 6, y - 4, 28, 22, '#525755', '#a5a99b');
    p(0, 1, 16, 13, '#383e3d'); p(2, 3, 12, 9, '#626a65');
    p(-3, 0, 2, 2, A.brass); p(17, 0, 2, 2, A.brass);
    for (let k = 0; k < 6; k++) p(-4 + k * 4, 14, 2, 1, '#ab8b59');
  }
}

function bakeTile(c, tx, ty) {
  if (warmRoom()) { warmTile(c, tx, ty); return; }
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
const warmProps = {
  crate(p) {
    p(1, 13, 15, 3, 'rgba(30,27,23,.52)'); p(1, 0, 14, 14, A.shadow);
    p(2, 1, 12, 12, '#694d36'); p(2, 1, 12, 3, '#a5835b');
    p(3, 4, 10, 8, A.wood); p(3, 6, 10, 1, '#76583f'); p(3, 9, 10, 1, '#76583f');
    G.academyWoodGrain(p, 3, 7, 10);
    for (let i = 0; i < 8; i++) p(4 + i, 11 - i, 2, 1, '#ba9567');
    p(2, 4, 2, 8, '#ac875e'); p(12, 4, 2, 8, '#775a41');
    p(2, 12, 12, 1, '#483829'); p(3, 5, 1, 1, A.steel); p(12, 11, 1, 1, '#767575');
  },
  barrel(p) {
    p(2, 13, 13, 3, 'rgba(30,27,23,.55)'); p(3, 0, 10, 15, A.shadow); p(2, 3, 12, 9, A.shadow);
    p(3, 3, 10, 9, '#765438'); p(4, 1, 8, 13, A.wood); p(4, 1, 8, 2, '#a9865c');
    p(5, 3, 2, 10, '#a47d53'); p(8, 3, 1, 10, '#684d37'); p(11, 3, 1, 10, '#624832');
    p(6, 6, 1, 3, '#ba9063'); p(9, 7, 1, 2, '#78583e');
    for (const y of [4, 10]) { p(3, y, 10, 2, '#444640'); p(4, y, 8, 1, '#747671'); }
  },
  shelf(p) {
    p(1, 1, 14, 13, '#342b23'); p(2, 2, 12, 11, '#514238');
    for (const y of [3, 8]) {
      ['#8d6152', '#8b8c73', '#a69172', '#726c60', '#b19773'].forEach((color, i) => {
        const h = i % 3 ? 4 : 3;
        p(3 + i * 2, y + 4 - h, 2, h, color); p(3 + i * 2, y + 5 - h, 1, 1, '#c4ae8b');
      });
      p(2, y + 4, 12, 1, '#9d805e');
    }
  },
  window(p) {
    p(2, 1, 12, 13, '#342d25'); p(3, 2, 10, 10, '#353e43');
    p(3, 2, 10, 1, '#655b50'); p(7, 2, 1, 10, '#726657'); p(3, 7, 10, 1, '#726657');
    p(2, 12, 12, 1, '#91806a'); p(10, 4, 1, 1, '#aca998');
  },
  books(p) {
    for (const [x, y, w, cover] of [[2, 10, 12, '#805447'], [4, 7, 11, '#747663'], [3, 4, 10, '#9f815f']]) {
      p(x, y, w, 3, '#392f26'); p(x, y, w - 1, 1, cover); p(x + 2, y + 1, w - 3, 1, '#cbb799');
    }
  },
  board(p) {
    p(0, 1, 32, 13, '#654c37'); p(1, 2, 30, 10, '#454a3d'); p(1, 2, 30, 1, '#a1845e');
    p(4, 5, 9, 1, '#b6b098'); p(16, 5, 9, 1, '#b6b098'); p(6, 8, 14, 1, '#96927d');
    p(22, 9, 6, 1, '#b6b098'); p(2, 12, 28, 1, '#957956');
  },
  poster(p) {
    p(2, 1, 12, 13, '#514132'); p(3, 2, 10, 10, '#c6b292');
    p(5, 4, 6, 1, '#806d53'); p(5, 6, 4, 1, '#9a775d'); p(6, 8, 4, 2, '#7f7664');
  },
  chest(p) {
    p(2, 12, 13, 3, 'rgba(30,26,21,.44)'); p(2, 4, 13, 10, '#3c3025');
    p(3, 4, 11, 4, '#986644'); p(3, 9, 11, 4, '#745139');
    p(3, 8, 11, 1, '#b79a70'); p(7, 7, 3, 4, '#bca179'); p(8, 8, 1, 2, '#56412d');
  },
  plank(p) {
    p(1, 10, 13, 3, '#4c3a2d'); p(2, 10, 11, 1, '#9b7955'); p(6, 4, 3, 6, '#704f35');
    p(6, 4, 1, 6, '#a9845d'); p(10, 11, 2, 1, '#7d6044');
  },
  crack(p) {
    p(3, 4, 4, 1, '#40372f'); p(6, 4, 1, 4, '#40372f'); p(7, 7, 5, 1, '#40372f');
    p(11, 8, 1, 3, '#40372f'); p(8, 8, 3, 1, '#665a4a');
  },
  gears(p) {
    for (const [x, y] of [[3, 8], [9, 10], [8, 3]]) {
      p(x, y + 1, 5, 4, '#3b3d38'); p(x + 1, y, 3, 5, '#74736a');
      p(x + 2, y + 1, 1, 2, '#b2a58d'); p(x + 2, y + 3, 1, 1, '#393934');
    }
  },
  comp(p) {
    p(1, 12, 14, 3, 'rgba(30,26,21,.44)'); p(0, -2, 16, 15, '#2c2d29');
    p(1, -1, 14, 13, '#595c55'); p(1, -1, 14, 1, '#99988a');
    p(2, 1, 12, 6, '#313832'); p(3, 2, 7, 1, '#848c71'); p(3, 4, 9, 1, '#6e795f');
    p(3, 9, 3, 2, A.brass); p(9, 9, 3, 2, '#8a5c50');
  },
  tank(p) {
    p(3, 13, 10, 3, 'rgba(30,26,21,.48)'); p(3, -2, 10, 16, '#2e302b');
    p(4, 0, 8, 12, '#6b7366'); p(5, 0, 2, 11, '#9f9f85');
    p(6, -3, 4, 3, '#928c79'); p(4, 5, 8, 2, '#bb9d70');
  },
  plant(p) {
    p(4, 11, 9, 4, '#563e2f'); p(4, 8, 10, 3, '#a57355'); p(7, 3, 2, 5, '#68765a');
    p(4, 4, 4, 2, '#86916c'); p(8, 1, 4, 3, '#758060'); p(7, 6, 5, 2, '#59684d');
  },
  scrap(p) {
    p(2, 13, 12, 2, 'rgba(30,26,21,.42)'); p(2, 8, 5, 5, '#545752'); p(3, 7, 3, 2, '#9b9c8c');
    p(6, 11, 7, 3, '#727771'); p(9, 8, 4, 4, '#616761'); p(10, 8, 3, 1, '#a9a697');
  },
  desk(p) {
    p(1, 13, 15, 3, 'rgba(30,26,21,.42)'); p(1, 3, 14, 6, '#75563c'); p(1, 3, 14, 2, '#af8b64');
    p(2, 8, 2, 7, '#644c38'); p(12, 8, 2, 7, '#523d2e');
    p(4, 4, 7, 3, '#c4ae89'); p(5, 4, 5, 1, '#e0cdab'); p(7, 5, 3, 1, '#8d7659');
  },
  bench(p) {
    p(1, 13, 15, 2, 'rgba(30,26,21,.42)'); p(1, 4, 14, 4, '#855f40'); p(1, 4, 14, 1, '#bb9567');
    p(2, 8, 2, 6, '#574538'); p(12, 8, 2, 6, '#574538');
    p(4, 2, 4, 2, A.steel); p(10, 3, 3, 1, '#b58b63');
  },
  lamp(p) {
    p(5, 13, 7, 2, '#3d3329'); p(7, 0, 2, 13, '#76624c'); p(7, 0, 1, 12, '#a58b64');
    p(3, -6, 9, 5, '#604c37'); p(4, -5, 7, 3, '#d7af77'); p(5, -4, 5, 2, A.paper);
  },
  snow(p) {
    p(1, 13, 14, 2, '#697176'); p(2, 11, 12, 3, '#939fa1'); p(4, 9, 8, 3, '#c0c9c5');
    p(6, 8, 4, 2, '#d1d8d0'); p(10, 11, 3, 1, '#acb9bb'); p(3, 12, 3, 1, '#aebdbc');
  },
  icicle(p) {
    for (const [x, h] of [[2, 5], [5, 8], [8, 4], [12, 6]]) {
      p(x, 13, 2, h - 2, '#7292a5'); p(x, 13, 1, h, A.ice); p(x, 13, 1, 2, '#c1d0d2');
    }
  },
  frost(p) {
    p(6, 7, 3, 1, '#929b96'); p(4, 8, 3, 1, '#858e8b'); p(9, 8, 2, 1, '#8f9a96');
    p(5, 10, 1, 1, '#8c9491'); p(10, 9, 1, 1, '#8c9491');
  },
  snowman(p) {
    p(3, 13, 11, 3, 'rgba(30,27,23,.42)'); p(4, 7, 8, 7, '#aebabb'); p(3, 9, 10, 3, '#b3c0bf');
    p(4, 8, 5, 4, '#d0d8d0'); p(5, 0, 6, 6, '#cad3ce'); p(4, 2, 8, 3, '#b7c4c5');
    p(5, 2, 1, 1, A.dark); p(9, 2, 1, 1, A.dark); p(8, 3, 3, 1, '#a9754b');
    p(5, 6, 6, 1, A.red); p(10, 7, 1, 3, A.red); p(8, 9, 1, 1, A.dark);
  },
  sled(p) {
    p(1, 12, 14, 2, A.shadow); p(2, 13, 12, 1, '#777976');
    p(3, 8, 10, 3, '#764744'); p(3, 8, 10, 1, A.red);
    p(4, 11, 1, 2, '#a17c56'); p(11, 11, 1, 2, '#a17c56'); p(13, 9, 2, 1, A.wood);
  }
};

const PROP_LIGHT = { lamp: [8, -4, 44, 'rgba(255,230,150,.30)'], candle: [8, 7, 26, 'rgba(255,170,80,.30)'], comp: [8, 2, 22, 'rgba(95,224,138,.18)'] };
function bakeProps() {
  G.propSolid = new Set(); G.propLights = [];
  for (const [k, tx, ty] of G.room.props || []) {
    if (!PROPS[k]) continue;
    if (warmRoom() && warmProps[k]) {
      warmProps[k]((dx, dy, w, h, col) => box(tx * T + dx, ty * T + dy, w, h, col));
    } else PROPS[k](tx * T, ty * T);
    if (PROP_SOLID.includes(k)) G.propSolid.add(tx + ',' + ty);
    const l = PROP_LIGHT[k];
    if (l) {
      const color = warmRoom() ? (k === 'comp' ? 'rgba(169,172,126,.12)' : 'rgba(231,179,108,.26)') : l[3];
      G.propLights.push([tx * T + l[0], ty * T + l[1], l[2], color]);
    }
  }
}
G.bake = () => {
  const c = document.createElement('canvas'); c.width = G.CW; c.height = G.CH;
  X = c.getContext('2d'); X.translate(G.OX, G.OY);
  // стены вокруг комнаты до краёв экрана
  const ex = Math.ceil(G.OX / T), ey = Math.ceil(G.OY / T);
  const warm = warmRoom();
  for (let ty = -ey; ty < MH + ey; ty++) for (let tx = -ex; tx < MW + ex; tx++) if (tx < 0 || ty < 0 || tx >= MW || ty >= MH) {
    if (warm) academyWall(X, tx * T, ty * T, tx, ty);
    else wall(tx * T, ty * T, tx, ty);
  }
  X.fillStyle = warm ? 'rgba(26,23,20,.68)' : 'rgba(4,2,8,.45)';
  X.fillRect(-G.OX, -G.OY, G.CW, G.OY); X.fillRect(-G.OX, VH, G.CW, G.OY); X.fillRect(-G.OX, 0, G.OX, VH); X.fillRect(VW, 0, G.OX, VH);
  if (warm && G.room.bakeArt) G.room.bakeArt(X);
  else {
    for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) bakeTile(G.room.map[ty][tx], tx, ty);
  }
  if (warm && G.room.decorate) G.room.decorate(X);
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
function warmDoor(x, y, w, open, lift) {
  box(x + 1, y + 2, w - 2, 14, '#211c18');
  if (open) {
    box(x + 2, y + 11, w - 4, 5, '#594731');
    box(x + 2, y + 15, w - 4, 2, '#9d764a');
    box(x + 5, y + 17, w - 10, 1, '#846748');
  }
  if (lift < 1) {
    cx.save();
    cx.beginPath(); cx.rect(x, y + 2, w, 14); cx.clip();
    cx.translate(0, -Math.round(lift * 14));
    box(x + 1, y + 2, w - 2, 13, '#614631');
    for (let i = x + 2; i < x + w - 2; i += 5) {
      box(i, y + 2, 3, 13, (i - x) % 2 ? '#79583c' : '#886346');
      box(i, y + 2, 1, 12, '#9b7651');
      box(i + 1, y + 6, 1, 4, '#5e4534');
      box(i + 2, y + 8, 1, 2, '#a57b51');
    }
    for (const dy of [4, 11]) {
      box(x + 1, y + dy, w - 2, 3, '#34383a');
      box(x + 2, y + dy, w - 4, 1, '#898d87');
      for (let i = x + 3; i < x + w - 2; i += 6) box(i, y + dy + 1, 1, 1, '#b2aca0');
    }
    if (!open) {
      const lock = x + w / 2;
      box(lock - 3, y + 4, 6, 5, '#342921');
      box(lock - 2, y + 4, 4, 1, '#edc485');
      box(lock - 2, y + 5, 1, 2, A.brass); box(lock + 1, y + 5, 1, 2, '#8c6a43');
      box(lock - 4, y + 7, 8, 7, '#312820');
      box(lock - 3, y + 7, 6, 6, '#a47748');
      box(lock - 3, y + 7, 6, 1, '#f0c680'); box(lock - 3, y + 8, 1, 4, A.brass);
      box(lock - 1, y + 9, 2, 2, '#352923'); box(lock, y + 10, 1, 2, '#352923');
    }
    cx.restore();
  }
  for (const px of [x - 4, x + w]) {
    box(px, y + 1, 4, 15, A.shadow);
    box(px + 1, y + 2, 2, 12, A.stone);
    box(px + 1, y + 8, 2, 1, A.dark);
    box(px, y + 14, 4, 2, A.dark);
  }
  box(x - 4, y, w + 8, 1, '#a99a83');
  box(x - 4, y + 1, w + 8, 1, '#4d4236');
  box(x - 2, y + 15, w + 4, 1, open ? A.brass : '#52483b');
  if (G.room.law === null) {
    box(x - 4, y, w + 8, 1, A.brass);
    box(x - 3, y + 2, 1, 12, '#9e805a'); box(x + w + 2, y + 2, 1, 12, '#9e805a');
  }
}

function dynamicTiles() {
  const t = G.time, warm = warmRoom();
  for (const [tx, ty] of G.torches) {
    const x = tx * T, y = ty * T, f = RM ? 0 : Math.sin(t * 13 + tx) > .3 ? 1 : 0;
    if (warm) { G.academyFlame(cx, x + 8, y + 6, t); continue; }
    box(x + 6, y + 3 - f, 4, 5, '#ff6b2b'); box(x + 7, y + 2 - f, 2, 4, '#ffb347'); box(x + 7, y + 5, 2, 2, '#fff3a0');
  }
  for (const [tx, ty] of G.pits) {
    const broadPit = warm && G.room.law !== 'friction';
    if (broadPit && G.hash(tx + 31, ty) < .8) continue;
    for (let k = 0; k < (broadPit ? 1 : 2); k++) {
      const h = G.hash(tx * 7 + k, ty * 11), p = RM ? h : (h + t * (.15 + h * .2)) % 1;
      box(tx * T + ((h * 14) | 0), ty * T + 15 - ((p * 15) | 0), 1, 1, warm ? (p > .7 ? '#494035' : broadPit ? '#534638' : '#6a5742') : (p > .7 ? '#3d1f66' : '#6c3aa8'));
    }
  }
  if (G.doors.length) {
    const x0 = G.doors[0][0] * T, y0 = G.doors[0][1] * T, w = G.doors.length * T;
    const op = G.R && G.R.solved ? (G.R.doorT || 0) : 0;
    if (warm) { warmDoor(x0, y0, w, G.R?.solved, op); return; }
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
  const ink = warmRoom() ? A.shadow : '#140f1f', gold = warmRoom() ? A.amber : '#f1c40f';
  const dx = G.doors[0][0] * T + G.doors.length * T / 2, b = RM ? 0 : Math.round(Math.abs(Math.sin(G.time * 4)) * 4), y = T + 5 + b;
  cx.fillStyle = ink; cx.beginPath(); cx.moveTo(dx, y - 2); cx.lineTo(dx + 8, y + 7); cx.lineTo(dx + 3, y + 7); cx.lineTo(dx + 3, y + 14); cx.lineTo(dx - 3, y + 14); cx.lineTo(dx - 3, y + 7); cx.lineTo(dx - 8, y + 7); cx.closePath(); cx.fill();
  cx.fillStyle = gold; cx.beginPath(); cx.moveTo(dx, y); cx.lineTo(dx + 6, y + 6); cx.lineTo(dx + 2, y + 6); cx.lineTo(dx + 2, y + 13); cx.lineTo(dx - 2, y + 13); cx.lineTo(dx - 2, y + 6); cx.lineTo(dx - 6, y + 6); cx.closePath(); cx.fill();
  const ax = dx - G.P.x, ay = T + 8 - (G.P.y - 8), d = Math.hypot(ax, ay);
  if (d < 44) return;
  const ux = ax / d, uy = ay / d, r = 17 + (RM ? 0 : Math.sin(G.time * 6) * 2), px = G.P.x + ux * r, py = G.P.y - 8 + uy * r;
  const tri = (k, c) => { cx.fillStyle = c; cx.beginPath(); cx.moveTo(px + ux * (9 + k), py + uy * (9 + k)); cx.lineTo(px - ux * (3 + k) - uy * (4 + k), py - uy * (3 + k) + ux * (4 + k)); cx.lineTo(px - ux * (1 + k), py - uy * (1 + k)); cx.lineTo(px - ux * (3 + k) + uy * (4 + k), py - uy * (3 + k) - ux * (4 + k)); cx.closePath(); cx.fill(); };
  tri(1.5, ink); tri(0, gold);
}

/* ---------- предметы и объекты ---------- */
G.drawShadow = (x, y, w) => box(Math.round(x - w / 2), Math.round(y - 1), w, 2, 'rgba(0,0,0,.35)');
G.drawWeight = (x, y, m) => {
  x = Math.round(x); y = Math.round(y);
  if (warmRoom()) {
    G.academyMetal(cx, x - 6, y - 10, 12, 10, '#675b4b', '#c0a17a');
    box(x - 3, y - 13, 6, 3, '#342c23'); box(x - 2, y - 12, 4, 1, '#b39266');
    box(x - 3, y - 8, 6, 6, '#3a352c'); G.txt(m, x - 1, y - 7, A.paper);
    return;
  }
  G.drawShadow(x, y, 12);
  box(x - 3, y - 13, 6, 3, '#140f1f'); box(x - 6, y - 10, 12, 10, '#140f1f');
  box(x - 2, y - 12, 4, 1, '#5b6170'); box(x - 5, y - 9, 10, 8, '#5b6170'); box(x - 5, y - 9, 10, 1, '#7b8294');
  G.txt(m, x - 1, y - 7, '#f1c40f');
};
const sackSprite = pixelSprite([
  '....bbb.....', '....bLb.....', '.....db.....', '....dLd.....',
  '...dLLLdd...', '..dLLLLBbd..', '.dLLLBbBBbd.', '.dLLBBbBBbd.',
  'dLLLBBBBBbbd', 'dLLBLBBBbbdd', '.dBBBBbbddd.', '..dddddddd..'
], { d: '#54412f', b: '#a1855f', B: A.brass, L: '#e3c69b' });
const ballSprite = pixelSprite([
  '.....dddd.....', '...ddLLPPdd...', '..dLLLPPPPmd..', '.dLLLPPPPmPPd.',
  '.dLLPPmPPPPmd.', 'dLPPPPPPPPmmsd', 'dLPPPmPPPmmmsd', 'dPPPPPPmmmssod',
  'dPPmmmPmmssodd', '.dmmmmmmsssod.', '.dsmmmsssoood.', '..dsssoooood..',
  '...ddoooddd...', '.....dddd.....'
], { d: '#323633', L: '#cdd0be', P: '#a3aa9d', m: '#828d82', s: '#626f69', o: '#46544f' });
G.sprites = { ball: ballSprite, sack: sackSprite };   // те же спрайты рисуют картинки к вопросам
G.drawAcademySand = (tx, ty) => {
  const x = tx * T, y = ty * T;
  box(x, y + 2, T, 12, '#9b805d'); box(x, y + 3, T, 10, '#b79a70');
  box(x + 1, y + 4, 14, 6, A.brass); box(x + 2, y + 3, 10, 1, '#d7ba8e');
  box(x + 2, y + 12, 11, 1, '#a98a63');
  for (let k = 0; k < 7; k++) {
    box(x + 1 + Math.floor(G.hash(tx, k) * 13), y + 5 + Math.floor(G.hash(k, tx) * 7), k % 3 === 0 ? 2 : 1, 1, k % 2 ? '#d3b68b' : '#9c825f');
  }
};

function paintAcademyItem(ctx, kind, x, y) {
  const box = (px, py, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(px, py, w, h); };
  if (kind === 'sand') { ctx.drawImage(sackSprite, x - 6, y - 12); return; }
  if (kind === 'crystal') {
    box(x - 2, y - 14, 4, 12, '#4a4942'); box(x - 4, y - 10, 8, 6, '#55574f');
    box(x - 1, y - 14, 2, 11, '#c7c9b6'); box(x - 3, y - 10, 4, 5, '#e6e0ca');
    box(x + 1, y - 9, 2, 5, '#9a9e8e'); box(x - 1, y - 4, 2, 2, '#786d59');
  } else if (kind === 'battery' || kind === 'fuel') {
    const fuel = kind === 'fuel';
    G.academyMetal(ctx, x - 4, y - 13, 8, 12, fuel ? '#637063' : '#785539', '#c5a77c');
    box(x - 1, y - 15, 2, 2, '#b4b2a3'); box(x - 2, y - 10, 4, 3, fuel ? '#a0a78c' : A.amber);
    box(x - 2, y - 6, 4, 1, '#302d26');
  } else if (kind === 'magnet') {
    box(x - 6, y - 12, 12, 4, '#393430'); box(x - 6, y - 10, 4, 9, '#393430');
    box(x + 2, y - 10, 4, 9, '#393430'); box(x - 5, y - 11, 9, 2, '#755d54');
    box(x - 5, y - 10, 3, 7, G.poleColors.N); box(x + 2, y - 10, 3, 7, G.poleColors.S);
    box(x - 5, y - 4, 3, 2, A.steel); box(x + 2, y - 4, 3, 2, A.steel);
  }
}

G.drawItem = (kind, x, y) => {
  x = Math.round(x); y = Math.round(y);
  const bob = RM ? 0 : Math.round(Math.sin(G.time * 3 + x) * 1);
  if (warmRoom()) {
    G.academyShadow(cx, x, y, kind === 'sand' ? 11 : 10, kind === 'sand' ? 4 : 3);
    paintAcademyItem(cx, kind, x, y + bob);
    return;
  }
  G.drawShadow(x, y, 10); y += bob;
  if (kind === 'sand') { box(x - 6, y - 10, 12, 10, '#3a2a14'); box(x - 5, y - 9, 10, 8, '#c9a45c'); box(x - 2, y - 12, 4, 3, '#8a6a32'); box(x - 3, y - 6, 1, 1, '#a8853f'); box(x + 2, y - 4, 1, 1, '#a8853f'); }
  if (kind === 'magnet') { box(x - 6, y - 12, 12, 11, '#140f1f'); box(x - 5, y - 11, 10, 3, '#c0392b'); box(x - 5, y - 11, 3, 8, '#c0392b'); box(x + 2, y - 11, 3, 8, '#2e5fbf'); box(x + 2, y - 11, 3, 3, '#2e5fbf'); box(x - 5, y - 4, 3, 2, '#d0d4dc'); box(x + 2, y - 4, 3, 2, '#d0d4dc'); box(x - 2, y - 8, 4, 6, 'rgba(0,0,0,0)'); }
  if (kind === 'fuel') { box(x - 5, y - 13, 10, 13, '#140f1f'); box(x - 4, y - 12, 8, 11, '#2fae5a'); box(x - 4, y - 12, 2, 11, '#5fe08a'); box(x - 2, y - 15, 4, 3, '#140f1f'); box(x - 1, y - 14, 2, 2, '#d0d4dc'); box(x - 2, y - 8, 4, 3, '#0f3d1f'); }
  if (kind === 'crystal') { cx.fillStyle = '#140f1f'; cx.beginPath(); cx.moveTo(x, y - 16); cx.lineTo(x + 6, y - 8); cx.lineTo(x, y); cx.lineTo(x - 6, y - 8); cx.closePath(); cx.fill(); cx.fillStyle = '#9d6bff'; cx.beginPath(); cx.moveTo(x, y - 14); cx.lineTo(x + 4, y - 8); cx.lineTo(x, y - 2); cx.lineTo(x - 4, y - 8); cx.closePath(); cx.fill(); box(x - 1, y - 12, 2, 5, '#e6d2ff'); }
  if (kind === 'battery') { box(x - 4, y - 13, 8, 12, '#140f1f'); box(x - 3, y - 12, 6, 4, '#f1c40f'); box(x - 3, y - 8, 6, 6, '#2b2b33'); box(x - 1, y - 14, 2, 1, '#d0d4dc'); }
};
G.drawBall = (x, y, z) => {
  const r = Math.max(1, 6 * (z == null ? 1 : z));
  if (warmRoom()) {
    if (z == null || z >= 1) G.academyShadow(cx, x + 1, y + 6, 13, 4);
    const size = Math.round(2 * (r + 1));
    cx.drawImage(ballSprite, Math.round(x - size / 2), Math.round(y - size / 2), size, size);
    return;
  }
  if (z == null || z >= 1) { cx.fillStyle = 'rgba(0,0,0,.35)'; cx.beginPath(); cx.ellipse(x, y + 5, 6, 2, 0, 0, 7); cx.fill(); }
  cx.fillStyle = '#140f1f'; cx.beginPath(); cx.arc(x, y, r + 1, 0, 7); cx.fill();
  cx.fillStyle = '#8d93a3'; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill();
  cx.fillStyle = '#d8dce6'; cx.beginPath(); cx.arc(x - r * .35, y - r * .35, r * .35, 0, 7); cx.fill();
};
G.drawCrate = (px, py, kind) => {
  const x = Math.round(px), y = Math.round(py);
  if (warmRoom()) {
    G.academyMetal(cx, x, y, T, 15, kind === 'iron' ? '#666e6c' : '#4f4d46', '#b3b6ab');
    if (kind === 'iron') {
      box(x + 3, y + 5, 10, 4, '#464c4c'); box(x + 4, y + 5, 8, 1, '#999f97');
      box(x + 6, y + 6, 4, 2, '#303636'); box(x + 4, y + 11, 8, 1, '#848a84');
    } else {
      box(x + 2, y + 4, 5, 8, G.poleColors.N); box(x + 9, y + 4, 5, 8, G.poleColors.S);
      box(x + 2, y + 4, 5, 1, '#b17c70'); box(x + 9, y + 4, 5, 1, '#8da4aa');
      G.txt('N', x + 3, y + 6, A.paper); G.txt('S', x + 10, y + 6, A.paper);
    }
    return;
  }
  box(x + 1, y + 13, 15, 3, 'rgba(0,0,0,.35)');
  box(x, y, T, T - 1, '#140f1f');
  if (kind === 'iron') { box(x + 1, y + 1, 14, 13, '#6f7486'); box(x + 1, y + 1, 14, 2, '#959aab'); box(x + 2, y + 6, 12, 1, '#565b6b'); [[2, 3], [12, 3], [2, 11], [12, 11]].forEach(([a, b]) => box(x + a, y + b, 2, 2, '#b4b9c7')); }
  else { box(x + 1, y + 1, 7, 13, '#c0392b'); box(x + 8, y + 1, 7, 13, '#2e5fbf'); box(x + 1, y + 1, 14, 2, 'rgba(255,255,255,.25)'); G.txt('N', x + 3, y + 6, '#fff'); G.txt('S', x + 10, y + 6, '#fff'); }
};
G.drawPlate = (tx, ty, on, w) => {
  const x = tx * T, y = ty * T, ww = (w || 1) * T;
  if (warmRoom()) {
    const rim = on ? '#e9b36c' : '#b8bcb5', center = x + ww / 2, deck = y + (on ? 5 : 3);
    G.academyShadow(cx, center, y + 13, ww - 2, 4);
    box(x + 1, y + 2, ww - 2, 13, '#292a26');
    box(x + 2, y + 3, ww - 4, 10, '#78807b');
    box(x + 4, y + 5, ww - 8, 7, '#414945');
    box(x + 5, deck, ww - 10, 7, on ? '#8a6039' : '#5f6b69');
    box(x + 5, deck, ww - 10, 1, rim);
    box(x + 5, deck + 6, ww - 10, 1, on ? '#c39660' : '#34403f');
    for (const offset of ww > 16 ? [-11, 10] : [-5, 4]) {
      box(center + offset, y + 4, 2, 7, '#303634');
      box(center + offset, y + 5, 1, 5, rim);
    }
    const inlay = ww > 16 ? 5 : 3;
    box(center - inlay, deck + 2, inlay * 2, 3, on ? '#f2c989' : '#3f4a48');
    box(center - inlay + 2, deck + 2, (inlay - 2) * 2, 2, on ? '#fff0c9' : '#aebbb7');
    for (const stud of [x + 3, x + ww - 4]) box(stud, y + 3, 1, 1, '#d0d0c1');
    return;
  }
  box(x + 1, y + 1, ww - 2, T - 2, '#140f1f'); box(x + 2, y + 2, ww - 4, T - 4, on ? '#7d4fd1' : '#2a2139');
  box(x + 2, y + 2, ww - 4, 1, on ? '#c9a6ff' : '#6c4aa8');
  box(x + ww / 2 - 3, y + 6, 6, 4, on ? '#e6d2ff' : '#4a3a6a');
};
G.drawMagnetOn = (tx, ty, pole, facing) => {
  const x = tx * T, y = ty * T, other = pole === 'N' ? 'S' : 'N', col = p => warmRoom() ? G.poleColors[p] : p === 'N' ? '#c0392b' : '#2e5fbf';
  box(x + 1, y + 4, 14, 8, '#140f1f');
  const fx = facing > 0 ? x + 8 : x + 2, bx = facing > 0 ? x + 2 : x + 8;
  box(fx, y + 5, 6, 6, col(pole)); box(bx, y + 5, 6, 6, col(other));
  G.txt(pole, fx + 1, y + 6, warmRoom() ? A.paper : '#fff');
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
  if (P.step <= 0) {
    P.step = P.running ? .17 : .3;
    const tx = Math.floor(P.x / T), ty = Math.floor(P.y / T);
    const sand = G.room.law === 'friction' && ty === 7 && G.R.sand[tx];
    G.sfx.step(sand ? 'sand' : 'stone', G.tile(tx, ty) === 'i' && !sand ? .65 : 1);
  }
  if (P.running && !RM) { P.puff -= dt; if (P.puff <= 0) { P.puff = .07; G.dust.push({ x: P.x - P.face * 4, y: P.y, t: 0 }); } }
};
G.drawDust = dt => {
  G.dust = G.dust.filter(d => (d.t += dt) < .35);
  for (const d of G.dust) { const k = d.t / .35, r = 1 + Math.round(k * 2); box(Math.round(d.x - r), Math.round(d.y - 1 - k * 4), r * 2, r, `rgba(${warmRoom() ? '195,164,119' : '200,190,220'},${.35 * (1 - k)})`); }
};
G.drawPlayer = () => {
  const P = G.P, x = Math.round(P.x), fr = P.moving ? Math.floor(P.walk * 8) % 2 : 0;
  const hop = P.hop > 0 ? Math.round(Math.sin(P.hop / .18 * Math.PI) * 3) : 0, z = Math.round(P.z || 0), y = Math.round(P.y) - hop - z, sc = P.sc == null ? 1 : P.sc;
  if (sc >= 1 && !G.room.side) {
    const width = hop || z > 2 ? Math.max(4, 8 - z / 6) : 10;
    if (warmRoom()) G.academyShadow(cx, x, Math.round(P.y) + 1, width, 3);
    else G.drawShadow(x, Math.round(P.y) + 1, width);
  }
  cx.save(); if (sc < 1) { cx.globalAlpha = Math.max(0, sc); cx.translate(x, y); cx.scale(sc, sc); cx.translate(-x, -y); }
  if (P.face < 0) { cx.translate(x * 2, 0); cx.scale(-1, 1); }
  cx.drawImage(G.HERO_BIG[fr], x - 7, y - 16); cx.restore();
  if (G.room.carryDraw) G.room.carryDraw(G.R, x, y - 16);
};

/* ---------- цели для кнопки E ---------- */
// Одна кнопка действия. key: 'F' у цели значит «положить / поставить»: при выборе она чуть важнее соседней.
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
    G.card(`<p class="edu-kicker">Свиток ${n} из ${all}</p><h3>Знаешь ли ты?</h3><p class="scroll-copy">${text}</p>`, 'Закрыть', () => G.toast(`Свитков найдено: ${n} из ${all}`), true);
  } }];
}
// Одна кнопка действия E: ближайшая цель (положить чуть важнее, чем взять). fallback — только если рядом больше ничего нет.
G.target = () => {
  if (!G.R || G.R.sim || !G.room) return null;
  const X = G.P.x, Y = G.P.y - 4; let best = null, bd = 1e9, back = null;
  for (const t of G.allTargets()) {
    const d = Math.hypot(t.x - X, t.y - Y); if (d >= (t.r || 16)) continue;
    if (t.fallback) { back = back || t; continue; }
    const s = d - ((t.key || 'E') === 'F' ? 4 : 0);
    if (s < bd) { bd = s; best = t; }
  }
  return best || back;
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
    if (d < (t.tapR || TAPR) && d < bd) { bd = d; best = t; }   // tapR — у мелких соседних целей (клетки льда)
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

G.act = () => {
  if (G.ui) { G.uiNext(); return; }
  if (!G.playing || !G.R || G.R.sim) return;
  const t = G.target();
  if (t) { G.goal = null; doTarget(t); }
};

/* ---------- свет ---------- */
function lighting() {
  if (warmRoom() && G.room.drawLighting) return G.room.drawLighting();
  const hl = G.rift ? riftHeal() : 1, warm = warmRoom();
  cx.save();
  const shade = warm ? `rgba(40,37,32,${(G.room.side ? .24 : .17) - .05 * hl})` : `rgba(6,2,14,${(G.rift ? .48 - .16 * hl : .40).toFixed(3)})`;
  if (!warm || !G.room.decorate) box(-G.OX, -G.OY, G.CW, G.CH, shade);
  cx.globalCompositeOperation = 'lighter';
  const L = [];
  for (const [tx, ty] of G.torches) {
    if (warm) {
      const x = G.C(tx), y = ty * T + 6;
      const flicker = G.academyFlicker(G.time, tx + ty);
      L.push([x, y + (ty === 0 ? 12 : -12), 75, .31 + flicker], [x, y, 24, .32 + flicker]);
      cx.globalAlpha = .31 + flicker;
      const bricks = ty === 0 ? [[0, 9, 15], [7, 13, 11]] : [[-1, 1, 13], [7, 9, 14]];
      for (const [dx, dy, w] of bricks) box(x + dx - 9, ty * T + dy, w, 1, '#a17c53');
      cx.globalAlpha = 1;
    } else {
      L.push([G.C(tx), ty === 0 ? 20 : ty * T - 4, 58 + (RM ? 0 : Math.sin(G.time * 9 + tx) * 3), 'rgba(255,150,60,.22)']);
    }
  }
  if (scrollOpen()) L.push([G.C(G.room.scroll[0]), G.room.scroll[1] * T + 6, 22, warm ? .14 : 'rgba(255,230,160,.22)']);
  if (G.doors.length) {
    const dx = G.doors[0][0] * T + G.doors.length * T / 2;
    const pu = RM ? .5 : (Math.sin(G.time * 4) + 1) / 2;
    if (warm) {
      L.push(G.R?.solved ? [dx, 14, 52, .3] : [dx, 9, 30, .12]);
    } else if (G.R?.solved) {
      L.push([dx, 14, 70 + pu * 10, `rgba(176,124,255,${(.4 + .2 * pu).toFixed(3)})`], [dx, 10, 30, 'rgba(255,240,200,.25)']);
    } else L.push([dx, 10, 34, 'rgba(176,124,255,.18)']);
  }
  if (G.room.lights) L.push(...G.room.lights(G.R));
  if (G.propLights) L.push(...G.propLights);
  if (!warm) {
    if (G.rift && hl < 1) for (const c of G.rift.cracks) L.push([c.mx, c.my, 26, `rgba(150,90,255,${(.16 * (1 - hl)).toFixed(3)})`]);
    L.push([G.P.x, G.P.y - 6, 40, 'rgba(255,220,180,.10)']);
  }
  for (const [x, y, r, color] of L) {
    if (typeof color === 'number') { G.academyGlow(cx, x, y, r, color); continue; }
    const g = cx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    cx.fillStyle = g; cx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  cx.restore();
}
function prompt() {
  if (G.ui || !G.playing || G.fx) return;
  const e = G.target(), bob = RM ? 0 : Math.round(Math.sin(G.time * 6)), both = false;
  const badge = (target, key, offset, paper) => {
    if (!target || target.noPrompt) return;
    const verb = both ? '' : /^(взять|положить|насыпать|забрать|заправить|прочитать)(?=\s|$)/u
      .exec(target.label || '')?.[1] || '';
    cx.font = '9px "Pixeloid Sans", sans-serif';
    const width = verb ? 14 + Math.ceil(cx.measureText(verb).width) : 11;
    const x = Math.max(-G.OX + 2, Math.min(VW + G.OX - width - 2, Math.round(target.x - width / 2) + offset));
    const y = Math.max(-G.OY + 2, Math.round(target.y) - (verb ? 21 : 19) + bob);
    box(x, y, width, 11, '#302820');
    box(x + 1, y + 1, 9, 9, paper);
    G.txt(key, x + 4, y + 3, '#302820');
    if (verb) {
      cx.fillStyle = A.paper;
      cx.fillText(verb, x + 12, y + 9);
    }
  };
  cx.save(); cx.textAlign = 'left'; cx.textBaseline = 'alphabetic';
  badge(e, 'E', 0, e && (e.key || 'E') === 'F' ? A.amber : A.paper);
  cx.restore();
}
G.render = () => {
  cx.setTransform(1, 0, 0, 1, 0, 0);
  const dt = G.dt || 0;
  if (G.shakeT > 0) G.shakeT = Math.max(0, G.shakeT - dt);
  const sh = G.shakeT > 0 ? G.shakeA * Math.min(1, G.shakeT * 4) : 0, sx = Math.round((Math.random() * 2 - 1) * sh), sy = Math.round((Math.random() * 2 - 1) * sh);
  if (G.R && G.R.solved && (G.R.doorT || 0) < 1) {
    const was = G.R.doorT || 0; G.R.doorT = Math.min(1, was + dt * 1.1);
    if (G.doors.length && Math.random() < .5) G.burst(G.doors[0][0] * T + Math.random() * G.doors.length * T, T + 2, 1, warmRoom() ? [A.stone, A.brass] : ['#8a7a9c', '#5a4a6c'], 15, 30);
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
  if (G.pageX != null) drawPage(G.pageX);
  else if (G.fadeA > 0) { cx.fillStyle = `rgba(5,2,10,${G.fadeA})`; cx.fillRect(-G.OX, -G.OY, G.CW, G.CH); }
  cx.setTransform(1, 0, 0, 1, 0, 0);
};
// Перелистывание: лист бумаги с линовкой, загнутый край и тень. pos: 1 — лист за правым краем, 0 — накрыл экран, −1 — ушёл влево.
function drawPage(pos) {
  if (RM) { cx.fillStyle = `rgba(5,2,10,${G.fadeA})`; cx.fillRect(-G.OX, -G.OY, G.CW, G.CH); return; }
  const top = -G.OY, H = G.CH, W = G.CW, L = Math.round(-G.OX + Math.max(0, pos) * W), R = Math.round(-G.OX + W + Math.min(0, pos) * W);
  if (R <= L) return;
  const curl = Math.round(10 * Math.sin(Math.PI * Math.abs(pos)));
  cx.fillStyle = 'rgba(20,14,10,.35)'; cx.fillRect(L - 5 - curl, top, 5 + curl, H); cx.fillRect(R, top, 5, H);
  cx.fillStyle = '#ead8b6'; cx.fillRect(L, top, R - L, H);
  cx.fillStyle = '#d6bf98'; for (let y = top + 18; y < top + H; y += 11) cx.fillRect(L + 4, y, R - L - 8, 1);
  cx.fillStyle = 'rgba(156,83,80,.45)'; if (L + 28 < R) cx.fillRect(L + 28, top, 1, H);
  cx.fillStyle = '#c4a47a'; cx.fillRect(L, top, 2, H);
  if (curl > 1) { cx.fillStyle = '#f6ead2'; cx.fillRect(L, top, curl, H); cx.fillStyle = '#cdb08a'; cx.fillRect(L + curl, top, 1, H); }
}

/* ---------- окна, диалоги, подсказки ---------- */
const md = $('modal');
new MutationObserver(() => document.body.classList.toggle('modal-on', md.classList.contains('on'))).observe(md, { attributes: true, attributeFilter: ['class'] });
G.closeUI = () => { G.ui = null; md.className = ''; md.innerHTML = ''; md.onclick = null; };
G.dialog = (lines, done) => { G.ui = { t: 'dlg', lines, i: 0, done }; showLine(); };
function showLine() {
  const [w, s] = G.ui.lines[G.ui.i];
  md.className = 'on dlg';
  md.innerHTML = '<div class="box"><span class="next">E — дальше</span><div class="who"></div><p class="say"></p></div>';
  md.querySelector('.who').textContent = w; md.querySelector('.say').textContent = s; G.faceBox(md.querySelector('.box'), w, s); G.sfx.blip();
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
  const u = G.ui = { t: 'card', go: () => { if (performance.now() < until) return; G.sfx.blip(); G.closeUI(); go && go(); } };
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
  G.ui = { t: 'ask' }; md.className = paper ? 'on card' : 'on card encounter';
  md.innerHTML = `<div class="box${paper ? ' paper' : ''}">${html}<div class="opts answer-options">${opts.map((o, i) => `<button data-i="${i}">${o}</button>`).join('')}</div></div>`;
  md.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { G.au(); G.sfx.blip(); G.closeUI(); done(+b.dataset.i); });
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
G.toast = (s, sec, mood) => { const t = $('toast'); t.textContent = s; const f = !!mood || /Учебник:/.test(s); t.classList.toggle('has-face', f); if (f) G.face(t, mood || G.moodOf(s)); t.classList.add('on'); tt = sec || 3.2; };
G.tickToast = dt => { if (tt > 0) { tt -= dt; if (tt <= 0) $('toast').classList.remove('on'); } };
/* ---------- быстрые настройки опыта: room.quick(R) → [{ v: 'текст', step(d) | null }] ---------- */
// Меняются прямо в комнате (Z −, X +, C — следующая), учебник открывать не нужно.
G.qi = 0;
const qEl = $('quick');
const quickList = () => G.room && G.R && G.room.quick && G.S.phase === 'play' && !G.R.solved ? G.room.quick(G.R) : [];
// у ручки есть место (at: [x, y] в клетках): подошёл — она выбрана сама. Издалека (с платформы) — C, следующая ручка
const placed = L => L.length > 1 && L.every(q => q.at);
function nearQuick(L) {
  if (!placed(L) || !G.P) return;
  let best = -1, bd = 30;
  L.forEach((q, i) => { const d = Math.hypot(q.at[0] * T + 8 - G.P.x, q.at[1] * T + 8 - (G.P.y - 4)); if (d < bd) { bd = d; best = i; } });
  if (best >= 0) G.qi = best;
}
G.quickStep = d => {
  const L = quickList(); if (!L.length || !G.playing || G.ui) return;
  const q = L[G.qi % L.length]; if (!q.step) { G.toast(q.why || 'Это пока нельзя менять'); return; }
  if (G.R.sim && !G.room.liveQuick) { G.toast('Подожди, опыт идёт. Или нажми R — начать заново'); return; }
  q.step(d); if (!q.sounds) G.sfx.blip(); if (G.room.onQuick) G.room.onQuick(G.R); G.refresh();
};
G.quickNext = () => { const L = quickList(); if (L.length > 1) { G.qi = (G.qi + 1) % L.length; G.sfx.blip(); } };
qEl.addEventListener('pointerdown', e => { const b = e.target.closest('[data-q]'); if (!b) return; e.preventDefault(); G.au(); if (b.dataset.q === 'n') G.quickNext(); else G.quickStep(+b.dataset.q); });
let lastQ = '';
function quickHud() {
  const L = G.playing || (G.R && G.R.sim) ? quickList() : [];
  nearQuick(L);
  const key = L.map(q => q.v + !!q.step).join('|') + G.qi;
  document.body.classList.toggle('hasq', L.length > 0);
  if (key === lastQ) return; lastQ = key;
  if (!L.length) { qEl.hidden = true; return; }
  const q = L[G.qi % L.length];
  qEl.hidden = false;
  if (q.toggle) qEl.innerHTML = `<span class="qv"></span><button data-q="1" aria-label="${q.toggle}">⇄ ${q.toggle} <kbd class="kk">Z</kbd></button>`;
  else qEl.innerHTML = `<button data-q="-1" aria-label="Меньше"><kbd class="kk">Z</kbd> −</button><span class="qv${q.step ? '' : ' off'}"></span><button data-q="1" aria-label="Больше">+ <kbd class="kk">X</kbd></button>${L.length > 1 ? `<button data-q="n" aria-label="Следующая настройка"><kbd class="kk">C</kbd> ▸ ${G.qi % L.length + 1}/${L.length}</button>` : ''}`;
  qEl.querySelector('.qv').textContent = q.v;
}
const inventoryArt = { friction: 'sand', gravity: 'crystal', magnet: 'magnet', orbit: 'fuel' };
const inventoryIcons = new Map();
let lastHint = '', lastInv = '', lastTags = '';
let lastStage, lastRoom;
const keysEl = document.getElementById('keys'), KEYS0 = keysEl ? keysEl.innerHTML : '';
const padA = document.querySelector('.pad .a'), padP = document.querySelector('.pad .p'), padF = document.querySelector('.pad .f');
// подсказка, полоска настройки и задание не закрывают героя: подсказка уезжает наверх, остальное становится прозрачным
let toastDown = null;
function keepHeroVisible() {
  const t = $('toast'), q = $('quick'), gb = $('goalBar');
  if (!G.P || G.S.phase !== 'play' || !cv) { t.classList.remove('up'); q.classList.remove('ghost'); gb.classList.remove('ghost'); return; }
  const c = cv.getBoundingClientRect(), kx = c.width / G.CW, ky = c.height / G.CH;
  const hx = c.left + (G.P.x + G.OX) * kx, top = c.top + (G.P.y - 26 + G.OY) * ky, bot = c.top + (G.P.y + 3 + G.OY) * ky, hw = 9 * kx;
  const hits = r => r && r.width > 0 && hx + hw > r.left && hx - hw < r.right && bot > r.top - 6 && top < r.bottom + 6;
  if (!t.classList.contains('up') && t.classList.contains('on')) toastDown = t.getBoundingClientRect();
  t.classList.toggle('up', hits(toastDown));
  q.classList.toggle('ghost', !q.hidden && hits(q.getBoundingClientRect()));
  // Задание прозрачнеет, когда под ним герой (с запасом вверх: там ящик или гиря, которые он ведёт)
  // или предмет, который сейчас нужно вести (подпись с focus: true). Новое задание первые 4 с видно полностью.
  const g = gb.getBoundingClientRect(), up = 24 * ky, now = performance.now();
  if (gb.textContent !== goalText) { goalText = gb.textContent; goalAt = now; }
  const over = r => r.width > 0 && r.right > g.left && r.left < g.right && r.bottom > g.top && r.top < g.bottom;
  const under = g.width > 0 && (hx + hw > g.left && hx - hw < g.right && bot > g.top && top - up < g.bottom
    || [...$('tags').querySelectorAll('.focus')].some(el => over(el.getBoundingClientRect())));
  gb.classList.toggle('ghost', under && now - goalAt > 4000);
}
let goalText = '', goalAt = 0;
// Строка клавиш внизу: только то, что нужно прямо сейчас (R — на кнопке «Запуск»). Остальное — в меню «Управление».
const rWord = () => G.room.rLabel || (G.R.sim || G.R.cool > 0 ? 'заново' : 'запуск');
const canRun = () => G.room && G.room.run && G.R && !G.R.solved && G.S.phase === 'play';
function keyBar() {
  if (!G.room || !G.R || G.S.phase !== 'play') return '';
  const L = [];
  if (!G.walked) L.push('<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> идти');
  if (G.room.side) L.push('<kbd>Space</kbd> прыжок');
  return L.join(' · ');
}
// Карточка «четыре клавиши»: в режиме жюри при входе в комнату и один раз в начале игры
G.keyCard = () => {
  const el = $('keycard'); if (!el || matchMedia('(pointer:coarse)').matches) return;
  const row = (k, t) => `<span><b>${k}</b>${t}</span>`;
  el.innerHTML = row('<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>', 'идти') + row('<kbd>E</kbd>', 'действие') + (G.room && G.room.quick ? row('<kbd>Z</kbd><kbd>X</kbd>', G.room.zx || 'меньше / больше') : '')
    + (G.room && G.room.side ? row('<kbd>Space</kbd>', 'прыжок') : '') + (G.room && G.room.run ? row('<kbd>R</kbd>', G.room.rLabel || 'запуск') : '');
  el.hidden = false; el.classList.remove('off'); clearTimeout(G.keyCard.t);
  G.keyCard.t = setTimeout(() => { el.classList.add('off'); setTimeout(() => { el.hidden = true; }, 400); }, 6000);
};
const runEl = $('runBtn');
if (runEl) runEl.addEventListener('click', () => { G.au(); G.runSim(); });
function runButton() {
  if (!runEl) return;
  const show = canRun() && G.playing && !G.ui;
  runEl.hidden = !show;
  if (show) { const t = rWord(), w = t[0].toUpperCase() + t.slice(1); if (runEl.dataset.t !== w) { runEl.dataset.t = w; runEl.innerHTML = `${t === 'запуск' ? '▶' : '↺'} ${w} <kbd>R</kbd>`; } }
}
G.hud = () => {
  keepHeroVisible();
  document.body.classList.toggle('academy-room', warmRoom() && G.S.phase === 'play');
  const fl = G.room && (G.room.padF || (G.room.side ? 'Прыжок' : G.room.objs ? 'Сброс' : 'Запуск'));
  if (G.R && G.R.stage !== undefined && G.R.stage !== lastStage) { const fresh = lastStage !== undefined && lastRoom === G.R; lastStage = G.R.stage; lastRoom = G.R; if (fresh && G.refresh) G.refresh(); }
  const kh = keyBar(); if (keysEl && keysEl.dataset.k !== kh) { keysEl.innerHTML = kh; keysEl.dataset.k = kh; } if (padF && padF.textContent !== fl) padF.textContent = fl;
  runButton();
  const on = G.playing && !G.ui, e = on ? G.target() : null, f = null;
  const pa = 'E<br>' + ((e && /^\S+/u.exec(e.label || '')?.[0].replace(/:$/, '')) || 'взять'); if (padA && padA.innerHTML !== pa) padA.innerHTML = pa;
  const h = e && e.label ? `E — ${e.label}` : '';
  if (h !== lastHint) {
    const hint = $('hint');
    hint.textContent = h;
    if (warmRoom()) {
      hint.textContent = '';
      for (const [target, key] of [[e, 'E']]) {
        if (!target?.label) continue;
        if (hint.childNodes.length) hint.append(' · ');
        const badge = document.createElement('kbd');
        badge.textContent = key;
        hint.append(badge, ' — ' + target.label);
      }
    }
    lastHint = h; padA.classList.toggle('on', !!e);
  }
  quickHud();
  const inv = G.room && G.room.invText && G.S.phase === 'play' ? G.room.invText(G.R) : '';
  if (inv !== lastInv) {
    const kind = inventoryArt[G.room?.law], slot = $('inv');
    slot.textContent = inv;
    if (inv && kind) {
      if (!inventoryIcons.has(kind)) {
        const icon = document.createElement('canvas');
        icon.width = icon.height = 16; icon.className = 'item-icon'; icon.setAttribute('aria-hidden', 'true');
        paintAcademyItem(icon.getContext('2d'), kind, 8, 15);
        inventoryIcons.set(kind, icon);
      }
      slot.prepend(inventoryIcons.get(kind));
    }
    lastInv = inv;
  }
  // надписи поверх поля: room.tags(R) → [{ x, y, text, below, focus }]; focus — предмет, который не должно закрывать задание
  const tags = G.room && G.R && G.room.tags && G.S.phase === 'play' && !G.fading ? G.room.tags(G.R).slice() : [];
  if (G.R && G.R.solved && on && G.S.phase === 'play' && !G.fading && G.doors && G.doors.length) tags.push({ x: G.doors[0][0] * T + G.doors.length * T / 2, y: T + 22, text: 'Выход', below: true });
  const key = JSON.stringify(tags) + G.CW + 'x' + G.CH;
  if (key !== lastTags) {
    lastTags = key;
    $('tags').innerHTML = tags.map(t => `<span class="tag${t.below ? ' below' : ''}${t.side ? ' side' : ''}${t.focus ? ' focus' : ''}" style="left:${(t.x + G.OX) / G.CW * 100}%;top:${(t.y + G.OY) / G.CH * 100}%"></span>`).join('');
    const c = cv && cv.getBoundingClientRect();
    [...$('tags').children].forEach((el, i) => {
      el.textContent = tags[i].text;
      if (!c) return;   // подпись у края поля не уезжает за экран
      const r = el.getBoundingClientRect(), L = Math.max(c.left, 0) + 4, Rr = Math.min(c.right, innerWidth) - 4;
      if (r.left < L) el.style.marginLeft = (L - r.left) + 'px'; else if (r.right > Rr) el.style.marginLeft = (Rr - r.right) + 'px';
    });
  }
};

/* ---------- ввод ---------- */
G.keys = { u: 0, d: 0, l: 0, r: 0, run: 0 };
const KM = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('input') && e.code !== 'Tab' && e.code !== 'Escape') return;
  if (e.target.tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter')) return;
  const k = KM[e.code];
  if (k) { G.keys[k] = 1; e.preventDefault(); G.au(); if (G.playing && !G.ui) G.walked = true; }
  if (e.code === 'Space' && G.room && G.room.side && G.playing && !G.ui) { G.keys.u = 1; e.preventDefault(); G.au(); return; }   // вид сбоку: пробел — прыжок
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') G.keys.run = 1;
  if (e.code === 'KeyM' && !e.repeat) { G.au(); G.setMusicBtn(G.music.toggle()); }
  if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); G.au(); if (!e.repeat) G.act('E'); }
  if (e.code === 'KeyF') { e.preventDefault(); G.au(); if (!e.repeat) G.act(); }   // F — старая привычка, делает то же, что E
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
// внутри iframe (itch.io) клавиши идут в игру только после фокуса: забираем его при загрузке и при любом нажатии
if (window.top !== window) { addEventListener('load', () => window.focus()); addEventListener('pointerdown', () => window.focus(), true); }
addEventListener('contextmenu', e => { if (!(e.target.closest && e.target.closest('input,textarea'))) e.preventDefault(); if (performance.now() - touchAt > 2000 && !G.stick.on) releaseKeys(); });
addEventListener('mousedown', e => { if (e.button !== 0) releaseKeys(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { releaseKeys(); stickOff(); } });
// если браузер не прислал keyup (меню, системные клавиши), клавиша отпускается, когда её больше не держат
addEventListener('keydown', e => { if (e.repeat) return; if (e.code === 'MetaLeft' || e.code === 'MetaRight' || e.code === 'ContextMenu') releaseKeys(); });
for (const b of document.querySelectorAll('.pad button')) {
  const k = b.dataset.k;
  b.addEventListener('pointerdown', e => {
    e.preventDefault(); G.au();
    if (k === 'act' || k === 'put') G.act();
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
