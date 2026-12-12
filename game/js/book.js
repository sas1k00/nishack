/* Учебник справа: вкладки законов, страница, задание комнаты, её управление.
   И вопросы до и после игры. */
{
const $ = G.$;
G.LAWS = [['lever', '1', 'Рычаг'], ['friction', '2', 'Трение'], ['magnet', '3', 'Магнит'], ['ohm', '4', 'Закон Ома'], ['orbit', '5', 'Космос']];

G.book = {
  render() {
    const S = G.S, R = G.R, room = G.room;
    const n = Object.keys(S.pages).length;
    $('prog').textContent = `Страниц: ${n} из ${G.LAWS.length}`;
    $('tabs').innerHTML = G.LAWS.map(([id, p, name]) => S.pages[id]
      ? `<button data-tab="${id}" class="${S.tab === id ? 'on' : ''}">${p} · ${name}</button>`
      : `<button disabled>${p} · ???</button>`).join('');
    const pg = $('page');
    if (S.tab && S.pages[S.tab]) { pg.className = 'page'; pg.innerHTML = S.pages[S.tab]; }
    else { pg.className = 'page empty'; pg.textContent = 'Учебник пока пустой. Каждый закон, который ты откроешь, появится здесь.'; }
    const bar = $('goalBar'), btn = $('bookBtn');
    if (!room || !R || S.phase !== 'play') { bar.textContent = ''; btn.classList.remove('need'); }
    if (!room || !R) { $('goal').textContent = ''; $('ctl').innerHTML = ''; return; }
    const goal = R.solved ? 'Готово! Дверь открыта — иди к ней.' : room.goal(R);
    $('goal').textContent = goal;
    if (S.phase === 'play') {
      bar.innerHTML = '<b></b><span></span>'; bar.firstChild.textContent = room.title; bar.lastChild.textContent = goal;
      // «!» на кнопке учебника, пока там ждёт предсказание или настройка
      btn.classList.toggle('need', !!(room.run && !R.solved && !R.sim && ((room.predict && R.pred == null) || room.openBook)) && !G.book.isOpen());
    }
    let h = room.controls ? room.controls(R) : '';
    if (room.run && !R.solved) {
      if (room.predict) {
        h += `<div class="grp"><p class="q">Предскажи: ${room.predict.q}</p><div class="row">${room.predict.opts.map((o, i) => `<button data-a="pred" data-v="${i}" class="${R.pred === i ? 'sel' : ''}">${o}</button>`).join('')}</div></div>`;
      }
      const need = room.predict && R.pred == null;
      const busy = R.sim || R.cool > 0;
      h += `<div class="grp"><div class="row"><button class="run" data-a="run" ${need || busy ? 'disabled' : ''}>Запуск · R</button><span class="note">${need ? 'Сначала выбери предсказание' : R.fails ? `Попыток было: ${R.fails}` : 'Попыток: пока ни одной'}</span></div></div>`;
    }
    $('ctl').innerHTML = h;
  }
};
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
$('goalBar').addEventListener('click', () => { G.au(); G.book.toggle(true); });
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
G.TESTS = {
  pre: [
    { t: 'Рычаг', q: 'Слева на рычаге груз 6 кг в 1 шаге от опоры. Справа гиря 2 кг. В скольких шагах от опоры её поставить, чтобы рычаг уравновесился?', o: ['1', '2', '3', '4'], r: 2 },
    { t: 'Трение', q: 'Шар толкнули с одинаковой скоростью по льду и по песку. Где он остановится раньше?', o: ['На льду', 'На песке', 'Одинаково'], r: 1 },
    { t: 'Магнит', q: 'К железному гвоздю поднесли магнит сначала северным полюсом, потом южным. Что будет?', o: ['Притянется только к N', 'Притянется к обоим', 'Оттолкнётся от S'], r: 1 },
    { t: 'Закон Ома', q: 'Напряжение 3 В, сопротивление 3 Ом. Какой будет ток?', o: ['0,5 А', '1 А', '9 А'], r: 1 },
    { t: 'Космос', q: 'Спутник летит вокруг Земли по кругу. Что будет, если его скорость сильно уменьшится?', o: ['Полетит так же', 'Упадёт на Землю', 'Улетит в космос'], r: 1 }
  ],
  post: [
    { t: 'Рычаг', q: 'Слева груз 9 кг в 1 шаге от опоры. Справа гиря 3 кг. В скольких шагах от опоры её поставить, чтобы рычаг уравновесился?', o: ['1', '2', '3', '4'], r: 2 },
    { t: 'Трение', q: 'Ящик толкнули с одинаковой силой. На каком полу он проедет дальше всего?', o: ['На песке', 'На камне', 'На льду'], r: 2 },
    { t: 'Магнит', q: 'Два магнита повернули друг к другу южными полюсами. Что будет?', o: ['Притянутся', 'Оттолкнутся', 'Ничего'], r: 1 },
    { t: 'Закон Ома', q: 'Напряжение 6 В, сопротивление 3 Ом. Какой будет ток?', o: ['0,5 А', '2 А', '18 А'], r: 1 },
    { t: 'Космос', q: 'Где для круговой орбиты у поверхности нужна меньшая скорость: у Земли (g = 9,8) или у Луны (g = 1,6, радиус меньше)?', o: ['У Земли', 'У Луны', 'Одинаково'], r: 1 }
  ]
};
G.runTest = (kind, done) => {
  const qs = G.TESTS[kind], res = [];
  const one = i => {
    if (i >= qs.length) return done(res);
    const q = qs[i];
    G.ask(`<h3>Вопрос ${i + 1} из ${qs.length} · ${q.t}</h3><p><b>${q.q}</b></p>`, [...q.o, NO], k => { res.push(k === q.r); one(i + 1); }, true);
  };
  one(0);
};
}
