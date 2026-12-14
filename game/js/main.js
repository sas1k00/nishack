/* Порядок игры: титул → катсцена → вопросы до → комнаты (сценка, догадка, опыт) → вопросы после → итог. И главный цикл. */
{
const T = G.T;
const fresh = () => ({ phase: 'title', room: 0, pages: {}, tab: null, pre: null, post: null, scrolls: {}, stars: {} });
G.S = fresh();

G.loadRoom = i => {
  G.S.room = i; G.S.phase = 'play';
  G.room = G.ROOMS[i];
  G.R = Object.assign({ fails: 0, solved: false, pred: null, sim: false, cool: 0, inv: {} }, G.room.init()); G.qi = 0;
  const [sx, sy] = G.room.start; G.P.x = sx * T + 8; G.P.y = sy * T + 12; G.P.face = 1;
  G.P.z = 0; G.P.sc = 1; G.slow = 0; G.fx = null;
  G.bake(); G.playing = false; G.book.toggle(false); G.book.show('task'); G.refresh(); G.music.play(G.room.music || 'dungeon'); G.parts = []; G.banner = null;
  // порядок: задача → гипотеза → опыт. Шаги сценки с post: true (показывают ответ) идут только после догадки
  const steps = G.room.scene ? G.room.scene(G.R) : null, before = steps && steps.filter(st => !st.post), after = steps ? steps.filter(st => st.post) : [];
  const intro = steps ? cb => G.playScene(before, cb) : cb => G.dialog(G.room.intro, cb);
  const demo = cb => after.length ? G.playScene(after, cb) : cb();
  intro(() => askGuess(() => demo(() => { G.playing = true; const tb = matchMedia('(pointer:coarse)').matches ? 'Кнопка «Учебник»' : 'Учебник (Tab)', run = matchMedia('(pointer:coarse)').matches ? 'кнопка «Запуск»' : 'R'; const tip = G.room.tip && !matchMedia('(pointer:coarse)').matches ? G.room.tip : G.room.quick ? (matchMedia('(pointer:coarse)').matches ? 'Кнопки − и + внизу меняют настройку' + (G.room.law && G.room.law !== 'ohm' ? '' : ', ▸ — следующая') : 'Z / X — меньше / больше' + (G.room.law && G.room.law !== 'ohm' ? '' : G.room.law ? '. У ручки она выбирается сама, издалека — C' : ', C — следующая настройка') + (G.room.run ? ', R — запуск' : '')) : G.room.run ? 'Запуск опыта — ' + run : i === 0 ? (matchMedia('(pointer:coarse)').matches ? 'Джойстик слева, до упора — бег. Нажми на предмет, чтобы взять или поставить' : tb + ': задание и страницы') : ''; if (tip) G.toast(tip, i === 0 ? 6 : 4); if (G.S.jury || i === 0) G.keyCard(); G.refresh(); })));
};

// Догадка в начале комнаты: room.guess = { q, opts, r, why }. Ничего не блокирует, ответ раскрывается на странице учебника.
function askGuess(done) {
  const g = G.room.guess;
  if (!g) return done();
  G.ask(`<header class="edu-heading"><p class="edu-kicker">Гипотеза</p><h3>Как думаешь, что будет?</h3></header><p class="edu-question">${g.q}</p><p class="note">Ошибаться можно. Проверь свою гипотезу опытом в этой комнате.</p>`, g.opts, k => { G.R.guess = k; done(); }, false);
}
G.runSim = () => {
  const R = G.R, room = G.room;
  if (!R || !room.run || R.solved || !G.playing || G.ui) return;
  // быстрый повтор: R во время опыта или сразу после него — начать заново
  if (R.sim || R.cool > 0) { G.audio.silence(); R.sim = false; R.cool = 0; if (room.reset) room.reset(R); }
  const r = room.run(R);
  if (typeof r === 'string') { G.toast(r); return; }
  R.sim = true; if (room.law !== 'orbit') G.sfx.run(); G.refresh();
};
const QUIPS = ['Ты же собирался выучить физику. Вот и учи.', 'Неудача — тоже опыт. Так говорят все физики. И все неудачники.', 'Интересно. Неправильно, но интересно.', 'Я подожду. Я книга, у меня много времени.'];
function finishRun(res) {
  const R = G.R, room = G.room;
  const pm = '';
  if (res.noCount) { G.sfx.fail(); G.shake(2, .25); G.toast(res.msg, 7); R.cool = .8; G.refresh(); return; }
  if (res.next) { G.toast(res.msg + pm, 6); G.sfx.win(); R.cool = .8; G.refresh(); return; }
  if (res.ok) { G.toast('Получилось!' + pm, 0, 'joy'); G.solve(); }
  else { R.fails++; R.allFails = (R.allFails || 0) + 1; G.sfx.fail(); G.shake(2, .25); const h = (room.hint ? room.hint(R) : '') || (R.fails === 1 ? 'Учебник: ' + QUIPS[(Math.random() * QUIPS.length) | 0] : ''); G.toast(res.msg + pm + (h ? ' ' + h : ''), 7, 'wow'); R.cool = .8; }
  G.refresh();
}

G.solve = () => {
  const R = G.R, room = G.room;
  if (R.solved) return;
  R.solved = true; R.doorT = 0; G.playing = false; G.audio.silence(); if (!room.formula) G.sfx.win();
  // звёзды: 3 — без ошибок, 2 — до двух ошибок, 1 — больше
  const miss = room.miss ? room.miss(R) : room.law === 'lever' ? Math.max(R.hint || 0, R.sinks || 0) : (R.allFails || 0), stars = miss <= 1 ? 3 : miss <= 3 ? 2 : 1;   // одна проба бесплатно: эксперимент не наказывается
  G.S.stars[G.S.room] = Math.max(G.S.stars[G.S.room] || 0, stars);
  G.shake(2, .3); G.slow = .9; if (!room.formula) G.showBanner('ЭКЗАМЕН СДАН!');
  const conf = G.warmRoom() ? G.warmSparks : ['#f1c40f', '#b07cff', '#5fe08a', '#4fa3ff', '#ff6b5b', '#ffffff'];
  G.burst(G.P.x, G.P.y - 10, 40, conf, 90, 140, 60);
  if (G.doors.length) G.burst(G.doors[0][0] * T + G.doors.length * 8, T + 8, 30, conf, 70, 100, 30);
  // карточка закона по циклу: что увидел → гипотеза → закон → где в жизни → что упрощено
  const starsH = `<div class="stars" aria-label="Звёзд: ${stars} из 3">${'★'.repeat(stars)}<span>${'★'.repeat(3 - stars)}</span></div>`, pageH = room.page(R);
  const g = room.guess, ok = g && R.guess === g.r;
  const hypo = g && R.guess != null ? `<b>Твоя гипотеза:</b> «${g.opts[R.guess]}» — ${ok ? 'подтвердилась!' : `опыт показал другое: «${g.opts[g.r]}». Так и работает наука.`}` : '';
  // полная страница — в учебник: закон, объяснение, гипотеза, жизнь, упрощение
  let full = starsH + pageH;
  if (hypo) full += `<div class="mine">${hypo} ${g.why}</div>`;
  if (room.life) full += `<div class="life"><b>Где это в жизни:</b> ${room.life}</div>`;
  if (room.simple) full += `<p class="simple"><b>Упрощение в игре:</b> ${room.simple}</p>`;
  // карточка на экране — коротко: заголовок, одна фраза, формула, что сделал ты, гипотеза
  const doc = new DOMParser().parseFromString(`<div>${pageH}</div>`, 'text/html').body.firstChild;
  const pick = sel => { const e = doc.querySelector(sel); return e ? e.outerHTML : ''; };
  const firstP = doc.querySelector(':scope > p'), lead = firstP ? `<p>${(firstP.textContent.match(/^[^.!?]*[.!?]/) || [firstP.textContent])[0]}</p>` : '';
  let html = `<p class="edu-kicker">${room.law ? 'Закон открыт' : 'Глава пройдена'}</p>` + pick('h3') + pick('.fml') + starsH + lead + pick('.mine') + (hypo ? `<p class="hypo">${hypo}</p>` : '');
  if (room.law) { G.S.pages[room.law] = full; G.S.tab = room.law; G.book.newPage(); html += '<p class="note">Объяснение, «где это в жизни» и что упрощено — в учебнике, раздел «Страницы».</p>'; }
  else html = full;
  G.refresh();
  const show = () => G.card(html, G.S.jury ? 'Дальше · к меню жюри' : 'Дальше', () => { if (G.S.jury) { G.fade(juryMenu); return; } G.playing = true; G.toast(room.law ? 'Глава вернулась в учебник. Дверь открыта — иди к ней' : 'Дверь открыта — иди к ней'); }, true, G.S.jury ? 1 : 5);
  if (room.formula) G.formulaFX(room.formula, () => setTimeout(show, 350)); else setTimeout(show, 1300);
};

let fade = null;
// page: вместо затемнения — лист учебника перелистывается (переход между главами)
G.fade = (cb, page) => { fade = { t: 0, cb, done: false, page }; G.fading = true; G.pageX = null; if (page) G.sfx.page(); };
G.next = () => {
  G.playing = false; G.sfx.door();
  G.fade(() => { if (G.S.jury) juryMenu(); else if (G.S.room < G.ROOMS.length - 1) G.loadRoom(G.S.room + 1); else finish(); }, !G.S.jury && G.S.room < G.ROOMS.length - 1);
};

function backdrop() {
  G.S.phase = 'title'; G.room = G.ROOMS[0]; G.R = Object.assign({ fails: 0, solved: false, inv: {} }, G.room.init());
  G.P.x = G.room.start[0] * T + 8; G.P.y = G.room.start[1] * T + 12; G.bake(); G.playing = false; G.book.toggle(false); G.refresh();
  G.music.play('menu');
}
/* Меню жюри открывает главы напрямую, минуя вступление и общие тесты. */
const chapters = {
  friction: 'Трение', gravity: 'Гравитация', lever: 'Рычаг и момент силы',
  magnet: 'Магнетизм', ohm: 'Закон Ома', combined: 'Все законы', orbit: 'Космическая скорость'
};
// Coordinates are percentages of the original artwork, before viewport cropping.
const bookDust = [
  [62.8, 60, 12, -5, -5], [65.0, 62, 15, -11, 7], [66.9, 61, 11, -4, -4],
  [67.8, 59, 14, -8, 8], [68.8, 62, 17, -15, -7], [69.6, 60, 13, -6, 4],
  [70.8, 58, 16, -2, -5], [71.7, 62, 12, -7, 8], [72.6, 61, 15, -13, -6],
  [73.2, 59, 18, -9, 5], [74.2, 62, 13, -10, -8], [75.1, 60, 16, -14, 8],
  [76.3, 61, 14, -3, 5], [77.5, 62, 17, -8, -5], [79.0, 61, 12, -6, 7],
  [70.1, 56, 18, -12, 1]
];
const windowStars = [[66.5, 31.1, -6], [68.4, 23.1, -12], [72.9, 16.9, -8], [77.2, 32.5, -4], [83.4, 33.4, -14]];
const frontScene = `<div class="front-scene" aria-hidden="true">
  <div class="front-world">
    <i class="scene-glow scene-lamp"></i><i class="scene-glow scene-book"></i>
    ${bookDust.map(([x, y, life, delay, drift]) =>
      `<i class="scene-mote" style="--x:${x}%;--y:${y}%;--life:${life}s;--delay:${delay}s;--drift:${drift}px"></i>`).join('')}
    ${windowStars.map(([x, y, delay]) =>
      `<i class="scene-star" style="--x:${x}%;--y:${y}%;--delay:${delay}s"></i>`).join('')}
  </div>
</div>`;
const front = G.$('modal');
document.addEventListener('keydown', event => {
  // Keep native focus navigation across the menu and its separate toolbar.
  if (G.ui?.t === 'front' && event.code === 'Tab') event.stopPropagation();
});
function showFront(kind, markup) {
  G.closeUI(); G.tickToast(Infinity);
  front.className = 'on academy-front ' + kind;
  front.innerHTML = frontScene + markup;
  const action = front.querySelector('[data-front-primary]');
  G.ui = { t: 'front', go: () => {
    if (!G.$('frontHelp')?.open) action.click();
  } };
  front.querySelector('.front-screen').focus({ preventScroll: true });
  return action;
}

function juryMenu() {
  backdrop(); G.S.jury = true; juryBtn.hidden = true;
  const stars = G.S.stars || {};
  const cards = G.ROOMS.map((room, i) => {
    const kind = room.law || 'combined';
    const name = room.title.replace(/^(?:Комната \d+\.\s*|Бонус\.\s*)/u, '');
    const number = kind === 'orbit' ? 'Бонус' : String(i + 1).padStart(2, '0');
    const progress = stars[i] ? `<span class="chapter-stars" role="img" aria-label="Звёзд: ${stars[i]} из 3">${'★'.repeat(stars[i])}<span aria-hidden="true">${'☆'.repeat(3 - stars[i])}</span></span>` : '';
    return `<button type="button" class="chapter-card${kind === 'orbit' ? ' chapter-bonus' : ''}" data-room="${i}">
      <span class="chapter-label"><span class="chapter-number">${number}</span>
        <span class="chapter-title">${name}</span><span class="chapter-topic">${chapters[kind]}</span>${progress}</span>
      <canvas class="chapter-art" width="66" height="54" data-chapter-art="${kind}" aria-hidden="true"></canvas>
    </button>`;
  }).join('');
  const back = showFront('front-jury-menu', `<section class="front-screen front-jury" tabindex="-1" aria-labelledby="chapterHeading">
    <header class="chapter-header">
      <div><p class="chapter-context">Режим жюри</p><h1 id="chapterHeading">Выбор главы</h1>
        <p class="chapter-intro">Откройте любую комнату сразу.</p></div>
      <button type="button" class="front-button chapter-back" data-front-primary><span aria-hidden="true">←</span> В главное меню</button>
    </header>
    <div class="chapter-grid" aria-label="Главы">${cards}</div>
  </section>`);
  back.onclick = () => { G.au(); G.S.jury = false; title(); };
  front.querySelectorAll('[data-room]').forEach(button => {
    const art = button.querySelector('canvas');
    G.drawChapterArt(art, art.dataset.chapterArt);
    button.onclick = () => { G.au(); G.closeUI(); G.loadRoom(+button.dataset.room); juryBtn.hidden = false; };
  });
}
const juryBtn = G.$('juryBtn');
juryBtn.onclick = () => { if (!G.S.jury || G.fading) return; G.au(); if (G.cine) { G.cine.done = null; G.cineSkip(); } G.closeUI(); G.playing = false; G.fade(juryMenu); };
function title() {
  backdrop(); juryBtn.hidden = true;
  const start = showFront('front-title-menu', `<section class="front-screen front-title" tabindex="-1" aria-labelledby="titleHeading">
    <div class="title-copy">
      <header><h1 id="titleHeading">Параграф</h1><p class="title-subtitle">Подземелье законов</p></header>
      <nav class="front-actions" aria-label="Главное меню">
        <button type="button" class="front-button front-primary" data-front-primary>Начать игру</button>
        <button type="button" class="front-button" id="juryOpen">Режим жюри</button>
        <button type="button" class="front-button" id="frontHelpOpen" aria-haspopup="dialog" aria-controls="frontHelp">Управление</button>
      </nav>
    </div>
    <dialog class="front-help" id="frontHelp" aria-labelledby="frontHelpHeading">
      <header class="controls-heading">
        <h2 id="frontHelpHeading" tabindex="-1">Управление</h2>
        <canvas id="frontHelpArt" width="66" height="54" aria-hidden="true"></canvas>
      </header>
      <dl>
        <dt class="movement-keys">
          <span class="key-cluster"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span>
          <span class="key-cluster"><kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd></span>
        </dt><dd>Движение</dd>
        <dt><kbd>Shift</kbd> / <kbd>Space</kbd></dt><dd>Бег / прыжок в комнате гравитации</dd>
        <dt><kbd>E</kbd></dt><dd>Действие: взять, положить, включить</dd>
        <dt><kbd>Z</kbd> <kbd>X</kbd></dt><dd>Меньше / больше (на экзамене <kbd>C</kbd> — следующая настройка)</dd>
        <dt><kbd>R</kbd></dt><dd>Запуск опыта / заново</dd>
        <dt><kbd>Tab</kbd> / <kbd>M</kbd></dt><dd>Учебник / музыка</dd>
      </dl>
      <p>Мышью можно нажать на предмет, кнопки − / + и «Запуск» внизу. На сенсорном экране — джойстик и кнопки.</p>
      <form method="dialog"><button type="submit" class="front-button"><span aria-hidden="true">←</span> Назад</button></form>
    </dialog>
  </section>`);
  start.onclick = () => {
    G.au(); G.closeUI();
    G.story.play(() =>
      G.card(`<h3>Сначала ${G.TESTS.pre.length} вопросов</h3>`+'<p>Это не на оценку. В конце будут похожие вопросы — так видно, чему научила игра.</p>', 'Поехали', () =>
        G.runTest('pre', r => { G.S.pre = r; G.loadRoom(0); }), true));
  };
  G.$('juryOpen').onclick = () => { G.au(); juryMenu(); };
  G.$('frontHelpOpen').onclick = () => { G.$('frontHelp').showModal(); G.$('frontHelpHeading').focus(); };   // без autofocus: в iframe (itch.io) его блокирует браузер
  G.drawChapterArt(G.$('frontHelpArt'), 'combined');
}
function finish() {
  G.playing = false;
  G.story.play(() => {
  G.S.phase = 'done';
  G.music.play('story');
  G.card('<h3>Последняя проверка</h3><p>Ещё ' + G.TESTS.post.length + ' вопросов на те же темы, что и в начале. Посмотрим, что изменилось.</p>', 'Дальше', () =>
    G.runTest('post', r => { G.S.post = r; results(); }), true);
  }, G.story.ending);
}
function results() {
  const S = G.S, pre = S.pre || [], post = S.post || [], cnt = a => a.filter(Boolean).length;
  const mark = v => v ? '<span class="ok">верно</span>' : '<span class="no">неверно</span>';
  const rows = G.TESTS.pre.map((q, i) => `<tr><td>${q.t}</td><td>${mark(pre[i])}</td><td>${mark(post[i])}</td></tr>`).join('');
  const before = cnt(pre), after = cnt(post), delta = after - before;
  const comparison = (label, score, total) => `<div class="score-entry"><span>${label}</span>
    <strong>${score} <small>из ${total}</small></strong>
    <progress class="edu-progress" value="${score}" max="${total || 1}" aria-label="${label}"></progress></div>`;
  const change = pre.length && post.length
    ? `<p class="score-change">Разница <b>${delta > 0 ? '+' : delta < 0 ? '−' : ''}${Math.abs(delta)}</b></p>` : '';
  const cleared = G.ROOMS.filter((_, i) => S.stars?.[i] > 0).length;
  const recovered = G.LAWS.filter(([id]) => S.pages[id]).length;
  const stars = Object.values(S.stars || {}).reduce((a, b) => a + b, 0);
  const scrolls = Object.keys(S.scrolls || {}).length, scrollTotal = G.ROOMS.filter(r => r.scroll).length;
  G.card(`<section class="learning-results"><h3>Итог</h3>
    <div class="score-pair">${comparison('До игры', before, pre.length)}${comparison('После игры', after, post.length)}</div>${change}
    <table class="res"><caption>По темам</caption><thead><tr><th scope="col">Тема</th><th scope="col">До</th><th scope="col">После</th></tr></thead><tbody>${rows}</tbody></table>
    <dl class="result-totals"><div><dt>Главы пройдены</dt><dd>${cleared} из ${G.ROOMS.length}</dd></div>
      <div><dt>Формулы возвращены</dt><dd>${recovered} из ${G.LAWS.length}</dd></div>
      <div><dt>Звёзды</dt><dd>${stars} из ${G.ROOMS.length * 3}</dd></div>
      <div><dt>Свитки найдены</dt><dd>${scrolls} из ${scrollTotal}</dd></div></dl>
    </section>`, 'Играть снова', () => { G.S = fresh(); title(); }, true);
}

/* ---------- главный цикл ---------- */
let lt = performance.now();
function frame(t) {
  const raw = Math.min(.05, Math.max(0, (t - lt) / 1000)); lt = t;
  const dt = G.slow > 0 ? raw * .3 : raw; if (G.slow > 0) G.slow -= raw;
  G.time += dt; G.dt = dt; G.rdt = raw;
  const R = G.R, room = G.room;
  G.updatePlayer(dt);
  if (G.S.phase === 'cut') G.story.frame(dt);
  else if (room && R && G.ui?.t !== 'front') {
    if (G.cine) G.cineUpdate(dt);
    if (room.update && G.S.phase === 'play') room.update(R, dt);
    if (G.autoPick && G.playing && !G.ui && G.S.phase === 'play') G.autoPick(R);
    if (R.sim && room.simUpdate) { const res = room.simUpdate(R, dt); if (res) { R.sim = false; finishRun(res); } }
    if (R.cool > 0) { R.cool -= dt; if (R.cool <= 0) { R.cool = 0; room.reset && room.reset(R); G.refresh(); } }
    if (R.solved && G.playing && !G.fading && G.S.phase === 'play' && G.P.y < T + 8 && G.tile(Math.floor(G.P.x / T), 0) === 'D') G.next();
    G.render();
    if (room.panelDraw) room.panelDraw(R);
    if (G.book.isOpen()) G.book.anim();
  }
  if (fade) {
    fade.t += dt;
    if (fade.t < .35) G.fadeA = fade.t / .35;
    else if (!fade.done) { fade.done = true; G.fadeA = 1; fade.cb(); }
    else { G.fadeA = Math.max(0, 1 - (fade.t - .35) / .35); if (G.fadeA <= 0) { fade = null; G.fading = false; } }
    // лист: справа налево накрывает старую главу, затем уходит влево и открывает новую
    G.pageX = fade && fade.page ? (fade.done ? -Math.min(1, (fade.t - .35) / .35) : 1 - G.fadeA) : null;
  }
  G.tickToast(dt); G.hud(); G.audio.frame(raw);
  requestAnimationFrame(frame);
}
function start(d) {
  if (d && d.phase === 'play' && d.pages) { G.S = Object.assign(fresh(), d); G.loadRoom(G.S.room); }
  else title();
  requestAnimationFrame(frame);
}
window.claude?.hot?.snapshot?.(() => G.S);
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
