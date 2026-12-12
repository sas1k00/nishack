/* Порядок игры: титул → вопросы до → 5 комнат → вопросы после → итог. И главный цикл. */
{
const T = G.T;
const fresh = () => ({ phase: 'title', room: 0, pages: {}, tab: null, pre: null, post: null, scrolls: {} });
G.S = fresh();

G.loadRoom = i => {
  G.S.room = i; G.S.phase = 'play';
  G.room = G.ROOMS[i];
  G.R = Object.assign({ fails: 0, solved: false, pred: null, sim: false, cool: 0, inv: {} }, G.room.init());
  const [sx, sy] = G.room.start; G.P.x = sx * T + 8; G.P.y = sy * T + 12; G.P.face = 1;
  G.bake(); G.playing = false; G.book.toggle(false); G.refresh();
  G.dialog(G.room.intro, () => askGuess(() => { G.playing = true; const tb = matchMedia('(pointer:coarse)').matches ? 'Кнопка «Учебник»' : 'Учебник (Tab)', run = matchMedia('(pointer:coarse)').matches ? 'кнопка «Запуск»' : 'R'; const tip = G.room.openBook ? 'Настрой законы в учебнике' : G.room.run ? 'Запуск опыта — ' + run : i === 0 ? tb + ': задание и страницы' : ''; if (tip) G.toast(tip, 4); if (G.room.openBook) G.book.toggle(true); G.refresh(); }));
};

// Догадка в начале комнаты: room.guess = { q, opts, r, why }. Ничего не блокирует, ответ раскрывается на странице учебника.
function askGuess(done) {
  const g = G.room.guess;
  if (!g) return done();
  G.ask(`<h3>Как думаешь?</h3><p>${g.q}</p><p class="note">Это догадка, а не оценка. Проверишь сам в комнате.</p>`, g.opts, k => { G.R.guess = k; G.sfx.blip(); done(); }, true);
}
G.runSim = () => {
  const R = G.R, room = G.room;
  if (!R || !room.run || R.solved || R.sim || R.cool > 0 || !G.playing || G.ui) return;
  const r = room.run(R);
  if (typeof r === 'string') { G.toast(r); return; }
  R.sim = true; G.sfx.run(); G.refresh();
};
function finishRun(res) {
  const R = G.R, room = G.room;
  const pm = '';
  if (res.next) { G.toast(res.msg + pm, 6); G.sfx.win(); R.cool = 1.3; G.refresh(); return; }
  if (res.ok) { G.toast('Получилось!' + pm); G.solve(); }
  else { R.fails++; G.sfx.fail(); const h = room.hint ? room.hint(R) : ''; G.toast(res.msg + pm + (h ? ' ' + h : ''), 7); R.cool = 1.3; }
  G.refresh();
}

G.solve = () => {
  const R = G.R, room = G.room;
  if (R.solved) return;
  R.solved = true; G.playing = false; G.sfx.win(); setTimeout(() => G.sfx.door(), 500);
  let html = room.page(R);
  const g = room.guess;
  if (g && R.guess != null) html += `<div class="mine"><b>Твоя догадка в начале:</b> «${g.opts[R.guess]}» — ${R.guess === g.r ? 'верно!' : `на самом деле «${g.opts[g.r]}».`} ${g.why}</div>`;
  if (room.law) { G.S.pages[room.law] = html; G.S.tab = room.law; html += '<p><i>Страница записана в учебник.</i></p>'; }
  G.refresh();
  setTimeout(() => G.card(html, 'Дальше', () => { G.playing = true; G.toast('Дверь открыта — иди к ней'); }, true), 650);
};

let fade = null;
G.fade = cb => { fade = { t: 0, cb, done: false }; G.fading = true; };
G.next = () => {
  G.playing = false; G.sfx.door();
  G.fade(() => { if (G.S.room < G.ROOMS.length - 1) G.loadRoom(G.S.room + 1); else finish(); });
};

function title() {
  G.S.phase = 'title'; G.room = G.ROOMS[0]; G.R = Object.assign({ fails: 0, solved: false, inv: {} }, G.room.init());
  G.P.x = G.room.start[0] * T + 8; G.P.y = G.room.start[1] * T + 12; G.bake(); G.playing = false; G.refresh();
  G.card('<h3>Параграф. Подземелье законов</h3><p>Ты заперт внутри учебника физики. В каждой комнате — закрытая дверь и закон, который её открывает.</p><p>Никто не объяснит закон заранее: попробуй, ошибись, догадайся. Учебник запишет всё, что ты открыл.</p>', 'Начать', () =>
    G.card(`<h3>Сначала ${G.TESTS.pre.length} вопросов</h3>`+'<p>Это не на оценку. В конце будут похожие вопросы — так видно, чему научила игра.</p>', 'Поехали', () =>
      G.runTest('pre', r => { G.S.pre = r; G.loadRoom(0); }), true), false);
}
function finish() {
  G.S.phase = 'done'; G.playing = false;
  G.card('<h3>Ты выбрался из учебника!</h3><p>Все страницы записаны. Ещё ' + G.TESTS.post.length + ' вопросов — посмотрим, что изменилось.</p>', 'Дальше', () =>
    G.runTest('post', r => { G.S.post = r; results(); }), true);
}
function results() {
  const S = G.S, pre = S.pre || [], post = S.post || [], cnt = a => a.filter(Boolean).length;
  const mark = v => v ? '<span class="ok">верно</span>' : '<span class="no">неверно</span>';
  const rows = G.TESTS.pre.map((q, i) => `<tr><td>${q.t}</td><td>${mark(pre[i])}</td><td>${mark(post[i])}</td></tr>`).join('');
  G.card(`<h3>Итог</h3><p>До игры: <b>${cnt(pre)} из ${pre.length}</b> · После игры: <b>${cnt(post)} из ${post.length}</b></p><table class="res"><tr><th>Тема</th><th>До</th><th>После</th></tr>${rows}</table><p>Свитков найдено: <b>${Object.keys(S.scrolls || {}).length} из ${G.ROOMS.filter(r => r.scroll).length}</b></p><p>Для защиты: соберите такие итоги с 5–10 одноклассников.</p>`, 'Играть снова', () => { G.S = fresh(); title(); }, true);
}

/* ---------- главный цикл ---------- */
let lt = performance.now();
function frame(t) {
  const dt = Math.min(.05, Math.max(0, (t - lt) / 1000)); lt = t; G.time += dt; G.dt = dt;
  const R = G.R, room = G.room;
  G.updatePlayer(dt);
  if (room && R) {
    if (room.update && G.S.phase === 'play') room.update(R, dt);
    if (R.sim && room.simUpdate) { const res = room.simUpdate(R, dt); if (res) { R.sim = false; finishRun(res); } }
    if (R.cool > 0) { R.cool -= dt; if (R.cool <= 0) { R.cool = 0; room.reset && room.reset(R); G.refresh(); } }
    if (R.solved && G.playing && !G.fading && G.S.phase === 'play' && G.P.y < T + 8 && G.tile(Math.floor(G.P.x / T), 0) === 'D') G.next();
    G.render();
    if (room.panelDraw) room.panelDraw(R);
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
