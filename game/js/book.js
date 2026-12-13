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
  f.font = '8px "Press Start 2P",monospace'; f.textBaseline = 'alphabetic';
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
// Картинки к вопросам: маленькие SVG-схемы
const sv = (body, h) => `<svg class="qimg" viewBox="0 0 320 ${h || 110}" role="img" aria-hidden="true" font-family="'Press Start 2P',monospace" font-size="9">${body}</svg>`;
const tx = (x, y, s, c, a) => `<text x="${x}" y="${y}" fill="${c || '#f0e5cf'}" text-anchor="${a || 'middle'}">${s}</text>`;
const leverImg = (lm, rm) => {
  let b = `<rect x="30" y="60" width="260" height="8" fill="#c89a62" stroke="#2c241c"/><polygon points="160,68 146,96 174,96" fill="#cfd3dc" stroke="#2c241c"/>`;
  for (let d = 1; d <= 4; d++) b += `<line x1="${160 - d * 30}" y1="68" x2="${160 - d * 30}" y2="74" stroke="#f0e5cf"/>${tx(160 - d * 30, 86, d)}<line x1="${160 + d * 30}" y1="68" x2="${160 + d * 30}" y2="74" stroke="#f0e5cf"/>${tx(160 + d * 30, 86, d)}`;
  b += `<rect x="106" y="30" width="48" height="30" fill="#d9b98c" stroke="#2c241c"/>${tx(130, 50, lm + ' кг', '#2c241c')}`;
  b += `<rect x="206" y="6" width="48" height="24" fill="#5b6170" stroke="#2c241c"/>${tx(230, 22, rm + ' кг', '#edbd79')}<text x="230" y="48" fill="#edbd79" text-anchor="middle" font-size="14">?</text><path d="M230 32 v12" stroke="#edbd79" stroke-dasharray="2 2"/>`;
  return sv(b, 100);
};
const lanes = (rows, ball) => sv(rows.map(([y, c, n, len], i) => `<rect x="20" y="${y}" width="280" height="20" fill="${c}"/>${tx(296, y - 4, n, '#f0e5cf', 'end')}${ball ? `<circle cx="36" cy="${y - 6}" r="6" fill="#9a9b93" stroke="#2c241c"/>` : `<rect x="28" y="${y - 10}" width="16" height="12" fill="#a0703f" stroke="#2c241c"/>`}<path d="M48 ${y - 4} h${len}" stroke="#edbd79" stroke-width="2" marker-end="url(#ar)"/>`).join('') + `<defs><marker id="ar" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6z" fill="#edbd79"/></marker></defs>`, rows.at(-1)[0] + 25);
const jumpPair = (a, b) => sv([a, b].map(([n, g, c], i) => { const x = 10 + i * 160; return `<rect x="${x}" y="8" width="140" height="94" fill="#322b24" stroke="#8c7458"/><rect x="${x}" y="84" width="140" height="18" fill="${c}"/><rect x="${x + 14}" y="70" width="8" height="14" fill="#9c5350"/><path d="M${x + 22} 76 q 40 -50 80 0" fill="none" stroke="#edbd79" stroke-dasharray="3 3"/>${tx(x + 100, 40, '?', '#edbd79')}${tx(x + 70, 22, n)}${tx(x + 70, 98, 'g = ' + g, '#2c241c')}`; }).join(''), 110);
const circuit = (u, r) => sv(`<rect x="40" y="20" width="240" height="70" fill="none" stroke="#edbd79" stroke-width="3"/><rect x="28" y="40" width="24" height="30" fill="#2b2b33" stroke="#2c241c"/>${tx(76, 60, u + ' В', '#edbd79')}<rect x="140" y="12" width="40" height="16" fill="#3b2f28" stroke="#2c241c"/>${tx(160, 44, r + ' Ом')}<circle cx="280" cy="55" r="16" fill="#efe6d0" stroke="#2c241c"/>${tx(280, 60, 'A', '#2c241c')}${tx(250, 60, '?', '#edbd79')}`, 105);
const magnets = (l, r, iron) => sv(iron
  ? `<rect x="40" y="40" width="40" height="30" fill="#9c5350"/><rect x="80" y="40" width="40" height="30" fill="#527487"/>${tx(60, 60, 'N', '#fff')}${tx(100, 60, 'S', '#fff')}<rect x="190" y="50" width="90" height="10" fill="#9aa3b8" stroke="#2c241c"/><polygon points="280,50 296,55 280,60" fill="#9aa3b8"/>${tx(235, 40, 'гвоздь')}${tx(155, 60, '?', '#edbd79')}`
  : `<rect x="30" y="40" width="40" height="30" fill="${l[0] === 'N' ? '#9c5350' : '#527487'}"/><rect x="70" y="40" width="40" height="30" fill="${l[1] === 'N' ? '#9c5350' : '#527487'}"/>${tx(50, 60, l[0], '#fff')}${tx(90, 60, l[1], '#fff')}<rect x="210" y="40" width="40" height="30" fill="${r[0] === 'N' ? '#9c5350' : '#527487'}"/><rect x="250" y="40" width="40" height="30" fill="${r[1] === 'N' ? '#9c5350' : '#527487'}"/>${tx(230, 60, r[0], '#fff')}${tx(270, 60, r[1], '#fff')}${tx(160, 60, '?', '#edbd79')}`, 100);
const orbitImg = () => sv(`<circle cx="160" cy="60" r="28" fill="#6991a9"/><circle cx="160" cy="60" r="48" fill="none" stroke="#edbd79" stroke-dasharray="3 3"/><rect x="205" y="54" width="8" height="8" fill="#fff"/><path d="M209 50 v-22" stroke="#e4a389" stroke-width="2"/>${tx(250, 30, 'скорость ↓', '#e4a389')}${tx(160, 64, 'Земля', '#fff')}`, 115);
const planets = () => sv(`<circle cx="90" cy="58" r="36" fill="#6991a9"/><circle cx="90" cy="58" r="46" fill="none" stroke="#edbd79" stroke-dasharray="3 3"/>${tx(90, 62, 'Земля', '#fff')}${tx(90, 116, 'g = 9,8')}<circle cx="240" cy="58" r="16" fill="#c7ccd8"/><circle cx="240" cy="58" r="26" fill="none" stroke="#edbd79" stroke-dasharray="3 3"/>${tx(240, 100, 'Луна')}${tx(240, 116, 'g = 1,6')}`, 122);
G.TESTS = {
  pre: [
    { t: 'Трение', q: 'Шар толкнули с одинаковой скоростью по льду и по песку. Где он остановится раньше?', o: ['На льду', 'На песке', 'Одинаково'], r: 1, img: () => lanes([[30, '#4f6f9c', 'лёд', 60], [72, '#b8924d', 'песок', 60]], true) },
    { t: 'Гравитация', q: 'Ты прыгаешь изо всех сил на Земле и на Луне. Где прыжок будет дальше?', o: ['На Земле', 'На Луне', 'Одинаково'], r: 1, img: () => jumpPair(['Земля', '9,8', '#3fae5a'], ['Луна', '1,6', '#c7ccd8']) },
    { t: 'Рычаг', q: 'Слева на рычаге груз 6 кг в 1 шаге от опоры. Справа гиря 2 кг. В скольких шагах от опоры её поставить, чтобы рычаг уравновесился?', o: ['1', '2', '3', '4'], r: 2, img: () => leverImg(6, 2) },
    { t: 'Магнит', q: 'К железному гвоздю поднесли магнит сначала северным полюсом, потом южным. Что будет?', o: ['Притянется только к N', 'Притянется к обоим', 'Оттолкнётся от S'], r: 1, img: () => magnets(0, 0, true) },
    { t: 'Закон Ома', q: 'Напряжение 3 В, сопротивление 3 Ом. Какой будет ток?', o: ['0,5 А', '1 А', '9 А'], r: 1, img: () => circuit(3, 3) },
    { t: 'Космос', q: 'Спутник летит вокруг Земли по кругу. Что будет, если его скорость сильно уменьшится?', o: ['Полетит так же', 'Упадёт на Землю', 'Улетит в космос'], r: 1, img: orbitImg }
  ],
  post: [
    { t: 'Трение', q: 'Ящик толкнули с одинаковой силой. На каком полу он проедет дальше всего?', o: ['На песке', 'На камне', 'На льду'], r: 2, img: () => lanes([[30, '#b8924d', 'песок', 40], [68, '#776d60', 'камень', 40], [106, '#4f6f9c', 'лёд', 40]]) },
    { t: 'Гравитация', q: 'Космонавт прыгает на Марсе (g = 3,7) и на Юпитере (g = 24,8). Где прыжок выше?', o: ['На Марсе', 'На Юпитере', 'Одинаково'], r: 0, img: () => jumpPair(['Марс', '3,7', '#d9774a'], ['Юпитер', '24,8', '#c9a26a']) },
    { t: 'Рычаг', q: 'Слева груз 9 кг в 1 шаге от опоры. Справа гиря 3 кг. В скольких шагах от опоры её поставить, чтобы рычаг уравновесился?', o: ['1', '2', '3', '4'], r: 2, img: () => leverImg(9, 3) },
    { t: 'Магнит', q: 'Два магнита повернули друг к другу южными полюсами. Что будет?', o: ['Притянутся', 'Оттолкнутся', 'Ничего'], r: 1, img: () => magnets('NS', 'SN') },
    { t: 'Закон Ома', q: 'Напряжение 6 В, сопротивление 3 Ом. Какой будет ток?', o: ['0,5 А', '2 А', '18 А'], r: 1, img: () => circuit(6, 3) },
    { t: 'Космос', q: 'Где для круговой орбиты у поверхности нужна меньшая скорость: у Земли (g = 9,8) или у Луны (g = 1,6, радиус меньше)?', o: ['У Земли', 'У Луны', 'Одинаково'], r: 1, img: planets }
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
