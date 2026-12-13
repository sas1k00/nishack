/* Катсцена в начале: как семиклассник попал внутрь учебника физики.
   Каждая сцена — текст и функция рисования на холсте 384×224. E, пробел или клик — дальше, «Пропустить» — сразу к игре. */
{
const cx = G.cx, VW = G.VW, VH = G.VH;
const b = (x, y, w, h, c) => { cx.fillStyle = c; cx.fillRect(Math.round(x), Math.round(y), w, h); };
const px = (size) => `${size}px "Press Start 2P", monospace`;
const hero = (x, y, s, fr) => { cx.imageSmoothingEnabled = false; cx.drawImage(G.HERO[fr || 0], Math.round(x), Math.round(y), 12 * s, 14 * s); };

function stars(n, seed, t) {
  for (let k = 0; k < n; k++) { const x = G.hash(k, seed) * VW, y = G.hash(seed, k) * VH, tw = (Math.sin(t * 2 + k) + 1) / 2; b(x, y, 1, 1, tw > .6 ? '#ffffff' : '#6c5a9c'); }
}
function bedroom(t, closed, glow) {
  b(0, 0, VW, VH, '#151a33');
  for (let y = 0; y < 150; y += 8) b(0, y, VW, 1, '#1a2040');
  b(0, 150, VW, 74, '#2a1d18'); for (let x = 0; x < VW; x += 24) b(x, 150, 1, 74, '#22160f');
  // окно с луной
  b(34, 26, 70, 58, '#0b0f24'); cx.save(); cx.beginPath(); cx.rect(36, 28, 66, 54); cx.clip(); stars(18, 3, t); cx.fillStyle = '#f6f1c7'; cx.beginPath(); cx.arc(84, 42, 7, 0, 7); cx.fill(); cx.fillStyle = '#0b0f24'; cx.beginPath(); cx.arc(88, 39, 6, 0, 7); cx.fill(); cx.restore();
  b(32, 24, 74, 3, '#5a3a1e'); b(32, 82, 74, 3, '#5a3a1e'); b(32, 24, 3, 61, '#5a3a1e'); b(103, 24, 3, 61, '#5a3a1e'); b(68, 24, 2, 61, '#5a3a1e');
  // часы 23:00
  b(248, 30, 30, 18, '#07040d'); b(250, 32, 26, 14, '#0d2a1a'); G.txt('23', 253, 36, '#5fe08a'); if ((t * 2 | 0) % 2) b(262, 37, 1, 1, '#5fe08a'), b(262, 40, 1, 1, '#5fe08a'); G.txt('00', 265, 36, '#5fe08a');
  // стол, стул, лампа
  b(140, 128, 200, 8, '#7a4a26'); b(140, 128, 200, 2, '#9b6236'); b(146, 136, 6, 40, '#5a3a1e'); b(328, 136, 6, 40, '#5a3a1e');
  b(150, 140, 30, 4, '#3a2414'); b(152, 144, 4, 30, '#3a2414'); b(174, 144, 4, 30, '#3a2414'); b(150, 104, 4, 40, '#3a2414');
  b(300, 122, 18, 6, '#2b2f3d'); b(306, 92, 3, 30, '#2b2f3d'); b(296, 86, 22, 9, '#c0392b'); b(298, 94, 18, 2, '#fff1b0');
  const g = cx.createRadialGradient(290, 120, 4, 290, 120, 90); g.addColorStop(0, 'rgba(255,220,140,.35)'); g.addColorStop(1, 'rgba(255,220,140,0)'); cx.fillStyle = g; cx.fillRect(190, 40, 200, 140);
  // книга
  if (!closed) { b(212, 118, 56, 11, '#07040d'); b(213, 119, 26, 9, '#fbf7ee'); b(241, 119, 26, 9, '#fbf7ee'); for (let k = 0; k < 3; k++) { b(216, 121 + k * 2, 18, 1, '#9a93a8'); b(244, 121 + k * 2, 16 + (k % 2) * 3, 1, '#9a93a8'); } }
  else { b(220, 116, 42, 13, '#07040d'); b(221, 117, 40, 11, '#5a2a86'); b(221, 117, 40, 2, '#c9a227'); b(237, 119, 8, 7, '#e6d2ff'); b(236, 122, 10, 1, '#b08ce0'); b(240, 118, 2, 9, '#b08ce0'); }
  // ты за столом
  hero(150, 112, 2, 0); b(150, 140, 30, 4, '#3a2414');
  if (glow) {
    const p = (Math.sin(t * 6) + 1) / 2, gg = cx.createRadialGradient(241, 122, 2, 241, 122, 60 + p * 30);
    gg.addColorStop(0, 'rgba(200,150,255,.9)'); gg.addColorStop(1, 'rgba(176,124,255,0)'); cx.fillStyle = gg; cx.fillRect(140, 40, 210, 160);
    for (let k = 0; k < 7; k++) { const a = k / 7 * 6.28 + t * .6; cx.strokeStyle = 'rgba(230,210,255,.35)'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(241, 122); cx.lineTo(241 + Math.cos(a) * 140, 122 + Math.sin(a) * 140); cx.stroke(); }
    for (let k = 0; k < 14; k++) { const ph = (t * .5 + G.hash(k, 1)) % 1; b(225 + G.hash(1, k) * 34 + Math.sin(t * 3 + k) * 6, 116 - ph * 90, 3, 2, ph > .7 ? 'rgba(251,247,238,.4)' : '#fbf7ee'); }
  }
}
function thought(t) {
  b(196, 70, 3, 3, '#e8e8f0'); b(204, 60, 5, 5, '#e8e8f0');
  b(212, 24, 84, 34, '#07040d'); b(214, 26, 80, 30, '#e8e8f0');
  cx.font = px(8); cx.textAlign = 'center'; cx.fillStyle = '#1a1229';
  cx.fillText('F·l = ?', 254, 37); cx.fillText('μ ... ?!', 254, 50);
}
function vortex(t) {
  b(0, 0, VW, VH, '#07040d');
  for (let r = 260; r > 4; r -= 14) {
    const a = t * (1.5 + 300 / r * .02) + r * .05, k = r / 260;
    cx.save(); cx.translate(VW / 2, VH / 2); cx.rotate(a); cx.strokeStyle = `rgba(${120 + 100 * (1 - k) | 0},${70 + 60 * (1 - k) | 0},255,${.15 + .5 * (1 - k)})`; cx.lineWidth = 3; cx.strokeRect(-r, -r * .6, r * 2, r * 1.2); cx.restore();
  }
  const F = ['F = m·g', 'I = U / R', 'F₁·l₁ = F₂·l₂', 'F = μ·N', 'N ↔ S', 'v = √(g·R)', 's = v² / 2μg', 'P = m·g'];
  cx.textAlign = 'center';
  F.forEach((f, k) => {
    const ph = (t * .35 + k / F.length) % 1, a = k * 2.4 + t * .3, r = 10 + ph * 220;
    cx.save(); cx.globalAlpha = Math.min(1, ph * 3) * (1 - ph * .6); cx.font = px(ph > .5 ? 16 : 8); cx.fillStyle = k % 2 ? '#f1c40f' : '#e6d2ff';
    cx.fillText(f, VW / 2 + Math.cos(a) * r * 1.4, VH / 2 + Math.sin(a) * r * .7); cx.restore();
  });
  cx.save(); cx.translate(VW / 2, VH / 2); cx.rotate(t * 3); hero(-12, -14, 2, (t * 6 | 0) % 2); cx.restore();
}
function spiritAt(x, y, s, t) {
  y += Math.sin(t * 2.4) * 3 * s / 2;
  for (let k = 3; k > 0; k--) { cx.globalAlpha = .18 * k; b(x - 4 * s + Math.sin(t * 3 + k) * 2 * s, y + (8 + k * 4) * s, 8 * s, 4 * s, '#b07cff'); }
  cx.globalAlpha = 1;
  const g = cx.createRadialGradient(x, y, 2, x, y, 30 * s); g.addColorStop(0, 'rgba(176,124,255,.35)'); g.addColorStop(1, 'rgba(176,124,255,0)'); cx.fillStyle = g; cx.fillRect(x - 30 * s, y - 30 * s, 60 * s, 60 * s);
  b(x - 10 * s, y - 9 * s, 20 * s, 18 * s, '#07040d'); b(x - 9 * s, y - 8 * s, 18 * s, 16 * s, '#5a2a86'); b(x - 9 * s, y - 8 * s, 18 * s, 2 * s, '#c9a227'); b(x - 9 * s, y + 6 * s, 18 * s, 2 * s, '#c9a227');
  b(x + 7 * s, y - 6 * s, 2 * s, 12 * s, '#fbf7ee');
  const blink = (t % 3.2) > 3.05;
  for (const ex of [-5, 2]) { b(x + ex * s, y - 3 * s, 4 * s, blink ? s : 4 * s, '#ffffff'); if (!blink) b(x + (ex + 1) * s, y - 2 * s, 2 * s, 2 * s, '#3b1a5c'); }
  b(x - 3 * s, y + 3 * s, 6 * s, s, '#e6d2ff');
}
function dungeon(t, big) {
  b(0, 0, VW, VH, '#07040d');
  for (let ty = 3; ty < 14; ty++) for (let tx = 0; tx < 24; tx++) b(tx * 16, ty * 16, 16, 16, ['#372c4c', '#33294a', '#3b3051', '#352a4a'][(G.hash(tx, ty) * 4) | 0]);
  for (let tx = 0; tx < 24; tx++) for (let r = 0; r < 3; r++) b(tx * 16, r * 16, 16, 16, (tx + r) % 2 ? '#2b2140' : '#261d3a');
  b(0, 46, VW, 3, '#120c1b');
  for (const tx of [60, 320]) { const f = (Math.sin(t * 13 + tx) > .3) ? 1 : 0; b(tx, 22, 4, 8, '#5a3d24'); b(tx - 1, 14 - f, 6, 8, '#ff6b2b'); b(tx, 15 - f, 4, 5, '#ffb347'); const g = cx.createRadialGradient(tx + 2, 20, 2, tx + 2, 20, 70); g.addColorStop(0, 'rgba(255,150,60,.25)'); g.addColorStop(1, 'rgba(255,150,60,0)'); cx.fillStyle = g; cx.fillRect(tx - 70, 0, 140, 100); }
  for (let k = 0; k < 6; k++) b(30 + k * 60, 60 + G.hash(k, 4) * 140, 10, 6, 'rgba(251,247,238,.25)');   // страницы на полу
  cx.fillStyle = 'rgba(6,2,14,.35)'; cx.fillRect(0, 0, VW, VH);
  if (big) spiritAt(VW / 2, VH / 2 - 10, 4, t);
  else { hero(110, 120, 3, 0); spiritAt(270, 120, 2, t); }
}

const SC = [
  { who: '', text: 'Вечер перед контрольной по физике. Ты — обычный семиклассник, и уже третий час смотришь в учебник.', draw: t => bedroom(t, false) },
  { who: 'Ты', text: '«Трение, гравитация, рычаги… Зачем мне это вообще? Где это пригодится в жизни?»', draw: t => { bedroom(t, false); thought(t); } },
  { who: '', text: 'Ты захлопываешь книгу. И вдруг обложка начинает светиться, а страницы шелестят сами собой…', draw: t => bedroom(t, true, true) },
  { who: '', text: 'Учебник распахивается и затягивает тебя внутрь! Мимо пролетают формулы, стрелки и чертежи.', draw: vortex, music: 'space' },
  { who: '', text: 'Ты приходишь в себя на холодном каменном полу. Вокруг подземелье из страниц учебника. По стенам ползут фиолетовые трещины, камни висят в воздухе.', draw: t => dungeon(t, false), music: 'dungeon' },
  { who: 'Учебник', text: 'Ну здравствуй. Я твой учебник. Да, тот самый, который ты захлопнул. Ты так громко спросил «зачем мне это», что все формулы обиделись и сбежали.', draw: t => dungeon(t, true) },
  { who: 'Учебник', text: 'Без законов мой мир рассыпается. Ты же собирался выучить физику? Вот и учи: верни законы на место — и я отпущу тебя домой. Но сначала пара вопросов: что ты знаешь уже сейчас?', draw: t => dungeon(t, true) }
];

const md = G.$('modal');
let S = null;
G.story = {
  play(done) {
    S = { i: 0, t: 0, n: 0, shown: -1, done };
    G.S.phase = 'cut'; G.playing = false; G.ui = { t: 'cut' }; G.music.play('calm'); document.body.classList.add('incut');
    md.className = 'on dlg';
    md.innerHTML = '<div class="box cut"><button class="skip" id="skipCut">Пропустить &gt;&gt;</button><div class="who"></div><p class="say"></p><span class="next">E — дальше</span></div>';
    G.$('skipCut').onclick = e => { e.stopPropagation(); G.au(); G.story.end(); };
    show();
  },
  next() {
    if (!S) return;
    const full = SC[S.i].text.length;
    if (S.n < full) { S.n = full; return; }
    if (S.i >= SC.length - 1) return G.story.end();
    S.i++; S.t = 0; S.n = 0; G.sfx.page(); show();
  },
  end() { if (!S) return; const d = S.done; S = null; G.closeUI(); document.body.classList.remove('incut'); d && d(); },
  frame(dt) {
    if (!S) return;
    S.t += dt; S.n = Math.min(SC[S.i].text.length, S.n + dt * 42);
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = '#07040d'; cx.fillRect(0, 0, G.CW, G.CH);
    cx.translate(G.OX, G.OY); cx.save(); cx.beginPath(); cx.rect(0, 0, VW, VH); cx.clip();
    SC[S.i].draw(S.t);
    const f = Math.max(0, 1 - S.t * 3); if (f) { cx.fillStyle = `rgba(7,4,13,${f})`; cx.fillRect(0, 0, VW, VH); }
    cx.restore(); cx.setTransform(1, 0, 0, 1, 0, 0);
    const n = S.n | 0; if (n !== S.shown) { S.shown = n; const say = md.querySelector('.say'); if (say) say.textContent = SC[S.i].text.slice(0, n); if (n % 3 === 0 && n < SC[S.i].text.length) G.sfx.blip(); }
  }
};
function show() {
  const sc = SC[S.i];
  md.querySelector('.who').textContent = sc.who || ' ';
  md.querySelector('.say').textContent = '';
  S.shown = -1;
  if (sc.music) G.music.play(sc.music);
}
}
