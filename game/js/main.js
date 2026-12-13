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
  const intro = G.room.scene ? cb => G.playScene(G.room.scene(G.R), cb) : cb => G.dialog(G.room.intro, cb);
  intro(() => askGuess(() => { G.playing = true; const tb = matchMedia('(pointer:coarse)').matches ? 'Кнопка «Учебник»' : 'Учебник (Tab)', run = matchMedia('(pointer:coarse)').matches ? 'кнопка «Запуск»' : 'R'; const tip = G.room.tip && !matchMedia('(pointer:coarse)').matches ? G.room.tip : G.room.quick ? (matchMedia('(pointer:coarse)').matches ? 'Кнопки − и + внизу меняют настройку, ▸ — следующая' : 'Z / X — меняй настройку, C — следующая, R — запуск') : G.room.run ? 'Запуск опыта — ' + run : i === 0 ? (matchMedia('(pointer:coarse)').matches ? 'Джойстик слева, до упора — бег. Нажми на предмет, чтобы взять или поставить' : tb + ': задание и страницы') : ''; if (tip) G.toast(tip, i === 0 ? 6 : 4); G.refresh(); }));
};

// Догадка в начале комнаты: room.guess = { q, opts, r, why }. Ничего не блокирует, ответ раскрывается на странице учебника.
function askGuess(done) {
  const g = G.room.guess;
  if (!g) return done();
  G.ask(`<h3>Гипотеза: как думаешь, что будет?</h3><p>${g.q}</p><p class="note">Это не проверка, ошибиться можно. Учёные тоже сначала предполагают, а потом проверяют опытом. Проверишь сам в комнате.</p>`, g.opts, k => { G.R.guess = k; G.sfx.blip(); done(); }, true);
}
G.runSim = () => {
  const R = G.R, room = G.room;
  if (!R || !room.run || R.solved || !G.playing || G.ui) return;
  // быстрый повтор: R во время опыта или сразу после него — начать заново
  if (R.sim || R.cool > 0) { R.sim = false; R.cool = 0; if (room.reset) room.reset(R); }
  const r = room.run(R);
  if (typeof r === 'string') { G.toast(r); return; }
  R.sim = true; G.sfx.run(); G.refresh();
};
const QUIPS = ['Ты же собирался выучить физику. Вот и учи.', 'Неудача — тоже опыт. Так говорят все физики. И все неудачники.', 'Интересно. Неправильно, но интересно.', 'Я подожду. Я книга, у меня много времени.'];
function finishRun(res) {
  const R = G.R, room = G.room;
  const pm = '';
  if (res.noCount) { G.sfx.fail(); G.shake(2, .25); G.toast(res.msg, 7); R.cool = .8; G.refresh(); return; }
  if (res.next) { G.toast(res.msg + pm, 6); G.sfx.win(); R.cool = .8; G.refresh(); return; }
  if (res.ok) { G.toast('Получилось!' + pm); G.solve(); }
  else { R.fails++; R.allFails = (R.allFails || 0) + 1; G.sfx.fail(); G.shake(2, .25); const h = (room.hint ? room.hint(R) : '') || (R.fails === 1 ? 'Учебник: ' + QUIPS[(Math.random() * QUIPS.length) | 0] : ''); G.toast(res.msg + pm + (h ? ' ' + h : ''), 7); R.cool = .8; }
  G.refresh();
}

G.solve = () => {
  const R = G.R, room = G.room;
  if (R.solved) return;
  R.solved = true; R.doorT = 0; G.playing = false; G.sfx.win(); setTimeout(() => G.sfx.door(), 500);
  // звёзды: 3 — без ошибок, 2 — до двух ошибок, 1 — больше
  const miss = room.miss ? room.miss(R) : room.law === 'lever' ? Math.max(R.hint || 0, R.sinks || 0) : (R.allFails || 0), stars = miss <= 1 ? 3 : miss <= 3 ? 2 : 1;   // одна проба бесплатно: эксперимент не наказывается
  G.S.stars[G.S.room] = Math.max(G.S.stars[G.S.room] || 0, stars);
  G.shake(2, .3); G.slow = .9; if (!room.formula) G.showBanner('ЭКЗАМЕН СДАН!');
  setTimeout(() => G.sfx.heal(), 700);
  const conf = ['#f1c40f', '#b07cff', '#5fe08a', '#4fa3ff', '#ff6b5b', '#ffffff'];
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
  let html = starsH + pick('h3') + lead + pick('.fml') + pick('.mine') + (hypo ? `<p class="hypo">${hypo}</p>` : '');
  if (room.law) { G.S.pages[room.law] = full; G.S.tab = room.law; G.book.newPage(); html += '<p class="note">Объяснение, «где это в жизни» и что упрощено — в учебнике, раздел «Страницы».</p>'; }
  else html = full;
  G.refresh();
  const show = () => G.card(html, G.S.jury ? 'Дальше · к меню жюри' : 'Дальше', () => { if (G.S.jury) { G.fade(juryMenu); return; } G.playing = true; G.toast(room.law ? 'Глава вернулась в учебник. Дверь открыта — иди к ней' : 'Дверь открыта — иди к ней'); }, true, G.S.jury ? 1 : 5);
  if (room.formula) G.formulaFX(room.formula, () => setTimeout(show, 350)); else setTimeout(show, 1300);
};

let fade = null;
G.fade = cb => { fade = { t: 0, cb, done: false }; G.fading = true; };
G.next = () => {
  G.playing = false; G.sfx.door();
  G.fade(() => { if (G.S.jury) juryMenu(); else if (G.S.room < G.ROOMS.length - 1) G.loadRoom(G.S.room + 1); else finish(); });
};

function backdrop() {
  G.S.phase = 'title'; G.room = G.ROOMS[0]; G.R = Object.assign({ fails: 0, solved: false, inv: {} }, G.room.init());
  G.P.x = G.room.start[0] * T + 8; G.P.y = G.room.start[1] * T + 12; G.bake(); G.playing = false; G.book.toggle(false); G.refresh();
  G.music.play('calm');
}
/* Режим жюри: любая комната сразу, без сюжета и тестов. Обычный путь игрока не меняется. */
const JURY = [
  'Предсказание → опыт: мешки с песком на льду меняют трение, шар должен встать на плиту.',
  'Вид сбоку. Сила тяжести меняется прямо в прыжке: Земля → Марс над пропастью, Луна для подъёма.',
  'Рычаг: гири на мосту, баланс F1·L1 = F2·L2 виден на рисунке.',
  'Магнитная перчатка в реальном времени: железо тянется к любому полюсу, блок-магнит отталкивается.',
  'Ток I = U / R управляет миром: лампа, лифт-платформа, ворота. Слишком большой ток — перегрев.',
  'Экзамен главы: все законы вместе, учебник открыт.',
  'Бонус: первая космическая скорость v1 = √(g·R) для Земли и Марса.'];
function juryMenu() {
  backdrop(); G.S.jury = true; juryBtn.hidden = true;
  const st = G.S.stars || {};
  const list = G.ROOMS.map((r, i) => `<button data-room="${i}"${[1, 3, 4].includes(i) ? ' class="new"' : ''}><b>${r.title}${st[i] ? ' ' + '★'.repeat(st[i]) : ''}</b><small>${JURY[i] || ''}</small></button>`).join('');
  G.card(`<h3>Режим жюри</h3><p class="note">Любую комнату можно открыть сразу. Сюжет и вопросы до/после пропущены, сценки — кнопкой «Пропустить». После решения комнаты вернёшься сюда. Кнопка «☰ Жюри» вверху — в меню в любой момент.</p><div class="jury">${list}</div>`, 'Назад к титулу', () => { G.S.jury = false; title(); }, true);
  document.querySelectorAll('#modal [data-room]').forEach(b => b.onclick = () => { G.au(); G.closeUI(); G.loadRoom(+b.dataset.room); juryBtn.hidden = false; });
}
const juryBtn = G.$('juryBtn');
juryBtn.onclick = () => { if (!G.S.jury || G.fading) return; G.au(); if (G.cine) { G.cine.done = null; G.cineSkip(); } G.closeUI(); G.playing = false; G.fade(juryMenu); };
function title() {
  backdrop(); juryBtn.hidden = true;
  G.card('<h3>Параграф. Подземелье законов</h3><p>Игра, в которой физику не зубрят, а открывают. Формулы исчезли из учебника, и его мир рассыпается. Верни законы на место — и выберешься домой.</p><p class="note">Музыка: клавиша M или кнопка ♪. Совет: кнопка «⛶ Экран» — на весь экран.</p><p><button id="juryOpen">Режим жюри — выбрать комнату</button></p>', 'Начать', () => G.story.play(() =>
    G.card(`<h3>Сначала ${G.TESTS.pre.length} вопросов</h3>`+'<p>Это не на оценку. В конце будут похожие вопросы — так видно, чему научила игра.</p>', 'Поехали', () =>
      G.runTest('pre', r => { G.S.pre = r; G.loadRoom(0); }), true)), false);
  const jo = G.$('juryOpen'); if (jo) jo.onclick = e => { e.stopPropagation(); G.au(); G.closeUI(); juryMenu(); };
}
function finish() {
  G.S.phase = 'done'; G.playing = false;
  G.music.play('calm');
  G.card('<h3>Ты выбрался из учебника!</h3><p>Все страницы записаны. Ещё ' + G.TESTS.post.length + ' вопросов — посмотрим, что изменилось.</p>', 'Дальше', () =>
    G.runTest('post', r => { G.S.post = r; results(); }), true);
}
function results() {
  const S = G.S, pre = S.pre || [], post = S.post || [], cnt = a => a.filter(Boolean).length;
  const mark = v => v ? '<span class="ok">верно</span>' : '<span class="no">неверно</span>';
  const rows = G.TESTS.pre.map((q, i) => `<tr><td>${q.t}</td><td>${mark(pre[i])}</td><td>${mark(post[i])}</td></tr>`).join('');
  G.card(`<h3>Итог</h3><p>До игры: <b>${cnt(pre)} из ${pre.length}</b> · После игры: <b>${cnt(post)} из ${post.length}</b></p><table class="res"><tr><th>Тема</th><th>До</th><th>После</th></tr>${rows}</table><p>Звёзд: <b>${Object.values(S.stars || {}).reduce((a, b) => a + b, 0)} из ${G.ROOMS.length * 3}</b> · Свитков найдено: <b>${Object.keys(S.scrolls || {}).length} из ${G.ROOMS.filter(r => r.scroll).length}</b></p><p>Для защиты: соберите такие итоги с 5–10 одноклассников.</p>`, 'Играть снова', () => { G.S = fresh(); title(); }, true);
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
  else if (room && R) {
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
  }
  G.tickToast(dt); G.hud();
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
