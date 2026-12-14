/* Учебник справа: вкладки законов, страница, задание комнаты, её управление.
   И вопросы до и после игры. */
{
const $ = G.$;
G.LAWS = [['friction', '1', 'Трение'], ['gravity', '2', 'Гравитация'], ['lever', '3', 'Рычаг'], ['magnet', '4', 'Магнит'], ['ohm', '5', 'Закон Ома'], ['orbit', '6', 'Космос']];

const variables = {
  friction: [['F', 'сила трения'], ['μ', 'коэффициент трения'], ['N', 'сила нормальной реакции опоры']],
  gravity: [['L', 'дальность прыжка'], ['v', 'начальная скорость'], ['g', 'ускорение свободного падения']],
  lever: [['F₁, F₂', 'силы'], ['l₁, l₂', 'плечи сил']],
  magnet: [['N', 'северный полюс'], ['S', 'южный полюс']],
  ohm: [['I', 'сила тока'], ['U', 'напряжение'], ['R', 'сопротивление']],
  orbit: [['v₁', 'первая космическая скорость'], ['g', 'ускорение свободного падения'], ['R', 'радиус планеты']]
};

function renderPage(page, law, content) {
  const number = G.LAWS.find(([id]) => id === law)?.[1];
  const terms = variables[law] || [];
  page.innerHTML = content;
  const label = document.createElement('p');
  label.className = 'page-number';
  label.textContent = number ? 'Глава ' + number.padStart(2, '0') : 'Учебник физики';
  page.prepend(label);

  const heading = page.querySelector('h3');
  const formula = page.querySelector('.fml');
  if (heading && formula) heading.after(formula);

  const diagram = document.createElement('canvas');
  diagram.className = 'ill';
  diagram.dataset.law = law;
  diagram.setAttribute('aria-hidden', 'true');
  if (terms.length) {
    (formula || heading || label).after(diagram);
    const glossary = document.createElement('dl');
    glossary.className = 'variables';
    for (const [symbol, explanation] of terms) {
      const term = document.createElement('dt'), definition = document.createElement('dd');
      term.textContent = symbol; definition.textContent = explanation;
      glossary.append(term, definition);
    }
    diagram.after(glossary);
  }
  const rating = page.querySelector('.stars');
  if (rating) page.append(rating);
}

G.book = {
  render() {
    const S = G.S, R = G.R, room = G.room;
    const n = Object.keys(S.pages).length;
    $('prog').textContent = `Страниц: ${n} из ${G.LAWS.length}`;
    const progress = $('bookProgress');
    progress.max = G.LAWS.length; progress.value = n;
    $('tabs').innerHTML = G.LAWS.map(([id, p, name]) => {
      const number = `<span class="chapter-index">${p.padStart(2, '0')}</span>`;
      return S.pages[id]
        ? `<button data-tab="${id}" class="${S.tab === id ? 'on' : ''}" aria-pressed="${S.tab === id}">${number}<span>${name}</span></button>`
        : `<button disabled title="Глава вырвана">${number}<span>Вырвана</span></button>`;
    }).join('');
    const pg = $('page');
    if (S.tab && S.pages[S.tab]) { pg.className = 'page'; renderPage(pg, S.tab, S.pages[S.tab]); }
    else {
      pg.className = 'page empty';
      pg.innerHTML = '<h3>Главы вырваны</h3><p>Формулы исчезли, и мир учебника рассыпается. Каждый закон, который ты откроешь, вернёт свою главу на место — с формулой и живой картинкой.</p>';
    }
    const bar = $('goalBar'), btn = $('bookBtn');
    if (!room || !R || S.phase !== 'play') { bar.textContent = ''; btn.classList.remove('need'); }
    if (!room || !R) { $('goal').textContent = ''; $('ctl').innerHTML = ''; return; }
    const goal = R.solved ? 'Готово! Дверь открыта — иди к ней.' : room.goal(R);
    $('goal').textContent = goal;
    if (S.phase === 'play') {
      const chapter = /^(Комната \d+|Бонус)\. (.+)$/u.exec(room.title);
      bar.innerHTML = '<b><span class="goal-index"></span><span></span></b><span class="goal-objective"></span>';
      const badge = bar.querySelector('.goal-index');
      badge.textContent = chapter?.[1] || ''; badge.hidden = !chapter;
      bar.firstChild.lastChild.textContent = chapter?.[2] || room.title;
      bar.lastChild.textContent = goal;
      // «!» на кнопке учебника, пока там ждёт настройка (экзамен)
      btn.classList.toggle('need', !!(room.run && !R.solved && !R.sim && room.openBook) && !G.book.isOpen());
    }
    let h = room.controls ? room.controls(R) : '';
    if (room.run && !R.solved) {
      const busy = R.sim || R.cool > 0;
      h += `<div class="grp"><div class="row"><button class="run" data-a="run" ${busy ? 'disabled' : ''}>Запуск · R</button></div></div>`;
    }
    $('ctl').innerHTML = h;
  }
};
/* ---------- живые картинки в главах учебника ---------- */
const ILL = {
  friction(f, W, H, t) {
    const k = (t % 3.2) / 2.4, e = Math.min(1, k), lane = (y, col, name, stop) => {
      f.fillStyle = col; f.fillRect(10, y, W - 20, 14); f.fillStyle = '#463222'; f.textAlign = 'right'; f.fillText(name, W - 12, y - 4); f.textAlign = 'left';
      const x = 16 + (stop - 16) * (1 - Math.pow(1 - e, 2)); f.fillStyle = '#a0703f'; f.fillRect(x, y - 10, 14, 10); f.strokeStyle = '#302822'; f.strokeRect(x, y - 10, 14, 10);
    };
    lane(34, '#8faeb8', 'лёд: μ = 0,05', W - 40); lane(H - 26, '#c2a371', 'песок: μ = 0,3', 16 + (W - 56) / 6);
  },
  gravity(f, W, H, t) {
    const gy = H - 14, x0 = 14, sc = Math.min((W - 30) / 23, (gy - 8) / 5.8);
    f.fillStyle = '#7e6a53'; f.fillRect(0, gy, W, H - gy);
    [[9.8, '#a26056', 'Земля'], [3.7, '#976644', 'Марс'], [1.6, '#6a6c61', 'Луна']].forEach(([g, c, n], i) => {
      const L = 36 / g, v = 6 / Math.SQRT2, T2 = 2 * v / g, tt = Math.min(T2, (t * 1.3) % (T2 + 1.2));
      f.strokeStyle = c; f.setLineDash([2, 3]); f.beginPath();
      for (let s = 0; s <= 30; s++) { const q = T2 * s / 30, x = x0 + v * q * sc, y = gy - (v * q - g * q * q / 2) * sc; s ? f.lineTo(x, y) : f.moveTo(x, y); } f.stroke(); f.setLineDash([]);
      f.fillStyle = c; f.fillRect(x0 + v * tt * sc - 2, gy - (v * tt - g * tt * tt / 2) * sc - 4, 4, 4);
      f.fillText(`${n}: ${String(Math.round(L * 10) / 10).replace('.', ',')} м`, W - 150, 14 + i * 12);
    });
  },
  lever(f, W, H, t) {
    const px = W * .45, py = H * .62, d = 1 + Math.floor((t / 1.4) % 4), M = 3 * d, a = Math.max(-.18, Math.min(.18, (6 - M) * .06)), u = (W * .45) / 4.3;
    f.fillStyle = '#cfd3dc'; f.beginPath(); f.moveTo(px, py); f.lineTo(px - 12, py + 26); f.lineTo(px + 12, py + 26); f.fill();
    f.save(); f.translate(px, py); f.rotate(a); f.fillStyle = '#c89a62'; f.fillRect(-4.3 * u, -6, 8 * u, 6);
    f.fillStyle = '#d9b98c'; f.fillRect(u - 10, -24, 20, 18); f.fillStyle = '#302822'; f.fillText('6', u - 4, -11);
    f.fillStyle = '#5b6170'; f.fillRect(-d * u - 9, -22, 18, 16); f.fillStyle = '#f0e5cf'; f.fillText('3', -d * u - 3, -10);
    f.restore(); f.fillStyle = '#463222'; f.fillText(`3 кг × ${d} м = ${M}   ·   6 кг × 1 м = 6`, 10, 14);
  },
  magnet(f, W, H, t) {
    const s = Math.sin(t * 2) * 6, mag = (x, y, l, r) => { f.fillStyle = l === 'N' ? '#a26056' : '#53778a'; f.fillRect(x, y, 22, 16); f.fillStyle = r === 'N' ? '#a26056' : '#53778a'; f.fillRect(x + 22, y, 22, 16); f.fillStyle = '#fff'; f.fillText(l, x + 7, y + 12); f.fillText(r, x + 29, y + 12); };
    f.fillStyle = '#463222'; f.fillText('N и S притягиваются', 10, 16); f.fillText('N и N отталкиваются', 10, H / 2 + 14);
    mag(W / 2 - 64 + Math.abs(s) * .3, 26, 'S', 'N'); mag(W / 2 + 8 - Math.abs(s) * .3, 26, 'S', 'N');
    mag(W / 2 - 70 - Math.abs(s), H / 2 + 24, 'S', 'N'); mag(W / 2 + 14 + Math.abs(s), H / 2 + 24, 'N', 'S');
  },
  ohm(f, W, H, t) {
    const Rv = [2, 3, 6][Math.floor(t / 2.5) % 3], I = 3 / Rv, x0 = 20, y0 = 26, w = W - 40, h = H - 44, per = 2 * (w + h);
    f.strokeStyle = '#9b6735'; f.lineWidth = 2; f.strokeRect(x0, y0, w, h); f.lineWidth = 1;
    f.fillStyle = '#3b2f28'; f.fillRect(x0 + w / 2 - 20, y0 - 8, 40, 16); f.fillStyle = '#fff'; f.fillText(`R = ${Rv} Ом`, x0 + w / 2 - 34, y0 - 12);
    f.fillStyle = '#2b2b33'; f.fillRect(x0 - 8, y0 + h / 2 - 12, 16, 24); f.fillStyle = '#9b6735'; f.fillText('3 В', x0 + 12, y0 + h / 2 + 4);
    for (let k = 0; k < 14; k++) { let d = (k / 14 * per + t * I * 60) % per, x, y; if (d < w) { x = x0 + d; y = y0; } else if ((d -= w) < h) { x = x0 + w; y = y0 + d; } else if ((d -= h) < w) { x = x0 + w - d; y = y0 + h; } else { d -= w; x = x0; y = y0 + h - d; } f.fillStyle = '#9b6735'; f.fillRect(x - 2, y - 2, 4, 4); }
    f.fillStyle = '#463222'; f.fillText(`I = 3 / ${Rv} = ${String(Math.round(I * 10) / 10).replace('.', ',')} А`, x0 + w / 2 - 50, y0 + h / 2 + 4);
  },
  orbit(f, W, H, t) {
    const cx0 = W / 2, cy0 = H / 2 + 4, r = Math.min(W, H) * .2, R0 = r * 1.5, a = t * 1.2;
    f.fillStyle = '#7599af'; f.beginPath(); f.arc(cx0, cy0, r, 0, 7); f.fill();
    f.strokeStyle = 'rgba(146,95,49,.78)'; f.setLineDash([2, 3]); f.beginPath(); f.arc(cx0, cy0, R0, 0, 7); f.stroke(); f.setLineDash([]);
    f.fillStyle = '#fff'; f.fillRect(cx0 + Math.cos(a) * R0 - 2, cy0 + Math.sin(a) * R0 - 2, 4, 4);
    f.fillStyle = '#463222'; f.fillText('v = v1: по кругу', 8, 14); f.fillText('v < v1: падает · v > v2: улетает', 8, H - 6);
  }
};
G.book.anim = () => {
  const c = document.querySelector('canvas.ill'); if (!c || !ILL[c.dataset.law] || G.book.view !== 'pages') return;
  const W = c.clientWidth || 300, H = 120, r = devicePixelRatio || 1;
  if (c.width !== Math.round(W * r)) { c.width = Math.round(W * r); c.height = Math.round(H * r); }
  const f = c.getContext('2d'); f.setTransform(r, 0, 0, r, 0, 0); f.clearRect(0, 0, W, H);
  f.font = '9px "Pixeloid Sans",sans-serif'; f.textBaseline = 'alphabetic';
  ILL[c.dataset.law](f, W, H, G.RM ? 2 : G.time);
};
// Два раздела: «Задание» (цель и управление опытом) и «Страницы» (открытые законы)
G.book.view = 'task';
G.book.show = v => {
  G.book.view = v;
  $('vTask').hidden = v !== 'task'; $('vPages').hidden = v !== 'pages';
  $('tTask').setAttribute('aria-selected', v === 'task'); $('tPages').setAttribute('aria-selected', v === 'pages');
  if (v === 'pages') $('newp').hidden = true;
};
G.book.openTask = () => { G.book.show('task'); G.book.toggle(true); G.book.render(); };
G.book.newPage = () => { if (G.book.view !== 'pages') $('newp').hidden = false; };
document.querySelector('.btabs').addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (!b) return; G.au(); G.sfx.page(); G.book.show(b.dataset.view); G.book.render(); });
G.book.isOpen = () => $('book').classList.contains('open');
G.book.toggle = force => {
  const el = $('book'), open = force == null ? !el.classList.contains('open') : force;
  if (open === el.classList.contains('open')) return;
  el.classList.toggle('open', open); $('bookBtn').setAttribute('aria-expanded', open);
  if (open) G.sfx.page(); else if (el.contains(document.activeElement)) document.activeElement.blur();
  G.book.render();
};
G.refresh = () => G.book.render();
$('bookBtn').addEventListener('click', () => { G.au(); G.book.toggle(); });
$('closeBook').addEventListener('click', () => G.book.toggle(false));
$('goalBar').addEventListener('click', () => { G.au(); G.book.openTask(); });
const mb = $('musicBtn');
G.setMusicBtn = on => { mb.textContent = on ? '♪ Вкл' : '♪ Выкл'; mb.title = on ? 'Музыка включена (M)' : 'Музыка выключена (M)'; mb.setAttribute('aria-pressed', on); };
G.setMusicBtn(G.music.on);
mb.addEventListener('click', () => { G.au(); G.setMusicBtn(G.music.toggle()); });
const fs = $('fsBtn');
if (!document.fullscreenEnabled) fs.hidden = true;
fs.addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => G.toast('Браузер не разрешил полноэкранный режим. Попробуй F11.')); });
document.addEventListener('fullscreenchange', () => { fs.textContent = document.fullscreenElement ? '⛶ Выйти' : '⛶ Экран'; });

$('tabs').addEventListener('click', e => {
  const b = e.target.closest('[data-tab]'); if (!b) return;
  G.S.tab = b.dataset.tab; G.sfx.page(); G.book.render();
});
$('ctl').addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled || b.tagName === 'INPUT') return;
  G.au();
  const a = b.dataset.a, v = b.dataset.v;
  if (a === 'pred') { G.R.pred = +v; G.sfx.blip(); G.book.render(); }
  else if (a === 'run') G.runSim();
  else if (G.room.onControl) { G.room.onControl(G.R, a, v); G.sfx.blip(); G.book.render(); }
});
$('ctl').addEventListener('input', e => {
  const el = e.target; if (!el.dataset || !el.dataset.a || !G.room.onControl) return;
  G.room.onControl(G.R, el.dataset.a, el.value);
  if (G.room.readouts) G.room.readouts(G.R);
});

/* ---------- вопросы до и после ---------- */
const NO = 'Не знаю';
// Картинки к вопросам: рисунки учебника в стиле самой игры. Шар, ящик и гиря — те же пиксельные спрайты,
// лёд, песок и камень — палитра комнат. Без плавных градиентов; слова — Pixeloid Sans, формулы и величины — Literata.
let svN = 0;
const INK = '#3a3129', ACC = '#b4643a', PAPER = '#f3e8d2', AC = G.academy, PC = G.poleColors;
const LBL = "'Pixeloid Sans',sans-serif", MATH = 'Literata,Georgia,serif';
const sv = (body, h, defs) => `<svg class="qimg" viewBox="0 0 360 ${h}" role="img" aria-hidden="true" shape-rendering="crispEdges" font-family="${LBL}" font-size="13" fill="${INK}"><defs>${defs || ''}<marker id="ar${svN}" markerUnits="userSpaceOnUse" markerWidth="12" markerHeight="12" refX="9" refY="6" orient="auto"><path d="M0 0 L12 6 L0 12z" fill="${ACC}"/></marker></defs><rect width="360" height="${h}" fill="${PAPER}"/>${body}</svg>`;
// o.m — математическая подпись (Literata, курсив для величин)
const tx = (x, y, s, o = {}) => `<text x="${x}" y="${y}" text-anchor="${o.a || 'middle'}" fill="${o.c || INK}"${o.m ? ` font-family="${MATH}" font-style="${o.up ? 'normal' : 'italic'}" font-weight="600"` : ''}${o.s ? ` font-size="${o.s}"` : ''}>${s}</text>`;
const arrow = (x1, y1, x2, y2, w = 3) => `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${ACC}" stroke-width="${w}" marker-end="url(#ar${svN})" shape-rendering="auto"/>`;
// спрайт → картинка: рисуем на маленьком холсте и вставляем в SVG без сглаживания
const SPR = {};
const sprite = (key, w, h, draw) => SPR[key] || (SPR[key] = (() => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), (x, y, ww, hh, col) => { const k = c.getContext('2d'); k.fillStyle = col; k.fillRect(x, y, ww, hh); }); return c.toDataURL(); })());
const pic = (url, x, y, w, h) => `<image href="${url}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none" style="image-rendering:pixelated"/>`;
const ballPic = () => G.sprites ? G.sprites.ball.toDataURL() : '';
const cratePic = () => sprite('crate', 16, 16, (k, p) => {
  G.academyMetal(k, 0, 0, 16, 15, '#666e6c', '#b3b6ab');
  p(3, 5, 10, 4, '#464c4c'); p(4, 5, 8, 1, '#999f97'); p(6, 6, 4, 2, '#303636'); p(4, 11, 8, 1, '#848a84');
});
const weightPic = () => sprite('weight', 14, 14, (k, p) => {
  G.academyMetal(k, 1, 3, 12, 10, '#675b4b', '#c0a17a');
  p(4, 0, 6, 3, '#342c23'); p(5, 1, 4, 1, '#b39266');
});
// поверхности: полоса из пикселей 4×4 в цветах комнат
const SURF = {
  'лёд': ['#94b7ce', '#b4cbd5', '#7292a5', (x, i) => i % 5 === 1 ? '#d6e3e8' : i % 7 === 3 ? '#a9c4d6' : null],
  'песок': ['#b79a70', '#d7ba8e', '#9b805d', (x, i) => i % 3 === 0 ? '#d3b68b' : i % 4 === 1 ? '#9c825f' : null],
  'камень': ['#82786a', '#9a8f7f', '#655d51', (x, i) => i % 6 === 2 ? '#6f665a' : i % 9 === 4 ? '#958a7b' : null]
};
const strip = (k, x0, y, w) => {
  const [base, top, bot, spot] = SURF[k];
  let b = `<rect x="${x0}" y="${y}" width="${w}" height="16" fill="${base}"/><rect x="${x0}" y="${y}" width="${w}" height="4" fill="${top}"/><rect x="${x0}" y="${y + 12}" width="${w}" height="4" fill="${bot}"/>`;
  for (let x = x0, i = 0; x < x0 + w; x += 4, i++) { const c = spot(x, i); if (c) b += `<rect x="${x}" y="${y + 4 + (i * 7 % 2) * 4}" width="4" height="4" fill="${c}"/>`; }
  if (k === 'лёд') for (let x = x0 + 18; x < x0 + w - 8; x += 56) b += `<rect x="${x}" y="${y + 5}" width="8" height="2" fill="#eef4f4"/><rect x="${x + 8}" y="${y + 7}" width="4" height="2" fill="#eef4f4"/>`;
  return b + `<rect x="${x0}" y="${y}" width="${w}" height="16" fill="none" stroke="#46413b" stroke-width="2"/>`;
};
// трение: одинаковые ящики, одинаковая начальная скорость, разные полы
const lanes = rows => {
  ++svN; const h = 44 + rows.length * 48;
  let b = tx(320, 18, 'одинаковые ящики, одинаковая скорость', { a: 'end', s: 12 }) + tx(325, 18, 'v₀', { m: 1, c: ACC, a: 'start', s: 15 });
  rows.forEach((k, i) => {
    const y = 66 + i * 48;
    b += strip(k, 78, y, 270) + tx(68, y + 12, k, { a: 'end', s: 14 });
    b += pic(cratePic(), 84, y - 28, 28, 28) + arrow(118, y - 14, 166, y - 14) + tx(142, y - 20, 'v₀', { m: 1, c: ACC, s: 14 });
  });
  return sv(b, h);
};
// прыжок с одинаковым толчком при разной g; место приземления — вопрос
const PLAN = {
  'Земля': ['#b9cdd3', '#82906b', '#6b7757', INK], 'Луна': ['#3b3a45', '#a7a59c', '#86847c', PAPER],
  'Марс': ['#dcbfa2', '#a0644a', '#86503b', INK], 'g как у Юпитера': ['#d8c7a3', '#a8875e', '#8b6f4c', INK]
};
const hero = (x, y, c) => `<rect x="${x + 2}" y="${y}" width="6" height="6" fill="#e2b98f"/><rect x="${x + 1}" y="${y - 2}" width="8" height="3" fill="#7a3b2e"/><rect x="${x + 1}" y="${y + 6}" width="8" height="8" fill="#9c5350"/><rect x="${x + 1}" y="${y + 14}" width="3" height="5" fill="${c}"/><rect x="${x + 6}" y="${y + 14}" width="3" height="5" fill="${c}"/>`;
const jumpPair = (a, b2) => {
  ++svN;
  const one = ([name, g], i) => {
    const x = 8 + i * 176, [sky, gr, gr2, tc] = PLAN[name], hint = tc === INK ? ACC : '#f0b48a';
    let p = `<rect x="${x}" y="8" width="168" height="126" fill="${sky}" stroke="#46413b" stroke-width="2"/>`;
    if (name === 'Луна') p += [[30, 30], [70, 46], [120, 28], [150, 56], [96, 22]].map(([dx, dy]) => `<rect x="${x + dx}" y="${dy}" width="2" height="2" fill="${PAPER}"/>`).join('');
    p += `<rect x="${x + 1}" y="106" width="166" height="27" fill="${gr}"/><rect x="${x + 1}" y="106" width="166" height="4" fill="${gr2}"/>`;
    if (name === 'Луна') p += `<rect x="${x + 112}" y="116" width="20" height="4" fill="${gr2}"/><rect x="${x + 54}" y="124" width="12" height="3" fill="${gr2}"/>`;
    p += `<g transform="translate(${x + 16} 76) scale(1.6)">${hero(0, 0, '#46413b')}</g>` + arrow(x + 36, 80, x + 62, 54) + tx(x + 66, 62, 'толчок', { a: 'start', c: hint, s: 12 });
    p += tx(x + 130, 98, '?', { s: 28, c: hint });
    p += tx(x + 10, 30, name === 'g как у Юпитера' ? 'Юпитер*' : name, { a: 'start', c: tc, s: 14 });
    p += `<rect x="${x + 104}" y="16" width="58" height="20" fill="${PAPER}" stroke="#46413b"/>` + tx(x + 133, 31, 'g = ' + g, { m: 1, up: 1, s: 12 });
    return p;
  };
  const jup = [a, b2].some(q => q[0] === 'g как у Юпитера');
  return sv(one(a, 0) + one(b2, 1) + (jup ? tx(352, 152, '* мысленный опыт: твёрдой поверхности у Юпитера нет', { a: 'end', s: 11 }) : ''), jup ? 160 : 142);
};
// рычаг: доска и опора как в комнате с мостом, гири — игровой спрайт
const leverImg = (lm, rm) => {
  ++svN;
  let b = `<rect x="20" y="130" width="320" height="4" fill="#655d51"/><path d="M180 86 L198 130 L162 130 Z" fill="#82786a" stroke="#46413b" stroke-width="2" shape-rendering="auto"/>`;
  b += `<rect x="34" y="76" width="292" height="10" fill="#8e6c4b" stroke="#46413b" stroke-width="2"/><rect x="36" y="78" width="288" height="2" fill="#b08a63"/>`;
  for (let d = 1; d <= 4; d++) for (const sg of [-1, 1]) { const x = 180 + sg * d * 34; b += `<rect x="${x - 1}" y="86" width="2" height="5" fill="#46413b"/>` + tx(x, 104, d, { s: 13 }); }
  b += tx(180, 150, 'шаги от опоры', { s: 12 });
  b += pic(weightPic(), 124, 32, 44, 44) + tx(146, 66, lm + ' кг', { s: 13, c: PAPER });
  b += `<rect x="262" y="20" width="40" height="34" fill="none" stroke="${ACC}" stroke-width="2" stroke-dasharray="4 3"/>` + tx(282, 42, rm + ' кг', { s: 14, c: ACC }) + tx(250, 42, 'куда?', { a: 'end', s: 15, c: ACC });
  return sv(b, 158);
};
// магниты в цветах игры: N — терракота, S — серо-синий, тёмная окантовка
const bar = (x, y, l, r, w = 84) => `<rect x="${x}" y="${y}" width="${w}" height="26" fill="#393430"/><rect x="${x + 2}" y="${y + 2}" width="${w / 2 - 2}" height="22" fill="${PC[l]}"/><rect x="${x + w / 2}" y="${y + 2}" width="${w / 2 - 2}" height="22" fill="${PC[r]}"/><rect x="${x + 2}" y="${y + 2}" width="${w - 4}" height="3" fill="rgba(255,255,255,.18)"/>` + tx(x + w / 4, y + 18, l, { c: PAPER, s: 14 }) + tx(x + w * 3 / 4, y + 18, r, { c: PAPER, s: 14 });
const nail = (x, y) => `<rect x="${x}" y="${y - 9}" width="6" height="18" fill="#5f625f"/><rect x="${x + 6}" y="${y - 3}" width="64" height="6" fill="#8f9398"/><rect x="${x + 6}" y="${y - 3}" width="64" height="2" fill="#b9bcb8"/><path d="M${x + 70} ${y - 3} l12 3 l-12 3z" fill="#8f9398"/>`;
const magnets = (l, r, iron) => {
  ++svN;
  const b = iron
    ? tx(14, 44, '1)', { a: 'start' }) + bar(40, 26, 'S', 'N') + tx(158, 48, '?', { s: 24, c: ACC }) + nail(206, 39) + tx(14, 104, '2)', { a: 'start' }) + bar(40, 86, 'N', 'S') + tx(158, 108, '?', { s: 24, c: ACC }) + nail(206, 99) + tx(250, 20, 'железный гвоздь', { s: 12 })
    : bar(24, 46, l[0], l[1]) + bar(252, 46, r[0], r[1]) + tx(180, 68, '?', { s: 28, c: ACC }) + `<path d="M120 59 h40 M200 59 h40" stroke="#8b7a66" stroke-width="2" stroke-dasharray="4 4"/>` + tx(180, 24, 'полюса смотрят друг на друга', { s: 12 });
  return sv(b, iron ? 128 : 100);
};
// схема по школьным обозначениям, провода и приборы — как в мастерской
const circuit = (u, r) => {
  ++svN;
  const w = `stroke="#46413b" stroke-width="3" fill="none"`;
  let b = `<path d="M60 70 V30 H150 M210 30 H300 V54 M300 86 V112 H60 V82" ${w}/>`;
  b += `<rect x="44" y="68" width="32" height="4" fill="#46413b"/><rect x="52" y="79" width="16" height="7" fill="#46413b"/>` + tx(84, 66, '+', { m: 1, up: 1 }) + tx(84, 94, '−', { m: 1, up: 1 }) + tx(38, 81, u + ' В', { a: 'end', m: 1, up: 1, s: 15 });
  b += `<rect x="150" y="21" width="60" height="18" fill="${PAPER}" stroke="#46413b" stroke-width="3"/>` + tx(180, 14, r + ' Ом', { m: 1, up: 1, s: 15 }) + tx(180, 56, 'резистор', { s: 12 });
  b += `<circle cx="300" cy="70" r="16" fill="${PAPER}" stroke="${AC.brass}" stroke-width="4" shape-rendering="auto"/><circle cx="300" cy="70" r="13" fill="none" stroke="#46413b" stroke-width="1.5" shape-rendering="auto"/>` + tx(300, 75, 'A', { m: 1, up: 1, s: 15 }) + tx(276, 74, 'I = ?', { a: 'end', m: 1, c: ACC, s: 15 });
  b += arrow(200, 112, 160, 112, 2) + tx(180, 130, 'ток', { s: 12, c: ACC });
  return sv(b, 140);
};
const earth = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#688799" stroke="#46413b" stroke-width="2" shape-rendering="auto"/><rect x="${x - r * .55}" y="${y - r * .45}" width="${r * .5}" height="${r * .35}" fill="#82906b"/><rect x="${x - r * .35}" y="${y - r * .15}" width="${r * .3}" height="${r * .3}" fill="#82906b"/><rect x="${x + r * .1}" y="${y + r * .15}" width="${r * .4}" height="${r * .3}" fill="#82906b"/>`;
// спутник на круговой орбите: скорость стала меньше (до игры) или больше (после)
const orbitImg = up => {
  ++svN;
  const ox = 130, oy = 76, sx = ox + 64, sy = oy;
  let b = `<circle cx="${ox}" cy="${oy}" r="64" fill="none" stroke="#8b7a66" stroke-width="2" stroke-dasharray="5 5" shape-rendering="auto"/>` + earth(ox, oy, 32) + tx(ox, oy + 5, 'Земля', { c: PAPER, s: 13 });
  const was = 40, now = up ? 66 : 22;
  b += `<path d="M${sx + 6} ${sy} V${sy + was}" stroke="#8b7a66" stroke-width="3"/>` + tx(sx + 16, sy + was + 2, 'было', { a: 'start', s: 12, c: '#7a6a58' });
  b += arrow(sx - 2, sy + 6, sx - 2, sy + now, 3) + tx(sx + 16, sy + now + 2, up ? 'стало: v больше' : 'стало: v меньше', { a: 'start', s: 13, c: ACC });
  b += `<rect x="${sx - 5}" y="${sy - 5}" width="10" height="10" fill="#b3b6ab" stroke="#46413b" stroke-width="2"/><rect x="${sx - 18}" y="${sy - 3}" width="11" height="6" fill="${PC.S}"/><rect x="${sx + 7}" y="${sy - 3}" width="11" height="6" fill="${PC.S}"/>` + tx(sx + 22, sy - 10, 'спутник', { a: 'start', s: 12 });
  return sv(b, up ? 156 : 140);
};
G.TESTS = {
  pre: [
    { t: 'Трение', q: 'Два одинаковых ящика толкнули с одинаковой начальной скоростью: один по льду, другой по песку. Какой ящик остановится раньше?', o: ['На льду', 'На песке', 'Одинаково'], r: 1, img: () => lanes(['лёд', 'песок']) },
    { t: 'Гравитация', q: 'Ты прыгаешь с одинаковым толчком на Земле и на Луне. Где прыжок будет дальше?', o: ['На Земле', 'На Луне', 'Одинаково'], r: 1, img: () => jumpPair(['Земля', '9,8'], ['Луна', '1,6']) },
    { t: 'Рычаг', q: 'Слева на рычаге груз 6 кг в 1 шаге от опоры. Справа гиря 2 кг. В скольких шагах от опоры её поставить, чтобы рычаг уравновесился?', o: ['1', '2', '3', '4'], r: 2, img: () => leverImg(6, 2) },
    { t: 'Магнит', q: 'Два магнита повернули друг к другу северными полюсами. Что будет?', o: ['Притянутся', 'Оттолкнутся', 'Ничего'], r: 1, img: () => magnets('SN', 'NS') },
    { t: 'Закон Ома', q: 'Напряжение 3 В, сопротивление 3 Ом. Какой будет ток?', o: ['0,5 А', '1 А', '9 А'], r: 1, img: () => circuit(3, 3) },
    { t: 'Космос', q: 'Спутник летит вокруг Земли по кругу. Что будет, если его скорость сильно уменьшится?', o: ['Полетит так же', 'Упадёт на Землю', 'Улетит в космос'], r: 1, img: () => orbitImg(false) }
  ],
  post: [
    { t: 'Трение', q: 'Три одинаковых ящика толкнули с одинаковой начальной скоростью по песку, камню и льду. Какой ящик проедет дальше всего?', o: ['По песку', 'По камню', 'По льду'], r: 2, img: () => lanes(['песок', 'камень', 'лёд']) },
    { t: 'Гравитация', q: 'Космонавт прыгает с одинаковым толчком на Марсе (g = 3,7) и в мысленном опыте при g = 24,8, как у Юпитера. Где прыжок выше?', o: ['На Марсе', 'При g = 24,8', 'Одинаково'], r: 0, img: () => jumpPair(['Марс', '3,7'], ['g как у Юпитера', '24,8']) },
    { t: 'Рычаг', q: 'Слева груз 9 кг в 1 шаге от опоры. Справа гиря 3 кг. В скольких шагах от опоры её поставить, чтобы рычаг уравновесился?', o: ['1', '2', '3', '4'], r: 2, img: () => leverImg(9, 3) },
    { t: 'Магнит', q: 'Два магнита повернули друг к другу южными полюсами. Что будет?', o: ['Притянутся', 'Оттолкнутся', 'Ничего'], r: 1, img: () => magnets('NS', 'SN') },
    { t: 'Закон Ома', q: 'Напряжение 6 В, сопротивление 3 Ом. Какой будет ток?', o: ['0,5 А', '2 А', '18 А'], r: 1, img: () => circuit(6, 3) },
    { t: 'Космос', q: 'Спутник летит вокруг Земли по кругу. Что будет, если его скорость сильно увеличится?', o: ['Полетит так же', 'Упадёт на Землю', 'Отлетит дальше от Земли'], r: 2, img: () => orbitImg(true) }
  ]
};
G.runTest = (kind, done) => {
  const qs = G.TESTS[kind], res = [];
  const one = i => {
    if (i >= qs.length) { G.sfx.assessment(); return done(res); }
    const q = qs[i];
    const label = `Вопрос ${i + 1} из ${qs.length}`;
    G.ask(`<header class="edu-heading"><p class="edu-kicker">${kind === 'pre' ? 'До игры' : 'После игры'} · ${label}</p><h3>${q.t}</h3><progress class="edu-progress" value="${i + 1}" max="${qs.length}" aria-label="${label}"></progress></header>
      <p class="edu-question">${q.q}</p>${q.img ? q.img() : ''}<p class="note">«Не знаю» — тоже честный ответ</p>`,
      [...q.o, NO], k => { res.push(k === q.r); if (i + 1 < qs.length) G.sfx.page(.11); one(i + 1); }, true);
  };
  one(0);
};
}
