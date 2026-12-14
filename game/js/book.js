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
// Картинки к вопросам: рисунки в стиле учебника — бумага, чернила, подписи обычным шрифтом
let svN = 0;
const INK = '#3b2a1d', ACC = '#c8642c', NC = '#c4453a', SC = '#3d6f9e';
const sv = (body, h, defs) => `<svg class="qimg" viewBox="0 0 360 ${h}" role="img" aria-hidden="true" font-family="'Press Start 2P',monospace" font-size="9" fill="${INK}"><defs>${defs || ''}<marker id="ar${svN}" markerUnits="userSpaceOnUse" markerWidth="12" markerHeight="12" refX="9" refY="6" orient="auto"><path d="M0 0 L12 6 L0 12z" fill="${ACC}"/></marker></defs>${body}</svg>`;
// один шрифт на всю игру: Press Start 2P; без жирного и курсива, размер ~0,7 от прежнего
const tx = (x, y, s, o = {}) => `<text x="${x}" y="${y}" text-anchor="${o.a || 'middle'}" fill="${o.c || INK}"${o.s ? ` font-size="${Math.round(o.s * .68)}"` : ''}>${s}</text>`;
const arrow = (x1, y1, x2, y2, w = 2.5) => `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${ACC}" stroke-width="${w}" marker-end="url(#ar${svN})"/>`;
const ball = (x, y) => `<circle cx="${x}" cy="${y}" r="9" fill="url(#bl${svN})" stroke="${INK}"/>`;
const crate = (x, y) => `<rect x="${x - 11}" y="${y - 10}" width="22" height="19" fill="#c08a52" stroke="${INK}"/><path d="M${x - 11} ${y - 1} h22 M${x - 6} ${y - 10} v19 M${x + 5} ${y - 10} v19" stroke="#8a5a2e"/>`;
// дорожки: лёд блестит, песок в крапинку, камень в трещинах
const SURF = {
  'лёд': n => `<rect x="70" y="0" width="275" height="14" fill="#d6ecf6" stroke="#7fb2cf"/><path d="M90 3 l10 8 M150 3 l10 8 M210 3 l10 8 M270 3 l10 8 M95 3 l4 4 M215 3 l4 4" stroke="#fff" stroke-width="2"/>`,
  'песок': n => `<rect x="70" y="0" width="275" height="14" fill="#e3c482" stroke="#b8924d"/><rect x="70" y="0" width="275" height="14" fill="url(#sd${n})"/>`,
  'камень': n => `<rect x="70" y="0" width="275" height="14" fill="#b9ae9d" stroke="#857a6a"/><path d="M110 0 l6 7 l-4 7 M190 0 l-5 6 l7 8 M260 0 l5 9 M300 14 l4 -8" stroke="#857a6a" fill="none"/>`
};
const lanes = (rows, isBall) => {
  const n = ++svN, h = 34 + rows.length * 50;
  let b = tx(180, 18, isBall ? 'одинаковая скорость v' : 'одинаковый толчок F', { i: 1, c: '#6b5440' });
  rows.forEach((k, i) => {
    const y = 48 + i * 50;
    b += `<g transform="translate(0 ${y})">${SURF[k](n)}</g>${tx(58, y + 11, k, { a: 'end', b: 1 })}`;
    for (let d = 1; d <= 9; d++) b += `<path d="M${70 + d * 27.5} ${y + 14} v4" stroke="#a08566"/>`;
    b += (isBall ? ball(88, y - 9) : crate(88, y - 9)) + arrow(102, y - 9, 150, y - 9) + tx(126, y - 15, isBall ? 'v' : 'F', { i: 1, c: ACC, b: 1 });
  });
  return sv(b, h, `<pattern id="sd${n}" width="7" height="5" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r=".9" fill="#a57c38"/><circle cx="5" cy="3.8" r=".7" fill="#fff6dc"/></pattern><radialGradient id="bl${n}" cx=".35" cy=".35"><stop offset="0" stop-color="#f4f1ea"/><stop offset="1" stop-color="#8c8a84"/></radialGradient>`);
};
// прыжок на двух планетах: одинаковый толчок, разная g, место приземления — вопрос
const PLAN = {
  'Земля': ['#cfe6f2', '#7fb069', '#4f8a43', INK], 'Луна': ['#262c3d', '#c9ccd3', '#9a9ea8', '#f3eee2'],
  'Марс': ['#f2d3b5', '#c8643c', '#9c4526', INK], 'Юпитер': ['#efe0bf', '#c9a26a', '#9b7442', INK]
};
const jumpPair = (a, b) => {
  const n = ++svN;
  const one = ([name, g], i) => {
    const x = 8 + i * 176, [sky, gr, gr2, tc] = PLAN[name];
    let p = `<rect x="${x}" y="8" width="168" height="124" rx="4" fill="${sky}" stroke="#8a6a48"/>`;
    if (name === 'Луна') p += [[30, 24], [70, 40], [120, 22], [150, 50], [96, 18]].map(([dx, dy]) => `<circle cx="${x + dx}" cy="${dy}" r="1.2" fill="#fff"/>`).join('');
    p += `<rect x="${x}" y="104" width="168" height="28" fill="${gr}"/><path d="M${x} 104 h168" stroke="${gr2}" stroke-width="2"/>`;
    if (name === 'Луна') p += `<ellipse cx="${x + 120}" cy="116" rx="12" ry="3" fill="${gr2}"/><ellipse cx="${x + 60}" cy="124" rx="7" ry="2" fill="${gr2}"/>`;
    // человечек присел перед прыжком
    const fx = x + 26;
    const fc = tc === INK ? INK : '#f3eee2';
    p += `<circle cx="${fx}" cy="80" r="6" fill="#f0c9a0" stroke="${fc}"/><path d="M${fx} 86 v10 l-6 8 M${fx} 96 l7 8 M${fx} 89 l-7 5 M${fx} 89 l8 -3" stroke="${fc}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
    p += arrow(fx + 10, 78, fx + 36, 54) + tx(fx + 46, 66, 'толчок', { a: 'start', c: tc === INK ? ACC : '#ffb487', s: 11 });
    p += tx(x + 128, 96, '?', { s: 26, b: 1, c: tc === INK ? ACC : '#ffb487' });
    p += tx(x + 10, 28, name, { a: 'start', b: 1, c: tc }) + `<rect x="${x + 96}" y="15" width="66" height="20" rx="3" fill="#fbf4e4" stroke="#8a6a48"/>` + tx(x + 129, 30, 'g = ' + g, { s: 12, b: 1 });
    return p;
  };
  return sv(one(a, 0) + one(b, 1), 140);
};
// рычаг: груз слева, гиря справа — куда поставить?
const leverImg = (lm, rm) => {
  ++svN;
  let b = `<path d="M20 132 h320" stroke="#a08566"/><polygon points="180,86 164,130 196,130" fill="#d8d2c4" stroke="${INK}"/><rect x="34" y="76" width="292" height="10" rx="2" fill="#c89a62" stroke="${INK}"/><path d="M40 81 h280" stroke="#a87a44" stroke-dasharray="14 6"/>`;
  for (let d = 1; d <= 4; d++) for (const sgn of [-1, 1]) { const x = 180 + sgn * d * 34; b += `<path d="M${x} 86 v5" stroke="${INK}"/>` + tx(x, 104, d, { s: 12 }); }
  b += tx(180, 148, 'шаги от опоры', { i: 1, c: '#6b5440', s: 11 });
  const kb = (x, y, m, dash) => `<path d="M${x - 9} ${y - 32} q9 -12 18 0" fill="none" stroke="${INK}" stroke-width="2.5"${dash ? ' stroke-dasharray="3 3" opacity=".7"' : ''}/><path d="M${x - 17} ${y} l4 -32 h26 l4 32z" fill="${dash ? 'none' : '#5b6170'}" stroke="${INK}"${dash ? ' stroke-dasharray="4 3"' : ''}/>` + tx(x, y - 11, m + ' кг', { b: 1, s: 10, c: dash ? ACC : '#fbf4e4' });
  b += kb(146, 76, lm) + kb(282, 56, rm, 1) + tx(232, 40, 'куда?', { b: 1, c: ACC });
  return sv(b, 156);
};
const bar = (x, y, left, right, w = 84) => `<rect x="${x}" y="${y}" width="${w / 2}" height="26" fill="${left === 'N' ? NC : SC}" stroke="${INK}"/><rect x="${x + w / 2}" y="${y}" width="${w / 2}" height="26" fill="${right === 'N' ? NC : SC}" stroke="${INK}"/>` + tx(x + w / 4, y + 18, left, { b: 1, c: '#fff' }) + tx(x + w * 3 / 4, y + 18, right, { b: 1, c: '#fff' });
const nail = (x, y) => `<rect x="${x}" y="${y - 9}" width="5" height="18" fill="#8d96a8" stroke="${INK}"/><path d="M${x + 5} ${y - 3} h66 l12 3 l-12 3 h-66z" fill="url(#nl${svN})" stroke="${INK}"/>`;
const magnets = (l, r, iron) => {
  const n = ++svN;
  let b;
  if (iron) b = tx(14, 44, '1)', { a: 'start', b: 1 }) + bar(40, 26, 'S', 'N') + tx(158, 46, '?', { s: 22, b: 1, c: ACC }) + nail(206, 39)
    + tx(14, 104, '2)', { a: 'start', b: 1 }) + bar(40, 86, 'N', 'S') + tx(158, 106, '?', { s: 22, b: 1, c: ACC }) + nail(206, 99)
    + tx(250, 20, 'железный гвоздь', { s: 11, i: 1, c: '#6b5440' });
  else b = bar(24, 46, l[0], l[1]) + bar(252, 46, r[0], r[1]) + tx(180, 66, '?', { s: 26, b: 1, c: ACC }) + `<path d="M120 59 h40 M200 59 h40" stroke="#a08566" stroke-dasharray="4 4"/>` + tx(180, 24, 'полюса смотрят друг на друга', { s: 11, i: 1, c: '#6b5440' });
  return sv(b, iron ? 128 : 100, `<linearGradient id="nl${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e4e8ee"/><stop offset="1" stop-color="#8d96a8"/></linearGradient>`);
};
// электрическая схема по школьным обозначениям: батарея, резистор-прямоугольник, амперметр в кружке
const circuit = (u, r) => {
  ++svN;
  const w = `stroke="${INK}" stroke-width="2.5" fill="none"`;
  let b = `<path d="M60 70 V30 H150 M210 30 H300 V54 M300 86 V112 H60 V82" ${w}/>`;
  b += `<path d="M44 70 h32" stroke="${INK}" stroke-width="3"/><path d="M52 82 h16" stroke="${INK}" stroke-width="6"/>` + tx(84, 66, '+', { b: 1 }) + tx(84, 92, '−', { b: 1 }) + tx(38, 81, u + ' В', { a: 'end', b: 1, s: 14 });
  b += `<rect x="150" y="21" width="60" height="18" fill="#fbf4e4" stroke="${INK}" stroke-width="2.5"/>` + tx(180, 14, r + ' Ом', { b: 1, s: 14 }) + tx(180, 56, 'резистор', { s: 10, i: 1, c: '#6b5440' });
  b += `<circle cx="300" cy="70" r="16" fill="#fbf4e4" stroke="${INK}" stroke-width="2.5"/>` + tx(300, 75, 'A', { b: 1, s: 15 }) + tx(276, 74, 'I = ?', { a: 'end', b: 1, c: ACC, s: 14 });
  b += arrow(200, 112, 160, 112, 2) + tx(180, 130, 'ток I', { s: 11, i: 1, c: ACC });
  return sv(b, 140);
};
const planetBall = (x, y, r, kind) => kind === 'earth'
  ? `<circle cx="${x}" cy="${y}" r="${r}" fill="#5d93c2" stroke="${INK}"/><path d="M${x - r * .6} ${y - r * .3} q${r * .3} -${r * .5} ${r * .7} -${r * .2} q-${r * .1} ${r * .4} -${r * .5} ${r * .6}z M${x + r * .1} ${y + r * .2} q${r * .4} -${r * .1} ${r * .5} ${r * .4} q-${r * .3} ${r * .3} -${r * .5} 0z" fill="#7fb069"/>`
  : `<circle cx="${x}" cy="${y}" r="${r}" fill="#cfd2d8" stroke="${INK}"/><circle cx="${x - r * .3}" cy="${y - r * .2}" r="${r * .2}" fill="#aeb2bb"/><circle cx="${x + r * .35}" cy="${y + r * .3}" r="${r * .14}" fill="#aeb2bb"/>`;
const orbitImg = () => {
  ++svN;
  const ox = 130, oy = 76, sx = ox + 64, sy = oy;
  let b = `<circle cx="${ox}" cy="${oy}" r="64" fill="none" stroke="#a08566" stroke-dasharray="5 5"/>` + planetBall(ox, oy, 32, 'earth') + tx(ox, oy + 4, 'Земля', { s: 11, b: 1, c: '#fff' });
  b += `<path d="M${sx} ${sy} V${sy + 64}" stroke="#a08566" stroke-width="2" stroke-dasharray="4 3"/>` + tx(sx + 12, sy + 66, 'скорость была', { a: 'start', s: 11, c: '#8a7560' });
  b += arrow(sx, sy + 6, sx, sy + 34, 3) + tx(sx + 12, sy + 34, 'стала меньше', { a: 'start', s: 12, b: 1, c: ACC });
  b += `<rect x="${sx - 4}" y="${sy - 4}" width="8" height="8" fill="#e8e3d6" stroke="${INK}"/><rect x="${sx - 5}" y="${sy - 16}" width="10" height="4" fill="${SC}" transform="rotate(90 ${sx} ${sy})"/><rect x="${sx - 5}" y="${sy + 12}" width="10" height="4" fill="${SC}" transform="rotate(90 ${sx} ${sy})"/>` + tx(sx + 12, sy - 8, 'спутник', { a: 'start', s: 11, i: 1 });
  return sv(b, 152);
};
const planets = () => {
  ++svN;
  return sv(`<circle cx="96" cy="66" r="54" fill="none" stroke="#a08566" stroke-dasharray="5 5"/>` + planetBall(96, 66, 40, 'earth') + tx(96, 138, 'Земля', { b: 1 }) + tx(96, 156, 'g = 9,8 · R = 6400 км', { s: 11 })
    + `<circle cx="268" cy="66" r="30" fill="none" stroke="#a08566" stroke-dasharray="5 5"/>` + planetBall(268, 66, 17, 'moon') + tx(268, 138, 'Луна', { b: 1 }) + tx(268, 156, 'g = 1,6 · R = 1700 км', { s: 11 }), 166);
};
G.TESTS = {
  pre: [
    { t: 'Трение', q: 'Шар толкнули с одинаковой скоростью по льду и по песку. Где он остановится раньше?', o: ['На льду', 'На песке', 'Одинаково'], r: 1, img: () => lanes(['лёд', 'песок'], true) },
    { t: 'Гравитация', q: 'Ты прыгаешь изо всех сил на Земле и на Луне. Где прыжок будет дальше?', o: ['На Земле', 'На Луне', 'Одинаково'], r: 1, img: () => jumpPair(['Земля', '9,8'], ['Луна', '1,6']) },
    { t: 'Рычаг', q: 'Слева на рычаге груз 6 кг в 1 шаге от опоры. Справа гиря 2 кг. В скольких шагах от опоры её поставить, чтобы рычаг уравновесился?', o: ['1', '2', '3', '4'], r: 2, img: () => leverImg(6, 2) },
    { t: 'Магнит', q: 'К железному гвоздю поднесли магнит сначала северным полюсом, потом южным. Что будет?', o: ['Притянется только к N', 'Притянется к обоим', 'Оттолкнётся от S'], r: 1, img: () => magnets(0, 0, true) },
    { t: 'Закон Ома', q: 'Напряжение 3 В, сопротивление 3 Ом. Какой будет ток?', o: ['0,5 А', '1 А', '9 А'], r: 1, img: () => circuit(3, 3) },
    { t: 'Космос', q: 'Спутник летит вокруг Земли по кругу. Что будет, если его скорость сильно уменьшится?', o: ['Полетит так же', 'Упадёт на Землю', 'Улетит в космос'], r: 1, img: orbitImg }
  ],
  post: [
    { t: 'Трение', q: 'Ящик толкнули с одинаковой силой. На каком полу он проедет дальше всего?', o: ['На песке', 'На камне', 'На льду'], r: 2, img: () => lanes(['песок', 'камень', 'лёд']) },
    { t: 'Гравитация', q: 'Космонавт прыгает на Марсе (g = 3,7) и на Юпитере (g = 24,8). Где прыжок выше?', o: ['На Марсе', 'На Юпитере', 'Одинаково'], r: 0, img: () => jumpPair(['Марс', '3,7'], ['Юпитер', '24,8']) },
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
